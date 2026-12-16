package com.pft.terminal.data.net

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.DeserializationStrategy
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import okhttp3.CookieJar
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * Thin JSON transport over OkHttp.
 *
 * Deliberately small: one place builds requests, one place turns a non-2xx into
 * [ApiException], one place decodes. Everything above it works with typed models.
 */
class ApiClient(
    private val baseUrl: String,
    cookieJar: CookieJar,
    private val json: Json,
) {
    private val client = OkHttpClient.Builder()
        .cookieJar(cookieJar)
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(25, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    suspend fun <T> get(path: String, deserializer: DeserializationStrategy<T>): T =
        execute(Request.Builder().url(baseUrl + path).get(), deserializer)

    suspend fun <T> post(
        path: String,
        body: String,
        deserializer: DeserializationStrategy<T>,
        headers: Map<String, String> = emptyMap(),
    ): T = execute(
        Request.Builder()
            .url(baseUrl + path)
            .post(body.toRequestBody(JSON_MEDIA))
            .header("Origin", baseUrl)
            .apply { headers.forEach { (name, value) -> header(name, value) } },
        deserializer,
    )

    /** POST that answers 204 No Content (e.g. persisting the active account). */
    suspend fun postNoContent(path: String, body: String) {
        withContext(Dispatchers.IO) {
            val request = Request.Builder()
                .url(baseUrl + path)
                .post(body.toRequestBody(JSON_MEDIA))
                .header("Origin", baseUrl)
                .header("Accept", "application/json")
                .build()
            val response = try {
                client.newCall(request).execute()
            } catch (error: IOException) {
                throw ApiException(0, "Cannot reach the trading server. Check the connection.", error)
            }
            response.use {
                val text = it.body?.string().orEmpty()
                if (!it.isSuccessful) throw ApiException(it.code, errorMessage(text, it.code))
            }
        }
    }

    suspend fun <T> patch(
        path: String,
        body: String,
        deserializer: DeserializationStrategy<T>,
    ): T = execute(
        Request.Builder()
            .url(baseUrl + path)
            .patch(body.toRequestBody(JSON_MEDIA))
            .header("Origin", baseUrl),
        deserializer,
    )

    suspend fun <T> delete(
        path: String,
        body: String,
        deserializer: DeserializationStrategy<T>,
    ): T = execute(
        Request.Builder()
            .url(baseUrl + path)
            .delete(body.toRequestBody(JSON_MEDIA))
            .header("Origin", baseUrl),
        deserializer,
    )

    private suspend fun <T> execute(
        builder: Request.Builder,
        deserializer: DeserializationStrategy<T>,
    ): T = withContext(Dispatchers.IO) {
        val request = builder.header("Accept", "application/json").build()
        val response = try {
            client.newCall(request).execute()
        } catch (error: IOException) {
            throw ApiException(0, "Cannot reach the trading server. Check the connection.", error)
        }
        response.use {
            val text = it.body?.string().orEmpty()
            if (!it.isSuccessful) {
                throw ApiException(it.code, errorMessage(text, it.code))
            }
            if (text.isBlank()) throw ApiException(it.code, "The server returned an empty response.")
            try {
                json.decodeFromString(deserializer, text)
            } catch (error: Exception) {
                throw ApiException(it.code, "Unexpected response from the server.", error)
            }
        }
    }

    /** Pull `{ "error": "..." }` out of an error body, falling back to the status. */
    private fun errorMessage(body: String, status: Int): String {
        val element = runCatching { json.parseToJsonElement(body) }.getOrNull()
        val message = ((element as? JsonObject)?.get("error") as? JsonPrimitive)?.content
        return message?.takeIf { it.isNotBlank() } ?: "The server answered $status."
    }

    private companion object {
        val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()
    }
}
