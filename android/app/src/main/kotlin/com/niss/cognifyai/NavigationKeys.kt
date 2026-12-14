package com.niss.cognifyai

import androidx.navigation3.runtime.NavKey
import kotlinx.serialization.Serializable

@Serializable
data object Main : NavKey

@Serializable
data class StudioWeb(
    val title: String,
    val url: String,
    val baseUrl: String,
    val isOfflineAsset: Boolean = false,
) : NavKey
