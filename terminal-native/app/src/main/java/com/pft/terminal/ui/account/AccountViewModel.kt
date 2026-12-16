package com.pft.terminal.ui.account

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.pft.terminal.data.dto.DemoPlansResponse
import com.pft.terminal.data.dto.TraderAccount
import com.pft.terminal.data.net.ApiException
import com.pft.terminal.data.repo.TerminalRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class AccountUiState(
    val accounts: List<TraderAccount> = emptyList(),
    val loading: Boolean = false,
    val error: String? = null,
    /** Server-authored demo catalogue plus the current demo usage. */
    val plans: DemoPlansResponse? = null,
    val plansLoading: Boolean = false,
    val plansError: String? = null,
    val selectedSize: Int? = null,
    val selectedType: String? = null,
    val selectedMode: String? = null,
    val creating: Boolean = false,
    val createError: String? = null,
    val notice: String? = null,
    val switchingId: String? = null,
    val sessionExpired: Boolean = false,
) {
    /** True when the trader already holds the maximum number of active demo accounts. */
    val demoLimitReached: Boolean
        get() = plans?.let { it.limit > 0 && it.active >= it.limit } ?: false

    val canCreateDemo: Boolean
        get() = !creating &&
            !demoLimitReached &&
            selectedSize != null &&
            selectedType != null &&
            selectedMode != null &&
            plans != null
}

/**
 * Drives the Account tab while signed in: the trader's accounts, switching
 * between them, and creating a free demo challenge.
 *
 * Nothing here computes account rules. Sizes, challenge types, drawdown modes,
 * the demo cap and the created account all come from the server; the view model
 * only holds the current selection and surfaces the server's errors verbatim.
 */
class AccountViewModel(private val repository: TerminalRepository) : ViewModel() {

    private val _state = MutableStateFlow(AccountUiState())
    val state: StateFlow<AccountUiState> = _state.asStateFlow()

    /** Loads the account list and the demo catalogue. Called when the tab opens. */
    fun refresh() {
        val current = _state.value
        if (!current.loading) loadAccounts()
        if (!current.plansLoading) loadPlans()
    }

    private fun loadAccounts() {
        viewModelScope.launch {
            _state.value = _state.value.copy(loading = true, error = null)
            try {
                val me = repository.loadAccounts()
                _state.value = _state.value.copy(
                    accounts = me.accounts,
                    loading = false,
                    error = null,
                )
            } catch (error: ApiException) {
                if (error.isUnauthorized) {
                    _state.value = _state.value.copy(loading = false, sessionExpired = true)
                    return@launch
                }
                _state.value = _state.value.copy(loading = false, error = error.message)
            }
        }
    }

    private fun loadPlans() {
        viewModelScope.launch {
            _state.value = _state.value.copy(plansLoading = true, plansError = null)
            try {
                val plans = repository.loadDemoPlans()
                val current = _state.value
                val size = current.selectedSize?.takeIf { value -> plans.sizes.any { it.size == value } }
                    ?: plans.sizes.firstOrNull { it.size == 10_000 }?.size
                    ?: plans.sizes.firstOrNull()?.size
                val type = current.selectedType?.takeIf { value -> plans.challengeTypes.any { it.id == value } }
                    ?: plans.challengeTypes.firstOrNull { it.id == "1-Step" }?.id
                    ?: plans.challengeTypes.firstOrNull()?.id
                val mode = current.selectedMode?.takeIf { value -> plans.drawdownModes.any { it.id == value } }
                    ?: plans.drawdownModes.firstOrNull()?.id
                _state.value = _state.value.copy(
                    plans = plans,
                    plansLoading = false,
                    plansError = null,
                    selectedSize = size,
                    selectedType = type,
                    selectedMode = mode,
                )
            } catch (error: ApiException) {
                if (error.isUnauthorized) {
                    _state.value = _state.value.copy(plansLoading = false, sessionExpired = true)
                    return@launch
                }
                _state.value = _state.value.copy(plansLoading = false, plansError = error.message)
            }
        }
    }

    fun selectSize(size: Int) {
        _state.value = _state.value.copy(selectedSize = size, createError = null, notice = null)
    }

    fun selectType(id: String) {
        _state.value = _state.value.copy(selectedType = id, createError = null, notice = null)
    }

    fun selectMode(id: String) {
        _state.value = _state.value.copy(selectedMode = id, createError = null, notice = null)
    }

    fun dismissNotice() {
        _state.value = _state.value.copy(notice = null)
    }

    /**
     * Creates the demo challenge with the selected options and switches straight
     * to it. [onActivated] runs on success so the shell can jump to the Trade tab.
     */
    fun createDemo(onActivated: () -> Unit) {
        val current = _state.value
        if (!current.canCreateDemo) return
        val size = current.selectedSize ?: return
        val type = current.selectedType ?: return
        val mode = current.selectedMode ?: return
        viewModelScope.launch {
            _state.value = _state.value.copy(creating = true, createError = null, notice = null)
            try {
                val created = repository.createDemoAccount(size, type, mode)
                repository.switchAccount(created.id, created.displayId)
                _state.value = _state.value.copy(
                    creating = false,
                    accounts = (_state.value.accounts.filterNot { it.id == created.id } + created),
                    notice = "${created.displayId} is ready and is now your active account.",
                )
                onActivated()
                refresh()
            } catch (error: ApiException) {
                if (error.isUnauthorized) {
                    _state.value = _state.value.copy(creating = false, sessionExpired = true)
                    return@launch
                }
                _state.value = _state.value.copy(creating = false, createError = error.message)
            }
        }
    }

    /** Switches the live account and tells the shell to open the Trade tab. */
    fun switchAccount(accountId: String, onActivated: () -> Unit) {
        val current = _state.value
        if (current.switchingId != null || current.creating) return
        val target = current.accounts.firstOrNull { it.id == accountId } ?: return
        if (repository.session.value?.accountId == accountId) {
            onActivated()
            return
        }
        viewModelScope.launch {
            _state.value = _state.value.copy(switchingId = accountId, error = null, notice = null)
            try {
                repository.switchAccount(target.id, target.displayId)
                _state.value = _state.value.copy(
                    switchingId = null,
                    notice = "Switched to ${target.displayId}.",
                )
                onActivated()
            } catch (error: ApiException) {
                if (error.isUnauthorized) {
                    _state.value = _state.value.copy(switchingId = null, sessionExpired = true)
                    return@launch
                }
                _state.value = _state.value.copy(switchingId = null, error = error.message)
            }
        }
    }

    class Factory(private val repository: TerminalRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            AccountViewModel(repository) as T
    }
}
