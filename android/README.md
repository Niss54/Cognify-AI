# Cognify AI — Android App (Kotlin + Jetpack Compose)

Native **Kotlin + Jetpack Compose + Material 3 + Navigation 3** Android companion app for **Cognify AI (Built by NISS)**, living side by side with the Next.js web platform.

## Features

- **Home (`HomeTab`)**: Branded hero card with live `/api/health` server status pill, quick 2×2 launchers for Workspace (`/workspace`), New Course (`/workbench/new`), PBL v3 Lab (`/pbl-v3`), and Sandbox Lab (`/sandbox-lab`), quick topic chips, and offline lab shortcuts.
- **Interactive Labs (`LabsTab`)**:
  - **Motion Lab** (bundled offline from `devpost/site/index.html` → `assets/motion-lab/index.html`)
  - **Rover Race** (bundled offline from `devpost/studio/Rover-Race.html` → `assets/rover-race/index.html`)
  - **Quick Concept Check** (native Kotlin/Compose 3-question quiz)
  - **ConstructEd 2026 Pillars** overview
- **Full Studio WebView (`StudioWebScreen`)**:
  - Supports the complete Cognify AI web app with progress bar, reload, share, open-in-browser, hardware back history navigation, file upload chooser (`onShowFileChooser`), and runtime-gated microphone access (`RECORD_AUDIO`).
  - Enforces `MIXED_CONTENT_NEVER_ALLOW`, rejects TLS/SSL errors (`handler?.cancel()`), restricts file access strictly to bundled offline assets (`allowFileAccessFromFileURLs = false`, `allowUniversalAccessFromFileURLs = false`), and validates all URLs via `UrlPolicy`.
  - Shows a clean retry/offline fallback overlay with a one-tap shortcut to the offline Motion Lab.
- **Settings (`SettingsTab`)**: Configurable server URL (HTTPS for Vercel/Railway deployments; HTTP allowed only for `10.0.2.2`, `localhost`, `127.0.0.1`), `/api/health` connectivity test, System/Light/Dark theme switcher, external browser link toggle, WebView cache/cookie clearing, and About NISS.
- **Deep Links**: Supports `cognify-ai://` (`home`, `workspace`, `workbench/new?prompt=...`, `pbl-v3`, `sandbox-lab`, `motion-lab`, `rover-race`). Unknown paths are ignored.

## Requirements

- Android Studio (with bundled JDK 21) or JDK 17+
- Android SDK Platform 36 (`compileSdk = 36`, `targetSdk = 36`, `minSdk = 26`)

## Build & Test

From `android/` (Windows PowerShell):

```powershell
$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk"
.\gradlew.bat testDebugUnitTest compileDebugAndroidTestKotlin assembleDebug --no-daemon
```

Output debug APK:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

## Connecting to Your Deployment

The app defaults to the live always-on Railway backend (`https://cognify-ai-production.up.railway.app`).

1. Open the app → **Settings**.
2. Use the **Railway Live** preset chip (or enter your own Vercel/Railway HTTPS URL, or **Emulator 10.0.2.2** / **Localhost** for local testing).
3. Tap **Save** and **Test Health** to verify `/api/health`.

## Project Structure

```
android/app/src/main/
  assets/
    motion-lab/index.html      # Offline Motion Lab
    rover-race/index.html      # Offline Rover Race
  kotlin/com/niss/cognifyai/
    MainActivity.kt            # Entry point, theme binding, cognify-ai:// deep links
    Navigation.kt              # Navigation 3 back stack (Main <-> StudioWeb)
    NavigationKeys.kt          # Serializable NavKey routes
    data/
      AppPreferences.kt        # SharedPreferences (server URL, theme, external links)
      CognifyDestinations.kt   # Studio routes, offline labs, topics, pillars, quiz
      HealthClient.kt          # /api/health checker
      UrlPolicy.kt             # URL normalization, origin checks, safety policy
    ui/
      main/                    # MainScreen, MainScreenViewModel, HomeTab, LabsTab, SettingsTab
      studio/                  # StudioWebScreen (hardened WebView)
      theme/                   # Color, Theme, Typography (Cognify AI palette)
```
