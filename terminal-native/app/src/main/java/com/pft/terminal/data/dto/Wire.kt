package com.pft.terminal.data.dto

import kotlinx.serialization.Serializable

/**
 * Wire models, mirrored from `lib/types/terminal.ts` and the route handlers.
 *
 * Every field that the UI does not need is optional with a default, so a server
 * that adds a column never breaks the app — the decoder is configured with
 * `ignoreUnknownKeys`, and a missing field falls back to its default.
 */

@Serializable
data class ServersResponse(
    val servers: List<String> = emptyList(),
)

/** Endpoints that only need to confirm they were accepted. */
@Serializable
data class AckResponse(
    val ok: Boolean = true,
    val error: String? = null,
)

@Serializable
data class LoginRequest(
    val login: String,
    val server: String,
    val password: String,
)

@Serializable
data class LoginResponse(
    val trader: Trader? = null,
    val accountId: String? = null,
    /** Risky sign-in: the server emailed a six-digit code instead of a session. */
    val stepUp: Boolean = false,
    val email: String? = null,
    val error: String? = null,
)

@Serializable
data class StepUpRequest(
    val email: String,
    val code: String,
)

@Serializable
data class Trader(
    val sub: String,
    val email: String,
    val name: String? = null,
)

@Serializable
data class QuotesResponse(
    val quotes: List<Quote> = emptyList(),
    val asOf: Long = 0L,
)

@Serializable
data class Quote(
    val symbol: String,
    val bid: Double,
    val ask: Double,
    val mid: Double = 0.0,
    val source: String? = null,
    val providerTime: String? = null,
    val updatedAt: String? = null,
) {
    val spread: Double get() = (ask - bid).coerceAtLeast(0.0)
}

/** `{ ok: true, book: {...} }` or `{ ok: false, error: "..." }`. */
@Serializable
data class BookEnvelope(
    val ok: Boolean = false,
    val book: Book? = null,
    val error: String? = null,
)

@Serializable
data class Book(
    val asOf: Long = 0L,
    val account: AccountView,
    val positions: List<Position> = emptyList(),
    val pendingOrders: List<PendingOrder> = emptyList(),
    val history: List<TradeHistory> = emptyList(),
)

@Serializable
data class Valuation(
    val hasUnresolved: Boolean = false,
    val hasStale: Boolean = false,
    val riskReviewRequired: Boolean = false,
    val blocksNewExposure: Boolean = false,
)

@Serializable
data class AccountView(
    val id: String,
    val displayId: String = "",
    val status: String = "",
    val balance: Double = 0.0,
    val equity: Double = 0.0,
    val floatingPnl: Double = 0.0,
    val marginUsed: Double = 0.0,
    val freeMargin: Double = 0.0,
    val peakEquity: Double = 0.0,
    val dayStartEquity: Double = 0.0,
    val dailyLossUsd: Double = 0.0,
    val dailyLossLimitUsd: Double = 0.0,
    val dailyBufferUsd: Double = 0.0,
    val dailyUsedRatio: Double = 0.0,
    val trailingFloor: Double = 0.0,
    val trailingDrawdownUsd: Double = 0.0,
    val trailingDrawdownLimitUsd: Double = 0.0,
    val trailingUsedRatio: Double = 0.0,
    val startingBalance: Double = 0.0,
    val withdrawnProfit: Double = 0.0,
    val maxDailyLoss: Double = 0.0,
    val maxTrailingDrawdown: Double = 0.0,
    val leverage: Int = 0,
    val drawdownMode: String = "",
    val breachReason: String? = null,
    val activeSiblingDisplayId: String? = null,
    val valuation: Valuation = Valuation(),
)

@Serializable
data class Position(
    val id: String,
    val symbol: String,
    val side: String,
    val sizeLots: Double = 0.0,
    val entryPrice: Double = 0.0,
    val currentPrice: Double = 0.0,
    val stopLoss: Double? = null,
    val takeProfit: Double? = null,
    val floatingPnl: Double = 0.0,
    val status: String = "",
    val openedAt: String? = null,
    /** Snapshot of the lot size before partial closes; absent on legacy rows. */
    val originalLots: Double? = null,
    /** Lots still open after partial closes; falls back to `sizeLots`. */
    val remainingLots: Double? = null,
    val closedLots: Double? = null,
)

@Serializable
data class TradeHistory(
    val id: String,
    val symbol: String,
    val side: String,
    val sizeLots: Double = 0.0,
    val entryPrice: Double = 0.0,
    val exitPrice: Double = 0.0,
    val pnl: Double = 0.0,
    val netPnl: Double? = null,
    val closeReason: String = "",
    val openedAt: String? = null,
    val closedAt: String? = null,
)

@Serializable
data class PendingOrder(
    val id: String,
    val symbol: String,
    val side: String,
    val type: String = "",
    val sizeLots: Double = 0.0,
    val limitPrice: Double = 0.0,
    val stopPrice: Double? = null,
    val stopLoss: Double? = null,
    val takeProfit: Double? = null,
    val status: String = "",
    val createdAt: String? = null,
)

/**
 * One OHLC bar from `/api/trading/candles`. `time` is the bar open in **Unix
 * seconds** (the server buckets with `floor(unixMs / 1000)`), not millis.
 */
@Serializable
data class Candle(
    val time: Long,
    val open: Double,
    val high: Double,
    val low: Double,
    val close: Double,
    val volume: Double = 0.0,
)

@Serializable
data class CandlesResponse(
    val symbol: String = "",
    val timeframe: String = "",
    val timeframeSeconds: Int = 0,
    val label: String = "",
    val source: String? = null,
    val lastPrice: Double = 0.0,
    val fetchedAt: Long = 0L,
    val candles: List<Candle> = emptyList(),
    /**
     * True while the server is still building history from its own ticks (a
     * live symbol with an empty store, or a custom timeframe). Not an error.
     */
    val collecting: Boolean = false,
)

// ------------------------------------------------------------------ trading

/** The bid/ask pair the ticket displayed, sent so the server can reject a stale fill. */
@Serializable
data class QuotePayload(
    val bid: Double,
    val ask: Double,
)

/** `POST /api/trading/order` — market order. */
@Serializable
data class OrderRequest(
    val accountId: String,
    val symbol: String,
    val side: String,
    val orderType: String = "MARKET",
    val lots: Double,
    val stopLoss: Double? = null,
    val takeProfit: Double? = null,
    val quote: QuotePayload? = null,
)

/**
 * `POST /api/trading/pending` — LIMIT, STOP or STOP_LIMIT. For STOP only
 * `stopPrice` is needed (the server stores it as the fill price); for
 * STOP_LIMIT both are required.
 */
@Serializable
data class PendingOrderRequest(
    val accountId: String,
    val symbol: String,
    val side: String,
    val orderType: String,
    val lots: Double,
    val limitPrice: Double? = null,
    val stopPrice: Double? = null,
    val stopLoss: Double? = null,
    val takeProfit: Double? = null,
    val quote: QuotePayload? = null,
)

/** `DELETE /api/trading/pending`. */
@Serializable
data class CancelPendingRequest(
    val accountId: String,
    val pendingOrderId: String,
)

/** `PATCH /api/trading/pending` — only the entry price of a resting order can change. */
@Serializable
data class PendingOrderModifyRequest(
    val accountId: String,
    val pendingOrderId: String,
    val limitPrice: Double? = null,
    val stopPrice: Double? = null,
    val quote: QuotePayload? = null,
)

/** `POST /api/trading/close-all` and `/cancel-all`. */
@Serializable
data class AccountActionRequest(
    val accountId: String,
)

/**
 * `PATCH /api/trading/protection`. Null (omitted on the wire, which the server
 * reads as null) clears that level.
 */
@Serializable
data class ProtectionRequest(
    val positionId: String,
    val stopLoss: Double? = null,
    val takeProfit: Double? = null,
    val quote: QuotePayload? = null,
)

/** `POST /api/trading/close`. `lots` omitted closes the whole position. */
@Serializable
data class CloseRequest(
    val accountId: String,
    val positionId: String,
    val lots: Double? = null,
    val quote: QuotePayload? = null,
)

/**
 * Envelope shared by every trading mutation. Success bodies carry the fresh
 * `book` plus the entity that was created/changed (`position`, `pendingOrder`,
 * `trade`); the server strips its own `ok` flag on success.
 */
@Serializable
data class TradingEnvelope(
    val book: Book? = null,
    val position: Position? = null,
    val pendingOrder: PendingOrder? = null,
    val trade: TradeHistory? = null,
    val closed: Int? = null,
    val cancelled: Int? = null,
    val status: String? = null,
    val remainingOpen: Int? = null,
    val partial: Boolean? = null,
    val error: String? = null,
)
