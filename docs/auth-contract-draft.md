# Draft Kontrak Authentication & Authorization — BeYou

> **Status: DRAFT / BELUM DISETUJUI TIM.** Dokumen ini disiapkan oleh Kevin sebagai Project Manager dan PIC Web untuk menyamakan kontrak sebelum implementasi backend oleh Calvin, Mobile oleh Jeffrey, dan Web oleh Kevin. Ini bukan bukti endpoint, tabel, atau fitur Auth sudah tersedia. Jangan mulai integrasi client berdasarkan asumsi yang belum disepakati.

## 1. Tujuan dan batasan

Authentication harus terpusat di REST API yang sudah digunakan oleh Web, Mobile, dan Desktop. Client hanya mengirim kredensial saat login, menerima token, lalu mengirim token untuk request berikutnya. Validasi identitas dan hak akses tetap dilakukan oleh backend.

Dokumen ini hanya menyiapkan rancangan dan daftar keputusan. Tidak ada perubahan pada source backend, schema SQLite, aplikasi Mobile, atau aplikasi Desktop dalam tahap persiapan ini.

## 2. Role dan client

| Role | Client utama | Kebijakan login yang diusulkan |
|---|---|---|
| `ADMIN` | Web Admin | Dapat login melalui Web |
| `SPG` | Mobile | Dapat login melalui Mobile |
| `KASIR` | Desktop Kasir | Dapat login melalui Desktop |

Role merupakan atribut akun yang ditetapkan oleh pihak berwenang, bukan nilai yang boleh dipilih bebas pada form login atau public registration.

**Perlu persetujuan tim:** apakah satu role hanya boleh login melalui client utamanya atau role tertentu boleh menggunakan lebih dari satu client. Matriks final endpoint CRUD juga belum ditetapkan dalam dokumen ini.

## 3. Alur autentikasi yang diusulkan

1. Pengguna membuka client sesuai role.
2. Client mengirim identifier dan password melalui HTTPS ke endpoint login.
3. Backend memverifikasi akun, password hash, status akun, dan kebijakan client-role.
4. Jika valid, backend mengembalikan access token dan profil pengguna minimum.
5. Client menyimpan token sesuai mekanisme penyimpanan yang disepakati untuk platformnya.
6. Request ke endpoint protected mengirim header `Authorization: Bearer <access_token>`.
7. Backend memverifikasi tanda tangan, masa berlaku, identitas, dan hak akses token.
8. Client menghapus token lokal saat logout. Untuk JWT stateless, logout lokal tidak otomatis membatalkan token yang sudah dicuri; mekanisme revocation/denylist perlu diputuskan terpisah bila dibutuhkan.

## 4. Draft endpoint Authentication

Base path yang diusulkan: `/api/auth`.

### 4.1 Login

**Usulan:** `POST /api/auth/login`

Request:

```json
{
  "identifier": "username-atau-email",
  "password": "password-pengguna"
}
```

Response sukses yang diusulkan:

```json
{
  "success": true,
  "data": {
    "access_token": "<jwt>",
    "token_type": "Bearer",
    "expires_in_seconds": 3600,
    "user": {
      "id_user": "<uuid>",
      "username": "nama-pengguna",
      "email": "pengguna@example.com",
      "role": "ADMIN"
    }
  }
}
```

Ketentuan:
- Password tidak boleh dikembalikan ke client.
- Backend menyimpan password dalam bentuk hash menggunakan algoritma yang dipilih dan dikonfirmasi Calvin.
- Pesan kegagalan kredensial sebaiknya generik agar tidak membocorkan apakah username/email terdaftar.
- Nilai `expires_in_seconds`, penggunaan username/email, dan kebijakan akun nonaktif harus dikonfirmasi sebelum implementasi.

### 4.2 Identitas pengguna aktif

**Usulan:** `GET /api/auth/me`

Header:

```http
Authorization: Bearer <access_token>
```

Response sukses yang diusulkan:

```json
{
  "success": true,
  "data": {
    "id_user": "<uuid>",
    "username": "nama-pengguna",
    "email": "pengguna@example.com",
    "role": "ADMIN"
  }
}
```

Endpoint ini digunakan client untuk memeriksa token dan mendapatkan identitas/role saat aplikasi dibuka atau dimuat ulang. Backend harus menolak token yang tidak ada, tidak valid, atau kedaluwarsa.

### 4.3 Logout

Untuk rancangan JWT stateless, tindakan logout minimum adalah menghapus token dari penyimpanan client dan membersihkan state pengguna. Endpoint `POST /api/auth/logout` **belum ditetapkan**.

Calvin dan tim perlu menentukan apakah token revocation diperlukan. Jangan membuat endpoint logout yang hanya mengembalikan sukses tetapi tidak benar-benar membatalkan token di server.

## 5. Format error yang diusulkan

Format mengikuti konvensi API BeYou yang sudah ada:

```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Autentikasi diperlukan."
  }
}
```

| HTTP | Kode usulan | Kondisi |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Identifier/password kosong atau format request tidak valid |
| 401 | `INVALID_CREDENTIALS` | Kredensial salah atau akun tidak dapat diautentikasi |
| 401 | `UNAUTHORIZED` | Token tidak ada, tidak valid, atau kedaluwarsa |
| 403 | `FORBIDDEN` | Identitas valid tetapi role/client tidak memiliki akses |
| 429 | `TOO_MANY_ATTEMPTS` | Percobaan login dibatasi, jika rate limiting disepakati |
| 500 | `INTERNAL_ERROR` | Kesalahan internal tanpa membocorkan stack trace |

Kode dan status HTTP final harus diselaraskan dengan pola error middleware backend yang akan diterapkan Calvin.

## 6. Prinsip keamanan minimum

- Semua komunikasi production menggunakan HTTPS.
- Password tidak boleh disimpan atau dicatat sebagai plaintext.
- JWT secret/private key disimpan melalui environment/secret manager dan tidak di-commit.
- Token memiliki masa berlaku dan klaim minimum; jangan menaruh password atau data sensitif di dalam payload.
- Backend memeriksa authorization pada setiap endpoint protected. Menyembunyikan menu atau route di frontend bukan pengganti authorization backend.
- Public registration tidak boleh memberi pengguna kemampuan membuat akun `ADMIN`.
- Percobaan login perlu dibatasi atau dimonitor sesuai keputusan implementasi.
- Penyimpanan token Web harus diputuskan secara eksplisit dengan mempertimbangkan risiko XSS dan kebutuhan reload session. Jangan langsung memilih `localStorage` sebagai keputusan default.
- Token yang kedaluwarsa harus membuat client membersihkan auth state dan meminta pengguna login kembali.

## 7. Account management

Akun dibuat/dikelola oleh ADMIN; public registration tidak termasuk scope awal.

**Belum ditetapkan:** endpoint daftar akun, membuat akun, mengubah role/status, menonaktifkan akun, dan reset password. Bentuk request/response harus dikonfirmasi dengan implementasi backend sebelum halaman manajemen akun Web dibuat.

## 8. Forgot / reset password — keputusan belum dibuat

Ada dua opsi yang perlu dipilih tim:

| Opsi | Alur | Dampak |
|---|---|---|
| Reset oleh ADMIN | ADMIN mengatur ulang password akun SPG/KASIR | Lebih sederhana untuk sistem internal; tidak memerlukan SMTP |
| Reset melalui email | Pengguna meminta tautan reset, menerima email, lalu menetapkan password baru | Memerlukan SMTP/provider email, token reset sekali pakai, hash token, dan masa berlaku |

Sampai keputusan dibuat, fitur forgot/reset password tidak dimasukkan ke implementasi Web maupun backend dan tidak boleh ditandai selesai.

## 9. Tanggung jawab dan urutan kerja

| Urutan | PIC | Tugas | Prasyarat |
|---|---|---|---|
| 1 | Kevin + tim | Review role, alur, endpoint, response, token, dan kebijakan client | Draft dokumen ini |
| 2 | Calvin | Finalisasi schema akun, hashing, login, JWT, middleware, dan endpoint Auth | Kontrak disetujui |
| 3 | Calvin | Uji endpoint Auth di Postman dan dokumentasikan response aktual | Backend Auth tersedia |
| 4 | Kevin | Bangun Auth API client, halaman Login, auth state, route guard, role guard, dan Logout Web | Contract final + endpoint teruji |
| 5 | Jeffrey | Integrasi Auth dan protected navigation Mobile | Contract final + endpoint teruji |
| 6 | Calvin | Integrasi Auth dan protected screen Desktop | Contract final + endpoint teruji |
| 7 | Tim | Uji lintas client, role salah, token invalid/expired, dan regresi modul lama | Integrasi tiap client selesai |

**Batas tugas:** Kevin tidak mengubah tabel SQLite, endpoint backend, middleware, atau source Mobile/Desktop. Calvin tidak perlu menunggu UI Web untuk menyelesaikan endpoint Auth, tetapi kontrak perlu disepakati sebelum backend dan client berjalan dengan asumsi berbeda.

## 10. Acceptance criteria untuk Web (belum dikerjakan)

Web Auth baru dapat dianggap selesai jika:
- [ ] Login mengirim request ke endpoint Auth final, bukan data dummy.
- [ ] Kredensial valid dapat login dan kredensial salah ditolak.
- [ ] Token dan profil user diterima sesuai kontrak final.
- [ ] Session dipulihkan atau diminta login ulang sesuai kebijakan token final.
- [ ] Route/dashboard hanya dapat dibuka saat autentikasi valid.
- [ ] Web menolak role selain `ADMIN`; backend tetap menjadi enforcement utama.
- [ ] Logout menghapus auth state dan token sesuai kebijakan final.
- [ ] Loading, success, dan error state tampil konsisten.
- [ ] Token invalid/expired ditangani tanpa loop redirect.
- [ ] Build TypeScript/Vite dan regression test modul Produk, Pelanggan, Penjualan, Dashboard, dan Reports lulus.

## 11. Keputusan terbuka sebelum coding

| Keputusan | Usulan awal | Status |
|---|---|---|
| Identifier login | Username atau email melalui satu field `identifier` | Menunggu persetujuan |
| Role-client mapping | ADMIN-Web, SPG-Mobile, KASIR-Desktop | Menunggu persetujuan |
| Token | JWT Bearer access token | Menunggu konfirmasi backend |
| Masa berlaku token | Ditentukan melalui konfigurasi backend | Belum ditetapkan |
| Refresh token | Tidak masuk scope awal kecuali ada kebutuhan | Menunggu persetujuan |
| Revocation saat logout | Hapus token pada client; server-side revocation jika diperlukan | Menunggu persetujuan |
| Penyimpanan token Web | Pilih setelah review risiko dan arsitektur | Belum ditetapkan |
| Account management API | Dirancang oleh Calvin berdasarkan kebutuhan ADMIN | Belum ditetapkan |
| Forgot/reset password | Reset oleh ADMIN atau email/SMTP | Menunggu keputusan |
| Detail izin CRUD per role | Dibahas per endpoint berdasarkan tugas operasional | Belum ditetapkan |

Jangan mengubah status draft menjadi final atau memulai integrasi Web sebelum keputusan yang memengaruhi request/response dan token disetujui bersama.
