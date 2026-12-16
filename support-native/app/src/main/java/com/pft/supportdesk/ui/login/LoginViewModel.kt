package com.pft.supportdesk.ui.login

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.pft.supportdesk.data.dto.StaffUser
import com.pft.supportdesk.data.net.ApiException
import com.pft.supportdesk.data.repo.SupportRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

enum class LoginStep { CREDENTIALS, TOTP, ENROLL, RECOVERY_CODES }

data class LoginUiState(
    val email: String = "",
    val password: String = "",
    val busy: Boolean = false,
    val error: String? = null,
    val step: LoginStep = LoginStep.CREDENTIALS,
    val code: String = "",
    val enrollSecret: String = "",
    val enrollQr: String = "",
    val recoveryCodes: List<String> = emptyList(),
)

/**
 * Staff sign-in for the native app: email + password, then the authenticator
 * code (or first-run enrollment), mirroring the browser Operations Desk.
 */
class LoginViewModel(
    private val repository: SupportRepository,
    private val onSignedIn: (StaffUser) -> Unit,
) : ViewModel() {

    private val _state = MutableStateFlow(LoginUiState())
    val state: StateFlow<LoginUiState> = _state.asStateFlow()
    private var pendingUser: StaffUser? = null

    fun setEmail(value: String) {
        _state.value = _state.value.copy(email = value, error = null)
    }

    fun setPassword(value: String) {
        _state.value = _state.value.copy(password = value, error = null)
    }

    fun setCode(value: String) {
        _state.value = _state.value.copy(code = value.filter { it.isDigit() }.take(6), error = null)
    }

    fun submitCredentials() {
        val current = _state.value
        if (current.busy) return
        if (current.email.isBlank() || current.password.isBlank()) {
            _state.value = current.copy(error = "Enter your email and password.")
            return
        }
        _state.value = current.copy(busy = true, error = null)
        viewModelScope.launch {
            try {
                val response = repository.login(current.email.trim(), current.password)
                when {
                    response.user != null -> {
                        _state.value = LoginUiState()
                        onSignedIn(response.user)
                    }
                    response.twoFactorRequired -> _state.value = _state.value.copy(
                        busy = false,
                        password = "",
                        step = LoginStep.TOTP,
                        code = "",
                        error = null,
                    )
                    response.totpEnrollmentRequired -> startEnrollment()
                    else -> _state.value = _state.value.copy(busy = false, error = "Unexpected sign-in response.")
                }
            } catch (error: ApiException) {
                _state.value = _state.value.copy(busy = false, error = error.message)
            } catch (_: Exception) {
                _state.value = _state.value.copy(busy = false, error = "Sign-in failed. Try again.")
            }
        }
    }

    private suspend fun startEnrollment() {
        try {
            val setup = repository.setupTotp()
            _state.value = _state.value.copy(
                busy = false,
                step = LoginStep.ENROLL,
                enrollSecret = setup.secret,
                enrollQr = setup.qrDataUrl,
                code = "",
                error = null,
            )
        } catch (error: ApiException) {
            _state.value = _state.value.copy(busy = false, error = error.message)
        } catch (_: Exception) {
            _state.value = _state.value.copy(busy = false, error = "Could not start authenticator setup.")
        }
    }

    fun submitCode() {
        val current = _state.value
        if (current.busy) return
        if (current.code.length != 6) {
            _state.value = current.copy(error = "Enter the 6-digit code from your authenticator app.")
            return
        }
        _state.value = current.copy(busy = true, error = null)
        viewModelScope.launch {
            try {
                when (current.step) {
                    LoginStep.TOTP -> {
                        val response = repository.verifyTotp(current.code)
                        val user = response.user
                        if (user != null) {
                            _state.value = LoginUiState()
                            onSignedIn(user)
                        } else {
                            _state.value = _state.value.copy(busy = false, error = "Verification failed.")
                        }
                    }
                    LoginStep.ENROLL -> {
                        val response = repository.activateTotp(current.code)
                        val user = response.user
                        if (user != null) {
                            pendingUser = user
                            if (response.recoveryCodes.isNotEmpty()) {
                                _state.value = _state.value.copy(
                                    busy = false,
                                    step = LoginStep.RECOVERY_CODES,
                                    recoveryCodes = response.recoveryCodes,
                                    code = "",
                                    error = null,
                                )
                            } else {
                                _state.value = LoginUiState()
                                onSignedIn(user)
                            }
                        } else {
                            _state.value = _state.value.copy(busy = false, error = "Activation failed.")
                        }
                    }
                    else -> Unit
                }
            } catch (error: ApiException) {
                _state.value = _state.value.copy(busy = false, error = error.message)
            } catch (_: Exception) {
                _state.value = _state.value.copy(busy = false, error = "Verification failed. Try again.")
            }
        }
    }

    fun continueAfterRecovery() {
        val user = pendingUser ?: return
        pendingUser = null
        _state.value = LoginUiState()
        onSignedIn(user)
    }

    fun backToCredentials() {
        _state.value = _state.value.copy(
            step = LoginStep.CREDENTIALS,
            code = "",
            password = "",
            enrollSecret = "",
            enrollQr = "",
            error = null,
        )
    }

    class Factory(
        private val repository: SupportRepository,
        private val onSignedIn: (StaffUser) -> Unit,
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            LoginViewModel(repository, onSignedIn) as T
    }
}
