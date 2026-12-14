import CognifyCore
import SwiftUI
import WebKit
#if os(macOS)
import AppKit
#endif

@MainActor
final class StudioWebController: ObservableObject {
    @Published var progress: Double = 0
    @Published var isLoading: Bool = false
    @Published var canGoBack: Bool = false
    @Published var currentURL: URL?
    @Published var loadError: String?

    weak var webView: WKWebView?

    func goBack() {
        webView?.goBack()
    }

    func reload() {
        loadError = nil
        webView?.reload()
    }
}

struct StudioWebScreen: View {
    let session: StudioSession
    let baseURL: String
    let openExternalLinksInBrowser: Bool
    let onClose: () -> Void
    let onOpenOfflineMotionLab: () -> Void

    @StateObject private var controller = StudioWebController()
    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(spacing: 0) {
            toolbar

            if controller.isLoading {
                ProgressView(value: max(0.05, controller.progress))
                    .progressViewStyle(.linear)
                    .tint(CognifyTheme.accent)
            }

            ZStack {
                if let url = URL(string: session.urlString) {
                    HardenedWKWebView(
                        initialURL: url,
                        baseURL: baseURL,
                        isOfflineAsset: session.isOfflineAsset,
                        openExternalLinksInBrowser: openExternalLinksInBrowser,
                        controller: controller,
                        openExternal: { openURL($0) }
                    )
                }

                if let error = controller.loadError {
                    offlineFallback(error)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .background(CognifyTheme.background)
    }

    private var toolbar: some View {
        HStack(spacing: 10) {
            Button {
                if controller.canGoBack {
                    controller.goBack()
                } else {
                    onClose()
                }
            } label: {
                Image(systemName: "chevron.left")
                    .font(.body.weight(.semibold))
            }
            .buttonStyle(.borderless)
            .accessibilityLabel("Back")

            Button(action: onClose) {
                Image(systemName: "house")
                    .font(.body)
            }
            .buttonStyle(.borderless)
            .accessibilityLabel("Home")

            VStack(alignment: .leading, spacing: 1) {
                Text(session.title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(CognifyTheme.textPrimary)
                    .lineLimit(1)
                Text(UrlPolicy.displayHost(for: controller.currentURL?.absoluteString ?? session.urlString, isOfflineAsset: session.isOfflineAsset))
                    .font(.caption2)
                    .foregroundStyle(CognifyTheme.textSecondary)
                    .lineLimit(1)
            }

            Spacer()

            Button(action: controller.reload) {
                Image(systemName: "arrow.clockwise")
            }
            .buttonStyle(.borderless)
            .keyboardShortcut("r", modifiers: .command)
            .accessibilityLabel("Reload")

            if !session.isOfflineAsset, let activeURL = controller.currentURL ?? URL(string: session.urlString) {
                ShareLink(item: activeURL) {
                    Image(systemName: "square.and.arrow.up")
                }
                .buttonStyle(.borderless)
                .accessibilityLabel("Share link")

                Button {
                    openURL(activeURL)
                } label: {
                    Image(systemName: "safari")
                }
                .buttonStyle(.borderless)
                .accessibilityLabel("Open in browser")
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(CognifyTheme.surface)
        .overlay(alignment: .bottom) {
            Divider()
        }
    }

    private func offlineFallback(_ message: String) -> some View {
        VStack(spacing: 14) {
            Image(systemName: "wifi.slash")
                .font(.largeTitle)
                .foregroundStyle(CognifyTheme.textSecondary)
            Text("Unable to load page")
                .font(.headline)
                .foregroundStyle(CognifyTheme.textPrimary)
            Text(message)
                .font(.caption)
                .foregroundStyle(CognifyTheme.textSecondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, 24)
            HStack(spacing: 10) {
                Button("Retry", action: controller.reload)
                    .buttonStyle(.borderedProminent)
                Button("Open Motion Lab", action: onOpenOfflineMotionLab)
                    .buttonStyle(.bordered)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(CognifyTheme.background)
    }
}

#if os(iOS)
private struct HardenedWKWebView: UIViewRepresentable {
    let initialURL: URL
    let baseURL: String
    let isOfflineAsset: Bool
    let openExternalLinksInBrowser: Bool
    let controller: StudioWebController
    let openExternal: (URL) -> Void

    func makeCoordinator() -> WebViewCoordinator {
        WebViewCoordinator(
            baseURL: baseURL,
            openExternalLinksInBrowser: openExternalLinksInBrowser,
            controller: controller,
            openExternal: openExternal
        )
    }

    func makeUIView(context: Context) -> WKWebView {
        let webView = context.coordinator.makeWebView()
        context.coordinator.load(initialURL: initialURL, isOfflineAsset: isOfflineAsset, in: webView)
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        if context.coordinator.lastInitialURL != initialURL {
            context.coordinator.load(initialURL: initialURL, isOfflineAsset: isOfflineAsset, in: uiView)
        }
    }
}
#elseif os(macOS)
private struct HardenedWKWebView: NSViewRepresentable {
    let initialURL: URL
    let baseURL: String
    let isOfflineAsset: Bool
    let openExternalLinksInBrowser: Bool
    let controller: StudioWebController
    let openExternal: (URL) -> Void

    func makeCoordinator() -> WebViewCoordinator {
        WebViewCoordinator(
            baseURL: baseURL,
            openExternalLinksInBrowser: openExternalLinksInBrowser,
            controller: controller,
            openExternal: openExternal
        )
    }

    func makeNSView(context: Context) -> WKWebView {
        let webView = context.coordinator.makeWebView()
        context.coordinator.load(initialURL: initialURL, isOfflineAsset: isOfflineAsset, in: webView)
        return webView
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {
        if context.coordinator.lastInitialURL != initialURL {
            context.coordinator.load(initialURL: initialURL, isOfflineAsset: isOfflineAsset, in: nsView)
        }
    }
}
#endif

@MainActor
private final class WebViewCoordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
    private let baseURL: String
    private let openExternalLinksInBrowser: Bool
    private let controller: StudioWebController
    private let openExternal: (URL) -> Void
    private var progressObservation: NSKeyValueObservation?
    private var backObservation: NSKeyValueObservation?
    private var loadingObservation: NSKeyValueObservation?
    private var urlObservation: NSKeyValueObservation?
    var lastInitialURL: URL?

    private var offlineLabsRoot: URL? {
        Bundle.main.resourceURL?.appendingPathComponent("OfflineLabs", isDirectory: true)
    }

    init(
        baseURL: String,
        openExternalLinksInBrowser: Bool,
        controller: StudioWebController,
        openExternal: @escaping (URL) -> Void
    ) {
        self.baseURL = baseURL
        self.openExternalLinksInBrowser = openExternalLinksInBrowser
        self.controller = controller
        self.openExternal = openExternal
    }

    func makeWebView() -> WKWebView {
        let config = WKWebViewConfiguration()
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        controller.webView = webView

        progressObservation = webView.observe(\.estimatedProgress, options: [.new]) { [weak self] view, _ in
            Task { @MainActor in self?.controller.progress = view.estimatedProgress }
        }
        backObservation = webView.observe(\.canGoBack, options: [.new]) { [weak self] view, _ in
            Task { @MainActor in self?.controller.canGoBack = view.canGoBack }
        }
        loadingObservation = webView.observe(\.isLoading, options: [.new]) { [weak self] view, _ in
            Task { @MainActor in self?.controller.isLoading = view.isLoading }
        }
        urlObservation = webView.observe(\.url, options: [.new]) { [weak self] view, _ in
            Task { @MainActor in self?.controller.currentURL = view.url }
        }
        return webView
    }

    func load(initialURL: URL, isOfflineAsset: Bool, in webView: WKWebView) {
        lastInitialURL = initialURL
        controller.loadError = nil
        if isOfflineAsset, let root = offlineLabsRoot {
            webView.loadFileURL(initialURL, allowingReadAccessTo: root)
        } else if UrlPolicy.isSafeWebNavigation(initialURL, allowedBundleRoot: offlineLabsRoot) {
            webView.load(URLRequest(url: initialURL))
        }
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        if !UrlPolicy.isSafeWebNavigation(url, allowedBundleRoot: offlineLabsRoot) {
            decisionHandler(.cancel)
            return
        }
        if url.path == "/api/auth/google", navigationAction.request.httpMethod == "GET",
           navigationAction.navigationType == .linkActivated,
           UrlPolicy.isSameOrigin(baseURL: baseURL, targetURL: url) {
            openExternal(url)
            decisionHandler(.cancel)
            return
        }
        if url.scheme != "file",
           navigationAction.navigationType == .linkActivated,
           openExternalLinksInBrowser,
           !UrlPolicy.isSameOrigin(baseURL: baseURL, targetURL: url) {
            openExternal(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let nsError = error as NSError
        if nsError.code == NSURLErrorCancelled { return }
        controller.loadError = error.localizedDescription
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        let nsError = error as NSError
        if nsError.code == NSURLErrorCancelled { return }
        controller.loadError = error.localizedDescription
    }

    #if os(macOS)
    func webView(
        _ webView: WKWebView,
        runOpenPanelWith parameters: WKOpenPanelParameters,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping ([URL]?) -> Void
    ) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        panel.canChooseFiles = true
        panel.begin { response in
            completionHandler(response == .OK ? panel.urls : nil)
        }
    }
    #endif
}
