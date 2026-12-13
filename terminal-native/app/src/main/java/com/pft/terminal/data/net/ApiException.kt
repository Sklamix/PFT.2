package com.pft.terminal.data.net

/**
 * A failed API call, with the message the server actually sent.
 *
 * The backend answers errors as `{ "error": "..." }` and uses the status code to
 * carry meaning (401 bad credentials, 409 profit target reached, 422 market
 * closed, 503 no fresh quote). Both are kept so the UI can be specific instead of
 * showing "something went wrong".
 */
class ApiException(
    val status: Int,
    override val message: String,
    cause: Throwable? = null,
) : Exception(message, cause) {

    val isUnauthorized: Boolean get() = status == 401
    val isNetwork: Boolean get() = status == 0
}
