package com.pft.supportdesk.data

import android.content.Context
import com.pft.supportdesk.core.Config
import com.pft.supportdesk.data.alerts.AlertStore
import com.pft.supportdesk.data.dto.Rulebook
import com.pft.supportdesk.data.net.ApiClient
import com.pft.supportdesk.data.net.PersistentCookieJar
import com.pft.supportdesk.data.net.SupportApi
import com.pft.supportdesk.data.repo.SupportRepository
import kotlinx.serialization.json.Json

/** The static rulebook bundled in assets, parsed once. */
class RulesRepository(context: Context, private val json: Json) {
    val rulebook: Rulebook by lazy {
        runCatching {
            context.assets.open("rulebook.json").bufferedReader().use { reader ->
                json.decodeFromString(Rulebook.serializer(), reader.readText())
            }
        }.getOrElse { Rulebook() }
    }
}

/**
 * Manual dependency graph, constructed once in [com.pft.supportdesk.SupportApp].
 * The background worker reads the same instance, so the cookie jar and alert
 * cursor are shared.
 */
class AppGraph(context: Context) {
    private val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
        coerceInputValues = true
    }

    private val cookieJar = PersistentCookieJar(context)
    private val api = SupportApi(ApiClient(Config.apiBase, cookieJar, json), json)

    val repository = SupportRepository(api, cookieJar)
    val alertStore = AlertStore(context)
    val rules = RulesRepository(context, json)
}
