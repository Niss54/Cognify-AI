package com.niss.cognifyai

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.niss.cognifyai.data.UrlPolicy
import com.niss.cognifyai.ui.main.MainScreenViewModel
import com.niss.cognifyai.ui.theme.CognifyAITheme

class MainActivity : ComponentActivity() {
    private val mainViewModel: MainScreenViewModel by viewModels()
    private val pendingDeepLink = mutableStateOf<StudioWeb?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        pendingDeepLink.value = resolveDeepLink(intent, mainViewModel.uiState.value.serverUrl)

        setContent {
            val uiState by mainViewModel.uiState.collectAsStateWithLifecycle()
            CognifyAITheme(themeMode = uiState.themeMode) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background,
                ) {
                    MainNavigation(
                        viewModel = mainViewModel,
                        pendingDeepLink = pendingDeepLink.value,
                        onDeepLinkConsumed = { pendingDeepLink.value = null },
                    )
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val target = resolveDeepLink(intent, mainViewModel.uiState.value.serverUrl)
        if (target != null) {
            pendingDeepLink.value = target
        }
    }

    private fun resolveDeepLink(intent: Intent?, serverUrl: String): StudioWeb? {
        val data = intent?.data ?: return null
        if (!data.scheme.equals("cognify-ai", ignoreCase = true)) return null

        val key = listOfNotNull(data.host?.lowercase(), data.path?.trim('/')?.lowercase())
            .filter { it.isNotBlank() }
            .joinToString("/")
        val prompt = data.getQueryParameter("prompt")

        return when (key) {
            "motion-lab" -> StudioWeb(
                title = "Motion Lab",
                url = UrlPolicy.MOTION_LAB_ASSET_URL,
                baseUrl = UrlPolicy.MOTION_LAB_ASSET_URL,
                isOfflineAsset = true,
            )
            "rover-race" -> StudioWeb(
                title = "Rover Race",
                url = UrlPolicy.ROVER_RACE_ASSET_URL,
                baseUrl = UrlPolicy.ROVER_RACE_ASSET_URL,
                isOfflineAsset = true,
            )
            "workspace" -> StudioWeb(
                title = "Workspace",
                url = UrlPolicy.buildStudioUrl(serverUrl, "/workspace"),
                baseUrl = serverUrl,
            )
            "workbench/new", "new" -> StudioWeb(
                title = prompt?.takeIf { it.isNotBlank() } ?: "New Course",
                url = UrlPolicy.buildStudioUrl(serverUrl, "/workbench/new", prompt),
                baseUrl = serverUrl,
            )
            "pbl-v3", "pbl" -> StudioWeb(
                title = "PBL v3 Lab",
                url = UrlPolicy.buildStudioUrl(serverUrl, "/pbl-v3"),
                baseUrl = serverUrl,
            )
            "sandbox-lab", "sandbox" -> StudioWeb(
                title = "Sandbox Lab",
                url = UrlPolicy.buildStudioUrl(serverUrl, "/sandbox-lab"),
                baseUrl = serverUrl,
            )
            "", "home" -> StudioWeb(
                title = "Cognify AI Studio",
                url = serverUrl,
                baseUrl = serverUrl,
            )
            else -> null
        }
    }
}
