import XCTest
@testable import TempoCore

final class TrainingTests: XCTestCase {
    func testInitialPace() {
        XCTAssertEqual(Display.pace(2700,5000), "9:00")
        XCTAssertEqual(Display.pace(60,0), "–:––")
        XCTAssertEqual(Display.time(12600), "3:30:00")
        XCTAssertEqual(Display.km(21097.5), "21,10")
    }

    func testRaceClock() throws {
        let plan = TrainingPlan(goal: .half, targetPace: 600)
        let stats = try XCTUnwrap(plan.comparison(distance: 5000, active: 3000, wall: 3060))
        XCTAssertEqual(stats.gap, 60)
        XCTAssertEqual(try XCTUnwrap(stats.prediction), 12718.5)
        XCTAssertEqual(try XCTUnwrap(stats.margin), -118.5)
    }

    func testTrainingIgnoresPause() {
        let plan = TrainingPlan(goal: .free, targetPace: 600)
        XCTAssertNil(plan.comparison(distance: 10, active: 3, wall: 4))
        let stats = plan.comparison(distance: 1000, active: 540, wall: 630)
        XCTAssertEqual(stats?.gap, -60)
        XCTAssertNil(stats?.prediction)
        XCTAssertNil(stats?.margin)
    }

    func testIntervals() {
        var tracker = CueTracker()
        let plan = TrainingPlan(runMinutes: 3, walkMinutes: 1)
        XCTAssertNil(TrainingPlan().phase(0))
        XCTAssertEqual(plan.phase(179)?.left, 1)
        XCTAssertEqual(tracker.update(plan,distance: 350,active: 180,wall: 180),.walk)
        XCTAssertNil(tracker.update(plan,distance: 355,active: 181,wall: 181))
        XCTAssertEqual(tracker.update(plan,distance: 400,active: 240,wall: 300),.run)
    }

    func testSignalsAreNotRepeated() {
        var tracker = CueTracker()
        let plan = TrainingPlan(goal: .half)
        XCTAssertEqual(tracker.update(plan,distance: 1000,active: 680,wall: 680),.cutOff)
        XCTAssertNil(tracker.update(plan,distance: 1050,active: 710,wall: 710))
        XCTAssertEqual(tracker.update(plan,distance: 2000,active: 1300,wall: 1300),.kilometre)
        XCTAssertEqual(tracker.update(plan,distance: 21098,active: 14000,wall: 14000),.target)
        XCTAssertNil(tracker.update(plan,distance: 21100,active: 14001,wall: 14001))
    }

    func testJournalAndCode() throws {
        var journal = Journal()
        var run = Run(started: Date(timeIntervalSince1970: 1767225600), metres: 5000, seconds: 2700,
                      totalSeconds: 2800, bpm: 145, indoor: false)
        journal.record(run)
        let code = try XCTUnwrap(run.code)
        XCTAssertTrue(code.hasSuffix("-5000-2700-0"))
        run.withRoute = true
        run.inHealth = true
        journal.record(run)
        XCTAssertEqual(journal.runs.count,1)
        XCTAssertEqual(journal.runs.first?.code, code)
        XCTAssertEqual(try Journal.read(journal.data()),journal)
        XCTAssertEqual(Display.date(run.started, format: "yyyyMMdd-HHmm", zone: TimeZone(secondsFromGMT: 25200)!), "20260101-0700")
    }

    func testInvalidBackup() throws {
        XCTAssertThrowsError(try Journal.read(Data()))
        var journal = Journal()
        journal.version = 2
        XCTAssertThrowsError(try Journal.read(journal.data()))
        journal.version = 1
        journal.plan.targetPace = 0
        XCTAssertThrowsError(try Journal.read(journal.data()))
    }
}
