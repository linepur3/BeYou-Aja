# BeYou Aja — PBAD

Sistem Informasi Penjualan Toko BeYou Prestige Apparel.

Repositori ini menggunakan arsitektur multi-client dengan satu REST API terpusat. Dokumentasi ini juga menjadi acuan kerja tim untuk pengembangan bertahap dan pembagian tugas.

## 1. Arsitektur

- Web Admin: React + TypeScript
- Mobile Sales Assistant: React Native + TypeScript
- Desktop Kasir: C# WinForms
- Centralized REST API: Node.js + Express
- Database bersama: SQLite
- Komunikasi client-server: HTTP/JSON

Ketiga client mengakses data melalui REST API; client tidak mengakses SQLite secara langsung.

## 2. Entitas Utama

- Produk
- Pelanggan
- Penjualan
- Penjualan Detail

Lihat [kontrak database](docs/database-contract.md) dan [kontrak API](docs/api-contract.md).

## 3. Role Pengguna Aplikasi

| Role | Client utama | Tanggung jawab |
|---|---|---|
| ADMIN | Web | Administrasi, pengelolaan master data, riwayat penjualan, laporan, dan manajemen akun |
| SPG | Mobile | Membantu proses penjualan dan pengelolaan data pelanggan sesuai hak akses |
| KASIR | Desktop | Melakukan transaksi penjualan dan mengelola proses transaksi sesuai hak akses |

**Catatan:** Role A/B/C pada pembagian tugas tim adalah role developer, bukan role pengguna aplikasi.

## 4. Pembagian Tugas Tim

| Anggota | Role Tim | Tanggung Jawab |
|---|---|---|
| Kevin Federline | Role A — Project Manager + Web | Koordinasi proyek, kontrak integrasi, endpoint Produk, Web React TypeScript, integrasi Web, dan koordinasi Authentication & Authorization |
| Jeffrey Kosasi | Role B — Mobile | Endpoint Pelanggan, Mobile React Native TypeScript, dan integrasi authentication/authorization pada Mobile |
| Calvin Louis | Role C — Backend + Desktop | Endpoint Penjualan dan Penjualan Detail, schema/database, REST API authentication/authorization, serta Desktop C# WinForms |

Pembagian dapat berubah berdasarkan kebutuhan sprint, tetapi perubahan harus disepakati tim dan dicatat di dokumentasi.

## 5. Pengembangan Saat Ini

### Phase 1 — Existing System

- [x] Scaffold dan struktur awal.
- [x] Kontrak API dan database.
- [x] Implementasi API Produk.
- [x] Implementasi API Pelanggan.
- [x] Implementasi API Penjualan dan Penjualan Detail.
- [x] Integrasi Web Produk.
- [x] Integrasi Web Pelanggan.
- [x] Integrasi Web Penjualan.
- [x] Pengujian CRUD dan integrasi API yang sudah tersedia.

### Phase 2 — Authentication & Authorization

**Tujuan:** menambahkan autentikasi terpusat dan pembatasan akses berbasis role pada Web, Mobile, dan Desktop tanpa mengubah stack yang telah disepakati.

Dokumen desain awal: [Draft Kontrak Authentication & Authorization](docs/auth-contract-draft.md). Dokumen masih berstatus draft dan perlu disetujui tim sebelum implementasi client/backend.

#### 2.0 Persiapan Project Manager — Kevin

- [x] Audit source Web, struktur backend, dan schema database yang tersedia.
- [x] Menyelaraskan dokumentasi integrasi Web dengan source terbaru; status pengujian runtime tetap belum diklaim selesai.
- [x] Menyusun draft kontrak Authentication & Authorization untuk review tim.
- [ ] Review dan sepakati kontrak bersama Calvin dan Jeffrey.
- [ ] Tutup keputusan identifier login, masa berlaku/revocation token, penyimpanan token Web, dan metode reset password sebelum implementasi.

#### 2.1 Backend — Calvin

- [ ] Menambahkan tabel `users`.
- [ ] Menambahkan penyimpanan password secara aman menggunakan password hashing.
- [ ] Membuat endpoint login.
- [ ] Membuat endpoint informasi user/session (`/me`).
- [ ] Membuat mekanisme JWT.
- [ ] Membuat authentication middleware.
- [ ] Membuat role-based authorization middleware.
- [ ] Melindungi endpoint yang membutuhkan autentikasi.
- [ ] Menentukan response error authentication/authorization yang konsisten.
- [ ] Menambahkan manajemen akun oleh ADMIN.
- [ ] Menambahkan forgot/reset password sesuai keputusan final tim.
- [ ] Menguji endpoint auth melalui Postman.

#### 2.2 Web — Kevin

- [ ] Membuat halaman Login.
- [ ] Menyimpan dan mengelola session/token secara aman untuk kebutuhan client.
- [ ] Membuat protected navigation/route.
- [ ] Membatasi Web hanya untuk role ADMIN.
- [ ] Membuat Logout.
- [ ] Membuat halaman/manajemen akun oleh ADMIN.
- [ ] Menambahkan loading state.
- [ ] Menambahkan success/error notification.
- [ ] Menambahkan forgot/reset password jika masuk scope final.
- [ ] Menguji alur login dan akses role ADMIN.

#### 2.3 Mobile — Jeffrey

- [ ] Membuat halaman Login Mobile.
- [ ] Integrasi endpoint login.
- [ ] Penyimpanan session/token sesuai platform.
- [ ] Protected navigation.
- [ ] Membatasi fitur berdasarkan role SPG.
- [ ] Logout.
- [ ] Penanganan token/session expired.
- [ ] Loading dan error notification.
- [ ] Pengujian login dan authorization SPG.

#### 2.4 Desktop — Calvin

- [ ] Membuat halaman Login Desktop.
- [ ] Integrasi endpoint login.
- [ ] Penyimpanan session/token sesuai kebutuhan aplikasi.
- [ ] Protected menu/screen.
- [ ] Membatasi fitur berdasarkan role KASIR.
- [ ] Logout.
- [ ] Penanganan token/session expired.
- [ ] Loading dan error notification.
- [ ] Pengujian login dan authorization KASIR.

#### 2.5 Integration & Security Testing — Tim

- [ ] ADMIN dapat login melalui Web.
- [ ] SPG dapat login melalui Mobile.
- [ ] KASIR dapat login melalui Desktop.
- [ ] Role yang salah ditolak pada client yang tidak sesuai.
- [ ] Endpoint protected menolak request tanpa token.
- [ ] Endpoint protected menolak role yang tidak memiliki hak akses.
- [ ] Credential salah ditolak.
- [ ] Token/session expired ditangani dengan benar.
- [ ] Logout mengakhiri akses client.
- [ ] Tidak ada password plaintext di database.
- [ ] Tidak ada public registration yang dapat membuat ADMIN.
- [ ] Loading, success, dan error notification tersedia pada aktivitas auth.
- [ ] Regression test untuk Produk, Pelanggan, dan Penjualan.

## 6. Matriks Akses Awal

| Fitur/Client | ADMIN | SPG | KASIR |
|---|:---:|:---:|:---:|
| Web Admin | ✓ | — | — |
| Mobile | — | ✓ | — |
| Desktop Kasir | — | — | ✓ |
| Login | ✓ | ✓ | ✓ |
| Logout | ✓ | ✓ | ✓ |
| Manajemen akun | ✓ | — | — |
| Produk | sesuai hak akses | sesuai hak akses | sesuai hak akses |
| Pelanggan | sesuai hak akses | sesuai hak akses | sesuai hak akses |
| Penjualan | sesuai hak akses | sesuai hak akses | sesuai hak akses |

Matriks endpoint final harus mengikuti kontrak API dan hasil pengujian authorization. Jangan menganggap akses frontend sebagai satu-satunya lapisan keamanan; keputusan akses wajib diterapkan di REST API.

## 7. Prinsip Authentication & Authorization

- Authentication menentukan identitas pengguna.
- Authorization menentukan hak akses pengguna setelah login.
- Client tidak boleh mengakses SQLite secara langsung.
- Endpoint yang bersifat internal harus dilindungi middleware.
- Role pengguna tidak boleh ditentukan bebas oleh public registration.
- Password tidak boleh disimpan sebagai plaintext.
- Token/session tidak boleh dimasukkan ke source code.
- Secret dan credential development harus menggunakan environment configuration.
- Error authentication/authorization harus memberikan informasi yang cukup untuk client tetapi tidak membocorkan credential atau secret.

## 8. Urutan Implementasi Phase 2

1. Finalisasi kontrak authentication API dan role.
2. Database users dan konfigurasi authentication.
3. Backend login + JWT + middleware.
4. Backend authorization dan protected endpoint.
5. Pengujian backend melalui Postman.
6. Integrasi Web.
7. Integrasi Mobile.
8. Integrasi Desktop.
9. Cross-platform authorization testing.
10. Regression testing fitur existing.
11. Dokumentasi dan update status README.

## 9. Definition of Done

Fitur tidak boleh diberi status selesai hanya karena UI sudah dibuat.

Sebuah fitur authentication/authorization dinyatakan selesai apabila:

- implementasi source code selesai;
- client terhubung ke REST API;
- valid credential berhasil;
- invalid credential ditolak;
- role yang sesuai dapat mengakses fitur;
- role yang tidak sesuai ditolak;
- protected endpoint diuji langsung pada API;
- loading/success/error state tersedia;
- tidak menyimpan password plaintext;
- tidak menambahkan credential/secret ke repository;
- regression test fitur existing tidak rusak;
- hasil pengujian dicatat;
- dokumentasi diperbarui.

## 10. Status Phase 2

**Status: Planned**

- [ ] Authentication API
- [ ] Authorization middleware
- [ ] User management
- [ ] Web authentication
- [ ] Mobile authentication
- [ ] Desktop authentication
- [ ] Protected endpoints
- [ ] Forgot/reset password (scope menunggu keputusan tim)
- [ ] Loading & notification
- [ ] Cross-platform testing
- [ ] Regression testing
- [ ] Dokumentasi final

## 11. Aturan Development

- Perubahan fitur harus mengikuti kontrak API/database.
- Setiap fitur harus diuji sebelum ditandai selesai.
- Perubahan schema harus diselaraskan dengan API dan client.
- Jangan mengubah behavior bisnis yang sudah berjalan tanpa mencatat dampaknya.
- Jangan commit credential, password, JWT secret, atau file `.env`.
- Perubahan besar sebaiknya dikerjakan pada branch fitur dan digabungkan setelah review/testing.
- README diperbarui setelah status fitur benar-benar sesuai kondisi source code.

## 12. Catatan

README ini adalah roadmap kerja tim, bukan bukti bahwa seluruh checklist sudah diimplementasikan. Status checklist harus mengikuti kondisi source code dan hasil pengujian aktual.

Fitur hanya boleh ditandai selesai setelah diimplementasikan dan diuji oleh tim.
