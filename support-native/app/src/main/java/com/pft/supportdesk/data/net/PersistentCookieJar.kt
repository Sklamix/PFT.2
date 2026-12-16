package com.pft.supportdesk.data.net

import android.content.Context
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl

/**
 * Cookie storage that survives process death.
 *
 * Staff auth is an httpOnly cookie, not a bearer token. A native client has to
 * behave like a browser: store the cookies the server sets and replay them on
 * every request to the same host. Stored in private preferences as the full
 * Set-Cookie line, re-parsed against the request URL on the way out.
 */
class PersistentCookieJar(context: Context) : CookieJar {

    private val prefs = context.getSharedPreferences("pft.support.cookies", Context.MODE_PRIVATE)
    private val lock = Any()

    override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
        if (cookies.isEmpty()) return
        synchronized(lock) {
            val editor = prefs.edit()
            for (cookie in cookies) {
                if (cookie.expiresAt <= System.currentTimeMillis()) {
                    editor.remove(keyFor(cookie))
                } else {
                    editor.putString(keyFor(cookie), cookie.toString())
                }
            }
            editor.apply()
        }
    }

    override fun loadForRequest(url: HttpUrl): List<Cookie> {
        val stored = synchronized(lock) {
            prefs.all.values.mapNotNull { value -> (value as? String)?.let { Cookie.parse(url, it) } }
        }
        val now = System.currentTimeMillis()
        return stored.filter { it.expiresAt > now && it.matches(url) }
    }

    fun clear() {
        synchronized(lock) { prefs.edit().clear().apply() }
    }

    fun hasCookies(): Boolean = synchronized(lock) { prefs.all.isNotEmpty() }

    private fun keyFor(cookie: Cookie): String = "${cookie.domain}|${cookie.path}|${cookie.name}"
}
