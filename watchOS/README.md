# Tempo untuk Apple Watch

Tempo berjalan mandiri di watchOS 10 atau lebih baru. Setelah pengaturan Apple Watch, iPhone tidak perlu dibawa saat lari. Apple Watch tidak dapat dipasangkan langsung dengan Samsung atau Android. Tidak ada akun Tempo atau server sinkronisasi.

## Tampilan di Apple Watch SE 40 mm

Gambar dari simulator dengan data contoh. Geser dari layar lari ke kiri untuk pembanding pace atau ke kanan untuk kontrol.

| Beranda | Saat lari | Pembanding pace |
|---|---|---|
| ![Beranda](Preview/home.png) | ![Lari](Preview/live.png) | ![Pace](Preview/pacer.png) |
| **Jeda** | **Kontrol** | **Ringkasan** |
| ![Jeda](Preview/pause.png) | ![Kontrol](Preview/controls.png) | ![Hasil](Preview/detail.png) |

## Pasang dari Mac

1. Unduh [kode sumber](https://github.com/rafaelvitoadrian/halfmarathon-android/archive/refs/heads/feature/apple-watch.zip), ekstrak, lalu buka `watchOS/TempoWatch.xcodeproj` dengan Xcode 16.4 atau lebih baru. Instal dukungan watchOS melalui Xcode jika diminta.
2. Untuk simulator, pilih skema **TempoWatch**, pilih simulator Apple Watch, lalu tekan **Run**. Simulator tidak menyediakan pembacaan sensor yang dapat dipakai untuk menguji akurasi lari.
3. Untuk jam fisik, siapkan Apple Watch dengan iPhone yang kompatibel. Aktifkan Developer Mode sesuai petunjuk Xcode. Hubungkan iPhone ke Mac, lalu pastikan jam terdaftar di **Window → Devices and Simulators**.
4. Pilih target **TempoWatch → Signing & Capabilities**. Pilih tim Apple Developer yang mendukung HealthKit, aktifkan penandatanganan otomatis, dan gunakan pengenal bundel unik milik tim. Pertahankan HealthKit dan mode latar latihan.
5. Pilih jam sebagai perangkat tujuan, lalu tekan **Run**. Build CI tidak ditandatangani untuk distribusi ke jam fisik. Distribusi TestFlight dan App Store memerlukan penandatanganan dan pengaturan App Store Connect pemilik aplikasi.

## Saat berlari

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

[GitHub Actions](https://github.com/rafaelvitoadrian/halfmarathon-android/actions/workflows/watchos.yml) menguji logika, mengompilasi Release watchOS tanpa tanda tangan dan Debug simulator, lalu menjalankan simulasi. Argumen `--tempo-test` hanya berlaku di Debug simulator. Data uji memakai berkas terpisah dan tidak ditulis ke Apple Health. Tangkapan layar tersedia di artefak CI.

Sebelum distribusi, uji di jam fisik dengan izin diterima dan ditolak, layar mati, jeda dan lanjut, GPS terbuka, treadmill, getaran interval, serta hasil pada aplikasi Kebugaran dan Kesehatan. Bandingkan jarak, durasi aktif dan waktu total terhadap lintasan terukur.
