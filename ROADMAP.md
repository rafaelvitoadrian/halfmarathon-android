# Tempo Android 3.0

Versi 3.0.0 dikembangkan pada `develop/v3.0.0` dengan GitHub Actions. [Panduan versi 3.0](docs/releases/v3.0.0.md) · [Status terstruktur](progress.json).

## Tahapan implementasi

- [x] **Alpha 1** · Beranda, grup, profil dan sepatu
- [x] **Alpha 2** · Rute pulang-pergi, zona pribadi, peta frekuensi dan profil jalur 3D
- [x] **Alpha 3** · Deteksi segmen, peringkat pribadi dan pertukaran kode QR
- [x] **Alpha 4** · Beban relatif, kesegaran, zona jantung, perkiraan pace datar dan prediksi
- [x] **Alpha 5** · Panel langsung, layar terkunci, GPS hemat daya, panduan kembali
- [x] **Alpha 6** · Skor kesiapan, evaluasi mingguan dan audio sesuai konteks
- [x] **Alpha 7** · Sinkronisasi manual Health Connect, sensor BLE dan aplikasi pendamping Wear OS
- [x] **Alpha 8** · COT, koreksi jarak lomba, pengingat dan sertifikat
- [x] **Alpha 9** · Pemutaran rute dan kartu hasil PNG
- [x] **Beta 1** · Komponen kedua tema, aktivitas, tipe lari dan navigasi
- [x] **Beta 2** · Pemrosesan frekuensi di worker, pembatasan titik, pemuatan sesuai kebutuhan
- [x] **RC 1** · Migrasi JSON, regresi, build dan verifikasi APK ponsel serta jam

## Alur yang dapat dicoba

- [x] Beranda dengan grafik 12 minggu, latihan hari ini, daftar aktivitas, penanda dan berbagi ringkasan tanpa lokasi.
- [x] Peta dengan pencarian lokal, jejak, frekuensi dan rute tersimpan.
- [x] Rekam dengan tombol mulai GPS di bagian atas pada Android, akses manual dan pratinjau panduan lokal.
- [x] Grup dengan tantangan bulanan, klub lewat kode hasil dan acara lokal.
- [x] Anda dengan progres, aktivitas, profil dan perhitungan jarak sepatu.
- [x] Cadangan JSON kompatibel dengan jurnal sebelumnya. Tantangan, acara, penanda dan sepatu disimpan di perangkat.
- [ ] Verifikasi visual terhadap tangkapan layar acuan dan uji lapangan dengan GPS di Galaxy S24 Ultra.

## Dasar keputusan

Inventaris REA untuk paket referensi versi 494.14 diperiksa secara statis. Arsip dan APK tetap di luar repositori. Identitas bukti disingkat agar bisa ditelusuri dalam arsip lokal.

| Bukti | Temuan | Keyakinan dan batas |
|---|---|---|
| ev_3192acbbf178, ev_78fc0d02141c | Inventaris paket dan APK dasar tanpa rekaman layar | Tinggi untuk isi inventaris. Tidak menunjukkan urutan tampilan saat berjalan. |
| APK dasar 0357b7896ac8, sumber daya bottom_navigation_tab_* | Label home, maps, record, groups dan you | Tinggi untuk keberadaan nama. Urutan dan gaya visual adalah interpretasi Tempo. |
| APK yang sama, groups_tab_*, athlete_gear_list_title dan maps_tab_search* | Indikasi tantangan, klub, acara, perlengkapan dan pencarian | Sedang untuk perilaku. Implementasi memakai data lokal milik pengguna. |

Aplikasi tidak menggunakan akun, layanan sosial atau aset Strava. Pengguna memilih sendiri kapan membagikan hasil. Peta jalan dan perhitungan rute daring tetap memerlukan penyedia eksternal saat pengguna mengaktifkannya.

## Verifikasi dan batas

[GitHub Actions](https://github.com/rafaelvitoadrian/halfmarathon-android/actions) menyimpan hasil tes per commit. Publikasi mewajibkan build lulus, tanda tangan cocok, muatan APK cocok dan uji pembaruan Android. Perlu uji lapangan untuk akurasi posisi, baterai, sensor, transfer Samsung Health dan pasangan jam fisik. Emulator jam menguji pemasangan dan peluncuran. Uji perintah jarak jauh memakai simulasi.
