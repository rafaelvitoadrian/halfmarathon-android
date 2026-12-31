import SwiftUI
import Charts
import UniformTypeIdentifiers

private let orange = Color(red: 1, green: 0.39, blue: 0.16)
private let ink = Color(red: 0.09, green: 0.085, blue: 0.08)

@main
struct TempoPhone: App {
    @StateObject private var store = PhoneStore()
    @Environment(\.scenePhase) private var scene
    @State private var tab = 0
    @State private var manual = false
    var body: some Scene {
        WindowGroup {
            TabView(selection: $tab) {
                NavigationStack { Dashboard(store: store, link: store.link, manual: $manual) }
                    .tabItem { Label("Hari ini", systemImage:"figure.run") }.tag(0)
                NavigationStack { History(store: store, manual: $manual) }
                    .tabItem { Label("Riwayat", systemImage:"clock.arrow.circlepath") }.tag(1)
                NavigationStack { Options(store: store, link: store.link) }
                    .tabItem { Label("Pengaturan", systemImage:"gearshape") }.tag(2)
            }
            .tint(orange)
            .environment(\.locale, Locale(identifier:"id_ID"))
            .onChange(of: scene) { _, next in if next == .active { store.link.sync() } }
            .sheet(isPresented: $manual) { Manual(store: store) }
            .fullScreenCover(isPresented: Binding(get: { store.recording },set: {_ in})) {
                Record(store: store).interactiveDismissDisabled()
            }
            .alert("Tempo", isPresented: Binding(get: { store.message != nil && !store.recording }, set: { if !$0 { store.message = nil } })) {
                Button("Tutup") { store.message = nil }
            } message: { Text(store.message ?? "") }
            #if DEBUG && targetEnvironment(simulator)
            .task {
                guard ProcessInfo.processInfo.arguments.contains("--preview-phone") else { return }
                let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                for step in 0...2 {
                    tab = step
                    let marker = folder.appendingPathComponent("page-\(step)")
                    try? Data().write(to: marker)
                    while FileManager.default.fileExists(atPath: marker.path) {
                        do { try await Task.sleep(for:.milliseconds(200)) } catch { return }
                    }
                }
            }
            #endif
        }
    }
}

private struct Dashboard: View {
    @ObservedObject var store: PhoneStore
    @ObservedObject var link: Connection
    @Binding var manual: Bool
    @State private var settings = false
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                TimelineView(.periodic(from: .now, by: 1)) { tick in
                    if let sample = link.live, sample.visible(at: tick.date) {
                        LivePanel(sample: sample)
                    } else {
                        VStack(alignment: .leading,spacing: 17) {
                            HStack {
                                Label("TARGET LARI", systemImage: "flag.checkered").font(.caption.bold()).foregroundStyle(orange)
                                Spacer()
                                Button { settings = true } label: {
                                    Label("Ubah",systemImage:"slider.horizontal.3").font(.subheadline.bold())
                                }
                            }
                            Text(store.journal.plan.goal.title).font(.system(size:55,weight:.bold,design:.rounded))
                                .lineLimit(1).minimumScaleFactor(0.5)
                            PlanSummary(plan: store.journal.plan)
                            Button { store.begin() } label: {
                                Label(store.waiting ? "Menunggu izin" : "Mulai GPS iPhone",systemImage: "play.fill")
                                    .font(.headline).foregroundStyle(.black).frame(maxWidth:.infinity).padding(.vertical,16)
                                    .background(orange,in:Capsule())
                            }.disabled(store.waiting)
                        }.foregroundStyle(.white).padding(22).background(ink,in:RoundedRectangle(cornerRadius:26))
                    }
                }
                Button { link.sync() } label: {
                    HStack(spacing:12) {
                        Image(systemName: "applewatch").font(.title)
                        VStack(alignment:.leading) {
                            Text("Apple Watch").font(.headline)
                            Text(link.status).font(.footnote).foregroundStyle(.secondary)
                        }
                        Spacer()
                        Image(systemName:"arrow.triangle.2.circlepath").foregroundStyle(orange)
                    }.contentShape(Rectangle())
                }.buttonStyle(.plain).accessibilityHint("Sinkronkan jurnal dan target lari")
                Divider()
                Week(runs: store.journal.runs)
                HStack {
                    Text("Terakhir berlari").font(.title3.bold())
                    Spacer()
                    Button { manual = true } label: { Label("Catat", systemImage:"plus") }
                }
                if let run = store.journal.runs.first {
                    NavigationLink { Details(run:run) } label: { RunRow(run:run) }.buttonStyle(.plain)
                } else {
                    Text("Mulai di jam atau iPhone. Hasilnya akan muncul di sini.").foregroundStyle(.secondary)
                }
            }.padding(20)
        }.navigationTitle("Tempo")
        .sheet(isPresented:$settings) { EditPlan(store:store) }
    }
}

private struct Week: View {
    let runs: [Run]
    var body: some View {
        let calendar = Calendar.current
        let today = calendar.startOfDay(for: Date())
        let days = (-6...0).compactMap { calendar.date(byAdding:.day,value:$0,to:today) }
        let totals = Dictionary(grouping:runs,by: { calendar.startOfDay(for:$0.started) })
            .mapValues { $0.reduce(0.0) { $0+$1.metres } }
        VStack(alignment:.leading,spacing:10) {
            Text("7 hari terakhir").font(.headline)
            Text("\(Display.km(days.reduce(0.0) { $0+(totals[$1] ?? 0) })) km").font(.title.bold().monospacedDigit())
            Chart(days,id: \.self) { day in
                BarMark(x:.value("Hari",Display.date(day,format:"EEE")),
                        y:.value("Kilometer",(totals[day] ?? 0)/1000),width:.ratio(0.55))
                    .foregroundStyle(orange).cornerRadius(5)
            }.chartYAxis(.hidden).frame(height:105)
        }
    }
}

private struct PlanSummary: View {
    let plan: TrainingPlan
    var body: some View {
        VStack(alignment:.leading,spacing:5) {
            Label("\(Display.time(Double(plan.targetPace))) menit/km",systemImage:"speedometer")
            if plan.runMinutes > 0 {
                Label("Lari \(plan.runMinutes) mnt · Jalan \(plan.walkMinutes) mnt",systemImage:"repeat")
            }
            if plan.goal == .half {
                Label("Batas finis \(Display.time(Double(plan.cutOff*60)))",systemImage:"timer")
            }
        }.font(.subheadline.monospacedDigit())
    }
}

private struct LivePanel: View {
    let sample: LiveSample
    var source = "Apple Watch"
    var body: some View {
        VStack(alignment:.leading,spacing:20) {
            Label(sample.paused ? "Dijeda" : source,systemImage:sample.paused ? "pause.fill":"waveform.path.ecg")
                .foregroundStyle(orange).bold()
            Text("\(Display.km(sample.metres)) km").font(.system(size:54,weight:.bold,design:.rounded))
                .lineLimit(1).minimumScaleFactor(0.55)
            HStack {
                stat("Waktu",Display.time(Double(sample.seconds)))
                Spacer()
                stat("Menit/km",Display.pace(Double(sample.seconds),sample.metres))
                if let pulse = sample.bpm { Spacer(); stat("BPM","\(pulse)") }
            }
        }.foregroundStyle(.white).padding(22).background(ink,in:RoundedRectangle(cornerRadius:26))
    }
    func stat(_ title:String,_ value:String) -> some View {
        VStack(alignment:.leading) {
            Text(title).font(.caption)
            Text(value).font(.title3.bold().monospacedDigit())
        }
    }
}

private struct Record: View {
    @ObservedObject var store: PhoneStore
    @State private var confirm = false
    var body: some View {
        VStack(spacing:26) {
            Text("Lari di luar ruangan").font(.title2.bold())
            Spacer()
            TimelineView(.periodic(from:.now,by:1)) { tick in
                let t = store.clock.elapsed(at:tick.date)
                let wall = tick.date.timeIntervalSince(store.clock.start ?? tick.date)
                LivePanel(sample: LiveSample(sent:tick.date,metres:store.metres,seconds:Int(t),bpm:nil,
                                              paused:!store.clock.running,ended:false),source:store.gps)
                if let phase = store.sessionPlan.phase(Int(t)) {
                    Text("\(phase.run ? "Lari" : "Jalan") · \(Display.time(Double(phase.left)))").font(.title.bold())
                }
                if let stats = store.sessionPlan.comparison(distance:store.metres,active:t,wall:wall) {
                    Text("\(Display.time(abs(stats.gap))) \(stats.gap > 0 ? "di belakang" : "di depan") target").font(.headline)
                    if let finish = stats.prediction { Text("Prediksi finis \(Display.time(finish))") }
                }
            }
            Spacer()
            Button(store.clock.running ? "Jeda" : "Lanjutkan") {
                if store.clock.running { store.pause() } else { store.resume() }
            }.buttonStyle(.borderedProminent).controlSize(.large).tint(orange).foregroundStyle(.black)
            Button("Akhiri lari") { confirm = true }.font(.headline)
                .confirmationDialog("Akhiri lari?",isPresented:$confirm,titleVisibility:.visible) {
                    Button("Simpan hasil") { store.finish(keep:true) }
                    Button("Buang rekaman",role:.destructive) { store.finish(keep:false) }
                    Button("Batal",role:.cancel) {}
                }
        }.padding(22)
        .alert("Tempo",isPresented:Binding(get:{ store.message != nil },set:{ if !$0 { store.message = nil } })) {
            Button("Tutup") { store.message = nil }
        } message: { Text(store.message ?? "") }
    }
}

private struct History: View {
    @ObservedObject var store: PhoneStore
    @Binding var manual: Bool
    var body: some View {
        List(store.journal.runs) { run in
            NavigationLink { Details(run:run) } label: { RunRow(run:run) }
        }.listStyle(.plain).navigationTitle("Riwayat")
        .overlay {
            if store.journal.runs.isEmpty {
                ContentUnavailableView("Belum ada lari",systemImage:"figure.run",description:Text("Rekam di iPhone atau jam, atau ketuk tambah untuk mencatat manual."))
            }
        }.toolbar { Button { manual = true } label: { Label("Catat lari",systemImage:"plus") } }
    }
}

private struct RunRow: View {
    let run: Run
    var body: some View {
        HStack(spacing:12) {
            Image(systemName: run.indoor ? "figure.run.treadmill" : "figure.run").font(.title3)
                .foregroundStyle(orange).frame(width:46,height:46).background(orange.opacity(0.12),in:Circle())
            VStack(alignment:.leading,spacing:5) {
                Text("\(Display.km(run.metres)) km").font(.headline)
                Text("\(Display.date(run.started,format:"d MMM yyyy")) · \(run.time)").font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            VStack(alignment:.trailing,spacing:5) {
                Text(Display.time(Double(run.seconds))).bold()
                Text("\(Display.pace(Double(run.seconds),run.metres)) /km").font(.caption).foregroundStyle(.secondary)
            }.monospacedDigit()
        }.padding(.vertical,8)
    }
}

private struct Details: View {
    let run: Run
    var body: some View {
        List {
            Section("\(run.date) · \(run.time)") {
                Text("\(Display.km(run.metres)) km").font(.largeTitle.bold())
                LabeledContent("Waktu aktif",value:Display.time(Double(run.seconds)))
                if run.fromCode != true {
                    LabeledContent("Waktu total",value:Display.time(Double(run.totalSeconds)))
                } else { Text("Diimpor lewat kode jam. Waktu jeda tidak tersedia.").font(.footnote) }
                LabeledContent("Pace rata-rata",value:Display.pace(Double(run.seconds),run.metres)+" menit/km")
                if let bpm = run.bpm { LabeledContent("Detak rata-rata",value:"\(bpm) bpm") }
            }
            if run.inHealth { Label(run.withRoute ? "Rute tersedia di Apple Health" : "Tersimpan di Apple Health",systemImage:"heart.fill") }
            ShareLink(item:run.summary) { Label("Bagikan ringkasan",systemImage:"square.and.arrow.up") }
        }.navigationTitle(run.indoor ? "Treadmill" : "Lari")
    }
}

private struct Manual: View {
    @Environment(\.dismiss) var dismiss
    @ObservedObject var store: PhoneStore
    @State private var date = Date()
    @State private var distance = ""
    @State private var minutes = ""
    @State private var seconds = 0
    @State private var indoor = false
    var body: some View {
        let km = Double(distance.replacingOccurrences(of:",",with:".")) ?? 0
        let total = min(1441,max(0,Int(minutes) ?? 0))*60 + seconds
        NavigationStack {
            Form {
                DatePicker("Mulai",selection:$date,in:...Date())
                TextField("Jarak dalam km",text:$distance).keyboardType(.decimalPad)
                TextField("Durasi dalam menit",text:$minutes).keyboardType(.numberPad)
                Stepper("\(seconds) detik",value:$seconds,in:0...59)
                Toggle("Treadmill",isOn:$indoor)
                if (0.01...150).contains(km) && total > 0 {
                    LabeledContent("Menit/km",value:Display.pace(Double(total),km*1000))
                }
            }.navigationTitle("Catat lari")
            .toolbar {
                ToolbarItem(placement:.cancellationAction) { Button("Batal") { dismiss() } }
                ToolbarItem(placement:.confirmationAction) {
                    Button("Simpan") {
                        store.record(Run(started:date,metres:km*1000,seconds:total,totalSeconds:total,bpm:nil,indoor:indoor))
                        dismiss()
                    }.disabled(!(0.01...150).contains(km) || !(1...86400).contains(total) || !(0...1440).contains(Int(minutes) ?? -1))
                }
            }
        }
    }
}

private struct Options: View {
    @ObservedObject var store: PhoneStore
    @ObservedObject var link: Connection
    @State private var edit = false
    @State private var exporting = false
    @State private var importing = false
    @State private var codeSheet = false
    var body: some View {
        Form {
            Section("Target bersama") {
                Button { edit = true } label: {
                    LabeledContent("Target jarak",value:store.journal.plan.goal.title)
                }
                PlanSummary(plan:store.journal.plan)
            }
            Section {
                LabeledContent("Status",value:link.status)
                if let date = link.lastReceived { LabeledContent("Jurnal diterima",value:Display.date(date,format:"d MMM HH:mm")) }
                Button { link.sync() } label: { Label("Sinkronkan sekarang",systemImage:"arrow.triangle.2.circlepath") }
                Button { codeSheet = true } label: { Label("Impor kode hasil lari",systemImage:"number") }
            } header: { Text("Apple Watch") } footer: {
                Text("Buka Tempo di kedua perangkat. Jika jam belum terdeteksi, periksa instalasi di aplikasi Watch lalu coba lagi. Kamu juga bisa memasukkan kode dari Riwayat di jam. Perubahan target berlaku untuk lari berikutnya.")
            }
            Section {
                Button { exporting = true } label: { Label("Ekspor cadangan JSON",systemImage:"square.and.arrow.up") }
                Button { importing = true } label: { Label("Gabungkan cadangan JSON",systemImage:"square.and.arrow.down") }
            } header: { Text("Jurnal pribadi") } footer: {
                Text("Cadangan Apple memuat target, waktu, jarak dan rata-rata detak jantung bila tersedia. Rute tidak disalin. Simpan file di tempat pribadi.")
            }
        }.navigationTitle("Pengaturan")
        .sheet(isPresented:$edit) { EditPlan(store:store) }
        .sheet(isPresented:$codeSheet) { ImportCode(store: store) }
        .fileExporter(isPresented:$exporting,document:Backup(journal:store.journal),contentType:.json,defaultFilename:"Tempo-Apple") {
            if case .failure = $0 { store.message = "Cadangan tidak tersimpan." }
        }
        .fileImporter(isPresented:$importing,allowedContentTypes:[.json]) { result in
            if case .success(let url) = result { store.restore(from:url) }
        }
    }
}

private struct Backup: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    var journal: Journal
    init(journal: Journal) { self.journal = journal }
    init(configuration: ReadConfiguration) throws {
        journal = try Journal.read(configuration.file.regularFileContents ?? Data())
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents:try journal.data())
    }
}

private struct EditPlan: View {
    @Environment(\.dismiss) var dismiss
    @ObservedObject var store: PhoneStore
    @State private var plan: TrainingPlan
    init(store: PhoneStore) {
        self.store = store
        _plan = State(initialValue:store.journal.plan)
    }
    var body: some View {
        NavigationStack {
            Form {
                Section("Target") {
                    Picker("Jarak",selection:$plan.goal) {
                        ForEach(Goal.allCases,id:\.self) { Text($0.title).tag($0) }
                    }
                    Stepper("\(Display.time(Double(plan.targetPace))) menit/km",value:$plan.targetPace,in:120...1800,step:5)
                    if plan.goal == .half {
                        Stepper("Batas \(Display.time(Double(plan.cutOff*60)))",value:$plan.cutOff,in:60...600,step:5)
                    }
                }
                Section("Interval") {
                    Stepper(plan.runMinutes == 0 ? "Nonstop" : "Lari \(plan.runMinutes) menit",value:$plan.runMinutes,in:0...60)
                    if plan.runMinutes > 0 { Stepper("Jalan \(plan.walkMinutes) menit",value:$plan.walkMinutes,in:1...15) }
                }
                Section("Khusus Apple Watch") {
                    Toggle("Getaran",isOn:$plan.haptics)
                    Toggle("Treadmill",isOn:$plan.indoor)
                    if !plan.indoor { Toggle("Simpan rute di Apple Health",isOn:$plan.route) }
                }
            }.navigationTitle("Atur lari")
            .toolbar {
                ToolbarItem(placement:.cancellationAction) { Button("Batal") { dismiss() } }
                ToolbarItem(placement:.confirmationAction) { Button("Simpan") { store.configure(plan); dismiss() } }
            }
        }
    }
}

private struct ImportCode: View {
    @ObservedObject var store: PhoneStore
    @Environment(\.dismiss) private var dismiss
    @State private var code = ""

    var body: some View {
        let parsed = Run.fromWatchCode(code)
        let duplicate = parsed.map { result in store.journal.runs.contains { $0.code == result.code } } ?? false
        NavigationStack {
            Form {
                Section {
                    TextField("20251231 0700 5000 2700 0", text: $code)
                        .font(.body.monospacedDigit()).keyboardType(.numbersAndPunctuation)
                        .autocorrectionDisabled().accessibilityLabel("Kode hasil lari")
                } header: { Text("Kode dari Apple Watch") } footer: {
                    Text("Buka Riwayat di jam, pilih Hasil lari, lalu masukkan kelima angka pada Kode Tempo Android. Gunakan spasi atau tanda hubung.")
                }
                if let run = parsed {
                    Section("Periksa hasil") {
                        RunRow(run:run)
                        Text(run.indoor ? "Treadmill" : "Luar ruangan")
                        if duplicate { Label("Sudah ada di jurnal",systemImage:"checkmark.circle") }
                    }
                    Button("Simpan ke riwayat") {
                        store.record(run)
                        dismiss()
                    }.disabled(duplicate)
                } else if !code.isEmpty {
                    Text("Periksa tanggal, waktu, jarak, durasi dan jenis lari pada kode.").foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Impor hasil lari")
            .toolbar { ToolbarItem(placement:.cancellationAction) { Button("Batal") { dismiss() } } }
        }
    }
}
