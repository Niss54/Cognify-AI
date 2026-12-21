package com.niss.cognifyai.data

import java.net.URI
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

/**
 * Pure URL normalization and navigation policy utilities shared across the app and unit tests.
 */
object UrlPolicy {
    const val DEFAULT_PRODUCTION_URL = "https://cognify-ai-production.up.railway.app"
    const val DEFAULT_EMULATOR_URL = "http://10.0.2.2:3000"
    const val DEFAULT_LOCALHOST_URL = "http://127.0.0.1:3000"
    const val ASSET_PREFIX = "file:///android_asset/"
    const val MOTION_LAB_ASSET_URL = "file:///android_asset/motion-lab/index.html"
    const val ROVER_RACE_ASSET_URL = "file:///android_asset/rover-race/index.html"

    private val localHttpHosts = setOf("localhost", "127.0.0.1", "10.0.2.2")
    private val inAppAuthHosts = setOf("github.com", "www.github.com")

    /**
     * Validates and normalizes a user-supplied server base URL.
     * Removes trailing slashes and rejects non-http(s) schemes, credentials, or empty hosts.
     * Cleartext HTTP is only allowed for loopback/emulator development hosts.
     */
    fun normalizeServerUrl(raw: String): Result<String> {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) {
            return Result.failure(IllegalArgumentException("Server URL cannot be empty"))
        }

        val withScheme = if ("://" in trimmed) trimmed else {
            val lower = trimmed.lowercase()
            val scheme = if (localHttpHosts.any { lower == it || lower.startsWith("$it:") }) {
                "http://"
            } else {
                "https://"
            }
            "$scheme$trimmed"
        }

        val uri = runCatching { URI(withScheme) }.getOrElse {
            return Result.failure(IllegalArgumentException("Invalid URL syntax"))
        }

        val scheme = uri.scheme?.lowercase() ?: ""
        if (scheme != "http" && scheme != "https") {
            return Result.failure(IllegalArgumentException("Only https:// (or local http://) URLs are allowed"))
        }
        if (!uri.rawUserInfo.isNullOrEmpty()) {
            return Result.failure(IllegalArgumentException("Credentials in server URL are not allowed"))
        }
        val host = uri.host?.lowercase()
        if (host.isNullOrBlank()) {
            return Result.failure(IllegalArgumentException("Server URL must include a valid host"))
        }
        if (scheme == "http" && host !in localHttpHosts) {
            return Result.failure(
                IllegalArgumentException("Use https:// for remote servers (http:// is allowed only for localhost, 127.0.0.1, or 10.0.2.2)")
            )
        }
        if (!uri.rawQuery.isNullOrEmpty() || !uri.rawFragment.isNullOrEmpty()) {
            return Result.failure(IllegalArgumentException("Server URL must not contain query parameters or fragments"))
        }

        val portPart = if (uri.port != -1) ":${uri.port}" else ""
        val cleanPath = uri.rawPath.orEmpty().trimEnd('/')
        return Result.success("$scheme://$host$portPart$cleanPath")
    }

    /**
     * Combines a normalized server base URL with an in-app route path and optional query prompt.
     */
    fun buildStudioUrl(baseUrl: String, routePath: String, topicPrompt: String? = null): String {
        val base = baseUrl.trimEnd('/')
        val path = when (routePath) {
            "/workbench/new" -> "/launch/new"
            "/pbl-v3" -> "/launch/pbl"
            "/sandbox-lab" -> "/launch/sandbox"
            else -> if (routePath.startsWith("/")) routePath else "/$routePath"
        }
        val prompt = topicPrompt?.trim()?.takeIf { it.isNotEmpty() } ?: return "$base$path"
        val encoded = URLEncoder.encode(prompt, StandardCharsets.UTF_8.name())
        val sep = if ("?" in path) "&" else "?"
        return "$base$path${sep}prompt=$encoded"
    }

    fun isBundledAssetUrl(url: String): Boolean = url.startsWith(ASSET_PREFIX)

    fun isSafeWebNavigation(url: String): Boolean {
        if (isBundledAssetUrl(url)) return true
        val scheme = runCatching { URI(url).scheme?.lowercase() }.getOrNull() ?: return false
        return scheme == "https" || scheme == "http"
    }

    fun isSameOrigin(baseUrl: String, targetUrl: String): Boolean {
        if (isBundledAssetUrl(targetUrl)) return true
        val base = runCatching { URI(baseUrl) }.getOrNull() ?: return false
        val target = runCatching { URI(targetUrl) }.getOrNull() ?: return false
        val baseScheme = base.scheme?.lowercase() ?: return false
        val targetScheme = target.scheme?.lowercase() ?: return false
        val baseHost = base.host?.lowercase() ?: return false
        val targetHost = target.host?.lowercase() ?: return false
        val basePort = effectivePort(baseScheme, base.port)
        val targetPort = effectivePort(targetScheme, target.port)
        return baseScheme == targetScheme && baseHost == targetHost && basePort == targetPort
    }

    fun isInAppAuthHost(url: String): Boolean {
        val uri = runCatching { URI(url) }.getOrNull() ?: return false
        val scheme = uri.scheme?.lowercase() ?: return false
        val host = uri.host?.lowercase() ?: return false
        return scheme == "https" && host in inAppAuthHosts
    }

    fun isGoogleOAuthStart(baseUrl: String, targetUrl: String, method: String?, isForMainFrame: Boolean): Boolean {
        if (!isForMainFrame || !method.equals("GET", ignoreCase = true)) return false
        if (!isSameOrigin(baseUrl, targetUrl)) return false
        val path = runCatching { URI(targetUrl).path }.getOrNull() ?: return false
        return path == "/api/auth/google"
    }

    fun displayHost(url: String): String {
        if (isBundledAssetUrl(url)) return "Offline · Built-in Lab"
        val uri = runCatching { URI(url) }.getOrNull() ?: return url
        val host = uri.host ?: return url
        return if (uri.port != -1) "$host:${uri.port}" else host
    }

    private fun effectivePort(scheme: String, port: Int): Int = when {
        port != -1 -> port
        scheme == "https" -> 443
        scheme == "http" -> 80
        else -> -1
    }
}
