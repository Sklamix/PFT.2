package com.pft.supportdesk.ui.desk

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.pft.supportdesk.core.Config
import com.pft.supportdesk.core.SupportBrief
import com.pft.supportdesk.core.errorText
import com.pft.supportdesk.core.findLatestBrief
import com.pft.supportdesk.core.latestCreatedAt
import com.pft.supportdesk.core.mergeMessages
import com.pft.supportdesk.core.parseIso
import com.pft.supportdesk.data.AppGraph
import com.pft.supportdesk.data.alerts.AppVisibility
import com.pft.supportdesk.data.alerts.DeskNotifications
import com.pft.supportdesk.data.dto.ActionResult
import com.pft.supportdesk.data.dto.AuditItem
import com.pft.supportdesk.data.dto.EscalationItem
import com.pft.supportdesk.data.dto.Reminder
import com.pft.supportdesk.data.dto.StaffMessage
import com.pft.supportdesk.data.dto.StaffUser
import com.pft.supportdesk.data.dto.Ticket
import com.pft.supportdesk.data.dto.TicketDetail
import com.pft.supportdesk.data.net.ApiException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.util.UUID

enum class DeskView(val api: String, val label: String) {
    AVAILABLE("available", "Available"),
    NEEDS_REPLY("needs_reply", "Needs reply"),
    MINE("mine", "Mine"),
    UNASSIGNED("unassigned", "Unassigned"),
    CLOSED("closed", "Closed"),
    ALL("all", "All"),
}

enum class DeskRoute { QUEUE, TICKET, ESCALATIONS, AUDIT, AGENT }

enum class AgentTab(val label: String) {
    SNAPSHOT("Snapshot"),
    BRIEF("Brief"),
    RULES("Rules"),
    ASSIST("Assist"),
    HISTORY("History"),
}

data class DeskAlert(
    val publicId: String,
    val subject: String,
    val trader: String,
    val at: Long = System.currentTimeMillis(),
)

data class AssistTurn(val role: String, val content: String)

data class DeskUiState(
    val user: StaffUser? = null,
    val restoring: Boolean = true,
    val route: DeskRoute = DeskRoute.QUEUE,
    val view: DeskView = DeskView.AVAILABLE,
    val query: String = "",
    val tickets: List<Ticket> = emptyList(),
    val total: Int = 0,
    val page: Int = 1,
    val loading: Boolean = true,
    val listError: String? = null,
    val needsReplyCount: Int? = null,
    val alerts: List<DeskAlert> = emptyList(),
    val unseen: Int = 0,
    val soundOn: Boolean = true,
    val selectedId: String? = null,
    val detail: TicketDetail? = null,
    val detailLoading: Boolean = false,
    val detailError: String? = null,
    val actionError: String? = null,
    val notice: String? = null,
    val busyAction: String? = null,
    val draft: String = "",
    val sending: Boolean = false,
    val quickOpen: Boolean = false,
    val messagePage: Int = 1,
    val brief: SupportBrief? = null,
    val escalations: List<EscalationItem>? = null,
    val escalationsLoading: Boolean = false,
    val escalationsError: String? = null,
    val auditItems: List<AuditItem>? = null,
    val auditLoading: Boolean = false,
    val auditError: String? = null,
    // Agent panel
    val agentTab: AgentTab = AgentTab.SNAPSHOT,
    val agentLoading: Boolean = false,
    val agentError: String? = null,
    val agentSnapshot: JsonObject? = null,
    val agentReminders: List<Reminder> = emptyList(),
    val agentTurns: List<AssistTurn> = emptyList(),
    val agentDraft: String = "",
    val agentSending: Boolean = false,
    val agentChatError: String? = null,
    val agentActionResult: ActionResult? = null,
    val agentActionBusy: Boolean = false,
)

/**
 * State holder for the whole desk: queue, live pollers, open ticket, alerts,
 * escalations, AI audit and the per-ticket agent panel.
 *
 * Polling follows the web desk's rules: the watch queue runs every 15 s and is
 * also the source of new-ticket alerts; the open ticket is tailed every 3 s
 * with a `since` cursor. The first watch snapshot never alerts on the backlog.
 */
class DeskViewModel(
    private val repository: com.pft.supportdesk.data.repo.SupportRepository,
    private val alertStore: com.pft.supportdesk.data.alerts.AlertStore,
    private val appContext: Context,
) : ViewModel() {

    private val _state = MutableStateFlow(DeskUiState())
    val state: StateFlow<DeskUiState> = _state.asStateFlow()

    private var watchJob: Job? = null
    private var detailPollJob: Job? = null
    private var detailLoadJob: Job? = null
    private var listJob: Job? = null
    private var searchJob: Job? = null

    private var seenWatch: MutableSet<String>? = null
    private var mountedAt: Long = 0L
    private var lastCreatedAt: String? = null
    private var pendingNotificationTicket: String? = null

    init {
        viewModelScope.launch {
            val user = repository.restoreSession()
            if (user != null) {
                _state.update {
                    it.copy(user = user, restoring = false, soundOn = alertStore.soundOn)
                }
                startDesk()
            } else {
                _state.update { it.copy(restoring = false, soundOn = alertStore.soundOn) }
            }
        }
    }

    // ---- Session ----------------------------------------------------------

    fun onSignedIn(user: StaffUser) {
        _state.value = DeskUiState(user = user, restoring = false, soundOn = alertStore.soundOn)
        startDesk()
        val pending = pendingNotificationTicket
        if (pending != null) {
            pendingNotificationTicket = null
            openTicket(pending)
        }
    }

    private fun startDesk() {
        loadList(1, _state.value.view, _state.value.query)
        startWatchPoll()
    }

    fun signOut() {
        watchJob?.cancel()
        detailPollJob?.cancel()
        detailLoadJob?.cancel()
        listJob?.cancel()
        searchJob?.cancel()
        seenWatch = null
        viewModelScope.launch {
            repository.logout()
            _state.value = DeskUiState(restoring = false, soundOn = alertStore.soundOn)
        }
    }

    private fun sessionExpired() {
        watchJob?.cancel()
        detailPollJob?.cancel()
        detailLoadJob?.cancel()
        listJob?.cancel()
        seenWatch = null
        viewModelScope.launch { runCatching { repository.logout() } }
        _state.update {
            DeskUiState(restoring = false, soundOn = alertStore.soundOn)
        }
    }

    /** Called when a notification is tapped. Opens now, or after the next sign-in. */
    fun openFromNotification(publicId: String) {
        if (_state.value.user == null) {
            pendingNotificationTicket = publicId
            return
        }
        openTicket(publicId)
    }

    // ---- Queue ------------------------------------------------------------

    fun setView(view: DeskView) {
        _state.update { it.copy(view = view, page = 1) }
        loadList(1, view, _state.value.query)
    }

    fun setQuery(query: String) {
        _state.update { it.copy(query = query) }
        searchJob?.cancel()
        searchJob = viewModelScope.launch {
            delay(300)
            val current = _state.value
            loadList(1, current.view, query)
        }
    }

    fun refresh() {
        val current = _state.value
        loadList(current.page, current.view, current.query)
    }

    fun prevPage() {
        val current = _state.value
        if (current.page > 1) loadList(current.page - 1, current.view, current.query)
    }

    fun nextPage() {
        val current = _state.value
        val totalPages = maxOf(1, (current.total + Config.PAGE_SIZE - 1) / Config.PAGE_SIZE)
        if (current.page < totalPages) loadList(current.page + 1, current.view, current.query)
    }

    private fun loadList(page: Int, view: DeskView, query: String) {
        listJob?.cancel()
        listJob = viewModelScope.launch {
            _state.update { it.copy(loading = true, listError = null) }
            try {
                val result = repository.listTickets(view.api, page, Config.PAGE_SIZE, query)
                _state.update {
                    it.copy(
                        tickets = result.items,
                        total = result.total,
                        page = result.page,
                        loading = false,
                    )
                }
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update { it.copy(loading = false, listError = errorText(error.status, error.message)) }
            } catch (_: Exception) {
                _state.update { it.copy(loading = false, listError = "Network error while loading the queue.") }
            }
        }
    }

    private fun startWatchPoll() {
        watchJob?.cancel()
        watchJob = viewModelScope.launch {
            while (isActive) {
                try {
                    val page = repository.listTickets("available", 1, 25, "")
                    handleWatch(page.items, page.total)
                } catch (error: ApiException) {
                    if (error.status == 401) {
                        sessionExpired()
                        return@launch
                    }
                } catch (_: Exception) {
                    // Keep the last queue on screen; the next tick retries.
                }
                delay(Config.QUEUE_POLL_MS)
            }
        }
    }

    private fun handleWatch(items: List<Ticket>, total: Int) {
        val now = System.currentTimeMillis()
        val current = _state.value

        if (seenWatch == null) {
            seenWatch = items.map { it.publicId }.toMutableSet()
            mountedAt = now
            _state.update { state ->
                var next = state.copy(needsReplyCount = total)
                if (state.view == DeskView.AVAILABLE && state.query.isBlank() && state.page == 1) {
                    next = next.copy(tickets = items, total = total)
                }
                next
            }
            return
        }

        val seen = seenWatch ?: return
        val fresh = items.filter { ticket ->
            ticket.publicId !in seen &&
                (parseIso(ticket.createdAt) ?: 0L) >= mountedAt - Config.FIRST_POLL_GRACE_MS
        }
        items.forEach { seen.add(it.publicId) }

        if (fresh.isEmpty()) {
            _state.update { state ->
                var next = state.copy(needsReplyCount = total)
                if (state.view == DeskView.AVAILABLE && state.query.isBlank() && state.page == 1) {
                    next = next.copy(tickets = items, total = total)
                }
                next
            }
            return
        }

        val incoming = fresh.map { ticket ->
            DeskAlert(
                publicId = ticket.publicId,
                subject = ticket.subject,
                trader = ticket.trader.name?.takeIf { it.isNotBlank() } ?: ticket.trader.email,
            )
        }
        _state.update { state ->
            val merged = (incoming + state.alerts).distinctBy { it.publicId }.take(4)
            var next = state.copy(
                alerts = merged,
                unseen = state.unseen + fresh.size,
                needsReplyCount = total,
            )
            if (state.view == DeskView.AVAILABLE && state.query.isBlank() && state.page == 1) {
                next = next.copy(tickets = items, total = total)
            }
            next
        }

        if (current.soundOn) DeskNotifications.playChime(appContext)
        if (!AppVisibility.foreground) {
            fresh.take(3).forEach { DeskNotifications.notifyNewTicket(appContext, it) }
        }
    }

    // ---- Alerts -----------------------------------------------------------

    fun dismissAlert(publicId: String) {
        _state.update { state ->
            if (state.alerts.none { it.publicId == publicId }) return@update state
            state.copy(
                alerts = state.alerts.filter { it.publicId != publicId },
                unseen = (state.unseen - 1).coerceAtLeast(0),
            )
        }
    }

    fun dismissAllAlerts() {
        _state.update { it.copy(alerts = emptyList(), unseen = 0) }
    }

    fun toggleSound() {
        val next = !_state.value.soundOn
        alertStore.soundOn = next
        _state.update { it.copy(soundOn = next) }
        if (next) DeskNotifications.playChime(appContext)
    }

    // ---- Ticket -----------------------------------------------------------

    fun openTicket(publicId: String) {
        dismissAlert(publicId)
        lastCreatedAt = null
        _state.update {
            it.copy(
                route = DeskRoute.TICKET,
                selectedId = publicId,
                detail = null,
                detailLoading = true,
                detailError = null,
                actionError = null,
                notice = null,
                draft = "",
                quickOpen = false,
                messagePage = 1,
                brief = null,
                agentTab = AgentTab.SNAPSHOT,
                agentSnapshot = null,
                agentReminders = emptyList(),
                agentTurns = emptyList(),
                agentDraft = "",
                agentChatError = null,
                agentActionResult = null,
                agentError = null,
            )
        }
        loadDetail(publicId, 1)
        startDetailPoll(publicId)
    }

    fun back() {
        when (_state.value.route) {
            DeskRoute.AGENT -> _state.update { it.copy(route = DeskRoute.TICKET) }
            DeskRoute.TICKET -> closeTicket()
            DeskRoute.ESCALATIONS, DeskRoute.AUDIT -> _state.update { it.copy(route = DeskRoute.QUEUE) }
            DeskRoute.QUEUE -> Unit
        }
    }

    private fun closeTicket() {
        detailPollJob?.cancel()
        detailLoadJob?.cancel()
        _state.update {
            it.copy(
                route = DeskRoute.QUEUE,
                selectedId = null,
                detail = null,
                detailLoading = false,
                detailError = null,
                actionError = null,
                notice = null,
                draft = "",
                quickOpen = false,
                busyAction = null,
                sending = false,
            )
        }
    }

    private fun loadDetail(publicId: String, page: Int) {
        detailLoadJob?.cancel()
        detailLoadJob = viewModelScope.launch {
            _state.update { it.copy(detailLoading = true, detailError = null) }
            try {
                val result = repository.getTicket(publicId, page, Config.MESSAGE_PAGE_SIZE)
                if (_state.value.selectedId != publicId) return@launch
                lastCreatedAt = latestCreatedAt(result.messages.items)
                _state.update {
                    it.copy(
                        detail = result,
                        detailLoading = false,
                        detailError = null,
                        messagePage = page,
                        brief = findLatestBrief(result.messages.items),
                    )
                }
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update {
                    it.copy(detailLoading = false, detailError = errorText(error.status, error.message))
                }
            } catch (_: Exception) {
                _state.update { it.copy(detailLoading = false, detailError = "Network error while loading the ticket.") }
            }
        }
    }

    private fun startDetailPoll(publicId: String) {
        detailPollJob?.cancel()
        detailPollJob = viewModelScope.launch {
            while (isActive) {
                delay(Config.DETAIL_POLL_MS)
                if (_state.value.selectedId != publicId) break
                try {
                    val since = lastCreatedAt
                    val result = repository.getTicket(publicId, 1, Config.MESSAGE_PAGE_SIZE, since)
                    if (_state.value.selectedId != publicId) break
                    if (result.messages.hasMore) {
                        lastCreatedAt = null
                        loadDetail(publicId, 1)
                        continue
                    }
                    val incoming = result.messages.items
                    if (incoming.isNotEmpty()) {
                        _state.update { state ->
                            val current = state.detail ?: return@update state
                            val merged = mergeMessages(current.messages.items, incoming)
                            lastCreatedAt = latestCreatedAt(merged)
                            state.copy(
                                detail = current.copy(
                                    ticket = result.ticket.takeIf { it.publicId.isNotBlank() } ?: current.ticket,
                                    messages = current.messages.copy(items = merged, total = result.messages.total),
                                ),
                                brief = findLatestBrief(merged),
                            )
                        }
                    } else if (result.ticket.publicId.isNotBlank()) {
                        _state.update { state ->
                            val current = state.detail ?: return@update state
                            state.copy(detail = current.copy(ticket = result.ticket))
                        }
                    }
                } catch (error: ApiException) {
                    if (error.status == 401) {
                        sessionExpired()
                        return@launch
                    }
                } catch (_: Exception) {
                    // Network blip; retry on the next tick.
                }
            }
        }
    }

    fun loadOlderMessages() {
        val state = _state.value
        val id = state.selectedId ?: return
        if (state.messagePage > 1) loadDetail(id, state.messagePage - 1)
    }

    fun loadNewerMessages() {
        val state = _state.value
        val id = state.selectedId ?: return
        val totalPages = maxOf(
            1,
            (state.detail?.messages?.total ?: 0) / Config.MESSAGE_PAGE_SIZE +
                if ((state.detail?.messages?.total ?: 0) % Config.MESSAGE_PAGE_SIZE > 0) 1 else 0,
        )
        if (state.messagePage < totalPages) loadDetail(id, state.messagePage + 1)
    }

    fun setDraft(value: String) {
        _state.update { it.copy(draft = value, actionError = null) }
    }

    fun setQuickOpen(open: Boolean) {
        _state.update { it.copy(quickOpen = open) }
    }

    fun insertQuickReply(text: String) {
        _state.update { state ->
            val next = if (state.draft.isBlank()) text else "${state.draft.trim()}\n\n$text"
            state.copy(draft = next, quickOpen = false)
        }
    }

    /** True when this ticket is an order the signed-in agent owns. */
    fun isAssignee(ticket: Ticket): Boolean =
        ticket.assignedTo?.id?.isNotBlank() == true && ticket.assignedTo.id == _state.value.user?.userId

    private fun refreshAfterOrderChange() {
        val state = _state.value
        loadList(state.page, state.view, state.query)
    }

    /** Accept an available order. The server decides the winner if two agents race. */
    fun claimTicket(publicId: String) {
        val current = _state.value
        if (current.busyAction != null || current.user?.canWrite != true) return
        _state.update { it.copy(busyAction = "Accepting", actionError = null, notice = null) }
        viewModelScope.launch {
            try {
                repository.claimTicket(publicId)
                _state.update { it.copy(busyAction = null) }
                openTicket(publicId)
                _state.update { it.copy(notice = "Order accepted — it is yours now") }
                refreshAfterOrderChange()
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update {
                    it.copy(busyAction = null, actionError = errorText(error.status, error.message))
                }
            } catch (_: Exception) {
                _state.update { it.copy(busyAction = null, actionError = "Network error. The order was not accepted.") }
            }
        }
    }

    /** Decline an order: it leaves this agent's queue and never alerts them again. */
    fun declineTicket(publicId: String) {
        val current = _state.value
        if (current.busyAction != null || current.user?.canWrite != true) return
        _state.update { it.copy(busyAction = "Declining", actionError = null, notice = null) }
        viewModelScope.launch {
            try {
                repository.declineTicket(publicId)
                _state.update { it.copy(busyAction = null, notice = "Order declined") }
                if (_state.value.selectedId == publicId) closeTicket()
                dismissAlert(publicId)
                refreshAfterOrderChange()
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update {
                    it.copy(busyAction = null, actionError = errorText(error.status, error.message))
                }
            } catch (_: Exception) {
                _state.update { it.copy(busyAction = null, actionError = "Network error. The order was not declined.") }
            }
        }
    }

    fun sendReply() {
        val current = _state.value
        val id = current.selectedId ?: return
        val body = current.draft
        if (current.sending || body.trim().isEmpty()) return
        if (current.detail?.ticket?.status == "CLOSED") return
        _state.update { it.copy(sending = true, actionError = null, notice = null) }
        viewModelScope.launch {
            try {
                repository.sendMessage(id, body, UUID.randomUUID().toString())
                _state.update { it.copy(sending = false, draft = "", notice = "Reply sent") }
                loadDetail(id, _state.value.messagePage)
                val state = _state.value
                loadList(state.page, state.view, state.query)
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update { it.copy(sending = false, actionError = errorText(error.status, error.message)) }
            } catch (_: Exception) {
                _state.update { it.copy(sending = false, actionError = "Network error. The reply was not sent.") }
            }
        }
    }

    private fun patchTicket(payload: JsonObject, label: String) {
        val current = _state.value
        val id = current.selectedId ?: return
        if (current.busyAction != null) return
        _state.update { it.copy(busyAction = label, actionError = null, notice = null) }
        viewModelScope.launch {
            try {
                repository.patchTicket(id, payload)
                _state.update { it.copy(busyAction = null, notice = "$label updated") }
                loadDetail(id, _state.value.messagePage)
                val state = _state.value
                loadList(state.page, state.view, state.query)
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update { it.copy(busyAction = null, actionError = errorText(error.status, error.message)) }
            } catch (_: Exception) {
                _state.update { it.copy(busyAction = null, actionError = "Network error. The change was not saved.") }
            }
        }
    }

    fun setStatus(status: String) = patchTicket(buildJsonObject { put("status", status) }, "Status")

    fun setPriority(priority: String) = patchTicket(buildJsonObject { put("priority", priority) }, "Priority")

    fun resolve() = setStatus("RESOLVED")

    fun reopen() = setStatus("OPEN")

    fun assignMe() {
        val userId = _state.value.user?.userId ?: return
        patchTicket(buildJsonObject { put("assignedToId", userId) }, "Assignee")
    }

    fun unassign() = patchTicket(buildJsonObject { put("assignedToId", JsonNull) }, "Assignee")

    fun clearNotice() {
        _state.update { it.copy(notice = null, actionError = null) }
    }

    // ---- Escalations and AI audit ----------------------------------------

    fun openEscalations() {
        _state.update { it.copy(route = DeskRoute.ESCALATIONS) }
        if (_state.value.escalations == null && !_state.value.escalationsLoading) loadEscalations()
    }

    fun loadEscalations() {
        _state.update { it.copy(escalationsLoading = true, escalationsError = null) }
        viewModelScope.launch {
            try {
                val result = repository.escalations()
                _state.update { it.copy(escalations = result.items, escalationsLoading = false) }
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update {
                    it.copy(escalationsLoading = false, escalationsError = errorText(error.status, error.message))
                }
            } catch (_: Exception) {
                _state.update {
                    it.copy(escalationsLoading = false, escalationsError = "Network error while loading escalations.")
                }
            }
        }
    }

    fun openAudit() {
        _state.update { it.copy(route = DeskRoute.AUDIT) }
        if (_state.value.auditItems == null && !_state.value.auditLoading) loadAudit()
    }

    fun loadAudit() {
        _state.update { it.copy(auditLoading = true, auditError = null) }
        viewModelScope.launch {
            try {
                val result = repository.audit()
                _state.update { it.copy(auditItems = result.items, auditLoading = false) }
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update { it.copy(auditLoading = false, auditError = errorText(error.status, error.message)) }
            } catch (_: Exception) {
                _state.update { it.copy(auditLoading = false, auditError = "Network error while loading AI answers.") }
            }
        }
    }

    // ---- Agent panel ------------------------------------------------------

    fun openAgent() {
        if (_state.value.selectedId == null) return
        _state.update { it.copy(route = DeskRoute.AGENT) }
        if (_state.value.agentSnapshot == null && !_state.value.agentLoading) loadAgent()
    }

    fun setAgentTab(tab: AgentTab) {
        _state.update { it.copy(agentTab = tab) }
        if ((tab == AgentTab.SNAPSHOT || tab == AgentTab.ASSIST || tab == AgentTab.HISTORY) &&
            _state.value.agentSnapshot == null && !_state.value.agentLoading
        ) {
            loadAgent()
        }
    }

    fun loadAgent() {
        val id = _state.value.selectedId ?: return
        _state.update { it.copy(agentLoading = true, agentError = null) }
        viewModelScope.launch {
            try {
                val result = repository.agent(id)
                _state.update {
                    it.copy(
                        agentSnapshot = result.snapshot as? JsonObject,
                        agentReminders = result.reminders,
                        agentLoading = false,
                        agentError = null,
                    )
                }
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update { it.copy(agentLoading = false, agentError = errorText(error.status, error.message)) }
            } catch (_: Exception) {
                _state.update { it.copy(agentLoading = false, agentError = "Network error. Retry.") }
            }
        }
    }

    fun setAgentDraft(value: String) {
        _state.update { it.copy(agentDraft = value, agentChatError = null) }
    }

    fun sendAssist() {
        val current = _state.value
        val id = current.selectedId ?: return
        val text = current.agentDraft.trim()
        if (text.isEmpty() || current.agentSending) return
        _state.update { it.copy(agentSending = true, agentChatError = null, agentDraft = "") }
        viewModelScope.launch {
            try {
                val history = current.agentTurns.takeLast(10).map { it.role to it.content }
                val response = repository.agentChat(id, text, history)
                _state.update {
                    it.copy(
                        agentSending = false,
                        agentTurns = it.agentTurns + AssistTurn("user", text) + AssistTurn("assistant", response.reply),
                    )
                }
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update {
                    it.copy(
                        agentSending = false,
                        agentDraft = text,
                        agentChatError = errorText(error.status, error.message),
                    )
                }
            } catch (_: Exception) {
                _state.update {
                    it.copy(
                        agentSending = false,
                        agentDraft = text,
                        agentChatError = "Network error. The agent did not answer.",
                    )
                }
            }
        }
    }

    fun runAgentAction(action: String, args: Map<String, JsonElement>) {
        val current = _state.value
        val id = current.selectedId ?: return
        if (current.agentActionBusy) return
        _state.update { it.copy(agentActionBusy = true, agentActionResult = null) }
        viewModelScope.launch {
            try {
                val result = repository.agentAction(id, action, args)
                _state.update { it.copy(agentActionBusy = false) }
                applyAgentResult(result)
            } catch (error: ApiException) {
                if (error.status == 401) {
                    sessionExpired()
                    return@launch
                }
                _state.update {
                    it.copy(
                        agentActionBusy = false,
                        agentActionResult = ActionResult(false, errorText(error.status, error.message)),
                    )
                }
            } catch (_: Exception) {
                _state.update {
                    it.copy(
                        agentActionBusy = false,
                        agentActionResult = ActionResult(false, "Network error. The action was not executed."),
                    )
                }
            }
        }
    }

    private fun applyAgentResult(result: ActionResult) {
        _state.update { it.copy(agentActionResult = result) }
        if (result.ok) loadAgent()
    }

    class Factory(
        private val graph: AppGraph,
        private val appContext: Context,
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            DeskViewModel(graph.repository, graph.alertStore, appContext) as T
    }
}
