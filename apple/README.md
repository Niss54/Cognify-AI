# Cognify AI — Apple App (Swift + SwiftUI for iOS, iPadOS & macOS)

Native **Swift + SwiftUI** multiplatform companion app for **Cognify AI (Built by NISS)** targeting **iPhone, iPad (iOS 17+)**, and **MacBook (macOS 14+)**, living side-by-side with `android/` and the Next.js web app.

## Features

- **Adaptive Native Shell**: `TabView` on iPhone/iPad and `NavigationSplitView` sidebar on MacBook (`⌘⇧N` New Course, `⌘R` reload in Studio).
- **Home (`HomeView`)**: Branded hero card with live `/api/health` status pill, 2×2 launchers for Workspace (`/workspace`), New Course (`/workbench/new`), PBL v3 Lab (`/pbl-v3`), and Sandbox Lab (`/sandbox-lab`), quick topic chips, and offline lab shortcuts.
- **Interactive Labs (`LabsView`)**:
  - **Motion Lab** (bundled offline at `OfflineLabs/motion-lab/index.html`)
  - **Rover Race** (bundled offline at `OfflineLabs/rover-race/index.html`)
  - **Quick Concept Check** (native SwiftUI 3-question quiz)
  - **ConstructEd 2026 Pillars**
- **Hardened Studio WebView (`StudioWebScreen`)**:
  - `WKWebView` wrapper for iOS and macOS with progress bar, back/forward gestures, reload, `ShareLink`, open-in-browser, macOS file upload panel (`NSOpenPanel`), and offline retry fallback.
  - Strict TLS validation, `NSAllowsLocalNetworking` only (no global arbitrary HTTP), file URLs scoped strictly to bundled `OfflineLabs`, and same-origin external link routing.
- **Settings (`SettingsView`)**: Server URL validation (defaults to `https://cognify-ai-production.up.railway.app`; HTTP allowed only for `localhost`, `127.0.0.1`, `10.0.2.2`), `/api/health` test, System/Light/Dark appearance switcher, external link toggle, and `WKWebsiteDataStore` cache/cookie clearing.
- **Deep Links**: Supports `cognify-ai://` (`home`, `workspace`, `workbench/new?prompt=...`, `pbl-v3`, `sandbox-lab`, `motion-lab`, `rover-race`).

## Requirements

- **macOS 14+** with **Xcode 15.2+** (or Xcode 16+)
- **XcodeGen** (`brew install xcodegen`) to generate `CognifyAI.xcodeproj` from `project.yml`

## Build & Test (on a Mac)

1. Run pure Swift core unit tests (`CognifyCoreTests`):

```bash
cd apple
swift test
```

2. Generate the Xcode project and open it:

```bash
cd apple
xcodegen generate
open CognifyAI.xcodeproj
```

3. Select a target (`CognifyAI-macOS` for MacBook, or `CognifyAI-iOS` for iPhone/iPad Simulator or physical device), configure your Apple Developer Signing Team in **Signing & Capabilities**, and press **Run (`⌘R`)**.

4. Unsigned CLI builds (same as GitHub Actions `.github/workflows/apple.yml`):

```bash
xcodebuild -project CognifyAI.xcodeproj -scheme CognifyAI-macOS -configuration Debug CODE_SIGNING_ALLOWED=NO build
xcodebuild -project CognifyAI.xcodeproj -scheme CognifyAI-iOS -destination 'generic/platform=iOS Simulator' -configuration Debug CODE_SIGNING_ALLOWED=NO build
```

## Note on Windows Development

Xcode and the Apple SDKs only run on macOS, so `.app` / `.ipa` compilation and signing cannot run directly on Windows. Use the included GitHub Actions workflow (`.github/workflows/apple.yml`) on `macos-latest` runners to verify Swift tests and unsigned iOS/macOS builds automatically, or open `apple/` on a MacBook with Xcode.

## Project Structure

```text
apple/
  Package.swift                         # SwiftPM package (CognifyCore + CognifyCoreTests)
  project.yml                           # XcodeGen spec (iOS 17+ & macOS 14+ app targets)
  Sources/
    CognifyCore/                        # Pure Foundation logic (tests run on macOS & Linux)
      UrlPolicy.swift                   # URL normalization, origin checks, deep-link parser
      CognifyDestinations.swift         # Routes, offline labs, topics, quiz, pillars, theme
      HealthClient.swift                # Async /api/health checker
    CognifyAIApp/                       # SwiftUI multiplatform app
      CognifyAIApp.swift                # Entry point, macOS commands, cognify-ai:// deep links
      Info.plist
      CognifyAI.entitlements
      State/AppSettings.swift
      Theme/CognifyTheme.swift
      Views/                            # MainView, HomeView, LabsView, SettingsView, StudioWebView
      Resources/
        Assets.xcassets/                # AppIcon (1024x1024 RGB) & CognifyMark
        OfflineLabs/                    # Bundled Motion Lab & Rover Race HTML
  Tests/CognifyCoreTests/               # XCTest unit test suite
```
