package com.pft.terminal.ui.chart

import androidx.compose.ui.graphics.Color
import com.pft.terminal.core.MAX_LOTS
import com.pft.terminal.core.MIN_LOTS
import com.pft.terminal.core.OrderKind
import com.pft.terminal.core.Side
import com.pft.terminal.core.calculatePnlUsd
import com.pft.terminal.core.canOpenExposure
import com.pft.terminal.core.formatPrice
import com.pft.terminal.core.instrument
import com.pft.terminal.core.money
import com.pft.terminal.core.normalizeLots
import com.pft.terminal.core.parseDecimal
import com.pft.terminal.core.pendingPriceError
import com.pft.terminal.core.requiredMarginUsd
import com.pft.terminal.core.roundPrice
import com.pft.terminal.core.tradingAllowed
import com.pft.terminal.core.validateProtection
import kotlin.math.abs

/**
 * A horizontal price level drawn over the candles: ticket previews, the
 * protection being edited, a pending order's entry, or the live SL/TP of an
 * open position. Draggable levels update their field through [ChartViewModel.dragLevel].
 */
data class ChartLevel(
    val id: String,
    val price: Double,
    val color: Color,
    val label: String,
    val draggable: Boolean = false,
)

/** Level tones mirrored from `lib/terminal/level-tone.ts`. */
object LevelTone {
    val StopLoss = Color(0xFFFB923C)
    val TakeProfit = Color(0xFF22C55E)
    val BuyEntry = Color(0xFF3B82F6)
    val SellEntry = Color(0xFFF43F5E)
    val StopEntry = Color(0xFFF59E0B)
    val Entry = Color(0xFF9CA3AF)
}

const val LEVEL_TICKET_SL = "ticket-sl"
const val LEVEL_TICKET_TP = "ticket-tp"
const val LEVEL_TICKET_LIMIT = "ticket-limit"
const val LEVEL_TICKET_STOP = "ticket-stop"
const val LEVEL_PROTECT_ENTRY = "protect-entry"
const val LEVEL_PROTECT_SL = "protect-sl"
const val LEVEL_PROTECT_TP = "protect-tp"
const val LEVEL_PENDING_LIMIT = "pending-limit"
const val LEVEL_PENDING_STOP = "pending-stop"

fun ChartUiState.quoteReady(): Boolean = bid > 0.0 && ask > 0.0

/** The price a market order would fill at right now (ask for BUY, bid for SELL). */
fun marketEntryPrice(symbol: String, side: Side, bid: Double, ask: Double, fallback: Double): Double = when {
    side == Side.BUY && ask > 0.0 -> ask
    side == Side.SELL && bid > 0.0 -> bid
    fallback > 0.0 -> fallback
    else -> instrument(symbol).mockBasePrice
}

fun ticketEntryPrice(
    symbol: String,
    side: Side,
    kind: OrderKind,
    limitText: String,
    stopText: String,
    bid: Double,
    ask: Double,
    fallback: Double,
): Double {
    val live = marketEntryPrice(symbol, side, bid, ask, fallback)
    return when (kind) {
        OrderKind.MARKET -> live
        OrderKind.LIMIT -> parseDecimal(limitText) ?: live
        OrderKind.STOP -> parseDecimal(stopText) ?: live
        OrderKind.STOP_LIMIT -> parseDecimal(limitText) ?: parseDecimal(stopText) ?: live
    }
}

fun ChartUiState.marketEntry(side: Side): Double = marketEntryPrice(symbol, side, bid, ask, lastPrice)

/** Entry the ticket projects SL/TP against: limit/stop price for pendings, live price for market. */
fun ChartUiState.ticketEntry(): Double =
    ticketEntryPrice(symbol, ticket.side, ticket.kind, ticket.limitText, ticket.stopText, bid, ask, lastPrice)

fun ChartUiState.ticketLots(): Double? =
    parseDecimal(ticket.lotsText)?.let { normalizeLots(it) }?.takeIf { it >= MIN_LOTS && it <= MAX_LOTS }

fun ChartUiState.ticketStopLoss(): Double? = parseDecimal(ticket.stopLossText)

fun ChartUiState.ticketTakeProfit(): Double? = parseDecimal(ticket.takeProfitText)

fun ChartUiState.ticketRiskUsd(): Double {
    val lots = ticketLots() ?: return 0.0
    val stop = ticketStopLoss() ?: return 0.0
    return abs(calculatePnlUsd(symbol, ticket.side, lots, ticketEntry(), stop))
}

fun ChartUiState.ticketRewardUsd(): Double {
    val lots = ticketLots() ?: return 0.0
    val take = ticketTakeProfit() ?: return 0.0
    return abs(calculatePnlUsd(symbol, ticket.side, lots, ticketEntry(), take))
}

fun ChartUiState.ticketMargin(): Double {
    val lots = ticketLots() ?: return 0.0
    return requiredMarginUsd(symbol, lots, ticketEntry(), account?.leverage ?: 0)
}

fun ChartUiState.ticketRiskPercent(): Double {
    val equity = account?.equity ?: return 0.0
    if (equity <= 0.0) return 0.0
    return ticketRiskUsd() / equity * 100.0
}

fun ChartUiState.ticketRr(): Double? {
    val entry = ticketEntry()
    return com.pft.terminal.core.riskReward(entry, ticketStopLoss(), ticketTakeProfit())
}

/** Everything that must hold before the ticket's confirm button may fire. */
fun ticketValidationError(state: ChartUiState): String? {
    val t = state.ticket
    val account = state.account ?: return "Loading account…"
    if (!tradingAllowed(account)) return "Trading is disabled for this account (${account.status})."
    if (!canOpenExposure(account)) {
        return "New positions are blocked while the account valuation is under review."
    }
    if (!state.quoteReady()) return "Waiting for a live quote…"

    val lots = parseDecimal(t.lotsText)?.let { normalizeLots(it) }
    if (lots == null || lots < MIN_LOTS || lots > MAX_LOTS) return "Lots must be between 0.01 and 50.00."

    val limit = parseDecimal(t.limitText)
    val stop = parseDecimal(t.stopText)
    when (t.kind) {
        OrderKind.MARKET -> Unit
        OrderKind.LIMIT -> if (t.limitText.isNotBlank() && limit == null) return "Limit price must be a positive number."
        OrderKind.STOP -> if (t.stopText.isNotBlank() && stop == null) return "Stop price must be a positive number."
        OrderKind.STOP_LIMIT -> {
            if (t.stopText.isNotBlank() && stop == null) return "Stop price must be a positive number."
            if (t.limitText.isNotBlank() && limit == null) return "Limit price must be a positive number."
        }
    }
    if (t.kind != OrderKind.MARKET) {
        pendingPriceError(t.side, t.kind, limit, stop, state.bid, state.ask)?.let { return it }
    }

    if (t.stopLossText.isNotBlank() && parseDecimal(t.stopLossText) == null) return "Stop loss must be a positive number."
    if (t.takeProfitText.isNotBlank() && parseDecimal(t.takeProfitText) == null) return "Take profit must be a positive number."
    validateProtection(state.symbol, t.side, state.ticketEntry(), parseDecimal(t.stopLossText), parseDecimal(t.takeProfitText))
        ?.let { return it }

    val margin = requiredMarginUsd(state.symbol, lots, state.ticketEntry(), account.leverage)
    if (margin > account.freeMargin + 1e-6) {
        return "Not enough free margin: ${'$'}${money(margin)} needed, ${'$'}${money(account.freeMargin)} available."
    }
    return null
}

fun protectionValidationError(draft: ProtectionDraft): String? {
    if (draft.stopLossText.isNotBlank() && parseDecimal(draft.stopLossText) == null) return "Stop loss must be a positive number."
    if (draft.takeProfitText.isNotBlank() && parseDecimal(draft.takeProfitText) == null) return "Take profit must be a positive number."
    val stop = parseDecimal(draft.stopLossText)
    val take = parseDecimal(draft.takeProfitText)
    if (stop == null && take == null) return "Set a stop loss or take profit, or remove both."
    return validateProtection(draft.symbol, draft.side, draft.entryPrice, stop, take)
}

fun pendingEditValidationError(edit: PendingEdit, bid: Double, ask: Double): String? {
    if (bid <= 0.0 || ask <= 0.0) return "Waiting for a live quote…"
    val limit = parseDecimal(edit.limitText)
    val stop = parseDecimal(edit.stopText)
    if (edit.kind == OrderKind.LIMIT || edit.kind == OrderKind.STOP_LIMIT) {
        if (edit.limitText.isNotBlank() && limit == null) return "Limit price must be a positive number."
    }
    if (edit.kind == OrderKind.STOP || edit.kind == OrderKind.STOP_LIMIT) {
        if (edit.stopText.isNotBlank() && stop == null) return "Stop price must be a positive number."
    }
    return pendingPriceError(edit.side, edit.kind, limit, stop, bid, ask)
}

private fun priceOrNull(symbol: String, text: String): Double? =
    parseDecimal(text)?.let { roundPrice(it, instrument(symbol).priceDecimals) }

fun ticketChartLevels(state: ChartUiState): List<ChartLevel> {
    val t = state.ticket
    if (!t.open || !t.preview) return emptyList()
    val symbol = state.symbol
    val out = mutableListOf<ChartLevel>()
    if (t.kind == OrderKind.LIMIT || t.kind == OrderKind.STOP_LIMIT) {
        priceOrNull(symbol, t.limitText)?.let { price ->
            out += ChartLevel(
                LEVEL_TICKET_LIMIT,
                price,
                if (t.side == Side.BUY) LevelTone.BuyEntry else LevelTone.SellEntry,
                "LIMIT",
                draggable = true,
            )
        }
    }
    if (t.kind == OrderKind.STOP || t.kind == OrderKind.STOP_LIMIT) {
        priceOrNull(symbol, t.stopText)?.let { price ->
            out += ChartLevel(LEVEL_TICKET_STOP, price, LevelTone.StopEntry, "STOP", draggable = true)
        }
    }
    priceOrNull(symbol, t.stopLossText)?.let { price ->
        out += ChartLevel(LEVEL_TICKET_SL, price, LevelTone.StopLoss, "SL", draggable = true)
    }
    priceOrNull(symbol, t.takeProfitText)?.let { price ->
        out += ChartLevel(LEVEL_TICKET_TP, price, LevelTone.TakeProfit, "TP", draggable = true)
    }
    return out
}

fun protectionChartLevels(state: ChartUiState): List<ChartLevel> {
    val draft = state.protection ?: return emptyList()
    val out = mutableListOf<ChartLevel>()
    out += ChartLevel(LEVEL_PROTECT_ENTRY, draft.entryPrice, LevelTone.Entry.copy(alpha = 0.45f), "ENTRY")
    priceOrNull(draft.symbol, draft.stopLossText)?.let { price ->
        out += ChartLevel(LEVEL_PROTECT_SL, price, LevelTone.StopLoss, "SL", draggable = true)
    }
    priceOrNull(draft.symbol, draft.takeProfitText)?.let { price ->
        out += ChartLevel(LEVEL_PROTECT_TP, price, LevelTone.TakeProfit, "TP", draggable = true)
    }
    return out
}

fun pendingChartLevels(state: ChartUiState): List<ChartLevel> {
    val edit = state.pendingEdit ?: return emptyList()
    val out = mutableListOf<ChartLevel>()
    if (edit.kind == OrderKind.LIMIT || edit.kind == OrderKind.STOP_LIMIT) {
        priceOrNull(edit.symbol, edit.limitText)?.let { price ->
            out += ChartLevel(
                LEVEL_PENDING_LIMIT,
                price,
                if (edit.side == Side.BUY) LevelTone.BuyEntry else LevelTone.SellEntry,
                "LIMIT",
                draggable = true,
            )
        }
    }
    if (edit.kind == OrderKind.STOP || edit.kind == OrderKind.STOP_LIMIT) {
        priceOrNull(edit.symbol, edit.stopText)?.let { price ->
            out += ChartLevel(LEVEL_PENDING_STOP, price, LevelTone.StopEntry, "STOP", draggable = true)
        }
    }
    return out
}

/** Passive SL/TP/entry lines of the open book on the current symbol. */
fun bookChartLevels(state: ChartUiState): List<ChartLevel> {
    if (state.ticket.open && state.ticket.preview) return emptyList()
    if (state.protection != null || state.pendingEdit != null) return emptyList()
    val symbol = state.symbol
    val out = mutableListOf<ChartLevel>()
    for (position in state.positions.filter { it.symbol == symbol }) {
        position.stopLoss?.let {
            out += ChartLevel("pos-${position.id}-sl", it, LevelTone.StopLoss.copy(alpha = 0.55f), "SL")
        }
        position.takeProfit?.let {
            out += ChartLevel("pos-${position.id}-tp", it, LevelTone.TakeProfit.copy(alpha = 0.55f), "TP")
        }
    }
    for (order in state.pendingOrders.filter { it.symbol == symbol }) {
        val kind = pendingKind(order.type)
        if (kind == OrderKind.LIMIT) {
            out += ChartLevel(
                "ord-${order.id}-limit",
                order.limitPrice,
                (if (order.side == "BUY") LevelTone.BuyEntry else LevelTone.SellEntry).copy(alpha = 0.65f),
                "LIMIT",
            )
        } else {
            out += ChartLevel(
                "ord-${order.id}-stop",
                order.stopPrice ?: order.limitPrice,
                LevelTone.StopEntry.copy(alpha = 0.65f),
                "STOP",
            )
        }
    }
    return out
}

fun pendingKind(type: String): OrderKind = when (type.uppercase()) {
    "STOP" -> OrderKind.STOP
    "STOP_LIMIT" -> OrderKind.STOP_LIMIT
    else -> OrderKind.LIMIT
}

fun allChartLevels(state: ChartUiState): List<ChartLevel> =
    ticketChartLevels(state) + protectionChartLevels(state) + pendingChartLevels(state) + bookChartLevels(state)
