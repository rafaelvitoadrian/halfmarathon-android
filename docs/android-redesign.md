# Tempo untuk Android

Tempo membantu pelari pemula berlatih dari 5 km ke 21,1 km. Data latihan, konfigurasi dan tes tersimpan di perangkat. Pengguna bisa mencoba program Raka, menyusun program pribadi, atau memulihkan cadangan. Aplikasi memakai React dan Capacitor dengan tujuh rute lama dan satu rute sambutan baru.

## Ringkasan pengujian

[Build dan uji versi 1.5.0](https://github.com/rafaelvitoadrian/halfmarathon-android/actions/runs/49061097528) · [Pemeriksaan tanda tangan dan publikasi](https://github.com/rafaelvitoadrian/halfmarathon-android/actions/runs/49061735775)

Delapan rute memakai tema langit siang dan malam. Tampilan mengikuti Android kecuali pengguna memilih tema manual. Pembaruan mempertahankan React, Capacitor, berkas jurnal JSON dan kompatibilitas cadangan lama. Dua perbaikan dari uji emulator menangani pemasangan baru tanpa jurnal dan perbedaan tema antara Android dengan WebView.

| Pemeriksaan | Hasil |
|---|---|
| Pengujian otomatis | 32 tes TypeScript, 2 tes unit Android dan 8 skenario Playwright lulus. Build debug dan rilis berhasil. |
| Android 15 AOSP | 21 tampilan per tema pada APK debug. Skrip memeriksa aktivasi lapisan AGSL, lebar halaman, tombol Kembali pada dialog dan formulir, serta berkas jurnal yang tersimpan di perangkat. |
| Gerakan | 13 animasi diputar tanpa jaringan di Chromium dengan WebGL. Kamera, kecepatan, penggeser dan pemulihan sesudah kegagalan turut diuji. Pemutaran model 3D membuat koneksi emulator dengan GPU perangkat lunak terputus saat uji awal. Pada pengujian emulator yang lulus, skrip sengaja memblokir modul 3D untuk memeriksa gambar cadangan. APK tetap memuat semua model. |
| Aksesibilitas | Pemindaian otomatis terhadap lima halaman utama dalam dua tema tidak menemukan pelanggaran. Pengujian ukuran layar tambahan memakai lebar 320, 412 dan 892 piksel di Chromium. |
| Penyimpanan | Simulasi integrasi Android mencakup ekspor, impor, pembatalan, berkas tidak valid dan percobaan ulang sesudah gagal tulis. |
| Android lint | 0 galat dan 12 peringatan pada konfigurasi Gradle, manifes, sumber daya dan ikon. |

Pengujian belum mencakup Galaxy S24 Ultra fisik, pemutaran 3D pada GPU ponsel, pemilih berkas Samsung atau Android di bawah versi 13. Efek kaca statis bisa dilihat di peramban. Sebelum memperbarui aplikasi, ekspor cadangan JSON dan pasang APK tanpa mencopot versi sebelumnya.

## Cakupan versi 1.5.0

Semua bagian di bawah memakai desain baru. Tanda centang menyatakan cakupan implementasi. Uji pada emulator dan pemeriksaan tambahan di peramban dicatat terpisah di galeri. Pemilih berkas, kalender, papan ketik dan izin pemasangan APK mengikuti tampilan Android.

[Lihat galeri terang dan gelap](layar/README.md)

- [x] Peluncuran Android, ikon sistem, pembacaan jurnal, pemulihan data lokal, peringatan gagal baca atau tulis, rute tak dikenal.
- [x] Sambutan baru, pilihan membuat program atau melihat contoh, pengguna lama langsung masuk.
- [x] Onboarding 1, nama, waktu 5 km, penjelasan kesehatan, validasi.
- [x] Onboarding 2, tanggal lomba opsional, tanggal mulai otomatis atau manual, COT, peringatan kurang dari 16 minggu, tanggal tidak valid.
- [x] Onboarding 3, tiga atau empat hari, pilihan hari lari jauh, peringatan penggantian program, kembali.
- [x] Penyusunan program, indikator memuat, masuk ke Hari Ini.
- [x] Kerangka aplikasi, lima tab, profil, tema, penanda demo, navigasi lebar, peralihan halaman, tautan langsung, Back, rotasi, area aman.
- [x] Hari Ini, mode demo dan pribadi, sebelum mulai, lari, kekuatan, istirahat, sudah selesai, hari lomba dan setelah lomba. Ringkasan, kalender, target, program contoh.
- [x] Hari Ini, peringatan durasi, nyeri, tawaran ulang minggu atau mundur dua minggu dan pilihan nanti.
- [x] Dialog panduan sesi dari Hari Ini, detail tiap jenis lari dan tes.
- [x] Program, semua minggu, filter empat fase termasuk fase tidak tersedia, minggu terbuka atau tertutup, berjalan, kosong, pemulihan dan volume dikurangi.
- [x] Detail sesi, rencana, selesai, edit, lewati, batalkan lewati, latihan opsional dan lomba.
- [x] Dialog pustaka gerakan 360° dan dialog kekuatan dari sesi terpilih.
- [x] Delapan latihan kekuatan, tiga pemanasan, dua pendinginan. Terjadwal atau tambahan, instruksi, poster, memuat, gagal, ulangi, putar, jeda, sudut, perbesar, kecepatan, geser waktu, gerak terbatas.
- [x] Catat, lari mandiri, sesi terjadwal, edit, tes ulang 5 km, pemilih sesi dan tanggal, pace, usaha, nyeri, nonstop dan catatan.
- [x] Catat, riwayat kosong atau terisi, validasi jarak, waktu dan tanggal, menyimpan, berhasil, gagal dan coba lagi.
- [x] Progres, kerangka pemuatan, total, rekor, tren prediksi dan batas waktu, grafik jarak dan pace dengan penjelasan saat disentuh, data kosong, tes pertama atau ulang.
- [x] Pencapaian terkunci dan terbuka, dialog pratinjau serta perayaan sesi, rekor, minggu penuh, fase, beberapa pencapaian sekaligus dan finis.
- [x] Pengaturan, profil, tampilan, pengurangan animasi, buat program baru.
- [x] Cadangan dan kalender, pemilih berkas Android untuk JSON dan ICS, batal, sibuk, sukses, gagal, berkas tidak valid dan melebihi batas.
- [x] Dialog konfirmasi pemulihan, nama, jumlah catatan, batal, pulihkan, galat tulis dan coba lagi.
- [x] Konfigurasi, profil, tanggal, frekuensi, hari lari dan kekuatan. Lima kelompok lipat untuk volume, fase, interval, zona pace, kekuatan termasuk gerakan dan animasi. Validasi, nilai awal, simpan dan galat.
- [x] Kalkulator, menu waktu finis atau pace, masukan, hasil dan validasi.
- [x] Lomba, hitung mundur, hari lomba, sudah finis dan kembali ke progres.
- [x] Dialog waktu finis, waktu tidak valid, menyimpan, gagal dan berhasil.

Panduan gerakan terbuka sebagai panel dari bawah di ponsel dan dialog di layar lebar. Menu pilihan memakai select, input tanggal, radio, daftar lipat dan tombol filter. Kalender dan pemilih dokumen dikelola sistem. Promosi pemasangan PWA hanya tampil di web.

## Arah visual

Dari [rekaman 18 detik dan layar sambutan Wabi di Appllama](https://appllama.io/apps/6747768928/wabi-ai-assistant-for-anyone), benda kecil melayang dari satu titik, sementara judul dan tindakan tetap mudah dibaca. Tempo memakai sepatu sebagai pusat, dengan benda yang ditemui pelari sepanjang latihan. Tidak ada alur login. Dari [galeri sambutan Appllama](https://appllama.io/flows/welcome-screen), ClearWave memisahkan ilustrasi dan ajakan utama, New Scientist memberi tempat untuk tindakan kedua. Dari tampilan publik Nike Run Club, jarak utama tampil lebih menonjol daripada data pendukung. Referensi tidak dibundel. Akses privat MCP Appllama memerlukan otorisasi terpisah.

## Sistem tampilan Android

| Peran | Siang | Malam |
|---|---|---|
| Latar | Langit #A4D5FF ke #F2F9FF, awan | Antariksa #060B19 ke #10182B, bintang |
| Teks dan tombol utama | #10151D | #FAFCFF |
| Teks kedua | #35475C | #C0CCDF |
| Permukaan baca | #FAFCFF | #151E30 |
| Teks pada tombol | #FFFFFF | #0A1020 |
| Aksen sepatu dan penanda | #DE4826 | #FF7952 |

- Manrope lokal, angka tabular untuk jarak dan jam. Judul besar 36–42 dengan tinggi baris 1,08, subjudul 22, badan dan tombol 16, keterangan 14. Teks dapat membungkus.
- Jarak kelipatan 4, tepi 24, kontrol minimal 48, tindakan utama 60. Radius kolom 16, panel 24, tombol kapsul. Gunakan satu keluarga ikon dan objek olahraga 3D tanpa merek.
- Posisi, urutan baca dan gerak sama di kedua tema. Gunakan warna sistem saat memulai, pergantian 200 ms, tekan 150 ms, halaman 250 ms, masuk 360 ms. Gerak berulang hanya transform dan opacity, hormati pengurangan gerak.
- Kaca pada fokus ilustrasi, navigasi dan tepi tombol utama. Android 13 ke atas memakai RuntimeShader pada gambar latar di bawah ilustrasi sambutan dan bilah navigasi. Tombol memakai pantulan statis. Jangan membiaskan teks. Perangkat lama mendapat rim transparan dan sorotan statis.
- Area aman mengikuti jendela. Tombol bawah tetap dapat dijangkau saat font membesar. Back menutup dialog lebih dahulu. Selesai onboarding mengganti rute agar Back tidak membuka formulir yang sudah dikirim.
