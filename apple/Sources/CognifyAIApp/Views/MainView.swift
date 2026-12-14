import CognifyCore
import SwiftUI

enum AppSection: String, CaseIterable, Identifiable {
    case home
    case labs
    case settings

    var id: String { rawValue }

    var title: String {
        switch self {
        case .home: return "Home"
        case .labs: return "Labs"
        case .settings: return "Settings"
        }
    }

    var symbolName: String {
        switch self {
        case .home: return "house.fill"
        case .labs: return "flask.fill"
        case .settings: return "gearshape.fill"
        }
    }
}

struct MainView: View {
    @ObservedObject var settings: AppSettings
    @Binding var selectedSection: AppSection
    @Binding var activeSession: StudioSession?
    let openStudio: (StudioDestination, String?) -> Void

    var body: some View {
        Group {
            if let session = activeSession {
                StudioWebScreen(
                    session: session,
                    baseURL: settings.serverURL,
                    openExternalLinksInBrowser: settings.openExternalLinksInBrowser,
                    onClose: { activeSession = nil },
                    onOpenOfflineMotionLab: {
                        if let motion = CognifyDestinations.offlineLabs.first(where: { $0.id == "motion_lab" }) {
                            openStudio(motion, nil)
                        }
                    }
                )
            } else {
                #if os(macOS)
                NavigationSplitView {
                    List(AppSection.allCases, selection: $selectedSection) { section in
                        Label(section.title, systemImage: section.symbolName)
                            .tag(section)
                    }
                    .navigationSplitViewColumnWidth(min: 190, ideal: 210, max: 250)
                    .safeAreaInset(edge: .bottom) {
                        VStack(alignment: .leading, spacing: 6) {
                            Divider()
                            Text("Cognify AI")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(CognifyTheme.textPrimary)
                            Text(UrlPolicy.displayHost(for: settings.serverURL))
                                .font(.caption2)
                                .foregroundStyle(CognifyTheme.textSecondary)
                                .lineLimit(1)
                        }
                        .padding(12)
                    }
                } detail: {
                    sectionContent(selectedSection)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(CognifyTheme.background)
                }
                #else
                TabView(selection: $selectedSection) {
                    ForEach(AppSection.allCases) { section in
                        NavigationStack {
                            sectionContent(section)
                                .background(CognifyTheme.background)
                                .navigationTitle(section.title)
                                .navigationBarTitleDisplayMode(.inline)
                        }
                        .tabItem {
                            Label(section.title, systemImage: section.symbolName)
                        }
                        .tag(section)
                    }
                }
                #endif
            }
        }
    }

    @ViewBuilder
    private func sectionContent(_ section: AppSection) -> some View {
        switch section {
        case .home:
            HomeView(settings: settings, openStudio: openStudio)
        case .labs:
            LabsView(openStudio: openStudio)
        case .settings:
            SettingsView(settings: settings)
        }
    }
}
