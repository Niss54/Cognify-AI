package com.niss.cognifyai.data

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build

object AppInfo {
    const val FALLBACK_VERSION = "1.4"

    fun versionName(context: Context): String = runCatching {
        val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.packageManager.getPackageInfo(
                context.packageName,
                PackageManager.PackageInfoFlags.of(0),
            )
        } else {
            @Suppress("DEPRECATION")
            context.packageManager.getPackageInfo(context.packageName, 0)
        }
        info.versionName?.takeIf { it.isNotBlank() } ?: FALLBACK_VERSION
    }.getOrDefault(FALLBACK_VERSION)
}
