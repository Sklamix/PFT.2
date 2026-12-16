package com.pft.terminal.data.cache

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first

private val Context.snapshotStore by preferencesDataStore(name = "pft.snapshot")

/** The signed-in account, as persisted between launches. */
data class CachedSession(
    val accountId: String,
    val displayId: String?,
    val traderName: String?,
)

/**
 * Last known good state, so the terminal opens with data instead of a spinner and
 * keeps showing something when the network is gone.
 *
 * The cache is never treated as truth: it is always paired with the timestamp it
 * was written at, and the UI marks anything older than
 * [com.pft.terminal.core.Config.STALE_AFTER_MS] as stale.
 */
class SnapshotCache(private val context: Context) {

    suspend fun readSession(): CachedSession? {
        val prefs = context.snapshotStore.data.first()
        val accountId = prefs[Keys.ACCOUNT_ID] ?: return null
        return CachedSession(
            accountId = accountId,
            displayId = prefs[Keys.DISPLAY_ID],
            traderName = prefs[Keys.TRADER_NAME],
        )
    }

    suspend fun writeSession(session: CachedSession) {
        context.snapshotStore.edit { prefs ->
            prefs[Keys.ACCOUNT_ID] = session.accountId
            session.displayId?.let { prefs[Keys.DISPLAY_ID] = it }
            session.traderName?.let { prefs[Keys.TRADER_NAME] = it }
        }
    }

    /** Keeps the cached quotes/account so a signed-out app shows nothing of them. */
    suspend fun clearSession() {
        context.snapshotStore.edit { prefs ->
            prefs.remove(Keys.ACCOUNT_ID)
            prefs.remove(Keys.DISPLAY_ID)
            prefs.remove(Keys.TRADER_NAME)
            prefs.remove(Keys.QUOTES_JSON)
            prefs.remove(Keys.QUOTES_AT)
            prefs.remove(Keys.BOOK_JSON)
            prefs.remove(Keys.BOOK_AT)
        }
    }

    /** Drops the cached account book only (used when switching accounts). */
    suspend fun clearBook() {
        context.snapshotStore.edit { prefs ->
            prefs.remove(Keys.BOOK_JSON)
            prefs.remove(Keys.BOOK_AT)
        }
    }

    suspend fun readQuotes(): Pair<String, Long>? {
        val prefs = context.snapshotStore.data.first()
        val json = prefs[Keys.QUOTES_JSON] ?: return null
        return json to (prefs[Keys.QUOTES_AT] ?: 0L)
    }

    suspend fun writeQuotes(json: String, at: Long) {
        context.snapshotStore.edit { prefs ->
            prefs[Keys.QUOTES_JSON] = json
            prefs[Keys.QUOTES_AT] = at
        }
    }

    suspend fun readBook(): Pair<String, Long>? {
        val prefs = context.snapshotStore.data.first()
        val json = prefs[Keys.BOOK_JSON] ?: return null
        return json to (prefs[Keys.BOOK_AT] ?: 0L)
    }

    suspend fun writeBook(json: String, at: Long) {
        context.snapshotStore.edit { prefs ->
            prefs[Keys.BOOK_JSON] = json
            prefs[Keys.BOOK_AT] = at
        }
    }

    /** Symbols the trader starred on the chart tab. Survives sign-out on purpose. */
    suspend fun readFavourites(): Set<String> {
        val prefs = context.snapshotStore.data.first()
        return prefs[Keys.FAVOURITES] ?: emptySet()
    }

    suspend fun writeFavourites(symbols: Set<String>) {
        context.snapshotStore.edit { prefs ->
            prefs[Keys.FAVOURITES] = symbols
        }
    }

    /** Last known trading-server list, so the login picker opens populated offline. */
    suspend fun readServers(): List<String> {
        val prefs = context.snapshotStore.data.first()
        return prefs[Keys.SERVERS]?.toList()?.sorted() ?: emptyList()
    }

    suspend fun writeServers(servers: List<String>) {
        context.snapshotStore.edit { prefs ->
            prefs[Keys.SERVERS] = servers.toSet()
        }
    }

    /** The server chosen on the previous sign-in. Survives sign-out on purpose. */
    suspend fun readLastServer(): String? =
        context.snapshotStore.data.first()[Keys.LAST_SERVER]

    suspend fun writeLastServer(server: String) {
        context.snapshotStore.edit { prefs ->
            prefs[Keys.LAST_SERVER] = server
        }
    }

    private object Keys {
        val ACCOUNT_ID = stringPreferencesKey("session.accountId")
        val DISPLAY_ID = stringPreferencesKey("session.displayId")
        val TRADER_NAME = stringPreferencesKey("session.traderName")
        val QUOTES_JSON = stringPreferencesKey("cache.quotes")
        val QUOTES_AT = longPreferencesKey("cache.quotesAt")
        val BOOK_JSON = stringPreferencesKey("cache.book")
        val BOOK_AT = longPreferencesKey("cache.bookAt")
        val FAVOURITES = stringSetPreferencesKey("chart.favourites")
        val SERVERS = stringSetPreferencesKey("login.servers")
        val LAST_SERVER = stringPreferencesKey("login.lastServer")
    }
}
