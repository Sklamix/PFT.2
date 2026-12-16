package com.pft.supportdesk.data.repo

import com.pft.supportdesk.data.dto.ActionResult
import com.pft.supportdesk.data.dto.AgentChatResponse
import com.pft.supportdesk.data.dto.AgentResponse
import com.pft.supportdesk.data.dto.AuditList
import com.pft.supportdesk.data.dto.EscalationList
import com.pft.supportdesk.data.dto.LoginResponse
import com.pft.supportdesk.data.dto.OkResponse
import com.pft.supportdesk.data.dto.PatchTicketResponse
import com.pft.supportdesk.data.dto.SendMessageResponse
import com.pft.supportdesk.data.dto.StaffUser
import com.pft.supportdesk.data.dto.TicketDetail
import com.pft.supportdesk.data.dto.TicketPage
import com.pft.supportdesk.data.dto.TotpSetupResponse
import com.pft.supportdesk.data.dto.VerifyResponse
import com.pft.supportdesk.data.net.ApiException
import com.pft.supportdesk.data.net.PersistentCookieJar
import com.pft.supportdesk.data.net.SupportApi
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

/**
 * The desk's data boundary. The server is the source of truth: the app keeps
 * nothing but the session cookie between launches.
 */
class SupportRepository(
    private val api: SupportApi,
    private val cookieJar: PersistentCookieJar,
) {
    /** Returns the stored staff session, or null when it expired / was never there. */
    suspend fun restoreSession(): StaffUser? {
        if (!cookieJar.hasCookies()) return null
        return try {
            api.me().user
        } catch (error: ApiException) {
            if (error.status == 401) cookieJar.clear()
            null
        } catch (_: Exception) {
            null
        }
    }

    suspend fun login(email: String, password: String): LoginResponse = api.login(email, password)

    suspend fun verifyTotp(code: String): VerifyResponse = api.verifyTotp(code)

    suspend fun setupTotp(): TotpSetupResponse = api.setupTotp()

    suspend fun activateTotp(code: String): com.pft.supportdesk.data.dto.ActivateResponse = api.activateTotp(code)

    suspend fun logout() {
        runCatching { api.logout() }
        cookieJar.clear()
    }

    suspend fun listTickets(view: String, page: Int, pageSize: Int, query: String): TicketPage =
        api.listTickets(view, page, pageSize, query)

    suspend fun getTicket(publicId: String, page: Int, pageSize: Int, since: String? = null): TicketDetail =
        api.getTicket(publicId, page, pageSize, since)

    suspend fun sendMessage(publicId: String, body: String, idempotencyKey: String): SendMessageResponse =
        api.sendMessage(publicId, body, idempotencyKey)

    suspend fun patchTicket(publicId: String, payload: JsonObject): PatchTicketResponse =
        api.patchTicket(publicId, payload)

    suspend fun claimTicket(publicId: String): PatchTicketResponse = api.claimTicket(publicId)

    suspend fun declineTicket(publicId: String): OkResponse = api.declineTicket(publicId)

    suspend fun escalations(): EscalationList = api.escalations()

    suspend fun audit(): AuditList = api.audit()

    suspend fun agent(ticketId: String): AgentResponse = api.agent(ticketId)

    suspend fun agentChat(ticketId: String, message: String, history: List<Pair<String, String>>): AgentChatResponse =
        api.agentChat(ticketId, message, history)

    suspend fun agentAction(ticketId: String, action: String, args: Map<String, JsonElement>): ActionResult =
        api.agentAction(ticketId, action, args)
}
