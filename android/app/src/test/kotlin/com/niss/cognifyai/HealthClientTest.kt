package com.niss.cognifyai

import com.niss.cognifyai.data.HealthClient
import com.niss.cognifyai.data.HealthState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class HealthClientTest {
    @Test
    fun parseHealthResponse_marks200OkJsonAsHealthy() {
        val state = HealthClient.parseHealthResponse(200, 42L, """{"status":"ok"}""")
        assertTrue(state is HealthState.Online)
        val online = state as HealthState.Online
        assertEquals(200, online.statusCode)
        assertEquals(42L, online.latencyMs)
        assertEquals("Healthy · 42 ms", online.summary)
    }

    @Test
    fun parseHealthResponse_marks200PlainBodyAsOnlineWithStatusCode() {
        val state = HealthClient.parseHealthResponse(200, 15L, "up")
        assertTrue(state is HealthState.Online)
        assertEquals("HTTP 200 · 15 ms", (state as HealthState.Online).summary)
    }

    @Test
    fun parseHealthResponse_marks500AsOffline() {
        val state = HealthClient.parseHealthResponse(500, 88L, """{"error":"boom"}""")
        assertTrue(state is HealthState.Offline)
        assertEquals("Server returned HTTP 500", (state as HealthState.Offline).reason)
    }
}
