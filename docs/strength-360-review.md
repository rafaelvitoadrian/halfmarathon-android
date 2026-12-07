# Pemeriksaan panduan kekuatan 360°

Lingkup: model Blender, viewer kekuatan, kontrolnya, dan overflow halaman Program pada lebar 320 px. Arah desain mengikuti `DESIGN.md` dan brief Tempo. Aset model diminta pengguna secara eksplisit.

- PASS R-02, R-15, R-16, R-36, R-38: kontrol dan petunjuk berbahasa Indonesia, menyebut tindakan yang tersedia; tanpa klaim performa atau sertifikasi.
- PASS R-03, R-34: Playwright memeriksa lebar 320, 412, 768, dan 1280 px pada dua tema; tidak ada overflow horizontal. Semua tombol panduan yang terlihat setidaknya 44 px.
- PASS R-23, R-37: lima aset dibuat dengan Blender sesuai permintaan; warna, susunan, dan tujuan animasi tercatat di `DESIGN.md`.
- PASS R-25: kontras teks utama terhadap latar 14,45:1 (terang) dan 15,39:1 (gelap); teks sekunder 5,08:1 dan 8,96:1, dihitung dari token warna CSS.
- PASS R-26, R-32, R-35, R-39: tes browser mengoperasikan lima pilihan latihan, keempat sudut/reset, drag kamera, jeda/putar, kecepatan, tahap gerakan, Enter, Escape, dan buka ulang. Focus menggunakan outline yang sudah ada; semua input memiliki label.
- PASS R-27: loading shimmer, gambar pose dan petunjuk saat model gagal, serta tombol coba lagi yang diuji dengan permintaan GLB diblokir. Pilihan latihan kosong tidak membuat viewer tanpa sumber.
- PASS R-33: perubahan berada di sumber komponen/CSS; generator Blender menghasilkan aset biner, bukan patch antarmuka saat runtime.
- PASS R-40: ruang model memakai aspect ratio 4:3, renderer diimpor saat panduan dibuka, GLB serta JavaScript diprecache. Semua model berhasil pertama kali dibuka saat browser offline.
- PASS R-01, R-04, R-06, R-07, R-08, R-09, R-10, R-12, R-13, R-14, R-19, R-22: tidak menambah dekorasi, ikon, atau font; model menjelaskan posisi tubuh dan animasi dapat dijeda. Mode minim gerak menghentikan pemutaran otomatis, tetapi tetap memungkinkan inspeksi pose.
- PASS liveliness, C-1 sampai C-5, R-05, R-11, R-20, R-21, R-29, R-30, R-31: ENERGY 2 / RHYTHM 2 / MOTION 2; model menjadi fokus, pakaian koral mengikuti Tempo, petunjuk berpindah ke bawah pada layar sempit. Kelima pose diperiksa secara visual dari samping, termasuk perbaikan kaki glute bridge.

Validasi: `npm test` (19 lulus), `npm run build`, dan tiga skenario Playwright (offline/kontrol, reduced motion/layout/keyboard, kegagalan/retry). Tes browser menggunakan Chromium dengan WebGL software; hasilnya bukan uji perangkat fisik Galaxy S24 Ultra.

Blok di luar perubahan ini: dashboard, pencatatan lari, progres JSON, profil, dan kalkulator tidak diubah. Unit test domain tetap dijalankan.
