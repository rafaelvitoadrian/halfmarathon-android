# Distribusi Tempo melalui TestFlight

Satu arsip iOS memuat **Tempo** dan **TempoWatch**. Workflownya memakai Xcode 26.2. Akun pemilik perlu terdaftar dalam Apple Developer Program, dapat mengakses App Store Connect, dan sudah menerima perjanjian Apple yang berlaku.

## Identitas aplikasi

| Target | Bundle ID | Profil |
| --- | --- | --- |
| iPhone | `id.tempo.halfmarathon` | App Store Connect |
| Apple Watch | `id.tempo.halfmarathon.watchkitapp` | App Store Connect dengan HealthKit |

Daftarkan kedua Bundle ID di [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list). Buat satu aplikasi iOS di [App Store Connect](https://appstoreconnect.apple.com/apps) dengan ID iPhone di atas. Gunakan sertifikat Apple Distribution yang sama dalam kedua profil. Jika tim sudah memiliki ID berbeda, sesuaikan pengaturan proyek, CI simulator, validasi profil dan identitas Fastlane bersama-sama sebelum distribusi.

## Akses privat di GitHub

Simpan tujuh nilai berikut di [Settings → Secrets and variables → Actions](https://github.com/rafaelvitoadrian/halfmarathon-android/settings/secrets/actions) sebagai **Repository secrets**. Jangan menaruh isinya di chat, tiket atau Git. Base64 hanya mengubah format.

| Nama | Isi |
| --- | --- |
| `ASC_ISSUER_ID` | Issuer ID untuk kunci tim App Store Connect |
| `ASC_KEY_ID` | Key ID dari kunci API tim dengan izin unggah build |
| `ASC_KEY_P8_BASE64` | Isi Base64 berkas privat .p8 dari App Store Connect |
| `APPLE_DISTRIBUTION_P12_BASE64` | Isi Base64 sertifikat Apple Distribution beserta private key yang diekspor melalui Keychain Access |
| `APPLE_DISTRIBUTION_PASSWORD` | Kata sandi ekspor berkas .p12 |
| `IOS_PROFILE_BASE64` | Isi Base64 profil distribusi iPhone .mobileprovision |
| `WATCH_PROFILE_BASE64` | Isi Base64 profil distribusi Apple Watch .mobileprovision |

Di Mac, untuk menyalin berkas yang dipilih tanpa menampilkan isinya, gunakan `base64 -i "$FILE" | tr -d '\n' | pbcopy` setelah mengatur variabel FILE ke jalur berkas. Tempel ke kolom nilai rahasia di GitHub. Bersihkan papan klip setelah selesai.

## Proses rilis

1. Jalankan pengujian sebelum memberi tag. Periksa hasil simulasi, kemampuan HealthKit serta pemulihan data. Pastikan ID, nomor versi dan nomor build sesuai. Atur grup penguji internal di App Store Connect untuk distribusi otomatis jika diinginkan.
2. Workflow **Rilis TestFlight Tempo** dijalankan oleh tag `ios-v*` yang menunjuk commit yang telah ditinjau di cabang Apple. Gunakan tag khusus Apple agar rilis Android tidak ikut terpicu. Tombol manual GitHub baru tersedia jika workflow ada di cabang default.
3. CI mengulangi tes, memeriksa kedua profil dan membuat keychain sementara. Xcode menandatangani dan mengekspor IPA. Fastlane Pilot mengunggah dan menunggu pemrosesan Apple. Berkas rahasia sementara dihapus saat langkah berakhir. Kegagalan pemrosesan atau persyaratan tambahan harus diperiksa di App Store Connect.
4. Periksa **TestFlight → Builds**. Jika grup internal tidak mengaktifkan distribusi otomatis, pilih build pada grup tersebut. Pembagian eksternal dan tautan publik memerlukan pengaturan grup serta kemungkinan Beta App Review dari Apple. Workflow ini tidak mengundang penguji eksternal atau menerbitkan aplikasi ke App Store.

Untuk menguji, instal lewat TestFlight di iPhone dan pasang aplikasi jam dari aplikasi Watch. Pastikan kedua perangkat memakai build yang sama. Coba satu lari saat terputus, sambungkan lagi dan pastikan hanya satu catatan masuk. Ubah target saat berlari dan pastikan perubahan berlaku untuk sesi berikutnya. Periksa izin, layar terkunci, GPS, detak jantung, getaran, ekspor dan pemulihan jurnal.
