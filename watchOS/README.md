# Tempo untuk iPhone dan Apple Watch

Paket ini memasangkan Tempo di iPhone dengan aplikasi pendamping di watchOS 10 atau lebih baru. Pasang Tempo di iPhone terlebih dulu dan pertahankan instalasinya. Setelah pengaturan, jam bisa mencatat lari tanpa membawa iPhone. [Proyek jam mandiri](https://github.com/rafaelvitoadrian/halfmarathon-android/tree/feature/apple-watch/watchOS) tetap tersedia terpisah. Apple Watch tidak dapat dipasangkan langsung dengan Samsung atau Android. Tidak ada akun Tempo atau server sinkronisasi.

## Mulai di iPhone

Target pendamping menggunakan akhiran Bundle ID standar Xcode `.watchkitapp`. Jika Anda pernah memasang versi mandiri dari kode lama dengan akhiran `.watch`, keduanya memiliki penyimpanan berbeda. Simpan kode hasil dan pertahankan aplikasi lama sampai riwayat yang dibutuhkan disalin. Apple tidak memindahkan jurnal lokal antar-Bundle ID secara otomatis.

Aplikasi memerlukan iOS 17 atau lebih baru. [Panduan TestFlight dan penandatanganan](TestFlight.md) menjelaskan cara mendistribusikan aplikasi iPhone dan jam dalam satu build.

- **Hari ini** menampilkan target, jarak tujuh hari terakhir dan sesi terakhir. Gunakan **Mulai GPS iPhone** untuk lari di luar ruangan tanpa jam. Tunggu GPS aktif. Pengukuran jarak menggunakan lokasi selama sesi, termasuk saat layar terkunci. Koordinat tidak disimpan oleh iPhone.
- **Riwayat** memuat hasil dari kedua perangkat. Ketuk tambah untuk memasukkan sesi manual. Hanya sesi yang direkam lewat jam yang ditulis aplikasi ke Apple Health.
- **Pengaturan** memuat target jarak, pace, interval dan batas half marathon. Pengaturan khusus jam meliputi getaran, treadmill dan penyimpanan rute. Ekspor cadangan JSON Apple ke tempat pribadi sebelum menghapus aplikasi. Impor menggabungkan sesi dengan ID berbeda dan memakai revisi pengaturan terbaru. Format cadangan Android berbeda.
- Buka Tempo pada iPhone dan jam yang sudah dipasangkan. Mulai lari pada **satu perangkat** saja. Ketika kedua aplikasi dapat berkomunikasi langsung, iPhone menampilkan waktu, jarak, pace dan detak jantung yang tersedia dari jam. Tampilan langsung disembunyikan jika data lebih dari 12 detik. Kontrol jeda dan selesai berada di perangkat perekam.
- WatchConnectivity mengirim ringkasan terbaru dan pengaturan secara dua arah. Perangkat menyimpan jurnal lokal jika terputus. Saat tersambung, 80 sesi terbaru dikirim melalui konteks aplikasi dan jurnal lebih panjang menyusul lewat transfer berkas di latar. Waktu pengantaran ditentukan sistem. Ketuk **Sinkronkan sekarang** jika perlu. Tidak ada pengiriman koordinat rute atau akun pihak ketiga.
- Jika target diubah saat berlari, sesi aktif mempertahankan setelan awal. Setelah selesai, revisi terbaru diterapkan. Dua rekaman yang dimulai sendiri-sendiri memiliki ID berbeda.

### Impor hasil lari tanpa koneksi

Di iPhone buka **Pengaturan → Impor kode hasil lari**. Masukkan kode dari **Riwayat → Hasil lari** di jam, periksa hasilnya, lalu simpan. Kode membawa waktu mulai lokal, jarak, waktu aktif, dan jenis sesi. Saat rekaman sensor asli dengan ringkasan yang sama diterima, data yang lebih lengkap menggantikan hasil impor. Kode tidak memindahkan rute GPS.

## Tampilan di Apple Watch SE 40 mm

Gambar dari simulator dengan data contoh. Geser dari layar lari ke kiri untuk pembanding pace atau ke kanan untuk kontrol.

| Beranda | Saat lari | Pembanding pace |
|---|---|---|
| ![Beranda](Preview/home.png) | ![Lari](Preview/live.png) | ![Pace](Preview/pacer.png) |
| **Jeda** | **Kontrol** | **Ringkasan** |
| ![Jeda](Preview/pause.png) | ![Kontrol](Preview/controls.png) | ![Hasil](Preview/detail.png) |

## Pasang dari Mac

1. Unduh [kode sumber](https://github.com/rafaelvitoadrian/halfmarathon-android/archive/refs/heads/feature/iphone-watch.zip) dan buka `watchOS/TempoWatch.xcodeproj` menggunakan Xcode 26.6. Untuk ZIP khusus Apple dari GitHub Actions, proyek berada langsung di folder hasil ekstraksi.
2. Pilih skema **Tempo** untuk iPhone. Aplikasi ini menyertakan target **TempoWatch**. Pilih skema **TempoWatch** untuk menjalankan aplikasi jam secara terpisah. Pasangkan kedua simulator melalui **Window → Devices and Simulators**.
3. Untuk perangkat fisik, siapkan jam melalui aplikasi Watch di iPhone. Hubungkan iPhone ke Mac dan aktifkan Developer Mode di kedua perangkat sesuai petunjuk Xcode.
4. Untuk kedua target pilih tim yang sama di **Signing & Capabilities**. Gunakan penandatanganan otomatis untuk pengembangan. Pertahankan HealthKit pada jam, mode latar latihan pada jam, serta lokasi latar pada iPhone. Bundle ID iPhone dikendalikan oleh pengaturan proyek `TEMPO_PHONE_ID`.
5. Jalankan skema **Tempo** pada iPhone. Pasang juga Tempo di jam melalui aplikasi Watch bila instalasi otomatis nonaktif. Build simulator tidak dapat diinstal sebagai aplikasi fisik.

## Saat berlari di jam

- Buka **Atur lari** untuk memilih jarak bebas, 3, 5, 10 atau 21,1 km. Sesuaikan target menit/km, interval lari dan jalan, getaran, treadmill dan penyimpanan rute. Untuk half marathon, sesuaikan juga batas waktu finis. Setelan awal 5 km dan 9:40 menit/km dapat diubah.
- Ketuk **Mulai lari** dan izinkan Apple Health menyimpan latihan. Tanpa izin baca atau data sensor, jarak atau detak jantung bisa tidak tersedia. Rute memerlukan izin tambahan dan sinyal GPS memadai.
- Layar tengah menampilkan waktu aktif, jarak, pace rata-rata, dan detak jantung. Geser ke kiri untuk membandingkan pace dengan target setelah 50 m. Untuk half marathon, prediksi memasukkan jeda yang sudah terjadi dan mengasumsikan sisa jarak ditempuh pada pace aktif rata-rata.
- Ketuk **Jeda** atau **Lanjutkan**. Geser ke kanan dari layar tengah lalu ketuk **Akhiri lari → Simpan hasil**. Target jarak tidak menghentikan sesi secara otomatis.
- Buka **Riwayat** untuk memeriksa hasil dan status penyimpanan Apple Health. Jurnal JSON lokal menyimpan pengaturan serta ringkasan di direktori aplikasi. Menghapus aplikasi bisa menghapus jurnal. Koordinat, jika diaktifkan, disimpan melalui Apple Health. Sinkronisasi Apple Health mengikuti pengaturan Apple pengguna.

## Salin satu lari ke Tempo Android

1. Di Tempo Android buka **Pengaturan → Cadangan dan kalender → Ekspor JSON**. Amankan file asli karena bisa memuat data kesehatan dan rute.
2. Buka berkas `Pindah-ke-Tempo.html` dari folder ini di browser. Berkas ini bisa digunakan tanpa internet di komputer. Pilih cadangan terbaru dan ketik kode dari **Riwayat → Hasil lari** di jam.
3. Kode memuat tanggal lokal, jam mulai, meter, detik aktif, dan jenis lari (0 luar ruangan, 1 treadmill). Contoh `20251231 0700 5000 2700 0`. Salin hanya kode, tanpa teks ringkasan. Periksa hasil karena kode diketik manual. Kode tersedia untuk 10 m sampai 150 km dan 1 detik sampai 24 jam.
4. Lengkapi tingkat usaha, nyeri dan status nonstop bila sesuai. Unduh salinan baru, pindahkan ke Android secara pribadi lalu pilih **Impor JSON**. Impor mengganti jurnal di Android. Gunakan cadangan terbaru setiap kali menggabungkan hasil.
5. Perpindahan ini tidak membawa rute, denyut jantung, atau identitas sesi program. Dua lari dengan tanggal dan menit mulai sama dianggap duplikat.

## Pengujian

Jalankan `swift test` dalam folder ini di Mac. Jalankan `npm ci`, `npx playwright install chromium` lalu `npx tsx watchOS/transfer.test.ts` di akar repositori untuk menguji transfer dengan pengimpor Android.

[GitHub Actions](https://github.com/rafaelvitoadrian/halfmarathon-android/actions/workflows/iphone.yml) menguji logika jurnal, mengompilasi aplikasi iOS dan watchOS, memeriksa isi bundle, lalu mencoba pertukaran data pada simulator yang dipasangkan. Argumen simulasi hanya tersedia di build Debug simulator. Gunakan simulator kosong. `--pair-qa` memasukkan data uji ke jurnal kedua simulator. `--preview-phone` memakai data ilustrasi terpisah untuk tangkapan layar. Hanya penanda `PAIR_OK` dalam log yang membuktikan pertukaran dua arah dalam simulasi.

Sebelum distribusi, uji di jam fisik dengan izin diterima dan ditolak, layar mati, jeda dan lanjut, GPS terbuka, treadmill, getaran interval, serta hasil pada aplikasi Kebugaran dan Kesehatan. Bandingkan jarak, durasi aktif dan waktu total terhadap lintasan terukur.
