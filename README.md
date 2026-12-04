# UoH Dormitory Management System (`uoh-dorm-v2`)

Sistem manajemen asrama mahasiswa internasional **University of Hail (UoH)** berbasis Next.js App Router, Prisma v7, PostgreSQL (Neon), dan Better Auth. Mendukung penuh bilingual **Bahasa Arab (RTL)** dan **Bahasa Inggris (LTR)** untuk tiga peran pengguna: `ADMIN`, `STAFF`, dan `STUDENT`.

Untuk spesifikasi produk lengkap, matriks RBAC, kontrak 52 API endpoint, skema database, dan roadmap pasca-v2, lihat **[PRD.md](./PRD.md)**.

---

## Fitur Utama `v2`
- **Dual-Identifier Authentication & Quarantine:** Login via Email (`ADMIN`/`STAFF`) atau University ID digit-only (`STUDENT`), verifikasi sesi langsung ke database (`disableCookieCache: true`), dan wajib ganti password saat login pertama (`mustChangePassword`).
- **Role-Specific Dashboards:**
  - **Admin Dashboard:** 4 KPI mahasiswa, grafik aktivitas lintas modul (`7d`/`30d`) + export CSV, dan *Needs Your Action Inbox* dengan aksi cepat inline.
  - **Student Dashboard (`v2`):** Quick Actions, slim contextual alerts (`/documents`), 4 KPI cards seragam (termasuk kartu Iqomah bergradien dinamis), dan *Unified Student Hub* (`Active & Updates`, `Announcements` + inline read-receipt, `Pending Forms`).
- **Students Directory & Academic Programs:** Filter/sort, quick-view drawer, bulk CSV import (maks 200 baris, password awal = `universityId`), Print Table Builder + export **`.xlsx` (ExcelJS)** & CSV, inline `PrintSettingsDialog`, serta manajemen Program Studi khusus `ADMIN`.
- **Unified Documents Catalog, Vault & Requests:** Katalog tipe dokumen terpadu, Student Vault otomatis saat `COMPLETED`, cetak dossier A4 resmi, dan partial unique index PostgreSQL mencegah permintaan aktif ganda.
- **Leave Permissions & GPS Return Check-in:** 3 tipe izin (`OUT_OF_TOWN`, `OVERNIGHT`, `VACATION`), auto-start >24 jam, dan validasi geofence GPS Haversine saat kembali ke asrama.
- **Complaints / Helpdesk Ticketing:** Table & Kanban view, percakapan 2 arah + internal notes staf, auto-transition `PENDING → IN_PROGRESS` pada balasan publik staf pertama, dan hapus tiket khusus `ADMIN` + pembersihan lampiran.
- **Forms Engine & QR Attendance:** Drag-and-drop builder + Live Preview tab, 11 tipe field (termasuk `time` & `file`), kuota respons atomik (`maxResponses` dengan `SELECT ... FOR UPDATE`), mode presensi GPS (`useLocation`), `autoAnnounce` + kategori, `allowEditResponse`, non-responders, manual entry, dan export **`.xlsx`** / CSV.
- **Announcements & Pluggable File Storage:** Pengumuman bilingual dengan tracking *seen* & *acknowledgement*, serta penyimpanan file `local` atau `gdrive` (magic-byte check, batas 10 MB, kuota mahasiswa, anti-IDOR).

---

## Tech Stack

| Layer | Teknologi & Versi (`package.json`) |
| :--- | :--- |
| **Framework & Runtime** | Next.js `16.4.6` (App Router, Turbopack), React `19.3.0`, TypeScript `^5` |
| **Styling & UI** | Tailwind CSS `4.3.3`, Radix UI (shadcn/ui), Lucide React `0.516.0`, Sonner |
| **Database & ORM** | PostgreSQL (Neon), Prisma `7.10.1` (`@prisma/adapter-pg`, `pg` `8.23.1`) |
| **Authentication** | Better Auth `1.7.26` (`admin`, `username`, `nextCookies`) |
| **Data, Forms & Charts** | Axios `1.21.1`, TanStack React Query `5.108.0`, React Hook Form `7.56.2`, Zod `4.6.7`, Recharts `3.6.0` |
| **Utilities** | ExcelJS `^4.4.0`, Leaflet `1.9.4`, `@dnd-kit/*`, QRCode `1.5.4`, `browser-image-compression` |

---

## Prasyarat & Environment Variables

### Prasyarat
- **Node.js** `>= 20` (disarankan LTS `22+`) dan `npm`
- **PostgreSQL** (Neon DB atau PostgreSQL lokal)

### Environment Variables
Salin `.env.example` menjadi `.env` (jangan pernah commit `.env`):

```bash
cp .env.example .env
```

Seluruh variabel yang dibaca kode aktual (`process.env.*`):

| Variabel | Wajib | Keterangan |
| :--- | :---: | :--- |
| `DATABASE_URL` | Ya | Connection string PostgreSQL (dipakai oleh `lib/prisma.ts` dan `prisma7.config.ts`) |
| `BETTER_AUTH_SECRET` | Ya | Secret acak panjang untuk Better Auth (mis. `openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | Ya | URL publik aplikasi (lokal default: `http://localhost:3001`) |
| `TRUSTED_PROXIES` | Opsional | Daftar IP/CIDR reverse proxy dipisah koma untuk ekstraksi IP rate-limit |
| `STORAGE_PROVIDER` | Opsional | Adapter penyimpanan file: `"local"` (default) atau `"gdrive"` |
| `LOCAL_UPLOAD_DIR` | Opsional | Folder penyimpanan lokal saat `STORAGE_PROVIDER="local"` (default: `.uploads`) |
| `GDRIVE_FOLDER_ID` | Jika `gdrive` | ID folder Google Drive tujuan upload |
| `GDRIVE_TOKEN_URL` | Jika `gdrive` | Endpoint token OAuth Google (`https://oauth2.googleapis.com/token`) |
| `GDRIVE_UPLOAD_URL` | Jika `gdrive` | Endpoint upload multipart Google Drive API (`https://www.googleapis.com/upload/drive/v3/files?...`) |
| `GDRIVE_FILES_URL` | Jika `gdrive` | Endpoint files Google Drive API (`https://www.googleapis.com/drive/v3/files`) |
| `GDRIVE_SCOPE` | Jika `gdrive` | Scope OAuth Drive (`https://www.googleapis.com/auth/drive.file`) |
| `GDRIVE_CLIENT_ID`, `GDRIVE_CLIENT_SECRET`, `GDRIVE_REFRESH_TOKEN` | Opsi A `gdrive` | Kredensial OAuth2 Refresh Token untuk Google Drive personal |
| `GOOGLE_SERVICE_ACCOUNT_JSON` / `GOOGLE_SERVICE_ACCOUNT_FILE` | Opsi B `gdrive` | Kredensial Service Account JWT (inline JSON atau path file) untuk Shared Drive |

---

## Instalasi & Menjalankan Lokal

```bash
# 1. Instal dependensi (postinstall otomatis menjalankan prisma generate)
npm install

# 2. Generate Prisma v7 Client secara eksplisit
npx prisma generate --config prisma7.config.ts

# 3. Terapkan seluruh migrasi ke PostgreSQL
npx prisma migrate deploy --config prisma7.config.ts

# 4. Jalankan server pengembangan (port 3001)
npm run dev
```

Buka **[http://localhost:3001](http://localhost:3001)** di browser.

---

## Skrip NPM & Alur Migrasi Prisma 7

### Daftar Skrip (`package.json`)
- `npm run dev` — Menjalankan Next.js dev server pada port **`3001`** (`next dev -p 3001`).
- `npm run build` — Menjalankan `prisma generate --config prisma7.config.ts && next build`.
- `npm run start` — Menjalankan server produksi (`next start`).
- `npm run typecheck` — Pemeriksaan tipe TypeScript (`tsc --noEmit`).
- `npm run lint` — Pemeriksaan ESLint (`eslint`).
- `postinstall` — Otomatis menjalankan `prisma generate --config prisma7.config.ts`.

### Aturan Penting Migrasi Prisma 7 (`prisma7.config.ts`)
> **PERINGATAN:** **JANGAN** menjalankan `npx prisma db push`! Database memiliki **partial unique index raw SQL** (`document_request_active_unique` pada migrasi `20261125210000_document_request_active_unique`) yang tidak dapat direpresentasikan di `schema.prisma` dan akan terhapus oleh `db push`.

Karena koneksi Neon `-pooler` (PgBouncer) dapat membuat `prisma migrate dev` tertahan pada shadow database, gunakan alur berikut saat mengubah `prisma/schema.prisma`:

```bash
# 1. Buat SQL diff dan pastikan tidak ada perintah DROP INDEX untuk document_request_active_unique
npx prisma migrate diff \
  --from-config-datasource \
  --to-schema prisma/schema.prisma \
  --config prisma7.config.ts \
  --script

# 2. Simpan SQL yang relevan ke prisma/migrations/<YYYYMMDDHHMMSS>_<nama_migrasi>/migration.sql

# 3. Terapkan migrasi, cek status, dan regenerasi client
npx prisma migrate deploy --config prisma7.config.ts
npx prisma migrate status --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
```

---

## Peta Direktori Inti

```text
uoh-dorm-v2/
├── app/
│   ├── (auth)/              # Halaman publik auth: /login, /change-password
│   ├── (app)/               # Halaman terautentikasi: (dashboard), students, staff,
│   │                        # documents, permissions, complaints, announcements, forms, profile
│   ├── f/[id]/              # Halaman publik/QR pengisian formulir & edit respons
│   └── api/                 # 52 Next.js Route Handlers (100% Prisma + Better Auth)
├── components/
│   ├── shared/              # Komponen lintas modul (FileUpload, FilePreview, ConfirmDialog, PrintSettingsDialog, dll.)
│   └── ui/                  # Primitif UI Radix / shadcn
├── context/                 # AuthContext, I18nContext, NotificationsContext
├── i18n/                    # Kamus terjemahan bilingual EN/AR (translations.ts)
├── lib/
│   ├── auth.ts              # Konfigurasi Better Auth (username, admin, hooks, session)
│   ├── prisma.ts            # Singleton PrismaPg v7 dengan auto-invalidation saat HMR
│   ├── excel.ts             # Builder export .xlsx (ExcelJS, RTL, anti-formula injection)
│   ├── print-settings.ts    # Tipe & default pengaturan cetak global
│   ├── profile-edit-policy.ts # Kebijakan field profil yang boleh diedit mahasiswa
│   ├── forms/               # Validator field, geo Haversine, schedule state
│   └── server/              # Helper API (http.ts, files.ts, students.ts, forms.ts, storage/, dll.)
├── prisma/
│   ├── schema.prisma        # 17 model & 10 enum PostgreSQL
│   ├── migrations/          # 20 migrasi SQL terurut (termasuk partial unique index)
│   └── generated/prisma/    # Generated Prisma v7 client (output konfigurasi)
├── prisma7.config.ts        # Konfigurasi CLI Prisma v7
├── proxy.ts                 # Route guard optimistik (login, mustChangePassword, RBAC path)
├── PRD.md                   # Spesifikasi produk lengkap (Single Source of Truth)
└── README.md                # Dokumentasi onboarding & panduan pengembangan
```
