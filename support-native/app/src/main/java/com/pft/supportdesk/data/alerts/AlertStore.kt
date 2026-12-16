package com.pft.supportdesk.data.alerts

import android.content.Context

/**
 * Alert preferences and the background worker's cursor.
 *
 * `lastCheckMs` and `notifiedIds` exist so the periodic worker never replays
 * the backlog and never notifies twice for the same ticket.
 */
class AlertStore(context: Context) {
    private val prefs = context.getSharedPreferences("pft.support.alerts", Context.MODE_PRIVATE)

    var soundOn: Boolean
        get() = prefs.getBoolean(KEY_SOUND, true)
        set(value) = prefs.edit().putBoolean(KEY_SOUND, value).apply()

    var lastCheckMs: Long
        get() = prefs.getLong(KEY_LAST_CHECK, 0L)
        set(value) = prefs.edit().putLong(KEY_LAST_CHECK, value).apply()

    /** Android 13+ asks for notification permission once; a denial is respected. */
    var notificationsAsked: Boolean
        get() = prefs.getBoolean(KEY_NOTIF_ASKED, false)
        set(value) = prefs.edit().putBoolean(KEY_NOTIF_ASKED, value).apply()

    fun wasNotified(publicId: String): Boolean =
        prefs.getStringSet(KEY_NOTIFIED, emptySet())?.contains(publicId) == true

    fun markNotified(ids: List<String>) {
        if (ids.isEmpty()) return
        val current = (prefs.getStringSet(KEY_NOTIFIED, emptySet()) ?: emptySet()).toMutableSet()
        current.addAll(ids)
        // Bound the set: only the most recent ids matter for dedupe.
        val trimmed = current.toList().takeLast(300).toSet()
        prefs.edit().putStringSet(KEY_NOTIFIED, trimmed).apply()
    }

    private companion object {
        const val KEY_SOUND = "sound_on"
        const val KEY_LAST_CHECK = "last_check_ms"
        const val KEY_NOTIFIED = "notified_ids"
        const val KEY_NOTIF_ASKED = "notif_asked"
    }
}
