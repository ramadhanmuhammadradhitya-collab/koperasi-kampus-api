# Koperasi Kampus

Aplikasi pengelolaan koperasi kampus dengan PHP, MySQL, REST API, dan asisten AI. Pengurus dapat memantau persediaan, mencatat penjualan, mengelola anggota, dan melihat ringkasan transaksi.

## Fitur

- Dashboard ringkasan produk, nilai stok, dan peringatan stok minimum.
- Katalog produk dengan pencarian, filter, tambah, edit, dan nonaktifkan.
- Pencatatan penjualan dengan validasi stok dan penghitungan total otomatis.
- Data anggota, riwayat transaksi, dan laporan yang dapat dicetak.
- Chatbot AI dengan riwayat tersimpan per akun; **Chat cepat** hanya untuk percakapan sementara.
- Login admin dengan token API dan pilihan tema terang/gelap.

## Teknologi

- PHP 8.1+, MySQL, PDO
- HTML, CSS, JavaScript
- OmniRoute untuk fitur AI (opsional)

## Menjalankan secara lokal

Persyaratan PHP: ekstensi `pdo_mysql`, `curl`, dan `mbstring`. Gunakan Laragon atau MySQL lokal.

1. Buat database dan tabel demo dengan mengimpor [`database/koperasi_kampus.sql`](database/koperasi_kampus.sql) melalui phpMyAdmin.
2. Salin `.env.example` menjadi `.env` dan sesuaikan kredensial database. Konfigurasi default cocok untuk MySQL Laragon tanpa password.

   ```powershell
   Copy-Item .env.example .env
   ```

3. Dari folder proyek, jalankan server PHP:

   ```powershell
   php -S 127.0.0.1:8000 -t public
   ```

   Terminal harus tetap terbuka selama aplikasi digunakan. Buka <http://127.0.0.1:8000/login.html>.

4. Masuk dengan akun demo:

   | Peran | Username | Password |
   | --- | --- | --- |
   | Pengurus | `admin` | `Admin123!` |

5. Pastikan API aktif di <http://127.0.0.1:8000/api/health>.

## Alur demo presentasi

1. Login sebagai pengurus dan tunjukkan ringkasan stok di dashboard.
2. Gunakan filter **Perlu restock** untuk menampilkan barang yang hampir habis atau habis.
3. Catat satu penjualan dan tunjukkan perubahan jumlah stok serta transaksi terbaru.
4. Buka halaman anggota, transaksi, dan laporan; coba cetak laporan bila diperlukan.
5. Tunjukkan Chat cepat untuk pertanyaan sementara dan halaman Chatbot AI untuk riwayat percakapan.

Fitur AI memerlukan `AI_BASE_URL`, `AI_MODEL`, dan `OMNIROUTE_API_KEY` di `.env`. Jika AI tidak dikonfigurasi, fitur koperasi lainnya tetap dapat digunakan.

## Halaman aplikasi

| Halaman | URL lokal |
| --- | --- |
| Login | `/login.html` |
| Dashboard | `/index.html` |
| Produk & stok | `/products.html` |
| Anggota | `/members.html` |
| Transaksi | `/transactions.html` |
| Laporan | `/reports.html` |
| Chatbot AI | `/chatbot.html` |

## API

Semua endpoint menerima dan mengembalikan JSON. Untuk endpoint terproteksi, kirim header `Authorization: Bearer TOKEN`. Daftar endpoint dan contoh permintaan tersedia di [`docs/ENDPOINTS.md`](docs/ENDPOINTS.md).

Endpoint utama: `GET /api/health`, `POST /api/login`, `GET /api/products`, `POST /api/products`, `GET /api/members`, `POST /api/transactions`, `GET /api/transactions`, dan `POST /api/ai/chat`.

## Struktur proyek

- `api/` — endpoint dan autentikasi API.
- `config/` — koneksi database dan konfigurasi AI.
- `database/` — skema serta data demo.
- `public/` — halaman web, stylesheet, dan JavaScript.
- `docs/` — dokumentasi kebutuhan dan endpoint.
- `.env.example` — template konfigurasi tanpa kredensial rahasia.

## Keamanan

- Jangan unggah `.env` atau menaruh API key di JavaScript/browser. File `.env` sudah dikecualikan dari Git.
- Akun demo hanya untuk presentasi lokal; ganti password dan kredensial sebelum deployment.
- Riwayat AI tersimpan di database. Jangan masukkan informasi pribadi anggota ke percakapan.
- Jawaban AI dapat keliru; verifikasi sebelum digunakan.
