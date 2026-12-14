// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "CognifyAI",
    platforms: [
        .iOS(.v17),
        .macOS(.v14),
    ],
    products: [
        .library(
            name: "CognifyCore",
            targets: ["CognifyCore"]
        ),
    ],
    targets: [
        .target(
            name: "CognifyCore",
            path: "Sources/CognifyCore"
        ),
        .testTarget(
            name: "CognifyCoreTests",
            dependencies: ["CognifyCore"],
            path: "Tests/CognifyCoreTests"
        ),
    ]
)
