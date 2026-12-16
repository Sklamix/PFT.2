package com.pft.supportdesk.data.net

/** A non-2xx answer or a transport failure. `status == 0` means offline. */
class ApiException(val status: Int, message: String, cause: Throwable? = null) : Exception(message, cause)
