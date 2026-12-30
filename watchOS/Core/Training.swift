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
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        let journal = try decoder.decode(Self.self, from: data)
        guard journal.version == 1,
              (120...1800).contains(journal.plan.targetPace),
              (60...600).contains(journal.plan.cutOff),
              (0...60).contains(journal.plan.runMinutes),
              (1...15).contains(journal.plan.walkMinutes),
              journal.runs.allSatisfy({ $0.metres >= 0 && $0.seconds >= 0 && $0.totalSeconds >= $0.seconds })
        else { throw CocoaError(.fileReadCorruptFile) }
        return journal
    }
}
