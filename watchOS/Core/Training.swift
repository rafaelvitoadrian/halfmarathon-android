import Foundation

enum Display {
    static func time(_ seconds: TimeInterval) -> String {
        let s = Int(max(0, seconds).rounded())
        if s >= 3600 { return String(format: "%d:%02d:%02d", s/3600, s/60%60, s%60) }
        return String(format: "%d:%02d", s/60, s%60)
    }

    static func km(_ metres: Double) -> String {
        String(format: "%.2f", metres/1000).replacingOccurrences(of: ".", with: ",")
    }

    static func pace(_ seconds: TimeInterval, _ metres: Double) -> String {
        guard metres >= 10, seconds > 0 else { return "–:––" }
        return time(seconds*1000/metres)
    }

    static func date(_ date: Date, format: String, zone: TimeZone = .current) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "id_ID")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = zone
        formatter.dateFormat = format
        return formatter.string(from: date)
    }
}

enum Goal: Int, CaseIterable, Codable {
    case free = 0, short = 3000, five = 5000, ten = 10000, half = 21098
    var metres: Double { self == .half ? 21097.5 : Double(rawValue) }
    var title: String {
        switch self {
        case .free: return "Tanpa target"
        case .half: return "21,1 km"
        default: return "\(rawValue/1000) km"
        }
    }
}

struct TrainingPlan: Equatable, Codable {
    var goal: Goal = .five
    var targetPace = 580
    var cutOff = 210
    var runMinutes = 0
    var walkMinutes = 1
    var haptics = true
    var indoor = false
    var route = false

    func phase(_ active: Int) -> (run: Bool, left: Int)? {
        guard runMinutes > 0, walkMinutes > 0 else { return nil }
        let cycle = (runMinutes + walkMinutes) * 60
        let position = max(active,0) % cycle
        let run = position < runMinutes*60
        return (run, (run ? runMinutes*60 : cycle)-position)
    }

    func comparison(distance: Double, active: TimeInterval, wall: TimeInterval) -> Comparison? {
        guard distance >= 50, active > 0 else { return nil }
        let elapsed = goal == .half ? max(wall,active) : active
        let gap = elapsed - distance * Double(targetPace) / 1000
        let predicted = goal == .free ? nil : elapsed + max(0, goal.metres-distance) * active/distance
        return Comparison(gap: gap, prediction: predicted,
            margin: goal == .half ? predicted.map { Double(cutOff*60) - $0 } : nil)
    }
}

struct Comparison {
    let gap: Double
    let prediction: Double?
    let margin: Double?
}

enum Cue: Equatable { case kilometre, walk, run, target, cutOff }

struct CueTracker {
    var lastKM = 0
    var wasRunning = true
    var reached = false
    var warned = false

    mutating func update(_ plan: TrainingPlan, distance: Double, active: Int, wall: Double) -> Cue? {
        let running = plan.phase(active)?.run ?? true
        let km = Int(distance / 1000)
        defer { lastKM = max(km,lastKM); wasRunning = running }
        if !reached, plan.goal != .free, distance >= plan.goal.metres {
            reached = true
            return .target
        }
        if running != wasRunning { return running ? .run : .walk }
        if !warned, !reached, distance >= 1000,
           let margin = plan.comparison(distance: distance, active: Double(active), wall: wall)?.margin, margin < 0 {
            warned = true
            return .cutOff
        }
        return km > lastKM ? .kilometre : nil
    }
}

struct Run: Codable, Identifiable, Equatable {
    let id: UUID
    let started: Date
    let date: String
    let time: String
    let metres: Double
    let seconds: Int
    let totalSeconds: Int
    let bpm: Int?
    let indoor: Bool
    var inHealth: Bool
    var withRoute: Bool
    var fromCode: Bool?

    init(id: UUID = UUID(), started: Date, metres: Double, seconds: Int, totalSeconds: Int,
         bpm: Int?, indoor: Bool, inHealth: Bool = false, withRoute: Bool = false) {
        self.id = id
        self.started = started
        self.date = Display.date(started, format: "yyyy-MM-dd")
        self.time = Display.date(started, format: "HH:mm")
        self.metres = metres
        self.seconds = seconds
        self.totalSeconds = max(totalSeconds,seconds)
        self.bpm = bpm
        self.indoor = indoor
        self.inHealth = inHealth
        self.withRoute = withRoute
    }

    var summary: String {
        "Tempo · \(date) \(time)\n\(Display.km(metres)) km · \(Display.time(Double(seconds))) · \(Display.pace(Double(seconds), metres)) menit/km"
    }
    // Fixed-width fields allow manual transfer without a cloud account or revealing a GPS route.
    var code: String? {
        guard (10...150000).contains(metres), (1...86400).contains(seconds) else { return nil }
        return date.replacingOccurrences(of:"-",with:"") + "-" + time.replacingOccurrences(of:":",with:"") +
            "-" + String(Int(metres.rounded())) + "-" + String(seconds) + (indoor ? "-1" : "-0")
    }
}

struct Journal: Codable, Equatable {
    var version = 1
    var plan = TrainingPlan()
    var runs: [Run] = []
    // Optional for compatibility with the first standalone watch release.
    var planRevision: Int64?
    var planOrigin: String?

    mutating func configure(_ next: TrainingPlan, from device: String, now: Date = Date()) {
        guard plan != next else { return }
        plan = next
        planRevision = max((planRevision ?? 0) + 1, Int64(now.timeIntervalSince1970 * 1000))
        planOrigin = device
    }

    mutating func merge(_ incoming: Journal) {
        let ourStamp = (planRevision ?? 0, planOrigin ?? "")
        let theirStamp = (incoming.planRevision ?? 0, incoming.planOrigin ?? "")
        if theirStamp > ourStamp || (ourStamp == (0,"") && plan == TrainingPlan() && incoming.plan != plan) {
            plan = incoming.plan
            planRevision = incoming.planRevision
            planOrigin = incoming.planOrigin
        }
        var index: [UUID:Run] = [:]
        for run in runs + incoming.runs {
            if var previous = index[run.id] {
                previous.inHealth = previous.inHealth || run.inHealth
                previous.withRoute = previous.withRoute || run.withRoute
                index[run.id] = previous
            } else {
                index[run.id] = run
            }
        }
        // A manually transferred summary is superseded by its original workout.
        // Keep distinct sensor UUIDs even if their rounded summaries match.
        var known = Set(index.values.filter { $0.fromCode != true }.compactMap { $0.code })
        let ordered = index.values.sorted {
            if Int($0.started.timeIntervalSince1970) == Int($1.started.timeIntervalSince1970) {
                return $0.id.uuidString > $1.id.uuidString
            }
            return $0.started > $1.started
        }
        runs = ordered.filter { run in
            guard run.fromCode == true, let code = run.code else { return true }
            return known.insert(code).inserted
        }
    }

    func recent() -> Journal {
        var snapshot = self
        snapshot.runs = Array(runs.prefix(80))
        return snapshot
    }

    mutating func record(_ run: Run) {
        runs.removeAll { $0.id == run.id }
        runs.insert(run, at: 0)
    }

    func data() throws -> Data {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        encoder.outputFormatting = .sortedKeys
        return try encoder.encode(self)
    }

    static func read(_ data: Data) throws -> Journal {
        guard data.count <= 16_000_000 else { throw CocoaError(.fileReadTooLarge) }
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        let journal = try decoder.decode(Self.self, from: data)
        guard journal.version == 1,
              (120...1800).contains(journal.plan.targetPace),
              (60...600).contains(journal.plan.cutOff),
              (0...60).contains(journal.plan.runMinutes),
              (1...15).contains(journal.plan.walkMinutes),
              (0...32_503_680_000_000).contains(journal.planRevision ?? 0),
              (journal.planOrigin ?? "").count <= 32,
              journal.runs.allSatisfy({ (0...2_000_000).contains($0.metres) &&
                  (0...31_536_000).contains($0.totalSeconds) && $0.seconds >= 0 &&
                  $0.totalSeconds >= $0.seconds && $0.date.count == 10 && $0.time.count == 5 &&
                  (0...400).contains($0.bpm ?? 0) })
        else { throw CocoaError(.fileReadCorruptFile) }
        return journal
    }
}

struct LiveSample: Codable, Equatable {
    let sent: Date
    let metres: Double
    let seconds: Int
    let bpm: Int?
    let paused: Bool
    let ended: Bool

    func visible(at date: Date) -> Bool {
        !ended && abs(date.timeIntervalSince(sent)) < 12 && (0...2_000_000).contains(metres)
            && (0...31_536_000).contains(seconds)
    }
}

struct RunClock {
    private(set) var start: Date?
    private var resumed: Date?
    private var accumulated: TimeInterval = 0
    var running: Bool { resumed != nil }

    mutating func resume(at date: Date) {
        if start == nil { start = date }
        if !running { resumed = date }
    }
    mutating func pause(at date: Date) {
        accumulated = elapsed(at: date)
        resumed = nil
    }
    func elapsed(at date: Date) -> TimeInterval {
        accumulated + (resumed.map { max(0,date.timeIntervalSince($0)) } ?? 0)
    }
    static func validStep(metres: Double, seconds: Double, accuracy: Double) -> Bool {
        (0...25).contains(accuracy) && seconds > 0 && seconds < 90 &&
            metres >= 3 && metres / seconds < 12
    }
}

// Foreground, durable context and history are separate channels. One failed
// channel must not prevent the others from delivering their own payload.
struct JournalDelivery {
    let current: Data
    let archive: Data?
    init(_ journal: Journal) throws {
        current = try journal.recent().data()
        archive = journal.runs.count > 80 ? try journal.data() : nil
    }

    func publish(reachable: Bool, direct: (Data) -> Void, background: (Data) throws -> Void,
                 history: (Data) throws -> Void, failed: (Error) -> Void) {
        if reachable { direct(current) }
        do { try background(current) } catch { failed(error) }
        if let archive {
            do { try history(archive) } catch { failed(error) }
        }
    }
}

extension Run {
    static func fromWatchCode(_ text: String, now: Date = Date()) -> Run? {
        let fields = text.split(whereSeparator: { $0 == "-" || $0.isWhitespace }).map(String.init)
        guard fields.count == 5, fields[0].count == 8, fields[1].count == 4,
              fields.allSatisfy({ $0.allSatisfy { $0.isASCII && $0.isNumber } }),
              let distance = Int(fields[2]), (10...150000).contains(distance),
              let duration = Int(fields[3]), (1...86400).contains(duration),
              fields[4] == "0" || fields[4] == "1" else { return nil }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = .current
        formatter.dateFormat = "yyyyMMddHHmm"
        let stamp = fields[0] + fields[1]
        guard let started = formatter.date(from: stamp), formatter.string(from: started) == stamp,
              started <= now, started.timeIntervalSince1970 > 0 else { return nil }
        var run = Run(started: started, metres: Double(distance), seconds: duration,
                      totalSeconds: duration, bpm: nil, indoor: fields[4] == "1")
        run.fromCode = true
        return run
    }
}
