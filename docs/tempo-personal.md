# Peta dan analisis pribadi di Tempo 2.3.0-preview

## Penggunaan

Buka **Peta → Frekuensi** untuk melihat area yang sering dilalui. Pilih 7, 30, 90 hari, atau semua waktu. Peta menggambar hingga 100 rekaman GPS terbaru dalam periode itu. Satu rekaman menambah satu kunjungan di tiap sel yang dilewati. Sel diperbesar secara otomatis untuk membatasi beban tampilan. Jejak pada daftar aktivitas tetap bisa dibuka satu per satu.

Buka **Peta → Impor GPX**, cek jalur dan namanya, lalu tekan **Simpan rute**. Dari **Rute saya**, pilih **Ikuti rute** untuk menyiapkan panduan di **Rekam**. Tinjau jalur sebelum lari. Arahan GPX hanya perkiraan dari bentuk jalur. Ketika ada jeda, jarak dan garis di antara dua segmen tidak dihitung. Kapasitas jurnal hingga 50 rute. Satu file GPX dapat memuat satu rute atau satu lintasan dengan beberapa segmen, maksimal 5 MB, 18.000 titik dan 150 km.

Cari sesi di **Aktivitas** melalui nama rute, catatan, atau tanggal dalam format YYYY-MM-DD. Pilih satu sesi GPS lalu geser penanda untuk melihat waktu aktif dan jarak. Ketuk batang kilometer untuk menemukan lokasinya. Analisis ritme membagi lintasan tepat di setengah jarak dengan interpolasi waktu aktif GPS. Grafik kilometer hanya menghitung kilometer penuh. Sesi manual dan impor ringkasan dari Health Connect tidak memiliki lintasan.

Untuk membandingkan dua sesi, Tempo mencari jarak GPS setidaknya 300 m, selisih panjang maksimal 5%, serta titik awal dan akhir masing-masing dalam 70 m. Minimal 36 dari 41 sampel berurutan harus berada dalam 55 m dari pasangannya. Ini perkiraan, terutama untuk jalur yang sejajar. Tempo membandingkan pace rata-rata sesi dengan sesi tercepat lainnya yang cocok.

Di ponsel, **Program** tersedia di halaman **Hari Ini**. Ketuk avatar untuk membuka **Pengaturan**.

## Privasi

- Riwayat dan analisis tersimpan di perangkat. Jejak demo hanya untuk ilustrasi dan tidak ikut disimpan sebagai GPS asli.
- Jejak, frekuensi, dan pembacaan GPX berjalan tanpa jaringan. Peta jalan bersifat opsional. Saat diaktifkan, OpenStreetMap menerima permintaan ubin area yang dilihat dan alamat IP. Perencana jalan mengirim koordinat pilihan ke layanan OSRM di routing.openstreetmap.de saat menghitung rute.
- Ekspor GPX menyertakan koordinat tanpa waktu, nama, atau catatan. Secara bawaan, titik dalam radius 200 m dari kedua ujung dihilangkan, termasuk saat melintas kembali. Pilihan lain adalah 500 m atau lintasan lengkap. Pemotongan tidak menjamin lokasi pribadi tak bisa ditebak.
- Cadangan JSON tetap menyertakan seluruh GPS asli dan data latihan. Simpan secara pribadi. Cadangan dapat dipulihkan lewat Pengaturan.

## Uji

Gunakan Node.js 22 atau lebih baru. Jalankan perintah berikut setelah npm ci.

```sh
npm test
npm run android:sync
npx playwright test
cd android
./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug :app:assembleRelease
```

Playwright memakai Chromium dan simulasi antarmuka Capacitor. Sebelum distribusi stabil, periksa pemilih dokumen Android, pelacakan di latar belakang, panduan suara dan penggunaan baterai pada perangkat sebenarnya. APK debug memakai paket terpisah berakhiran .preview.
