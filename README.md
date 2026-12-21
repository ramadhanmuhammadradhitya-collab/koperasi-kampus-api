# Koperasi Kampus — PHP, MySQL, REST API, OmniRoute AI

Starter project untuk UAS Praktikum Pemrograman API (PMI 1326), Studi Kasus 3: Koperasi Kampus. Struktur ini memenuhi kerangka teknis pada berkas soal: PHP + MySQL, lebih dari 5 endpoint API, AI dipanggil dari server, validasi dasar, login/token, serta fallback jika AI gagal.

> **Catatan kebutuhan:** daftar fitur bisnis yang tepat harus disesuaikan dengan keputusan akhir dalam rekaman `kasus3.mp3`. ZIP ini menyediakan implementasi awal katalog produk, anggota, transaksi, dan asisten AI. Dengarkan kembali rekaman dan hapus/ubah fitur yang tidak diminta di dalamnya.

## 1. Kebutuhan
- Laragon (Apache + MySQL) dan PHP 8.1+.
- PHP extensions: `pdo_mysql`, `curl`, `mbstring`.
- Browser dan Postman untuk menguji API.

## 2. Instalasi di Laragon (Windows)
1. Ekstrak folder `koperasi-kampus-api` ke `D:\laragon\www\`.
2. Buka Laragon, klik **Start All**.
3. Buka phpMyAdmin melalui menu Laragon.
4. Pilih **Import**, lalu pilih `database/koperasi_kampus.sql` dan jalankan. Alternatifnya buka tab SQL lalu salin isi file tersebut.
5. Salin `.env.example` menjadi `.env`. Proyek ini menggunakan database terpisah bernama `koperasi_kampus_portal` agar tidak mengubah database lain yang mungkin sudah ada. Untuk MySQL Laragon default, biasanya `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_NAME=koperasi_kampus_portal`, `DB_USER=root`, `DB_PASS=`. Sesuaikan bila MySQL kamu memakai password.
6. Pastikan folder ada di `D:\laragon\www\koperasi-kampus-api`. Aktifkan auto virtual hosts Laragon jika tersedia, lalu buka `http://koperasi-kampus-api.test/`. Jika virtual host tidak aktif, akses folder dari URL localhost dan sesuaikan base URL di `public/assets/app.js` sesuai path instalasi.
7. Jika endpoint `/api` tidak ditemukan, pastikan Apache mengizinkan `.htaccess`/mod_rewrite dan folder dibuka melalui Apache Laragon, bukan file `index.html` langsung.

## 3. Akun demo
- Admin: `admin` / `Admin123!`

Akun demo hanya untuk pengujian lokal. Ganti password sebelum deployment. Token API disimpan sebagai hash SHA-256 di database dan kedaluwarsa setelah 8 jam.

## 4. Konfigurasi AI
Di `.env`, atur URL dasar, model, dan API key chatbot:

```dotenv
AI_BASE_URL=https://omni.ib-center.com
AI_MODEL=nama-model
OMNIROUTE_API_KEY=isi_key_dari_pengawas
```

API key hanya dibaca oleh PHP di server. Jangan menulis key ke `public/assets/app.js`, jangan unggah `.env`, dan jangan ikut mengumpulkannya. Jika AI belum dikonfigurasi atau API gagal, aplikasi menampilkan pesan dan fitur non-AI tetap dapat digunakan. Jawaban AI tidak otomatis disimpan sebagai transaksi.

## 5. Daftar endpoint
Lihat `docs/ENDPOINTS.md`. Semua endpoint menerima/mengembalikan JSON, kecuali GET biasa. Login mengembalikan token; untuk endpoint yang perlu autentikasi, sertakan header `Authorization: Bearer TOKEN`.

## 6. Halaman aplikasi

Setelah aplikasi dibuka melalui Apache/Laragon, halaman tersedia secara terpisah:
- `/public/login.html` — login pengurus koperasi.
- `/public/index.html` — dashboard dengan panel Chatbot AI di sisi kanan.
- `/public/products.html` — katalog dan stok produk.
- `/public/members.html` — data anggota.
- `/public/transactions.html` — transaksi dan riwayat.
- `/public/reports.html` — laporan penjualan.
- `/public/chatbot.html` — asisten AI.

Hanya akun pengurus (`admin`) yang dapat login. Pembeli tidak perlu akun; transaksi penjualan dicatat oleh pengurus. Sesi login disimpan di browser sehingga tetap berlaku saat berpindah halaman. Endpoint API tetap berada di `/api`.

Navigasi antarhalaman tersedia di header. Panel Chatbot AI cepat dapat dibuka dari dashboard, produk, anggota, transaksi, dan laporan; halaman `/public/chatbot.html` menyediakan tampilan percakapan penuh. Tombol **Gelap/Terang** menyimpan pilihan tema di browser.

Riwayat Chatbot AI tersimpan di database dan hanya dapat diambil oleh akun pemiliknya. Jika database sudah dibuat sebelum fitur ini ditambahkan, impor ulang `database/koperasi_kampus.sql` melalui phpMyAdmin untuk membuat tabel riwayat (tabel lama tidak dihapus).

## 7. Publikasi gratis dengan subdomain

Untuk percobaan online, proyek ini memerlukan hosting yang mendukung PHP 8.1+, MySQL, PDO MySQL, cURL, dan Apache `.htaccess`. Salah satu pilihan gratis yang saat ini menawarkan PHP, MySQL, SSL, dan subdomain adalah [InfinityFree](https://www.infinityfree.com/). Ketersediaan layanan dan fiturnya dapat berubah; buat akun sendiri dan jangan kirimkan password atau API key kepada siapa pun.

Langkah umum:
1. Buat akun hosting dan pilih subdomain gratis melalui situs penyedia.
2. Buat database MySQL dari panel hosting, lalu impor `database/koperasi_kampus.sql` melalui phpMyAdmin.
3. Unggah isi folder proyek ke direktori web hosting (umumnya `htdocs`), termasuk `.htaccess` dan folder `public`, `api`, serta `config`. Jangan unggah folder `.git` jika ada.
4. Buat file `.env` di direktori proyek berdasarkan `.env.example`, lalu isi kredensial database yang ditampilkan panel hosting. Jangan unggah atau bagikan file `.env.example` sebagai pengganti konfigurasi rahasia.
5. Buka `https://SUBDOMAIN_ANDA/api/health`, kemudian login dari `https://SUBDOMAIN_ANDA/public/login.html`. Jika API tidak dapat mengakses database, periksa kembali nama host database dan kredensial pada `.env`.

File `.htaccess` menolak akses web langsung ke konfigurasi, database, dokumentasi, dependensi, dan file environment. Pastikan hosting mengizinkan `.htaccess` dan rewrite rules. Chatbot AI memerlukan konfigurasi API key di server; fitur itu bisa tidak tersedia jika hosting membatasi koneksi keluar.

Untuk menjalankan dengan PHP built-in server dari direktori proyek:

```powershell
php -S 127.0.0.1:8000 -t public
```

Lalu buka `http://127.0.0.1:8000/login.html`. Entry point API di `public/api/` meneruskan permintaan ke kode API utama.

## 8. Pengujian cepat
1. Buka `http://koperasi-kampus-api.test/api/health` — harus menjawab `success: true`.
2. Login melalui UI atau Postman `POST /api/login` dengan body JSON:

```json
{"username":"admin","password":"Admin123!"}
```

3. Salin `token` dari respons, lalu uji `GET /api/me` dengan header `Authorization: Bearer TOKEN`.
4. Coba `GET /api/products`, `POST /api/products`, dan `POST /api/transactions`.
5. Uji `POST /api/ai/chat` setelah mengisi konfigurasi OmniRoute.

## 9. Struktur folder
- `api/` — endpoint API dan middleware autentikasi.
- `config/` — konfigurasi database dan OmniRoute.
- `database/` — skema SQL dan data demo.
- `public/` — UI sederhana HTML/CSS/JavaScript.
- `docs/` — dokumentasi endpoint dan kebutuhan awal.
- `.env.example` — template konfigurasi tanpa secret.

## 10. Batasan dan keamanan
- UI dan API sebaiknya disajikan dari origin yang sama; jangan membuka API ke semua origin tanpa kebutuhan.
- Untuk produksi, tambahkan rate limit, CSRF jika menggunakan cookie, audit log, dan pengelolaan password admin yang lebih baik.
- AI hanya alat bantu; periksa jawabannya sebelum dipakai. Jangan masukkan informasi pribadi anggota ke prompt AI.
