package com.pft.terminal.core

import com.pft.terminal.data.dto.AccountView
import com.pft.terminal.data.dto.Position
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.Locale
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.pow

/**
 * Client-side mirror of the trading maths in `lib/constants/symbols.ts`,
 * `lib/trading/order-size.ts` and `validateProtection` in `lib/trading/risk.ts`.
 *
 * None of this is trusted: the server validates and prices every order. It
 * exists so the ticket can preview margin, pip value and SL/TP P&L before the
 * trader commits, with the same numbers the web terminal shows.
 */

enum class Side { BUY, SELL }

enum class OrderKind(val wire: String, val label: String) {
    MARKET("MARKET", "Market"),
    LIMIT("LIMIT", "Limit"),
    STOP("STOP", "Stop"),
    STOP_LIMIT("STOP_LIMIT", "Stop Limit"),
}

const val MIN_LOTS = 0.01
const val MAX_LOTS = 50.0

fun formatPrice(symbol: String, value: Double): String {
    val decimals = instrument(symbol).priceDecimals
    if (!value.isFinite()) return String.format(Locale.US, "%.${decimals}f", 0.0)
    return String.format(Locale.US, "%.${decimals}f", value)
}

fun formatLots(lots: Double): String = String.format(Locale.US, "%.2f", lots)

/** Positive decimal typed by the trader; accepts a comma as the decimal mark. */
fun parseDecimal(text: String): Double? {
    val cleaned = text.trim().replace(',', '.')
    if (cleaned.isEmpty()) return null
    val value = cleaned.toDoubleOrNull() ?: return null
    if (!value.isFinite() || value <= 0.0) return null
    return value
}

/** Keeps digits and one decimal separator while the trader types. */
fun sanitizeDecimalInput(raw: String): String {
    val cleaned = raw.replace(',', '.').filter { it.isDigit() || it == '.' }
    val dot = cleaned.indexOf('.')
    if (dot == -1) return cleaned.take(12)
    val whole = cleaned.substring(0, dot).take(10)
    val fraction = cleaned.substring(dot + 1).filter { it.isDigit() }.take(6)
    return "$whole.$fraction"
}

fun roundPrice(value: Double, decimals: Int): Double =
    BigDecimal.valueOf(value).setScale(decimals, RoundingMode.HALF_UP).toDouble()

/** Broker step is 0.01 lot; normalize once so no 0.9099999 leaks into a request. */
fun normalizeLots(lots: Double): Double =
    BigDecimal.valueOf(lots).setScale(2, RoundingMode.HALF_UP).toDouble()

/** Round a lot size down to the 0.01 step (a USD budget must never be exceeded). */
fun floorLots(lots: Double): Double =
    (floor(lots * 100.0 + 1e-9) / 100.0).coerceIn(0.0, MAX_LOTS)

/** Size of one price point (the last decimal) and of a ten-point stepper click. */
fun pointSize(symbol: String): Double = 10.0.pow(-instrument(symbol).priceDecimals)
fun priceStep(symbol: String): Double = pointSize(symbol) * 10.0

/** Lots actually open on a position (partial closes shrink `remainingLots`). */
fun Position.openLots(): Double = remainingLots ?: sizeLots

/** Same gate as `isTradingStatus` in lib/trading/engine.ts. */
fun tradingAllowed(account: AccountView?): Boolean =
    account != null && (account.status == "ACTIVE" || account.status == "FUNDED")

/** New exposure is additionally blocked while the server flags unreliable valuation. */
fun canOpenExposure(account: AccountView?): Boolean =
    tradingAllowed(account) && account?.valuation?.blocksNewExposure != true

fun notionalUsd(symbol: String, lots: Double, price: Double): Double {
    val meta = instrument(symbol)
    val units = lots * meta.lotSize
    if (!units.isFinite() || !price.isFinite() || price <= 0.0) return 0.0
    return if (meta.symbol.endsWith("JPY")) units else units * price
}

fun pipValueUsd(symbol: String, lots: Double, price: Double): Double {
    val meta = instrument(symbol)
    val units = lots * meta.lotSize
    if (units == 0.0 || price == 0.0) return 0.0
    return if (meta.symbol.endsWith("JPY")) (meta.pipSize * units) / price else meta.pipSize * units
}

fun requiredMarginUsd(symbol: String, lots: Double, price: Double, leverage: Int): Double {
    if (leverage <= 0) return notionalUsd(symbol, lots, price)
    return notionalUsd(symbol, lots, price) / leverage
}

fun lotsForMarginUsd(symbol: String, marginUsd: Double, price: Double, leverage: Int): Double {
    val meta = instrument(symbol)
    if (!marginUsd.isFinite() || marginUsd <= 0.0 || !price.isFinite() || price <= 0.0) return 0.0
    val effectiveLeverage = if (leverage > 0) leverage.toDouble() else 1.0
    val marginPerLot = if (meta.symbol.endsWith("JPY")) {
        meta.lotSize / effectiveLeverage
    } else {
        (meta.lotSize * price) / effectiveLeverage
    }
    return if (marginPerLot > 0.0) marginUsd / marginPerLot else 0.0
}

fun calculatePnlUsd(symbol: String, side: Side, lots: Double, entry: Double, exit: Double): Double {
    val meta = instrument(symbol)
    val signed = if (side == Side.BUY) exit - entry else entry - exit
    val raw = signed * meta.lotSize * lots
    if (meta.symbol.endsWith("JPY")) {
        val fx = if (exit > 0.0) exit else entry
        return if (fx > 0.0) raw / fx else 0.0
    }
    return raw
}

/** Same rule as `validateProtection` in lib/trading/risk.ts. */
fun validateProtection(symbol: String, side: Side, entry: Double, stopLoss: Double?, takeProfit: Double?): String? {
    val fmt = { value: Double -> formatPrice(symbol, value) }
    if (side == Side.BUY) {
        if (stopLoss != null && stopLoss >= entry) return "Stop loss must be below the entry price ${fmt(entry)} for a BUY"
        if (takeProfit != null && takeProfit <= entry) return "Take profit must be above the entry price ${fmt(entry)} for a BUY"
    } else {
        if (stopLoss != null && stopLoss <= entry) return "Stop loss must be above the entry price ${fmt(entry)} for a SELL"
        if (takeProfit != null && takeProfit >= entry) return "Take profit must be below the entry price ${fmt(entry)} for a SELL"
    }
    return null
}

/** Pending-order price rules mirrored from `placePendingOrder`/`modifyPendingOrder`. */
fun pendingPriceError(
    side: Side,
    kind: OrderKind,
    limit: Double?,
    stop: Double?,
    bid: Double,
    ask: Double,
): String? {
    if (bid <= 0.0 || ask <= 0.0) return "Waiting for a live quote."
    return when (kind) {
        OrderKind.MARKET -> null
        OrderKind.LIMIT -> when {
            limit == null -> "Enter a limit price."
            side == Side.BUY && limit >= ask -> "A BUY limit price must be below the current ask."
            side == Side.SELL && limit <= bid -> "A SELL limit price must be above the current bid."
            else -> null
        }
        OrderKind.STOP -> when {
            stop == null -> "Enter a stop price."
            side == Side.BUY && stop <= ask -> "A BUY stop price must be above the current ask."
            side == Side.SELL && stop >= bid -> "A SELL stop price must be below the current bid."
            else -> null
        }
        OrderKind.STOP_LIMIT -> when {
            stop == null -> "Enter a stop price."
            limit == null -> "Enter a limit price."
            side == Side.BUY && stop <= ask -> "A BUY stop price must be above the current ask."
            side == Side.SELL && stop >= bid -> "A SELL stop price must be below the current bid."
            else -> null
        }
    }
}

/** Default prices seeded into a fresh ticket. */
data class TicketDefaults(
    val limitPrice: Double?,
    val stopPrice: Double?,
    val stopLoss: Double,
    val takeProfit: Double,
)

/**
 * Default levels around the entry, following the web's offsets: 10 pips for
 * forex/index pending entries, 8 pips of risk and 2× reward. For a market order
 * the levels sit around the live entry itself (no phantom limit price), so the
 * seeded ticket is a true 1:2 risk/reward.
 */
fun ticketDefaults(symbol: String, side: Side, marketEntry: Double, kind: OrderKind): TicketDefaults {
    val meta = instrument(symbol)
    val price = if (marketEntry.isFinite() && marketEntry > 0.0) marketEntry else meta.mockBasePrice
    val point = 10.0.pow(-meta.priceDecimals)
    val offset = when (meta.category) {
        "forex" -> meta.pipSize * 10
        "index" -> meta.pipSize * 10
        else -> max(point * 20, price * 0.001)
    }
    val risk = when (meta.category) {
        "forex" -> meta.pipSize * 8
        "index" -> meta.pipSize * 20
        else -> max(point * 20, price * 0.002)
    }
    val direction = if (side == Side.BUY) 1.0 else -1.0
    val stop = when (kind) {
        OrderKind.MARKET, OrderKind.LIMIT -> null
        OrderKind.STOP, OrderKind.STOP_LIMIT -> price + offset * direction
    }
    val limit = when (kind) {
        OrderKind.MARKET, OrderKind.STOP -> null
        OrderKind.LIMIT -> price - offset * direction
        OrderKind.STOP_LIMIT -> (stop ?: price) + offset * 0.5 * direction
    }
    val entryPrice = when (kind) {
        OrderKind.MARKET -> price
        OrderKind.LIMIT -> limit ?: price
        OrderKind.STOP -> stop ?: price
        OrderKind.STOP_LIMIT -> limit ?: price
    }
    return TicketDefaults(
        limitPrice = limit?.let { roundPrice(it, meta.priceDecimals) },
        stopPrice = stop?.let { roundPrice(it, meta.priceDecimals) },
        stopLoss = roundPrice(entryPrice - risk * direction, meta.priceDecimals),
        takeProfit = roundPrice(entryPrice + risk * 2 * direction, meta.priceDecimals),
    )
}

/** Absolute distance between two prices, used for the R:R line. */
fun riskReward(entry: Double, stopLoss: Double?, takeProfit: Double?): Double? {
    if (stopLoss == null || takeProfit == null) return null
    val risk = abs(entry - stopLoss)
    if (risk <= 0.0) return null
    return abs(takeProfit - entry) / risk
}
