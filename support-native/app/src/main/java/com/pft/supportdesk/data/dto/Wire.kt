package com.pft.supportdesk.data.dto

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

@Serializable
data class StaffUser(
    val sub: String? = null,
    val id: String? = null,
    val email: String = "",
    val name: String? = null,
    val role: String = "SUPPORT",
    val canConfirmPayouts: Boolean = false,
) {
    val userId: String get() = sub ?: id ?: ""
    val canWrite: Boolean get() = role == "ADMIN" || role == "SUPPORT"
    val isAdmin: Boolean get() = role == "ADMIN"
    val displayName: String get() = name?.takeIf { it.isNotBlank() } ?: email
}

@Serializable
data class Trader(
    val name: String? = null,
    val email: String = "",
    val kycStatus: String? = null,
)

@Serializable
data class Assignee(
    val id: String = "",
    val name: String? = null,
    val email: String = "",
)

@Serializable
data class Ticket(
    val publicId: String = "",
    val subject: String = "",
    val category: String = "",
    val status: String = "",
    val priority: String = "",
    val createdAt: String = "",
    val updatedAt: String = "",
    val resolvedAt: String? = null,
    val closedAt: String? = null,
    val claimedAt: String? = null,
    val messageCount: Int = 0,
    val trader: Trader = Trader(),
    val assignedTo: Assignee? = null,
)

@Serializable
data class TicketPage(
    val items: List<Ticket> = emptyList(),
    val page: Int = 1,
    val pageSize: Int = 25,
    val total: Int = 0,
)

@Serializable
data class StaffMessage(
    val id: String = "",
    val senderType: String = "TRADER",
    val body: String = "",
    val createdAt: String = "",
    val senderName: String? = null,
    val senderEmail: String? = null,
    val metadata: JsonElement? = null,
)

@Serializable
data class MessagePage(
    val items: List<StaffMessage> = emptyList(),
    val page: Int = 1,
    val pageSize: Int = 50,
    val total: Int = 0,
    val hasMore: Boolean = false,
)

@Serializable
data class TicketDetail(
    val ticket: Ticket = Ticket(),
    val messages: MessagePage = MessagePage(),
)

@Serializable
data class SendMessageResponse(
    val message: StaffMessage? = null,
    val duplicate: Boolean = false,
)

@Serializable
data class PatchTicketResponse(val ticket: Ticket? = null)

@Serializable
data class OkResponse(val ok: Boolean = true, val duplicate: Boolean = false)

@Serializable
data class MeResponse(val user: StaffUser)

@Serializable
data class LoginResponse(
    val user: StaffUser? = null,
    val twoFactorRequired: Boolean = false,
    val totpEnrollmentRequired: Boolean = false,
    val secondFactor: String? = null,
    val recoveryCodesLeft: Int? = null,
)

@Serializable
data class VerifyResponse(
    val user: StaffUser? = null,
    val secondFactor: String? = null,
    val recoveryCodesLeft: Int? = null,
)

@Serializable
data class TotpSetupResponse(
    val secret: String = "",
    val otpauthUrl: String = "",
    val qrDataUrl: String = "",
)

@Serializable
data class ActivateResponse(
    val user: StaffUser? = null,
    val recoveryCodes: List<String> = emptyList(),
    val secondFactor: String? = null,
)

@Serializable
data class Escalation(
    val publicId: String = "",
    val requestedAction: String = "",
    val reason: String = "",
    val raisedAt: String = "",
)

@Serializable
data class EscalationTicket(
    val publicId: String = "",
    val subject: String = "",
    val category: String = "",
    val status: String = "",
    val priority: String = "",
    val trader: Trader = Trader(),
)

@Serializable
data class EscalationItem(
    val escalation: Escalation = Escalation(),
    val ticket: EscalationTicket? = null,
)

@Serializable
data class EscalationList(val items: List<EscalationItem> = emptyList())

@Serializable
data class AuditItem(
    val createdAt: String = "",
    val category: String? = null,
    val grounding: String? = null,
    val answer: String? = null,
    val citations: List<Int> = emptyList(),
)

@Serializable
data class AuditList(val items: List<AuditItem> = emptyList())

@Serializable
data class Reminder(
    val id: String = "",
    val note: String? = null,
    val remindAt: String? = null,
    val state: String = "",
)

@Serializable
data class AgentResponse(
    val snapshot: JsonElement? = null,
    val reminders: List<Reminder> = emptyList(),
)

@Serializable
data class AgentChatResponse(val reply: String = "")

@Serializable
data class ActionResult(
    val ok: Boolean = false,
    val message: String = "",
)

@Serializable
data class Rulebook(
    val version: String = "",
    val effective: String? = null,
    val sections: List<RuleSection> = emptyList(),
)

@Serializable
data class RuleSection(
    val num: Int = 0,
    val title: String = "",
    val markdown: String = "",
    val keywords: List<String> = emptyList(),
)
