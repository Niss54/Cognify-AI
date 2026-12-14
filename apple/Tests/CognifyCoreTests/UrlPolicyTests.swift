import XCTest
@testable import CognifyCore

final class UrlPolicyTests: XCTestCase {
    func testNormalizesHTTPSAndTrimsTrailingSlashes() {
        let result = UrlPolicy.normalizeServerURL("  https://Cognify-AI.up.railway.app///  ")
        XCTAssertEqual(result, .success("https://cognify-ai.up.railway.app"))
    }

    func testAddsHTTPSForRemoteHostWithoutScheme() {
        let result = UrlPolicy.normalizeServerURL("cognify-ai-production.up.railway.app")
        XCTAssertEqual(result, .success("https://cognify-ai-production.up.railway.app"))
    }

    func testAllowsHTTPForLocalhostAndLoopback() {
        XCTAssertEqual(UrlPolicy.normalizeServerURL("localhost:3000"), .success("http://localhost:3000"))
        XCTAssertEqual(UrlPolicy.normalizeServerURL("http://127.0.0.1:3000/"), .success("http://127.0.0.1:3000"))
    }

    func testRejectsRemoteHTTPAndCredentialsAndQueries() {
        XCTAssertEqual(UrlPolicy.normalizeServerURL("http://example.com"), .failure(.insecureRemoteHTTP))
        XCTAssertEqual(UrlPolicy.normalizeServerURL("https://user:pass@example.com"), .failure(.credentialsNotAllowed))
        XCTAssertEqual(UrlPolicy.normalizeServerURL("https://example.com?foo=bar"), .failure(.queryOrFragmentNotAllowed))
        XCTAssertEqual(UrlPolicy.normalizeServerURL("ftp://example.com"), .failure(.unsupportedScheme))
        XCTAssertEqual(UrlPolicy.normalizeServerURL("   "), .failure(.empty))
    }

    func testBuildStudioURLEncodesPrompt() {
        let url = UrlPolicy.buildStudioURL(
            baseURL: "https://cognify-ai-production.up.railway.app/",
            routePath: "/workbench/new",
            topicPrompt: "Newton's laws & forces"
        )
        XCTAssertEqual(
            url,
            "https://cognify-ai-production.up.railway.app/workbench/new?prompt=Newton%27s%20laws%20%26%20forces"
        )
    }

    func testSameOriginComparison() throws {
        let base = "https://cognify-ai-production.up.railway.app"
        let same = try XCTUnwrap(URL(string: "https://cognify-ai-production.up.railway.app/workspace"))
        let explicitPort = try XCTUnwrap(URL(string: "https://cognify-ai-production.up.railway.app:443/pbl-v3"))
        let other = try XCTUnwrap(URL(string: "https://example.com/workspace"))
        XCTAssertTrue(UrlPolicy.isSameOrigin(baseURL: base, targetURL: same))
        XCTAssertTrue(UrlPolicy.isSameOrigin(baseURL: base, targetURL: explicitPort))
        XCTAssertFalse(UrlPolicy.isSameOrigin(baseURL: base, targetURL: other))
    }

    func testSafeWebNavigationRestrictsFileURLsToBundleRoot() throws {
        let root = URL(fileURLWithPath: "/app/OfflineLabs", isDirectory: true)
        let allowed = URL(fileURLWithPath: "/app/OfflineLabs/motion-lab/index.html")
        let escape = URL(fileURLWithPath: "/app/OfflineLabs/../secret.txt")
        let jsScheme = try XCTUnwrap(URL(string: "javascript:alert(1)"))

        XCTAssertTrue(UrlPolicy.isSafeWebNavigation(allowed, allowedBundleRoot: root))
        XCTAssertFalse(UrlPolicy.isSafeWebNavigation(escape, allowedBundleRoot: root))
        XCTAssertFalse(UrlPolicy.isSafeWebNavigation(jsScheme, allowedBundleRoot: root))
    }

    func testDeepLinkParsing() throws {
        XCTAssertEqual(
            UrlPolicy.parseDeepLink(try XCTUnwrap(URL(string: "cognify-ai://workspace"))),
            .studio(routePath: "/workspace", topicPrompt: nil)
        )
        XCTAssertEqual(
            UrlPolicy.parseDeepLink(try XCTUnwrap(URL(string: "cognify-ai://workbench/new?prompt=Fractions"))),
            .studio(routePath: "/workbench/new", topicPrompt: "Fractions")
        )
        XCTAssertEqual(
            UrlPolicy.parseDeepLink(try XCTUnwrap(URL(string: "cognify-ai://motion-lab"))),
            .offlineLab(id: "motion_lab")
        )
        XCTAssertNil(UrlPolicy.parseDeepLink(try XCTUnwrap(URL(string: "cognify-ai://unknown/route"))))
    }
}
