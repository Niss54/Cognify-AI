import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

public enum HealthState: Equatable, Sendable {
    case idle
    case checking
    case online(statusCode: Int, latencyMs: Int, summary: String)
    case offline(reason: String)
}

public enum HealthClient {
    public static func check(baseURL: String) async -> HealthState {
        var trimmed = baseURL
        while trimmed.hasSuffix("/") {
            trimmed.removeLast()
        }
        guard let endpoint = URL(string: "\(trimmed)/api/health") else {
            return .offline(reason: "Invalid health endpoint URL")
        }

        var request = URLRequest(url: endpoint)
        request.httpMethod = "GET"
        request.timeoutInterval = 5.0
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.setValue("application/json", forHTTPHeaderField: "Accept")

        let started = Date()
        do {
            let (data, response) = try await URLSession.shared.data(for: request)
            let latencyMs = max(1, Int(Date().timeIntervalSince(started) * 1000))
            guard let http = response as? HTTPURLResponse else {
                return .offline(reason: "Unexpected response type")
            }
            let body = String(data: data, encoding: .utf8) ?? ""
            return parseHealthResponse(statusCode: http.statusCode, latencyMs: latencyMs, body: body)
        } catch {
            return .offline(reason: error.localizedDescription)
        }
    }

    public static func parseHealthResponse(statusCode: Int, latencyMs: Int, body: String) -> HealthState {
        if (200...299).contains(statusCode) {
            let lower = body.lowercased()
            let summary: String
            if lower.contains("\"ok\"") || lower.contains("healthy") {
                summary = "Healthy · \(latencyMs) ms"
            } else {
                summary = "HTTP \(statusCode) · \(latencyMs) ms"
            }
            return .online(statusCode: statusCode, latencyMs: latencyMs, summary: summary)
        }
        return .offline(reason: "Server returned HTTP \(statusCode)")
    }
}
