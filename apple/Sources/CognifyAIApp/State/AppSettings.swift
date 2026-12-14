import CognifyCore
import Combine
import Foundation
import SwiftUI

@MainActor
final class AppSettings: ObservableObject {
    private enum Keys {
        static let serverURL = "cognify.serverURL"
        static let themeMode = "cognify.themeMode"
        static let openExternalLinksInBrowser = "cognify.openExternalLinksInBrowser"
    }

    private let defaults: UserDefaults

    @Published var serverURL: String {
        didSet { defaults.set(serverURL, forKey: Keys.serverURL) }
    }

    @Published var themeMode: ThemeMode {
        didSet { defaults.set(themeMode.rawValue, forKey: Keys.themeMode) }
    }

    @Published var openExternalLinksInBrowser: Bool {
        didSet { defaults.set(openExternalLinksInBrowser, forKey: Keys.openExternalLinksInBrowser) }
    }

    @Published var healthState: HealthState = .idle

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        let storedURL = defaults.string(forKey: Keys.serverURL) ?? UrlPolicy.defaultProductionURL
        if case let .success(normalized) = UrlPolicy.normalizeServerURL(storedURL) {
            self.serverURL = normalized
        } else {
            self.serverURL = UrlPolicy.defaultProductionURL
        }
        let storedTheme = defaults.string(forKey: Keys.themeMode) ?? ThemeMode.system.rawValue
        self.themeMode = ThemeMode(rawValue: storedTheme) ?? .system
        if defaults.object(forKey: Keys.openExternalLinksInBrowser) == nil {
            self.openExternalLinksInBrowser = true
        } else {
            self.openExternalLinksInBrowser = defaults.bool(forKey: Keys.openExternalLinksInBrowser)
        }
    }

    var preferredColorScheme: ColorScheme? {
        switch themeMode {
        case .system: return nil
        case .light: return .light
        case .dark: return .dark
        }
    }

    func updateServerURL(_ raw: String) -> Result<String, UrlPolicyError> {
        let result = UrlPolicy.normalizeServerURL(raw)
        if case let .success(normalized) = result {
            serverURL = normalized
        }
        return result
    }

    func refreshHealth() async {
        healthState = .checking
        healthState = await HealthClient.check(baseURL: serverURL)
    }
}
