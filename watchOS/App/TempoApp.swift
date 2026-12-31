import SwiftUI

private let accent = Color(red: 1, green: 0.39, blue: 0.16)

@main
struct TempoWatchApp: App {
    @StateObject private var workout = Workout()
    @Environment(\.scenePhase) private var scene
    var body: some Scene {
        WindowGroup {
            ZStack {
                switch workout.stage {
                case .ready: Home(workout: workout)
                case .starting: ProgressView("Menyiapkan sensor…")
                case .saving: ProgressView("Menyimpan lari…")
                case .running, .paused: Live(workout: workout)
                }
            }
            .tint(accent)
            .onChange(of: scene) { _, phase in
                if phase == .active && workout.stage == .ready { workout.link.changed() }
            }
            .onReceive(Timer.publish(every: 1, on: .main, in: .common).autoconnect()) { _ in workout.tick() }
            .sheet(item: $workout.result) { run in NavigationStack { Detail(run: run) } }
            .alert("Tempo", isPresented: Binding(get: { workout.problem != nil },
                                                set: { if !$0 { workout.problem = nil } })) {
                Button("Tutup") { workout.problem = nil }
            } message: { Text(workout.problem ?? "") }
            #if DEBUG && targetEnvironment(simulator)
            .task { await workout.runFixture() }
            #endif
        }
    }
}

private struct Home: View {
    @ObservedObject var workout: Workout
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 7) {
                    Label(workout.plan.indoor ? "Treadmill" : "Luar ruangan", systemImage: "figure.run")
                        .font(.footnote).foregroundStyle(accent)
                    Text(workout.plan.goal.title).font(.system(size: 36, weight: .bold, design: .rounded))
                        .lineLimit(1).minimumScaleFactor(0.55)
                    Text("\(Display.time(Double(workout.plan.targetPace))) menit/km")
                        .font(.footnote).foregroundStyle(.secondary)
                    Button(action: workout.begin) {
                        Label("Mulai lari", systemImage: "play.fill").fontWeight(.semibold)
                    }.buttonStyle(.borderedProminent).foregroundStyle(.black)
                    NavigationLink { Settings(workout: workout) } label: { Label("Atur lari", systemImage: "slider.horizontal.3") }
                    NavigationLink { History(workout: workout) } label: { Label("Riwayat", systemImage: "clock.arrow.circlepath") }
                    PairStatus(link: workout.link)
                }
            }.navigationTitle("Tempo")
        }
    }
}

private struct Settings: View {
    @ObservedObject var workout: Workout
    private func setting<T>(_ key: WritableKeyPath<TrainingPlan, T>) -> Binding<T> {
        Binding(get: { workout.plan[keyPath: key] }, set: { value in
            var plan = workout.plan
            plan[keyPath: key] = value
            workout.configure(plan)
        })
    }
    var body: some View {
        Form {
            Picker("Jarak", selection: setting(\.goal)) {
                ForEach(Goal.allCases, id: \.self) { Text($0.title).tag($0) }
            }
            Section("Target menit/km") {
                Stepper(Display.time(Double(workout.plan.targetPace)), value: setting(\.targetPace), in: 120...1800, step: 5)
            }
            if workout.plan.goal == .half {
                Section("Batas waktu finis") {
                    Stepper(Display.time(Double(workout.plan.cutOff*60)), value: setting(\.cutOff), in: 60...600, step: 5)
                }
            }
            Section("Lari bergantian") {
                Stepper(workout.plan.runMinutes == 0 ? "Nonstop" : "Lari \(workout.plan.runMinutes) mnt",
                        value: setting(\.runMinutes), in: 0...60)
                if workout.plan.runMinutes > 0 {
                    Stepper("Jalan \(workout.plan.walkMinutes) mnt", value: setting(\.walkMinutes), in: 1...15)
                }
            }
            Toggle("Getaran", isOn: setting(\.haptics))
            Toggle("Treadmill", isOn: setting(\.indoor))
            if !workout.plan.indoor {
                Section {
                    Toggle("Simpan rute", isOn: setting(\.route))
                } footer: { Text("Dengan izin lokasi, rute disimpan di Apple Health. Kode hasil tidak berisi rute.") }
            }
        }.navigationTitle("Atur lari")
    }
}

private struct Metric: View {
    let name: String
    let value: String
    init(_ name: String, _ value: String) { self.name = name; self.value = value }
    var body: some View {
        HStack {
            Text(name).foregroundStyle(.secondary)
            Spacer(minLength: 3)
            Text(value).bold().monospacedDigit()
        }.font(.footnote).lineLimit(1).minimumScaleFactor(0.65)
    }
}

private struct Live: View {
    @ObservedObject var workout: Workout
    @State private var confirming = false
    private var paused: Bool { workout.stage == .paused }
    private var progress: Double {
        let target = workout.plan.goal.metres
        return target > 0 ? min(1, workout.distance/target) : workout.distance.truncatingRemainder(dividingBy: 1000)/1000
    }
    var body: some View {
        TabView(selection: $workout.livePage) {
            VStack {
                Button(action: workout.toggle) {
                    Label(paused ? "Lanjutkan" : "Jeda", systemImage: paused ? "play.fill" : "pause.fill")
                }.buttonStyle(.borderedProminent).foregroundStyle(.black)
                Button("Akhiri lari") { confirming = true }
            }.disabled(workout.changing).tag(0)

            VStack(spacing: 4) {
                HStack(spacing: 5) {
                    if paused { Image(systemName: "pause.fill").accessibilityLabel("Dijeda") }
                    Text(Display.time(Double(workout.active))).font(.title3.monospacedDigit())
                }
                    .foregroundStyle(accent).lineLimit(1).minimumScaleFactor(0.6).bold()
                Text("\(Display.km(workout.distance)) km")
                    .font(.system(size: 34, weight: .bold, design: .rounded)).lineLimit(1).minimumScaleFactor(0.65)
                if let cue = workout.cue, !paused {
                    Text(cue).font(.caption2).lineLimit(1).minimumScaleFactor(0.7).foregroundStyle(accent)
                } else {
                    ProgressView(value: progress).tint(accent).padding(.horizontal, 7)
                }
                HStack {
                    Text("\(Display.pace(Double(workout.active),workout.distance)) /km")
                    Spacer()
                    Image(systemName: "heart.fill").foregroundStyle(.pink)
                    Text(workout.pulse.map(String.init) ?? "–")
                }.font(.footnote).lineLimit(1).minimumScaleFactor(0.7).padding(.horizontal, 8)
                Button(action: workout.toggle) {
                    Label(paused ? "Lanjutkan" : "Jeda", systemImage: paused ? "play.fill" : "pause.fill")
                }.disabled(workout.changing).controlSize(.small)
            }.monospacedDigit().padding(.bottom, 13).tag(1)

            ScrollView {
                VStack(spacing: 7) {
                    if let phase = workout.plan.phase(workout.active) {
                        Text("\(phase.run ? "Lari" : "Jalan") · \(Display.time(Double(phase.left)))").bold().foregroundStyle(accent)
                    }
                    Text("Pembanding pace").font(.footnote).bold().foregroundStyle(accent)
                    Metric("Target /km", Display.time(Double(workout.plan.targetPace)))
                    Metric("Total", Display.time(workout.wall))
                    if let stats = workout.plan.comparison(distance: workout.distance, active: Double(workout.active), wall: workout.wall) {
                        Metric(stats.gap > 0 ? "Tertinggal" : "Di depan", Display.time(abs(stats.gap)))
                        if let finish = stats.prediction { Metric("Prediksi finis", Display.time(finish)) }
                        if let margin = stats.margin { Metric(margin >= 0 ? "Sisa batas" : "Lewat batas", Display.time(abs(margin))) }
                    } else { Text("Perbandingan muncul setelah 50 m.").font(.footnote) }
                    if !workout.routeStatus.isEmpty { Text(workout.routeStatus).font(.footnote) }
                }.padding(.horizontal, 5).padding(.bottom, 16)
            }.tag(2)
        }
        .tabViewStyle(.page)
        .confirmationDialog("Simpan dan akhiri lari?", isPresented: $confirming, titleVisibility: .visible) {
            Button("Simpan hasil") { workout.end() }
            Button("Batal", role: .cancel) {}
        }
    }
}

private struct History: View {
    @ObservedObject var workout: Workout
    var body: some View {
        List {
            if workout.journal.runs.isEmpty {
                Text("Belum ada lari. Hasil pertama akan muncul di sini.").font(.footnote)
            }
            ForEach(workout.journal.runs) { run in
                NavigationLink {
                    Detail(run: run)
                } label: {
                    VStack(alignment: .leading) {
                        Text("\(Display.km(run.metres)) km").bold()
                        Text("\(run.date) · \(run.time)").font(.caption2).foregroundStyle(.secondary)
                    }
                }
            }
        }.navigationTitle("Riwayat")
    }
}

private struct Detail: View {
    let run: Run
    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                Text("\(Display.km(run.metres)) km").font(.title2).bold().foregroundStyle(accent)
                Text("\(run.date) · \(run.time)").font(.caption)
                Metric("Aktif", Display.time(Double(run.seconds)))
                Metric("Total", Display.time(Double(run.totalSeconds)))
                Metric("Menit/km", Display.pace(Double(run.seconds), run.metres))
                if let bpm = run.bpm { Metric("Rata-rata", "\(bpm) bpm") }
                Text(run.inHealth ? (run.withRoute ? "Apple Health · dengan rute" : "Apple Health · tanpa rute") : "Belum masuk Apple Health")
                    .font(.footnote).foregroundStyle(.secondary)
                if let code = run.code {
                    Divider()
                    Text("Kode Tempo Android").font(.footnote)
                    let parts = code.split(separator: "-")
                    VStack(spacing: 2) {
                        Text(parts.prefix(2).joined(separator: " "))
                        Text(parts.dropFirst(2).joined(separator: " "))
                    }.font(.system(.footnote, design: .monospaced)).lineLimit(1).minimumScaleFactor(0.65)
                    ShareLink(item: run.summary + "\n" + code) { Label("Bagikan", systemImage: "square.and.arrow.up") }
                }
            }
        }.navigationTitle("Hasil lari")
    }
}


private struct PairStatus: View {
    @ObservedObject var link: Connection
    var body: some View {
        VStack {
            Button { link.sync() } label: { Label("Sinkronkan", systemImage: "iphone") }
            Text(link.status).font(.footnote).foregroundStyle(.secondary)
        }
    }
}
