package com.pft.terminal.ui

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import com.pft.terminal.R

/** Short, calm cues for trading actions. */
enum class SoundCue {
    OrderOpened,
    OrderClosed,
    PendingPlaced,
    PendingCancelled,
    ProtectionChanged,
    Error,
}

/**
 * SoundPool wrapper for the app's own UI cues.
 *
 * The cues are small bundled WAVs in `res/raw` (soft sine chimes, no harsh
 * transients) played on the media stream so they follow the phone's media
 * volume and silent mode. They can be switched off in the Account tab; the
 * choice lives in SharedPreferences and survives restarts.
 */
object SoundEffects {
    private const val PREFS = "pft.prefs"
    private const val KEY_ENABLED = "sound_cues_enabled"

    private var pool: SoundPool? = null
    private var loaded: Map<SoundCue, Int> = emptyMap()
    private var volumes: Map<SoundCue, Float> = emptyMap()

    /** Loads the cues ahead of the first trade so the first cue is not silent. */
    fun warm(context: Context) {
        runCatching { ensure(context.applicationContext) }
    }

    fun isEnabled(context: Context): Boolean =
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getBoolean(KEY_ENABLED, true)

    fun setEnabled(context: Context, enabled: Boolean) {
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_ENABLED, enabled)
            .apply()
    }

    fun play(context: Context, cue: SoundCue) {
        runCatching {
            val app = context.applicationContext
            if (!isEnabled(app)) return
            ensure(app)
            val id = loaded[cue] ?: return
            val volume = volumes[cue] ?: 0.8f
            pool?.play(id, volume, volume, 1, 0, 1f)
        }
    }

    private fun ensure(context: Context) {
        if (pool != null) return
        val attributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_GAME)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        val soundPool = SoundPool.Builder()
            .setMaxStreams(4)
            .setAudioAttributes(attributes)
            .build()
        val resources = mapOf(
            SoundCue.OrderOpened to R.raw.cue_order_open,
            SoundCue.OrderClosed to R.raw.cue_order_close,
            SoundCue.PendingPlaced to R.raw.cue_pending_placed,
            SoundCue.PendingCancelled to R.raw.cue_pending_cancelled,
            SoundCue.ProtectionChanged to R.raw.cue_protection,
            SoundCue.Error to R.raw.cue_error,
        )
        loaded = resources.mapValues { (_, res) -> soundPool.load(context, res, 1) }
        volumes = mapOf(
            SoundCue.OrderOpened to 0.9f,
            SoundCue.OrderClosed to 0.9f,
            SoundCue.PendingPlaced to 0.8f,
            SoundCue.PendingCancelled to 0.75f,
            SoundCue.ProtectionChanged to 0.7f,
            SoundCue.Error to 0.85f,
        )
        pool = soundPool
    }
}
