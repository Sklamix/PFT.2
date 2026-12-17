package com.pft.terminal.core

import java.text.NumberFormat
import java.text.ParseException
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/** Money with a fixed number of decimals and tabular grouping. */
fun money(value: Double, digits: Int = 2): String =
    NumberFormat.getNumberInstance(Locale.US).apply {
        minimumFractionDigits = digits
        maximumFractionDigits = digits
    }.format(value)

/** Signed money, for P&L: "+1,240.50" / "-310.00". */
fun signedMoney(value: Double, digits: Int = 2): String =
    (if (value > 0) "+" else "") + money(value, digits)

/**
 * Prices are quoted to 5 decimals on FX and to 2 on indices and metals, which is
 * the same rule the web terminal uses.
 */
fun price(value: Double): String = money(value, if (value >= 100.0) 2 else 5)

/** HH:mm in the device zone — used for "stale since" badges. */
fun clockTime(epochMillis: Long): String =
    SimpleDateFormat("HH:mm", Locale.US).format(Date(epochMillis))

/**
 * Time-axis label for a candle: intraday bars show HH:mm, daily and weekly bars
 * show the date, otherwise every tick on the axis would read "00:00".
 */
fun axisTime(epochMillis: Long, timeframeSeconds: Int): String {
    val pattern = when {
        timeframeSeconds >= 86_400 -> "dd.MM"
        timeframeSeconds >= 3_600 -> "dd.MM HH:mm"
        else -> "HH:mm"
    }
    return SimpleDateFormat(pattern, Locale.US).format(Date(epochMillis))
}

/** Seconds between two instants, clamped at zero. */
fun secondsSince(epochMillis: Long, now: Long = System.currentTimeMillis()): Long =
    ((now - epochMillis) / 1000L).coerceAtLeast(0L)

/**
 * Parses the ISO-8601 timestamps the server sends (Prisma `Date` values such as
 * `2026-12-16T20:45:09.000Z`) into epoch millis. Returns null when the value is
 * absent or not a timestamp, so callers can fall back to a dash.
 */
fun parseIsoTime(value: String?): Long? {
    val text = value?.trim()?.takeIf { it.isNotEmpty() } ?: return null
    val patterns = listOf(
        "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
        "yyyy-MM-dd'T'HH:mm:ssXXX",
        "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
        "yyyy-MM-dd'T'HH:mm:ss'Z'",
    )
    for (pattern in patterns) {
        try {
            val format = SimpleDateFormat(pattern, Locale.US)
            if (pattern.endsWith("'Z'")) format.timeZone = TimeZone.getTimeZone("UTC")
            return format.parse(text)?.time
        } catch (_: ParseException) {
            // try the next shape
        }
    }
    return null
}

/** Compact stamp for a closed trade: "16 Dec 22:15", with the year when it differs. */
fun tradeTime(value: String?): String {
    val millis = parseIsoTime(value) ?: return "—"
    val now = Calendar.getInstance()
    val then = Calendar.getInstance().apply { timeInMillis = millis }
    val pattern = if (now.get(Calendar.YEAR) == then.get(Calendar.YEAR)) {
        "dd MMM HH:mm"
    } else {
        "dd MMM yyyy HH:mm"
    }
    return SimpleDateFormat(pattern, Locale.US).format(Date(millis))
}
