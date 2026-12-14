import SwiftUI
#if os(iOS)
import UIKit
#elseif os(macOS)
import AppKit
#endif

enum CognifyTheme {
    // Brand colors aligned with app/globals.css and android/.../Color.kt
    static let purple = Color(hex: 0x722ED1)
    static let purpleDarkMode = Color(hex: 0x8B47EA)
    static let purpleDeep = Color(hex: 0x4C1D95)
    static let tealAccent = Color(hex: 0x68EACD)

    static let statusOnline = Color(hex: 0x10B981)
    static let statusOffline = Color(hex: 0xEF4444)
    static let statusChecking = Color(hex: 0xF59E0B)

    static let background = adaptiveColor(light: 0xF8F9FC, dark: 0x0B0D14)
    static let surface = adaptiveColor(light: 0xFFFFFF, dark: 0x141724)
    static let surfaceVariant = adaptiveColor(light: 0xEEF0F7, dark: 0x1E2235)
    static let outline = adaptiveColor(light: 0xD6DAE6, dark: 0x2D334C)
    static let outlineVariant = adaptiveColor(light: 0xE7EAF3, dark: 0x22273B)
    static let textPrimary = adaptiveColor(light: 0x141625, dark: 0xF3F4F8)
    static let textSecondary = adaptiveColor(light: 0x525870, dark: 0xA0A7C0)
    static let primaryContainer = adaptiveColor(light: 0xF3E8FF, dark: 0x2E1065)
    static let onPrimaryContainer = adaptiveColor(light: 0x3B0764, dark: 0xE9D5FF)
    static let accent = adaptiveColor(light: 0x722ED1, dark: 0x8B47EA)

    private static func adaptiveColor(light: UInt32, dark: UInt32) -> Color {
        #if os(iOS)
        return Color(UIColor { traits in
            traits.userInterfaceStyle == .dark ? UIColor(hex: dark) : UIColor(hex: light)
        })
        #elseif os(macOS)
        return Color(NSColor(name: nil) { appearance in
            let isDark = appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
            return isDark ? NSColor(hex: dark) : NSColor(hex: light)
        })
        #endif
    }
}

private extension Color {
    init(hex: UInt32, opacity: Double = 1.0) {
        let r = Double((hex >> 16) & 0xFF) / 255.0
        let g = Double((hex >> 8) & 0xFF) / 255.0
        let b = Double(hex & 0xFF) / 255.0
        self.init(.sRGB, red: r, green: g, blue: b, opacity: opacity)
    }
}

#if os(iOS)
private extension UIColor {
    convenience init(hex: UInt32, alpha: CGFloat = 1.0) {
        let r = CGFloat((hex >> 16) & 0xFF) / 255.0
        let g = CGFloat((hex >> 8) & 0xFF) / 255.0
        let b = CGFloat(hex & 0xFF) / 255.0
        self.init(red: r, green: g, blue: b, alpha: alpha)
    }
}
#elseif os(macOS)
private extension NSColor {
    convenience init(hex: UInt32, alpha: CGFloat = 1.0) {
        let r = CGFloat((hex >> 16) & 0xFF) / 255.0
        let g = CGFloat((hex >> 8) & 0xFF) / 255.0
        let b = CGFloat(hex & 0xFF) / 255.0
        self.init(srgbRed: r, green: g, blue: b, alpha: alpha)
    }
}
#endif
