import CognifyCore
import SwiftUI

struct HomeView: View {
    @ObservedObject var settings: AppSettings
    let openStudio: (StudioDestination, String?) -> Void

    private let gridColumns = [
        GridItem(.adaptive(minimum: 155), spacing: 12),
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                heroCard

                sectionHeader("Studio")
                LazyVGrid(columns: gridColumns, spacing: 12) {
                    ForEach(CognifyDestinations.studioRoutes) { destination in
                        launcherCard(destination)
                    }
                }

                sectionHeader("Try a Topic")
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(CognifyDestinations.quickTopics, id: \.self) { topic in
                            Button {
                                if let newCourse = CognifyDestinations.studioRoutes.first(where: { $0.id == "new_course" }) {
                                    openStudio(newCourse, topic)
                                }
                            } label: {
                                Text(topic)
                                    .font(.subheadline.weight(.medium))
                                    .foregroundStyle(CognifyTheme.onPrimaryContainer)
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 8)
                                    .background(CognifyTheme.primaryContainer, in: Capsule())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }

                sectionHeader("Offline Labs")
                VStack(spacing: 10) {
                    ForEach(CognifyDestinations.offlineLabs) { lab in
                        offlineLabRow(lab)
                    }
                }
            }
            .padding(16)
            .frame(maxWidth: 960, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .background(CognifyTheme.background)
    }

    private var heroCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .top) {
                HStack(spacing: 10) {
                    Image("CognifyMark")
                        .resizable()
                        .scaledToFit()
                        .frame(width: 40, height: 40)
                        .padding(5)
                        .background(Color(red: 0x17/255.0, green: 0x17/255.0, blue: 0x17/255.0), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Cognify AI")
                            .font(.title2.bold())
                            .foregroundStyle(CognifyTheme.textPrimary)
                        Text("Built by NISS · Live Classroom Studio")
                            .font(.caption)
                            .foregroundStyle(CognifyTheme.textSecondary)
                    }
                }
                Spacer()
                StatusPill(state: settings.healthState) {
                    Task { await settings.refreshHealth() }
                }
            }

            Text("Turn any topic, question, or PDF handout into a live, multi-agent interactive classroom.")
                .font(.subheadline)
                .foregroundStyle(CognifyTheme.textSecondary)
                .fixedSize(horizontal: false, vertical: true)

            HStack(spacing: 10) {
                Button {
                    if let newCourse = CognifyDestinations.studioRoutes.first(where: { $0.id == "new_course" }) {
                        openStudio(newCourse, nil)
                    }
                } label: {
                    Label("Start a Classroom", systemImage: "sparkles")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(CognifyTheme.surface)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 9)
                        .background(CognifyTheme.textPrimary, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                }
                .buttonStyle(.plain)

                Text(UrlPolicy.displayHost(for: settings.serverURL))
                    .font(.caption)
                    .foregroundStyle(CognifyTheme.textSecondary)
                    .lineLimit(1)
            }
        }
        .padding(20)
        .background(CognifyTheme.surface, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .stroke(CognifyTheme.outlineVariant, lineWidth: 1)
        )
    }

    private func launcherCard(_ destination: StudioDestination) -> some View {
        Button {
            openStudio(destination, nil)
        } label: {
            VStack(alignment: .leading, spacing: 10) {
                Image(systemName: destination.symbolName)
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(CognifyTheme.accent)
                    .frame(width: 38, height: 38)
                    .background(CognifyTheme.primaryContainer, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                VStack(alignment: .leading, spacing: 3) {
                    Text(destination.title)
                        .font(.headline)
                        .foregroundStyle(CognifyTheme.textPrimary)
                    Text(destination.subtitle)
                        .font(.caption)
                        .foregroundStyle(CognifyTheme.textSecondary)
                        .lineLimit(2)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .background(CognifyTheme.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(CognifyTheme.outlineVariant, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }

    private func offlineLabRow(_ lab: StudioDestination) -> some View {
        Button {
            openStudio(lab, nil)
        } label: {
            HStack(spacing: 14) {
                Image(systemName: lab.symbolName)
                    .font(.title3)
                    .foregroundStyle(CognifyTheme.accent)
                    .frame(width: 42, height: 42)
                    .background(CognifyTheme.surfaceVariant, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                VStack(alignment: .leading, spacing: 2) {
                    Text(lab.title)
                        .font(.headline)
                        .foregroundStyle(CognifyTheme.textPrimary)
                    Text(lab.subtitle)
                        .font(.caption)
                        .foregroundStyle(CognifyTheme.textSecondary)
                }
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(CognifyTheme.textSecondary)
            }
            .padding(14)
            .background(CognifyTheme.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(CognifyTheme.outlineVariant, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }

    private func sectionHeader(_ title: String) -> some View {
        Text(title)
            .font(.headline)
            .foregroundStyle(CognifyTheme.textPrimary)
    }
}
