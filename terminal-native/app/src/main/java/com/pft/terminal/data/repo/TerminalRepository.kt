package com.pft.terminal.data.repo

import com.pft.terminal.core.Config
import com.pft.terminal.data.cache.CachedSession
import com.pft.terminal.data.cache.SnapshotCache
import com.pft.terminal.data.dto.Book
import com.pft.terminal.data.dto.BookEnvelope
import com.pft.terminal.data.dto.CandlesResponse
import com.pft.terminal.data.dto.CancelPendingRequest
import com.pft.terminal.data.dto.CloseRequest
import com.pft.terminal.data.dto.DemoAccountRequest
import com.pft.terminal.data.dto.DemoPlansResponse
import com.pft.terminal.data.dto.MeResponse
import com.pft.terminal.data.dto.OrderRequest
import com.pft.terminal.data.dto.PendingOrderModifyRequest
import com.pft.terminal.data.dto.PendingOrderRequest
import com.pft.terminal.data.dto.ProtectionRequest
import com.pft.terminal.data.dto.Quote
import com.pft.terminal.data.dto.QuotePayload
import com.pft.terminal.data.dto.QuotesResponse
import com.pft.terminal.data.dto.TraderAccount
import com.pft.terminal.data.dto.TradingEnvelope
import com.pft.terminal.data.net.ApiException
import com.pft.terminal.data.net.TerminalApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.Json
import java.util.UUID

/** Result of a sign-in attempt: a session, a step-up challenge, or a failure. */
sealed interface SignInOutcome {
    data class Success(val session: CachedSession) : SignInOutcome
    data class NeedsStepUp(val email: String, val accountId: String?) : SignInOutcome
}

data class QuotesSnapshot(
    val quotes: List<Quote>,
    val at: Long,
    val stale: Boolean,
)

data class AccountSnapshot(
    val book: Book,
    val at: Long,
    val stale: Boolean,
)

/**
 * The single data entry point for the UI.
 *
 * Reads are cache-first: the last snapshot is returned immediately and refreshed
 * from the network in the same call, so the screen never flashes empty. Writes
 * (orders, closes) will go straight to the network in M2 — there is no offline
 * order queue, and there must not be one, because a queued order would fill at a
 * price the trader never saw.
 */
class TerminalRepository(
    private val api: TerminalApi,
    private val cache: SnapshotCache,
    private val json: Json,
) {
    private val _session = MutableStateFlow<CachedSession?>(null)
    val session: StateFlow<CachedSession?> = _session.asStateFlow()

    suspend fun restoreSession() {
        _session.value = cache.readSession()
    }

    suspend fun cachedServers(): List<String> = cache.readServers()

    /** Fetches the public server list and refreshes the local cache. */
    suspend fun refreshServers(): List<String> {
        val servers = api.servers().servers
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .distinct()
            .sorted()
        if (servers.isNotEmpty()) cache.writeServers(servers)
        return servers
    }

    suspend fun lastServer(): String? = cache.readLastServer()

    suspend fun rememberServer(server: String) {
        val trimmed = server.trim()
        if (trimmed.isNotEmpty()) cache.writeLastServer(trimmed)
    }

    suspend fun signIn(login: String, server: String, password: String): SignInOutcome {
        val response = api.login(login, server, password)
        if (response.stepUp) {
            return SignInOutcome.NeedsStepUp(response.email.orEmpty(), response.accountId)
        }
        val accountId = response.accountId
            ?: throw ApiException(0, "The server did not return a trading account.")
        val session = CachedSession(
            accountId = accountId,
            displayId = runCatching { api.account(accountId).book?.account?.displayId }.getOrNull(),
            traderName = response.trader?.name,
        )
        cache.writeSession(session)
        _session.value = session
        return SignInOutcome.Success(session)
    }

    suspend fun completeStepUp(email: String, code: String): SignInOutcome {
        val response = api.verifyStepUp(email, code)
        val accountId = response.accountId
            ?: throw ApiException(0, "Verification succeeded but no account came back.")
        val session = CachedSession(
            accountId = accountId,
            displayId = runCatching { api.account(accountId).book?.account?.displayId }.getOrNull(),
            traderName = response.trader?.name,
        )
        cache.writeSession(session)
        _session.value = session
        return SignInOutcome.Success(session)
    }

    suspend fun signOut() {
        runCatching { api.logout() }
        cache.clearSession()
        _session.value = null
    }

    /** Drop the local session without touching the server (expired cookie). */
    suspend fun forgetSession() {
        cache.clearSession()
        _session.value = null
    }

    // ------------------------------------------------------------------ accounts
    //
    // The account list, demo plans and demo creation all come from the server:
    // the phone never decides which sizes exist, what the rules are, or whether
    // the demo cap is reached. The app only renders the server's answer.

    suspend fun loadAccounts(): MeResponse = api.me()

    suspend fun loadDemoPlans(): DemoPlansResponse = api.demoPlans()

    suspend fun createDemoAccount(
        planSize: Int,
        challengeType: String,
        drawdownMode: String,
    ): TraderAccount {
        val response = api.createDemoAccount(
            DemoAccountRequest(
                planSize = planSize,
                challengeType = challengeType,
                drawdownMode = drawdownMode,
            ),
        )
        return response.account
            ?: throw ApiException(0, response.error ?: "The demo account could not be created.")
    }

    /**
     * Switches the live trading account: the cached book of the old account is
     * dropped, the session is repointed and the choice is persisted server-side
     * so the next launch opens on the same account.
     */
    suspend fun switchAccount(accountId: String, displayId: String?) {
        val current = _session.value ?: throw ApiException(401, "Not signed in.")
        if (current.accountId == accountId) return
        cache.clearBook()
        val next = current.copy(
            accountId = accountId,
            displayId = displayId?.takeIf { it.isNotBlank() } ?: current.displayId,
        )
        cache.writeSession(next)
        _session.value = next
        // Losing the persisted preference is not fatal: the switch already took
        // effect locally and the next switch will try again.
        runCatching { api.setActiveAccount(accountId) }
    }

    suspend fun loadQuotes(): QuotesSnapshot {
        val cached = cache.readQuotes()
        val fallback = cached?.let { (jsonText, at) ->
            runCatching {
                val decoded = json.decodeFromString(QuotesResponse.serializer(), jsonText)
                QuotesSnapshot(decoded.quotes, at, stale = true)
            }.getOrNull()
        }
        return try {
            val fresh: QuotesResponse = api.quotes()
            val at = System.currentTimeMillis()
            cache.writeQuotes(json.encodeToString(QuotesResponse.serializer(), fresh), at)
            QuotesSnapshot(fresh.quotes, at, stale = false)
        } catch (error: ApiException) {
            if (error.isUnauthorized) throw error
            fallback ?: throw error
        }
    }

    suspend fun loadAccount(): AccountSnapshot {
        val accountId = _session.value?.accountId
            ?: throw ApiException(401, "Not signed in.")
        val cached = cache.readBook()
        val fallback = cached?.let { (jsonText, at) ->
            runCatching {
                val decoded = json.decodeFromString(BookEnvelope.serializer(), jsonText)
                decoded.book?.let { AccountSnapshot(it, at, stale = true) }
            }.getOrNull()
        }
        return try {
            val envelope = api.account(accountId)
            // A response for an account the trader already switched away from
            // must not be cached or shown as the current book.
            if (_session.value?.accountId != accountId) throw ApiException(0, "Account switched.")
            // Success bodies are `{ "book": {...} }` — the server strips its own
            // `ok` flag (see `respond()` in lib/trading/http.ts), so the book is
            // the signal. Error statuses never reach here: ApiClient throws.
            val book = envelope.book
            if (book != null) {
                val at = System.currentTimeMillis()
                val stored = BookEnvelope(ok = true, book = book)
                cache.writeBook(json.encodeToString(BookEnvelope.serializer(), stored), at)
                AccountSnapshot(book, at, stale = false)
            } else {
                throw ApiException(0, envelope.error ?: "The account could not be loaded.")
            }
        } catch (error: ApiException) {
            if (error.isUnauthorized) throw error
            if (_session.value?.accountId != accountId) throw ApiException(0, "Account switched.")
            fallback ?: throw error
        }
    }

    /**
     * Candles are fetched on demand and not persisted: the server already keeps
     * the authoritative tick history, and a stale chart is worse than a spinner.
     */
    suspend fun loadCandles(symbol: String, timeframe: String): CandlesResponse =
        api.candles(symbol, timeframe)

    // ------------------------------------------------------------------ trading
    //
    // Every mutation goes straight to the network. There is no offline queue on
    // purpose: a queued order would fill at a price the trader never saw. The
    // fresh book that the server returns with each mutation is written to the
    // cache so the next cold start opens on the post-trade state, not the old one.

    suspend fun cachedBook(): Book? {
        val (text, _) = cache.readBook() ?: return null
        return runCatching { json.decodeFromString(BookEnvelope.serializer(), text).book }.getOrNull()
    }

    suspend fun placeOrder(
        symbol: String,
        side: String,
        lots: Double,
        stopLoss: Double?,
        takeProfit: Double?,
        quote: QuotePayload?,
        idempotencyKey: String = newIdempotencyKey(),
    ): TradingEnvelope = rememberBook(
        api.placeOrder(
            OrderRequest(
                accountId = requireAccountId(),
                symbol = symbol,
                side = side,
                lots = lots,
                stopLoss = stopLoss,
                takeProfit = takeProfit,
                quote = quote,
            ),
            idempotencyKey,
        ),
    )

    suspend fun placePendingOrder(
        symbol: String,
        side: String,
        orderType: String,
        lots: Double,
        limitPrice: Double?,
        stopPrice: Double?,
        stopLoss: Double?,
        takeProfit: Double?,
        quote: QuotePayload?,
        idempotencyKey: String = newIdempotencyKey(),
    ): TradingEnvelope = rememberBook(
        api.placePendingOrder(
            PendingOrderRequest(
                accountId = requireAccountId(),
                symbol = symbol,
                side = side,
                orderType = orderType,
                lots = lots,
                limitPrice = limitPrice,
                stopPrice = stopPrice,
                stopLoss = stopLoss,
                takeProfit = takeProfit,
                quote = quote,
            ),
            idempotencyKey,
        ),
    )

    suspend fun modifyPendingOrder(
        pendingOrderId: String,
        limitPrice: Double?,
        stopPrice: Double?,
        quote: QuotePayload?,
    ): TradingEnvelope = rememberBook(
        api.modifyPendingOrder(
            PendingOrderModifyRequest(
                accountId = requireAccountId(),
                pendingOrderId = pendingOrderId,
                limitPrice = limitPrice,
                stopPrice = stopPrice,
                quote = quote,
            ),
        ),
    )

    suspend fun cancelPendingOrder(pendingOrderId: String): TradingEnvelope = rememberBook(
        api.cancelPendingOrder(
            CancelPendingRequest(accountId = requireAccountId(), pendingOrderId = pendingOrderId),
        ),
    )

    /**
     * Sends both levels every time: the server treats an absent field as "clear".
     * Callers pass the untouched side's current value so only the edited level moves.
     */
    suspend fun updateProtection(
        positionId: String,
        stopLoss: Double?,
        takeProfit: Double?,
        quote: QuotePayload?,
    ): TradingEnvelope = rememberBook(
        api.updateProtection(
            ProtectionRequest(
                positionId = positionId,
                stopLoss = stopLoss,
                takeProfit = takeProfit,
                quote = quote,
            ),
        ),
    )

    /** `lots = null` closes the whole position; a value closes that slice only. */
    suspend fun closePosition(
        positionId: String,
        lots: Double?,
        quote: QuotePayload?,
    ): TradingEnvelope = rememberBook(
        api.closePosition(
            CloseRequest(
                accountId = requireAccountId(),
                positionId = positionId,
                lots = lots,
                quote = quote,
            ),
            newIdempotencyKey(),
        ),
    )

    suspend fun closeAll(): TradingEnvelope =
        rememberBook(api.closeAll(requireAccountId(), newIdempotencyKey()))

    suspend fun cancelAll(): TradingEnvelope =
        rememberBook(api.cancelAll(requireAccountId()))

    private fun requireAccountId(): String =
        _session.value?.accountId ?: throw ApiException(401, "Not signed in.")

    private suspend fun rememberBook(envelope: TradingEnvelope): TradingEnvelope {
        val book = envelope.book
        // Only cache a book that belongs to the account that is still selected.
        if (book != null && book.account.id == _session.value?.accountId) {
            val stored = BookEnvelope(ok = true, book = book)
            cache.writeBook(
                json.encodeToString(BookEnvelope.serializer(), stored),
                System.currentTimeMillis(),
            )
        }
        return envelope
    }

    suspend fun readFavourites(): Set<String> = cache.readFavourites()

    suspend fun toggleFavourite(symbol: String): Set<String> {
        val current = cache.readFavourites()
        val next = if (symbol in current) current - symbol else current + symbol
        cache.writeFavourites(next)
        return next
    }

    /** True when a snapshot is old enough that it must not be shown as live. */
    fun isStale(at: Long, now: Long = System.currentTimeMillis()): Boolean =
        now - at > Config.STALE_AFTER_MS
}

private fun newIdempotencyKey(): String = UUID.randomUUID().toString()
