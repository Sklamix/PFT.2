package com.pft.terminal.data.net

import com.pft.terminal.data.dto.AckResponse
import com.pft.terminal.data.dto.BookEnvelope
import com.pft.terminal.data.dto.CandlesResponse
import com.pft.terminal.data.dto.LoginRequest
import com.pft.terminal.data.dto.LoginResponse
import com.pft.terminal.data.dto.QuotesResponse
import com.pft.terminal.data.dto.ServersResponse
import com.pft.terminal.data.dto.StepUpRequest
import kotlinx.serialization.json.Json

/**
 * One suspend function per endpoint the native terminal needs.
 *
 * Paths are exactly the ones the WebView build calls, so the server needs no
 * changes and both clients stay in sync by construction.
 */
class TerminalApi(
    private val client: ApiClient,
    private val json: Json,
) {
    suspend fun servers(): ServersResponse =
        client.get("/api/auth/terminal-servers", ServersResponse.serializer())

    suspend fun login(login: String, server: String, password: String): LoginResponse =
        client.post(
            "/api/auth/terminal-login",
            json.encodeToString(LoginRequest.serializer(), LoginRequest(login, server, password)),
            LoginResponse.serializer(),
        )

    suspend fun verifyStepUp(email: String, code: String): LoginResponse =
        client.post(
            "/api/auth/verify-step-up",
            json.encodeToString(StepUpRequest.serializer(), StepUpRequest(email, code)),
            LoginResponse.serializer(),
        )

    suspend fun logout(): AckResponse =
        client.post("/api/auth/logout", "{}", AckResponse.serializer())

    suspend fun quotes(): QuotesResponse =
        client.get("/api/trading/quotes", QuotesResponse.serializer())

    suspend fun account(accountId: String): BookEnvelope =
        client.get("/api/trading/account?accountId=$accountId", BookEnvelope.serializer())

    suspend fun candles(symbol: String, timeframe: String): CandlesResponse =
        client.get("/api/trading/candles?symbol=$symbol&timeframe=$timeframe", CandlesResponse.serializer())
}
