package com.pft.terminal.data.net

import com.pft.terminal.data.dto.AccountActionRequest
import com.pft.terminal.data.dto.AckResponse
import com.pft.terminal.data.dto.BookEnvelope
import com.pft.terminal.data.dto.CancelPendingRequest
import com.pft.terminal.data.dto.CandlesResponse
import com.pft.terminal.data.dto.CloseRequest
import com.pft.terminal.data.dto.DemoAccountRequest
import com.pft.terminal.data.dto.DemoAccountResponse
import com.pft.terminal.data.dto.DemoPlansResponse
import com.pft.terminal.data.dto.LoginRequest
import com.pft.terminal.data.dto.LoginResponse
import com.pft.terminal.data.dto.MeResponse
import com.pft.terminal.data.dto.OrderRequest
import com.pft.terminal.data.dto.PendingOrderModifyRequest
import com.pft.terminal.data.dto.PendingOrderRequest
import com.pft.terminal.data.dto.ProtectionRequest
import com.pft.terminal.data.dto.QuotesResponse
import com.pft.terminal.data.dto.ServersResponse
import com.pft.terminal.data.dto.StepUpRequest
import com.pft.terminal.data.dto.TradingEnvelope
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

    suspend fun me(): MeResponse =
        client.get("/api/auth/me", MeResponse.serializer())

    suspend fun demoPlans(): DemoPlansResponse =
        client.get("/api/accounts/demo", DemoPlansResponse.serializer())

    suspend fun createDemoAccount(request: DemoAccountRequest): DemoAccountResponse =
        client.post(
            "/api/accounts/demo",
            json.encodeToString(DemoAccountRequest.serializer(), request),
            DemoAccountResponse.serializer(),
        )

    /** Persists the active account server-side so the next launch opens on it. */
    suspend fun setActiveAccount(accountId: String) {
        client.postNoContent(
            "/api/terminal/active-account",
            json.encodeToString(AccountActionRequest.serializer(), AccountActionRequest(accountId)),
        )
    }

    suspend fun quotes(): QuotesResponse =
        client.get("/api/trading/quotes", QuotesResponse.serializer())

    suspend fun account(accountId: String): BookEnvelope =
        client.get("/api/trading/account?accountId=$accountId", BookEnvelope.serializer())

    suspend fun candles(symbol: String, timeframe: String): CandlesResponse =
        client.get("/api/trading/candles?symbol=$symbol&timeframe=$timeframe", CandlesResponse.serializer())

    // ------------------------------------------------------------------ trading

    suspend fun placeOrder(request: OrderRequest, idempotencyKey: String): TradingEnvelope =
        client.post(
            "/api/trading/order",
            json.encodeToString(OrderRequest.serializer(), request),
            TradingEnvelope.serializer(),
            mapOf("Idempotency-Key" to idempotencyKey),
        )

    suspend fun placePendingOrder(request: PendingOrderRequest, idempotencyKey: String): TradingEnvelope =
        client.post(
            "/api/trading/pending",
            json.encodeToString(PendingOrderRequest.serializer(), request),
            TradingEnvelope.serializer(),
            mapOf("Idempotency-Key" to idempotencyKey),
        )

    suspend fun modifyPendingOrder(request: PendingOrderModifyRequest): TradingEnvelope =
        client.patch(
            "/api/trading/pending",
            json.encodeToString(PendingOrderModifyRequest.serializer(), request),
            TradingEnvelope.serializer(),
        )

    suspend fun cancelPendingOrder(request: CancelPendingRequest): TradingEnvelope =
        client.delete(
            "/api/trading/pending",
            json.encodeToString(CancelPendingRequest.serializer(), request),
            TradingEnvelope.serializer(),
        )

    suspend fun updateProtection(request: ProtectionRequest): TradingEnvelope =
        client.patch(
            "/api/trading/protection",
            json.encodeToString(ProtectionRequest.serializer(), request),
            TradingEnvelope.serializer(),
        )

    suspend fun closePosition(request: CloseRequest, idempotencyKey: String): TradingEnvelope =
        client.post(
            "/api/trading/close",
            json.encodeToString(CloseRequest.serializer(), request),
            TradingEnvelope.serializer(),
            mapOf("Idempotency-Key" to idempotencyKey),
        )

    suspend fun closeAll(accountId: String, idempotencyKey: String): TradingEnvelope =
        client.post(
            "/api/trading/close-all",
            json.encodeToString(AccountActionRequest.serializer(), AccountActionRequest(accountId)),
            TradingEnvelope.serializer(),
            mapOf("Idempotency-Key" to idempotencyKey),
        )

    suspend fun cancelAll(accountId: String): TradingEnvelope =
        client.post(
            "/api/trading/cancel-all",
            json.encodeToString(AccountActionRequest.serializer(), AccountActionRequest(accountId)),
            TradingEnvelope.serializer(),
        )
}
