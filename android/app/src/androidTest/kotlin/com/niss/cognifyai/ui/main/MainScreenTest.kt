package com.niss.cognifyai.ui.main

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextClearance
import androidx.compose.ui.test.performTextInput
import com.niss.cognifyai.StudioWeb
import com.niss.cognifyai.data.CognifyDestinations
import com.niss.cognifyai.data.HealthState
import com.niss.cognifyai.data.UrlPolicy
import com.niss.cognifyai.ui.studio.StudioWebScreen
import com.niss.cognifyai.ui.theme.CognifyAITheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class MainScreenTest {
    @get:Rule
    val composeTestRule = createAndroidComposeRule<ComponentActivity>()

    @Test
    fun homeTab_displaysHeroRoutesAndOfflineLabs() {
        var openedStudioHome = false
        composeTestRule.setContent {
            CognifyAITheme {
                HomeTab(
                    uiState = MainUiState(
                        healthState = HealthState.Online(200, 48L, "Healthy · 48 ms"),
                    ),
                    onOpenDestination = {},
                    onOpenTopic = {},
                    onOpenStudioHome = { openedStudioHome = true },
                    onCheckHealth = {},
                    onOpenSettings = {},
                )
            }
        }
        composeTestRule.onNodeWithText("Cognify AI").assertIsDisplayed()
        composeTestRule.onNodeWithText("Built by NISS").assertIsDisplayed()
        composeTestRule.onNodeWithText("Open Full Studio").performClick()
        assertTrue(openedStudioHome)
        CognifyDestinations.studioRoutes.forEach { route ->
            composeTestRule.onNode(hasScrollAction()).performScrollToNode(hasText(route.title))
            composeTestRule.onNodeWithText(route.title).assertIsDisplayed()
        }
        CognifyDestinations.offlineLabs.forEach { lab ->
            composeTestRule.onNode(hasScrollAction()).performScrollToNode(hasText(lab.title))
            composeTestRule.onNodeWithText(lab.title).assertIsDisplayed()
        }
    }

    @Test
    fun labsTab_completesConceptQuizAndRestarts() {
        composeTestRule.setContent {
            CognifyAITheme {
                LabsTab(onOpenDestination = {})
            }
        }
        composeTestRule.onNodeWithText("Interactive Labs").assertIsDisplayed()
        CognifyDestinations.offlineLabs.forEach { lab ->
            composeTestRule.onNode(hasScrollAction()).performScrollToNode(hasText(lab.title))
            composeTestRule.onNodeWithText(lab.title).assertIsDisplayed()
        }
        composeTestRule.onNode(hasScrollAction()).performScrollToNode(hasText("Quick Concept Check (Native)"))
        composeTestRule.onNodeWithText("Quick Concept Check (Native)").assertIsDisplayed()

        val questions = CognifyDestinations.conceptQuiz
        questions.forEachIndexed { idx, q ->
            composeTestRule.onNode(hasScrollAction()).performScrollToNode(hasText(q.options[q.correctIndex]))
            composeTestRule.onNodeWithText(q.options[q.correctIndex]).performClick()
            composeTestRule.onNode(hasScrollAction()).performScrollToNode(hasText(q.explanation))
            composeTestRule.onNodeWithText(q.explanation).assertIsDisplayed()
            val actionLabel = if (idx < questions.lastIndex) "Next Question" else "See Score"
            composeTestRule.onNode(hasScrollAction()).performScrollToNode(hasText(actionLabel))
            composeTestRule.onNodeWithText(actionLabel).performClick()
        }

        val scoreText = "You scored ${questions.size} out of ${questions.size}!"
        composeTestRule.onNode(hasScrollAction()).performScrollToNode(hasText(scoreText))
        composeTestRule.onNodeWithText(scoreText).assertIsDisplayed()
        composeTestRule.onNode(hasScrollAction()).performScrollToNode(hasText("Restart Quiz"))
        composeTestRule.onNodeWithText("Restart Quiz").performClick()
        composeTestRule.onNode(hasScrollAction()).performScrollToNode(hasText("1/${questions.size}"))
        composeTestRule.onNodeWithText("1/${questions.size}").assertIsDisplayed()
    }

    @Test
    fun settingsTab_validatesRemoteHttpAndAcceptsRailwayPreset() {
        var savedUrl: String? = null
        composeTestRule.setContent {
            CognifyAITheme {
                SettingsTab(
                    uiState = MainUiState(serverUrl = UrlPolicy.DEFAULT_EMULATOR_URL),
                    onSaveServerUrl = { raw ->
                        UrlPolicy.normalizeServerUrl(raw).onSuccess { savedUrl = it }
                    },
                    onCheckHealth = {},
                    onSelectTheme = {},
                    onToggleExternalBrowser = {},
                    onClearCache = {},
                )
            }
        }
        composeTestRule.onNode(hasSetTextAction()).performTextClearance()
        composeTestRule.onNode(hasSetTextAction()).performTextInput("http://example.com")
        composeTestRule.onNodeWithText("Save").performClick()
        composeTestRule.onNodeWithText(
            "Use https:// for remote servers (http:// is allowed only for localhost, 127.0.0.1, or 10.0.2.2)",
        ).assertIsDisplayed()

        composeTestRule.onNodeWithText("Railway Live").performClick()
        composeTestRule.onNodeWithText("Save").performClick()
        assertEquals(UrlPolicy.DEFAULT_PRODUCTION_URL, savedUrl)
    }

    @Test
    fun studioWebScreen_loadsOfflineMotionLabWithoutErrorOverlay() {
        composeTestRule.setContent {
            CognifyAITheme {
                StudioWebScreen(
                    destination = StudioWeb(
                        title = "Motion Lab",
                        url = UrlPolicy.MOTION_LAB_ASSET_URL,
                        baseUrl = UrlPolicy.MOTION_LAB_ASSET_URL,
                        isOfflineAsset = true,
                    ),
                    openExternalInBrowser = true,
                    onBack = {},
                    onOpenOfflineMotionLab = {},
                )
            }
        }
        composeTestRule.onNodeWithText("Motion Lab").assertIsDisplayed()
        composeTestRule.onNodeWithText("Offline · Built-in Lab").assertIsDisplayed()
        composeTestRule.onNodeWithText("Couldn't open Studio").assertDoesNotExist()
    }
}
