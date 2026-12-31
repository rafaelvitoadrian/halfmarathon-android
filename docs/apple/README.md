# Tempo di iPhone dan Apple Watch

Pilih paket sesuai perangkat yang akan dipakai. Untuk mencoba fitur lari di luar ruangan, gunakan iPhone atau jam fisik. Simulator hanya menyediakan lokasi dan data contoh untuk pengujian.

| Tujuan | Paket | Keperluan |
|---|---|---|
| Mencoba antarmuka di Mac | Tempo-Simulator.zip | Mac Apple silicon, Xcode 26.6, runtime iOS dan watchOS 26.5 |
| Menjalankan dari kode di perangkat pribadi | Tempo-Xcode.zip | Mac, Xcode, Apple Account, iPhone dengan iOS 17 atau lebih baru, Apple Watch dengan watchOS 10 atau lebih baru untuk fitur jam |
| Distribusi ke penguji atau ke publik | Arsip yang ditandatangani pemilik | Keanggotaan Apple Developer Program dan persetujuan Apple sesuai jalur distribusi |

Ekstrak setiap ZIP ke folder berbeda. Untuk memeriksa unduhan, simpan kedua ZIP dan `SHA256SUMS.txt` dari rilis yang sama dalam satu folder. Buka Terminal di folder tersebut dan jalankan `shasum -a 256 -c SHA256SUMS.txt`. Kedua nama berkas harus diikuti `OK`.

## Uji pribadi dengan Apple Account

Apple mengizinkan pengujian di perangkat pribadi melalui **Personal Team**. Xcode mengelola sertifikat dan profil. Menurut [panduan akun Apple](https://developer.apple.com/help/account/basics/about-your-developer-account/), profil gratis berlaku tujuh hari sejak dibuat. Setelah itu, jalankan kembali proyek dari Xcode untuk memperbaruinya. Ekspor cadangan sebelum mengganti akun, mengubah Bundle ID atau menghapus aplikasi.

1. Ekstrak paket Xcode. Buka **TempoWatch.xcodeproj**. Pilih skema **Tempo**.
2. Masuk di **Xcode → Settings → Accounts**. Pilih akun Apple Anda. Di pengaturan proyek, buka kedua target **Tempo** dan **TempoWatch**, lalu pilih **Signing & Capabilities → Automatically manage signing** dengan **Personal Team** yang sama.
3. Jika ID bawaan tidak tersedia, pilih proyek biru **TempoWatch**, pilih bagian **PROJECT** lalu **Build Settings → All** dan cari `TEMPO_PHONE_ID`. Gunakan pengenal pribadi yang unik untuk Debug. Akhiran `.watchkitapp` akan ditambahkan oleh target jam. Gunakan ID yang sama pada setiap pemasangan berikutnya. Jangan menambahkan akhiran itu ke ID iPhone.
4. Pasangkan jam ke iPhone melalui aplikasi Watch. Sambungkan iPhone ke Mac, konfirmasi kepercayaan perangkat dan ikuti petunjuk Developer Mode jika muncul. Pastikan perangkat muncul di **Window → Devices and Simulators**.
5. Pilih iPhone sebagai tujuan lalu jalankan **Product → Run**. Jika aplikasi belum muncul di jam, gunakan aplikasi Watch di iPhone atau jalankan skema **TempoWatch** pada jam terkait. Berikan izin lokasi hanya bila akan merekam GPS. Jam memerlukan izin Apple Health untuk menyimpan latihan.
6. Saat profil kedaluwarsa, jalankan kembali proyek dengan tim dan ID yang sama. Jika Xcode menolak kemampuan atau profil tertentu, simpan pesan kesalahannya dan cek ketersediaan layanan untuk tim yang dipilih. Paket simulator tidak dapat dipasang ke iPhone.

Referensi Apple untuk [akun pengembang](https://developer.apple.com/help/account/basics/about-your-developer-account/), [pengujian dengan Xcode](https://developer.apple.com/support/compare-memberships/) dan [kemampuan watchOS](https://developer.apple.com/help/account/reference/supported-capabilities-watchos/).

## Coba paket simulator di Mac

1. Buka Xcode dan pasang runtime iOS serta watchOS di **Settings → Components**. Di **Window → Devices and Simulators**, siapkan iPhone dan Apple Watch yang dipasangkan. Gunakan simulator khusus untuk pengujian.
2. Jalankan kedua perangkat di Simulator. Ekstrak paket simulator. Buka Terminal di folder hasil ekstraksi yang berisi `Tempo.app`. Jalankan `xcrun simctl list pairs` lalu pastikan keduanya berstatus **Booted** dan pasangannya **active, connected**.
3. Jalankan `bash pasang-simulator.sh` setelah kedua simulator siap. Skrip memeriksa tanda tangan lokal paket dan memilih hanya satu pasangan simulator yang aktif. Jika Anda ingin memilih perangkat sendiri, gunakan perintah berikut sebagai gantinya.

```bash
printf 'UDID iPhone> '
read -r PHONE
printf 'UDID Apple Watch> '
read -r WATCH
xcrun simctl install "$PHONE" Tempo.app
xcrun simctl install "$WATCH" Tempo.app/Watch/TempoWatch.app
xcrun simctl install "$PHONE" Tempo.app
xcrun simctl launch "$PHONE" id.tempo.halfmarathon
xcrun simctl launch "$WATCH" id.tempo.halfmarathon.watchkitapp
```

Perintah pemasangan iPhone diulangi setelah aplikasi jam terpasang untuk memperbarui pendaftaran pasangan. Ini mengikuti urutan uji di GitHub Actions. Jika Anda hanya ingin mencoba layar iPhone, jalankan skema **Tempo** dari proyek Xcode dengan simulator iPhone sebagai tujuan.

## Periksa koneksi dan cadangan

Ikuti [uji singkat Tempo](uji-perangkat.md). Hasil dapat dipindahkan menggunakan kode jika perangkat belum terhubung.

## Pindahkan hasil dari jam lama

Buka **Riwayat → Hasil lari** di jam. Di iPhone, pilih **Pengaturan → Apple Watch → Impor kode hasil lari**. Ketik kelima angka dengan spasi atau tanda hubung. Cocokkan tanggal, jarak dan durasi sebelum menyimpan. Kode lama berlabel **Kode Tempo Android** juga bisa dipakai.

Kode membawa waktu mulai lokal, jarak yang dibulatkan ke meter, waktu aktif, serta jenis lari. Kode tidak membawa rute, jeda atau detak jantung. Apabila rekaman lengkap dengan ringkasan yang sama diterima kemudian, Tempo mempertahankan rekaman lengkap. Catatan yang dibuat manual tanpa kode memiliki identitas tersendiri.

Gunakan **Pengaturan → Ekspor cadangan JSON** untuk menyimpan jurnal pribadi. **Gabungkan cadangan JSON** menggabungkan data dari format Apple. Data versi Android menggunakan format lain. Lihat [praktik privasi](privasi.md) dan [bantuan](bantuan.md).
