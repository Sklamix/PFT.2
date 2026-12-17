package com.pft.terminal.ui.history

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.pft.terminal.core.Config
import com.pft.terminal.data.dto.AccountView
import com.pft.terminal.data.dto.TradeHistory
import com.pft.terminal.data.net.ApiException
import com.pft.terminal.data.repo.TerminalRepository
import kotlinx.coroutines.Job
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

data class HistoryUiState(
    val trades: List<TradeHistory> = emptyList(),
    val account: AccountView? = null,
    val loading: Boolean = true,
    val stale: Boolean = false,
    val at: Long = 0L,
    val error: String? = null,
    val sessionExpired: Boolean = false,
)

/**
 * Owns the History tab: the account's most recent closed trades, taken from the
 * same account book the rest of the terminal reads (the server returns the last
 * 50 trades with net realised P&L and the close reason).
 *
 * Polls only while the tab is on screen, and paints the cached book first so
 * opening the tab never flashes an empty list. Nothing is computed here — the
 * rows and their P&L come from the server as-is.
 */
class HistoryViewModel(private val repository: TerminalRepository) : ViewModel() {

    private val _state = MutableStateFlow(HistoryUiState())
    val state: StateFlow<HistoryUiState> = _state.asStateFlow()

    private var job: Job? = null

    /** Starts polling while the tab is visible. Calling it twice is a no-op. */
    fun start() {
        if (job?.isActive == true) return
        _state.value = HistoryUiState()
        job = viewModelScope.launch { poll() }
    }

    /** Stops polling and drops the rows when the tab leaves or the session ends. */
    fun stop() {
        job?.cancel()
        job = null
        _state.value = HistoryUiState()
    }

    fun retry() {
        stop()
        start()
    }

    private suspend fun poll() {
        // Instant paint from the cached book; the poll below replaces it.
        runCatching { repository.cachedBook() }.getOrNull()?.let { book ->
            if (currentCoroutineContext().isActive) {
                _state.value = _state.value.copy(
                    trades = book.history,
                    account = book.account,
                    loading = false,
                )
            }
        }
        while (currentCoroutineContext().isActive) {
            try {
                val snapshot = repository.loadAccount()
                _state.value = _state.value.copy(
                    trades = snapshot.book.history,
                    account = snapshot.book.account,
                    loading = false,
                    stale = snapshot.stale,
                    at = snapshot.at,
                    error = null,
                )
            } catch (error: ApiException) {
                if (error.isUnauthorized) {
                    _state.value = _state.value.copy(loading = false, sessionExpired = true)
                    return
                }
                _state.value = _state.value.copy(
                    loading = false,
                    stale = true,
                    error = error.message,
                )
            }
            delay(Config.ACCOUNT_POLL_MS)
        }
    }

    class Factory(private val repository: TerminalRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            HistoryViewModel(repository) as T
    }
}
