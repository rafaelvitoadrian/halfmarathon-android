import Foundation
import WatchConnectivity
import Combine

// Both devices own a durable journal. Background delivery can be replayed in any order.
final class Connection: NSObject, ObservableObject, WCSessionDelegate {
    @Published private(set) var status = "Menunggu perangkat"
    @Published private(set) var lastReceived: Date?
    @Published private(set) var live: LiveSample?
    @Published private(set) var available = false
    var read: (() -> Journal)?
    var receive: ((Journal) -> Void)?
    private var session: WCSession?
    private let key = "tempo.journal.1"
    private var scheduled: DispatchWorkItem?
    private var lastArchive: Data?
    private let io = DispatchQueue(label: "id.tempo.pair", qos: .utility)

    func activate() {
        guard WCSession.isSupported() else { status = "Koneksi jam tidak tersedia"; return }
        let wc = WCSession.default
        session = wc
        wc.delegate = self
        wc.activate()
        #if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.arguments.contains("--pair-qa") {
            for delay in [5, 15, 30, 55, 80] {
                DispatchQueue.main.asyncAfter(deadline: .now() + .seconds(delay)) { [weak self] in
                    self?.sync()
                }
            }
        }
        #endif
    }

    private func ready(_ wc: WCSession) -> Bool {
        guard wc.activationState == .activated else { return false }
        #if os(iOS)
        guard wc.isPaired else { status = "Pasangkan Apple Watch"; return false }
        #endif
        return true
    }

    func changed() {
        scheduled?.cancel()
        let task = DispatchWorkItem { [weak self] in self?.sync() }
        scheduled = task
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4, execute: task)
    }

    func sync() {
        guard let wc = session, ready(wc), let local = read?() else { return }
        available = wc.isReachable
        status = available ? "Terhubung" : "Menunggu koneksi"
        #if os(iOS)
        // The installation flag can lag a fresh pairing. Always publish the durable context.
        if !wc.isWatchAppInstalled && !available { status = "Buka Tempo di jam" }
        #endif
        #if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.arguments.contains("--pair-qa") {
            let file = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("connection.txt")
            var state = "reachable=\(wc.isReachable) received=\(lastReceived != nil)"
            #if os(iOS)
            state += " installed=\(wc.isWatchAppInstalled)"
            #else
            state += " companion=\(wc.isCompanionAppInstalled)"
            #endif
            try? state.write(to: file, atomically: true, encoding: .utf8)
        }
        #endif
        io.async {
            guard let delivery = try? JournalDelivery(local) else { return }
            delivery.publish(reachable: wc.isReachable, direct: { bytes in
                wc.sendMessage([self.key: bytes], replyHandler: { reply in
                    if let incoming = reply[self.key] as? Data { self.accept(incoming) }
                }, errorHandler: { error in self.deliveryError(error, channel: "langsung") })
            }, background: { bytes in
                try wc.updateApplicationContext([self.key: bytes])
            }, history: { archive in
                guard archive != self.lastArchive else { return }
                let file = FileManager.default.temporaryDirectory.appendingPathComponent("tempo-\(UUID().uuidString).json")
                try archive.write(to: file, options: [.atomic,.completeFileProtectionUntilFirstUserAuthentication])
                for old in wc.outstandingFileTransfers where old.file.metadata?[self.key] != nil && !old.isTransferring {
                    old.cancel()
                }
                self.lastArchive = archive
                wc.transferFile(file, metadata: [self.key:true])
            }, failed: { error in self.deliveryError(error, channel: "latar") })
        }
    }

    private func deliveryError(_ error: Error, channel: String) {
        DispatchQueue.main.async {
            #if DEBUG && targetEnvironment(simulator)
            if ProcessInfo.processInfo.arguments.contains("--pair-qa") {
                let file = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                    .appendingPathComponent("error-" + channel + ".txt")
                let problem = error as NSError
                try? "\(problem.domain) \(problem.code)".write(to: file, atomically: true, encoding: .utf8)
            }
            #endif
            if let date = self.lastReceived, Date().timeIntervalSince(date) < 10 { return }
            switch (error as NSError).code {
            case 7006: // WCError.watchAppNotInstalled
                self.status = "Jam belum terdeteksi"
            case 7018: // WCError.companionAppNotInstalled
                self.status = "iPhone belum terdeteksi"
            default:
                self.status = "Belum tersambung. Buka Tempo di kedua perangkat."
            }
        }
    }

    func broadcast(_ sample: LiveSample) {
        guard let wc = session, wc.activationState == .activated, wc.isReachable,
              let data = try? JSONEncoder().encode(sample) else { return }
        wc.sendMessageData(data, replyHandler: nil, errorHandler: nil)
    }

    private func accept(_ bytes: Data) {
        io.async {
            guard let journal = try? Journal.read(bytes) else {
                DispatchQueue.main.async { self.status = "Format jurnal tidak cocok" }
                return
            }
            DispatchQueue.main.async {
                self.receive?(journal)
                self.lastReceived = Date()
                self.status = "Jurnal diterima"
            }
        }
    }

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.async {
            guard activationState == .activated else { self.status = "Koneksi belum aktif"; return }
            if let data = session.receivedApplicationContext[self.key] as? Data { self.accept(data) }
            self.sync()
        }
    }

    func sessionReachabilityDidChange(_ session: WCSession) {
        DispatchQueue.main.async { self.available = session.isReachable; self.sync() }
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String:Any]) {
        if let data = applicationContext[key] as? Data { accept(data) }
    }

    func session(_ session: WCSession, didReceiveMessage message: [String:Any],
                 replyHandler: @escaping ([String:Any]) -> Void) {
        guard let data = message[key] as? Data else { replyHandler([:]); return }
        accept(data)
        DispatchQueue.main.async {
            guard let response = try? self.read?().recent().data() else { replyHandler([:]); return }
            replyHandler([self.key:response])
        }
    }

    func session(_ session: WCSession, didReceiveMessageData messageData: Data) {
        guard let value = try? JSONDecoder().decode(LiveSample.self, from: messageData) else { return }
        DispatchQueue.main.async {
            if value.sent > (self.live?.sent ?? Date.distantPast) { self.live = value }
        }
    }

    func session(_ session: WCSession, didReceive file: WCSessionFile) {
        guard file.metadata?[key] != nil, let data = try? Data(contentsOf: file.fileURL) else { return }
        accept(data)
    }

    func session(_ session: WCSession, didFinish fileTransfer: WCSessionFileTransfer, error: Error?) {
        if fileTransfer.file.metadata?[key] != nil { try? FileManager.default.removeItem(at: fileTransfer.file.fileURL) }
        if error != nil || fileTransfer.file.metadata?[key] != nil {
            io.async { self.lastArchive = nil }
        }
        if error != nil { DispatchQueue.main.async { self.status = "Ulangi sinkronisasi riwayat" } }
    }

    #if os(iOS)
    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) {
        DispatchQueue.main.async { self.live = nil; self.lastReceived = nil; self.available = false; session.activate() }
    }
    func sessionWatchStateDidChange(_ session: WCSession) { DispatchQueue.main.async { self.sync() } }
    #endif
}
