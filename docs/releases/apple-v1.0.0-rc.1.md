# Tempo 1.0.0 untuk iPhone dan Apple Watch · Kandidat rilis 1

**Batasan uji** — Pada simulator, iPhone menerima satu sesi lari dari jam. Target dari iPhone belum diterapkan di jam. Untuk sementara, tetapkan target langsung di jam melalui **Atur lari**. Pengujian dua arah di GitHub Actions belum lulus.

[Panduan pemasangan](https://github.com/rafaelvitoadrian/halfmarathon-android/blob/apple-v1.0.0-rc.1/docs/apple/README.md) · [Uji perangkat](https://github.com/rafaelvitoadrian/halfmarathon-android/blob/apple-v1.0.0-rc.1/docs/apple/uji-perangkat.md) · [Privasi](https://github.com/rafaelvitoadrian/halfmarathon-android/blob/apple-v1.0.0-rc.1/docs/apple/privasi.md) · [Bantuan](https://github.com/rafaelvitoadrian/halfmarathon-android/blob/apple-v1.0.0-rc.1/docs/apple/bantuan.md)

## Coba Tempo di Mac

Kedua paket memerlukan Mac dengan Xcode. Unduh satu paket sesuai kebutuhan, ekstrak ke folder sendiri, lalu buka **MULAI-DI-SINI.md**.

| File | Cara memakai |
|---|---|
| **Tempo-Xcode.zip** | Buka `TempoWatch.xcodeproj` dan pilih skema **Tempo**. Untuk pengujian pribadi, pilih Personal Team di kedua target. |
| **Tempo-Simulator.zip** | Buka pasangan simulator iPhone dan Apple Watch di Mac, lalu jalankan `bash pasang-simulator.sh` dari folder hasil ekstraksi. Paket ini hanya berjalan di Simulator. |
| **SHA256SUMS.txt** | Gunakan `shasum -a 256 -c SHA256SUMS.txt` dalam folder berisi kedua ZIP untuk memeriksa unduhan. |

Target minimum iOS 17 dan watchOS 10. Pasang aplikasi iPhone lebih dulu. Jika sebelumnya memakai aplikasi jam mandiri, simpan aplikasi lama sampai riwayat yang diperlukan sudah dipindahkan.

## Fitur yang bisa dicoba

- Atur jarak, pace, interval lari dan jalan, serta batas waktu half marathon.
- Rekam lari dengan GPS iPhone atau catat hasil secara manual. Periksa grafik tujuh hari dan riwayat sesi.
- Gunakan pembanding pace, interval, pilihan treadmill dan Apple Health di jam.
- Ekspor dan gabungkan cadangan JSON Apple. Berkas ekspor memuat informasi pribadi. Jangan unggah ke GitHub.

Untuk memindahkan hasil tanpa koneksi, buka **Riwayat → Hasil lari** pada jam, lalu **Pengaturan → Apple Watch → Impor kode hasil lari** di iPhone. Kode membawa waktu mulai, jarak, durasi aktif dan jenis latihan. Rute, jeda serta detak jantung tidak ikut dipindahkan.

## Hasil pemeriksaan

- 16 tes Swift dan 3 tes konfigurasi profil lulus. Lima tes skrip pemasangan dengan perintah Mac tiruan, pengujian transfer offline, dan 86 tes regresi proyek juga lulus.
- Xcode 26.6 berhasil mengompilasi kedua target dalam konfigurasi Release tanpa tanda tangan distribusi dan Debug untuk simulator. Arsip simulator lolos pemeriksaan tanda tangan lokal. Instalasi pada kedua simulator berhasil.
- [Log build dan pengujian](https://github.com/rafaelvitoadrian/halfmarathon-android/actions/runs/52985626647) untuk [kode aplikasi 7f14c44](https://github.com/rafaelvitoadrian/halfmarathon-android/commit/7f14c445134f251e4bab7e7859b61be90df828a3).
- Belum diuji pada perangkat fisik. GPS di lapangan, sensor detak jantung, Apple Health, getaran dan transfer riwayat panjang masih perlu diperiksa.

Tidak tersedia IPA distribusi, tautan TestFlight atau rilis App Store. Pengujian pribadi melalui Xcode dengan Apple Account gratis menggunakan profil yang berlaku tujuh hari. [Ketentuan akun Apple](https://developer.apple.com/help/account/basics/about-your-developer-account/).

## Layar iPhone

Gambar simulator ini memakai jurnal contoh yang terpisah dari pengujian koneksi.

| Hari ini | Riwayat | Pengaturan |
|---|---|---|
| ![Hari ini](https://raw.githubusercontent.com/rafaelvitoadrian/halfmarathon-android/apple-v1.0.0-rc.1/docs/apple/phone-0.png) | ![Riwayat](https://raw.githubusercontent.com/rafaelvitoadrian/halfmarathon-android/apple-v1.0.0-rc.1/docs/apple/phone-1.png) | ![Pengaturan](https://raw.githubusercontent.com/rafaelvitoadrian/halfmarathon-android/apple-v1.0.0-rc.1/docs/apple/phone-2.png) |
