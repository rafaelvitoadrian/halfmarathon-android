# Peragaan latihan kekuatan Tempo

Katalog kini berisi 12 model: tujuh kekuatan, tiga pemanasan dinamis, dan dua peregangan setelah lari. Pemanasan diawali jalan 3–5 menit; setelah lari jalan santai 5–10 menit sebelum peregangan opsional. Keseimbangan dan peregangan memperagakan posisi tahan dengan gerakan napas kecil; durasi tahan mengikuti petunjuk, bukan panjang loop video.

Gerakan baru: `hip-abduction`, `single-leg-balance`, `march`, `leg-swing`, `ankle-rock`, `calf-stretch`, `quad-stretch`. Semuanya diekspor sebagai GLB dan gambar WebP lewat opsi `--models` dan `--still`. Skrip render video lama tetap untuk lima gerakan awal.

`tempo-strength.blend` berisi lima scene yang dapat dibuka di Blender. Karakter, kamera, dan posisi anggota tubuh dapat diubah lewat `strength.py`. Masing-masing video berulang selama tiga detik. Untuk plank, karakter mempertahankan posisi dan hanya bergerak sedikit saat bernapas.

Gunakan Blender 4.3 dan FFmpeg dengan encoder libx264, libvpx-vp9, serta libwebp. Jalankan perintah di bawah untuk merender ulang aset yang dipakai aplikasi.

```sh
blender/render-strength.sh /path/ke/folder-render
```

Folder render menyimpan proyek Blender, frame PNG, dan gambar pose. Skrip menulis GLB animasi, MP4, WebM, dan gambar statis ke `public/strength`. Jika scene diubah lewat Python, salin `tempo-strength.blend` dari folder render ke folder ini setelah memeriksa hasilnya.

## Model interaktif 360°

Web dan Android menggunakan model GLB dengan satu timeline animasi per gerakan. Ekspor menggabungkan animasi semua anggota tubuh, menerapkan modifier, dan mengecualikan lantai studio serta kamera. Material dan geometri tertanam sehingga tidak memerlukan CDN.

Ekspor model tanpa merender ulang video:

```sh
blender -b -t 2 --factory-startup --python-exit-code 2 -P blender/strength.py -- --blend blender/tempo-strength.blend --models public/strength
```

Geser model untuk mengubah sudut 360°, cubit untuk zoom, atau pilih Depan/Samping/Belakang. Atur ulang mengembalikan sudut dan zoom awal. Jeda, kecepatan, dan tahap gerakan tersedia. Mode minim gerak tetap menyediakan rotasi manual dan tahap gerakan. Lunge memperagakan satu sisi: ganti sisi setelah satu set. Plank mempertahankan posisi dengan napas halus.

Jalankan `npm test`, `npm run build`, lalu `npx playwright test` untuk memeriksa integritas GLB, kontrol, offline, tema, reduced motion, dan kegagalan pemuatan. Instal browser sekali dengan `npx playwright install chromium`; `CHROMIUM_PATH` dapat menunjuk Chromium yang sudah terpasang.
