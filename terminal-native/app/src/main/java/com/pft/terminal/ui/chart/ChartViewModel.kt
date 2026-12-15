package com.pft.terminal.ui.chart

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.pft.terminal.core.Config
import com.pft.terminal.data.dto.Candle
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
)

/**
 * Owns the chart tab: which symbol and timeframe is shown, the candles for it,
 * and the starred symbols.
 *
 * A change of symbol or timeframe cancels the in-flight poll and starts a new
 * loop, and a response that arrives for a symbol the user has already left is
 * dropped — otherwise a slow answer for EURUSD would paint over a fresh GBPUSD.
 */
class ChartViewModel(private val repository: TerminalRepository) : ViewModel() {

    private val _state = MutableStateFlow(ChartUiState())
    val state: StateFlow<ChartUiState> = _state.asStateFlow()

    private var started = false
    private var pollJob: Job? = null

    fun start() {
        if (started) return
        started = true
        viewModelScope.launch {
            val favourites = runCatching { repository.readFavourites() }.getOrDefault(emptySet())
            _state.value = _state.value.copy(favourites = favourites)
        }
        restart()
    }

    fun selectSymbol(symbol: String) {
        if (symbol == _state.value.symbol) return
        _state.value = _state.value.copy(
            symbol = symbol,
            candles = emptyList(),
            lastPrice = 0.0,
            collecting = false,
            loading = true,
            error = null,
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
                // Drop a late answer for a symbol/timeframe the user has left.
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
                    return
                }
                if (_state.value.symbol == symbol && _state.value.timeframe == timeframe) {
                    _state.value = _state.value.copy(loading = false, error = error.message)
                }
            }
            delay(Config.CANDLE_POLL_MS)
        }
    }

    class Factory(private val repository: TerminalRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            ChartViewModel(repository) as T
    }
}
