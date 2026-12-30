# Tempo untuk Android

**Tempo 3.0** · [Unduh APK ponsel dan Wear OS](https://github.com/rafaelvitoadrian/halfmarathon-android/releases/tag/v3.0.0) · [Panduan](docs/releases/v3.0.0.md)

APK Tempo memuat seluruh aplikasi di perangkat. Jadwal latihan, animasi kekuatan, pengaturan, dan grafik dapat dibuka tanpa jaringan. Paket menggunakan ID `id.tempo.halfmarathon` dengan Android minimum 8.0 (API 26), sehingga mencakup Android 14 dan yang lebih baru pada Galaxy S24 Ultra.

## Navigasi 3.0.0

- **Beranda** menampilkan 12 minggu terakhir. Ketuk ikon penanda untuk menyimpan sesi atau bagikan ringkasan jarak, waktu dan pace tanpa koordinat.
- **Peta** memuat jejak, frekuensi dan rute. Cari nama atau tanggal ISO pada periode yang dipilih. Peta jalan tetap perlu diaktifkan sendiri.
- **Rekam** membuka GPS di Android dan formulir catatan manual. Buka **Anda → Profil → Tambah sepatu** agar sepatu bisa dipilih saat merekam atau mengedit sesi.
- **Grup** berisi tantangan bulanan pribadi, satu klub lokal dengan kode hasil, dan jadwal acara di perangkat. Tidak ada undangan otomatis.
- **Anda** memuat progres, daftar aktivitas dan profil. Buka **Profil → Program latihan** untuk mencentang satu minggu. Gunakan roda gigi untuk mengakses pengaturan dan cadangan JSON.

Lihat [fitur versi 3.0 dan cara memasang pendamping Wear OS](docs/releases/v3.0.0.md) dan [roadmap](ROADMAP.md). Simpan salinan cadangan versi lama secara terpisah karena pembaca lama dapat mengabaikan data baru.

## Centang latihan di versi 1.6.0

- Di **Beranda → Latihan hari ini**, ketuk **Tandai selesai** atau pilih tanggal latihan yang sudah lewat pada kalender minggu ini.
- Di **Program**, buka satu minggu untuk mencentang lari dan latihan kekuatan per sesi. Gunakan **Centang minggu ini** untuk mengonfirmasi lari wajib dalam satu langkah. Jika minggu masih berjalan, **Centang sampai hari ini** hanya memasukkan lari yang sudah jatuh tempo.
- Centang ikut menghitung progres, minggu beruntun dan pencapaian fase. Catat waktu, jarak dan tes 5 km lewat **Rekam** untuk memperbarui statistik. Lomba memerlukan waktu finis. Latihan kekuatan opsional dicentang sendiri.
- Untuk membatalkan, ketuk kotak yang dicentang atau gunakan **Batalkan centang mingguan**. Catatan lari yang sudah disimpan tetap ada.
- Cadangan JSON lama tetap dapat dibuka. Gunakan versi 1.6.0 atau lebih baru untuk mempertahankan centang saat memulihkan cadangan baru.

## Pasang dan pindahkan progres

Tempo mengikuti tema perangkat saat pertama dibuka. Anda juga bisa memilih tema di Pengaturan. [Lihat galeri tampilan terang dan gelap](docs/layar/README.md) dan [laporan desain serta pengujian](docs/android-redesign.md).

Di **Program → Buka panduan gerakan**, pilih salah satu dari delapan latihan kekuatan, tiga pemanasan, dan dua pendinginan. Geser model untuk memutar, cubit untuk memperbesar, atau ketuk tombol sudut pandang. Penggeser tahap gerakan tetap tersedia saat pengurangan animasi aktif. Semua model dan gambar tersimpan di APK.

Ekspor JSON sebelum memperbarui. Pasang APK di atas versi lama dengan identitas penandatangan yang sama agar progres privat tetap tersimpan.

1. Buka APK di ponsel. Jika Android meminta izin memasang aplikasi dari sumber tersebut, izinkan pemasangan untuk browser atau aplikasi pengelola berkas yang membuka APK.
2. Jika Anda sudah memakai Tempo versi web, buka **Pengaturan → Ekspor JSON** di web. Pindahkan file itu ke ponsel.
3. Di aplikasi Android, pilih **Pengaturan → Impor JSON**, pilih file, lalu ketuk **Pulihkan data**. Tempo mengganti data aplikasi setelah Anda menyetujui pemulihan.

## Simpan salinan JSON

Tempo menyimpan profil, pengaturan, centang latihan, catatan lari, tes ulang, sesi yang dilewati, penyesuaian jadwal, dan hasil race ke `tempo-progress.json` di penyimpanan privat aplikasi. Jadwal dan pencapaian dihitung dari data itu. Tempo menulis penggantian berkas secara atomik agar penulisan yang terputus tidak menimpa salinan sebelumnya.

Pilih **Pengaturan → Ekspor JSON** untuk menyimpan cadangan bertanggal lewat pemilih berkas Android. Simpan ke lokasi yang tetap bisa Anda akses, misalnya Download, atau penyedia penyimpanan pilihan Anda di pemilih berkas. Cadangan memiliki format yang sama dengan versi web. Kalender `.ics` dapat diekspor secara terpisah.

Mencopot aplikasi atau menghapus data aplikasi menghapus jurnal privat. Ekspor JSON sebelum melakukan keduanya. File hasil ekspor tersimpan di lokasi yang Anda pilih.

## Build dari kode sumber

Siapkan Node.js 22+, JDK 21, Android SDK Platform 36, dan Build Tools 36.0.0. Dari akar proyek, jalankan perintah berikut.

```sh
npm ci
npm test
npm run android:sync
cd android
./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug :app:assembleRelease :wear:lintDebug :wear:assembleDebug :wear:assembleRelease
```

Build debug berada di `android/app/build/outputs/apk/debug/app-debug.apk`. Build rilis awal berada di `android/app/build/outputs/apk/release/app-release-unsigned.apk` dan perlu ditandatangani. Android mengharuskan versi pembaruan menggunakan identitas penandatangan yang sama. Simpan keystore rilis Anda di lokasi privat dan di luar Git.

Untuk memasang build debug pada emulator atau perangkat yang sudah tersambung melalui ADB, jalankan `adb install -r app/build/outputs/apk/debug/app-debug.apk` dari folder `android`.

## Rilis dari GitHub Actions

Workflow **Uji dan build Android** menjalankan unit test, lint, serta build APK debug dan APK rilis pada perubahan `main`, pull request, dan tag versi. Pemeriksaan antarmuka dijalankan di Chromium dan emulator Android 15. Lihat artefak `layar-android-15` untuk memeriksa kedua tema. Unduh artefak `tempo-android-unsigned` dari build yang lulus untuk menandatangani APK dengan keystore Tempo. Buat draft GitHub Release untuk tag itu dan simpan APK bertanda tangan di akar cabang privat sementara `release-assets/vX.Y.Z` dengan nama `Tempo-Android-vX.Y.Z.apk`.

Jalankan workflow **Terbitkan APK Tempo** dengan tag versi dan ID build. Workflow mencocokkan tag dengan commit build, memverifikasi sertifikat dan isi APK terhadap artefak CI, lalu mengunggah APK dan menerbitkan draft sebagai release terbaru. Hapus cabang sementara setelah rilis berhasil. Penandatanganan dilakukan di lingkungan yang menyimpan keystore agar kunci tetap berada di luar repositori.

## Analisis lari dan GPS 1.7

Di Progres, Jurnal memakai minggu kalender Senin–Minggu. Target pribadi bersifat opsional. Beban latihan dihitung dengan metode session RPE (menit × RPE). Rekor memakai perkiraan waktu tercepat tanpa jeda untuk rute GPS atau waktu sesi utuh untuk catatan manual dan prediksi memakai rumus Riegel dari tes 5 km. Check-in tanpa catatan lari tidak menambah jarak.

Di Catat, pilih Mulai GPS dan izinkan lokasi akurat. Pilih Jeda lalu Gunakan rekaman, beri nama rute dan simpan lari. Sesi GPS dengan jarak minimal 100 m dapat menyimpan satu segmen tanpa jeda. Pilih rute tersimpan untuk mengikutinya di atas gambar lintasan offline. Buka detail rute untuk membandingkan waktu dengan riwayat pribadi. Pencocokan berdasarkan arah dan kedekatan titik GPS bersifat perkiraan. Rute tersimpan di jurnal lokal dan ikut diekspor dalam JSON. Simpan cadangan dengan aman karena memuat lokasi.

APK debug bernama Tempo Uji memakai ID aplikasi tersendiri. Gunakan ekspor dan impor JSON untuk menyalin latihan dari Tempo. Jangan memulihkan file yang memuat rute di Tempo 1.6 karena versi lama mengabaikan kolom baru.

## Tempo 1.8.0

APK rilis memakai ID id.tempo.halfmarathon.run dan sertifikat Tempo Run. Versi lama dan Tempo Uji memiliki penyimpanan terpisah. Ekspor JSON dari versi lama, lalu impor di Pengaturan Tempo 1.8.

Di Catat, pilih Buka peta jalan → Buat rute. Ketuk dua hingga delapan titik berurutan, hitung rute, beri nama, lalu pilih Simpan dan ikuti. Peta memakai OpenStreetMap dan perhitungan berjalan kaki memakai routing.openstreetmap.de. Kedua layanan membutuhkan internet. Peta hanya dimuat saat dibuka. Permintaan rute mengirim titik pilihan sesudah tombol Hitung rute ditekan. Atribusi data peta © OpenStreetMap contributors (https://www.openstreetmap.org/copyright). Peta memakai Leaflet, lihat public/leaflet-LICENSE.txt.

Pilih rute di Catat lalu mulai GPS. Lihat jarak dan arah belokan berikutnya saat layar Catat terbuka. Jika keluar lebih dari 35 m, panduan meminta kembali ke jalur. Rute dan instruksi tersimpan bisa dipakai offline. Belokan dari rekaman lama diperkirakan dari bentuk lintasan. Perekaman GPS tetap bisa berjalan saat layar terkunci, sementara panduan bersifat visual.

Di Progres → Peringkat teman, gunakan nama grup yang sama persis. Setiap orang membuat kode dari hasil satu pekan kalender (Senin–Minggu) dan bertukar kode secara manual. Kode berisi nama grup, nama samaran, ID acak pelari, tanggal Senin, total meter, waktu terbaik 5 dan 10 km, serta penanda demo. Kode dapat dibaca dan tidak memverifikasi keaslian hasil. Entri terbaru untuk pelari dan minggu yang sama menggantikan hasil sebelumnya. Data demo dipisahkan.

Untuk rilis tag vX.Y.Z, gunakan artefak tempo-android-unsigned. Jika kuota habis, job stage menaruh APK sementara di draf ci-ID_RUN. Unduh APK tersebut, tanda tangani secara lokal, lalu ikuti alur verifikasi rilis di atas. Hapus draf ci-ID_RUN setelah publikasi berhasil. Jangan menyimpan kunci privat di Git.

## Tempo Run 1.9.0

Buka Rekam → Pengaturan lari untuk memilih target, pengumuman setiap 500 m, 1 km atau 5 menit, virtual pacer serta interval lari dan jalan. Simpan pengaturan, lalu pilih Mulai GPS. Pengaturan ikut dicadangkan dalam JSON. Jurnal lama menggunakan nilai bawaan. Gunakan Jeda → Gunakan rekaman → Simpan lari untuk mengakhiri sesi.

- Audio Coach memakai suara bahasa Indonesia lokal di Android jika tersedia. Tanpa paket suara, petunjuk singkat Ogg yang dibuat dengan eSpeak NG diputar dari APK. Gunakan Coba suara untuk memeriksa volume media. Pengumuman angka dinamis membutuhkan suara Indonesia lokal. Belokan kiri, kanan, dan putar balik diperkirakan dari kedekatan GPS dengan belokan di rute yang dipilih sebelum mulai.
- Layanan GPS menangani jeda otomatis, audio, dan interval saat layar terkunci. Setelah kira-kira 10 detik diam dengan sinyal baik, waktu aktif berhenti. Diperlukan dua pembacaan yang menunjukkan gerakan menjauh untuk lanjut otomatis. Jeda manual selalu perlu tombol Lanjutkan. Waktu berjalan dan berlari termasuk dalam waktu aktif.
- Dashboard menampilkan pace terkini dari sekitar 30 detik terakhir pada bagian rekaman yang sama. Virtual pacer membandingkan waktu aktif dan jarak nyata dengan target konstan. Perkiraan finis memakai pace rata-rata setelah 30 meter. Ikon gembok mengunci tombol jeda di layar.
- ID aplikasi dan penandatangan tetap sama dengan 1.8.0. Alur rilis menguji pemasangan versi lama dan pembaruan APK bertanda tangan di Android 15 sebelum publikasi.

## Tempo Run 2.0.0

- Buka **Beranda → Latihan hari ini → Cek kesiapan**. Isi kualitas tidur, energi, dan kondisi tubuh. Tempo mempertimbangkan jawaban serta catatan lari tujuh hari terakhir.
- Pelatih harian menyarankan tetap sesuai jadwal, berlatih ringan, atau beristirahat. Jika ditawarkan, pilih lari santai untuk mengurangi jarak sekitar 20% dan mengganti bagian cepat dengan lari-jalan. Sesi istirahat ditandai dilewati. Perubahan bisa dibatalkan dari Beranda → Latihan hari ini sebelum sesi selesai.
- **Rekam → Simpan lari** menampilkan evaluasi pace, usaha, selisih dari jarak rencana jika ada, dan saran pemulihan. Buka catatan lama untuk meninjau kembali.
- Riwayat cek harian dan penyesuaian disimpan di perangkat dan ikut cadangan JSON. Cadangan 1.9.0 tetap dapat dibaca.

Ekspor JSON sebelum memperbarui. Pasang APK di atas Tempo Run 1.9.0 tanpa mencopot aplikasi. Pengguna Tempo Uji dapat memindahkan data melalui ekspor dan impor JSON.

Saran memakai aturan lokal. Jika nyeri menetap atau memburuk, periksakan diri ke tenaga kesehatan.

## Tempo Run 2.1.0

Buka **Beranda → Latihan hari ini → Menuju lomba → Strategi lomba**. Atur target finis dan total jeda, lalu pilih pace merata atau 5 km awal lebih santai. Tempo menghitung waktu kumulatif di km 5, 10, 15, 20 dan finis, termasuk empat jeda. Cadangan waktu dihitung dari batas finis pada profil.

Saat berhenti di tempat aman, gunakan **Cek waktu di lintasan**. Masukkan waktu sejak start, termasuk jeda. Tempo menampilkan selisih dan pace yang dibutuhkan untuk finis sebelum batas waktu. Periksa aturan tiap pos dari panitia.

Strategi tersimpan di perangkat dan masuk cadangan JSON. Mengganti tanggal lomba menghapus strategi lomba lama. Pengaturan GPS dan virtual pacer tetap terpisah.

## Tempo 2.2.0 dan Health Connect

Lihat [petunjuk Samsung Health](docs/releases/v2.2.0.md). Pada 2.2 izin baca Health Connect diminta saat pengguna memilih Hubungkan. Aktivitas lari luar ruangan dan treadmill dimuat dari 30 hari terakhir. Sesi dipilih satu per satu. Paket sumber dan ID sesi ikut cadangan. Hapus salinan di Catat melalui riwayat, atau cabut akses melalui Health Connect. Impor memakai data yang ditulis aplikasi sumber dan tersedia di perangkat. Untuk distribusi di Play Store, lengkapi deklarasi izin kesehatan dan tautan kebijakan privasi di Play Console.

## Tempo Run 2.4 dan pengembangan berikutnya

Lihat [panduan peta pribadi](docs/tempo-personal.md) untuk peta offline, GPX, pembanding waktu dan elevasi.

Repositori utama adalah [halfmarathon-android](https://github.com/rafaelvitoadrian/halfmarathon-android). GitHub Actions menjalankan tes web, tes Android, pemeriksaan aksesibilitas, build APK dan pengujian emulator melalui android.yml. Pengembangan v3 memakai cabang develop/v3.0.0. Penerbitan APK stabil tetap dilakukan terpisah lewat android-release.yml setelah semua pemeriksaan rilis lulus. Lihat panduan penandatanganan di atas.
