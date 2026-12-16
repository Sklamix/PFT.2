package com.pft.supportdesk.core

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/** A canned reply. `{{name}}` is replaced with the trader's first name. */
data class QuickReply(val id: String, val label: String, val body: String)

/**
 * Canned replies for the desk. Every line restates a rule that already exists
 * in the public rulebook, FAQ or checkout copy — nothing here promises a
 * decision the desk cannot make.
 */
val QUICK_REPLIES: List<QuickReply> = listOf(
    QuickReply(
        "greeting",
        "Greeting",
        "Hi {{name}}, thanks for reaching out. I am looking into this now and will come back with a concrete answer in this ticket.",
    ),
    QuickReply(
        "credentials",
        "Where are my credentials?",
        "Terminal credentials are emailed to this address as soon as the payment clears. If the payment is confirmed and nothing arrived, check the spam folder, then reply here with the approximate payment time and I will re-send them.",
    ),
    QuickReply(
        "payout-timing",
        "Payout timing",
        "The first payout can be requested 7 days after your first trade on a funded account, then once every 7 days. Processing takes 1–3 business days. Payouts are not available on demand and there is no early-payout surcharge.",
    ),
    QuickReply(
        "kyc",
        "KYC requirements",
        "KYC is required once, after you pass the evaluation and before funded credentials are issued. You will need a government-issued ID and a proof of address dated within the last 90 days.",
    ),
    QuickReply(
        "drawdown",
        "How drawdown is measured",
        "Daily drawdown resets at 00:00 CET/CEST and is measured from the higher of your balance or equity at that moment; floating losses count. Overall drawdown is either static (fixed below your initial balance) or trailing (a fixed buffer below your equity high-water mark that only moves up).",
    ),
    QuickReply(
        "reset",
        "Reset after a breach",
        "After a breach the account is closed and a reset can be purchased at a 20% discount within 2 days. A reset starts a new account from Phase 1 — it does not restore the phase you were in. Resets are limited to one per product every 30 days.",
    ),
    QuickReply(
        "refund",
        "Refund policy",
        "The evaluation fee is non-refundable and is not returned with the first payout. Optional add-ons such as backup or reset are non-refundable as well. The full terms are in the Refund Policy linked in the footer.",
    ),
    QuickReply(
        "account-id",
        "Ask for account ID",
        "Could you share the account ID (it looks like PFT-XXXXXX) and, if this is about a specific trade, the instrument and approximate time? That lets me check the exact account instead of guessing.",
    ),
    QuickReply(
        "escalate",
        "Escalate to a human",
        "I have escalated this to a human reviewer with the details from this ticket. You will get an answer here — no need to open a second request.",
    ),
)

fun fillQuickReply(body: String, traderName: String?): String {
    val first = (traderName ?: "").trim().split(Regex("\\s+")).firstOrNull().orEmpty()
    return body.replace("{{name}}", first.ifBlank { "there" })
}

private val ISO_PATTERNS = listOf(
    "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
    "yyyy-MM-dd'T'HH:mm:ss'Z'",
    "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
    "yyyy-MM-dd'T'HH:mm:ssXXX",
)

/** Server timestamps are ISO-8601 in UTC; parse the shapes the API emits. */
fun parseIso(iso: String?): Long? {
    if (iso.isNullOrBlank()) return null
    for (pattern in ISO_PATTERNS) {
        try {
            val format = SimpleDateFormat(pattern, Locale.US)
            format.timeZone = TimeZone.getTimeZone("UTC")
            val parsed = format.parse(iso)
            if (parsed != null) return parsed.time
        } catch (_: Exception) {
            // try the next shape
        }
    }
    return null
}

private fun dateOf(iso: String?): Date? = parseIso(iso)?.let { Date(it) }

/** Compact age for a queue row: `now`, `7m`, `3h`, `2d`, then a date. */
fun ageLabel(iso: String, now: Long = System.currentTimeMillis()): String {
    val then = parseIso(iso) ?: return "—"
    val diff = (now - then).coerceAtLeast(0L)
    val minute = 60_000L
    val hour = 60 * minute
    val day = 24 * hour
    return when {
        diff < minute -> "now"
        diff < hour -> "${diff / minute}m"
        diff < day -> "${diff / hour}h"
        diff < 7 * day -> "${diff / day}d"
        else -> SimpleDateFormat("dd MMM", Locale.UK).format(Date(then))
    }
}

/** Two letters for the queue avatar: from the name when there is one, else the email. */
fun initials(name: String?, email: String): String {
    val source = (name ?: "").trim()
    if (source.isNotEmpty()) {
        val parts = source.split(Regex("\\s+")).filter { it.isNotBlank() }
        if (parts.size >= 2) return "${parts[0].first()}${parts[1].first()}".uppercase()
        return source.take(2).uppercase()
    }
    val local = email.substringBefore('@')
    return (local.take(2).ifBlank { "?" }).uppercase()
}

fun formatDate(iso: String?): String {
    val date = dateOf(iso) ?: return "—"
    return SimpleDateFormat("dd MMM yyyy, HH:mm", Locale.UK).format(date)
}

fun formatTime(iso: String?): String {
    val date = dateOf(iso) ?: return "—"
    return SimpleDateFormat("HH:mm", Locale.UK).format(date)
}

/** Day separator label: Today / Yesterday / 02 Dec. */
fun dayLabel(iso: String?): String {
    val date = dateOf(iso) ?: return ""
    val today = Calendar.getInstance()
    val then = Calendar.getInstance().apply { time = date }
    val sameDay = today.get(Calendar.YEAR) == then.get(Calendar.YEAR) &&
        today.get(Calendar.DAY_OF_YEAR) == then.get(Calendar.DAY_OF_YEAR)
    if (sameDay) return "Today"
    val yesterday = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, -1) }
    val isYesterday = yesterday.get(Calendar.YEAR) == then.get(Calendar.YEAR) &&
        yesterday.get(Calendar.DAY_OF_YEAR) == then.get(Calendar.DAY_OF_YEAR)
    if (isYesterday) return "Yesterday"
    return SimpleDateFormat("dd MMM", Locale.UK).format(date)
}

fun priorityRank(priority: String): Int = when (priority) {
    "URGENT" -> 3
    "HIGH" -> 2
    "NORMAL" -> 1
    else -> 0
}

fun statusLabel(status: String): String = when (status) {
    "OPEN" -> "Open"
    "IN_PROGRESS" -> "In progress"
    "WAITING_FOR_USER" -> "Waiting on trader"
    "WAITING_FOR_STAFF" -> "Needs reply"
    "RESOLVED" -> "Resolved"
    "CLOSED" -> "Closed"
    else -> status
}

fun kycLabel(status: String?): String = when (status) {
    "APPROVED" -> "KYC approved"
    "PENDING" -> "KYC pending"
    "REJECTED" -> "KYC rejected"
    else -> "KYC not started"
}

/** Mirrors the desk's `errorText` mapping. */
fun errorText(status: Int, payload: String?): String = when {
    status == 401 -> "Session expired — sign in again."
    status == 403 -> payload?.takeIf { it.isNotBlank() } ?: "Your role cannot perform this action."
    status == 404 -> "Ticket not found."
    status == 409 -> payload?.takeIf { it.isNotBlank() } ?: "Invalid status transition."
    status == 429 -> payload?.takeIf { it.isNotBlank() } ?: "Too many requests."
    else -> payload?.takeIf { it.isNotBlank() } ?: "Request failed. Please retry."
}
