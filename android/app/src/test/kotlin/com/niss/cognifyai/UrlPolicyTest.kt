package com.niss.cognifyai

import com.niss.cognifyai.data.UrlPolicy
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class UrlPolicyTest {
    @Test
    fun normalizeServerUrl_acceptsHttpsAndTrimsTrailingSlash() {
        val result = UrlPolicy.normalizeServerUrl("  https://Cognify-AI.vercel.app///  ")
        assertTrue(result.isSuccess)
        assertEquals("https://cognify-ai.vercel.app", result.getOrNull())
    }

    @Test
    fun normalizeServerUrl_prependsHttpsForRemoteBareHost() {
        val result = UrlPolicy.normalizeServerUrl("cognify-ai.up.railway.app")
        assertTrue(result.isSuccess)
        assertEquals("https://cognify-ai.up.railway.app", result.getOrNull())
    }

    @Test
    fun normalizeServerUrl_prependsHttpForLocalDevHosts() {
        assertEquals("http://10.0.2.2:3000", UrlPolicy.normalizeServerUrl("10.0.2.2:3000").getOrNull())
        assertEquals("http://localhost:3000", UrlPolicy.normalizeServerUrl("localhost:3000").getOrNull())
        assertEquals("http://127.0.0.1:8080", UrlPolicy.normalizeServerUrl("127.0.0.1:8080").getOrNull())
    }

    @Test
    fun normalizeServerUrl_rejectsRemoteCleartextHttp() {
        assertTrue(UrlPolicy.normalizeServerUrl("http://example.com").isFailure)
    }

    @Test
    fun normalizeServerUrl_rejectsEmptyCredentialsQueryFragmentAndInvalidSchemes() {
        assertTrue(UrlPolicy.normalizeServerUrl("   ").isFailure)
        assertTrue(UrlPolicy.normalizeServerUrl("https://user:pass@example.com").isFailure)
        assertTrue(UrlPolicy.normalizeServerUrl("https://example.com?foo=bar").isFailure)
        assertTrue(UrlPolicy.normalizeServerUrl("https://example.com#section").isFailure)
        assertTrue(UrlPolicy.normalizeServerUrl("javascript:alert(1)").isFailure)
        assertTrue(UrlPolicy.normalizeServerUrl("file:///etc/passwd").isFailure)
    }

    @Test
    fun buildStudioUrl_appendsEncodedPromptWhenPresent() {
        assertEquals(
            "https://app.example.com/workspace",
            UrlPolicy.buildStudioUrl("https://app.example.com/", "workspace"),
        )
        assertEquals(
            "https://app.example.com/launch/new?prompt=Newton%27s+laws",
            UrlPolicy.buildStudioUrl("https://app.example.com", "/workbench/new", "Newton's laws"),
        )
    }

    @Test
    fun isSameOrigin_checksSchemeHostAndEffectivePort() {
        assertTrue(UrlPolicy.isSameOrigin("https://example.com", "https://example.com:443/workspace"))
        assertTrue(UrlPolicy.isSameOrigin("http://10.0.2.2:3000", "http://10.0.2.2:3000/pbl-v3"))
        assertTrue(UrlPolicy.isSameOrigin("https://example.com", UrlPolicy.MOTION_LAB_ASSET_URL))
        assertFalse(UrlPolicy.isSameOrigin("https://example.com", "https://other.example.com/page"))
        assertFalse(UrlPolicy.isSameOrigin("http://10.0.2.2:3000", "http://10.0.2.2:8080/api"))
    }

    @Test
    fun isSafeWebNavigation_allowsOnlyHttpHttpsAndBundledAssets() {
        assertTrue(UrlPolicy.isSafeWebNavigation("https://example.com"))
        assertTrue(UrlPolicy.isSafeWebNavigation("http://10.0.2.2:3000"))
        assertTrue(UrlPolicy.isSafeWebNavigation(UrlPolicy.ROVER_RACE_ASSET_URL))
        assertFalse(UrlPolicy.isSafeWebNavigation("javascript:alert(1)"))
        assertFalse(UrlPolicy.isSafeWebNavigation("intent://scan/#Intent;end"))
        assertFalse(UrlPolicy.isSafeWebNavigation("file:///data/data/com.niss.cognifyai/shared_prefs"))
    }

    @Test
    fun displayHost_formatsAssetsAndPorts() {
        assertEquals("Offline · Built-in Lab", UrlPolicy.displayHost(UrlPolicy.MOTION_LAB_ASSET_URL))
        assertEquals("10.0.2.2:3000", UrlPolicy.displayHost("http://10.0.2.2:3000/workspace"))
        assertEquals("cognify.example.com", UrlPolicy.displayHost("https://cognify.example.com/pbl-v3"))
    }

    @Test
    fun defaultProductionUrl_isValidHttpsRailwayOrigin() {
        val normalized = UrlPolicy.normalizeServerUrl(UrlPolicy.DEFAULT_PRODUCTION_URL)
        assertTrue(normalized.isSuccess)
        assertEquals("https://cognify-ai-production.up.railway.app", normalized.getOrNull())
        assertTrue(UrlPolicy.isSameOrigin(UrlPolicy.DEFAULT_PRODUCTION_URL, "${UrlPolicy.DEFAULT_PRODUCTION_URL}/api/health"))
        assertEquals("cognify-ai-production.up.railway.app", UrlPolicy.displayHost(UrlPolicy.DEFAULT_PRODUCTION_URL))
    }

    @Test
    fun isInAppAuthHost_allowsHttpsGithubOnly() {
        assertTrue(UrlPolicy.isInAppAuthHost("https://github.com/login/oauth/authorize?client_id=abc"))
        assertTrue(UrlPolicy.isInAppAuthHost("https://www.github.com/login"))
        assertFalse(UrlPolicy.isInAppAuthHost("http://github.com/login"))
        assertFalse(UrlPolicy.isInAppAuthHost("https://accounts.google.com/o/oauth2/v2/auth"))
        assertFalse(UrlPolicy.isInAppAuthHost("https://evilgithub.com/login"))
    }

    @Test
    fun isGoogleOAuthStart_matchesSameOriginGetOnly() {
        val base = UrlPolicy.DEFAULT_PRODUCTION_URL
        assertTrue(UrlPolicy.isGoogleOAuthStart(base, "$base/api/auth/google", "GET", true))
        assertFalse(UrlPolicy.isGoogleOAuthStart(base, "$base/api/auth/google?session=1", "POST", true))
        assertFalse(UrlPolicy.isGoogleOAuthStart(base, "$base/api/auth/google", "GET", false))
        assertFalse(UrlPolicy.isGoogleOAuthStart(base, "https://other.example.com/api/auth/google", "GET", true))
        assertFalse(UrlPolicy.isGoogleOAuthStart(base, "$base/api/auth/github", "GET", true))
    }
}
