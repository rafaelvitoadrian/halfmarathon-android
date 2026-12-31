# Persiapan App Store Connect

Ini draf pengajuan untuk pemilik aplikasi. Gunakan setelah uji perangkat sungguhan dan penyiapan akun. Paket GitHub dapat dicoba lebih dahulu dari Xcode.

## Draf halaman toko

| Kolom | Usulan |
|---|---|
| Nama | Tempo · Jurnal Lari |
| Subjudul | Pantau pace dan jarak lari |
| Bahasa | Bahasa Indonesia |
| Kategori | Kesehatan & Kebugaran |
| Kata kunci | olahraga,latihan,interval,jalan,treadmill,5k,10k,half marathon,berlari |
| Teks promosi | Siapkan target sebelum keluar rumah. Ikuti interval lari dan jalan di jam, lalu lihat jarak tujuh hari terakhir di iPhone. |

### Deskripsi

Berapa jauh kamu berlari minggu ini? Buka Tempo untuk melihat catatan tujuh hari terakhir, memeriksa pace, dan memilih target berikutnya.

Pilih lari bebas, 3 km, 5 km, 10 km atau half marathon. Tentukan pace dan interval lari-jalan. Untuk half marathon, masukkan batas waktu finis agar kamu bisa membandingkan perkiraan waktu dengan target saat berlari di jam.

Rekam lari di luar ruangan dengan GPS iPhone atau gunakan Apple Watch untuk lari di luar ruangan dan treadmill. Di jam, kamu bisa menjeda sesi, mengikuti getaran interval, dan melihat detak jantung saat data sensor tersedia.

Jurnal tersimpan di perangkat. Kamu bisa mencatat sesi secara manual, memasukkan kode hasil dari jam, dan mengekspor cadangan JSON untuk disimpan sendiri. Tempo tidak membutuhkan akun. Apple Health dan akses lokasi mengikuti izin yang kamu berikan.

## Untuk penguji TestFlight

Mulai dengan satu rekaman pada satu perangkat. Uji perubahan target dari iPhone, transfer hasil dari jam saat tersambung kembali, dan tampilan metrik langsung. Periksa apakah jeda dikecualikan dari waktu aktif. Ekspor JSON dan gabungkan kembali. Jumlah sesi semestinya tidak berubah. Ikuti [daftar pemeriksaan](uji-perangkat.md) dan laporkan langkah yang gagal beserta model perangkat serta versi sistem. Jangan mengirim jurnal pribadi.

## Catatan untuk peninjau

Tidak ada login atau pembelian. **Riwayat** di iPhone dapat digunakan tanpa jam melalui pencatatan manual. Lokasi latar di iPhone diperlukan untuk menghitung jarak lari ketika layar terkunci. Mulai melalui **Hari ini → Mulai GPS iPhone**. Hentikan dari layar rekaman. Koordinat iPhone tidak disimpan.

Pasangkan Apple Watch untuk menguji perekaman di jam. Berikan izin yang diminta oleh Apple Health. Pilih **Atur lari** untuk mengubah pilihan treadmill atau penyimpanan rute. Mulai latihan di jam. Akhiri dengan **Akhiri lari → Simpan hasil**. Ringkasan muncul di **Riwayat** pada jam. Hanya jam yang menulis latihan ke Apple Health.

## Sebelum dikirim

- [ ] Buktikan pengiriman otomatis dua arah pada simulator dan pasangan perangkat fisik. Periksa pemulihan setelah terputus dan tidak adanya sesi ganda. Selesaikan seluruh [uji perangkat](uji-perangkat.md).
- [ ] Pastikan pemilik sudah bergabung dengan [Apple Developer Program](https://developer.apple.com/programs/enroll/). Pastikan nama toko dan kedua Bundle ID tersedia untuk tim yang sama. Ikuti [panduan penandatanganan](../../watchOS/TestFlight.md) dan simpan kredensial hanya di GitHub Secrets.
- [ ] Tinjau [privasi](privasi.md) dan [bantuan](bantuan.md) untuk versi yang diajukan. Periksa tautan publik tanpa login, kontak pengembang, hak konten, kategori usia, deklarasi privasi dan kepatuhan ekspor bersama pemilik akun. Verifikasi kembali perilaku aplikasi dan SDK setiap kali versi berubah.
- [ ] Siapkan tangkapan layar ukuran yang diminta App Store Connect untuk iPhone dan Apple Watch dari build final tanpa data pribadi. Gunakan gambar autentik yang menunjukkan fitur yang sudah lulus pengujian.
- [ ] Jalankan alur rilis TestFlight. Pastikan build selesai diproses dan dapat dipasang dari TestFlight pada kedua perangkat. Verifikasi izin serta transfer jurnal pada build distribusi itu sendiri.
- [ ] Di App Store Connect, pilih build yang sudah diuji, lengkapi metadata dan kirim ke App Review. Periksa hasil peninjauan dan status ketersediaan publik sebelum mengumumkan rilis.

Lihat [panduan pengajuan Apple](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app/) untuk langkah peninjauan terkini.
