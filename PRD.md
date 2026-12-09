# PRD — UoH Dormitory Management System (`uoh-dorm-v2`)

> **Single Source of Truth — Post-Wave 2 Production Rewrite**  
> Dokumen ini merupakan spesifikasi resmi untuk seluruh arsitektur, alur bisnis, skema basis data, kontrak API, aturan keamanan, dan standar antarmuka `uoh-dorm-v2`. Seluruh rincian diverifikasi langsung terhadap kode aktual `uoh-dorm-v2` (setelah Wave 1 Stabilization, Wave 2 Feature Porting & Student Dashboard Redesign, serta hardening runtime Prisma v7). Repositori lama `v1` tidak lagi menjadi dependensi operasional.

---

## 1. Executive Summary & Product Vision

**Nama Aplikasi:** UoH Dormitory Management System (`uoh-dorm-v2`)  
**Institusi:** University of Hail (UoH), Arab Saudi — Deanship of Student Affairs · Housing Administration  
**Bahasa:** Bilingual Arab (`ar`, RTL) & Inggris (`en`, LTR)  
**Target Pengguna:** Admin Asrama (`ADMIN`), Staf Operasional Asrama (`STAFF`), Mahasiswa Penghuni (`STUDENT`), serta akses terbatas Publik/QR untuk pengisian formulir (`/f/[id]`).

### Visi Produk
Menyediakan platform manajemen asrama mahasiswa internasional terpadu yang sepenuhnya berbasis **API + PostgreSQL (Neon)** untuk mengelola data kependudukan mahasiswa, validitas dokumen (Paspor & Iqomah/Visa Pelajar), layanan permintaan dokumen resmi (*Watsa'iq*), perizinan keluar/cuti (*Permissions*) dengan verifikasi geofence GPS, tiket pengaduan/helpdesk (*Complaints*), pengumuman (*Announcements*) dengan bukti baca (*read receipts*), serta formulir digital & presensi QR/GPS (*Forms*).

### Peningkatan Arsitektur `v1` → `v2`
- **100% API + PostgreSQL (Tanpa Demo JSON Store / Dual-Write):** Menghapus total arsitektur hybrid Hono JSON store dan bridge cookie `demo_user` dari `v1`; seluruh 93 route API membaca dan menulis langsung ke Neon PostgreSQL melalui **Prisma v7 (`7.10.1`)** dan `@prisma/adapter-pg`.
- **Autentikasi & Otorisasi Kuat (Better Auth `1.7.26`):** Login dual-identifier (`username` digit University ID untuk mahasiswa, `email` untuk staf/admin), karantina wajib ganti password awal (`mustChangePassword`), dan verifikasi sesi langsung ke database (`disableCookieCache: true`) pada setiap endpoint API.
- **Pluggable File Storage:** Metadata terpusat di tabel `FileRecord` dengan adapter `local` atau `gdrive`, verifikasi *magic bytes*, kuota penyimpanan per mahasiswa, kontrol akses anti-IDOR, dan pembersihan otomatis file yang tidak lagi direferensikan.
- **Unified Documents Catalog + Student Vault:** Katalog tipe dokumen terpadu untuk dokumen milik mahasiswa maupun layanan pengajuan dokumen resmi, dengan *auto-delivery* ke vault saat permintaan `COMPLETED` dan partial unique index PostgreSQL untuk mencegah permintaan duplikat aktif.
- **Desain Modular & Visual Language `v2`:** Pemecahan layar monolitik `v1` menjadi struktur route modular (`_components/` & `_lib/`), Admin Dashboard berorientasi aksi (*Needs Your Action* inbox), Student Dashboard `v2` seragam (*4 KPI Cards* + *Unified Student Hub*), serta export `.xlsx` (`exceljs`) anti-formula injection.

---

## 2. User Personas, Roles & RBAC Matrix

Role disimpan dalam huruf besar di basis data (`Role`: `ADMIN`, `STAFF`, `STUDENT`) dan dinormalisasi ke huruf kecil di client `AuthContext`. Better Auth Admin plugin dikonfigurasi di `lib/permissions.ts` sehingga **hanya `ADMIN`** yang memiliki hak penuh atas endpoint `/api/auth/admin/*`; `STAFF` dan `STUDENT` memiliki statement kosong (`{ user: [], session: [] }`) agar tidak dapat mempromosikan diri atau mengubah akun admin.

### Persona
1. **`ADMIN` (Super Administrator / Kepala Pengelola Asrama):** Pemegang otoritas penuh atas seluruh modul, konfigurasi sistem, manajemen akun staf, program studi, kategori komplain, penghapusan permanen data (mahasiswa, form, tiket komplain, tipe dokumen non-sistem), serta kebijakan edit profil dan geofencing.
2. **`STAFF` (Staf Operasional Asrama):** Menangani operasional harian—direktori & impor mahasiswa, verifikasi dokumen & cetak dossier, persetujuan/penolakan izin keluar, penanganan & balasan tiket komplain, publikasi pengumuman, pembuatan & pengelolaan formulir digital, serta pengaturan template cetak. Tidak dapat menghapus mahasiswa/staf/komplain/form atau mengubah katalog program studi maupun pengaturan kebijakan admin.
3. **`STUDENT` (Mahasiswa Asrama):** Mengakses ringkasan pribadi di Student Dashboard, mengelola dokumen pribadi di Vault & mengajukan permintaan dokumen, mengajukan/memulai/mengakhiri izin keluar, membuat & menindaklanjuti tiket komplain sendiri, membaca & mengakui (*acknowledge*) pengumuman, mengisi formulir (dan mengedit respons bila diizinkan), serta memperbarui field profil sesuai kebijakan `ProfileEditPolicy`.
4. **Public / Unauthenticated:** Hanya dapat mengakses halaman login (`/login`) dan halaman pengisian formulir publik QR (`/f/[id]`, `/api/forms/[id]/public`, `/api/forms/[id]/location`, `POST /api/forms/[id]/submit`), kecuali field bertipe `file` dan fitur edit respons yang mensyaratkan akun login.

### Matriks Hak Akses (RBAC)

| Modul / Operasi | `ADMIN` | `STAFF` | `STUDENT` | Public |
| :--- | :---: | :---: | :---: | :---: |
| Admin Dashboard (`GET /api/dashboard/admin`) | ✅ | ✅ | ❌ (`403`) | ❌ (`401`) |
| Student Dashboard (`GET /api/dashboard/student`) | ❌ (`403`) | ❌ (`403`) | ✅ | ❌ (`401`) |
| Students — Lihat, Tambah, Edit, Bulk CSV (`GET/POST /api/students`, `PATCH /api/students/[id]`, `POST /api/students/bulk`) | ✅ | ✅ | ❌ (`403`) | ❌ (`401`) |
| Students — Hapus Mahasiswa (`DELETE /api/students/[id]`) | ✅ | ❌ (`403`) | ❌ (`403`) | ❌ (`401`) |
| Students — Reset Password Mahasiswa (`POST /api/students/[id]/reset-password`) | ✅ | ❌ (`403` + UI tersembunyi) | ❌ (`403`) | ❌ (`401`) |
| Profile Sendiri (`GET/PATCH /api/students/me`) | ❌ (`403`) | ❌ (`403`) | ✅ (dibatasi Policy) | ❌ (`401`) |
| Academic Programs — Baca (`GET /api/programs`) | ✅ | ✅ | ✅ | ❌ (`401`) |
| Academic Programs — Mutasi (`POST /api/programs`, `PATCH/DELETE /api/programs/[id]`) | ✅ | ❌ (`403` + UI tersembunyi) | ❌ (`403`) | ❌ (`401`) |
| Staff Management — List, Tambah, Lihat, Hapus (`GET/POST /api/staff`, `GET/DELETE /api/staff/[id]`) | ✅ | ❌ (`403`) | ❌ (`403`) | ❌ (`401`) |
| Staff Management — Edit (`PATCH /api/staff/[id]`) | ✅ (semua staf; ganti role bukan diri sendiri) | ✅ (hanya profil/password sendiri) | ❌ (`403`) | ❌ (`401`) |
| Document Types — Baca (`GET /api/document-types`) | ✅ | ✅ | ✅ | ❌ (`401`) |
| Document Types — Buat & Edit (`POST /api/document-types`, `PATCH /api/document-types/[id]`) | ✅ | ✅ | ❌ (`403`) | ❌ (`401`) |
| Document Types — Hapus Non-Sistem (`DELETE /api/document-types/[id]`) | ✅ | ❌ (`403`) | ❌ (`403`) | ❌ (`401`) |
| Student Vault (`GET/POST /api/student-documents`, `PATCH/DELETE /api/student-documents/[id]`) | ✅ (semua) | ✅ (semua) | ✅ (milik sendiri & sesuai flag) | ❌ (`401`) |
| Document Requests — Baca & Update (`GET/PATCH /api/documents`, `[id]`) | ✅ (semua) | ✅ (semua) | ✅ (milik sendiri; edit/cancel hanya `PENDING`) | ❌ (`401`) |
| Document Requests — Buat (`POST /api/documents`) | ❌ (`403`) | ❌ (`403`) | ✅ | ❌ (`401`) |
| Document Requests — Hapus (`DELETE /api/documents/[id]`) | ✅ (semua) | ❌ (`403`) | ✅ (milik sendiri & `PENDING`) | ❌ (`401`) |
| Permissions — Lihat & Update (`GET/PATCH /api/permissions`, `[id]`) | ✅ (semua) | ✅ (semua) | ✅ (milik sendiri: edit `PENDING`, start/return/cancel) | ❌ (`401`) |
| Permissions — Ajukan (`POST /api/permissions`) | ❌ (`403`) | ❌ (`403`) | ✅ | ❌ (`401`) |
| Complaints — Buat (`POST /api/complaints`) | ❌ (`403`) | ❌ (`403`) | ✅ | ❌ (`401`) |
| Complaints — Lihat, Balas, Update (`GET/PATCH /api/complaints/[id]`, `POST .../messages`) | ✅ (semua + internal notes) | ✅ (semua + internal notes) | ✅ (milik sendiri; hanya resolve & balasan publik) | ❌ (`401`) |
| Complaints — Hapus Tiket (`DELETE /api/complaints/[id]`) | ✅ | ❌ (`403`) | ❌ (`403`) | ❌ (`401`) |
| Complaint Categories — Baca (`GET`) / Mutasi (`POST/PATCH/DELETE`) | ✅ / ✅ | ✅ / ❌ (`403`) | ✅ / ❌ (`403`) | ❌ (`401`) |
| Forms — Builder, Publish, Close, Duplicate, Responses, Manual Entry, Export | ✅ | ✅ | ❌ (`403`) | ❌ (`401`) |
| Forms — Hapus Form (`DELETE /api/forms/[id]`) | ✅ | ❌ (`403`) | ❌ (`403`) | ❌ (`401`) |
| Forms — List Published (`GET /api/forms`) & Edit Respons (`PATCH /api/forms/[id]/submit`) | ✅ (list admin) | ✅ (list admin) | ✅ (list & edit bila `allowEditResponse`) | ❌ (`401`) |
| Forms — Publik QR (`GET .../public`, `POST .../location`, `POST .../submit`) | ✅ | ✅ | ✅ (wajib ID sendiri) | ✅ (tanpa field `file`) |
| Announcements — Baca, Seen, Acknowledge | ✅ | ✅ | ✅ | ❌ (`401`) |
| Announcements — Buat, Edit, Hapus (`POST/PATCH/DELETE`) | ✅ | ✅ | ❌ (`403`) | ❌ (`401`) |
| Settings — Print/System (`GET/PATCH /api/settings/system`) | ✅ / ✅ | ✅ / ✅ | ✅ / ❌ (`403`) | ❌ (`401`) |
| Settings — Geofence, Permissions Note, Profile Edit Policy (`GET` / `PATCH`) | ✅ / ✅ | ✅ / ❌ (`403`) | ✅ / ❌ (`403`) | ❌ (`401`) |
| Files — Upload & Download (`/api/files/*`) | ✅ (semua) | ✅ (semua) | ✅ (IDOR-scoped + kuota) | ❌ (`401`) |
| Academic Terms — Baca (`GET /api/academic-terms`) | ✅ | ✅ | ✅ | ❌ (`401`) |
| Academic Terms — Kelola (`POST /api/academic-terms`, `PATCH/DELETE /api/academic-terms/[id]`) | ✅ | ❌ (`403`) | ❌ (`403`) | ❌ (`401`) |
| Student Schedule — Pribadi, Parse PDF, Pengecualian & Check-in 1-Tap (`GET/PUT/DELETE /api/schedules/me`, `POST /api/schedules/parse-pdf`, `GET/POST /api/schedules/me/exceptions`, `DELETE .../exceptions/[id]`, `GET/PUT/POST /api/schedules/me/checkins`, `DELETE .../checkins/[date]`) | ❌ (`403`) | ❌ (`403`) | ✅ (session-only, anti-IDOR) | ❌ (`401`) |
| Student Schedule — Inspeksi Staf (`GET /api/schedules/[studentId]`) | ✅ | ✅ | ❌ (`403`) | ❌ (`401`) |
| Campus Day Overrides / *Ta'liq Dirosah* (`GET /api/schedules/overrides` / `POST`, `DELETE /api/schedules/overrides/[id]`) | ✅ / ✅ | ✅ / ✅ | ✅ / ❌ (`403`) | ❌ (`401`) |
| Master Armada, Zona & Trip Transport (`GET /api/transport/config`, `zones`, `buses`, `trips` / Mutasi `POST/PATCH/DELETE`) | ✅ / ✅ | ✅ / ❌ (`403`) | ❌ (`403`) | ❌ (`401`) |
| Papan Jadwal Bus Mahasiswa (`GET /api/transport/board`) | ✅ | ✅ | ✅ (patuhi toggle `showBusScheduleToStudents` + `nextExam`) | ❌ (`401`) |
| Transport Analytics & Excel Export (`GET /api/schedules/transport-analytics`, `.../export`) | ✅ | ✅ | ❌ (`403`) | ❌ (`401`) |
| Exam Master & Bulk Import/Delete (`GET/POST/DELETE /api/exams/master`, `[id]`, `template`, `import`, `GET /api/exams/transport-analytics`, `.../export`) | ✅ | ✅ (`DELETE` seluruh term: `403`) | ❌ (`403`) | ❌ (`401`) |
| Student Exams & Overrides (`GET /api/exams/me`, `PUT /api/exams/me/overrides`, `DELETE .../overrides/[id]`) | ❌ (`403`) | ❌ (`403`) | ✅ (session-only, anti-IDOR) | ❌ (`401`) |
| Academic Calendar / Kaldik (`GET /api/calendar`, `[id]`; Mutasi `POST/PATCH/DELETE`, `template`, `import`, `fetch-uoh`, `transport-suggestions`; `DELETE ?academicYear` & `apply-transport-action`) | ✅ (penuh) | ✅ (`DELETE ?academicYear` & `apply-transport-action`: `403`) | ✅ (baca `isPublished` + status `hasSubmittedLinkedForm`) | ❌ (`401`) |

---

## 3. Information Architecture & Route Map

Perlindungan halaman optimistik ditangani oleh `proxy.ts` (bukan batas keamanan utama; seluruh API tetap memverifikasi sesi & role langsung ke DB). Aturan `proxy.ts`:
- **Open Routes:** `/f` (termasuk `/f/[id]`) terbuka untuk tamu dan pengguna login tanpa redirect.
- **Public Guest-Only Routes:** `/login` (pengguna login dialihkan ke `/change-password` bila `mustChangePassword` aktif, atau ke `/`).
- **Karantina Password Awal:** Pengguna dengan `mustChangePassword: true` dikunci ke `/change-password` hingga mengganti password.
- **Role-Restricted Routes:** `/students` (`ADMIN`, `STAFF`), `/staff` (`ADMIN`), `/transport` (`ADMIN`, `STAFF`; `STUDENT` dialihkan ke `/schedule`), dan seluruh subpath `/forms/*` (`/forms/new`, `/forms/[id]`, `/forms/[id]/responses` → `ADMIN`, `STAFF`; sedangkan `/forms` tepat tetap dapat diakses `STUDENT`).

### Peta Seluruh Halaman (`app/**/page.tsx`)

| URL Path | File Halaman | Akses | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `/login` | `app/(auth)/login/page.tsx` | Guest | Login dual-mode (Email staf/admin & University ID mahasiswa) |
| `/change-password` | `app/(auth)/change-password/page.tsx` | Authenticated | Penggantian password wajib saat login pertama (`mustChangePassword`) |
| `/` | `app/(app)/(dashboard)/page.tsx` | All Auth | Switcher otomatis ke `AdminDashboard` (`ADMIN`/`STAFF`) atau `StudentDashboard` (`STUDENT`) |
| `/students` | `app/(app)/students/page.tsx` | `ADMIN`, `STAFF` | Direktori mahasiswa, filter/sort, quick-view drawer, bulk CSV import, Print Builder + `.xlsx`, inline `PrintSettingsDialog`, Manage Programs (`ADMIN`) |
| `/staff` | `app/(app)/staff/page.tsx` | `ADMIN` | Manajemen akun `ADMIN`/`STAFF`, ganti role, reset password staf, hapus staf |
| `/documents` | `app/(app)/documents/page.tsx` | All Auth | Student Vault & pengajuan layanan (Mahasiswa); antrean permintaan, dossier cetak A4, direktori dokumen & katalog tipe dokumen (Staf/Admin) |
| `/permissions` | `app/(app)/permissions/page.tsx` | All Auth | Pengajuan izin keluar, self check-in/return GPS, pembatalan, auto-start 24 jam, pengaturan geofence & catatan persetujuan default (`ADMIN`) |
| `/complaints` | `app/(app)/complaints/page.tsx` | All Auth | Helpdesk ticketing (Table & Kanban), chat 2 arah, internal notes staf, manajemen kategori (`ADMIN`), hapus tiket (`ADMIN`) |
| `/announcements` | `app/(app)/announcements/page.tsx` | All Auth | Papan pengumuman bilingual, kategori, lampiran, tautan form, pelacakan *seen* & *acknowledgement* |
| `/forms` | `app/(app)/forms/page.tsx` | All Auth | Daftar & filter form (Staf/Admin); daftar form aktif, status kuota, serta tombol *Fill* / *Edit response* (Mahasiswa) |
| `/forms/new` | `app/(app)/forms/new/page.tsx` | `ADMIN`, `STAFF` | Form Builder baru + tab Live Preview (`FormPreviewCard`) |
| `/forms/[id]` | `app/(app)/forms/[id]/page.tsx` | `ADMIN`, `STAFF` | Edit draft / kelola form terpublikasi (close/reopen, duplicate, share QR, live location settings) + tab Live Preview |
| `/forms/[id]/responses` | `app/(app)/forms/[id]/responses/page.tsx` | `ADMIN`, `STAFF` | Tabel respons, grafik ringkasan, daftar *non-responders*, manual entry, cetak laporan A4, export `.xlsx` & `.csv` |
| `/f/[id]` | `app/f/[id]/page.tsx` | Public / All Auth | Halaman pengisian publik/QR, verifikasi GPS geofence, tampilan kuota penuh, upload file (`file` field), dan edit respons mahasiswa |
| `/profile` | `app/(app)/profile/page.tsx` | All Auth | Profil & status akun mahasiswa (tunduk pada `ProfileEditPolicy`), serta perubahan password mandiri |
| `/schedule` | `app/(app)/schedule/page.tsx` | `STUDENT` (`ADMIN`/`STAFF` → `/transport`) | Segmented tabs *Class Timetable* & *My Exams* (`?tab=exams`): impor PDF UoH dual-format (Banner 9 SSB iOS/Desktop & Classic), input manual, toggle `needsTransport`, arsip PDF, export kalender kelas & ujian (`.ics`), serta resolver bentrok *Ta'arudh* 1-klik |
| `/transport` | `app/(app)/transport/page.tsx` | `ADMIN`, `STAFF` (`STUDENT` → `/schedule`) | Switcher mode 3 arah (`REGULAR` / `EXAM` / `BREAK`), banner saran 1-klik dari Kaldik, analitik permintaan bus mingguan/per tanggal & 4 slot ujian (`08:00`, `11:00`, `11:40`, `15:00`), tab *Exam Master* (template, smart import `New`/`Update` Excel/CSV, bulk delete fakultas/semester), auto-suggest armada, kepatuhan, *Ta'liq Dirosah*, export Excel, & manajemen `AcademicTerm` (`ADMIN`) |
| `/calendar` | `app/(app)/calendar/page.tsx` | All Auth | Kalender Akademik (`Kaldik`) bilingual dengan tanggal Masehi + Hijriah Umm al-Qura otomatis, tampilan *Agenda Timeline* & *Month View* (Ahad–Sabtu), filter kategori/tahun/pencarian, tautan langsung ke Dorm Form (`/f/[id]`) beserta badge `Registered`, ekspor `.ics` (H-1/H-3), serta modal Kelola Admin/Staf (*Add/Edit*, *Smart Import Excel/CSV*, *Fetch Preview UoH*, *Clear Year*) |

---

## 4. Core Functional Modules & Business Rules

### 4.1 Auth, Session & Password Policy
- **Better Auth (`lib/auth.ts`):** Menggunakan adapter Prisma (`postgresql`), plugin `username` (dipetakan ke kolom `user.universityId`, `immutableUsername: true`, normalisasi `S202120`/`s202120`/`202120` → `202120`), plugin `admin`, dan `nextCookies()`. Pendaftaran mandiri dinonaktifkan (`disableSignUp: true`), dan endpoint `/is-username-available` dimatikan (`disabledPaths` + `before` hook `404`) untuk mencegah enumerasi ID.
- **Session Freshness:** `session.cookieCache.enabled = false` dan seluruh `requireSession()` / `requireRole()` di `lib/server/http.ts` memanggil `auth.api.getSession({ headers, query: { disableCookieCache: true } })`, sehingga ban, pencabutan sesi, perubahan role, atau perubahan password langsung efektif.
- **Password Onboarding Mahasiswa (`lib/server/students.ts`, `lib/server/create-students.ts`):** Akun `STUDENT` baru (single create maupun bulk CSV import) dibuat dengan password awal `universityId.trim()` (digit ternormalisasi) dan `mustChangePassword: true` (kecuali bila password manual disuplai). Akun `STAFF`/`ADMIN` selalu mewajibkan password eksplisit yang aman.
- **Karantina `mustChangePassword`:** Ditegakkan di 3 lapis—`proxy.ts`, `lib/auth.ts` (`before` hook), dan `lib/server/http.ts` (`requireSession`). Status hanya dicabut setelah mahasiswa menyelesaikan `POST /api/account/change-password`, yang juga mencabut sesi lainnya.
- **Admin Reset Password:**
  - **Staf/Admin (`PATCH /api/staff/[id]`):** `ADMIN` dapat mengatur ulang password akun staf/admin lain melalui `auth.api.setUserPassword` + `revokeUserSessions`.
  - **Mahasiswa (`POST /api/students/[id]/reset-password`):** Khusus `ADMIN`. Mereset password akun `STUDENT` ke `universityId` (digits-only), mengatur `mustChangePassword: true`, dan langsung mencabut seluruh sesi aktif mahasiswa (`prisma.session.deleteMany`). Menggunakan `auth.api.setUserPassword` untuk ID ≥8 digit dan `ctx.password.hash` atomik untuk ID pendek legacy (<8 digit) agar selaras dengan pembuatan akun awal.

### 4.2 Admin Dashboard (`/`)
- **API & Komponen:** `app/api/dashboard/admin/route.ts`, `app/(app)/(dashboard)/_components/AdminDashboard.tsx`, `DashboardKpiRow.tsx`, `ActivityOverviewCard.tsx`, `NeedsActionInboxCard.tsx`.
- **Pembersihan Dead Code:** 5 komponen mati legacy (`NationalityChart`, `IqomahExpiringCard`, `OverstayAlertCard`, `RecentPermissionsCard`, `StatCard`) serta query `nationalities` yang tidak terpakai telah dihapus penuh pada Wave 2.
- **Fitur Inti:**
  - Header dengan pemilihan rentang aktivitas (`7d` / `30d`), export CSV grafik aktivitas, tombol Refresh, serta error state bilingual + tombol **Retry**.
  - **4 KPI Cards Mahasiswa (`DashboardKpiRow.tsx`):** Total Students (hero gradient card), Active Students, On Leave Students, dan Inside Dorm (dengan sub-info Outside Dorm).
  - **Activity Overview Chart (`ActivityOverviewCard.tsx`):** Grafik aktivitas lintas 4 kategori (`Permissions`, `Documents`, `Complaints`, `Forms`) dalam 7 bucket dengan delta persentase terhadap periode sebelumnya.
  - **Unified Needs Your Action Inbox (`NeedsActionInboxCard.tsx`):** 4 tab berpenghitung (`Permissions` incl. Overstay, `Documents`, `Complaints`, `Iqomah Expiring ≤60d`), pencarian instan, dan aksi cepat inline (Quick Approve Permission dengan `default_approval_note` dari `/api/settings/permissions`, Resolve Overstay, Approve Document, Resolve Complaint).

### 4.3 Student Dashboard (`/`) — `v2` Visual Language
- **API & Komponen:** `app/api/dashboard/student/route.ts`, `app/(app)/(dashboard)/_components/StudentDashboard.tsx`, `IqomahStatusCard.tsx`, `StudentHubCard.tsx`, `ActivePermissionsBanner.tsx`, `DocumentUpdatesBanner.tsx`, `DocumentUpdatesList.tsx`, `AnnouncementItem.tsx`, `StudentDashboardSkeleton.tsx`.
- **Layout Seragam `v2`:**
  1. **Header + Quick Actions:** Sapaan `"Hello, {firstName}"` + tagline di `start`, serta tombol cepat `+ New Document Request` (`/documents`), `+ New Permission` (`/permissions`), dan tombol Refresh di `end`.
  2. **Slim Contextual Alert Banners:** Tampil kondisional hanya bila dokumen wajib (Paspor/Iqomah) belum diunggah, masa berlaku Iqomah ≤60 hari, atau Paspor ≤90 hari; seluruh CTA mengarah ke `/documents`.
  3. **Baris 1 — 4 KPI Cards Seragam (`IqomahStatusCard.tsx`, `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`):**
     - **Kartu 1 (Primary Highlight Gradient Card):** Masa berlaku Iqomah/Visa (`days left` atau `Expired` + tanggal berakhir) dengan gradien dinamis: **biru** (>60 hari/belum diisi), **amber** (16–60 hari), **merah** (≤15 hari atau kedaluwarsa).
     - **Kartu 2:** `Documents` (jumlah request aktif + subtitle jumlah selesai).
     - **Kartu 3:** `Permissions` (jumlah izin aktif/pending + subtitle total izin).
     - **Kartu 4:** `Complaints` (tiket terbuka + `/ total`).
  4. **Baris 2 — Unified Full-Width Student Hub Card (`StudentHubCard.tsx`):** Menggantikan layout 2 kolom lama dan menghapus kartu ringkasan profil duplikat, dengan 3 pill tabs:
     - **`Active & Updates`:** Izin perjalanan aktif/upcoming (termasuk peringatan overstay bila lewat `end_date`) dan banner update dokumen (7 hari terakhir, tombol unduh PDF hasil, serta tombol dismiss).
     - **`Announcements`:** Pengumuman terbaru lengkap dengan tombol inline `"I have read & understood"` (`POST /api/announcements/[id]/acknowledge`) dan action bar tautan form terkait.
     - **`Pending Forms`:** Muncul otomatis bila terdapat form terpublikasi yang sedang terbuka, kuota belum penuh (`maxResponses == null || submissions < maxResponses`), dan belum diisi mahasiswa—berisi tautan langsung ke `/f/[id]`.
  5. **Null-Safety & Error Handling:** Seluruh perhitungan tanggal kedaluwarsa dan angka KPI dilindungi guard null-safe; bila terjadi error jaringan/API, ditampilkan kartu error bilingual dengan pesan detail dan tombol **Retry**.

### 4.4 Students Directory, Academic Programs, Print Settings & Excel Export (`/students`)
- **Direktori & Manajemen:** Pencarian, filter tab (`All`, `Active`, `On Leave`, `Expiring Soon`), multi-sort, Quick-View side drawer, aksi massal (copy telepon / WhatsApp list / update status akademik), edit profil & status hunian (`INSIDE_SAKAN` / `OUTSIDE_SAKAN`), pembuatan tunggal (`POST /api/students` dengan validasi kepemilikan file lampiran), serta aksi **Reset Password** khusus `ADMIN` (pada baris tabel dan footer Quick-View drawer dengan `ConfirmDialog` berisi nama, `universityId`, dan 3 konsekuensi eksplisit; memanggil `POST /api/students/[id]/reset-password`).
- **Bulk CSV Import (`POST /api/students/bulk`):** Hingga **`MAX_BULK_ROWS = 200`** baris per unggahan, hashing password paralel terkendali (`HASH_CONCURRENCY = 4`), transaksi per batch yang mengembalikan ringkasan `{ created, skipped }`, dan password awal mahasiswa = `universityId`.
- **Academic Programs (`/api/programs`):** Kontrak DTO camelCase (`{ id, nameEn, nameAr, active }`) konsisten di seluruh UI Students & Profile. Operasi mutasi (`POST`/`PATCH`/`DELETE`) dibatasi **khusus `ADMIN`** di backend dan disembunyikan dari `STAFF` di `StudentsFilterTabs.tsx` & `ProgramsDialog.tsx`. Program yang masih dipakai mahasiswa tidak dapat dihapus (`409 Conflict`) dan harus dinonaktifkan.
- **Inline `PrintSettingsDialog`:** Tombol **Print Settings** tersedia langsung di toolbar `/students` bagi `ADMIN`/`STAFF`, membuka `components/shared/PrintSettingsDialog.tsx` yang terhubung ke `/api/settings/system` & `lib/print-settings.ts` (kop surat standar vs gambar kustom, logo, teks Arab/Inggris, nama penandatangan, catatan kaki, dan pratinjau A4).
- **Student Table Print Builder & Export (`StudentTablePrintBuilder.tsx`):** Preset kolom (*Handover*, *Full Roster*, *Immigration*, *Custom*), filter scope (`Selected`/`Filtered`/`All`), pratinjau cetak A4 portrait/landscape, export **CSV** (`UTF-8 BOM`), dan export **Excel `.xlsx`** via `lib/excel.ts` (`downloadStudentTableXlsx`).

### 4.5 Documents & Document Requests (`/documents`)
- **Unified Catalog (`DocumentType`):** 10 tipe sistem bawaan (`PASSPORT`, `RESIDENCY`, `UNIVERSITY_CARD`, `BANK_IBAN_LETTER`, `HIGH_SCHOOL_CERTIFICATE`, `PHOTO`, `EXIT_REENTRY_VISA`, `LETTER_OF_ENROLLMENT`, `RETURN_TICKET`, `OTHER`) plus tipe kustom buatan staf/admin. Flag perilaku mencakup `canSelfUpload`, `canRequest`, `isOpen`, `allowMultiple`, `savesToVault`, `hideWhenExpired`, `iqomahOnly`, `requiresAttachment`, dan `requiresResultFile`.
- **Student Vault (`StudentDocument`):** Menyimpan dokumen milik mahasiswa (unggah mandiri, entri staf, atau *auto-delivered* dari permintaan selesai) dengan keunikan global `[documentTypeId, number]` agar nomor paspor/iqomah tidak dapat dipakai ganda.
- **Document Requests (`DocumentRequest`):** Alur status `PENDING → APPROVED → IN_PROGRESS → COMPLETED` (atau `REJECTED` / `CANCELLED`).
  - **Constraint Unik Aktif:** Partial unique index PostgreSQL `document_request_active_unique` pada `("studentId", "documentTypeId") WHERE status IN ('PENDING', 'APPROVED', 'IN_PROGRESS')` mencegah *race condition* pengajuan ganda.
  - **Enforce `requiresResultFile`:** `PATCH /api/documents/[id]` menolak transisi ke `COMPLETED` dengan HTTP `400` bila `resultFileId` kosong pada `LETTER_OF_ENROLLMENT` bertipe `softcopy` **atau** tipe dokumen dengan `requiresResultFile === true`.
  - **Auto-Deliver to Vault:** Saat `COMPLETED` dengan `savesToVault: true`, hasil otomatis tercatat ke `StudentDocument` dalam satu transaksi Prisma.
  - **Printable Dossier:** Cetak dossier A4 resmi memakai pengaturan `/api/settings/system` (default penandatangan generik `"مشرف الإسكان الطلابي"`).

### 4.6 Permissions / Leave Management (`/permissions`)
- **Tipe & Validasi:** 3 tipe izin (`OUT_OF_TOWN`, `OVERNIGHT`, `VACATION`). Validasi tanggal berdasarkan zona waktu `Asia/Riyadh`, peringatan masa berlaku Iqomah <90 hari untuk `VACATION`, serta lampiran tiket opsional (`FileRecord`).
- **Siklus Hidup & Auto-Start:** `PENDING → APPROVED → ACTIVE → COMPLETED` (atau `REJECTED` / `CANCELLED`).
  - Izin berstatus `APPROVED` otomatis dianggap `ACTIVE` (*auto-started*) setelah 24 jam melewati `startDate` (`isPast24Hours`). Filter `ACTIVE` menyertakan izin auto-started, dan tombol *Cancel Trip* disembunyikan bila izin sudah auto-started.
  - Mahasiswa melakukan *self return check-in* dengan verifikasi GPS Haversine terhadap geofence asrama yang diatur di `/api/settings/geofence` (`ADMIN`).
  - Izin aktif yang melewati `endDate` ditandai *Overstay* dan muncul di Admin Dashboard inbox serta Student Hub.
  - Pengaturan catatan persetujuan default dikelola oleh `ADMIN` melalui `/api/settings/permissions`.

### 4.7 Complaints / Ticketing (`/complaints`)
- **Penomoran & Kategori:** Nomor tiket berurutan atomik dari sequence PostgreSQL (`TKT-1001+` melalui `ticketSeq`). Kategori dinamis (`ComplaintCategory`) dikelola oleh `ADMIN`.
- **Status & Alur Percakapan:** `PENDING`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `REJECTED`. Prioritas: `LOW`, `MEDIUM`, `HIGH`, `URGENT`.
  - Assignment ke staf aktif otomatis menggeser `PENDING → ASSIGNED`.
  - **Auto-Transition Wave 2 (`POST /api/complaints/[id]/messages`):** Balasan publik pertama (`isInternalNote === false`) oleh `ADMIN`/`STAFF` pada tiket berstatus `PENDING` otomatis mengubah status tiket menjadi `IN_PROGRESS` dalam satu transaksi.
  - **Isolasi Internal Notes:** Pesan dengan `isInternalNote: true` hanya dapat dibuat dan dilihat oleh `ADMIN`/`STAFF` (dipaksa `false` untuk mahasiswa dan disaring dari query GET mahasiswa).
  - **Hard Delete Tiket (`DELETE /api/complaints/[id]`):** Khusus `ADMIN` (dengan `ConfirmDialog` di `TicketDetailModal`). Menghapus tiket beserta seluruh pesannya dan membersihkan seluruh `FileRecord` lampiran (baik dari tiket maupun pesan) via `removeFileIfUnreferenced`.
- **Tampilan & Polling:** Mendukung tampilan Table dan Kanban, daftar assignee khusus lewat `GET /api/complaints/assignees`, serta live polling 15 detik.

### 4.8 Forms Engine (`/forms`, `/forms/new`, `/forms/[id]`, `/forms/[id]/responses`, `/f/[id]`)
- **Lifecycle:** Dibuat sebagai `draft` (dapat diedit penuh), kemudian dipublikasikan (`POST /api/forms/[id]/publish`) yang mengunci struktur pertanyaan & aturan (kecuali penyesuaian geofence live via `POST /api/forms/[id]/location-settings` serta tutup/buka ulang via `POST /api/forms/[id]/close`). Form terpublikasi dapat diduplikasi menjadi draft baru (`POST /api/forms/[id]/duplicate`).
- **Tipe Pertanyaan (`lib/forms/fields.ts`):** Field bawaan `universityId` (wajib, auto-resolving profil mahasiswa dari DB di server) + maksimal 20 custom fields (`MAX_CUSTOM_FIELDS = 20`, `MAX_CHOICES = 30`) dengan 11 tipe: `text`, `textarea`, `number`, `email`, `tel`, `date`, **`time`**, **`file`**, `select`, `single_choice`, `multi_choice`.
  - Field `time` divalidasi dengan pola `HH:mm[:ss]`.
  - Field `file` menyimpan ID `FileRecord` hasil unggahan `<FileUpload kind="form" />` (`/api/files/upload`); pada `/f/[id]`, pengunggah wajib login dan server memverifikasi kepemilikan melalui `assertFilesOwnedBy`. Pada tabel & ringkasan respons, file ditampilkan melalui `<FileThumb />`.
- **Tab Live Preview (`FormPreviewCard.tsx`):** Tersedia tab **Build / Preview** pada `/forms/new` dan `/forms/[id]` menggunakan komponen renderer `v2` dengan validasi sisi klien (`cleanSubmission`) tanpa mengirim data ke server.
- **Kuota Respons Atomik (`maxResponses`):** Batas maksimum `1..100.000` (atau `null` tak terbatas). Saat submit, `insertFormSubmission` menjalankan transaksi dengan row lock `SELECT "id" FROM "form" WHERE "id" = $1 FOR UPDATE` dan conditional `INSERT ... WHERE (SELECT COUNT(*) ...) < "maxResponses"`. Bila kuota penuh, API mengembalikan **`409 Conflict`** (`code: "full"`) dan `/f/[id]` menampilkan layar *Response limit reached*.
- **Auto-Announce (`autoAnnounce` & `announceCategory`):** Saat `POST /api/forms/[id]/publish`, sistem hanya membuat pengumuman tertaut otomatis bila `autoAnnounce === true`, menggunakan kategori yang dipilih (`GENERAL`, `URGENT`, `TRANSPORT`, `IMMIGRATION`, `EVENT`).
- **Mode Presensi GPS (`useLocation`) & Anti-Cheat (`onePerDevice`):** Verifikasi koordinat Haversine (`radius` 10–1000 m, pengecekan akurasi GPS) + cookie perangkat `onePerDevice` + kunci idempoten `submissionId` + throttle IP terhadap pencarian ID gagal (`missTracker`).
- **Edit Respons Mahasiswa (`allowEditResponse`):** Opsional per form, default `false`. **Selalu dipaksa `false`** baik di UI maupun backend (`POST /api/forms`, `PATCH /api/forms/[id]`, `POST .../duplicate`, `POST .../location-settings`) bila `useLocation === true`. Bila `true` dan form terbuka, mahasiswa yang login melihat respons sebelumnya di `/f/[id]` dan dapat memperbaruinya via `PATCH /api/forms/[id]/submit`.
- **Responses, Non-Responders, Manual Entry & Export:** Filter jawaban, grafik batang Recharts, daftar mahasiswa yang belum mengisi (`GET .../non-responders`), input manual staf (`POST .../responses/manual`), reset respons (`DELETE .../responses/[responseId]`), cetak laporan A4, serta export **Excel `.xlsx`** (`GET /api/forms/[id]/export?format=xlsx&lang=...`) dan **CSV**.

### 4.9 Announcements & Read Receipts (`/announcements`)
- Pengumuman bilingual (`titleEn`/`titleAr`, `bodyEn`/`bodyAr`) dengan 5 kategori (`GENERAL`, `URGENT`, `TRANSPORT`, `IMMIGRATION`, `EVENT`), dukungan `pinned`, hingga 2 lampiran `FileRecord` (tervalidasi `announcement`/`announcements`/`general`), dan tautan opsional ke `Form`.
- Pelacakan keterbacaan per pengguna melalui `AnnouncementRead` (`POST .../seen`) dan bukti persetujuan baca melalui `AnnouncementAcknowledgement` (`POST .../acknowledge`, termasuk tombol inline dari Student Dashboard).
- Sistem notifikasi lintas modul (`/api/notifications/counts`, `/api/notifications/mark-read`) memakai kursor waktu pada `User` (`announcementsLastReadAt`, `documentsLastReadAt`, `permissionsLastReadAt`) dengan live polling 30 detik.

### 4.10 Staff Management (`/staff`) & System/Print Settings
- **Manajemen Staf (`ADMIN` only):** Daftar, tambah, edit nama/role, reset password staf lain (`auth.api.setUserPassword` + `revokeUserSessions`), ubah password sendiri (wajib `currentPassword`), dan hapus staf (dilindungi self-row protection; file yang pernah diunggah staf tetap aman karena `FileRecord.uploadedById` menggunakan `onDelete: SetNull`).
- **System & Policy Settings (`SystemSetting` singleton `id = "global"`):**
  - `/api/settings/system` (`GET` all auth; `PATCH` `ADMIN`/`STAFF`): Pengaturan kop surat, logo, penandatangan, catatan kaki, dan status buka/tutup jendela `RETURN_TICKET`.
  - `/api/settings/profile-permissions` (`GET` all auth; `PATCH` `ADMIN`): Kebijakan field profil yang boleh diedit mahasiswa (`ProfileEditPolicy`).
  - `/api/settings/geofence` & `/api/settings/permissions` (`GET` all auth; `PATCH` `ADMIN`): Koordinat/radius geofence asrama dan catatan persetujuan default izin keluar.

### 4.11 Class Schedules, UoH PDF Import & Bus Transport Analytics (`/schedule`, `/transport`)
- **Semester Akademik (`AcademicTerm`):** Dikelola oleh `ADMIN` melalui tab *Academic Terms* di `/transport`. Partial unique index PostgreSQL `academic_term_single_active_unique` menjamin paling banyak 1 semester aktif secara atomik; semester aktif atau yang masih memiliki jadwal mahasiswa tidak dapat dihapus (`409 Conflict`). Admin juga dapat menerbitkan pengumuman kategori `TRANSPORT` (*Announce Schedule Collection*) langsung via `POST /api/announcements`.
- **Dual-Format UoH PDF Parser (`lib/schedule/pdf-parser.ts`, `POST /api/schedules/parse-pdf`):** Menggunakan `unpdf` (serverless-safe, `serverExternalPackages: ["unpdf"]`, maksimal 5 halaman, <= 2 MB, verifikasi magic bytes `%PDF-`, rate limit 10 req / 5 menit per user) dengan ekstraksi koordinat `(x, y)`:
  - **Model A (`PDF_SSB_DETAIL` — Banner 9 SSB `reg.uoh.edu.sa`):** Mendukung cetakan Desktop maupun iOS `Quartz PDFContext` (Arab RTL maupun Inggris LTR, termasuk deteksi otomatis tanpa header URL, perbaikan urutan token RTL, normalisasi pemisah waktu Arab, & pemetaan nomor gedung/ruang). Berhenti sebelum ringkasan total jam / halaman visual grid (`هذا عرض عام لجدولك`), memecah multi-block pertemuan per CRN, mendisambiguasi rentang jam 12-jam Arab/RTL (`parseArabic12hRange`), dan memetakan 3 segmen lokasi (`campus`, `building`, `room`).
  - **Model B (`PDF_CLASSIC_GRID` — Banner Classic `ssome.uoh.edu.sa`):** Memetakan 7 kolom hari berbasis koordinat `x`, cross-check `studentUniversityId` (`UNIVERSITY_ID_MISMATCH`), dan tetap mempertahankan baris tanpa centang terbaca dengan `needsReview: true` (`ROW_MISSING_DAY`) agar mahasiswa dapat melengkapi sebelum simpan.
- **Halaman `/schedule` & Dialog *Add to Calendar* Fleksibel (`lib/schedule/ics.ts`, `CalendarExportDialog`):** Grid mingguan responsif (Minggu–Kamis otomatis meluas ke Jumat/Sabtu bila ada sesi) dengan deteksi overlap non-blocking, dialog import 2 langkah (Upload → Review editable → Simpan atomik + arsip `FileRecord` `kind: "schedule"`), tambah/edit kelas manual, toggle `needsTransport`, serta dialog **Add to Calendar / إضافة إلى التقويم** dengan toggle alarm (`VALARM` opsional + pilihan `10m`/`15m`/`30m`/`1h`), filter kelas daring (`includeOnline` + prefix `[Online]`), detail dosen/CRN (`includeDetails`), dan `UID` deterministik + `SEQUENCE` agar impor ulang tidak menggandakan event di Apple Calendar / Google Calendar / Outlook.
- **Master Armada, Zona, Variasi Rute Per Hari & Auto-Suggest (`/transport?tab=fleet`, `lib/server/transport-config.ts`, `lib/schedule/transport-auto-suggest.ts`):**
  - Auto-seed idempoten (`ensureDefaultTransportSetup()`) untuk singleton `TransportConfig` (`showBusScheduleToStudents: false`, `showReturnWavesOnly: false`, `enableBusCheckin: true`, `activeMode: REGULAR`, `outboundCutoffMinute: 600`, `earlyReleaseMinDuration: 150`), 2 zona default (`SHARIAH_ADAB` + fallback `MADINAH_JAMIYYAH`), 3 armada bus (`55`, `45`, `30`), dan 5 trip default (`07:20`, `09:20`, `12:00`, `13:00`, `15:00`) beserta assignment bus-zona.
  - `ADMIN` dapat mengelola 3 toggle independen (`showBusScheduleToStudents`, `showReturnWavesOnly`, dan `enableBusCheckin`), batas cutoff berangkat & early-release, CRUD zona + alias gedung multi-chip, CRUD bus (plat/sopir/HP opsional), **Day Scope Selector** (`Default (All Days) | Sun..Thu` dengan `resolveTripsForDay()` fallback per arah & *Reset to Default*), serta **Auto-Suggest Allocation** deterministik (`GET /api/transport/trips/auto-suggest` & `POST/DELETE /api/transport/trips/apply-day-schedule`) yang mengalokasikan bus per zona (anti-detour) atau menggabungkan zona sepi ke 1 bus sesuai kapasitas armada; `STAFF` mendapatkan tampilan *read-only*.
- **Papan Jadwal Bus & Check-in 1-Tap Dashboard Mahasiswa (`StudentBusBoardCard`, `/api/transport/board`, `/api/schedules/me/checkins`):**
  - Mendukung **3 state terpisah**: (1) 0 DOM bila jadwal mati dan check-in tidak aktif / mahasiswa *self-transport*; (2) **Compact 1-Strip Bus Check-in Card** saat jadwal mati tetapi `enableBusCheckin === true` dan `studentNeedsTransport === true`; (3) **Kartu Jadwal Bus Bersih** dengan baris flat `divide-y` yang dapat diklik untuk membuka detail lengkap (kapasitas kursi, plat, titik tunggu, sopir, tautan `tel:` HP sopir), switcher `Today`/`Tomorrow` dengan nama hari singkat, switch arah cerdas `Return | Morning` (otomatis `Morning` sebelum `09:30` Riyadh dan langsung menampilkan daftar pulang tanpa switch bila `showReturnWavesOnly === true`), sinkronisasi banner *Ta'liq Dirosah*, dan footer check-in 1-tap opsional.
- **Mitigasi 3 Lapis Akurasi Transportasi (`isOnline`, `ScheduleEntryException`, `CampusDayOverride`):**
  1. **Lapis 1 — `ScheduleEntry.isOnline`:** Flag boolean persisten pada setiap sesi kuliah (terdeteksi otomatis oleh parser PDF untuk kelas *Online/Blackboard/عن بعد* dan dapat ditoggle 1-klik di Import Preview maupun Form Manual **tanpa menghapus** metadata `building`/`room`). Seluruh sesi online dikecualikan dari kebutuhan kursi bus pada mode `WEEKLY` maupun `DATE`, tetapi tetap muncul di jadwal & `.ics` dengan badge `Online`.
  2. **Lapis 2 — `ScheduleEntryException` (*Ilgho* / *Online 1 Hari*):** Mahasiswa dapat melaporkan pembatalan (`CANCELLED`) atau pemindahan daring sementara (`ONLINE`) untuk satu tanggal kalender tertentu melalui `POST /api/schedules/me/exceptions` (anti-IDOR + validasi kecocokan hari dalam `Asia/Riyadh`) dan menghapusnya via `DELETE /api/schedules/me/exceptions/[id]`. Hanya memengaruhi mode `DATE` (menggeser jam berangkat/pulang efektif hari itu tanpa mengubah pola `WEEKLY`).
  3. **Lapis 3 — `CampusDayOverride` (*Ta'liq Dirosah*):** `ADMIN`/`STAFF` dapat menjadwalkan penangguhan (`SUSPENDED`) atau pengalihan daring (`ONLINE_ONLY`) untuk seluruh kampus (`building = null`) maupun gedung tertentu via `/transport` (tab *Weather & Campus Overrides* + tombol *Quick Preset: Weather Suspension* + opsi publikasi otomatis ke `POST /api/announcements`). Override aktif menurunkan kebutuhan bus pada mode `DATE` (hingga 0 untuk seluruh kampus), tampil sebagai banner di `/schedule`, `/transport`, Student Dashboard, kartu `AdminTransportSummaryCard`, serta baris metadata di Sheet 1 export Excel.
- **Analitik Bus v2 Admin/Staff (`/transport`, `lib/server/transport-analytics.ts`):** Memakai konfigurasi master armada & trip dari DB sebagai default (plus *What-If Simulation* sementara dengan reset ke konfigurasi tersimpan), memetakan **Outbound 2 Trip Tetap** (`< 10:00` → `07:20`, `>= 10:00` → `09:20`), memecah permintaan per zona (`zoneBreakdown` + filter `?zoneId=`), menyandingkan `assignedBuses` vs kebutuhan kursi, menghitung **Lapis Pasif Early-Release Spillover** (`potentialEarlyReleaseCount` untuk kelas berdurasi `>= 150m` seperti kelas 3 jam), dan mengintegrasikan **Lapis Aktif `StudentBusCheckin`** (`NOT_RIDING` / `EARLY_RETURN`) khusus mode `DATE` bersama `Permission` `APPROVED`/`ACTIVE`, `ScheduleEntryException`, dan `CampusDayOverride`. Export Excel 4 worksheet (`Summary & Waves` + kolom *Potential Early* & metadata check-in/override, `Weekly Matrix`, `Student Roster` + kolom *Zone*, `Missing Schedules`) berangka numerik asli.
- **Mode Ujian Akhir Semester (`EXAM`) — Hybrid Master + Override, Resolver *Ta'arudh*, & 4 Slot Bus Ujian (`lib/schedule/exam-validation.ts`, `lib/schedule/exam-engine.ts`, `lib/server/exams.ts`, `lib/server/exam-import.ts`):**
  - **Hybrid Architecture:** `ADMIN` & `STAFF` mengelola jadwal ujian resmi fakultas (`ExamMasterEntry`, slot `REGULAR` & `TAARUDH`) melalui tab **Exam Master** di `/transport` (termasuk *Download Excel Template*, bulk import `.xlsx`/`.csv` 2 langkah *preview* + *confirm* dengan normalisasi kode mata kuliah otomatis seperti `SHAR 203` / `shar-203` → `SHAR203`, serta CRUD manual). Sistem otomatis mencocokkan jadwal ujian terhadap mata kuliah di `StudentSchedule` setiap mahasiswa.
  - **Personal Overrides & 1-Klik Resolver *Ta'arudh* (`/schedule?tab=exams`, `MyExamsTab`):** Mahasiswa melihat seluruh ujian hasil auto-match pada tab **My Exams** (selalu tersedia bahkan saat transportasi masih dalam mode `REGULAR`), lengkap dengan deteksi bentrok waktu otomatis (`hasConflict`), banner resolver 1-klik **Move to Ta'arudh Slot** (`USE_TAARUDH_MASTER`), penetapan tanggal/ruang kustom (`CUSTOM_DATE`), penandaan mata kuliah tanpa ujian tulis (`NO_EXAM`), penambahan ujian ekstra di luar PDF, rekomendasi jam bus asrama per ujian, serta dialog **Add Exams to Calendar** (`ExamCalendarExportDialog` + `buildExamsIcsWithStats` single-date `Asia/Riyadh` tanpa `RRULE`, opsi alarm `15m`/`1h`/`1d` `-P1D`, filter online, dan `UID` deterministik).
  - **4 Slot Bus Ujian & Aturan *Stay Between Sessions* (`/transport`, `ExamDispatchTab`):** Saat `TransportConfig.activeMode === "EXAM"`, `/transport` menampilkan *Exam Dispatch* dengan chip tanggal ujian kronologis, 4 slot bus harian (**Session 1:** `08:00` Berangkat → `11:00` Pulang; **Session 2:** `11:40` Berangkat → `15:00` Pulang; ambang sesi default `12:00` dapat dikonfigurasi via `examSessionCutoffMinute`), variasi rute per tanggal (`TransportTrip.specificDate`), auto-suggest armada per tanggal ujian, dan export Excel 4 sheet (`Exam Summary`, `All Exam Dates`, `Student Exam Roster`, `Unscheduled & Conflicts`). Mahasiswa yang memiliki 2 ujian tatap muka di Sesi 1 & Sesi 2 pada tanggal sama **tidak** dihitung pada pulang `11:00` maupun berangkat `11:40`—hanya berangkat `08:00` (zona ujian 1) dan pulang `15:00` (zona ujian 2) dan dicatat pada panel *Staying on Campus Between Sessions*. Mahasiswa dengan ujian daring saja, izin keluar `APPROVED`/`ACTIVE`, atau check-in `NOT_RIDING` otomatis dikeluarkan dari beban kursi. Selama mode `REGULAR` di minggu *Ta'arudh*, banner ringkas menampilkan daftar mahasiswa yang memiliki ujian *Ta'arudh* hari itu (`taarudhExamsToday`).
  - **Student Dashboard (`StudentBusBoardCard`):** Menampilkan kartu ringkas **Next Final Exam** bila ada ujian mendatang dalam `<= 7 hari` atau saat `activeMode === "EXAM"` (termasuk jam keberangkatan bus ujian dan tautan `My Exams →`), serta mengganti judul papan bus menjadi **Exam Bus Schedule** dengan `examNoticeEn`/`examNoticeAr` dan 4 jadwal bus ujian saat mode `EXAM` aktif.
- **Integrasi Dashboard & Direktori:** Student Dashboard (`/`) menampilkan quick action `/schedule`, slim alert *Ta'liq Dirosah* bila ada override hari ini, slim alert bila semester aktif belum punya jadwal, kartu *Next Final Exam*, `StudentBusBoardCard`, dan `TodayClassWidget` berbasis waktu `Asia/Riyadh` (otomatis menandai kelas `Online` dan melewati sesi `CANCELLED`/`SUSPENDED` hari ini). Admin Dashboard (`/`) menampilkan `AdminTransportSummaryCard` (kepatuhan, puncak bus hari ini, & badge *Ta'liq Dirosah* bila aktif) dengan tautan langsung ke `/transport?tab=waves` dan `/transport?tab=compliance&filter=missing`. `StudentQuickViewDrawer` (`/students`) menampilkan ringkasan jadwal Minggu–Kamis mahasiswa.

---

## 5. Data Model & Database Schema

Seluruh model didefinisikan pada `prisma/schema.prisma` dengan generator Prisma v7 (`provider = "prisma-client"`, output `../prisma/generated/prisma`) dan konfigurasi CLI di `prisma7.config.ts`.

### Enums (20)
- `Role`: `ADMIN`, `STAFF`, `STUDENT`
- `ResidenceStatus`: `INSIDE_SAKAN`, `OUTSIDE_SAKAN`
- `AcademicStatus`: `ACTIVE`, `ON_LEAVE`
- `DocumentSource`: `SELF_UPLOAD`, `STAFF_ENTRY`, `REQUEST_FULFILLED`
- `DocumentRequestStatus`: `PENDING`, `APPROVED`, `IN_PROGRESS`, `COMPLETED`, `REJECTED`, `CANCELLED`
- `AnnouncementCategory`: `GENERAL`, `URGENT`, `TRANSPORT`, `IMMIGRATION`, `EVENT`
- `ComplaintStatus`: `PENDING`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `REJECTED`
- `ComplaintPriority`: `LOW`, `MEDIUM`, `HIGH`, `URGENT`
- `PermissionType`: `OUT_OF_TOWN`, `OVERNIGHT`, `VACATION`
- `PermissionStatus`: `PENDING`, `APPROVED`, `ACTIVE`, `COMPLETED`, `REJECTED`, `CANCELLED`
- `DayOfWeek`: `SUNDAY`, `MONDAY`, `TUESDAY`, `WEDNESDAY`, `THURSDAY`, `FRIDAY`, `SATURDAY`
- `ScheduleSource`: `MANUAL`, `PDF_SSB_DETAIL`, `PDF_CLASSIC_GRID`
- `ScheduleSessionType`: `LECTURE`, `LABORATORY`, `TUTORIAL`, `OTHER`
- `ScheduleExceptionType`: `CANCELLED`, `ONLINE`
- `CampusOverrideType`: `SUSPENDED`, `ONLINE_ONLY`
- `TransportScheduleMode`: `REGULAR`, `EXAM`, `BREAK`
- `TransportTripDirection`: `OUTBOUND`, `RETURN`
- `StudentBusCheckinStatus`: `NOT_RIDING`, `EARLY_RETURN`
- `ExamSlotType`: `REGULAR`, `TAARUDH`
- `StudentExamOverrideMode`: `USE_TAARUDH_MASTER`, `CUSTOM_DATE`, `NO_EXAM`
- `AcademicCalendarCategory`: `HOLIDAY`, `DEADLINE`, `EXAM_PERIOD`, `MILESTONE`, `DORM_EVENT`
- `CalendarTransportAction`: `NONE`, `SUSPEND_DAY`, `ENABLE_EXAM_MODE`, `ENABLE_BREAK_MODE`, `RESUME_REGULAR`

### Models (34 — 31 Domain + 3 Better Auth)

| Model (`@@map`) | Kunci & Relasi Utama | Catatan & Constraint Khusus |
| :--- | :--- | :--- |
| `User` (`user`) | PK `id`; unique `universityId`, `email`; 1:1 `Student`, 1:N `Session`, `Account`, `FileRecord` | `mustChangePassword`, `role`, `banned`, kursor notifikasi (`announcementsLastReadAt`, `documentsLastReadAt`, `permissionsLastReadAt`) |
| `Student` (`student`) | PK/FK `userId → User (Cascade)`; FK `programId → Program (Restrict)` | `arabicName`, `nationality`, `phone`, `arrivalDate`, `academicYear`, `academicStatus`, `residenceStatus`, `roomNumber`, `address`, `adminNotes` |
| `Program` (`program`) | PK `id`; unique `nameEn`, `nameAr` | `active` flag; `Restrict` mencegah penghapusan bila masih memiliki mahasiswa |
| `DocumentType` (`document_type`) | PK `id`; unique `code`, `nameEn`, `nameAr` | Katalog terpadu dengan 9 flag perilaku (incl. `requiresResultFile`, `iqomahOnly`, `savesToVault`) |
| `StudentDocument` (`student_document`) | PK `id`; FK `studentId (Cascade)`, `documentTypeId (Restrict)`, `fileId → FileRecord (SetNull)`, `sourceRequestId (unique, SetNull)` | Unique `[documentTypeId, number]`; index `[studentId, isCurrent]`, `[documentTypeId, expiresAt]` |
| `DocumentRequest` (`document_request`) | PK `id`; FK `studentId (Cascade)`, `documentTypeId (Restrict)`, `resultFileId (SetNull)`, `handledById (SetNull)` | **Partial Unique Index SQL:** `document_request_active_unique` pada `("studentId", "documentTypeId") WHERE status IN ('PENDING','APPROVED','IN_PROGRESS')` |
| `Form` (`form`) | PK `id`; FK `createdById (SetNull)`; 1:N `FormSubmission`, `Announcement` | Kolom Wave 2: `maxResponses Int?`, `autoAnnounce Boolean @default(true)`, `announceCategory AnnouncementCategory @default(GENERAL)`, `allowEditResponse Boolean @default(false)` |
| `FormSubmission` (`form_submission`) | PK `id`; FK `formId (Cascade)`, `studentId (SetNull)`, `addedById (SetNull)` | Snapshot profil mahasiswa, `answers Json`, GPS fix, unique `[formId, universityId]`, `[formId, deviceId]`, `submissionId` |
| `Announcement` (`announcement`) | PK `id`; FK `formId (SetNull)`, `authorId (SetNull)` | Bilingual `titleEn`/`titleAr`/`bodyEn`/`bodyAr`, `category`, `attachmentFileIds`, `pinned` |
| `AnnouncementAcknowledgement` (`announcement_acknowledgement`) | Composite PK `[announcementId, userId]` (Cascade) | Bukti baca mahasiswa (`I have read & understood`) |
| `AnnouncementRead` (`announcement_read`) | Composite PK `[announcementId, userId]` (Cascade) | Penanda pengumuman telah dibuka/dilihat |
| `ComplaintCategory` (`complaint_category`) | PK `id`; unique `name` | `isActive` toggle; `Restrict` saat dihapus jika dipakai tiket |
| `Complaint` (`complaint`) | PK `id`; unique `ticketSeq` (autoincrement), `ticketNumber`; FK `categoryId (Restrict)`, `studentId (Cascade)`, `assignedToId (SetNull)` | `attachments String[]`, `status`, `priority` |
| `ComplaintMessage` (`complaint_message`) | PK `id`; FK `complaintId (Cascade)`, `senderId (Cascade)` | `attachments String[]`, `isInternalNote` |
| `Permission` (`permission`) | PK `id`; FK `studentId (Cascade)`, `handledById (SetNull)` | `startDate`/`endDate (@db.Date)`, `startedAt`, `returnedAt`, koordinat & jarak return GPS |
| `AcademicTerm` (`academic_term`) | PK `id`; unique `code`; 1:N `StudentSchedule`, `CampusDayOverride` | **Partial Unique Index SQL:** `academic_term_single_active_unique` pada `("isActive") WHERE "isActive" = true` |
| `StudentSchedule` (`student_schedule`) | PK `id`; FK `studentId → Student.userId (Cascade)`, `termId (Cascade)`, `sourceFileId → FileRecord (SetNull)`; 1:N `ScheduleEntry` | Unique `[studentId, termId]`; `needsTransport`, `source`, `totalCredits` (unik per CRN); index `[termId, needsTransport]`, `[sourceFileId]` |
| `ScheduleEntry` (`schedule_entry`) | PK `id`; FK `scheduleId (Cascade)`; 1:N `ScheduleEntryException` | `isOnline Boolean @default(false)`; **Check Constraint SQL:** `schedule_entry_valid_minutes_check` (`0 <= startMinute < 1440`, `startMinute < endMinute <= 1440`); index `[scheduleId, dayOfWeek]`, `[dayOfWeek, startMinute]`, `[dayOfWeek, endMinute]`, `[building]` |
| `ScheduleEntryException` (`schedule_entry_exception`) | PK `id`; FK `entryId → ScheduleEntry (Cascade)` | `date @db.Date`, `type` (`CANCELLED` / `ONLINE`), `reason?`; unique `[entryId, date]`; index `[date]` |
| `CampusDayOverride` (`campus_day_override`) | PK `id`; FK `termId → AcademicTerm (Cascade)`, `createdById → User (SetNull)` | `date @db.Date`, `type` (`SUSPENDED` / `ONLINE_ONLY`), `building?` (`null` = seluruh kampus), `titleEn`, `titleAr`, `notes?`; index `[termId, date]`, `[date]` |
| `TransportConfig` (`transport_config`) | Singleton PK `id = "default"` | `showBusScheduleToStudents` (`false`), `showReturnWavesOnly` (`false`), `enableBusCheckin` (`true`), `activeMode` (`REGULAR`/`EXAM`/`BREAK`), `outboundCutoffMinute` (`600`), `earlyReleaseMinDuration` (`150`), `examSessionCutoffMinute` (`720`), `noticeEn?`, `noticeAr?`, `examNoticeEn?`, `examNoticeAr?`, `breakNoticeEn?`, `breakNoticeAr?` |
| `TransportZone` (`transport_zone`) | PK `id`; unique `code`; 1:N `TransportTripAssignment`, `ExamMasterEntry` | `nameEn`, `nameAr`, `buildingAliases String[]`, `isDefaultFallback`, `sortOrder` |
| `TransportBus` (`transport_bus`) | PK `id`; 1:N `TransportTripAssignment` | `name`, `capacity` (**Check Constraint SQL:** `transport_bus_capacity_check` `1..120`), opsional `plateNumber`, `driverName`, `driverPhone`, `color`, `notes`, `isActive` |
| `TransportTrip` (`transport_trip`) | PK `id`; 1:N `TransportTripAssignment` | `mode`, `direction` (`OUTBOUND`/`RETURN`), `dayOfWeek?` (`REGULAR` default/override), `specificDate? @db.Date` (`EXAM` default/override), `departureMinute` (**Check Constraint SQL:** `transport_trip_minute_check` `0..1439`), opsional `labelEn/Ar`, `waitingPointEn/Ar`, `notesEn/Ar`; index `[mode, direction, departureMinute]`, `[mode, direction, dayOfWeek, departureMinute]`, `[mode, direction, specificDate, departureMinute]` |
| `TransportTripAssignment` (`transport_trip_assignment`) | PK `id`; FK `tripId (Cascade)`, `busId (Cascade)`, `zoneId? → TransportZone (SetNull)` | Unique `[tripId, busId]`; `zoneId = null` berarti rute gabungan semua zona; override opsional `waitingPointEn/Ar`; index `[zoneId]` |
| `StudentBusCheckin` (`student_bus_checkin`) | PK `id`; FK `studentId → Student.userId (Cascade)`, `termId → AcademicTerm (Cascade)` | `date @db.Date`, `status` (`NOT_RIDING`/`EARLY_RETURN`), `returnWaveMinute?`, `reason?`; unique `[studentId, date]`; index `[termId, date]` |
| `ExamMasterEntry` (`exam_master_entry`) | PK `id`; FK `termId → AcademicTerm (Cascade)`, `zoneId? → TransportZone (SetNull)`, `createdById? → User (SetNull)`; 1:N `StudentExamOverride` | `normalizedCourseCode`, `courseCode`, `slotType` (`REGULAR`/`TAARUDH`), `examDate @db.Date`, `startMinute`, `endMinute`, `isOnline`, `building?`, `room?`, `faculty?`; unique `[termId, normalizedCourseCode, slotType]`; **Check Constraint SQL:** `exam_master_entry_valid_minutes_check`; index `[termId, examDate]`, `[termId, normalizedCourseCode]` |
| `StudentExamOverride` (`student_exam_override`) | PK `id`; FK `studentId → Student.userId (Cascade)`, `termId → AcademicTerm (Cascade)`, `masterEntryId? → ExamMasterEntry (SetNull)` | `normalizedCourseCode`, `courseCode`, `mode` (`USE_TAARUDH_MASTER`/`CUSTOM_DATE`/`NO_EXAM`), `examDate? @db.Date`, `startMinute?`, `endMinute?`, `isOnline`, `building?`, `room?`, `notes?`; unique `[studentId, termId, normalizedCourseCode]`; **Check Constraint SQL:** `student_exam_override_valid_minutes_check`; index `[termId, examDate]` |
| `AcademicCalendarEvent` (`academic_calendar_event`) | PK `id`; FK `termId? → AcademicTerm (SetNull)`, `linkedFormId? → Form (SetNull)`, `createdById? → User (SetNull)` | `academicYear`, `dedupKey` (unique `[academicYear, dedupKey]`), `category` (`AcademicCalendarCategory`), `titleEn`/`titleAr`, `startDate`/`endDate`/`resumeDate? (@db.Date)`, `hijriLabel?`, `suggestedTransportAction` (`CalendarTransportAction`), `actionUrl?` (anti-XSS), `isPublished`; **Check Constraint SQL:** `academic_calendar_event_date_range_check` (`"endDate" >= "startDate"`); index `[startDate, endDate]`, `[academicYear, category]`, `[termId]`, `[linkedFormId]` |
| `FileRecord` (`file_record`) | PK `id`; FK `uploadedById → User (SetNull)` | `uploadedById` nullable (`onDelete: SetNull`, migrasi Wave 1) agar file sistem tidak terhapus saat staf dihapus |
| `SystemSetting` (`system_setting`) | PK `id = "global"` | Pengaturan kop cetak, `profileEditPermissions`, `permissionGeofence`, `permissionDefaultApprovalNote` |
| `Session`, `Account`, `Verification` | Tabel inti Better Auth (`session`, `account`, `verification`) | Token unik, cascade delete terhadap `User` |

### Pola Migrasi Prisma 7 (Neon `-pooler`)
Terdapat **28 migrasi** terurut di `prisma/migrations/` (hingga `20261209095155_add_academic_calendar_events`, total **34 model**, **22 enum**, **18 halaman**, dan **93 API route**).
- **DILARANG** menjalankan `prisma db push` karena akan menghapus partial unique index raw SQL `document_request_active_unique` (dari migrasi `20261125210000_document_request_active_unique`).
- Karena `DATABASE_URL` menggunakan endpoint Neon `-pooler` (PgBouncer), `prisma migrate dev` dapat tertahan saat membuat shadow database. Alur resmi membuat migrasi baru:
  1. Ubah `prisma/schema.prisma`.
  2. Hasilkan SQL diff: `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --config prisma7.config.ts --script`.
  3. Verifikasi SQL (pastikan tidak men-`DROP INDEX "document_request_active_unique"`), simpan ke `prisma/migrations/<YYYYMMDDHHMMSS>_<name>/migration.sql`.
  4. Terapkan & regenerasi client: `npx prisma migrate deploy --config prisma7.config.ts && npx prisma generate --config prisma7.config.ts`.

---

## 6. API Contract & Security Boundaries

### Ringkasan Seluruh Endpoint API (93 Route)

| Endpoint | Methods | Role Guard | Perilaku Ringkas |
| :--- | :--- | :--- | :--- |
| `/api/auth/[...all]` | `GET`, `POST` | Better Auth | Sign-in email/username, sign-out, get-session, admin plugin |
| `/api/account/change-password` | `POST` | Any Auth (`allowMustChangePassword`) | Ganti password mandiri, hapus flag `mustChangePassword`, cabut sesi lain |
| `/api/dashboard/admin` | `GET` | `ADMIN`, `STAFF` | KPI mahasiswa, grafik aktivitas 7d/30d, antrean *Needs Action* |
| `/api/dashboard/student` | `GET` | `STUDENT` | Profil ringkas, sisa hari Iqomah & Paspor, KPI, izin aktif, pengumuman, update dokumen, `pending_forms`, `schedule_summary`, `transport_mode` (`REGULAR`/`EXAM`/`BREAK`) untuk Student Dashboard mode-aware |
| `/api/students` | `GET`, `POST` | `ADMIN`, `STAFF` | List mahasiswa; buat mahasiswa tunggal (password awal = `universityId`, `assertFilesOwnedBy`) |
| `/api/students/bulk` | `POST` | `ADMIN`, `STAFF` | Impor CSV massal (maks 200 baris, password awal = `universityId`) |
| `/api/students/me` | `GET`, `PATCH` | `STUDENT` | Profil sendiri; `PATCH` memfilter field di server sesuai `ProfileEditPolicy` |
| `/api/students/[id]` | `GET`, `PATCH`, `DELETE` | `GET`/`PATCH`: `ADMIN`, `STAFF`; `DELETE`: `ADMIN` | Detail, edit profil/dokumen, hapus permanen mahasiswa + cleanup file pribadi |
| `/api/students/[id]/reset-password` | `POST` | `ADMIN` | Reset password mahasiswa ke `universityId` (digits-only), set `mustChangePassword: true`, dan cabut seluruh sesi aktif (`sessionsRevoked`) |
| `/api/programs` | `GET`, `POST` | `GET`: All Auth; `POST`: `ADMIN` | List program studi; tambah program baru (camelCase `nameEn`/`nameAr`) |
| `/api/programs/[id]` | `PATCH`, `DELETE` | `ADMIN` | Rename/toggle aktif; hapus bila tidak dipakai mahasiswa (`409` bila masih digunakan) |
| `/api/staff` | `GET`, `POST` | `ADMIN` | Daftar & buat akun `ADMIN`/`STAFF` (password eksplisit) |
| `/api/staff/[id]` | `GET`, `PATCH`, `DELETE` | `GET`/`DELETE`: `ADMIN`; `PATCH`: `ADMIN` atau diri sendiri (`STAFF`) | Detail, edit nama/role/password (`setUserPassword` + revoke session), hapus staf (tanpa menghapus `FileRecord` sistem) |
| `/api/document-types` | `GET`, `POST` | `GET`: All Auth; `POST`: `ADMIN`, `STAFF` | Katalog tipe dokumen; tambah tipe baru |
| `/api/document-types/[id]` | `PATCH`, `DELETE` | `PATCH`: `ADMIN`, `STAFF`; `DELETE`: `ADMIN` | Edit konfigurasi tipe; hapus tipe non-sistem (`409` jika masih direferensikan via `P2003`) |
| `/api/student-documents` | `GET`, `POST` | All Auth (IDOR-scoped) | List vault dokumen; tambah dokumen ke vault |
| `/api/student-documents/[id]` | `PATCH`, `DELETE` | All Auth (IDOR-scoped) | Edit/hapus item vault + cleanup file tak tereferensi |
| `/api/documents` | `GET`, `POST` | `GET`: All Auth; `POST`: `STUDENT` | List permintaan dokumen; ajukan permintaan baru (dilindungi partial unique index) |
| `/api/documents/[id]` | `GET`, `PATCH`, `DELETE` | All Auth (IDOR-scoped; `DELETE` non-`PENDING` khusus `ADMIN`) | Detail, proses status (`requiresResultFile` & softcopy letter wajib file hasil saat `COMPLETED`, auto-deliver vault), hapus permintaan |
| `/api/permissions` | `GET`, `POST` | `GET`: All Auth; `POST`: `STUDENT` | List izin keluar; ajukan izin baru (validasi tanggal Riyadh & lampiran) |
| `/api/permissions/[id]` | `GET`, `PATCH` | All Auth (IDOR-scoped) | Detail; staf approve/reject/complete, mahasiswa edit `PENDING`, start journey, cancel, atau return check-in dengan GPS Haversine |
| `/api/complaints` | `GET`, `POST` | `GET`: All Auth; `POST`: `STUDENT` | List tiket (mahasiswa hanya miliknya); buat tiket baru (`TKT-1001+`) |
| `/api/complaints/assignees` | `GET` | `ADMIN`, `STAFF` | Daftar staf/admin aktif untuk penugasan tiket |
| `/api/complaints/[id]` | `GET`, `PATCH`, `DELETE` | `GET`/`PATCH`: All Auth (IDOR); `DELETE`: `ADMIN` | Detail + thread (isolasi internal note), update status/prioritas/assignee, hapus permanen tiket + cleanup lampiran |
| `/api/complaints/[id]/messages` | `POST` | All Auth (IDOR-scoped) | Kirim balasan/internal note; auto-transisi `PENDING → IN_PROGRESS` pada balasan publik pertama `ADMIN`/`STAFF` |
| `/api/complaint-categories` | `GET`, `POST` | `GET`: All Auth; `POST`: `ADMIN` | List & tambah kategori komplain |
| `/api/complaint-categories/[id]` | `PATCH`, `DELETE` | `ADMIN` | Edit & hapus kategori komplain |
| `/api/announcements` | `GET`, `POST` | `GET`: All Auth; `POST`: `ADMIN`, `STAFF` | Daftar pengumuman (termasuk status seen/ack/form); buat pengumuman baru |
| `/api/announcements/[id]` | `PATCH`, `DELETE` | `ADMIN`, `STAFF` | Edit & hapus pengumuman |
| `/api/announcements/[id]/seen` | `POST` | All Auth | Tandai pengumuman sudah dilihat (`AnnouncementRead`) |
| `/api/announcements/[id]/acknowledge` | `POST` | All Auth | Bukti baca idempoten (`AnnouncementAcknowledgement` + `AnnouncementRead`) |
| `/api/forms` | `GET`, `POST` | `GET`: All Auth; `POST`: `ADMIN`, `STAFF` | List form (admin: semua; student: terpublikasi + `isFull` + `allowEditResponse`); buat draft form |
| `/api/forms/[id]` | `GET`, `PATCH`, `DELETE` | `GET`/`PATCH`: `ADMIN`, `STAFF`; `DELETE`: `ADMIN` | Detail form, edit draft (locked setelah publish), hapus form |
| `/api/forms/[id]/publish` | `POST` | `ADMIN`, `STAFF` | Publikasikan draft; buat pengumuman otomatis bila `autoAnnounce === true` sesuai `announceCategory` |
| `/api/forms/[id]/close` | `POST` | `ADMIN`, `STAFF` | Tutup segera atau buka kembali form |
| `/api/forms/[id]/duplicate` | `POST` | `ADMIN`, `STAFF` | Duplikasi form menjadi draft baru (menyalin kuota, `autoAnnounce`, `announceCategory`, `allowEditResponse`) |
| `/api/forms/[id]/location-settings` | `POST` | `ADMIN`, `STAFF` | Ubah GPS geofence secara live; memaksa `allowEditResponse = false` saat `useLocation = true` |
| `/api/forms/[id]/public` | `GET` | Public / Optional Auth | DTO form publik (`isFull`, `maxResponses`, `allowEditResponse`, serta `mySubmission` untuk student login dengan `private, no-store`) |
| `/api/forms/[id]/location` | `POST` | Public | Pra-verifikasi posisi GPS Haversine sebelum tampilkan form |
| `/api/forms/[id]/submit` | `POST`, `PATCH` | `POST`: Public/Auth; `PATCH`: `STUDENT` | `POST`: submit atomik (`FOR UPDATE` + cek kuota `409`, validasi `file` via `assertFilesOwnedBy`); `PATCH`: edit jawaban sendiri bila `allowEditResponse && !useLocation` |
| `/api/forms/[id]/responses` | `GET` | `ADMIN`, `STAFF` | Daftar seluruh respons form |
| `/api/forms/[id]/responses/manual` | `POST` | `ADMIN`, `STAFF` | Entri respons manual oleh staf (`assertFilesOwnedBy` untuk field `file`) |
| `/api/forms/[id]/responses/[responseId]` | `DELETE` | `ADMIN`, `STAFF` | Reset/hapus satu respons mahasiswa |
| `/api/forms/[id]/non-responders` | `GET` | `ADMIN`, `STAFF` | Daftar mahasiswa aktif yang belum mengisi form |
| `/api/forms/[id]/export` | `GET` | `ADMIN`, `STAFF` | Export respons dalam format CSV (`format=csv`) atau Excel (`format=xlsx&lang=ar\|en`) |
| `/api/files/upload` | `POST` | All Auth | Upload multipart (maks 10 MB, magic bytes, kuota mahasiswa 100 file / 150 MB) |
| `/api/files/[id]` | `GET` | All Auth (IDOR-scoped) | Metadata `FileRecord` |
| `/api/files/[id]/download` | `GET` | All Auth (IDOR-scoped) | Stream file dengan `X-Content-Type-Options: nosniff` & CSP `sandbox` untuk PDF |
| `/api/notifications/counts` | `GET` | All Auth | Hitungan badge belum dibaca (announcements, forms, permissions, documents) |
| `/api/notifications/mark-read` | `POST` | All Auth | Perbarui kursor `LastReadAt` per resource |
| `/api/settings/system` | `GET`, `PATCH` | `GET`: All Auth; `PATCH`: `ADMIN`, `STAFF` | Pengaturan cetak global & buka/tutup jendela `RETURN_TICKET` |
| `/api/settings/geofence` | `GET`, `PATCH` | `GET`: All Auth; `PATCH`: `ADMIN` | Konfigurasi geofence asrama untuk return check-in izin |
| `/api/settings/permissions` | `GET`, `PATCH` | `GET`: All Auth; `PATCH`: `ADMIN` | Catatan persetujuan default untuk izin keluar |
| `/api/settings/profile-permissions` | `GET`, `PATCH` | `GET`: All Auth; `PATCH`: `ADMIN` | Kebijakan `ProfileEditPolicy` mahasiswa |
| `/api/academic-terms` | `GET`, `POST` | `GET`: All Auth; `POST`: `ADMIN` | Daftar semester akademik & `activeTerm`; buat semester baru dengan switch atomik `isActive` |
| `/api/academic-terms/[id]` | `PATCH`, `DELETE` | `ADMIN` | Ubah/aktifkan semester secara atomik; hapus semester non-aktif yang tidak memiliki jadwal (`409` bila aktif/terpakai) |
| `/api/schedules/me` | `GET`, `PUT`, `DELETE` | `STUDENT` | Baca (beserta `exceptions` & `campusOverrides`), upsert atomik (`isOnline` + preservasi exceptions + `assertFilesOwnedBy` + cleanup PDF lama), dan hapus jadwal pribadi mahasiswa (session-only) |
| `/api/schedules/me/exceptions` | `GET`, `POST` | `STUDENT` | Daftar & upsert pengecualian 1 hari (`CANCELLED` / `ONLINE`) milik mahasiswa dengan cek anti-IDOR & validasi hari `Asia/Riyadh` |
| `/api/schedules/me/exceptions/[id]` | `DELETE` | `STUDENT` | Hapus pengecualian 1 hari milik sendiri (anti-IDOR 404 bila bukan miliknya) |
| `/api/schedules/me/checkins` | `GET`, `PUT`, `POST` | `STUDENT` | Baca & upsert check-in bus 1-tap (`NOT_RIDING` / `EARLY_RETURN`) untuk jendela `today .. today + 2d` `Asia/Riyadh` (anti-IDOR) |
| `/api/schedules/me/checkins/[date]` | `DELETE` | `STUDENT` | Hapus check-in bus 1-tap pada tanggal `YYYY-MM-DD` milik sendiri (kembali ke jadwal normal) |
| `/api/schedules/overrides` | `GET`, `POST` | `GET`: All Auth; `POST`: `ADMIN`, `STAFF` | Daftar & buat *Ta'liq Dirosah* / `CampusDayOverride` (`SUSPENDED` / `ONLINE_ONLY`, seluruh kampus atau per gedung, tolak 409 duplikat) |
| `/api/schedules/overrides/[id]` | `DELETE` | `ADMIN`, `STAFF` | Hapus `CampusDayOverride` (404 bila tidak ditemukan) |
| `/api/transport/config` | `GET`, `PATCH` | `GET`: `ADMIN`, `STAFF`; `PATCH`: `ADMIN` | Baca master config/zones/buses/trips (auto-seed idempoten dengan advisory lock) & ubah `TransportConfig` (`activeMode` `REGULAR`/`EXAM`/`BREAK`, toggle papan/check-in, cutoff, `noticeEn/Ar`, `examNoticeEn/Ar`, `breakNoticeEn/Ar`) |
| `/api/transport/zones` | `GET`, `POST` | `GET`: `ADMIN`, `STAFF`; `POST`: `ADMIN` | Daftar & buat zona jemput bus beserta `buildingAliases[]` |
| `/api/transport/zones/[id]` | `PATCH`, `DELETE` | `ADMIN` | Edit zona (switch atomik `isDefaultFallback`) & hapus zona (tolak `409` jika zona terakhir/fallback tunggal) |
| `/api/transport/buses` | `GET`, `POST` | `GET`: `ADMIN`, `STAFF`; `POST`: `ADMIN` | Daftar & tambah armada bus (plat/sopir/HP opsional) |
| `/api/transport/buses/[id]` | `PATCH`, `DELETE` | `ADMIN` | Edit & hapus armada bus |
| `/api/transport/trips` | `GET`, `POST` | `GET`: `ADMIN`, `STAFF`; `POST`: `ADMIN` | Daftar & buat trip berangkat/pulang (Default atau spesifik `dayOfWeek`) beserta `assignments[]` bus-zona atomik |
| `/api/transport/trips/[id]` | `PATCH`, `DELETE` | `ADMIN` | Edit trip (termasuk `dayOfWeek` & replace atomik `assignments[]`) & hapus trip |
| `/api/transport/trips/auto-suggest` | `GET` | `ADMIN`, `STAFF` | Hitung rekomendasi alokasi bus-zona deterministik per hari & arah dari permintaan mahasiswa aktif (`buildAutoSuggestedTrips`) |
| `/api/transport/trips/apply-day-schedule` | `POST`, `DELETE` | `ADMIN` | Terapkan batch trip & assignment secara transaksional ke hari tertentu / Default (`POST`), atau reset override hari ke Default (`DELETE`) |
| `/api/transport/board` | `GET` | All Auth | Payload papan bus & check-in 1-tap mode-aware (`activeMode`, `breakNotice`, `showBusSchedule`, `showReturnWavesOnly`, `enableBusCheckin`, `studentNeedsTransport`, `todayTrips`/`tomorrowTrips`, `todayReturnWaveMinutes`/`tomorrowReturnWaveMinutes`, overrides, `myCheckins`, `nextExam`, serta `calendarHighlights` berisi `activeBreakEvent` untuk auto-countdown mode `BREAK` & 3 `upcomingCalendarEvents` dengan status `hasSubmittedLinkedForm`) |
| `/api/calendar` | `GET`, `POST`, `DELETE` | `GET`: All Auth; `POST`: `ADMIN`, `STAFF`; `DELETE`: `ADMIN` | Daftar agenda Kaldik (filter tahun/term/kategori/search/upcoming + batch `hasSubmittedLinkedForm` anti-N+1); tambah event (`POST`); hapus massal per `academicYear` (`DELETE`) |
| `/api/calendar/[id]` | `GET`, `PATCH`, `DELETE` | `GET`: All Auth (404 jika `STUDENT` akses draft); `PATCH`/`DELETE`: `ADMIN`, `STAFF` | Detail, edit (validasi rentang tanggal & URL aman), dan hapus satu event Kaldik |
| `/api/calendar/template` | `GET` | `ADMIN`, `STAFF` | Unduh template `.xlsx` 15 kolom kanonik Kaldik (`?lang=en\|ar`) |
| `/api/calendar/import` | `POST` | `ADMIN`, `STAFF` | Smart Import `.xlsx`/`.csv` (`multipart/form-data`) atau JSON (`{ rows, previewOnly }`) dari UoH Fetch Preview; klasifikasi `CREATE`/`UPDATE` & upsert atomik Neon-safe |
| `/api/calendar/fetch-uoh` | `POST` | `ADMIN`, `STAFF` | Fetch & parse HTML `AcademicCalender.aspx` UoH (whitelist `uoh.edu.sa` anti-SSRF, timeout 10d), bersihkan kashida, pisahkan hari peringatan non-akademik, & klasifikasi `CREATE`/`UPDATE` |
| `/api/calendar/transport-suggestions` | `GET` | `ADMIN`, `STAFF` | Hitung saran transportasi aktif (H-2..H-0/berlangsung) dari Kaldik terhadap `TransportConfig` & `CampusDayOverride` |
| `/api/calendar/[id]/apply-transport-action` | `POST` | `ADMIN` | Eksekusi 1-klik aksi transportasi (`SUSPEND_DAY`, `ENABLE_EXAM_MODE`, `ENABLE_BREAK_MODE` + auto-fill notice `resumeDate`, `RESUME_REGULAR`) dalam `$transaction` |
| `/api/schedules/parse-pdf` | `POST` | `STUDENT` | Parsing in-memory PDF jadwal UoH (Model A Banner 9 SSB & Model B Classic Grid, auto-flag `isOnline`, <= 2 MB, `%PDF-`, rate limit 10/5m) |
| `/api/schedules/[studentId]` | `GET` | `ADMIN`, `STAFF` | Inspeksi profil ringkas, jadwal lengkap (`isOnline`, `exceptions`, `campusOverrides`), overlaps, dan ringkasan harian Minggu–Kamis mahasiswa (`hasLongGap >= 180m`) |
| `/api/schedules/transport-analytics` | `GET` | `ADMIN`, `STAFF` | Agregasi permintaan bus 3 lapis (`isOnline`, `ScheduleEntryException`, `CampusDayOverride`, `Permission`), gelombang berangkat/pulang, estimasi armada, heatmap mingguan, & kepatuhan |
| `/api/schedules/transport-analytics/export` | `GET` | `ADMIN`, `STAFF` | Export workbook `.xlsx` 4 sheet (`Summary & Waves` + metadata override/exception, `Weekly Matrix`, `Student Roster`, `Missing Schedules`) via `lib/excel.ts` |
| `/api/exams/master` | `GET`, `POST`, `DELETE` | `ADMIN`, `STAFF` (`DELETE` seluruh term: `ADMIN` only) | Daftar (filter `termId`, `faculty`, `slotType`, `date`, `search`), tambah entri `ExamMasterEntry`, & hapus massal per fakultas/slot (`ADMIN`/`STAFF`) atau hapus seluruh term (`ADMIN`) |
| `/api/exams/master/[id]` | `PATCH`, `DELETE` | `ADMIN`, `STAFF` | Edit & hapus entri `ExamMasterEntry` |
| `/api/exams/master/template` | `GET` | `ADMIN`, `STAFF` | Unduh template resmi `.xlsx` (`exceljs`) 2 sheet (contoh `REGULAR`/`TAARUDH`/Online + petunjuk kolom) |
| `/api/exams/master/import` | `POST` | `ADMIN`, `STAFF` | Bulk import `.xlsx`/`.csv` (`previewOnly=true` klasifikasi `New`/`Update` & validasi; `previewOnly=false` batch `createMany` + SQL `UPDATE ... FROM VALUES` mempertahankan `id`; maksimal 5 MB) |
| `/api/exams/me` | `GET` | `STUDENT` | Jadwal ujian hybrid mahasiswa (auto-match + override), deteksi bentrok *Ta'arudh*, rekomendasi bus, `nextExam`, & statistik (anti-IDOR) |
| `/api/exams/me/overrides` | `PUT` | `STUDENT` | Upsert override ujian pribadi (`USE_TAARUDH_MASTER`, `CUSTOM_DATE`, `NO_EXAM`) untuk `(studentId, termId, normalizedCourseCode)` |
| `/api/exams/me/overrides/[id]` | `DELETE` | `STUDENT` | Hapus override ujian pribadi milik sendiri (kembali ke jadwal master fakultas) |
| `/api/exams/transport-analytics` | `GET` | `ADMIN`, `STAFF` | Analitik permintaan bus ujian 4 slot (`08:00`, `11:00`, `11:40`, `15:00`), `examDatesOverview`, `twoExamsStayStudents`, `onlineOnlyStudents`, & eksklusi |
| `/api/exams/transport-analytics/export` | `GET` | `ADMIN`, `STAFF` | Export workbook `.xlsx` 4 sheet Mode Ujian (`Exam Summary`, `All Exam Dates`, `Student Exam Roster`, `Unscheduled & Conflicts`) |

### Kontrol Keamanan Aktual
- **CSRF & Content-Type Enforcement (`lib/server/http.ts`):** Wrapper `handle()` memeriksa kecocokan `Origin`/`Referer` terhadap host request & `BETTER_AUTH_URL` untuk seluruh mutasi; `readJson()` mewajibkan `application/json` (menolak `text/plain` simple CSRF).
- **HTTP Security Headers (`next.config.ts`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=()`.
- **Prisma Error Mapping (`lib/server/http.ts`):** `P2002` → `409 Conflict`, `P2003` → `409 Conflict` pada `DELETE` dan `400 Bad Request` pada `POST`/`PATCH`, `P2025` → `404 Not Found`, `ZodError` → `422 Unprocessable Entity`.
- **Kepemilikan File (`assertFilesOwnedBy` di `lib/server/documents.ts`):** Mencegah penyematan `FileRecord` milik pengguna lain pada pembuatan/edit mahasiswa, permintaan dokumen, dan pengisian form bertipe `file`.
- **Anti-Race Condition Kuota & Permintaan:** Row lock `SELECT ... FOR UPDATE` untuk `Form.maxResponses` dan partial unique index PostgreSQL untuk `DocumentRequest` aktif.
- **Sanitasi Spreadsheet Formula Injection:** Seluruh cell CSV dan Excel `.xlsx` yang diawali `=`, `+`, `-`, `@`, `\t`, atau `\r` diawali tanda kutip tunggal (`'`) sebelum ditulis (`lib/excel.ts`, `lib/server/forms.ts`, `buildPrintColumns.ts`).

---

## 7. File Storage, Media & Export Pipeline

- **Upload Pipeline (`app/api/files/upload/route.ts`, `components/shared/FileUpload.tsx`):**
  - Kompresi gambar sisi klien (`browser-image-compression`) sebelum upload multipart.
  - Verifikasi *magic bytes* server-side (`detectAllowedMime` di `lib/server/files.ts`): hanya mengizinkan `image/jpeg`, `image/png`, `image/gif`, `image/webp`, dan `application/pdf` hingga **10 MB**.
  - Kuota per mahasiswa: maksimal **100 file** dan **150 MB** total.
  - `ALLOWED_KINDS` mencakup `passport`, `iqomah`, `document`, `general`, `request_attachment`, `request_result`, `letterhead`, `logo`, `announcement`, `announcements`, `complaint`, `permission_ticket`, `form`, dan **`schedule`** (khusus `application/pdf` <= 2 MB; mahasiswa tidak dapat menandai upload sebagai `letterhead`, `logo`, atau `request_result`).
  - Rollback otomatis menghapus blob storage jika penulisan baris `FileRecord` ke DB gagal.
- **Pluggable Adapters (`lib/server/storage/`):**
  - `local.ts`: Penyimpanan disk lokal pada `LOCAL_UPLOAD_DIR` (default `.uploads`) dengan proteksi path traversal.
  - `gdrive.ts`: Streaming langsung ke Google Drive API (OAuth2 Refresh Token untuk Drive personal atau Service Account JWT untuk Shared Drive) dengan allowlist host HTTPS Google dan timeout per operasi.
- **IDOR Download & Cleanup (`lib/server/files.ts`):**
  - `requireAccessibleFile` mengembalikan uniform `404` bila mahasiswa mencoba mengakses file yang bukan miliknya/tidak tertaut pada dokumen, permintaan, pengumuman, komplain, izin, atau jadwal kuliah miliknya.
  - `removeFileIfUnreferenced` memeriksa referensi di 8 sumber (`studentDocument`, `documentRequest`, `announcement`, `complaint`, `complaintMessage`, `permission`, `studentSchedule`, dan `form_submission`) sebelum menghapus `FileRecord` dan blob fisiknya.
- **Excel Export Pipeline (`lib/excel.ts`):** Menggunakan `exceljs` (dynamic import agar bundle klien ringan) untuk membangun workbook `.xlsx` tunggal maupun multi-worksheet (`buildMultiSheetExcelBuffer`) dengan header tebal berwarna & *frozen top row* (`ySplit: 1`), perhitungan lebar kolom otomatis (10–50 karakter), deteksi teks Arab otomatis untuk `readingOrder: "rtl"` dan perataan kanan (serta `views: [{ rightToLeft: true }]` pada mode bahasa Arab), dan sanitasi formula injection di setiap sel.
- **Print Settings (`lib/print-settings.ts` & `components/shared/PrintSettingsDialog.tsx`):** Menyediakan fallback standar `DEFAULT_SYSTEM_SETTINGS` yang dibagikan ke Students Print Builder, Form Report Print, dan Document Dossier Print.

---

## 8. Internationalization (i18n) & RTL UX Standards

- **Context & Dictionary:** `context/I18nContext.tsx` & `i18n/translations.ts` (kamus lengkap `en` dan `ar`, 1.600+ baris terjemahan).
- **Directionality & Logical CSS:** Pergantian bahasa mengubah atribut `dir` (`rtl` untuk Arab, `ltr` untuk Inggris) dan seluruh komponen menggunakan utilitas logis Tailwind (`ps-*`, `pe-*`, `ms-*`, `me-*`, `start-*`, `end-*`, `text-start`, `text-end`) serta kelas `rtl-flip` untuk ikon panah navigasi.
- **Data Akademik & Negara:** Nama program studi (`nameEn`/`nameAr`), label negara (`constants/countries.ts`), dan pengumuman ditampilkan dinamis sesuai bahasa aktif; input angka/ID/telepon/email/jam memakai `dir="ltr"` dan angka `tabular-nums`.
- **Cetak & Export:** Template cetak A4 mendukung kop surat bilingual dua sisi (Arab kanan, Inggris kiri, logo tengah) serta export `.xlsx` otomatis mengatur orientasi sheet & arah baca kolom Arab secara RTL.

---

## 9. Design System & UI Standards

- **Aesthetic `v2`:** Kontainer dashboard terpusat (`max-w-[1200px]`), kartu `rounded-[20px]` dengan border halus `border-[#EAEFF5]` dan bayangan ringan `shadow-[0_2px_12px_rgba(15,23,42,0.04)]`, serta tipografi angka besar `text-[34px] font-bold tabular-nums` dan ikon lingkaran di pojok `end`.
- **Primary Highlight Card:** Kartu KPI utama memakai gradien kontras tinggi dengan status warna semantik (biru `#1F74FF → #76B2FF` normal/aman, amber `#D97706 → #FBBF24` peringatan, merah `#DC2626 → #F87171` kritis).
- **Unified Hub & Pill Controls:** Tab aksi terpadu menggunakan pill container `rounded-full bg-slate-100 p-[3px]` dengan badge counter dan highlight merah (`bg-rose-50 text-rose-600`) untuk item mendesak/overstay.
- **Feedback States Konsisten:**
  - **Loading:** Dedicated page skeletons (`AdminDashboardSkeleton`, `StudentDashboardSkeleton`, `StudentsPageSkeleton`, `FormsPageSkeleton`, `ComplaintsPageSkeleton`, `DocumentsPageSkeleton`, dll.).
  - **Error + Retry:** State error bilingual dengan pesan detail dan tombol **Retry** pada Admin & Student Dashboard.
  - **Konfirmasi Destruktif:** Seluruh operasi hapus/publish kritis menggunakan `components/shared/ConfirmDialog.tsx` dan notifikasi toast `sonner`.

---

## 10. Technical Architecture & Stack

Versi terverifikasi langsung dari `package.json`:

| Layer | Paket / Teknologi | Versi Aktual |
| :--- | :--- | :--- |
| **Framework** | `next` (App Router, Turbopack, `cacheComponents`, `partialPrefetching`) | `16.4.6` |
| **UI Runtime** | `react`, `react-dom` | `19.3.0` |
| **Bahasa** | `typescript` | `^5` |
| **Styling** | `tailwindcss`, `@tailwindcss/turbopack`, `tw-animate-css` | `4.3.3` |
| **Komponen UI** | Radix UI primitives (`@radix-ui/react-*`), `lucide-react`, `cmdk`, `sonner` | Radix v1–v2 / Lucide `0.516.0` |
| **Drag & Drop / Map / QR** | `@dnd-kit/core`, `@dnd-kit/sortable`, `leaflet`, `qrcode` | DnD `6.3.1`/`10.0.0`, Leaflet `1.9.4`, QRCode `1.5.4` |
| **Charts & Export** | `recharts`, `exceljs`, `unpdf` (`serverExternalPackages`) | Recharts `3.6.0`, ExcelJS `^4.4.0`, unpdf `^2.2.3` |
| **Data & Validation** | `axios`, `@tanstack/react-query`, `react-hook-form`, `zod` | Axios `1.21.1`, RQ `5.108.0`, RHF `7.56.2`, Zod `4.6.7` |
| **ORM & Database** | `prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg` (Neon PostgreSQL) | Prisma `7.10.1`, `pg` `8.23.1` |
| **Authentication** | `better-auth` (`admin`, `username`, `nextCookies`) | `1.7.26` |
| **Media Compression** | `browser-image-compression` | `2.0.2` |
| **Linting & Scripts** | `eslint`, `eslint-config-next`, `tsx` | ESLint `9`, `eslint-config-next` `16.4.6`, `tsx` `4.23.15` |

### Arsitektur Prisma v7 (`lib/prisma.ts`)
- Client di-generate ke `./prisma/generated/prisma` menggunakan `prisma7.config.ts` dan dijalankan lewat driver adapter `PrismaPg`.
- **Dev HMR Singleton Auto-Invalidation:** `lib/prisma.ts` menyimpan `globalForPrisma.prisma` beserta referensi konstruktor `globalForPrisma.prismaCtor`. Saat HMR biasa, pool koneksi tetap dipakai ulang (mencegah kebocoran `pg.Pool`). Bila `prisma generate` menghasilkan class `PrismaClient` baru saat `next dev` berjalan, instance lama otomatis di-`$disconnect()` dan digantikan instance baru sesuai skema terbaru.

---

## 11. Non-Functional Requirements

- **Integritas Transaksi & Konkurensi:**
  - Pembuatan mahasiswa (tunggal & massal) bersifat atomik per transaksi (`user` + `account` + `student` + core documents).
  - Kuota form (`maxResponses`) dilindungi row lock PostgreSQL `SELECT ... FOR UPDATE`; keunikan pengajuan dokumen aktif dijaga di level DB melalui partial unique index `document_request_active_unique`; penomoran tiket komplain menggunakan sequence PostgreSQL (`ticketSeq`).
  - Transient DB retry (`withTransientRetry`) melindungi lonjakan trafik pengisian presensi QR pada `/api/forms/[id]/public` dan `/api/forms/[id]/submit`.
- **Keamanan & Privasi:** Zero cookie cache pada otorisasi API (`disableCookieCache: true`), uniform `404` anti-enumerasi untuk IDOR (files, complaints, permissions), magic-byte validation untuk semua upload, dan CSP `sandbox` untuk PDF.
- **Performa:** Query dashboard dijalankan paralel (`Promise.all`), query `nationalities` yang tidak dipakai telah dihapus, `exceljs` dimuat via dynamic import, serta endpoint dashboard memakai `Cache-Control: no-store`.
- **Kualitas Kode & Maintainability:** Wajib lulus `npm run typecheck` (0 error), `npm run lint` (0 error), dan `npm run build` (`prisma generate && next build`, exit 0).

---

## 12. Parity Matrix (`v1` vs `v2`) & Cleanup Record

| Area / Fitur | Status | Keterangan `v2` |
| :--- | :---: | :--- |
| Autentikasi Dual-Login & First-Login Forced Password Change | **Upgraded** | Better Auth `1.7.26` murni + karantina 3 lapis `mustChangePassword` (tanpa demo bridge `v1`). |
| Admin Dashboard (KPI + Activity Chart + Needs Action Inbox) | **Redesigned / Upgraded** | Desain v2 baru dengan switchable activity chart & unified inbox; 5 dead components legacy (`NationalityChart`, `IqomahExpiringCard`, `OverstayAlertCard`, `RecentPermissionsCard`, `StatCard`) & query `nationalities` sengaja dihapus. |
| Student Dashboard (`v2` Visual Language) | **Redesigned / Upgraded** | Header + Quick Actions, slim contextual alerts → `/documents`, 4 KPI cards seragam (gradien dinamis Iqomah), unified `StudentHubCard` (`Active & Updates`, `Announcements` + inline ack, `Pending Forms`). Kartu ringkasan Profile duplikat sengaja dihapus. |
| Students Directory, Bulk CSV, Print Builder & `.xlsx` Export | **Ported & Upgraded** | Tambahan Bulk CSV (200 baris), Quick-View Drawer, inline `PrintSettingsDialog`, serta export `.xlsx` (`exceljs`) dengan RTL & formula sanitization. |
| Academic Programs CRUD (`/api/programs`) | **Ported & Hardened** | Kontrak camelCase penuh + mutasi dibatasi ketat khusus `ADMIN` (UI & API). |
| Unified Documents Catalog, Vault, Requests & Dossier Print | **Upgraded** | Katalog terpadu, vault auto-delivery, partial unique index aktif, enforcement `requiresResultFile`. |
| Permissions / Leave Management + GPS Return Check-in | **Ported & Upgraded** | Auto-start >24 jam tersinkron dengan filter `ACTIVE` & tombol cancel, Haversine geofence, quick-approve memakai `default_approval_note`. |
| Complaints / Helpdesk Ticketing | **Ported & Upgraded** | Auto-transition `PENDING → IN_PROGRESS` pada balasan publik staf, hard delete `ADMIN` + cleanup `FileRecord`, dedicated `/api/complaints/assignees`, polling 15 detik. |
| Forms Engine (Builder, Preview, Quota, `time`/`file`, Auto-Announce, Edit Response, GPS, Export `.xlsx`) | **Ported & Upgraded** | Seluruh fitur `v1` terporting penuh ke arsitektur `v2` (termasuk `maxResponses` atomik `409`, `FormPreviewCard`, `time` & `file` via `FileRecord`, `autoAnnounce` + kategori, `allowEditResponse` yang dipaksa `false` saat GPS aktif, dan export `.xlsx`/`.csv`). |
| Announcements, Read Receipts & Live Notifications | **Upgraded** | Pelacakan `AnnouncementRead` + `AnnouncementAcknowledgement` + kursor notifikasi real-time 30 detik. |
| Pluggable File Storage (Local & Google Drive) | **Upgraded** | Metadata `FileRecord` (`uploadedById` `SetNull`), magic bytes, kuota mahasiswa, dan `removeFileIfUnreferenced`. |

**Kesimpulan Kesiapan Lepas `v1`:** Seluruh fitur operasional inti `v1` telah terporting atau ditingkatkan di `uoh-dorm-v2`, tanpa ketergantungan pada demo JSON store maupun file di repo `v1`. Repositori `v1` aman untuk diarsipkan/dilepas.

---

## 13. Known Gaps & Post-v2 Roadmap

Daftar jujur fitur yang **belum ada di kode `uoh-dorm-v2` saat ini** beserta prioritas implementasi pasca-Wave 3:

### Peningkatan Operasional & Skala
*(Catatan: Fitur **Admin Reset Password Mahasiswa** `POST /api/students/[id]/reset-password` telah selesai diimplementasikan — lihat Bagian 2, 4.1, 4.4, dan 6.)*

1. **Server-Side Pagination & Filtering:** Menambahkan paginasi dan filter berbasis query parameter pada `GET /api/students`, `/api/documents`, `/api/complaints`, `/api/permissions`, dan `/api/announcements` seiring pertumbuhan volume data.
2. **Distributed Rate Limiting:** Memindahkan rate-limit pencarian University ID (`missTracker` di `app/api/forms/[id]/submit/route.ts`) serta proteksi login dari in-memory ke store terdistribusi (Redis/Upstash atau Vercel Firewall) untuk lingkungan serverless multi-instance.
3. **Hardening Lampiran Pengumuman:** Mempersempit `assertAttachmentFilesExist` (`lib/server/announcements.ts`) agar hanya menerima `kind` khusus `announcement`/`announcements` (tidak lagi `general`).
4. **Pembersihan 52 ESLint Warnings Residual:** Menuntaskan peringatan non-blocking (`react-hooks/set-state-in-effect`, `react-hooks/purity`, dll.) secara bertahap.

### Production Security Hardening (Sebelum Peluncuran Domain Publik dengan PII Nyata)
5. **Admin / Staff Subdomain Isolation:** Memisahkan portal mahasiswa (`<domain>`) dan portal staf/admin (`admin.<domain>`) dari codebase yang sama dengan host-only cookies dan proteksi Cloudflare Access / IP allowlist jaringan kampus.
6. **Two-Factor Authentication (2FA):** Mengaktifkan plugin `twoFactor` Better Auth (TOTP/Passkeys) wajib untuk `ADMIN` (dan opsional `STAFF`).
7. **Audit Logging:** Menambahkan tabel `AuditLog` permanen untuk mencatat aksi sensitif (pembuatan/penghapusan mahasiswa, reset password, perubahan role, dan export data massal).
