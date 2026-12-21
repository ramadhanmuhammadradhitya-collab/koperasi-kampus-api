# Kebutuhan awal — Studi Kasus 3: Koperasi Kampus

**Status:** rancangan awal berdasarkan nama studi kasus dan kriteria teknis yang terlihat pada berkas soal. Cocokkan dengan percakapan dalam rekaman kasus 3 sebelum dijadikan daftar kebutuhan final.

## Kebutuhan fungsional yang diimplementasikan
1. Pengguna dapat login dan memperoleh token API.
2. Pengguna dapat melihat dan mencari katalog produk koperasi.
3. Admin dapat menambah, memperbarui, dan menonaktifkan produk.
4. Admin dapat melihat dan menambah data anggota.
5. Pengguna terautentikasi dapat membuat transaksi dari katalog.
6. Sistem menghitung total, menyimpan detail transaksi, dan mengurangi stok dalam transaksi database.
7. Pengguna terautentikasi dapat melihat riwayat transaksi sesuai peran.
8. Pengguna dapat mengajukan pertanyaan ke asisten AI melalui OmniRoute; jawaban ditampilkan untuk ditinjau dan tidak otomatis mengubah data.
9. Sistem tetap menyediakan katalog/transaksi ketika AI tidak dikonfigurasi atau gagal.

## Kebutuhan nonfungsional
- PHP dan MySQL.
- Minimal 5 endpoint API.
- Validasi input, autentikasi Bearer token, pembatasan endpoint admin, dan penanganan error JSON.
- API key hanya berada di sisi server.

## Hal yang perlu dikonfirmasi dari rekaman
- Apakah aplikasi memerlukan simpanan anggota, pinjaman, pembayaran, atau fitur lain selain katalog dan transaksi.
- Peran pengguna yang benar dan proses persetujuan transaksi.
- Detail data apa yang wajib disimpan dan laporan yang diminta calon pengguna.
