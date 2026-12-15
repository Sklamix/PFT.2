package com.pft.terminal.core

import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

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
