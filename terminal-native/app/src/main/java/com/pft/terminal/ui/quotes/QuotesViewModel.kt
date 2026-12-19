package com.pft.terminal.ui.quotes

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.pft.terminal.core.Config
import com.pft.terminal.data.dto.AccountView
import com.pft.terminal.data.dto.Quote
import com.pft.terminal.data.net.ApiException
import com.pft.terminal.data.repo.TerminalRepository
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/** A quote plus the direction its bid moved since the previous poll. */
data class QuoteRow(
    val quote: Quote,
    val direction: Int,
)

data class QuotesUiState(
    val rows: List<QuoteRow> = emptyList(),
    val account: AccountView? = null,
    val stale: Boolean = false,
    val at: Long = 0L,
    val error: String? = null,
    val sessionExpired: Boolean = false,
)

/**
 * Polls quotes every second while the screen is alive, and the account book less
 * often. Polling is deliberate: the backend pushes nothing to clients, and the
 * web terminal does the same 1 s poll.
 *
 * A failed poll never clears the list — the last snapshot stays on screen and is
 * marked stale, because an empty terminal during a network blip is worse than a
 * slightly old price with a visible warning.
 */
class QuotesViewModel(private val repository: TerminalRepository) : ViewModel() {

    private val _state = MutableStateFlow(QuotesUiState())
    val state: StateFlow<QuotesUiState> = _state.asStateFlow()

    /**
     * Only the account book, so the Account tab does not recompose on every
     * quote tick — it only needs the balance and equity figures.
     */
    val account: StateFlow<AccountView?> = state
        .map { it.account }
        .distinctUntilChanged()
        .stateIn(viewModelScope, SharingStarted.Eagerly, null)

    private val lastBid = mutableMapOf<String, Double>()
    private var started = false
    private val jobs = mutableListOf<kotlinx.coroutines.Job>()
    private var accountJob: kotlinx.coroutines.Job? = null

    fun start() {
        if (started) return
        started = true
        jobs += viewModelScope.launch { pollQuotes() }
        accountJob = viewModelScope.launch { pollAccount() }
    }

    /** Stops polling and drops the previous session's state (sign-out / expiry). */
    fun stop() {
        jobs.forEach { it.cancel() }
        jobs.clear()
        accountJob?.cancel()
        accountJob = null
        lastBid.clear()
        started = false
        _state.value = QuotesUiState()
    }

    /**
     * The trader switched accounts: drop the previous account's book at once and
     * re-read it without waiting for the next poll tick. Quotes stay on screen —
     * they are the same for every account.
     */
    fun onAccountChanged() {
        if (!started) return
        _state.value = _state.value.copy(account = null, sessionExpired = false)
        accountJob?.cancel()
        accountJob = viewModelScope.launch { pollAccount() }
    }

    private suspend fun pollQuotes() {
        while (currentCoroutineContext().isActive) {
            try {
                val snapshot = repository.loadQuotes()
                val rows = snapshot.quotes
                    .map { quote ->
                        val previous = lastBid[quote.symbol]
                        lastBid[quote.symbol] = quote.bid
                        val direction = when {
                            previous == null -> 0
                            quote.bid > previous -> 1
                            quote.bid < previous -> -1
                            else -> 0
                        }
                        QuoteRow(quote, direction)
                    }
                    .sortedBy { it.quote.symbol }
                _state.value = _state.value.copy(
                    rows = rows,
                    stale = snapshot.stale,
                    at = snapshot.at,
                    error = null,
                )
            } catch (error: ApiException) {
                if (error.isUnauthorized) {
                    _state.value = _state.value.copy(sessionExpired = true)
                    return
                }
                _state.value = _state.value.copy(error = error.message, stale = true)
            }
            delay(Config.QUOTE_POLL_MS)
        }
    }

    private suspend fun pollAccount() {
        while (currentCoroutineContext().isActive) {
            try {
                val snapshot = repository.loadAccount()
                _state.value = _state.value.copy(account = snapshot.book.account)
            } catch (error: ApiException) {
                if (error.isUnauthorized) {
                    _state.value = _state.value.copy(sessionExpired = true)
                    return
                }
                // The quotes poll owns the error banner; a book failure alone
                // should not replace a working price list with an error.
            }
            delay(Config.ACCOUNT_POLL_MS)
        }
    }

    class Factory(private val repository: TerminalRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            QuotesViewModel(repository) as T
    }
}
