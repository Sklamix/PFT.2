package com.pft.terminal.data.repo

import com.pft.terminal.core.Config
import com.pft.terminal.data.cache.CachedSession
import com.pft.terminal.data.cache.SnapshotCache
import com.pft.terminal.data.dto.Book
import com.pft.terminal.data.dto.BookEnvelope
import com.pft.terminal.data.dto.CandlesResponse
import com.pft.terminal.data.dto.Quote
import com.pft.terminal.data.dto.QuotesResponse
import com.pft.terminal.data.net.ApiException
import com.pft.terminal.data.net.TerminalApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.Json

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

    suspend fun servers(): List<String> = api.servers().servers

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
            if (envelope.ok && envelope.book != null) {
                val at = System.currentTimeMillis()
                cache.writeBook(json.encodeToString(BookEnvelope.serializer(), envelope), at)
                AccountSnapshot(envelope.book, at, stale = false)
            } else {
                throw ApiException(0, envelope.error ?: "The account could not be loaded.")
            }
        } catch (error: ApiException) {
            if (error.isUnauthorized) throw error
            fallback ?: throw error
        }
    }

    /**
     * Candles are fetched on demand and not persisted: the server already keeps
     * the authoritative tick history, and a stale chart is worse than a spinner.
     */
    suspend fun loadCandles(symbol: String, timeframe: String): CandlesResponse =
        api.candles(symbol, timeframe)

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
