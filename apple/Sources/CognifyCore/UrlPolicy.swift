import Foundation

public enum UrlPolicyError: Error, LocalizedError, Equatable {
    case empty
    case invalidSyntax
    case unsupportedScheme
    case credentialsNotAllowed
    case missingHost
    case insecureRemoteHTTP
    case queryOrFragmentNotAllowed

    public var errorDescription: String? {
        switch self {
        case .empty:
            return "Server URL cannot be empty"
        case .invalidSyntax:
            return "Invalid URL syntax"
        case .unsupportedScheme:
            return "Only https:// (or local http://) URLs are allowed"
        case .credentialsNotAllowed:
            return "Credentials in server URL are not allowed"
        case .missingHost:
            return "Server URL must include a valid host"
        case .insecureRemoteHTTP:
            return "Use https:// for remote servers (http:// is allowed only for localhost, 127.0.0.1, or 10.0.2.2)"
        case .queryOrFragmentNotAllowed:
            return "Server URL must not contain query parameters or fragments"
        }
    }
}

public enum DeepLinkRoute: Equatable, Sendable {
    case home
    case studio(routePath: String, topicPrompt: String?)
    case offlineLab(id: String)
}

/// Pure URL normalization, navigation safety, and deep-link routing shared across iOS, macOS, and tests.
public enum UrlPolicy {
    public static let defaultProductionURL = "https://cognify-ai-production.up.railway.app"
    public static let defaultLocalhostURL = "http://127.0.0.1:3000"
    public static let deepLinkScheme = "cognify-ai"

    private static let localHTTPHosts: Set<String> = ["localhost", "127.0.0.1", "10.0.2.2"]
    private static let rfc3986Unreserved = CharacterSet(
        charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~"
    )

    /// Validates and normalizes a user-supplied server base URL.
    /// Rejects non-http(s) schemes, embedded credentials, query/fragment, and cleartext HTTP for remote hosts.
    public static func normalizeServerURL(_ raw: String) -> Result<String, UrlPolicyError> {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            return .failure(.empty)
        }

        let withScheme: String
        if trimmed.contains("://") {
            withScheme = trimmed
        } else {
            let lower = trimmed.lowercased()
            let isLocal = localHTTPHosts.contains { host in
                lower == host || lower.hasPrefix("\(host):") || lower.hasPrefix("\(host)/")
            }
            withScheme = (isLocal ? "http://" : "https://") + trimmed
        }

        guard let components = URLComponents(string: withScheme) else {
            return .failure(.invalidSyntax)
        }

        guard let scheme = components.scheme?.lowercased(), scheme == "http" || scheme == "https" else {
            return .failure(.unsupportedScheme)
        }

        if let user = components.user, !user.isEmpty {
            return .failure(.credentialsNotAllowed)
        }
        if let password = components.password, !password.isEmpty {
            return .failure(.credentialsNotAllowed)
        }

        guard let rawHost = components.host?.lowercased(), !rawHost.isEmpty else {
            return .failure(.missingHost)
        }

        if scheme == "http" && !localHTTPHosts.contains(rawHost) {
            return .failure(.insecureRemoteHTTP)
        }

        if components.query != nil || components.fragment != nil {
            return .failure(.queryOrFragmentNotAllowed)
        }

        let portPart = components.port.map { ":\($0)" } ?? ""
        var cleanPath = components.path
        while cleanPath.hasSuffix("/") {
            cleanPath.removeLast()
        }

        return .success("\(scheme)://\(rawHost)\(portPart)\(cleanPath)")
    }

    /// Combines a normalized server base URL with an in-app route path and optional query prompt.
    public static func buildStudioURL(baseURL: String, routePath: String, topicPrompt: String? = nil) -> String {
        var base = baseURL
        while base.hasSuffix("/") {
            base.removeLast()
        }
        let path = routePath.hasPrefix("/") ? routePath : "/\(routePath)"
        guard let prompt = topicPrompt?.trimmingCharacters(in: .whitespacesAndNewlines), !prompt.isEmpty else {
            return "\(base)\(path)"
        }
        let encoded = prompt.addingPercentEncoding(withAllowedCharacters: rfc3986Unreserved) ?? prompt
        let separator = path.contains("?") ? "&" : "?"
        return "\(base)\(path)\(separator)prompt=\(encoded)"
    }

    /// Allows only http(s) navigation, or file:// navigation strictly within the bundled OfflineLabs root.
    public static func isSafeWebNavigation(_ url: URL, allowedBundleRoot: URL? = nil) -> Bool {
        guard let scheme = url.scheme?.lowercased() else { return false }
        if scheme == "https" || scheme == "http" {
            return true
        }
        if scheme == "file", let root = allowedBundleRoot {
            let rootPath = root.standardizedFileURL.path
            let prefix = rootPath.hasSuffix("/") ? rootPath : rootPath + "/"
            return url.standardizedFileURL.path.hasPrefix(prefix)
        }
        return false
    }

    public static func isSameOrigin(baseURL: String, targetURL: URL) -> Bool {
        guard
            let base = URLComponents(string: baseURL),
            let baseScheme = base.scheme?.lowercased(),
            let targetScheme = targetURL.scheme?.lowercased(),
            let baseHost = base.host?.lowercased(),
            let targetHost = targetURL.host?.lowercased()
        else {
            return false
        }
        let basePort = effectivePort(scheme: baseScheme, port: base.port)
        let targetPort = effectivePort(scheme: targetScheme, port: targetURL.port)
        return baseScheme == targetScheme && baseHost == targetHost && basePort == targetPort
    }

    public static func displayHost(for urlString: String, isOfflineAsset: Bool = false) -> String {
        if isOfflineAsset {
            return "Offline · Built-in Lab"
        }
        guard let components = URLComponents(string: urlString), let host = components.host else {
            return urlString
        }
        if let port = components.port {
            return "\(host):\(port)"
        }
        return host
    }

    /// Parses supported `cognify-ai://` deep links. Returns nil for unknown routes.
    public static func parseDeepLink(_ url: URL) -> DeepLinkRoute? {
        guard let components = URLComponents(url: url, resolvingAgainstBaseURL: false),
              components.scheme?.lowercased() == deepLinkScheme
        else {
            return nil
        }

        let host = (components.host ?? "").lowercased()
        let pathParts = components.path
            .split(separator: "/")
            .map { String($0).lowercased() }
        let combined = ([host] + pathParts).filter { !$0.isEmpty }.joined(separator: "/")
        let prompt = components.queryItems?.first(where: { $0.name == "prompt" })?.value

        switch combined {
        case "", "home":
            return .home
        case "workspace":
            return .studio(routePath: "/workspace", topicPrompt: nil)
        case "workbench/new":
            return .studio(routePath: "/workbench/new", topicPrompt: prompt)
        case "pbl-v3":
            return .studio(routePath: "/pbl-v3", topicPrompt: nil)
        case "sandbox-lab":
            return .studio(routePath: "/sandbox-lab", topicPrompt: nil)
        case "motion-lab":
            return .offlineLab(id: "motion_lab")
        case "rover-race":
            return .offlineLab(id: "rover_race")
        default:
            return nil
        }
    }

    private static func effectivePort(scheme: String, port: Int?) -> Int? {
        if let port { return port }
        switch scheme {
        case "https": return 443
        case "http": return 80
        default: return nil
        }
    }
}
