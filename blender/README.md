# Peragaan latihan kekuatan Tempo

`tempo-strength.blend` berisi lima scene yang dapat dibuka di Blender. Karakter, kamera, dan posisi anggota tubuh dapat diubah lewat `strength.py`. Masing-masing video berulang selama tiga detik. Untuk plank, karakter mempertahankan posisi dan hanya bergerak sedikit saat bernapas.

Gunakan Blender 4.3 dan FFmpeg dengan encoder libx264, libvpx-vp9, serta libwebp. Jalankan perintah di bawah untuk merender ulang aset yang dipakai aplikasi.

```sh
blender/render-strength.sh /path/ke/folder-render
```

Folder render menyimpan proyek Blender, frame PNG, dan gambar pose. Skrip menulis MP4, WebM, dan gambar statis ke `public/strength`. Jika scene diubah lewat Python, salin `tempo-strength.blend` dari folder render ke folder ini setelah memeriksa hasilnya.
