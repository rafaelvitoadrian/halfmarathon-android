# Uji singkat Tempo

Gunakan perangkat uji untuk data contoh. Untuk memeriksa lari pribadi, pilih satu sesi yang sungguh terjadi. Jangan menambah contoh ke riwayat pribadi. Cadangkan jurnal dari **Pengaturan → Ekspor cadangan JSON** sebelum menguji pemulihan. Jika pernah memakai versi jam mandiri, simpan dulu kode hasil lari sebelum mengganti aplikasi.

## Coba di iPhone saja

1. Buka **Pengaturan → Impor kode hasil lari** pada simulator kosong. Ketik `20251231 0700 5000 2700 0`. Pratinjau harus menunjukkan 5 km, 45 menit dan pace 9:00 menit/km. Simpan hasilnya.
2. Masukkan kembali kode dengan tanda hubung, `20251231-0700-5000-2700-0`. Hasil yang sama harus dikenali. Penyimpanan kedua harus dinonaktifkan. Ganti tanggal menjadi `20250229` untuk memeriksa penolakan tanggal yang tidak ada.
3. Ekspor JSON. Buka **Pengaturan → Gabungkan cadangan JSON** dan pilih berkas tersebut dua kali. Periksa jumlah sesi pada **Riwayat**. Jumlahnya harus tetap sama. Tutup dan buka kembali aplikasi untuk memeriksa penyimpanan.
4. Uji pemulihan ke simulator iPhone kosong lain dengan berkas yang sama. Cocokkan jarak, tanggal, durasi dan target dengan catatan awal. Hindari menghapus aplikasi asal untuk melakukan pengujian ini.

## Coba di iPhone dan Apple Watch

Periksa kedua arah secara terpisah. Gunakan satu perangkat untuk merekam. Selama uji ini, jangan memakai impor kode atau berkas agar asal rekaman dapat dipastikan.

| Pengujian | Cara menguji | Tanda berhasil |
|---|---|---|
| Target iPhone ke jam | Buka kedua aplikasi. Atur target di iPhone ke 21,1 km dan 9:35 menit/km lalu simpan. Buka **Atur lari** di jam. | Jarak dan pace sesuai dengan pilihan baru. |
| Jurnal jam ke iPhone | Simpan satu lari di jam. Buka **Riwayat** di iPhone dan cocokkan detail. Tekan **Sinkronkan sekarang** dua kali. | Satu rekaman muncul dengan waktu mulai, jarak dan durasi yang sama. |
| Saat koneksi terputus | Tinggalkan iPhone saat merekam dengan jam. Setelah menyimpan, dekatkan perangkat dan buka Tempo di keduanya. | Rekaman tetap ada di jam dan muncul satu kali di iPhone setelah tersambung. |
| Layar langsung | Mulai sesi pada jam dengan iPhone di dekatnya. Periksa waktu dan jarak, jeda lalu akhiri dari jam. | Tampilan iPhone mengikuti sesi jam. Jika koneksi hilang, data lama disembunyikan setelah 12 detik. |

Jika perangkat hanya menunjukkan **Terhubung** tanpa pertukaran data, catat arah yang gagal. Periksa [bantuan](bantuan.md) dan gunakan impor kode untuk memulihkan ringkasan hasil setelah pengujian.

## Pemeriksaan yang memerlukan perangkat fisik

- **Lokasi iPhone**. Tolak izin lebih dahulu, periksa pesan yang muncul dan coba pencatatan manual. Beri izin saat digunakan. Rekam di lintasan yang jaraknya diketahui dengan layar terkunci. Pastikan jarak tidak bertambah selama jeda dan perekaman berhenti setelah selesai.
- **Apple Health**. Coba izin baca dan tulis secara terpisah. Cocokkan waktu aktif, jenis latihan, jarak dan data detak jantung yang diizinkan dengan aplikasi Kesehatan. Periksa pilihan penyimpanan rute saat aktif dan saat nonaktif.
- **Getaran dan interval**. Pilih interval pendek. Cocokkan getaran dengan pergantian lari dan jalan, lalu ulangi dengan getaran dinonaktifkan. Uji treadmill secara terpisah dari lari luar ruangan.
- **Riwayat panjang**. Dengan lebih dari 80 sesi pada perangkat uji, tunggu pengiriman latar. Bandingkan sesi paling lama dan jumlah keseluruhan di kedua perangkat. Simulator tidak mendukung [pengiriman berkas WatchConnectivity](https://developer.apple.com/documentation/watchconnectivity/wcsession/transferfile(_:metadata:)).

Catat versi Tempo, iOS dan watchOS bersama hasil tiap pemeriksaan. Hindari membagikan jurnal, data sensor atau lokasi ke pelacak isu publik.
