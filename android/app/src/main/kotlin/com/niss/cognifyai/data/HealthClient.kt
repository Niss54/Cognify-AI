package com.niss.cognifyai.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.URL

sealed interface HealthState {
    data object Idle : HealthState
    data object Checking : HealthState
    data class Online(val statusCode: Int, val latencyMs: Long, val summary: String) : HealthState
    data class Offline(val reason: String) : HealthState
}

object HealthClient {
    suspend fun check(baseUrl: String): HealthState = withContext(Dispatchers.IO) {
        val started = System.currentTimeMillis()
        var connection: HttpURLConnection? = null
        try {
            val endpoint = "${baseUrl.trimEnd('/')}/api/health"
            connection = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 5000
                readTimeout = 5000
                useCaches = false
                setRequestProperty("Accept", "application/json")
            }
            val code = connection.responseCode
            val latency = (System.currentTimeMillis() - started).coerceAtLeast(1L)
            val body = runCatching {
                val stream = if (code in 200..399) connection.inputStream else connection.errorStream
                stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            }.getOrDefault("")
            parseHealthResponse(code, latency, body)
        } catch (ex: Exception) {
            HealthState.Offline(ex.localizedMessage ?: "Unable to reach server")
        } finally {
            connection?.disconnect()
        }
    }

    internal fun parseHealthResponse(statusCode: Int, latencyMs: Long, body: String): HealthState {
        return if (statusCode in 200..299) {
            val summary = if (body.contains("\"ok\"", ignoreCase = true) || body.contains("healthy", ignoreCase = true)) {
                "Healthy · ${latencyMs} ms"
            } else {
                "HTTP $statusCode · ${latencyMs} ms"
            }
            HealthState.Online(statusCode, latencyMs, summary)
        } else {
            HealthState.Offline("Server returned HTTP $statusCode")
        }
    }
}
