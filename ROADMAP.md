# Tempo Android 3.0

Pengembangan berjalan di GitHub pada `develop/v3.0.0`. Cabang `main` menyimpan basis stabil 2.4.0. Tag dan APK stabil 3.0.0 menunggu pemeriksaan akhir. Lihat [status terstruktur](progress.json) dan [cara menggunakan aplikasi](README.android.md).

## Apa yang bisa dicoba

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

## Syarat rilis

Periksa setiap bagian di progress.json sebelum menandai selesai. Uji pemulihan cadangan lama dan baru, sesi GPS saat layar terkunci, akurasi rute, Health Connect dan pemulihan setelah proses dihentikan. Jalankan tes otomatis, audit tema dan aksesibilitas, lalu ukur waktu sentuh dan frame lambat pada perangkat fisik. Setelah masalah kritis terselesaikan, uji pemasangan pembaruan dengan kunci produksi yang sama dan terbitkan melalui GitHub Releases.
