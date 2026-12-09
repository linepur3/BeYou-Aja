# Kontrak Authentication & Authorization — BeYou

> **Status: DRAFT UNTUK REVIEW TIM.** Dokumen ini merupakan rancangan target bagi Backend, Web, Mobile, dan Desktop. Endpoint, tabel, serta middleware Authentication belum tersedia pada `main` commit `746bb86`. Jangan menganggap contoh request/response di sini sudah diimplementasikan. Keputusan yang belum disepakati ditandai secara eksplisit.

## 1. Tujuan dan batasan

Sistem memakai satu mekanisme Authentication & Authorization terpusat pada REST API Node.js + Express. Web Admin, Mobile SPG, dan Desktop Kasir tidak memverifikasi password atau memutuskan hak akses secara mandiri; ketiganya mengirim identitas/sesi ke backend.

Tujuan:
- mengidentifikasi pengguna melalui proses login;
- mengaitkan setiap request terlindungi dengan user yang terautentikasi;
- membatasi akses per role dan, jika relevan, kepemilikan resource;
- mengakhiri sesi secara terkontrol;
- menyediakan manajemen akun internal oleh ADMIN.

Tidak ada public self-registration. Akun dibuat oleh ADMIN setelah akun ADMIN pertama diprovisikan melalui proses backend yang terkontrol.

## 2. Role dan client utama

| Role | Client utama | Scope utama |
|---|---|---|
| `ADMIN` | Web Admin | Master data, pemantauan transaksi resmi, laporan, manajemen akun |
| `SPG` | Mobile | Katalog/stok, data pelanggan sesuai hak, draft pesanan miliknya |
| `KASIR` | Desktop Kasir | Antrean draft, validasi, checkout, pembayaran, nota, transaksi kasir |

Role pada akun ditetapkan oleh ADMIN atau proses bootstrap yang terkontrol. Client tidak mengirim role yang ingin dipakai sebagai dasar otorisasi.

**Usulan policy:** satu role menggunakan client utamanya. Jika role perlu login dari lebih dari satu client, perubahan harus disepakati dan dicatat di matriks akses serta diuji.

## 3. Prinsip keamanan

1. Endpoint internal melakukan authentication dan authorization di backend pada setiap request yang dilindungi.
2. Semua komunikasi deployment/production menggunakan HTTPS.
3. Password disimpan sebagai password hash adaptif dengan salt unik; jangan memakai enkripsi reversibel atau hash cepat seperti SHA-256 tunggal untuk penyimpanan password.
4. Algoritma yang direkomendasikan untuk implementasi baru adalah Argon2id dengan parameter yang sesuai dan diuji pada server. Scrypt dapat menjadi alternatif. bcrypt hanya dipilih jika ada alasan kompatibilitas/lingkungan, dengan work factor yang memadai dan batas input sesuai implementasinya.
5. JWT secret/key tidak boleh berada di source code atau repository. Gunakan environment/secret manager.
6. Payload JWT tidak boleh berisi password atau data pribadi yang tidak diperlukan.
7. Login perlu rate limiting dan pesan error kredensial generik.
8. Status akun nonaktif harus menolak login dan request terlindungi sesuai kebijakan sesi.
9. Backend tidak mempercayai role, user ID, atau kepemilikan resource yang dikirim bebas oleh client.
10. UI/route guard pada client memperbaiki pengalaman pengguna, tetapi bukan lapisan enforcement keamanan utama.

Referensi keamanan:
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP REST Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)

## 4. Identifier dan kredensial login

**Usulan awal:** gunakan `username` sebagai identifier login karena aplikasi merupakan sistem internal staf. Email dapat menjadi atribut opsional akun untuk kebutuhan kontak atau reset password, tetapi bukan identifier login sampai tim memutuskan sebaliknya.

Password dikirim melalui body HTTPS dan tidak pernah dikembalikan dalam response.

Request credential tidak boleh dicatat di application log. Response login gagal harus generik agar tidak mengungkap apakah username terdaftar atau akun nonaktif.

**Menunggu persetujuan:** apakah login menggunakan username saja atau username/email melalui field `identifier`.

## 5. Kontrak endpoint Authentication

Base path yang diusulkan: `/api/auth`.

Semua endpoint di bagian ini adalah **usulan kontrak**, belum diimplementasikan.

### 5.1 Login

`POST /api/auth/login` — publik, tetapi dilindungi rate limiting.

Request yang diusulkan:

~~~json
{
  "username": "nama-pengguna",
  "password": "password-pengguna",
  "client": "WEB"
}
~~~

Nilai `client` yang diusulkan: `WEB`, `MOBILE`, atau `DESKTOP`. Backend memeriksa kecocokan client dengan role akun.

Response sukses yang diusulkan:

~~~json
{
  "success": true,
  "data": {
    "access_token": "<jwt>",
    "token_type": "Bearer",
    "expires_in_seconds": 28800,
    "user": {
      "id_user": "<uuid>",
      "username": "nama-pengguna",
      "nama_lengkap": "Nama Pengguna",
      "role": "ADMIN"
    }
  }
}
~~~

Aturan:
- Password diverifikasi terhadap `password_hash`.
- Akun harus ditemukan, aktif, dan boleh menggunakan client yang dikirim.
- Backend membuat session aktif sebelum response login dikirim.
- JWT berisi klaim minimum: `sub` (id user), `role`, `jti` (session identifier), `iat`, dan `exp`; `iss`/`aud` dapat ditetapkan untuk validasi issuer/audience.
- Masa berlaku 8 jam merupakan **nilai usulan awal**, harus dikonfirmasi dengan kebutuhan operasional.
- Token tidak boleh dikirim melalui URL atau query string.

### 5.2 Identitas pengguna aktif

`GET /api/auth/me` — memerlukan access token dan session aktif.

Header:

~~~http
Authorization: Bearer <access_token>
~~~

Response yang diusulkan:

~~~json
{
  "success": true,
  "data": {
    "id_user": "<uuid>",
    "username": "nama-pengguna",
    "nama_lengkap": "Nama Pengguna",
    "role": "ADMIN",
    "is_aktif": true
  }
}
~~~

Client menggunakan endpoint ini untuk memulihkan identitas ketika aplikasi dibuka kembali. Backend tetap memverifikasi session di server, tidak sekadar memercayai role di UI atau payload yang disimpan client.

### 5.3 Logout

`POST /api/auth/logout` — memerlukan access token dan session aktif.

Response yang diusulkan:

~~~json
{
  "success": true,
  "message": "Sesi berhasil diakhiri."
}
~~~

Perilaku:
- Backend mencabut session yang sedang digunakan dengan mengisi `revoked_at`.
- Client menghapus token dan auth state lokal setelah logout berhasil atau setelah dipastikan sesi tidak lagi valid.
- Request berikutnya memakai token/session yang sudah dicabut harus ditolak.
- Logout tidak boleh hanya mengembalikan sukses sementara token masih diterima oleh endpoint protected.

**Usulan teknis:** JWT membawa `jti` yang cocok dengan `auth_sessions.id_session`. Authentication middleware memverifikasi signature dan masa berlaku JWT, lalu memastikan session masih aktif dan akun masih aktif. Ini menambah lookup database pada request protected tetapi memungkinkan revocation yang segera berlaku.

### 5.4 Error Authentication

Format error mengikuti struktur API yang ada:

~~~json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Autentikasi diperlukan."
  }
}
~~~

| HTTP | Kode yang diusulkan | Kondisi |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body login tidak lengkap atau format tidak valid |
| 401 | `INVALID_CREDENTIALS` | Username/password tidak valid |
| 401 | `UNAUTHORIZED` | Token hilang, tidak valid, kedaluwarsa, atau session dicabut |
| 403 | `FORBIDDEN` | User terautentikasi tetapi role/client tidak berhak |
| 429 | `TOO_MANY_ATTEMPTS` | Login dibatasi karena terlalu banyak percobaan |
| 500 | `INTERNAL_ERROR` | Kesalahan internal; jangan tampilkan stack trace |

Pesan login gagal tidak boleh membedakan username tidak ditemukan, password salah, atau akun nonaktif.

## 6. Kontrak manajemen akun

Semua endpoint manajemen akun hanya dapat diakses oleh `ADMIN`. Endpoint di bawah merupakan usulan awal; bentuk final harus diselaraskan dengan kebutuhan UI Web dan keputusan tim.

| Method | Endpoint | Tujuan |
|---|---|---|
| GET | `/api/users` | Daftar akun dengan pagination/pencarian |
| GET | `/api/users/:id` | Detail akun tanpa password hash |
| POST | `/api/users` | Membuat akun ADMIN/SPG/KASIR |
| PATCH | `/api/users/:id` | Mengubah nama dan atribut profil yang diizinkan |
| PATCH | `/api/users/:id/status` | Mengaktifkan/menonaktifkan akun |
| PATCH | `/api/users/:id/password` | Reset password oleh ADMIN sesuai kebijakan final |

Contoh request pembuatan akun:

~~~json
{
  "username": "spg01",
  "nama_lengkap": "Nama Staf",
  "role": "SPG",
  "password": "<password-awal>"
}
~~~

Aturan:
- `username` unik.
- Role hanya salah satu dari `ADMIN`, `SPG`, `KASIR`.
- Backend membuat password hash; hash tidak pernah dikirim kembali.
- API tidak menerima `password_hash` dari client.
- Pembuatan akun harus mengharuskan password awal yang aman atau mekanisme set-password sekali pakai sesuai keputusan tim.
- Penonaktifan akun harus mencegah login baru dan mencabut session aktif milik akun tersebut.
- Sistem perlu mencegah penonaktifan/penghapusan akun ADMIN terakhir yang masih diperlukan untuk administrasi.
- Tidak ada endpoint public registration.

## 7. Bootstrap ADMIN pertama

Karena tidak ada akun untuk membuat akun pertama, bootstrap harus dilakukan melalui proses backend satu kali yang terkontrol.

**Usulan:** script provisioning/CLI backend membaca username dan password awal dari environment yang hanya tersedia saat proses setup. Script membuat password hash dan akun role `ADMIN`, lalu menolak membuat duplikat jika akun awal sudah ada.

Jangan:
- menanam username/password tetap di source code;
- melakukan seed password plaintext;
- membuat route public `/register-admin`;
- menyimpan file `.env` ke Git.

Prosedur operasional bootstrap dan cara mengganti password awal perlu ditulis oleh PIC backend sebelum deployment.

## 8. Penyimpanan token per platform

| Client | Rancangan awal | Catatan |
|---|---|---|
| Web | Memprioritaskan cookie `HttpOnly`, `Secure`, `SameSite` jika backend mendukung cookie session; alternatif token in-memory dengan kebijakan reload yang disepakati | Hindari memilih `localStorage` secara otomatis. Cookie membutuhkan konfigurasi CORS/credentials dan perlindungan CSRF yang tepat |
| Mobile | Secure storage yang memanfaatkan Keychain/Keystore melalui library yang sesuai | Jangan menyimpan token pada AsyncStorage biasa untuk kebutuhan token sensitif |
| Desktop Windows | Windows Credential Manager atau DPAPI melalui implementasi yang sesuai | Jangan menyimpan token plaintext pada file konfigurasi biasa |

**Belum final:** jika ketiga client menggunakan Bearer token secara langsung, strategi Web harus dipilih dan risiko XSS/session reload dibahas. Jangan mengimplementasikan penyimpanan token sebelum keputusan ini dicatat.

## 9. Session, kedaluwarsa, dan revocation

Rancangan awal:
- Access token memiliki masa berlaku terbatas; usulan awal 8 jam.
- Session disimpan di backend dan terkait ke user.
- Logout mencabut session pada server.
- Akun dinonaktifkan mencabut seluruh session aktif.
- Token expired/revoked menghasilkan 401.
- Client membersihkan auth state dan mengarahkan pengguna ke Login tanpa redirect loop.
- Refresh token tidak masuk scope awal; pengguna login kembali setelah access token expired. Jika refresh token diperlukan, kontrak harus diperluas dengan rotasi, penyimpanan hash, revocation, dan pengujian replay.

Masa berlaku akhir dan apakah perlu refresh token masih menunggu kesepakatan tim.

## 10. Authorization — rancangan matriks awal

Tabel di bawah adalah target awal untuk ditinjau, bukan izin yang sudah diterapkan.

| Resource/aksi | ADMIN | SPG | KASIR |
|---|:---:|:---:|:---:|
| `GET /api/produk` dan detail | Ya | Ya | Ya |
| POST/PUT/PATCH/DELETE Produk | Ya | Tidak | Tidak |
| GET Pelanggan | Ya | Ya | Ya |
| POST/PUT Pelanggan | Ya | Ya* | Perlu keputusan |
| DELETE Pelanggan | Ya** | Tidak | Tidak |
| POST Draft Order | Tidak | Ya | Tidak |
| Ubah draft sendiri sebelum submit | Tidak | Ya | Tidak |
| Submit draft ke antrean Kasir | Tidak | Ya | Tidak |
| Lihat antrean draft | Memantau sesuai kebutuhan | Draft sendiri | Ya |
| Claim/process draft | Tidak | Tidak | Ya |
| Checkout draft menjadi Penjualan | Tidak | Tidak | Ya |
| GET Penjualan/riwayat resmi | Ya | Tidak/terbatas | Sesuai cakupan kasir |
| PATCH status Penjualan | Perlu keputusan | Tidak | Ya, sesuai aturan transaksi |
| Manajemen akun | Ya | Tidak | Tidak |

* Kewenangan SPG untuk membuat/memperbarui data pelanggan harus mengikuti kebutuhan operasional dan kepemilikan data.
  
** API saat ini menolak penghapusan pelanggan yang memiliki riwayat penjualan.

Authorization memeriksa role **dan** ownership. Contoh: SPG tidak boleh membaca atau mengubah draft milik SPG lain kecuali ada aturan berbagi yang disetujui. Kasir hanya dapat memproses draft yang belum diklaim atau yang memang diklaim oleh dirinya sesuai kebijakan antrean.

## 11. Integrasi client

### Web Admin — Kevin
- Login ADMIN, auth state, route protection, logout.
- Menolak user bukan ADMIN pada UI; backend tetap memeriksa role.
- Manajemen akun pengguna.
- Menangani 401/403, session expired, loading, success, dan error.

### Mobile SPG — Jeffrey
- Login SPG dan secure storage.
- Protected navigation.
- Menampilkan katalog, pelanggan, draft milik SPG, serta status submit.
- Menangani 401/403 dan session expired.

### Desktop Kasir — Calvin
- Login KASIR dan penyimpanan token aman di Windows.
- Protected forms/menus.
- Akses antrean draft, claim, validasi, checkout, pembayaran, dan nota.
- Menangani 401/403 dan session expired.

## 12. Acceptance criteria

- [ ] Login berhasil dengan kredensial valid.
- [ ] Kredensial salah ditolak dengan pesan generik.
- [ ] Akun nonaktif tidak dapat login.
- [ ] Request protected tanpa token ditolak 401.
- [ ] Token invalid/expired/revoked ditolak 401.
- [ ] Role yang tidak berhak ditolak 403.
- [ ] Ownership resource diperiksa di backend.
- [ ] Logout mencabut session di backend.
- [ ] Penonaktifan akun mencabut session aktif.
- [ ] Password tidak tersimpan plaintext.
- [ ] Bootstrap ADMIN tidak menggunakan credential hardcoded/public endpoint.
- [ ] Tidak ada public registration.
- [ ] Setiap client menyimpan/membersihkan token sesuai strategi platform.
- [ ] Web hanya dapat dipakai role ADMIN.
- [ ] Mobile hanya dapat dipakai role SPG.
- [ ] Desktop hanya dapat dipakai role KASIR.
- [ ] API Auth diuji langsung melalui Postman atau test otomatis.
- [ ] Regression test modul existing lulus.

## 13. Keputusan yang harus disetujui sebelum implementasi

| Keputusan | Rekomendasi awal | Status |
|---|---|---|
| Identifier login | Username | Menunggu persetujuan |
| Role-client mapping | ADMIN-Web, SPG-Mobile, KASIR-Desktop | Menunggu persetujuan |
| Password hashing | Argon2id; scrypt alternatif; bcrypt jika ada alasan kompatibilitas | Menunggu PIC backend |
| Token | JWT access token dengan session ID/JTI yang dapat dicabut | Menunggu PIC backend |
| Masa berlaku | 8 jam sebagai nilai awal yang dapat dikonfigurasi | Menunggu persetujuan |
| Refresh token | Tidak untuk scope awal; login ulang setelah expired | Menunggu persetujuan |
| Logout | Server-side session revocation | Menunggu persetujuan |
| Web token storage | HttpOnly Secure SameSite cookie atau alternatif in-memory setelah review | Belum diputuskan |
| Bootstrap ADMIN | Script provisioning sekali jalan berbasis environment | Menunggu PIC backend |
| Account management | ADMIN membuat/mengubah/menonaktifkan akun | Menunggu persetujuan |
| Reset password | Reset oleh ADMIN untuk sistem internal; email reset opsional di luar scope awal | Menunggu persetujuan |
| Izin CRUD Pelanggan | ADMIN dan SPG dapat create/update; hapus ADMIN dengan constraint riwayat | Menunggu persetujuan |
| Izin pembatalan Penjualan | KASIR; kewenangan ADMIN perlu keputusan | Menunggu persetujuan |
| Rate limiting login | Diperlukan; angka limit ditetapkan saat implementasi | Menunggu PIC backend |

## 14. Tanggung jawab dan urutan kerja

| Urutan | PIC | Hasil |
|---|---|---|
| 1. Review kontrak | Kevin mengoordinasikan; Jeffrey dan Calvin memberi persetujuan | Matriks role, endpoint, session, token, dan penyimpanan disepakati |
| 2. Database Auth | Calvin | Schema users dan auth_sessions |
| 3. Backend Auth | Calvin | Login, me, logout, middleware, user management |
| 4. Pengujian backend | Calvin | Hasil test request sukses/gagal dan authorization |
| 5. Web Auth | Kevin | Login ADMIN, route guard, logout, user management |
| 6. Mobile Auth | Jeffrey | Login SPG, secure storage, protected navigation |
| 7. Desktop Auth | Calvin | Login KASIR, secure storage, protected screen |
| 8. Integrasi lintas client | Tim | Role, session, dan regression test |

Perubahan kontrak harus dicatat sebelum implementasi client yang bergantung pada field atau mekanisme tersebut.
