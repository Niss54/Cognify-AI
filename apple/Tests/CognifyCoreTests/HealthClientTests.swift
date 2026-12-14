import XCTest
@testable import CognifyCore

final class HealthClientTests: XCTestCase {
    func testParsesHealthyResponse() {
        let state = HealthClient.parseHealthResponse(
            statusCode: 200,
            latencyMs: 42,
            body: #"{"success":true,"status":"ok"}"#
        )
        XCTAssertEqual(state, .online(statusCode: 200, latencyMs: 42, summary: "Healthy · 42 ms"))
    }

    func testParsesNonOkJSONResponse() {
        let state = HealthClient.parseHealthResponse(
            statusCode: 204,
            latencyMs: 18,
            body: ""
        )
        XCTAssertEqual(state, .online(statusCode: 204, latencyMs: 18, summary: "HTTP 204 · 18 ms"))
    }

    func testParsesFailureStatusCode() {
        let state = HealthClient.parseHealthResponse(
            statusCode: 503,
            latencyMs: 100,
            body: "unavailable"
        )
        XCTAssertEqual(state, .offline(reason: "Server returned HTTP 503"))
    }
}
