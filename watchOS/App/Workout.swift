import SwiftUI
import HealthKit
import CoreLocation
import WatchKit

final class Workout: NSObject, ObservableObject {
    enum Stage { case ready, starting, running, paused, saving }

    @Published private(set) var stage = Stage.ready
    @Published private(set) var journal = Journal()
    @Published private(set) var distance = 0.0
    @Published private(set) var active = 0
    @Published private(set) var wall = 0.0
    @Published private(set) var pulse: Int?
    @Published private(set) var cue: String?
    @Published private(set) var changing = false
    @Published private(set) var routeStatus = ""
    @Published var livePage = 1
    @Published var result: Run?
    @Published var problem: String?

    let link = Connection()
    private var nextPlan: Journal?
    private let health = HKHealthStore()
    private let location = CLLocationManager()
    private var fixes: [CLLocation] = []
    private var session: HKWorkoutSession?
    private var builder: HKLiveWorkoutBuilder?
    private var start = Date()
    private var tracker = CueTracker()
    private var routeStart = Date()
    private var cueUntil = Date.distantPast
    private var canWrite = true
    private let path: URL
    private let heart = HKQuantityType(.heartRate)
    private let metres = HKQuantityType(.distanceWalkingRunning)
    private let energy = HKQuantityType(.activeEnergyBurned)
    private let bpm = HKUnit.count().unitDivided(by: .minute())
    var plan: TrainingPlan { journal.plan }
    private var wantsRoute: Bool { plan.route && !plan.indoor }

    #if DEBUG && targetEnvironment(simulator)
    private let fixture = ProcessInfo.processInfo.arguments.contains("--tempo-test")

    // The simulator takes a screenshot, then acknowledges each stage in its own sandbox.
    @MainActor func runFixture() async {
        guard fixture else { return }
        let folder = path.deletingLastPathComponent()
        for step in ["home", "live", "pacer", "pause", "controls", "detail"] {
            switch step {
            case "live": begin()
            case "pacer": livePage = 2
            case "pause": livePage = 1; toggle()
            case "controls": livePage = 0
            case "detail": end()
            default: break
            }
            let marker = folder.appendingPathComponent(step)
            try? Data().write(to: marker)
            while FileManager.default.fileExists(atPath: marker.path) {
                do { try await Task.sleep(for: .milliseconds(150)) } catch { return }
            }
        }
    }
    #endif

    override init() {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        var filename = "tempo.json"
        #if DEBUG && targetEnvironment(simulator)
        if fixture { filename = "test.json" }
        #endif
        path = folder.appendingPathComponent(filename)
        super.init()
        location.delegate = self
        location.activityType = .fitness
        location.desiredAccuracy = kCLLocationAccuracyBest
        location.distanceFilter = 5
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            if FileManager.default.fileExists(atPath: path.path) {
                journal = try Journal.read(Data(contentsOf: path))
            }
        } catch {
            canWrite = false
            problem = "Riwayat tidak dapat dibaca. Berkas lama tetap disimpan. Mulai ulang jam sebelum mencoba lagi."
        }
        #if DEBUG && targetEnvironment(simulator)
        if fixture { return }
        #endif
        link.read = { [weak self] in self?.journal ?? Journal() }
        link.receive = { [weak self] incoming in
            guard let self, self.canWrite else { return }
            var merged = self.journal
            merged.merge(incoming)
            // Keep interval, treadmill and location choices fixed throughout an active workout.
            if self.stage != .ready {
                var pending = self.nextPlan ?? self.journal
                pending.merge(incoming)
                pending.runs = []
                self.nextPlan = pending
                merged.plan = self.plan
                merged.planOrigin = self.journal.planOrigin
                merged.planRevision = self.journal.planRevision
            }
            if merged != self.journal { self.journal = merged; self.save() }
        }
        #if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.arguments.contains("--pair-qa"), journal.runs.isEmpty {
            journal.record(Run(started:Date(),metres:4321,seconds:2300,totalSeconds:2345,bpm:135,indoor:false))
            save()
        }
        #endif
        if canWrite { link.activate() }
    }

    private func flush() {
        if let pending = nextPlan {
            journal.merge(pending)
            nextPlan = nil
            save()
        }
        link.broadcast(LiveSample(sent: Date(), metres: distance, seconds: active, bpm: nil, paused: false, ended: true))
        link.sync()
    }

    private func save() {
        guard canWrite else { problem = "Berkas riwayat terkunci. Perubahan hanya ada di memori."; return }
        do {
            try journal.data().write(to: path, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        } catch { problem = "Riwayat belum tersimpan di jam. Periksa ruang kosong dan salin kode hasil." }
    }

    func configure(_ value: TrainingPlan) {
        guard stage == .ready else { return }
        journal.configure(value, from: "watch")
        save()
        link.changed()
    }

    func begin() {
        guard stage == .ready else { return }
        livePage = 1
        result = nil
        distance = 0
        wall = 0
        active = 0
        pulse = nil
        cue = nil
        changing = false
        routeStatus = ""
        tracker = CueTracker()
        stage = .starting
        #if DEBUG && targetEnvironment(simulator)
        if fixture {
            start = Date().addingTimeInterval(-1650)
            distance = 3150
            tracker.lastKM = 3
            pulse = 142
            stage = .running
            tick()
            return
        }
        #endif
        guard HKHealthStore.isHealthDataAvailable() else {
            fail("Apple Health tidak tersedia di jam ini.")
            return
        }
        var write: Set<HKSampleType> = [HKObjectType.workoutType(), metres, energy]
        if wantsRoute { write.insert(HKSeriesType.workoutRoute()) }
        health.requestAuthorization(toShare: write, read: [heart, metres, energy]) { [weak self] ok, _ in
            DispatchQueue.main.async {
                guard let self, self.stage == .starting else { return }
                guard ok, self.health.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized else {
                    self.fail("Izinkan Tempo menyimpan latihan di Pengaturan › Kesehatan pada jam.")
                    return
                }
                self.startSession()
            }
        }
    }

    private func startSession() {
        let config = HKWorkoutConfiguration()
        config.activityType = .running
        config.locationType = plan.indoor ? .indoor : .outdoor
        do {
            let session = try HKWorkoutSession(healthStore: health, configuration: config)
            let live = session.associatedWorkoutBuilder()
            self.session = session
            builder = live
            session.delegate = self
            live.delegate = self
            live.dataSource = HKLiveWorkoutDataSource(healthStore: health, workoutConfiguration: config)
            start = Date()
            session.startActivity(with: start)
            live.beginCollection(withStart: start) { [weak self] ok, _ in
                DispatchQueue.main.async {
                    guard let self, self.session === session, self.stage == .starting else { return }
                    guard ok else { self.fail("Sensor belum siap. Coba mulai lagi."); return }
                    self.stage = .running
                    self.trackRoute()
                }
            }
        } catch { fail("Sesi tidak dapat dimulai. Periksa apakah ada latihan lain yang aktif.") }
    }

    private func fail(_ message: String) {
        problem = message
        let current = session
        session = nil
        current?.end()
        builder?.discardWorkout()
        builder = nil
        location.stopUpdatingLocation()
        fixes.removeAll()
        changing = false
        stage = .ready
        flush()
    }

    private func trackRoute() {
        guard wantsRoute, stage == .running else { return }
        guard health.authorizationStatus(for: HKSeriesType.workoutRoute()) == .sharingAuthorized else {
            routeStatus = "Izin rute nonaktif"
            return
        }
        switch location.authorizationStatus {
        case .notDetermined: location.requestWhenInUseAuthorization()
        case .authorizedAlways, .authorizedWhenInUse:
            routeStart = Date()
            routeStatus = "Mencari GPS"
            location.startUpdatingLocation()
        default: routeStatus = "Izin lokasi nonaktif"
        }
    }

    func tick() {
        guard stage == .running || stage == .paused else { return }
        let now = Date()
        wall = max(0, now.timeIntervalSince(start))
        if now > cueUntil { cue = nil }
        if stage == .paused {
            link.broadcast(LiveSample(sent: now, metres: distance, seconds: active, bpm: pulse, paused: true, ended: false))
            return
        }
        if let builder { active = Int(max(0, builder.elapsedTime(at: now))) }
        #if DEBUG && targetEnvironment(simulator)
        if fixture { active = Int(wall) }
        #endif
        link.broadcast(LiveSample(sent: now, metres: distance, seconds: active, bpm: pulse, paused: false, ended: false))
        guard let signal = tracker.update(plan, distance: distance, active: active, wall: wall) else { return }
        let vibration: WKHapticType
        switch signal {
        case .kilometre: cue = "\(Int(distance/1000)) km"; vibration = .notification
        case .walk: cue = "Saatnya jalan"; vibration = .directionDown
        case .run: cue = "Mulai lari lagi"; vibration = .directionUp
        case .target: cue = "Target tercapai"; vibration = .success
        case .cutOff: cue = "Perkiraan lewat batas"; vibration = .notification
        }
        cueUntil = now.addingTimeInterval(4)
        if plan.haptics { WKInterfaceDevice.current().play(vibration) }
    }

    func toggle() {
        guard !changing, stage == .running || stage == .paused else { return }
        #if DEBUG && targetEnvironment(simulator)
        if fixture { stage = stage == .running ? .paused : .running; return }
        #endif
        changing = true
        if stage == .running { session?.pause() } else { session?.resume() }
    }

    func end() {
        guard !changing, stage == .running || stage == .paused else { return }
        tick()
        stage = .saving
        location.stopUpdatingLocation()
        #if DEBUG && targetEnvironment(simulator)
        if fixture { wall = Date().timeIntervalSince(start); complete(snapshot()); return }
        #endif
        session?.end()
    }

    private func snapshot() -> Run {
        let average = builder?.statistics(for: heart)?.averageQuantity()?.doubleValue(for: bpm)
        return Run(started: start, metres: distance, seconds: active, totalSeconds: Int(wall),
                   bpm: average.map { Int($0.rounded()) }, indoor: plan.indoor)
    }

    private func finish(at date: Date) {
        guard let live = builder else { return }
        session = nil
        location.stopUpdatingLocation()
        stage = .saving
        wall = max(0,date.timeIntervalSince(start))
        active = Int(max(0,live.elapsedTime(at: date)))
        readMetrics()
        let draft = snapshot()
        journal.record(draft)
        save()
        live.endCollection(withEnd: date) { ok, _ in
            guard ok else {
                live.discardWorkout()
                DispatchQueue.main.async { self.complete(draft) }
                return
            }
            live.finishWorkout { workout, _ in
                DispatchQueue.main.async {
                    var record = draft
                    guard let workout else { self.complete(record); return }
                    record.inHealth = true
                    self.journal.record(record)
                    self.save()
                    guard self.fixes.count >= 2 else { self.complete(record); return }
                    self.saveRoute(workout, record: record)
                }
            }
        }
    }

    private func saveRoute(_ workout: HKWorkout, record: Run) {
        let route = HKWorkoutRouteBuilder(healthStore: health, device: nil)
        route.insertRouteData(fixes) { ok, _ in
            guard ok else { DispatchQueue.main.async { self.complete(record) }; return }
            route.finishRoute(with: workout, metadata: nil) { saved, _ in
                DispatchQueue.main.async {
                    var run = record
                    run.withRoute = saved != nil
                    self.complete(run)
                }
            }
        }
    }

    private func complete(_ run: Run) {
        journal.record(run)
        save()
        fixes.removeAll()
        builder = nil
        changing = false
        stage = .ready
        flush()
        result = run
        if plan.haptics { WKInterfaceDevice.current().play(.success) }
    }

    private func readMetrics() {
        if let value = builder?.statistics(for: metres)?.sumQuantity()?.doubleValue(for: .meter()) {
            distance = max(0, value)
        }
        if let value = builder?.statistics(for: heart)?.mostRecentQuantity()?.doubleValue(for: bpm) {
            pulse = Int(value.rounded())
        }
    }
}

extension Workout: HKWorkoutSessionDelegate, HKLiveWorkoutBuilderDelegate {
    func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState,
                        from fromState: HKWorkoutSessionState, date: Date) {
        DispatchQueue.main.async {
            guard self.session === workoutSession else { return }
            self.changing = false
            switch toState {
            case .paused where self.stage == .running:
                self.active = Int(max(0, self.builder?.elapsedTime(at: date) ?? 0))
                self.location.stopUpdatingLocation()
                self.stage = .paused
            case .running where self.stage == .paused:
                self.stage = .running
                self.trackRoute()
            case .ended: self.finish(at: date)
            default: break
            }
        }
    }

    func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        DispatchQueue.main.async {
            guard self.session === workoutSession else { return }
            if self.active > 0 {
                self.journal.record(self.snapshot())
                self.save()
            }
            self.fail("Latihan terputus. Periksa hasil terakhir di Riwayat.")
        }
    }

    func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}
    func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
        DispatchQueue.main.async {
            guard self.builder === workoutBuilder else { return }
            self.readMetrics()
        }
    }
}

extension Workout: CLLocationManagerDelegate {
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) { trackRoute() }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        routeStatus = "GPS belum tersedia"
    }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard wantsRoute, stage == .running else { return }
        for fix in locations where fix.horizontalAccuracy >= 0 && fix.horizontalAccuracy <= 30 &&
            fix.timestamp >= routeStart && abs(fix.timestamp.timeIntervalSinceNow) < 15 {
            if let last = fixes.last, fix.timestamp <= last.timestamp || fix.distance(from: last) < 5 { continue }
            fixes.append(fix)
            routeStatus = "GPS aktif"
        }
    }
}
