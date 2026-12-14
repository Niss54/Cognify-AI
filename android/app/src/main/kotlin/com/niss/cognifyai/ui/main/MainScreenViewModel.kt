package com.niss.cognifyai.ui.main

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.niss.cognifyai.data.AppPreferences
import com.niss.cognifyai.data.HealthClient
import com.niss.cognifyai.data.HealthState
import com.niss.cognifyai.data.ThemeMode
import com.niss.cognifyai.data.UrlPolicy
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class MainTab(val label: String) {
    HOME("Home"),
    LABS("Labs"),
    SETTINGS("Settings"),
}

data class MainUiState(
    val selectedTab: MainTab = MainTab.HOME,
    val serverUrl: String = UrlPolicy.DEFAULT_PRODUCTION_URL,
    val themeMode: ThemeMode = ThemeMode.SYSTEM,
    val openExternalInBrowser: Boolean = true,
    val healthState: HealthState = HealthState.Idle,
)

class MainScreenViewModel(application: Application) : AndroidViewModel(application) {
    private val prefs = AppPreferences(application)

    private val _uiState = MutableStateFlow(
        MainUiState(
            serverUrl = prefs.getServerUrl(),
            themeMode = prefs.getThemeMode(),
            openExternalInBrowser = prefs.getOpenExternalInBrowser(),
        ),
    )
    val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()

    init {
        checkHealth()
    }

    fun selectTab(tab: MainTab) {
        _uiState.update { it.copy(selectedTab = tab) }
    }

    fun updateServerUrl(raw: String): Result<String> {
        val normalized = UrlPolicy.normalizeServerUrl(raw)
        normalized.onSuccess { url ->
            prefs.setServerUrl(url)
            _uiState.update { it.copy(serverUrl = url, healthState = HealthState.Idle) }
            checkHealth(url)
        }
        return normalized
    }

    fun setThemeMode(mode: ThemeMode) {
        prefs.setThemeMode(mode)
        _uiState.update { it.copy(themeMode = mode) }
    }

    fun setOpenExternalInBrowser(enabled: Boolean) {
        prefs.setOpenExternalInBrowser(enabled)
        _uiState.update { it.copy(openExternalInBrowser = enabled) }
    }

    fun checkHealth(targetUrl: String = _uiState.value.serverUrl) {
        viewModelScope.launch {
            _uiState.update { it.copy(healthState = HealthState.Checking) }
            val result = HealthClient.check(targetUrl)
            _uiState.update { it.copy(healthState = result) }
        }
    }
}
