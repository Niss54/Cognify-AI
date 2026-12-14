package com.niss.cognifyai

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import com.niss.cognifyai.data.UrlPolicy
import com.niss.cognifyai.ui.main.MainScreen
import com.niss.cognifyai.ui.main.MainScreenViewModel
import com.niss.cognifyai.ui.studio.StudioWebScreen

@Composable
fun MainNavigation(
    viewModel: MainScreenViewModel,
    pendingDeepLink: StudioWeb? = null,
    onDeepLinkConsumed: () -> Unit = {},
) {
    val backStack = rememberNavBackStack(Main)
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()

    LaunchedEffect(pendingDeepLink) {
        if (pendingDeepLink != null) {
            if (backStack.lastOrNull() != pendingDeepLink) {
                backStack.add(pendingDeepLink)
            }
            onDeepLinkConsumed()
        }
    }

    NavDisplay(
        backStack = backStack,
        onBack = {
            if (backStack.size > 1) {
                backStack.removeLastOrNull()
            }
        },
        entryProvider = entryProvider {
            entry<Main> {
                MainScreen(
                    viewModel = viewModel,
                    onOpenWeb = { destination -> backStack.add(destination) },
                )
            }
            entry<StudioWeb> { destination ->
                StudioWebScreen(
                    destination = destination,
                    openExternalInBrowser = uiState.openExternalInBrowser,
                    onBack = {
                        if (backStack.size > 1) {
                            backStack.removeLastOrNull()
                        }
                    },
                    onOpenOfflineMotionLab = {
                        val offlineLab = StudioWeb(
                            title = "Motion Lab",
                            url = UrlPolicy.MOTION_LAB_ASSET_URL,
                            baseUrl = UrlPolicy.MOTION_LAB_ASSET_URL,
                            isOfflineAsset = true,
                        )
                        if (backStack.size > 1) {
                            backStack.removeLastOrNull()
                        }
                        backStack.add(offlineLab)
                    },
                )
            }
        },
    )
}
