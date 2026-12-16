package com.pft.terminal.ui.login

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.pft.terminal.data.net.ApiException
import com.pft.terminal.data.repo.SignInOutcome
import com.pft.terminal.data.repo.TerminalRepository
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class LoginUiState(
    val servers: List<String> = emptyList(),
    val loadingServers: Boolean = false,
    /** The last refresh failed (offline, server down); cached servers may still be shown. */
    val serversFailed: Boolean = false,
    val server: String = "",
    val login: String = "",
    val password: String = "",
    val busy: Boolean = false,
    val error: String? = null,
    /** Set when the server asked for an emailed six-digit code. */
    val stepUpEmail: String? = null,
    val stepUpAccountId: String? = null,
    val stepUpCode: String = "",
)

/**
 * The terminal login is not the website login: it takes a trading login, a server
 * name and the challenge password (`/api/auth/terminal-login`). The server list
 * comes from the backend, is cached locally so the picker opens populated, and
 * can be refreshed on demand; typing a server name by hand stays available.
 */
class LoginViewModel(private val repository: TerminalRepository) : ViewModel() {

    private val _state = MutableStateFlow(LoginUiState())
    val state: StateFlow<LoginUiState> = _state.asStateFlow()

    private var serversJob: Job? = null

    init {
        viewModelScope.launch {
            val cached = runCatching { repository.cachedServers() }.getOrDefault(emptyList())
            val stored = runCatching { repository.lastServer() }.getOrNull()
            val current = _state.value
            _state.value = current.copy(
                servers = if (cached.isNotEmpty()) cached else current.servers,
                server = current.server.ifBlank {
                    stored?.takeIf { it.isNotBlank() } ?: cached.firstOrNull() ?: ""
                },
            )
            refreshServers()
        }
    }

    /** Reloads the public server list; safe to call repeatedly (in-flight calls are ignored). */
    fun refreshServers() {
        if (serversJob?.isActive == true) return
        _state.value = _state.value.copy(loadingServers = true, serversFailed = false)
        serversJob = viewModelScope.launch {
            try {
                val fresh = repository.refreshServers()
                val current = _state.value
                val servers = if (fresh.isNotEmpty()) fresh else current.servers
                val chosen = current.server.trim()
                _state.value = current.copy(
                    servers = servers,
                    loadingServers = false,
                    serversFailed = false,
                    server = when {
                        chosen.isNotEmpty() -> chosen
                        servers.isNotEmpty() -> servers.first()
                        else -> ""
                    },
                )
            } catch (error: Exception) {
                val current = _state.value
                _state.value = current.copy(
                    loadingServers = false,
                    serversFailed = true,
                    server = current.server.ifBlank { current.servers.firstOrNull() ?: "" },
                )
            }
        }
    }

    fun setServer(value: String) {
        val server = value.trim()
        _state.value = _state.value.copy(server = server, error = null)
        viewModelScope.launch { runCatching { repository.rememberServer(server) } }
    }

    fun setLogin(value: String) {
        _state.value = _state.value.copy(login = value, error = null)
    }

    fun setPassword(value: String) {
        _state.value = _state.value.copy(password = value, error = null)
    }

    fun setStepUpCode(value: String) {
        _state.value = _state.value.copy(stepUpCode = value.filter { it.isDigit() }.take(6), error = null)
    }

    fun submit() {
        val current = _state.value
        if (current.busy) return
        if (current.login.isBlank() || current.password.isBlank() || current.server.isBlank()) {
            _state.value = current.copy(error = "Enter the login, server and password.")
            return
        }
        _state.value = current.copy(busy = true, error = null)
        viewModelScope.launch {
            try {
                when (val outcome = repository.signIn(current.login, current.server, current.password)) {
                    is SignInOutcome.Success -> {
                        runCatching { repository.rememberServer(current.server) }
                        _state.value = _state.value.copy(
                            busy = false,
                            // Never keep the password in memory after a successful sign-in.
                            password = "",
                            error = null,
                            stepUpEmail = null,
                            stepUpCode = "",
                        )
                    }
                    is SignInOutcome.NeedsStepUp -> _state.value = _state.value.copy(
                        busy = false,
                        stepUpEmail = outcome.email,
                        stepUpAccountId = outcome.accountId,
                    )
                }
            } catch (error: ApiException) {
                _state.value = _state.value.copy(busy = false, error = error.message)
            } catch (error: Exception) {
                _state.value = _state.value.copy(busy = false, error = "Sign-in failed. Try again.")
            }
        }
    }

    fun submitStepUp() {
        val current = _state.value
        val email = current.stepUpEmail ?: return
        if (current.busy) return
        if (current.stepUpCode.length != 6) {
            _state.value = current.copy(error = "Enter the six-digit code from the email.")
            return
        }
        _state.value = current.copy(busy = true, error = null)
        viewModelScope.launch {
            try {
                repository.completeStepUp(email, current.stepUpCode)
                runCatching { repository.rememberServer(current.server) }
                _state.value = _state.value.copy(
                    busy = false,
                    password = "",
                    error = null,
                    stepUpEmail = null,
                    stepUpCode = "",
                )
            } catch (error: ApiException) {
                _state.value = _state.value.copy(busy = false, error = error.message)
            } catch (error: Exception) {
                _state.value = _state.value.copy(busy = false, error = "Verification failed. Try again.")
            }
        }
    }

    fun cancelStepUp() {
        _state.value = _state.value.copy(stepUpEmail = null, stepUpCode = "", error = null)
    }

    class Factory(private val repository: TerminalRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            LoginViewModel(repository) as T
    }
}
