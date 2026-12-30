import Foundation
import CoreLocation
import SwiftUI

final class PhoneStore: NSObject, ObservableObject, CLLocationManagerDelegate {
    @Published private(set) var journal = Journal()
    @Published private(set) var recording = false
    @Published private(set) var waiting = false
    @Published private(set) var clock = RunClock()
    @Published private(set) var metres = 0.0
    @Published private(set) var gps = ""
    @Published private(set) var sessionPlan = TrainingPlan()
    @Published var message: String?
    let link = Connection()
    private var url: URL
    private var writable = true
    private let manager = CLLocationManager()
    private var last: CLLocation?
    private var since = Date()
    private let writer = DispatchQueue(label: "id.tempo.phone.storage", qos: .utility)

    override init() {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        url = folder.appendingPathComponent("tempo.json")
        super.init()
        manager.delegate = self
        manager.activityType = .fitness
        manager.desiredAccuracy = kCLLocationAccuracyBest
        manager.distanceFilter = 4
        manager.pausesLocationUpdatesAutomatically = false
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            #if DEBUG && targetEnvironment(simulator)
            if ProcessInfo.processInfo.arguments.contains("--preview-phone") {
                url = folder.appendingPathComponent("preview.json")
                for day in [10,7,5,3,1] {
                    let date = Calendar.current.date(byAdding: .day,value: -day,to: Date())!
                    let km = day == 1 ? 5.12 : Double(day % 6 + 3)
                    let seconds = Int(km * 543)
                    journal.record(Run(started: date, metres: km*1000, seconds: seconds,
                                       totalSeconds: seconds+35, bpm: 142, indoor: false, inHealth: true))
                }
                save()
                return
            }
            #endif
            if FileManager.default.fileExists(atPath: url.path) { journal = try Journal.read(Data(contentsOf: url)) }
        } catch {
            writable = false
            message = "Jurnal tidak bisa dibaca. Berkas lama tetap utuh. Buka kembali setelah iPhone dibuka kuncinya."
            return
        }
        link.read = { [weak self] in self?.journal ?? Journal() }
        link.receive = { [weak self] other in self?.merge(other, send: false) }
        #if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.arguments.contains("--pair-qa") {
            configure(TrainingPlan(goal:.half, targetPace:575))
        }
        #endif
        link.activate()
    }

    private func save(send: Bool = false) {
        guard writable else { message = "Jurnal terkunci. Ekspor salinan sebelum menutup aplikasi."; return }
        let snapshot = journal, target = url
        writer.async {
            do {
                try snapshot.data().write(to: target, options: [.atomic,.completeFileProtectionUntilFirstUserAuthentication])
            } catch {
                DispatchQueue.main.async { self.message = "Gagal menyimpan jurnal. Ekspor salinan dan periksa ruang kosong." }
            }
        }
        if send { link.changed() }
    }

    func record(_ run: Run) {
        var other = Journal()
        other.record(run)
        merge(other, send: true)
    }

    func configure(_ plan: TrainingPlan) {
        journal.configure(plan, from: "phone")
        save(send: true)
    }

    func merge(_ other: Journal, send: Bool) {
        var next = journal
        next.merge(other)
        if next != journal {
            journal = next
            save(send: send)
        }
    }

    func restore(from url: URL) {
        writer.async {
            let access = url.startAccessingSecurityScopedResource()
            defer { if access { url.stopAccessingSecurityScopedResource() } }
            do {
                let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? Int.max
                guard size <= 16_000_000 else { throw CocoaError(.fileReadTooLarge) }
                let other = try Journal.read(Data(contentsOf: url))
                DispatchQueue.main.async {
                    let before = self.journal.runs.count
                    self.merge(other, send: true)
                    self.message = "Impor selesai. \(self.journal.runs.count - before) lari ditambahkan."
                }
            } catch { DispatchQueue.main.async { self.message = "Pilih cadangan JSON Tempo untuk iPhone atau Apple Watch yang valid." } }
        }
    }

    func begin() {
        guard !recording, !waiting, writable else { return }
        guard link.live?.visible(at: Date()) != true else {
            message = "Jam sedang merekam. Akhiri lari di jam terlebih dahulu."
            return
        }
        waiting = true
        if manager.authorizationStatus == .notDetermined { manager.requestWhenInUseAuthorization() }
        else { authorize() }
    }

    private func authorize() {
        guard waiting, manager.authorizationStatus != .notDetermined else { return }
        waiting = false
        guard manager.authorizationStatus == .authorizedAlways || manager.authorizationStatus == .authorizedWhenInUse else {
            message = "Izinkan lokasi saat digunakan untuk merekam jarak di iPhone. Kamu juga bisa mencatat lari manual."
            return
        }
        sessionPlan = journal.plan
        metres = 0
        recording = true
        clock = RunClock()
        manager.allowsBackgroundLocationUpdates = true
        manager.showsBackgroundLocationIndicator = true
        resume()
    }

    func resume() {
        guard recording, !clock.running else { return }
        since = Date()
        last = nil
        clock.resume(at: since)
        gps = "Mencari GPS"
        manager.startUpdatingLocation()
    }

    func pause() {
        manager.stopUpdatingLocation()
        last = nil
        clock.pause(at: Date())
        gps = "Dijeda"
    }

    func finish(keep: Bool) {
        guard recording, let started = clock.start else { return }
        pause()
        let now = Date()
        let active = Int(clock.elapsed(at: now))
        if keep {
            guard metres >= 10, active > 0 else { message = "Jarak minimal untuk disimpan adalah 10 meter."; return }
            record(Run(started: started, metres: metres, seconds: active,
                       totalSeconds: Int(now.timeIntervalSince(started)), bpm: nil, indoor: false))
        }
        recording = false
        manager.allowsBackgroundLocationUpdates = false
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        authorize()
        if recording && (manager.authorizationStatus == .denied || manager.authorizationStatus == .restricted) {
            pause()
            message = "Izin lokasi dicabut. Rekaman dijeda."
        }
    }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) { gps = "Sinyal GPS lemah" }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard recording, clock.running else { return }
        for fix in locations where fix.timestamp >= since && (0...25).contains(fix.horizontalAccuracy) {
            gps = "GPS aktif"
            guard let previous = last else { last = fix; continue }
            let dt = fix.timestamp.timeIntervalSince(previous.timestamp)
            let step = fix.distance(from: previous)
            if dt >= 90 { last = fix; continue }
            if RunClock.validStep(metres: step, seconds: dt, accuracy: fix.horizontalAccuracy) {
                metres += step
                last = fix
            }
        }
    }
}
