import CognifyCore
import SwiftUI

struct StatusPill: View {
    let state: HealthState
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            HStack(spacing: 6) {
                Circle()
                    .fill(dotColor)
                    .frame(width: 8, height: 8)
                Text(labelText)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.white)
                    .lineLimit(1)
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 5)
            .background(.white.opacity(0.16), in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Server status: \(labelText). Activate to refresh.")
    }

    private var dotColor: Color {
        switch state {
        case .online: return CognifyTheme.statusOnline
        case .offline: return CognifyTheme.statusOffline
        case .checking: return CognifyTheme.statusChecking
        case .idle: return .white.opacity(0.6)
        }
    }

    private var labelText: String {
        switch state {
        case let .online(_, _, summary): return summary
        case .offline: return "Offline · Tap to retry"
        case .checking: return "Checking…"
        case .idle: return "Check server"
        }
    }
}
