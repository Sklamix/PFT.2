package com.pft.supportdesk.core

import com.pft.supportdesk.BuildConfig

/**
 * Build-time configuration. The API base is baked in by `-PpftApiBase=...`, so
 * the same source tree can talk to production or to a developer machine on the
 * LAN without a runtime setting a support agent could break.
 */
object Config {
    val apiBase: String = BuildConfig.API_BASE

    /** The queue is polled for live updates and new-ticket alerts. */
    const val QUEUE_POLL_MS = 15_000L

    /** The open conversation is tailed faster; a reply should appear at once. */
    const val DETAIL_POLL_MS = 3_000L

    const val PAGE_SIZE = 25
    const val MESSAGE_PAGE_SIZE = 50

    /** A slow first poll still counts as "opened the desk now", not a backlog. */
    const val FIRST_POLL_GRACE_MS = 60_000L
}
