package com.pft.terminal.ui.chart

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.pft.terminal.core.Config
import com.pft.terminal.core.MAX_LOTS
import com.pft.terminal.core.MIN_LOTS
import com.pft.terminal.core.OrderKind
import com.pft.terminal.core.Side
import com.pft.terminal.core.floorLots
import com.pft.terminal.core.formatLots
import com.pft.terminal.core.formatPrice
import com.pft.terminal.core.instrument
import com.pft.terminal.core.lotsForMarginUsd
import com.pft.terminal.core.normalizeLots
import com.pft.terminal.core.openLots
import com.pft.terminal.core.parseDecimal
import com.pft.terminal.core.priceStep
import com.pft.terminal.core.requiredMarginUsd
import com.pft.terminal.core.roundPrice
import com.pft.terminal.core.sanitizeDecimalInput
import com.pft.terminal.core.signedMoney
import com.pft.terminal.core.ticketDefaults
import com.pft.terminal.data.dto.AccountView
import com.pft.terminal.data.dto.Book
import com.pft.terminal.data.dto.Candle
import com.pft.terminal.data.dto.PendingOrder
import com.pft.terminal.data.dto.Position
import com.pft.terminal.data.dto.Quote
import com.pft.terminal.data.dto.QuotePayload
import com.pft.terminal.data.net.ApiException
import com.pft.terminal.data.repo.TerminalRepository
import com.pft.terminal.ui.SoundCue
import kotlinx.coroutines.Job
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.util.Locale
import java.util.UUID

/** Price fields shared by the ticket, the protection editor and the pending editor. */
enum class PriceField { LIMIT, STOP, STOP_LOSS, TAKE_PROFIT }

/** The order ticket as the trader has it on screen. Closed ticket keeps lots/preview. */
data class TicketState(
    val open: Boolean = false,
    val side: Side = Side.BUY,
    val kind: OrderKind = OrderKind.MARKET,
    val lotsText: String = "0.10",
    val marginText: String = "",
    val limitText: String = "",
    val stopText: String = "",
    val stopLossText: String = "",
    val takeProfitText: String = "",
    val preview: Boolean = true,
    val error: String? = null,
    /**
     * Reused across retries of the same ticket so a lost response never becomes
     * a duplicate position; cleared on every edit that changes the order.
     */
    val idempotencyKey: String? = null,
)

/** SL/TP being edited for an open position; mirrors live onto the chart. */
data class ProtectionDraft(
    val positionId: String,
    val symbol: String,
    val side: Side,
    val entryPrice: Double,
    val lots: Double,
    val stopLossText: String,
    val takeProfitText: String = "",
    val error: String? = null,
)

/** Entry price being edited for a resting pending order. */
data class PendingEdit(
    val orderId: String,
    val symbol: String,
    val side: Side,
    val kind: OrderKind,
    val lots: Double,
    val limitText: String,
    val stopText: String,
    val error: String? = null,
)

data class TradeNotice(
    val id: Long,
    val message: String,
    val error: Boolean = false,
)

data class ChartUiState(
    val symbol: String = "EURUSD",
    val timeframe: String = "15m",
    val candles: List<Candle> = emptyList(),
    val lastPrice: Double = 0.0,
    /** The server is still building history from its own ticks — not an error. */
    val collecting: Boolean = false,
    val loading: Boolean = true,
    val error: String? = null,
    val sessionExpired: Boolean = false,
    val favourites: Set<String> = emptySet(),
    // ------------------------------------------------------------------ trading
    /** True when a trader session exists; the chart itself works without one. */
    val signedIn: Boolean = false,
    val bid: Double = 0.0,
    val ask: Double = 0.0,
    val account: AccountView? = null,
    val positions: List<Position> = emptyList(),
    val pendingOrders: List<PendingOrder> = emptyList(),
    val ticket: TicketState = TicketState(),
    val activePositionId: String? = null,
    val pendingEdit: PendingEdit? = null,
    val protection: ProtectionDraft? = null,
    val submitting: Boolean = false,
    val busyPositionId: String? = null,
    val busyPendingId: String? = null,
    val bulkBusy: Boolean = false,
    val notice: TradeNotice? = null,
)

/**
 * Owns the chart tab: the symbol and timeframe on screen, the candles, and the
 * trading around them (quotes, the open book, the ticket, position protection
 * and pending orders).
 *
 * The chart poll, the quote poll and the account poll run independently: a slow
 * candle rebuild must never freeze the BUY/SELL prices, and a failed book read
 * must never blank the chart. A change of symbol or timeframe cancels the
 * in-flight candle poll and starts a new loop; late answers for a symbol the
 * user has already left are dropped.
 */
class ChartViewModel(private val repository: TerminalRepository) : ViewModel() {

    private val _state = MutableStateFlow(ChartUiState())
    val state: StateFlow<ChartUiState> = _state.asStateFlow()

    /**
     * True while a trading sheet (ticket, position, protection, pending editor)
     * covers the bottom of the chart. Exposed on its own so the shell only
     * recomposes when a sheet opens or closes, not on every quote tick.
     */
    val sheetOpen: StateFlow<Boolean> = state
        .map { current ->
            current.ticket.open ||
                current.protection != null ||
                current.pendingEdit != null ||
                current.activePositionId != null
        }
        .distinctUntilChanged()
        .stateIn(viewModelScope, SharingStarted.Eagerly, false)

    /** One-shot sound cues for trade outcomes; the screen plays them. */
    private val _cues = MutableSharedFlow<SoundCue>(extraBufferCapacity = 8)
    val cues: SharedFlow<SoundCue> = _cues.asSharedFlow()

    private var started = false
    private var pollJob: Job? = null
    private val backgroundJobs = mutableListOf<Job>()
    private var latestQuotes: List<Quote> = emptyList()
    private var noticeSeq = 0L
    /** Account the trading state currently belongs to; a change means a switch. */
    private var lastAccountId: String? = null

    fun start() {
        if (started) return
        started = true
        _state.value = _state.value.copy(signedIn = repository.session.value != null)
        backgroundJobs += viewModelScope.launch {
            val favourites = runCatching { repository.readFavourites() }.getOrDefault(emptySet())
            _state.value = _state.value.copy(favourites = favourites)
        }
        backgroundJobs += viewModelScope.launch {
            if (repository.session.value == null) return@launch
            val book = runCatching { repository.cachedBook() }.getOrNull() ?: return@launch
            applyBook(book)
        }
        // The chart is public; quotes and the book exist only while signed in.
        backgroundJobs += viewModelScope.launch {
            repository.session.collect { session ->
                val signedIn = session != null
                val accountId = session?.accountId
                val current = _state.value
                if (signedIn == current.signedIn && accountId == lastAccountId) return@collect
                val switched = signedIn && lastAccountId != null && accountId != lastAccountId
                lastAccountId = accountId
                if (signedIn) {
                    _state.value = if (switched) {
                        // A different account: wipe the previous book, ticket and
                        // protection before the first poll of the new one lands.
                        current.copy(
                            signedIn = true,
                            sessionExpired = false,
                            account = null,
                            positions = emptyList(),
                            pendingOrders = emptyList(),
                            ticket = current.ticket.copy(open = false, error = null),
                            activePositionId = null,
                            pendingEdit = null,
                            protection = null,
                            submitting = false,
                            busyPositionId = null,
                            busyPendingId = null,
                            bulkBusy = false,
                            notice = null,
                        )
                    } else {
                        current.copy(signedIn = true, sessionExpired = false)
                    }
                    // Do not wait for the next 5 s book tick after sign-in or switch.
                    refreshAccount()
                } else {
                    lastAccountId = null
                    _state.value = current.copy(
                        signedIn = false,
                        // The expiry flag already did its job (the session was
                        // forgotten); clearing it here keeps the next sign-in clean.
                        sessionExpired = false,
                        bid = 0.0,
                        ask = 0.0,
                        account = null,
                        positions = emptyList(),
                        pendingOrders = emptyList(),
                        ticket = TicketState(
                            lotsText = current.ticket.lotsText,
                            preview = current.ticket.preview,
                        ),
                        activePositionId = null,
                        pendingEdit = null,
                        protection = null,
                        submitting = false,
                        busyPositionId = null,
                        busyPendingId = null,
                        bulkBusy = false,
                    )
                }
            }
        }
        restart()
        backgroundJobs += viewModelScope.launch { pollQuotes() }
        backgroundJobs += viewModelScope.launch { pollAccount() }
    }

    /** Stops polling and drops the previous session's chart/book state. */
    fun stop() {
        pollJob?.cancel()
        pollJob = null
        backgroundJobs.forEach { it.cancel() }
        backgroundJobs.clear()
        latestQuotes = emptyList()
        lastAccountId = null
        started = false
        _state.value = ChartUiState()
    }

    // ------------------------------------------------------------------ chart

    fun selectSymbol(symbol: String) {
        if (symbol == _state.value.symbol) return
        val cached = latestQuotes.firstOrNull { it.symbol == symbol }
        _state.value = _state.value.copy(
            symbol = symbol,
            candles = emptyList(),
            lastPrice = 0.0,
            collecting = false,
            loading = true,
            error = null,
            bid = cached?.bid ?: 0.0,
            ask = cached?.ask ?: 0.0,
            ticket = _state.value.ticket.copy(open = false, error = null),
            activePositionId = null,
            pendingEdit = null,
            protection = null,
        )
        restart()
    }

    fun selectTimeframe(timeframe: String) {
        if (timeframe == _state.value.timeframe) return
        _state.value = _state.value.copy(
            timeframe = timeframe,
            candles = emptyList(),
            loading = true,
            error = null,
        )
        restart()
    }

    fun toggleFavourite() {
        val symbol = _state.value.symbol
        viewModelScope.launch {
            val next = runCatching { repository.toggleFavourite(symbol) }.getOrNull() ?: return@launch
            _state.value = _state.value.copy(favourites = next)
        }
    }

    fun retry() {
        _state.value = _state.value.copy(loading = true, error = null)
        restart()
    }

    private fun restart() {
        pollJob?.cancel()
        pollJob = viewModelScope.launch { poll() }
    }

    private suspend fun poll() {
        while (currentCoroutineContext().isActive) {
            val symbol = _state.value.symbol
            val timeframe = _state.value.timeframe
            try {
                val response = repository.loadCandles(symbol, timeframe)
                if (_state.value.symbol == symbol && _state.value.timeframe == timeframe) {
                    _state.value = _state.value.copy(
                        candles = response.candles,
                        lastPrice = response.lastPrice,
                        collecting = response.collecting,
                        loading = false,
                        error = null,
                    )
                }
            } catch (error: ApiException) {
                if (error.isUnauthorized) {
                    _state.value = _state.value.copy(sessionExpired = true)
                } else if (_state.value.symbol == symbol && _state.value.timeframe == timeframe) {
                    _state.value = _state.value.copy(loading = false, error = error.message)
                }
            }
            delay(Config.CANDLE_POLL_MS)
        }
    }

    private suspend fun pollQuotes() {
        while (currentCoroutineContext().isActive) {
            if (_state.value.signedIn) {
                try {
                    val snapshot = repository.loadQuotes()
                    latestQuotes = snapshot.quotes
                    val symbol = _state.value.symbol
                    val quote = snapshot.quotes.firstOrNull { it.symbol == symbol }
                    if (quote != null && _state.value.symbol == symbol && _state.value.signedIn) {
                        _state.value = _state.value.copy(bid = quote.bid, ask = quote.ask)
                    }
                } catch (error: ApiException) {
                    if (error.isUnauthorized) {
                        _state.value = _state.value.copy(sessionExpired = true)
                    }
                    // Keep the last quote; the candle poll owns the chart error banner.
                }
            }
            delay(Config.QUOTE_POLL_MS)
        }
    }

    private suspend fun pollAccount() {
        while (currentCoroutineContext().isActive) {
            if (_state.value.signedIn) {
                try {
                    val snapshot = repository.loadAccount()
                    applyBook(snapshot.book)
                } catch (error: ApiException) {
                    if (error.isUnauthorized) {
                        _state.value = _state.value.copy(sessionExpired = true)
                    }
                }
            }
            delay(Config.ACCOUNT_POLL_MS)
        }
    }

    private fun refreshAccount() {
        if (!_state.value.signedIn) return
        viewModelScope.launch {
            try {
                applyBook(repository.loadAccount().book)
            } catch (error: ApiException) {
                if (error.isUnauthorized) _state.value = _state.value.copy(sessionExpired = true)
            }
        }
    }

    private fun applyBook(book: Book) {
        // A late response for a session that was already closed must not repopulate the book.
        if (!started || !_state.value.signedIn) return
        val current = _state.value
        val positions = book.positions.filter { it.status.isEmpty() || it.status == "OPEN" }
        val pending = book.pendingOrders.filter { it.status.isEmpty() || it.status == "PENDING" }
        val activePositionId = current.activePositionId?.takeIf { id -> positions.any { it.id == id } }
        val protection = current.protection?.takeIf { draft -> positions.any { it.id == draft.positionId } }
        val pendingEdit = current.pendingEdit?.takeIf { edit -> pending.any { it.id == edit.orderId } }
        val updated = current.copy(
            account = book.account,
            positions = positions,
            pendingOrders = pending,
            activePositionId = activePositionId,
            protection = protection,
            pendingEdit = pendingEdit,
        )
        // Margin preview depends on the account leverage, which is unknown
        // until the first book arrives: refresh it once the account is known.
        val ticket = if (updated.ticket.open &&
            (current.account?.leverage != book.account.leverage || updated.ticket.marginText.isEmpty())
        ) {
            ticketWithMargin(updated, updated.ticket)
        } else {
            updated.ticket
        }
        _state.value = updated.copy(ticket = ticket)
    }

    // ------------------------------------------------------------------ ticket

    fun openTicket(side: Side, kind: OrderKind = OrderKind.MARKET) {
        val current = _state.value
        val ticket = seedTicket(current, side, kind, current.ticket)
        _state.value = current.copy(
            ticket = ticket,
            activePositionId = null,
            pendingEdit = null,
            protection = null,
        )
    }

    fun dismissTicket() {
        val current = _state.value
        _state.value = current.copy(ticket = current.ticket.copy(open = false, error = null))
    }

    fun setTicketSide(side: Side) {
        val current = _state.value
        if (current.ticket.side == side) return
        _state.value = current.copy(ticket = seedTicket(current, side, current.ticket.kind, current.ticket))
    }

    fun setOrderKind(kind: OrderKind) {
        val current = _state.value
        if (current.ticket.kind == kind) return
        _state.value = current.copy(ticket = seedTicket(current, current.ticket.side, kind, current.ticket))
    }

    fun setLots(text: String) {
        val current = _state.value
        val cleaned = sanitizeDecimalInput(text)
        val next = ticketWithMargin(current, current.ticket.copy(lotsText = cleaned, error = null))
        _state.value = current.copy(ticket = next)
    }

    fun setTicketMargin(text: String) {
        val current = _state.value
        val cleaned = sanitizeDecimalInput(text)
        val budget = parseDecimal(cleaned)
        val entry = current.ticketEntry()
        val leverage = current.account?.leverage ?: 0
        val lots = if (budget != null) floorLots(lotsForMarginUsd(current.symbol, budget, entry, leverage)) else 0.0
        val lotsText = if (lots >= MIN_LOTS) formatLots(lots) else ""
        _state.value = current.copy(
            ticket = current.ticket.copy(marginText = cleaned, lotsText = lotsText, error = null, idempotencyKey = null),
        )
    }

    fun bumpLots(delta: Double) {
        val current = _state.value
        val lots = parseDecimal(current.ticket.lotsText) ?: 0.1
        val next = normalizeLots((lots + delta).coerceIn(MIN_LOTS, MAX_LOTS))
        val ticket = ticketWithMargin(current, current.ticket.copy(lotsText = formatLots(next), error = null))
        _state.value = current.copy(ticket = ticket)
    }

    fun setTicketLotsPreset(lots: Double) {
        val current = _state.value
        val next = normalizeLots(lots.coerceIn(MIN_LOTS, MAX_LOTS))
        val ticket = ticketWithMargin(current, current.ticket.copy(lotsText = formatLots(next), error = null))
        _state.value = current.copy(ticket = ticket)
    }

    fun setTicketPreview(enabled: Boolean) {
        val current = _state.value
        _state.value = current.copy(ticket = current.ticket.copy(preview = enabled))
    }

    fun setTicketPrice(field: PriceField, text: String) {
        val current = _state.value
        val cleaned = sanitizeDecimalInput(text)
        val t = current.ticket
        val next = when (field) {
            PriceField.LIMIT -> t.copy(limitText = cleaned, error = null, idempotencyKey = null)
            PriceField.STOP -> t.copy(stopText = cleaned, error = null, idempotencyKey = null)
            PriceField.STOP_LOSS -> t.copy(stopLossText = cleaned, error = null, idempotencyKey = null)
            PriceField.TAKE_PROFIT -> t.copy(takeProfitText = cleaned, error = null, idempotencyKey = null)
        }
        _state.value = current.copy(ticket = next)
    }

    fun bumpTicketPrice(field: PriceField, direction: Int) {
        val current = _state.value
        val t = current.ticket
        val symbol = current.symbol
        val fallback = current.ticketEntry()
        val next = when (field) {
            PriceField.LIMIT -> t.copy(limitText = stepPrice(symbol, t.limitText, fallback, direction), error = null, idempotencyKey = null)
            PriceField.STOP -> t.copy(stopText = stepPrice(symbol, t.stopText, fallback, direction), error = null, idempotencyKey = null)
            PriceField.STOP_LOSS -> t.copy(stopLossText = stepPrice(symbol, t.stopLossText, fallback, direction), error = null, idempotencyKey = null)
            PriceField.TAKE_PROFIT -> t.copy(takeProfitText = stepPrice(symbol, t.takeProfitText, fallback, direction), error = null, idempotencyKey = null)
        }
        _state.value = current.copy(ticket = next)
    }

    fun submitTicket() {
        val current = _state.value
        if (current.submitting) return
        val error = ticketValidationError(current)
        if (error != null) {
            _state.value = current.copy(ticket = current.ticket.copy(error = error))
            _cues.tryEmit(SoundCue.Error)
            return
        }
        val t = current.ticket
        val symbol = current.symbol
        val lots = normalizeLots(parseDecimal(t.lotsText) ?: return)
        val stopLoss = parseDecimal(t.stopLossText)
        val takeProfit = parseDecimal(t.takeProfitText)
        val limit = parseDecimal(t.limitText)
        val stop = parseDecimal(t.stopText)
        val quote = QuotePayload(current.bid, current.ask)
        val entry = current.ticketEntry()
        val idempotencyKey = t.idempotencyKey ?: UUID.randomUUID().toString()
        _state.value = current.copy(
            submitting = true,
            ticket = t.copy(error = null, idempotencyKey = idempotencyKey),
        )

        viewModelScope.launch {
            try {
                val envelope = if (t.kind == OrderKind.MARKET) {
                    repository.placeOrder(symbol, t.side.name, lots, stopLoss, takeProfit, quote, idempotencyKey)
                } else {
                    repository.placePendingOrder(
                        symbol = symbol,
                        side = t.side.name,
                        orderType = t.kind.wire,
                        lots = lots,
                        limitPrice = if (t.kind == OrderKind.LIMIT || t.kind == OrderKind.STOP_LIMIT) limit else null,
                        stopPrice = if (t.kind == OrderKind.STOP || t.kind == OrderKind.STOP_LIMIT) stop else null,
                        stopLoss = stopLoss,
                        takeProfit = takeProfit,
                        quote = quote,
                        idempotencyKey = idempotencyKey,
                    )
                }
                envelope.book?.let { applyBook(it) }
                val message = if (t.kind == OrderKind.MARKET) {
                    val fill = envelope.position?.entryPrice?.takeIf { it > 0.0 } ?: entry
                    "Filled: ${t.side.name} ${formatLots(lots)} $symbol at ${formatPrice(symbol, fill)}"
                } else {
                    "${t.kind.label} order placed: ${t.side.name} ${formatLots(lots)} $symbol at ${formatPrice(symbol, entry)}"
                }
                val previous = _state.value.ticket
                _state.value = _state.value.copy(
                    submitting = false,
                    ticket = TicketState(
                        open = false,
                        lotsText = previous.lotsText,
                        marginText = previous.marginText,
                        preview = previous.preview,
                    ),
                    notice = notice(message),
                )
                _cues.tryEmit(if (t.kind == OrderKind.MARKET) SoundCue.OrderOpened else SoundCue.PendingPlaced)
                refreshAccount()
            } catch (failure: ApiException) {
                if (failure.isUnauthorized) {
                    _state.value = _state.value.copy(submitting = false, sessionExpired = true)
                    return@launch
                }
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    submitting = false,
                    ticket = _state.value.ticket.copy(error = failure.message),
                )
            } catch (failure: Exception) {
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    submitting = false,
                    ticket = _state.value.ticket.copy(error = failure.message ?: "The order could not be placed."),
                )
            }
        }
    }

    // ------------------------------------------------------------------ positions

    fun openPosition(positionId: String) {
        val current = _state.value
        _state.value = current.copy(
            activePositionId = positionId,
            protection = null,
            pendingEdit = null,
            ticket = current.ticket.copy(open = false, error = null),
        )
    }

    fun closePanel() {
        val current = _state.value
        _state.value = current.copy(activePositionId = null, pendingEdit = null, protection = null)
    }

    fun beginProtectionEdit(positionId: String) {
        val current = _state.value
        val position = current.positions.firstOrNull { it.id == positionId } ?: return
        val side = if (position.side == "BUY") Side.BUY else Side.SELL
        val defaults = ticketDefaults(position.symbol, side, position.entryPrice, OrderKind.MARKET)
        val draft = ProtectionDraft(
            positionId = position.id,
            symbol = position.symbol,
            side = side,
            entryPrice = position.entryPrice,
            lots = position.openLots(),
            stopLossText = formatPrice(position.symbol, position.stopLoss ?: defaults.stopLoss),
            takeProfitText = formatPrice(position.symbol, position.takeProfit ?: defaults.takeProfit),
        )
        _state.value = current.copy(
            protection = draft,
            activePositionId = positionId,
            pendingEdit = null,
            ticket = current.ticket.copy(open = false, error = null),
        )
    }

    fun setProtectionPrice(field: PriceField, text: String) {
        val current = _state.value
        val draft = current.protection ?: return
        val cleaned = sanitizeDecimalInput(text)
        val next = when (field) {
            PriceField.STOP_LOSS -> draft.copy(stopLossText = cleaned, error = null)
            PriceField.TAKE_PROFIT -> draft.copy(takeProfitText = cleaned, error = null)
            else -> draft
        }
        _state.value = current.copy(protection = next)
    }

    fun bumpProtectionPrice(field: PriceField, direction: Int) {
        val current = _state.value
        val draft = current.protection ?: return
        val next = when (field) {
            PriceField.STOP_LOSS -> draft.copy(
                stopLossText = stepPrice(draft.symbol, draft.stopLossText, draft.entryPrice, direction),
                error = null,
            )
            PriceField.TAKE_PROFIT -> draft.copy(
                takeProfitText = stepPrice(draft.symbol, draft.takeProfitText, draft.entryPrice, direction),
                error = null,
            )
            else -> draft
        }
        _state.value = current.copy(protection = next)
    }

    fun saveProtection() {
        val current = _state.value
        val draft = current.protection ?: return
        if (current.busyPositionId != null) return
        val error = protectionValidationError(draft)
        if (error != null) {
            _state.value = current.copy(protection = draft.copy(error = error))
            return
        }
        val stopLoss = parseDecimal(draft.stopLossText)
        val takeProfit = parseDecimal(draft.takeProfitText)
        _state.value = current.copy(busyPositionId = draft.positionId, protection = draft.copy(error = null))
        viewModelScope.launch {
            try {
                val envelope = repository.updateProtection(
                    draft.positionId,
                    stopLoss,
                    takeProfit,
                    QuotePayload(current.bid, current.ask),
                )
                envelope.book?.let { applyBook(it) }
                _state.value = _state.value.copy(
                    busyPositionId = null,
                    protection = _state.value.protection?.takeIf { it.positionId != draft.positionId },
                    notice = notice("Protection updated"),
                )
                _cues.tryEmit(SoundCue.ProtectionChanged)
                refreshAccount()
            } catch (failure: ApiException) {
                if (!failure.isUnauthorized) _cues.tryEmit(SoundCue.Error)
                handlePositionFailure(draft.positionId, failure) { message ->
                    _state.value.protection?.takeIf { it.positionId == draft.positionId }?.copy(error = message)
                }
            } catch (failure: Exception) {
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    busyPositionId = null,
                    protection = _state.value.protection?.copy(error = failure.message ?: "Protection could not be saved."),
                )
            }
        }
    }

    fun removeProtection() {
        val current = _state.value
        val draft = current.protection ?: return
        if (current.busyPositionId != null) return
        _state.value = current.copy(busyPositionId = draft.positionId, protection = draft.copy(error = null))
        viewModelScope.launch {
            try {
                val envelope = repository.updateProtection(
                    draft.positionId,
                    null,
                    null,
                    QuotePayload(current.bid, current.ask),
                )
                envelope.book?.let { applyBook(it) }
                _state.value = _state.value.copy(
                    busyPositionId = null,
                    protection = _state.value.protection?.takeIf { it.positionId != draft.positionId },
                    notice = notice("Protection removed"),
                )
                _cues.tryEmit(SoundCue.ProtectionChanged)
                refreshAccount()
            } catch (failure: ApiException) {
                if (!failure.isUnauthorized) _cues.tryEmit(SoundCue.Error)
                handlePositionFailure(draft.positionId, failure) { message ->
                    _state.value.protection?.takeIf { it.positionId == draft.positionId }?.copy(error = message)
                }
            } catch (failure: Exception) {
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    busyPositionId = null,
                    protection = _state.value.protection?.copy(error = failure.message ?: "Protection could not be removed."),
                )
            }
        }
    }

    /** `lots = null` closes the whole position; a value closes that slice only. */
    fun closePosition(positionId: String, lots: Double?) {
        val current = _state.value
        if (current.busyPositionId != null) return
        val position = current.positions.firstOrNull { it.id == positionId } ?: return
        val open = position.openLots()
        val closeLots = lots?.let { normalizeLots(it) }
        if (closeLots != null && (closeLots < MIN_LOTS || closeLots > open + 1e-6)) {
            _state.value = current.copy(
                notice = notice("Enter between 0.01 and ${formatLots(open)} lots to close.", error = true),
            )
            _cues.tryEmit(SoundCue.Error)
            return
        }
        _state.value = current.copy(busyPositionId = positionId)
        viewModelScope.launch {
            try {
                val envelope = repository.closePosition(positionId, closeLots, null)
                envelope.book?.let { applyBook(it) }
                val realized = envelope.trade?.netPnl ?: envelope.trade?.pnl
                val full = closeLots == null || closeLots >= open - 1e-6
                val message = buildString {
                    append(if (full) "Closed " else "Closed ${formatLots(closeLots ?: open)} of ")
                    append("${position.side} ${formatLots(open)} ${position.symbol}")
                    if (realized != null) append(" · ${signedMoney(realized)}")
                }
                val latest = _state.value
                _state.value = latest.copy(
                    busyPositionId = null,
                    activePositionId = latest.activePositionId?.takeIf { id -> latest.positions.any { it.id == id } },
                    protection = latest.protection?.takeIf { draft -> latest.positions.any { it.id == draft.positionId } },
                    notice = notice(message),
                )
                _cues.tryEmit(SoundCue.OrderClosed)
                refreshAccount()
            } catch (failure: ApiException) {
                if (failure.isUnauthorized) {
                    _state.value = _state.value.copy(busyPositionId = null, sessionExpired = true)
                    return@launch
                }
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    busyPositionId = null,
                    notice = notice(failure.message, error = true),
                )
            } catch (failure: Exception) {
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    busyPositionId = null,
                    notice = notice(failure.message ?: "The position could not be closed.", error = true),
                )
            }
        }
    }

    // ------------------------------------------------------------------ pending orders

    fun openPending(orderId: String) {
        val current = _state.value
        val order = current.pendingOrders.firstOrNull { it.id == orderId } ?: return
        val kind = pendingKind(order.type)
        val side = if (order.side == "BUY") Side.BUY else Side.SELL
        val stopValue = order.stopPrice ?: order.limitPrice
        val edit = PendingEdit(
            orderId = order.id,
            symbol = order.symbol,
            side = side,
            kind = kind,
            lots = order.sizeLots,
            limitText = if (kind == OrderKind.STOP) "" else formatPrice(order.symbol, order.limitPrice),
            stopText = if (kind == OrderKind.LIMIT) "" else formatPrice(order.symbol, stopValue),
        )
        _state.value = current.copy(
            pendingEdit = edit,
            activePositionId = null,
            protection = null,
            ticket = current.ticket.copy(open = false, error = null),
        )
    }

    fun setPendingPrice(field: PriceField, text: String) {
        val current = _state.value
        val edit = current.pendingEdit ?: return
        val cleaned = sanitizeDecimalInput(text)
        val next = when (field) {
            PriceField.LIMIT -> edit.copy(limitText = cleaned, error = null)
            PriceField.STOP -> edit.copy(stopText = cleaned, error = null)
            else -> edit
        }
        _state.value = current.copy(pendingEdit = next)
    }

    fun bumpPendingPrice(field: PriceField, direction: Int) {
        val current = _state.value
        val edit = current.pendingEdit ?: return
        val fallback = when {
            field == PriceField.LIMIT -> parseDecimal(edit.limitText) ?: current.marketEntry(edit.side)
            else -> parseDecimal(edit.stopText) ?: current.marketEntry(edit.side)
        }
        val next = when (field) {
            PriceField.LIMIT -> edit.copy(limitText = stepPrice(edit.symbol, edit.limitText, fallback, direction), error = null)
            PriceField.STOP -> edit.copy(stopText = stepPrice(edit.symbol, edit.stopText, fallback, direction), error = null)
            else -> edit
        }
        _state.value = current.copy(pendingEdit = next)
    }

    fun savePendingEdit() {
        val current = _state.value
        val edit = current.pendingEdit ?: return
        if (current.busyPendingId != null) return
        val error = pendingEditValidationError(edit, current.bid, current.ask)
        if (error != null) {
            _state.value = current.copy(pendingEdit = edit.copy(error = error))
            return
        }
        val limit = if (edit.kind == OrderKind.LIMIT || edit.kind == OrderKind.STOP_LIMIT) parseDecimal(edit.limitText) else null
        val stop = if (edit.kind == OrderKind.STOP || edit.kind == OrderKind.STOP_LIMIT) parseDecimal(edit.stopText) else null
        _state.value = current.copy(busyPendingId = edit.orderId, pendingEdit = edit.copy(error = null))
        viewModelScope.launch {
            try {
                val envelope = repository.modifyPendingOrder(
                    edit.orderId,
                    limit,
                    stop,
                    QuotePayload(current.bid, current.ask),
                )
                envelope.book?.let { applyBook(it) }
                _state.value = _state.value.copy(
                    busyPendingId = null,
                    pendingEdit = _state.value.pendingEdit?.takeIf { it.orderId != edit.orderId },
                    notice = notice("Pending order updated"),
                )
                _cues.tryEmit(SoundCue.ProtectionChanged)
                refreshAccount()
            } catch (failure: ApiException) {
                if (!failure.isUnauthorized) _cues.tryEmit(SoundCue.Error)
                handlePendingFailure(edit.orderId, failure) { message ->
                    _state.value.pendingEdit?.takeIf { it.orderId == edit.orderId }?.copy(error = message)
                }
            } catch (failure: Exception) {
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    busyPendingId = null,
                    pendingEdit = _state.value.pendingEdit?.copy(error = failure.message ?: "The order could not be updated."),
                )
            }
        }
    }

    fun cancelPending(orderId: String) {
        val current = _state.value
        if (current.busyPendingId != null) return
        _state.value = current.copy(busyPendingId = orderId)
        viewModelScope.launch {
            try {
                val envelope = repository.cancelPendingOrder(orderId)
                envelope.book?.let { applyBook(it) }
                _state.value = _state.value.copy(
                    busyPendingId = null,
                    pendingEdit = _state.value.pendingEdit?.takeIf { it.orderId != orderId },
                    notice = notice("Pending order cancelled"),
                )
                _cues.tryEmit(SoundCue.PendingCancelled)
                refreshAccount()
            } catch (failure: ApiException) {
                if (failure.isUnauthorized) {
                    _state.value = _state.value.copy(busyPendingId = null, sessionExpired = true)
                    return@launch
                }
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    busyPendingId = null,
                    pendingEdit = _state.value.pendingEdit?.takeIf { it.orderId != orderId }?.copy(error = failure.message),
                    notice = notice(failure.message, error = true),
                )
            } catch (failure: Exception) {
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    busyPendingId = null,
                    notice = notice(failure.message ?: "The order could not be cancelled.", error = true),
                )
            }
        }
    }

    // ------------------------------------------------------------------ bulk

    fun closeAllPositions() {
        val current = _state.value
        if (current.bulkBusy) return
        _state.value = current.copy(bulkBusy = true)
        viewModelScope.launch {
            try {
                val envelope = repository.closeAll()
                envelope.book?.let { applyBook(it) }
                val closed = envelope.closed ?: 0
                _state.value = _state.value.copy(
                    bulkBusy = false,
                    activePositionId = null,
                    protection = null,
                    notice = notice(if (closed == 1) "Closed 1 position" else "Closed $closed positions"),
                )
                _cues.tryEmit(SoundCue.OrderClosed)
                refreshAccount()
            } catch (failure: ApiException) {
                if (failure.isUnauthorized) {
                    _state.value = _state.value.copy(bulkBusy = false, sessionExpired = true)
                    return@launch
                }
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(bulkBusy = false, notice = notice(failure.message, error = true))
            } catch (failure: Exception) {
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    bulkBusy = false,
                    notice = notice(failure.message ?: "Positions could not be closed.", error = true),
                )
            }
        }
    }

    fun cancelAllPending() {
        val current = _state.value
        if (current.bulkBusy) return
        _state.value = current.copy(bulkBusy = true)
        viewModelScope.launch {
            try {
                val envelope = repository.cancelAll()
                envelope.book?.let { applyBook(it) }
                val cancelled = envelope.cancelled ?: 0
                _state.value = _state.value.copy(
                    bulkBusy = false,
                    pendingEdit = null,
                    notice = notice(if (cancelled == 1) "Cancelled 1 pending order" else "Cancelled $cancelled pending orders"),
                )
                _cues.tryEmit(SoundCue.PendingCancelled)
                refreshAccount()
            } catch (failure: ApiException) {
                if (failure.isUnauthorized) {
                    _state.value = _state.value.copy(bulkBusy = false, sessionExpired = true)
                    return@launch
                }
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(bulkBusy = false, notice = notice(failure.message, error = true))
            } catch (failure: Exception) {
                _cues.tryEmit(SoundCue.Error)
                _state.value = _state.value.copy(
                    bulkBusy = false,
                    notice = notice(failure.message ?: "Pending orders could not be cancelled.", error = true),
                )
            }
        }
    }

    // ------------------------------------------------------------------ chart drag

    /** A level line on the chart was dragged to [price] (already rounded by the chart). */
    fun dragLevel(id: String, price: Double) {
        val current = _state.value
        val symbol = current.symbol
        val formatted = formatPrice(symbol, price)
        when (id) {
            LEVEL_TICKET_SL -> _state.value = current.copy(
                ticket = current.ticket.copy(stopLossText = formatted, error = null, idempotencyKey = null),
            )
            LEVEL_TICKET_TP -> _state.value = current.copy(
                ticket = current.ticket.copy(takeProfitText = formatted, error = null, idempotencyKey = null),
            )
            LEVEL_TICKET_LIMIT -> _state.value = current.copy(
                ticket = current.ticket.copy(limitText = formatted, error = null, idempotencyKey = null),
            )
            LEVEL_TICKET_STOP -> _state.value = current.copy(
                ticket = current.ticket.copy(stopText = formatted, error = null, idempotencyKey = null),
            )
            LEVEL_PROTECT_SL -> current.protection?.let { draft ->
                _state.value = current.copy(protection = draft.copy(stopLossText = formatted, error = null))
            }
            LEVEL_PROTECT_TP -> current.protection?.let { draft ->
                _state.value = current.copy(protection = draft.copy(takeProfitText = formatted, error = null))
            }
            LEVEL_PENDING_LIMIT -> current.pendingEdit?.let { edit ->
                _state.value = current.copy(pendingEdit = edit.copy(limitText = formatted, error = null))
            }
            LEVEL_PENDING_STOP -> current.pendingEdit?.let { edit ->
                _state.value = current.copy(pendingEdit = edit.copy(stopText = formatted, error = null))
            }
        }
    }

    fun clearNotice() {
        _state.value = _state.value.copy(notice = null)
    }

    // ------------------------------------------------------------------ helpers

    private fun notice(message: String, error: Boolean = false): TradeNotice =
        TradeNotice(++noticeSeq, message, error)

    private fun seedTicket(
        base: ChartUiState,
        side: Side,
        kind: OrderKind,
        source: TicketState,
    ): TicketState {
        val symbol = base.symbol
        val entry = marketEntryPrice(symbol, side, base.bid, base.ask, base.lastPrice)
        val defaults = ticketDefaults(symbol, side, entry, kind)
        val seeded = source.copy(
            open = true,
            side = side,
            kind = kind,
            limitText = defaults.limitPrice?.let { formatPrice(symbol, it) } ?: "",
            stopText = defaults.stopPrice?.let { formatPrice(symbol, it) } ?: "",
            stopLossText = formatPrice(symbol, defaults.stopLoss),
            takeProfitText = formatPrice(symbol, defaults.takeProfit),
            error = null,
            idempotencyKey = null,
        )
        return ticketWithMargin(base, seeded)
    }

    private fun ticketWithMargin(state: ChartUiState, ticket: TicketState): TicketState {
        val lots = parseDecimal(ticket.lotsText)?.let { normalizeLots(it) }
        if (lots == null || lots < MIN_LOTS || lots > MAX_LOTS) {
            return ticket.copy(marginText = "", idempotencyKey = null)
        }
        val entry = ticketEntryPrice(state.symbol, ticket.side, ticket.kind, ticket.limitText, ticket.stopText, state.bid, state.ask, state.lastPrice)
        val margin = requiredMarginUsd(state.symbol, lots, entry, state.account?.leverage ?: 0)
        return ticket.copy(
            marginText = if (margin > 0.0) String.format(Locale.US, "%.2f", margin) else "",
            idempotencyKey = null,
        )
    }

    private fun stepPrice(symbol: String, text: String, fallback: Double, direction: Int): String {
        val meta = instrument(symbol)
        val current = parseDecimal(text) ?: fallback
        val next = roundPrice(current + direction * priceStep(symbol), meta.priceDecimals)
            .coerceAtLeast(priceStep(symbol) / 10.0)
        return formatPrice(symbol, next)
    }

    private fun handlePositionFailure(positionId: String, failure: ApiException, applyError: (String) -> ProtectionDraft?) {
        if (failure.isUnauthorized) {
            _state.value = _state.value.copy(busyPositionId = null, sessionExpired = true)
            return
        }
        _state.value = _state.value.copy(busyPositionId = null, protection = applyError(failure.message))
    }

    private fun handlePendingFailure(orderId: String, failure: ApiException, applyError: (String) -> PendingEdit?) {
        if (failure.isUnauthorized) {
            _state.value = _state.value.copy(busyPendingId = null, sessionExpired = true)
            return
        }
        _state.value = _state.value.copy(busyPendingId = null, pendingEdit = applyError(failure.message))
    }

    class Factory(private val repository: TerminalRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            ChartViewModel(repository) as T
    }
}
