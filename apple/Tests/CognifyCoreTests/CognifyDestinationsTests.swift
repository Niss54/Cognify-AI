import XCTest
@testable import CognifyCore

final class CognifyDestinationsTests: XCTestCase {
    func testHasExpectedRoutesAndOfflineLabs() {
        XCTAssertEqual(
            CognifyDestinations.studioRoutes.map(\.routePath),
            ["/workspace", "/workbench/new", "/pbl-v3", "/sandbox-lab"]
        )
        XCTAssertEqual(CognifyDestinations.offlineLabs.count, 2)
        XCTAssertTrue(CognifyDestinations.offlineLabs.allSatisfy(\.isOfflineAsset))
    }

    func testConceptQuizAnswersAreInRange() {
        XCTAssertEqual(CognifyDestinations.conceptQuiz.count, 3)
        for question in CognifyDestinations.conceptQuiz {
            XCTAssertTrue(question.options.indices.contains(question.correctIndex))
            XCTAssertFalse(question.explanation.isEmpty)
        }
    }
}
