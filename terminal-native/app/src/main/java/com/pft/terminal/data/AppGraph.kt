package com.pft.terminal.data

import android.content.Context
import com.pft.terminal.core.Config
import com.pft.terminal.data.cache.SnapshotCache
import com.pft.terminal.data.net.ApiClient
import com.pft.terminal.data.net.PersistentCookieJar
import com.pft.terminal.data.net.TerminalApi
import com.pft.terminal.data.repo.TerminalRepository
import kotlinx.serialization.json.Json

/**
 * Manual dependency graph.
 *
 * One screen-sized app does not need a DI framework: this is constructed once in
 * [com.pft.terminal.PftApp] and read from there. If the module count grows past a
 * handful of repositories, Hilt is the upgrade path — not before.
 */
class AppGraph(context: Context) {
    private val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
        coerceInputValues = true
    }

    private val cookieJar = PersistentCookieJar(context)
    private val cache = SnapshotCache(context)
    private val api = TerminalApi(ApiClient(Config.apiBase, cookieJar, json), json)

    val repository = TerminalRepository(api, cache, json)
}
