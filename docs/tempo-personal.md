# Peta dan analisis pribadi di Tempo 2.4.0

## Penggunaan

Buka **Peta → Frekuensi** untuk melihat area yang sering dilalui. Pilih 7, 30, 90 hari, atau semua waktu. Peta menggambar hingga 100 rekaman GPS terbaru dalam periode itu. Satu rekaman menambah satu kunjungan di tiap sel yang dilewati. Sel diperbesar secara otomatis untuk membatasi beban tampilan. Jejak pada daftar aktivitas tetap bisa dibuka satu per satu.

Buka **Peta → Impor GPX**, cek jalur dan namanya, lalu tekan **Simpan rute**. Dari **Rute saya**, pilih **Ikuti rute** untuk menyiapkan panduan di **Rekam**. Tinjau jalur sebelum lari. Arahan GPX hanya perkiraan dari bentuk jalur. Ketika ada jeda, jarak dan garis di antara dua segmen tidak dihitung. Kapasitas jurnal hingga 50 rute. Satu file GPX dapat memuat satu rute atau satu lintasan dengan beberapa segmen, maksimal 5 MB, 18.000 titik dan 150 km.

Cari sesi di **Aktivitas** melalui nama rute, catatan, atau tanggal dalam format YYYY-MM-DD. Pilih satu sesi GPS lalu geser penanda untuk melihat waktu aktif dan jarak. Ketuk batang kilometer untuk menemukan lokasinya. Analisis ritme membagi lintasan tepat di setengah jarak dengan interpolasi waktu aktif GPS. Grafik kilometer hanya menghitung kilometer penuh. Sesi manual dan impor ringkasan dari Health Connect tidak memiliki lintasan.

Untuk membandingkan dua sesi, Tempo mencari jarak GPS setidaknya 300 m, selisih panjang maksimal 5%, serta titik awal dan akhir masing-masing dalam 70 m. Minimal 36 dari 41 sampel berurutan harus berada dalam 55 m dari pasangannya. Ini perkiraan, terutama untuk jalur yang sejajar. Tempo membandingkan pace rata-rata sesi dengan sesi tercepat lainnya yang cocok.

Di ponsel, **Program** tersedia di halaman **Beranda → Latihan hari ini**. Ketuk ikon roda gigi untuk membuka **Pengaturan**.

## Peta tanpa koneksi

Di **Peta → Siapkan rute → Peta offline**, pilih salah satu cara berikut.

- **Impor peta .osm** membaca file XML yang diekspor dari OpenStreetMap. Pilih area kecil dengan data jalan. Berkas .pbf, .zip, dan gambar tidak didukung.
- **Unduh area awal rute** meminta data jalan melalui Overpass. Untuk memilih awal rute tertentu, buka **Rute saya** dan pilih rute sebelum mengunduh. Di tab Jejak atau Frekuensi, acuan adalah aktivitas GPS terbaru yang tampil. Tombol unduhan hanya muncul jika ada titik awal asli.

Periksa pratinjau, beri nama dan tekan **Simpan area**. Hingga tiga area bisa masuk ke cadangan JSON. Batas per area 8 MB data masukan, 5.000 objek dan 30.000 titik. Objek meliputi jalan, jalur pejalan kaki, serta taman dan perairan berbentuk poligon sederhana. Ketuk jalan untuk melihat namanya bila tersedia. Tekan nama area untuk membuka peta tersimpan, atau **Hapus peta** untuk menghapus area tanpa mengubah rekaman.

Saat lari, pilih **Rekam → Buka peta offline**. Peta menampilkan jalur panduan dan penanda GPS jika ada. Perhitungan rute jalan baru masih membutuhkan internet. Area yang disimpan mungkin hanya mencakup bagian awal perjalanan. Periksa cakupan sebelum berangkat. Data © [kontributor OpenStreetMap](https://www.openstreetmap.org/copyright), berlisensi ODbL.

## Perbandingan dan elevasi

- **Cari rute sesuai jarak** mengurutkan hingga tiga hasil menurut selisih jarak. Rute dengan selisih lebih dari 25% atau 200 m, mana yang lebih besar, disaring. Pilihan **Finis dekat titik awal** memakai batas 10% jarak hingga 100 m. Periksa kondisi jalan dan akses pejalan kaki secara mandiri.
- **Lawan waktu sendiri** muncul saat mengikuti rekaman GPS terdahulu yang memiliki data waktu. Selisih menggunakan waktu aktif ketika melewati posisi yang sebanding di jalur. Perbandingan dijeda saat GPS tidak tersedia atau posisi terdeteksi keluar dari rute. Pada rute yang berpotongan, pencocokan bisa kurang akurat.
- Di **Aktivitas**, pilih lari GPS dengan rute serupa lalu geser penanda untuk membandingkan waktu di persentase jarak yang sama. Buka **Waktu terbaik sesi ini** untuk melihat estimasi waktu potongan tanpa jeda mulai dari 400 meter.
- **Profil elevasi** memakai data GPX atau sampel ketinggian Android dengan estimasi akurasi vertikal maksimum 10 m. Grafik memakai median tiga titik dan menghitung perubahan kumulatif minimal 3 m untuk meredam derau. Tinggi GPS Android mengacu ke elipsoid dan bisa berbeda dari ketinggian terhadap permukaan laut. Rekaman lama tanpa informasi ketinggian tetap dapat dibaca. Data contoh hanya ilustrasi.

## Privasi

- Riwayat dan analisis tersimpan di perangkat. Jejak demo hanya untuk ilustrasi dan tidak ikut disimpan sebagai GPS asli.
- Jejak, frekuensi, dan pembacaan GPX berjalan tanpa jaringan. Peta jalan bersifat opsional. Saat diaktifkan, OpenStreetMap menerima permintaan ubin area yang dilihat dan alamat IP. Perencana jalan mengirim koordinat pilihan ke layanan OSRM di routing.openstreetmap.de saat menghitung rute.
- Saat memilih unduhan area, layanan overpass-api.de menerima alamat IP dan batas kotak 0,02° × 0,02° yang pusatnya dibulatkan ke grid 0,01°. Area bisa mengungkap perkiraan lokasi. Impor file .osm dapat digunakan sepenuhnya offline.
- Ekspor GPX menyertakan koordinat dan elevasi bila tersedia, tanpa waktu, nama, atau catatan. Secara bawaan, titik dalam radius 200 m dari kedua ujung dihilangkan, termasuk saat melintas kembali. Pilihan lain adalah 500 m atau lintasan lengkap. Pemotongan tidak menjamin lokasi pribadi tak bisa ditebak.
- Cadangan JSON tetap menyertakan seluruh GPS asli, peta offline, dan data latihan. Simpan secara pribadi. Cadangan dapat dipulihkan lewat Pengaturan.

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
