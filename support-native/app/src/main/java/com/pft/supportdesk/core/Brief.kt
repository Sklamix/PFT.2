package com.pft.supportdesk.core

import com.pft.supportdesk.data.dto.StaffMessage
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive

data class BriefTurn(val role: String, val content: String)

data class BriefAccount(
    val displayId: String,
    val status: String,
    val planSize: Double,
    val phase: String,
)

/** The server-side summary stored on the message an AI handoff produced. */
data class SupportBrief(
    val source: String,
    val reason: String,
    val category: String,
    val rulesVersion: String,
    val history: List<BriefTurn>,
    val kycStatus: String,
    val accounts: List<BriefAccount>,
)

private fun JsonObject.str(key: String): String? =
    this[key]?.takeIf { it !is kotlinx.serialization.json.JsonNull }?.jsonPrimitive?.contentOrNull

fun readBrief(metadata: JsonElement?): SupportBrief? {
    val obj = metadata as? JsonObject ?: return null
    val source = obj.str("source") ?: return null
    if (source != "agent" && source != "user" && source != "system") return null
    val reason = obj.str("reason") ?: return null
    val category = obj.str("category") ?: return null
    val rulesVersion = obj.str("rulesVersion") ?: return null

    val history = (obj["history"] as? JsonArray)?.mapNotNull { element ->
        val turn = element as? JsonObject ?: return@mapNotNull null
        val role = turn.str("role")
        val content = turn.str("content")
        if ((role == "user" || role == "assistant") && content != null) BriefTurn(role, content) else null
    } ?: emptyList()

    val context = obj["context"] as? JsonObject
    val kyc = context?.str("kycStatus") ?: "unknown"
    val accounts = (context?.get("accounts") as? JsonArray)?.mapNotNull { element ->
        val row = element as? JsonObject ?: return@mapNotNull null
        val displayId = row.str("displayId") ?: return@mapNotNull null
        val status = row.str("status") ?: return@mapNotNull null
        val phase = row.str("phase") ?: return@mapNotNull null
        val planSize = row.str("planSize")?.toDoubleOrNull() ?: return@mapNotNull null
        BriefAccount(displayId, status, planSize, phase)
    }?.take(3) ?: emptyList()

    return SupportBrief(source, reason, category, rulesVersion, history, kyc, accounts)
}

/** A reused handoff ticket carries the newest brief on a later message. */
fun findLatestBrief(messages: List<StaffMessage>): SupportBrief? {
    for (index in messages.indices.reversed()) {
        val brief = readBrief(messages[index].metadata)
        if (brief != null) return brief
    }
    return null
}

/** Merge a live delta into the loaded page, keyed by message id. */
fun mergeMessages(existing: List<StaffMessage>, incoming: List<StaffMessage>): List<StaffMessage> {
    val byId = LinkedHashMap<String, StaffMessage>()
    existing.forEach { byId[it.id] = it }
    incoming.forEach { byId[it.id] = it }
    return byId.values.sortedBy { parseIso(it.createdAt) ?: 0L }
}

fun latestCreatedAt(items: List<StaffMessage>): String? =
    items.maxByOrNull { parseIso(it.createdAt) ?: 0L }?.createdAt
