package com.niss.cognifyai

import com.niss.cognifyai.data.CognifyDestinations
import com.niss.cognifyai.data.UrlPolicy
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CognifyDestinationsTest {
    @Test
    fun offlineLabs_pointToBundledAssets() {
        assertTrue(CognifyDestinations.offlineLabs.isNotEmpty())
        CognifyDestinations.offlineLabs.forEach { lab ->
            assertTrue("${lab.id} should be offline asset", lab.isOfflineAsset)
            assertTrue("${lab.id} should use android_asset URI", UrlPolicy.isBundledAssetUrl(lab.routePath))
        }
    }

    @Test
    fun studioRoutes_areRelativeAndNonAsset() {
        assertTrue(CognifyDestinations.studioRoutes.isNotEmpty())
        CognifyDestinations.studioRoutes.forEach { route ->
            assertFalse("${route.id} should not be offline asset", route.isOfflineAsset)
            assertTrue("${route.id} should start with /", route.routePath.startsWith("/"))
        }
    }

    @Test
    fun conceptQuiz_hasValidAnswerIndicesAndNonEmptyText() {
        assertTrue(CognifyDestinations.conceptQuiz.isNotEmpty())
        CognifyDestinations.conceptQuiz.forEach { q ->
            assertTrue("${q.id} prompt blank", q.prompt.isNotBlank())
            assertTrue("${q.id} options should have >= 2 choices", q.options.size >= 2)
            assertTrue("${q.id} correctIndex out of bounds", q.correctIndex in q.options.indices)
            assertTrue("${q.id} explanation blank", q.explanation.isNotBlank())
        }
    }
}
