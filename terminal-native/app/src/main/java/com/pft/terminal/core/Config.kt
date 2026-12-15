package com.pft.terminal.core

import com.pft.terminal.BuildConfig

/**
 * Build-time configuration.
 *
 * The API base is baked in by `-PpftApiBase=...` so the same source tree can talk
 * to production, to a staging origin, or to a developer machine on the LAN
 * (`http://192.168.0.123:3000`) without a runtime setting the user could break.
 */
object Config {
    val apiBase: String = BuildConfig.API_BASE

    /** Quotes are cheap and the terminal feels dead without them. */
    const val QUOTE_POLL_MS = 1_000L

    /** The account book is heavier (positions, history, risk metrics). */
    const val ACCOUNT_POLL_MS = 5_000L

    /** Candles are rebuilt server-side every few seconds, so 5 s is plenty. */
    const val CANDLE_POLL_MS = 5_000L

    /** After this age a cached quote is shown as stale rather than as live. */
    const val STALE_AFTER_MS = 15_000L
}
