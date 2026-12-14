import CognifyCore
import SwiftUI

struct StudioSession: Identifiable, Hashable {
    let id = UUID()
    let title: String
    let urlString: String
    let isOfflineAsset: Bool
}

@main
struct CognifyAIApp: App {
    @StateObject private var settings = AppSettings()
    @State private var activeSession: StudioSession?
    @State private var selectedSection: AppSection = .home

    var body: some Scene {
        WindowGroup {
            MainView(
                settings: settings,
                selectedSection: $selectedSection,
                activeSession: $activeSession,
                openStudio: openStudio(destination:topicPrompt:)
            )
            .preferredColorScheme(settings.preferredColorScheme)
            .tint(CognifyTheme.accent)
            .task {
                await settings.refreshHealth()
            }
            .onOpenURL { url in
                handleDeepLink(url)
            }
        }
        #if os(macOS)
        .defaultSize(width: 1200, height: 800)
        .commands {
            CommandGroup(after: .newItem) {
                Button("New Course") {
                    if let destination = CognifyDestinations.studioRoutes.first(where: { $0.id == "new_course" }) {
                        openStudio(destination: destination, topicPrompt: nil)
                    }
                }
                .keyboardShortcut("n", modifiers: [.command, .shift])
            }
        }
        #endif
    }

    private func openStudio(destination: StudioDestination, topicPrompt: String?) {
        if destination.isOfflineAsset {
            guard let url = Bundle.main.url(
                forResource: "index",
                withExtension: "html",
                subdirectory: destination.routePath.replacingOccurrences(of: "/index.html", with: "")
            ) else {
                return
            }
            activeSession = StudioSession(
                title: destination.title,
                urlString: url.absoluteString,
                isOfflineAsset: true
            )
            return
        }

        let launchRoutes = ["/workbench/new": "/launch/new", "/pbl-v3": "/launch/pbl", "/sandbox-lab": "/launch/sandbox"]
        let target = UrlPolicy.buildStudioURL(
            baseURL: settings.serverURL,
            routePath: launchRoutes[destination.routePath] ?? destination.routePath,
            topicPrompt: topicPrompt
        )
        activeSession = StudioSession(
            title: destination.title,
            urlString: target,
            isOfflineAsset: false
        )
    }

    private func handleDeepLink(_ url: URL) {
        guard let route = UrlPolicy.parseDeepLink(url) else { return }
        switch route {
        case .home:
            activeSession = nil
            selectedSection = .home
        case let .studio(routePath, topicPrompt):
            let matched = CognifyDestinations.studioRoutes.first(where: { $0.routePath == routePath })
            let dest = matched ?? StudioDestination(
                id: "deep_link",
                title: "Cognify AI",
                subtitle: routePath,
                routePath: routePath,
                symbolName: "sparkles"
            )
            openStudio(destination: dest, topicPrompt: topicPrompt)
        case let .offlineLab(id):
            if let lab = CognifyDestinations.offlineLabs.first(where: { $0.id == id }) {
                openStudio(destination: lab, topicPrompt: nil)
            }
        }
    }
}
