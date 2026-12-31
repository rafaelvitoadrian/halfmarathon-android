import XCTest
@testable import TempoCore

final class SyncTests: XCTestCase {
    let now = Date(timeIntervalSince1970: 1800000000)
    func sampleRun(_ offset: Double = 0) -> Run {
        Run(started: now.addingTimeInterval(offset), metres: 5100, seconds: 3000, totalSeconds: 3020,
            bpm: 138, indoor: false)
    }

    func testTwoWayOfflineReplay() throws {
        var phone = Journal(), watch = Journal()
        let manual = sampleRun(), measured = sampleRun(100)
        phone.record(manual)
        watch.record(measured)
        phone.configure(TrainingPlan(goal: .half), from: "phone", now: now)
        let old = phone
        watch.configure(TrainingPlan(goal: .ten), from: "watch", now: now.addingTimeInterval(1))
        phone.merge(try Journal.read(watch.data()))
        watch.merge(try Journal.read(phone.data()))
        phone.merge(old)
        watch.merge(old)
        XCTAssertEqual(phone,watch)
        XCTAssertEqual(phone.runs,[measured,manual])
        XCTAssertEqual(phone.plan.goal,.ten)
    }

    func testSettingsTieAndOldContext() {
        var phone = Journal(), watch = Journal()
        phone.configure(TrainingPlan(goal:.short),from:"phone",now:now)
        watch.configure(TrainingPlan(goal:.free),from:"watch",now:now)
        let first = phone
        phone.merge(watch)
        watch.merge(first)
        XCTAssertEqual(phone,watch)
        phone.merge(Journal())
        XCTAssertEqual(phone,watch)
    }

    func testHealthCompletionOutOfOrder() throws {
        var source = Journal(), target = Journal()
        var sample = sampleRun()
        source.record(sample)
        target.merge(source)
        sample.inHealth = true
        sample.withRoute = true
        target.record(sample)
        target.merge(try Journal.read(source.data()))
        XCTAssertEqual(target.runs,[sample])
    }

    func testOldJournalAndWindow() throws {
        var old = Journal(plan: TrainingPlan(goal:.ten))
        for n in 0..<120 { old.record(sampleRun(Double(n))) }
        XCTAssertEqual(try Journal.read(old.data()),old)
        let window = try Journal.read(old.recent().data())
        XCTAssertLessThan(try window.data().count, 60_000)
        XCTAssertEqual(window.runs.count,80)
        var target = Journal()
        target.merge(window)
        target.merge(old)
        XCTAssertEqual(target,old)
    }

    func testMirrorTimeout() {
        let sample = LiveSample(sent: now, metres: 500, seconds: 270, bpm: 120, paused: false, ended: false)
        XCTAssertTrue(sample.visible(at: now))
        XCTAssertFalse(sample.visible(at: now.addingTimeInterval(13)))
        XCTAssertFalse(LiveSample(sent: now, metres: 500, seconds: 270, bpm: nil, paused: false, ended: true).visible(at: now))
    }

    func testPhoneClockAndLocationFilter() {
        var clock = RunClock()
        clock.resume(at: now)
        clock.pause(at: now.addingTimeInterval(30))
        clock.pause(at: now.addingTimeInterval(35))
        clock.resume(at: now.addingTimeInterval(45))
        XCTAssertEqual(clock.elapsed(at:now.addingTimeInterval(70)),55)
        XCTAssertFalse(RunClock.validStep(metres: 300,seconds: 1,accuracy: 6))
        XCTAssertFalse(RunClock.validStep(metres: 5,seconds: 4,accuracy: -1))
        XCTAssertTrue(RunClock.validStep(metres: 8,seconds: 4,accuracy: 5))
    }
}

extension SyncTests {
    func testImmediateExchangeSurvivesFailedBackgroundContext() throws {
        var phone = Journal(), watch = Journal()
        phone.configure(TrainingPlan(goal: .half, targetPace: 575), from: "phone", now: now)
        watch.record(sampleRun())
        let outbound = try JournalDelivery(watch)
        var errors = 0
        outbound.publish(reachable:true, direct: { packet in
            do {
                phone.merge(try Journal.read(packet))
                watch.merge(try Journal.read(phone.recent().data()))
            } catch { XCTFail(error.localizedDescription) }
        }, background: { _ in throw CocoaError(.fileWriteUnknown) },
           history: { _ in XCTFail("Small journal") }, failed: { _ in errors += 1 })
        XCTAssertEqual(errors,1)
        XCTAssertEqual(phone,watch)
        XCTAssertEqual(watch.plan.targetPace,575)
        XCTAssertEqual(phone.runs.count,1)
    }

    func testOfflineHistorySurvivesFailedContext() throws {
        var watch = Journal()
        for n in 0...90 { watch.record(sampleRun(Double(n))) }
        let outbound = try JournalDelivery(watch)
        var phone = Journal()
        outbound.publish(reachable:false, direct:{ _ in XCTFail("Offline") },
                         background:{ _ in throw CocoaError(.fileWriteUnknown) },
                         history:{ phone.merge(try Journal.read($0)) },failed:{ _ in })
        XCTAssertEqual(phone,watch)
    }

    func testCodeMigrationReconcilesWithSensorRecordInBothOrders() throws {
        let run = sampleRun()
        let code = try XCTUnwrap(run.code)
        let imported = try XCTUnwrap(Run.fromWatchCode(code.replacingOccurrences(of:"-",with:" "),now:now))
        var phone = Journal(), watch = Journal()
        phone.record(imported)
        watch.record(run)
        let backup = phone
        phone.merge(watch)
        watch.merge(backup)
        XCTAssertEqual(watch,phone)
        XCTAssertEqual(phone.runs,[run])
        XCTAssertNil(Run.fromWatchCode("20250229-1600-100-60-0"))
        XCTAssertNil(Run.fromWatchCode("20251231-1600-0-60-0"))
        XCTAssertNil(Run.fromWatchCode("20251231-1600-5000-2700-2"))
        XCTAssertNil(Run.fromWatchCode("20991231-1600-5000-2700-0",now:now))
    }
}

extension SyncTests {
    func testWatchPullReturnsUpdatedPhoneTargetWithoutDuplicatingSession() throws {
        var phone = Journal(), watch = Journal()
        let run = sampleRun()
        watch.record(run)
        phone.configure(TrainingPlan(goal: .half, targetPace: 575), from: "phone", now: now)
        for _ in 0..<2 {
            let request = try JournalDelivery(watch).current
            phone.merge(try Journal.read(request))
            watch.merge(try Journal.read(phone.recent().data()))
        }
        XCTAssertEqual(watch.runs, [run])
        XCTAssertEqual(watch.plan.targetPace, 575)
        XCTAssertEqual(watch.plan.goal, .half)
        XCTAssertEqual(phone, watch)
    }
}
