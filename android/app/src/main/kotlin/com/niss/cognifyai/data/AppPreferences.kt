package com.niss.cognifyai.data

import android.content.Context
import android.content.SharedPreferences

enum class ThemeMode(val label: String) {
    SYSTEM("System"),
    LIGHT("Light"),
    DARK("Dark"),
}

class AppPreferences(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun getServerUrl(): String =
        prefs.getString(KEY_SERVER_URL, UrlPolicy.DEFAULT_PRODUCTION_URL)
            ?.takeIf { it.isNotBlank() }
            ?: UrlPolicy.DEFAULT_PRODUCTION_URL

    fun setServerUrl(url: String) {
        prefs.edit().putString(KEY_SERVER_URL, url).apply()
    }

    fun getThemeMode(): ThemeMode {
        val stored = prefs.getString(KEY_THEME_MODE, ThemeMode.SYSTEM.name)
        return ThemeMode.entries.firstOrNull { it.name == stored } ?: ThemeMode.SYSTEM
    }

    fun setThemeMode(mode: ThemeMode) {
        prefs.edit().putString(KEY_THEME_MODE, mode.name).apply()
    }

    fun getOpenExternalInBrowser(): Boolean =
        prefs.getBoolean(KEY_OPEN_EXTERNAL, true)

    fun setOpenExternalInBrowser(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_OPEN_EXTERNAL, enabled).apply()
    }

    companion object {
        private const val PREFS_NAME = "cognify_ai_prefs"
        private const val KEY_SERVER_URL = "server_url"
        private const val KEY_THEME_MODE = "theme_mode"
        private const val KEY_OPEN_EXTERNAL = "open_external_browser"
    }
}
