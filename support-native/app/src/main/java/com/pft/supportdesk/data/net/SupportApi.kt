package com.pft.supportdesk.data.net

import com.pft.supportdesk.data.dto.ActivateResponse
import com.pft.supportdesk.data.dto.AgentChatResponse
import com.pft.supportdesk.data.dto.AgentResponse
import com.pft.supportdesk.data.dto.ActionResult
import com.pft.supportdesk.data.dto.AuditList
import com.pft.supportdesk.data.dto.EscalationList
import com.pft.supportdesk.data.dto.LoginResponse
import com.pft.supportdesk.data.dto.MeResponse
import com.pft.supportdesk.data.dto.OkResponse
import com.pft.supportdesk.data.dto.PatchTicketResponse
import com.pft.supportdesk.data.dto.SendMessageResponse
import com.pft.supportdesk.data.dto.TicketDetail
import com.pft.supportdesk.data.dto.TicketPage
import com.pft.supportdesk.data.dto.TotpSetupResponse
import com.pft.supportdesk.data.dto.VerifyResponse
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.addJsonObject
import java.net.URLEncoder

/** One suspend function per support endpoint the native desk speaks. */
class SupportApi(private val client: ApiClient, private val json: Json) {

    private fun enc(value: String): String = URLEncoder.encode(value, "UTF-8")

    // ---- Auth -------------------------------------------------------------

    suspend fun me(): MeResponse = client.get("/api/admin/auth/me", MeResponse.serializer())

    suspend fun login(email: String, password: String): LoginResponse = client.post(
        "/api/admin/auth/login",
        buildJsonObject {
            put("email", email)
            put("password", password)
        }.toString(),
        LoginResponse.serializer(),
    )

    suspend fun verifyTotp(code: String): VerifyResponse = client.post(
        "/api/admin/auth/totp/verify",
        buildJsonObject { put("code", code) }.toString(),
        VerifyResponse.serializer(),
    )

    suspend fun setupTotp(): TotpSetupResponse = client.post(
        "/api/admin/auth/totp/setup",
        "{}",
        TotpSetupResponse.serializer(),
    )

    suspend fun activateTotp(code: String): ActivateResponse = client.post(
        "/api/admin/auth/totp/activate",
        buildJsonObject { put("code", code) }.toString(),
        ActivateResponse.serializer(),
    )

    suspend fun logout(): JsonObject = client.post("/api/admin/auth/logout", "{}", JsonObject.serializer())

    // ---- Queue and conversation ------------------------------------------

    suspend fun listTickets(
        view: String,
        page: Int,
        pageSize: Int,
        query: String,
    ): TicketPage {
        val params = buildString {
            append("?view=").append(enc(view))
            append("&page=").append(page)
            append("&pageSize=").append(pageSize)
            append("&sort=updated")
            if (query.isNotBlank()) append("&q=").append(enc(query.trim()))
        }
        return client.get("/api/admin/support/tickets$params", TicketPage.serializer())
    }

    suspend fun getTicket(publicId: String, page: Int, pageSize: Int, since: String? = null): TicketDetail {
        val params = buildString {
            append("?page=").append(page)
            append("&pageSize=").append(pageSize)
            if (!since.isNullOrBlank()) append("&since=").append(enc(since))
        }
        return client.get("/api/admin/support/tickets/${enc(publicId)}$params", TicketDetail.serializer())
    }

    suspend fun sendMessage(publicId: String, body: String, idempotencyKey: String): SendMessageResponse =
        client.post(
            "/api/admin/support/tickets/${enc(publicId)}/messages",
            buildJsonObject {
                put("body", body)
                put("idempotencyKey", idempotencyKey)
            }.toString(),
            SendMessageResponse.serializer(),
        )

    suspend fun patchTicket(publicId: String, payload: JsonObject): PatchTicketResponse =
        client.patch(
            "/api/admin/support/tickets/${enc(publicId)}",
            payload.toString(),
            PatchTicketResponse.serializer(),
        )

    /** Accept an unassigned ticket as an order; only the winner gets the assignment. */
    suspend fun claimTicket(publicId: String): PatchTicketResponse =
        client.post("/api/admin/support/tickets/${enc(publicId)}/claim", "{}", PatchTicketResponse.serializer())

    /** Decline an unassigned order so it never appears or pushes to this worker again. */
    suspend fun declineTicket(publicId: String): OkResponse =
        client.post("/api/admin/support/tickets/${enc(publicId)}/decline", "{}", OkResponse.serializer())

    suspend fun escalations(): EscalationList =
        client.get("/api/admin/support/escalations", EscalationList.serializer())

    suspend fun audit(): AuditList =
        client.get("/api/admin/support/ai-audit", AuditList.serializer())

    // ---- Agent panel ------------------------------------------------------

    suspend fun agent(ticketId: String): AgentResponse =
        client.get("/api/admin/support/tickets/${enc(ticketId)}/agent", AgentResponse.serializer())

    suspend fun agentChat(
        ticketId: String,
        message: String,
        history: List<Pair<String, String>>,
    ): AgentChatResponse = client.post(
        "/api/admin/support/tickets/${enc(ticketId)}/agent/chat",
        buildJsonObject {
            put("message", message)
            putJsonArray("history") {
                history.forEach { (role, content) ->
                    addJsonObject {
                        put("role", role)
                        put("content", content)
                    }
                }
            }
        }.toString(),
        AgentChatResponse.serializer(),
    )

    suspend fun agentAction(ticketId: String, action: String, args: Map<String, JsonElement>): ActionResult {
        val payload = buildJsonObject {
            put("action", action)
            args.forEach { (key, value) -> put(key, value) }
        }
        return client.post(
            "/api/admin/support/tickets/${enc(ticketId)}/agent",
            payload.toString(),
            ActionResult.serializer(),
        )
    }
}
