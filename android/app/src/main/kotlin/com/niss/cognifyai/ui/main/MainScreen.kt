package com.niss.cognifyai.ui.main

import android.content.Context
import android.webkit.CookieManager
import android.webkit.WebStorage
import android.webkit.WebView
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.niss.cognifyai.R
import com.niss.cognifyai.StudioWeb
import com.niss.cognifyai.data.StudioDestination
import com.niss.cognifyai.data.UrlPolicy
import kotlinx.coroutines.launch

@Composable
fun MainScreen(
    viewModel: MainScreenViewModel,
    onOpenWeb: (StudioWeb) -> Unit,
    modifier: Modifier = Modifier,
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()

    val openDestination: (StudioDestination) -> Unit = { dest ->
        if (dest.isOfflineAsset) {
            onOpenWeb(
                StudioWeb(
                    title = dest.title,
                    url = dest.routePath,
                    baseUrl = dest.routePath,
                    isOfflineAsset = true,
                ),
            )
        } else {
            onOpenWeb(
                StudioWeb(
                    title = dest.title,
                    url = UrlPolicy.buildStudioUrl(uiState.serverUrl, dest.routePath),
                    baseUrl = uiState.serverUrl,
                    isOfflineAsset = false,
                ),
            )
        }
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        snackbarHost = { SnackbarHost(snackbarHostState) },
        bottomBar = {
            NavigationBar {
                MainTab.entries.forEach { tab ->
                    val iconRes = when (tab) {
                        MainTab.HOME -> R.drawable.ic_home
                        MainTab.LABS -> R.drawable.ic_science
                        MainTab.SETTINGS -> R.drawable.ic_settings
                    }
                    NavigationBarItem(
                        selected = uiState.selectedTab == tab,
                        onClick = { viewModel.selectTab(tab) },
                        icon = {
                            Icon(
                                painter = painterResource(id = iconRes),
                                contentDescription = tab.label,
                            )
                        },
                        label = { Text(tab.label) },
                    )
                }
            }
        },
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
        ) {
            when (uiState.selectedTab) {
                MainTab.HOME -> HomeTab(
                    uiState = uiState,
                    onOpenDestination = openDestination,
                    onOpenTopic = { topic ->
                        onOpenWeb(
                            StudioWeb(
                                title = topic,
                                url = UrlPolicy.buildStudioUrl(uiState.serverUrl, "/workbench/new", topic),
                                baseUrl = uiState.serverUrl,
                                isOfflineAsset = false,
                            ),
                        )
                    },
                    onOpenStudioHome = {
                        onOpenWeb(
                            StudioWeb(
                                title = "Cognify AI Studio",
                                url = uiState.serverUrl,
                                baseUrl = uiState.serverUrl,
                                isOfflineAsset = false,
                            ),
                        )
                    },
                    onCheckHealth = { viewModel.checkHealth() },
                    onOpenSettings = { viewModel.selectTab(MainTab.SETTINGS) },
                )

                MainTab.LABS -> LabsTab(
                    onOpenDestination = openDestination,
                )

                MainTab.SETTINGS -> SettingsTab(
                    uiState = uiState,
                    onSaveServerUrl = { raw ->
                        viewModel.updateServerUrl(raw).onSuccess {
                            scope.launch {
                                snackbarHostState.showSnackbar("Server URL saved")
                            }
                        }
                    },
                    onCheckHealth = { viewModel.checkHealth() },
                    onSelectTheme = { mode -> viewModel.setThemeMode(mode) },
                    onToggleExternalBrowser = { enabled -> viewModel.setOpenExternalInBrowser(enabled) },
                    onClearCache = {
                        clearWebViewCache(context)
                        scope.launch {
                            snackbarHostState.showSnackbar("WebView cache and cookies cleared")
                        }
                    },
                )
            }
        }
    }
}

private fun clearWebViewCache(context: Context) {
    runCatching {
        WebView(context).apply {
            clearCache(true)
            clearFormData()
            clearHistory()
            destroy()
        }
    }
    runCatching {
        WebStorage.getInstance().deleteAllData()
    }
    runCatching {
        val cookies = CookieManager.getInstance()
        cookies.removeAllCookies(null)
        cookies.flush()
    }
}
