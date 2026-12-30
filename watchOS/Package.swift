// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "TempoCore", platforms: [.macOS(.v13), .watchOS(.v10)], targets: [
    .target(name: "TempoCore", path: "Core"),
    .testTarget(name: "TempoCoreTests", dependencies: ["TempoCore"], path: "Tests")
])
