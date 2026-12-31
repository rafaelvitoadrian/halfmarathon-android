# Tempo

Tempo adalah aplikasi latihan half marathon dalam Bahasa Indonesia. Program awal ditujukan untuk pelari yang sudah dapat menempuh 5 km dalam 45 menit. Aplikasi berjalan sebagai situs statis dan menyimpan profil serta jurnal latihan di browser. Saat pertama dibuka, aplikasi menampilkan **Mode demo** dengan catatan Raka, grafik, dan badge yang bisa diketuk untuk mencoba selebrasi. Pilih **Mode demo** atau **Buat program saya** untuk memulai onboarding pribadi.

Lihat [panduan peta dan analisis pribadi](docs/tempo-personal.md) untuk jejak GPS, impor dan ekspor GPX, perbandingan pace, serta privasi lokasi.

## iPhone dan Apple Watch

Kode untuk aplikasi native ada di [proyek Xcode](watchOS/README.md). Gunakan [panduan pemasangan](docs/apple/README.md) untuk mencoba di Mac atau memakai Apple Account di perangkat pribadi. Jurnal Apple dan cadangan Android memakai format berbeda. Ekspor cadangan sebelum berpindah versi.

## Jalankan di komputer

Gunakan Node.js 22 atau lebih baru dan npm. Jalankan perintah berikut dari direktori proyek.

```sh
npm ci
npm run dev
```

Buka alamat yang ditampilkan Vite. Gunakan perintah berikut untuk memeriksa build produksi dan PWA.

```sh
npm test
npm run build
npm run preview
```

Buka preview saat online sekali untuk memberi service worker kesempatan menyimpan seluruh aplikasi. Setelah service worker aktif, coba matikan jaringan dan muat ulang, termasuk dari halaman **Program** dan **Progres**. Instal dari **Pengaturan** jika browser menawarkan pemasangan. Di Safari iPhone, gunakan **Bagikan → Tambahkan ke Layar Utama**. Instalasi memakai HTTPS atau localhost.

## Deploy ke Cloudflare Pages

### Dari GitHub

1. Buat repositori GitHub, masukkan isi proyek ini beserta `package-lock.json`, lalu push cabang `main`.
2. Di Cloudflare buka **Workers & Pages → Create application → Pages → Connect to Git**. Pilih repositori dan cabang `main`.
3. Isi **Build command** dengan `npm run build`, **Build output directory** dengan `dist`, dan pilih preset Vite jika tersedia. Gunakan direktori akar repositori sebagai root jika `package.json` berada di sana.
4. Bila perlu set `NODE_VERSION` ke `22` pada variabel lingkungan build. Pilih **Save and Deploy**.
5. Dari URL Pages, buka dan refresh langsung di `/program`, `/catat`, dan `/progres`. Cloudflare Pages memakai fallback SPA bawaan selama tidak ada `404.html` di akar output. BrowserRouter membaca URL asli setelah refresh.

### Dari terminal dengan Wrangler

Untuk alur unggah langsung, gunakan proyek Cloudflare Pages yang dibuat dengan **Direct Upload**.

```sh
npm ci
npm run build
npx wrangler login
npx wrangler pages deploy dist
```

Pilih proyek saat diminta. Untuk menentukan proyek secara eksplisit, gunakan `npx wrangler pages deploy dist --project-name nama-proyek`. Build siap unggah dari `dist`, termasuk manifest, service worker, dan konfigurasi Cloudflare.

## Struktur dan data

```text
tempo/
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   ├── _headers
│   └── ikon.svg dan ikon PNG PWA
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── animation.ts
│   ├── styles.css
│   ├── assets/                # Foto pelari dan font lokal
│   ├── components/ui.tsx
│   ├── domain/
│   │   ├── calendar.ts
│   │   ├── date.ts
│   │   ├── model.ts
│   │   ├── plan.ts
│   │   └── state.ts
│   └── pages/
│       ├── Dashboard.tsx
│       ├── Log.tsx
│       ├── Onboarding.tsx
│       ├── Program.tsx
│       ├── Progress.tsx
│       ├── Race.tsx
│       └── Settings.tsx
└── tests/training.test.ts
```

`model.ts` mendefinisikan format cadangan. Kunci browser `tempo-half-marathon-v1` menyimpan satu dokumen versi 1 berisi profil, catatan lari, tes 5 km, sesi yang dilewati, penyesuaian jadwal, waktu finis, tema, dan preferensi animasi. Tanggal memakai YYYY-MM-DD. Durasi disimpan dalam detik, dan jarak dalam km. Jadwal dan badge dihitung dari data itu. Identitas sesi berasal dari tanggal dan peran sesi agar riwayat tetap terkait saat jadwal berikutnya berubah. Backup JSON dapat dipindahkan antarperangkat lewat **Pengaturan**. Ekspor ICS menghasilkan acara sehari penuh dengan ID stabil.

## Aturan jadwal

- Jika tanggal race kosong, program berjalan 32 minggu dari 14 Desember 2026 sampai 25 Juli 2027 dengan COT bawaan 3:30:00. Mode demo memakai tanggal simulasi 22 Januari 2027. Profil pribadi memakai tanggal lokal perangkat.
- Jadwal standar berisi 10 minggu Fondasi, 11 minggu Pengembangan, 9 minggu Puncak, dan 2 minggu pengurangan beban. Porsi fase Puncak menyerap sisa pembulatan. Program di bawah 16 minggu menampilkan peringatan dan tetap membatasi progresi.
- Batas kenaikan 10% dan pemulihan tiap minggu keempat dihitung dari volume latihan minggu sebelumnya. Taper menyasar penurunan 30% lalu 50% dibanding volume terakhir sebelum taper. Race dikecualikan dari volume latihan. Minggu terakhir yang tidak penuh atau pengurangan karena nyeri dapat menurunkan volume lebih jauh.
- Lari terjauh diposisikan pada hari long run terdekat pada atau sebelum H-21. Jaraknya mengikuti volume yang tersedia. Jika long run terjauh berbenturan dengan minggu pemulihan, batas volume pemulihan tetap berlaku.
- Sesi kualitas sebagian besar tetap di pace mudah. Jatah intensitas dibatasi lewat durasi singkat atau porsi jarak, dengan pengecualian tes 5 km dan race. Tes ulang dijadwalkan setiap 4–6 minggu saat tersedia cukup volume dan sebelum puncak. Tes yang dicatat memperbarui zona pace sejak tanggal tes. Prediksi Riegel memakai jarak 21,0975 km.
- Jeda di atas 7 atau 14 hari memunculkan opsi mengulang atau mundur pada minggu berikutnya. Tanggal race dan sesi yang sudah berlalu tetap tercatat. Dua catatan nyeri berturut-turut memicu saran istirahat dan pengurangan 20% dari rencana minggu berikutnya.
- Preferensi sistem dan toggle **Kurangi animasi** menonaktifkan selebrasi visual, efek pantul, penghitungan animatif, dan efek berulang. Badge dan pesan tetap bisa dibaca. Gerak antarmuka memakai transform dan opacity. Centang memakai penggambaran garis SVG, sedangkan tema memakai transisi warna.

Vite menyertakan font Manrope, ikon, foto, dan seluruh JavaScript ke build. Foto pelari dibuat untuk proyek ini dengan ImageGen. Berkas font Manrope disertakan dari Fontsource dengan SIL Open Font License di public/lisensi-manrope.txt. Aplikasi tidak memanggil CDN, backend, atau layanan analitik saat berjalan.

## Ubah program dan latihan kekuatan

Buka **Pengaturan → Konfigurasi program** untuk mengubah profil, hari latihan, fase dan volume, taper, interval lari-jalan, ambang adaptasi, zona pace, tes ulang, serta latihan kekuatan. Riwayat lari dan hasil tes tersimpan saat jadwal diperbarui. Tombol **Kembalikan aturan bawaan** mengisi kembali pengaturan latihan. Pilih **Simpan konfigurasi** untuk menerapkannya.

Pada sesi latihan kekuatan, pilih **Lihat gerakan** untuk membuka squat, lunge, calf raise, glute bridge, dan plank. Peragaan SVG tersedia secara offline dan bisa dijeda. **Kurangi animasi** menampilkan peragaan statis. Pilih jumlah sesi, hari pilihan, durasi, set, repetisi, durasi plank, dan daftar gerakan di pengaturan. Tempo menjadwalkan latihan kekuatan pada hari luang dan menyisakan minimal satu hari istirahat penuh.

Cadangan versi 1 lama tetap bisa diimpor. Pengaturan latihan tambahan disimpan dalam properti `training` dan diisi dengan nilai bawaan saat properti itu belum ada.

## CI/CD GitHub Actions ke Cloudflare Pages

Workflow `.github/workflows/ci-deploy.yml` menjalankan instalasi bersih, unit test, dan build untuk pull request dan perubahan cabang `main`. Deployment hanya berjalan pada cabang `main` setelah build lulus. Cabang ini juga bisa dipilih saat menjalankan workflow manual.

1. Di akun Cloudflare, buat API token dengan izin **Account → Cloudflare Pages → Edit**, dibatasi ke akun tujuan.
2. Di GitHub buka **Settings → Secrets and variables → Actions**, lalu simpan repository secrets `CLOUDFLARE_ACCOUNT_ID` dan `CLOUDFLARE_API_TOKEN`. Keduanya juga dapat disimpan sebagai secrets di environment `cloudflare-pages`.
3. Buka **Actions → Uji dan deploy Tempo → Run workflow** di cabang `main`, atau push perubahan ke `main`. Workflow membuat proyek `halfmarathon` bila belum ada dan mengunggah artefak yang lulus pengujian. Bila proyek sudah ada, pastikan production branch bernama `main`.
4. Buka URL dari job **Deploy Cloudflare Pages** setelah statusnya sukses.

Untuk konfigurasi ini, gunakan GitHub Actions sebagai jalur deployment produksi. Project tetap bernama `halfmarathon` untuk unggahan manual lewat Wrangler.
