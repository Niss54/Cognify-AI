import CognifyCore
import SwiftUI
import WebKit

struct SettingsView: View {
    @ObservedObject var settings: AppSettings
    @State private var urlInput: String = ""
    @State private var feedbackMessage: String?
    @State private var feedbackIsError: Bool = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                cardSection("Server Connection") {
                    TextField("https://cognify-ai-production.up.railway.app", text: $urlInput)
                        .textFieldStyle(.roundedBorder)
                        #if os(iOS)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        #endif

                    HStack(spacing: 8) {
                        presetButton("Railway Live", url: UrlPolicy.defaultProductionURL)
                        presetButton("Localhost", url: UrlPolicy.defaultLocalhostURL)
                    }

                    HStack(spacing: 10) {
                        Button("Save") {
                            saveURL()
                        }
                        .buttonStyle(.borderedProminent)

                        Button("Test Health") {
                            Task {
                                if saveURL() {
                                    await settings.refreshHealth()
                                }
                            }
                        }
                        .buttonStyle(.bordered)
                    }

                    if let message = feedbackMessage {
                        Text(message)
                            .font(.caption)
                            .foregroundStyle(feedbackIsError ? CognifyTheme.statusOffline : CognifyTheme.statusOnline)
                    }

                    healthSummaryRow
                }

                cardSection("Appearance") {
                    Picker("Theme", selection: $settings.themeMode) {
                        ForEach(ThemeMode.allCases) { mode in
                            Text(mode.label).tag(mode)
                        }
                    }
                    .pickerStyle(.segmented)
                }

                cardSection("Browser & Storage") {
                    Toggle("Open external links in default browser", isOn: $settings.openExternalLinksInBrowser)
                        .font(.subheadline)

                    Button("Clear WebView Cache & Cookies", role: .destructive) {
                        clearWebViewData()
                    }
                    .buttonStyle(.bordered)
                }

                cardSection("About Cognify AI") {
                    Text("Native SwiftUI companion app for iPhone, iPad, and MacBook — built by NISS.")
                        .font(.subheadline)
                        .foregroundStyle(CognifyTheme.textSecondary)
                    Text("Version 1.6.1 · Supports cognify-ai:// deep links")
                        .font(.caption)
                        .foregroundStyle(CognifyTheme.textSecondary)
                }
            }
            .padding(16)
            .frame(maxWidth: 720, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .background(CognifyTheme.background)
        .onAppear {
            urlInput = settings.serverURL
        }
    }

    @ViewBuilder
    private var healthSummaryRow: some View {
        switch settings.healthState {
        case .idle:
            EmptyView()
        case .checking:
            HStack(spacing: 8) {
                ProgressView().controlSize(.small)
                Text("Checking /api/health…")
                    .font(.caption)
                    .foregroundStyle(CognifyTheme.textSecondary)
            }
        case let .online(_, _, summary):
            Label(summary, systemImage: "checkmark.circle.fill")
                .font(.caption.weight(.semibold))
                .foregroundStyle(CognifyTheme.statusOnline)
        case let .offline(reason):
            Label("Offline: \(reason)", systemImage: "wifi.slash")
                .font(.caption.weight(.semibold))
                .foregroundStyle(CognifyTheme.statusOffline)
        }
    }

    private func presetButton(_ title: String, url: String) -> some View {
        Button(title) {
            urlInput = url
            _ = saveURL()
        }
        .buttonStyle(.bordered)
        .controlSize(.small)
    }

    @discardableResult
    private func saveURL() -> Bool {
        switch settings.updateServerURL(urlInput) {
        case let .success(normalized):
            urlInput = normalized
            feedbackIsError = false
            feedbackMessage = "Saved \(normalized)"
            return true
        case let .failure(error):
            feedbackIsError = true
            feedbackMessage = error.localizedDescription
            return false
        }
    }

    private func clearWebViewData() {
        let store = WKWebsiteDataStore.default()
        store.removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) {
            Task { @MainActor in
                feedbackIsError = false
                feedbackMessage = "Cleared WebView cache and cookies."
            }
        }
    }

    private func cardSection<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .font(.headline)
                .foregroundStyle(CognifyTheme.textPrimary)
            content()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(CognifyTheme.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .stroke(CognifyTheme.outlineVariant, lineWidth: 1)
        )
    }
}
