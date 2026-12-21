# Dokumentasi Endpoint API

Base URL untuk virtual host Laragon: `http://koperasi-kampus-api.test`

| Metode | Endpoint | Auth | Fungsi | Contoh body |
|---|---|---|---|---|
| GET | `/api/health` | Tidak | Memeriksa status API | — |
| GET | `/api` | Tidak | Daftar endpoint | — |
| POST | `/api/login` | Tidak | Login pengurus (admin) dan memperoleh token | `{"username":"admin","password":"Admin123!"}` |
| GET | `/api/me` | Bearer | Profil akun aktif | — |
| GET | `/api/products?q=buku` | Tidak | Katalog/pencarian produk dengan kategori dan stok minimum | — |
| POST | `/api/products` | Admin | Menambah produk (SKU harus unik; SKU duplikat menghasilkan HTTP 409) | `{"sku":"ATK-006","name":"Pensil","category":"Alat Tulis","price":2000,"stock":30,"min_stock":5}` |
| PATCH | `/api/products?id=1` | Admin | Mengubah produk | `{"price":6500,"stock":40,"min_stock":5}` |
| DELETE | `/api/products?id=1` | Admin | Menonaktifkan produk | — |
| GET | `/api/members?q=demo` | Bearer | Admin melihat semua anggota; akun anggota hanya melihat datanya sendiri | — |
| POST | `/api/members` | Admin | Menambah anggota | `{"member_code":"AGT-002","full_name":"Nama Anggota","email":"anggota@example.com","phone":"08123456789"}` |
| GET | `/api/transactions` | Bearer | Riwayat transaksi | — |
| POST | `/api/transactions` | Bearer | Membuat transaksi dan mengurangi stok | `{"items":[{"product_id":1,"quantity":2}]}` |
| POST | `/api/ai/chat` | Bearer | Bertanya kepada AI OmniRoute | `{"message":"Bantu buat deskripsi produk buku tulis."}` |
| GET | `/api/ai/history` | Bearer | Melihat 100 percakapan terbaru milik akun aktif | — |

## Contoh respons sukses

`GET /api/health`

```json
{"success":true,"message":"API aktif","time":"2026-12-20T10:00:00+07:00"}
```

`POST /api/login`

```json
{"success":true,"message":"Login berhasil","token":"TOKEN_DARI_SERVER","token_type":"Bearer","expires_at":"2026-12-20 18:00:00","user":{"id":1,"username":"admin","role":"admin"}}
```

`POST /api/transactions`

```json
{"success":true,"message":"Transaksi berhasil dibuat","data":{"id":1,"invoice_no":"KK-20261220-ABC123","total":12000,"status":"completed"}}
```

## Contoh respons gagal

Validasi gagal (422):

```json
{"success":false,"message":"Stok harus bilangan bulat nol atau lebih."}
```

AI belum dikonfigurasi (503):

```json
{"success":false,"message":"Chatbot belum dikonfigurasi. Isi AI_MODEL dan OMNIROUTE_API_KEY di .env. Fitur koperasi lainnya tetap dapat digunakan."}
```

AI gagal (502): respons berisi pesan bahwa layanan AI sedang gagal/lambat dan pengguna dapat mencoba lagi atau melanjutkan secara manual.
