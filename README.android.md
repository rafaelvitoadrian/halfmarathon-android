# Tempo untuk Android

APK Tempo memuat seluruh aplikasi di perangkat. Jadwal latihan, animasi kekuatan, pengaturan, dan grafik dapat dibuka tanpa jaringan. Paket menggunakan ID `id.tempo.halfmarathon` dengan Android minimum 8.0 (API 26), sehingga mencakup Android 14 dan yang lebih baru pada Galaxy S24 Ultra.

## Pasang dan pindahkan progres

Versi 1.2.0 menambahkan lima model Blender animasi yang dapat diputar 360° tanpa jaringan. Buka Program → Lihat gerakan, geser model atau gunakan tombol sudut pandang. Cubit untuk zoom. Penggeser tahap gerakan tetap dapat digunakan saat mode minim gerak aktif. Aset GLB dan renderer berada di APK; tidak menggunakan CDN.

Pasang APK pembaruan di atas versi lama dengan identitas penandatangan yang sama untuk mempertahankan progres privat. Uji otomatis mencakup Chromium WebGL, unit test Android, dan lint; belum merupakan uji pada Galaxy S24 Ultra fisik.

1. Buka APK di ponsel. Jika Android meminta izin memasang aplikasi dari sumber tersebut, izinkan pemasangan untuk browser atau aplikasi pengelola berkas yang membuka APK.
2. Jika Anda sudah memakai Tempo versi web, buka **Pengaturan → Ekspor JSON** di web. Pindahkan file itu ke ponsel.
3. Di aplikasi Android, pilih **Pengaturan → Impor JSON**, pilih file, lalu ketuk **Pulihkan data**. Tempo mengganti data aplikasi setelah Anda menyetujui pemulihan.

## Simpan salinan JSON

Tempo menyimpan profil, pengaturan, catatan lari, tes ulang, sesi yang dilewati, penyesuaian jadwal, dan hasil race ke `tempo-progress.json` di penyimpanan privat aplikasi. Jadwal dan pencapaian dihitung dari data itu. Tempo menulis penggantian berkas secara atomik agar penulisan yang terputus tidak menimpa salinan sebelumnya.

Pilih **Pengaturan → Ekspor JSON** untuk menyimpan cadangan bertanggal lewat pemilih berkas Android. Simpan ke lokasi yang tetap bisa Anda akses, misalnya Download, atau penyedia penyimpanan pilihan Anda di pemilih berkas. Cadangan memiliki format yang sama dengan versi web. Kalender `.ics` dapat diekspor secara terpisah.

Mencopot aplikasi atau menghapus data aplikasi menghapus jurnal privat. Ekspor JSON sebelum melakukan keduanya. File hasil ekspor tersimpan di lokasi yang Anda pilih.

## Build dari kode sumber

Siapkan Node.js 22+, JDK 21, Android SDK Platform 36, dan Build Tools 36.0.0. Dari akar proyek, jalankan perintah berikut.

```sh
npm ci
npm test
npm run android:sync
cd android
./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug :app:assembleRelease
```

Build debug berada di `android/app/build/outputs/apk/debug/app-debug.apk`. Build rilis awal berada di `android/app/build/outputs/apk/release/app-release-unsigned.apk` dan perlu ditandatangani. Android mengharuskan versi pembaruan menggunakan identitas penandatangan yang sama. Simpan keystore rilis Anda di lokasi privat dan di luar Git.

Untuk memasang build debug pada emulator atau perangkat yang sudah tersambung melalui ADB, jalankan `adb install -r app/build/outputs/apk/debug/app-debug.apk` dari folder `android`.

## Rilis dari GitHub Actions

Workflow **Uji dan build Android** menjalankan unit test, lint, serta build APK debug dan APK rilis pada perubahan `main`, pull request, dan tag versi. Unduh artefak `tempo-android-unsigned` dari build yang lulus untuk menandatangani APK dengan keystore Tempo. Buat draft GitHub Release untuk tag itu dan simpan APK bertanda tangan di akar cabang privat sementara `release-assets/vX.Y.Z` dengan nama `Tempo-Android-vX.Y.Z.apk`.

Jalankan workflow **Terbitkan APK Tempo** dengan tag versi dan ID build. Workflow mencocokkan tag dengan commit build, memverifikasi sertifikat dan isi APK terhadap artefak CI, lalu mengunggah APK dan menerbitkan draft sebagai release terbaru. Hapus cabang sementara setelah rilis berhasil. Penandatanganan dilakukan di lingkungan yang menyimpan keystore agar kunci tetap berada di luar repositori.
