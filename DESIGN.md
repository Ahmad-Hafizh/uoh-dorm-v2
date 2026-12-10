# UoH Dormitory Management System (`uoh-dorm-v2`) — Design System Specification

> **Single Source of Truth** untuk seluruh keputusan UI/UX, token desain, komponen, responsivitas, i18n, RTL, dan cetak di `uoh-dorm-v2`.
> **Baseline Audit:** v2.1 (Dashboard & Permissions Redesign) · Next.js `16.4.6` · React `19.3.0` · Tailwind CSS `v4.3.3` (`@tailwindcss/turbopack`) · shadcn/ui (`new-york`) · Lucide Icons.

---

## 1. Design Principles & Visual Direction

1. **One Visual Language (`v2` Unified):** Seluruh modul `(app)`, `(auth)`, dan halaman publik `/f/[id]` wajib mengikuti bahasa visual `v2` (berpatokan pada Student & Admin Dashboard). Dialek Legacy v1 (`text-3xl`, `space-y-6`, tombol persegi) dan dialek UOH Form Figma (`#0864fc`, `#242427`, `#f7f7f7`, raw HTML controls) dinyatakan **deprecated** dan harus dimigrasikan.
2. **Light-Only by Design:** Aplikasi ini beroperasi secara resmi pada **Light Mode**. Jangan menambahkan kelas `dark:` baru atau setengah implementasi dark theme.
3. **Mobile-First by Default (`375px` Base):** Semua kelas Tailwind ditulis untuk viewport mobile (`375px`) terlebih dahulu, lalu ditingkatkan secara progresif dengan `sm:` (`640px`), `md:` (`768px`), `lg:` (`1024px`), dan `xl:` (`1280px`). Karena mayoritas mahasiswa mengakses portal dari ponsel, ergonomi sentuhan, pencegahan iOS zoom, keterbacaan di atas lipatan (*above the fold*), dan tampilan kartu bertumpuk menjadi standar dasar.
4. **Bilingual & RTL-First:** Arab (`ar`, `dir="rtl"`) adalah bahasa default SSR dan setara penuh dengan Inggris (`en`, `dir="ltr"`). Layout, jarak, ikon direksional, dan tipografi harus simetris secara otomatis melalui CSS Logical Properties.
5. **Reuse Before Build:** Selalu gunakan primitive di `components/ui/` dan komposisi di `components/shared/`. Dilarang menulis ulang pola header halaman, badge status, empty/error state, modal konfirmasi, atau tabel mentah di dalam folder modul.
6. **Explicit 4-State UI:** Setiap view yang memuat data wajib menangani 4 state secara konsisten: **Loading** (`PageSkeleton` / `Skeleton`), **Error** (`ErrorState` dengan aksi Retry), **Empty** (`EmptyState` dashed surface), dan **Populated**. Halaman tidak boleh macet di skeleton saat fetch gagal.
7. **Print-Ready Separation:** Tampilan layar dan output cetak A4 (`@media print`) dipisahkan secara bersih menggunakan static print root (`#*-print-root`), tanpa modal `fixed inset-0` yang memotong paginasi cetak.

---

## 2. Design Tokens (Tailwind v4 `@theme inline` — `app/globals.css`)

Seluruh warna, radius, dan elevasi wajib menggunakan token semantik. **Dilarang menggunakan arbitrary hex (`bg-[#...]`, `text-[#...]`) atau arbitrary shadow (`shadow-[...]`) di kode halaman/komponen** setelah token berikut didefinisikan di `app/globals.css`.

### 2.1 Color System

| Role | Token / Utility Resmi | Nilai Referensi | Penggunaan | Yang Dilarang |
|---|---|---|---|---|
| **App Canvas** | `bg-background` / `bg-slate-50/80` | `#F8FAFC` (80%) | Latar belakang kanvas utama shell | `#f7f7f7`, `bg-neutral-*` |
| **Primary Surface** | `bg-card` / `bg-white` | `#FFFFFF` | Card, KPI card, Hub card, Dialog, Sheet | Borderless grey cards |
| **Subtle Surface** | `bg-muted` / `bg-slate-100` | `#F1F5F9` | Track pill tabs, empty state (`bg-slate-50/50`), chart well (`#FAFBFD`) | `bg-gray-*`, `bg-zinc-*` |
| **Skeleton Surface** | `Skeleton` (`bg-[#EEF2F6]`) | `#EEF2F6` | Placeholder loading terang & lembut di atas kanvas `slate-50/80` | `bg-slate-300`, abu gelap |
| **Brand Wordmark Navy** | `text-[#0B3B8C]` | `#0B3B8C` | Wordmark `UOH Dorm` satu baris di sidebar & mobile topbar | — |
| **Surface Border (Card)** | `border-border` (`--border-subtle`) | `#EAEFF5` | Border card utama `v2` & panel | `#e5e7eb`, `border-neutral-*` |
| **Control Border (Input)** | `border-input` / `border-slate-200` | `#E2E8F0` | Input, Select, tombol sekunder, divider | `border-gray-*` |
| **Primary Text** | `text-foreground` / `text-slate-900` | `#0F172A` | Heading, angka KPI, teks utama | `#242427`, `text-black` |
| **Secondary Text** | `text-slate-700` | `#334155` | Isi tabel, label form, teks tombol sekunder | `text-neutral-*` |
| **Muted Text** | `text-muted-foreground` / `text-slate-500` | `#64748B` | Subtitle, metadata, label KPI, placeholder | `#77777f`, `text-gray-*` |
| **Brand Primary** | `bg-primary` / `text-primary` | `#2563EB` (hover `#1D4ED8`) | CTA utama, active nav, fokus ring, link penting | `#0864fc`, `#003b9e`, `indigo-*` |
| **Brand Soft** | `bg-secondary` / `bg-blue-50` | `#EFF6FF` (text `#1D4ED8`) | Active pill highlight, soft info chip | — |
| **Success / Active** | `emerald-50` / `emerald-200` / `emerald-700` | Tailwind `emerald` | Approved, Active (On Journey), valid, selesai | `green-*` |
| **Pending / Info** | `blue-50` / `text-[#2563EB]` (`sky-50` untuk Approved) | Tailwind `blue` / `sky` | Status `Pending` konsisten di Dashboard & halaman modul (hindari alias buatan seperti `Departs Soon`) | Label status berbeda antar halaman |
| **Warning** | `amber-50` / `amber-200` / `amber-700` | Tailwind `amber` | Peringatan, masa berlaku 16–60 hari, prioritas tinggi | `yellow-*` |
| **Destructive / Critical** | `rose-50` / `rose-200` / `rose-600` (`--destructive`) | Tailwind `rose` (`#E11D48` / `#EF4444`) | Rejected, error, overdue, hapus, kritis ≤15 hari | `red-*` (migrasikan ke `rose-*`) |
| **Info / Accent 2** | `sky-50` / `sky-200` / `sky-700` | Tailwind `sky` | Kategori informasional, badge sekunder | Arbitrary hex |

**Hero Gradient Token (`IqomahStatusCard` & Hero Highlights Only):**
- **Normal (>60 hari):** `from-[#1F74FF] via-[#4A94FF] to-[#76B2FF]` + glow `rgba(31,116,255,0.22)`
- **Warning (16–60 hari):** `from-[#D97706] via-[#F59E0B] to-[#FBBF24]` + glow `rgba(245,158,11,0.24)`
- **Critical (≤15 hari):** `from-[#DC2626] via-[#EF4444] to-[#F87171]` + glow `rgba(239,68,68,0.24)`

> Gradien penuh hanya diizinkan untuk **maksimal 1 Hero KPI Card** per halaman agar hierarki visual tidak ramai.

### 2.2 Typography & Font Stack

- **Font Families (via `next/font/google` di `app/layout.tsx`):**
  - Latin & Numbers (EN & AR): `IBM Plex Sans` (`--font-ibm-plex`, weights `400, 500, 600, 700`)
  - Arabic Script (AR & EN): `IBM Plex Sans Arabic` (`--font-ibm-plex-arabic`, weights `400, 500, 600, 700`)
  - Stack font bilingual terpadu (`--font-sans` dan `--font-arabic` di `app/globals.css`): `var(--font-ibm-plex-arabic), var(--font-ibm-plex), system-ui, sans-serif` (dengan `adjustFontFallback: false` pada `IBM_Plex_Sans` agar fallback `local('Arial')` tidak mencegat aksara Arab).
  - Saat `lang === "ar"`, `body.font-arabic` aktif dan seluruh heading menggunakan `font-weight: 700`.
- **Dual Mobile / Desktop Type Scale (`v2.1`, berbasis `rem` di `app/globals.css`):** Mobile (`< 640px`) dan Desktop (`sm+` / `>= 640px`) memiliki **skala tipografi terpisah** yang beralih otomatis melalui token CSS `--type-*` dan utilitas `@utility type-*` (tetap menggunakan unit `rem` agar zoom aksesibilitas bekerja penuh). Teks mobile dilarang turun di bawah `13px` (`0.8125rem`) untuk metadata dan `12px` (`0.75rem`) untuk badge/chip agar nyaman dibaca pada layar sentuh maupun aksara Arab. Ikon di samping judul KPI memakai `h-[1.125em] w-[1.125em]`.
- **Numeric Precision:** Seluruh angka metrik, jumlah data, tanggal, kode tiket, dan kuota **wajib** memakai `tabular-nums`.

| Utilitas Resmi (`app/globals.css`) | Mobile (`< 640px`) | Desktop (`sm+`) | Penggunaan |
|---|---|---|---|
| `type-page-title` | `1.75rem` (**28px**) | `1.5rem` (**24px**) | Judul utama `h1` setiap halaman `(app)` dan `/f/[id]` |
| `type-section-title` | `1.125rem` (**18px**) | `1rem` (**16px**) | Header kartu, judul dialog/sheet (`TKT-1002`), judul sub-bagian |
| `type-kpi` | `2rem` (**32px**) | `2rem` (**32px**) | Angka utama KPI (`tabular-nums`) |
| `type-control` | `1rem` (**16px**) | `0.875rem` (**14px**) | `Input`, `Textarea`, `Select` (wajib ≥`16px` di mobile untuk mencegah iOS Safari auto-zoom) |
| `type-body` | `0.9375rem` (**15px**) | `0.875rem` (**14px**) | Deskripsi, isi pesan chat, nama utama pada kartu/tabel |
| `type-action` | `0.875rem` (**14px**) | `0.75rem` (**12px**) | Tombol pill, tab segmented, filter dropdown toolbar, switcher |
| `type-label` | `0.875rem` (**14px**) | `0.75rem` (**12px**) | Label field form, baris kategori/tanggal, header tabel, label KPI (`sm:text-base` untuk judul KPI 4-kolom) |
| `type-meta` | `0.8125rem` (**13px**) | `0.75rem` (**12px**) | Timestamp, nomor kamar, subtitle, helper text (**batas minimum mobile 13px**) |
| `type-badge` | `0.75rem` (**12px**) | `0.75rem` (**12px**) | StatusBadge, chip prioritas/kategori (**batas minimum absolut 12px**) |

### 2.3 Radius Scale (4 Skala Resmi)

| Token / Kelas | Nilai | Penggunaan |
|---|---|---|
| `rounded-lg` | `8px` | Kontrol input & trigger field form (`Input`, `Textarea`, `SelectTrigger`, `DatePicker`, `Combobox` dengan `shape="rounded"`), Checkbox/Radio container, sel highlight |
| `rounded-2xl` | `16px` | Slim contextual alert, EmptyState, ErrorState, Dialog, Sheet sub-card, nested list item |
| `rounded-[20px]` (`--radius-card`) | `20px` | Surface Card utama, KPI Card, Hub Card, Table Card wrapper |
| `rounded-full` | `9999px` | **Seluruh tombol aksi (`Button`) secara default** (termasuk di `Dialog`, `ConfirmDialog`, `Sheet`, `Alert`, `ErrorState`, `EmptyState`, & footer form), Segmented Pill Tabs, Toolbar Search Bar, Toolbar Filter/Sort `SelectTrigger`, StatusBadge, Icon Chip, Circular Refresh/Action Button |

> *Pengecualian tunggal:* `rounded-3xl` hanya dipakai untuk container sidebar melayang (`AppLayout.tsx`). Nilai arbitrary lain (`rounded-[14px]`, `rounded-[18px]`, `rounded-[22px]`) dilarang.

### 2.4 Elevation / Shadow Scale (3 Level Resmi)

| Token CSS (`@theme inline`) | Nilai | Penggunaan |
|---|---|---|
| `--shadow-control` (`shadow-xs`) | `0 1px 2px rgba(15, 23, 42, 0.03)` | Tombol pill sekunder, pill tab aktif (`0 1px 3px rgba(15,23,42,0.08)`), input focus |
| `--shadow-card` | `0 2px 12px rgba(15, 23, 42, 0.04)` | Semua Surface Card utama, KPI Card, Hub Card, Table wrapper |
| `--shadow-shell` | `0 4px 24px rgba(15, 23, 42, 0.05)` | Floating Sidebar desktop, Dialog, Popover, Dropdown |
| `--shadow-primary-cta` | `0 2px 8px rgba(37, 99, 235, 0.22)` | Hanya pada `Button` varian Primary Pill |

---

## 3. Layout Architecture & Responsive Breakpoints

### 3.1 App Shell (`app/(app)/_components/AppLayout.tsx`)
- **Canvas & Viewport:** `min-h-dvh bg-slate-50/80` (gunakan `min-h-dvh`, bukan `min-h-screen` / `100vh`, untuk shell dan auth layout agar tidak terpotong address bar mobile).
- **Desktop Sidebar (`lg:`):** Floating fixed `w-[16.5rem] inset-y-3 start-3 rounded-3xl bg-white border border-border-subtle shadow-shell z-30 print:hidden`.
  - **Brand Header:** Crest UOH + wordmark satu baris `text-xl font-bold text-[#0B3B8C]` (`UOH Dorm`).
  - **Urutan Menu Resmi:** `Dashboard → Permissions → Complaints → Documents → Students → Announcements → Forms → Staff` (tautan **Profile** ditempatkan di Account Menu Popover / Mobile Drawer, bukan di daftar nav utama).
  - **Account Menu Popover (Desktop):** Lebar `w-[14.5rem]`, `rounded-2xl`, berisi header akun (`name` + `email`), `Profile`, bagian `Language` (`English ✓` / `العربية`), dan `Sign out` merah.
- **Content Offset:** `lg:ps-[18rem]` (`16.5rem` sidebar + `0.75rem` inset + `0.75rem` gap).
- **Mobile & Tablet Topbar (`< lg`):** Sticky topbar **tanpa border bawah** dengan gradien memudar halus dari putih ke kanvas halaman (`sticky top-0 z-20 flex h-16 items-center justify-between bg-gradient-to-b from-white via-white/90 to-slate-50/0 px-4 sm:px-6 lg:hidden print:hidden`), menampilkan Crest + `UOH Dorm` di sisi start dan tombol hamburger tanpa border (`h-10 w-10`) di sisi end.
- **Mobile & Tablet Slide-Over Drawer (`SheetContent`):** Lebar `w-[17rem] rounded-e-3xl border-0 pb-[max(1rem,env(safe-area-inset-bottom))]`, `side={dir === "rtl" ? "right" : "left"}`, backdrop lembut `bg-slate-900/40 backdrop-blur-[1px]`, tombol tutup lingkaran `h-8 w-8 rounded-full bg-slate-100`. Di dalam drawer (`variant="mobile"`): identitas pengguna (`Avatar` + nama + email) berada tepat di bawah header brand, diikuti daftar navigasi, divider, dan kontrol inline **Profile**, **Language**, serta **Sign out** merah di bagian bawah (tanpa popover bersarang di perangkat sentuh).
- **Main Area Padding:** `p-4 sm:p-6 lg:p-8 print:p-0`.

### 3.2 Page Container Width, Bento Grid & Vertical Rhythm

| Jenis Halaman | Container Wajib | Contoh Route |
|---|---|---|
| **Full-Width Operations (Bento `v2.1`)** | `w-full space-y-5` (sejajar langsung di samping sidebar tanpa gutter kosong lebar) | `/` (Admin Dashboard), `/permissions`, `/complaints`, `/documents`, `/students`, `/announcements` |
| **Standard Module Page** | `mx-auto max-w-[1200px] space-y-5` (atau `w-full space-y-5` saat dimigrasikan ke `v2.1`) | `/staff`, `/forms`, `/forms/new`, `/forms/[id]` |
| **Wide Data Table Exception** | `mx-auto max-w-[1400px] space-y-5` | `/forms/[id]/responses` |
| **Focused Detail / Settings** | `mx-auto max-w-3xl space-y-5` | `/profile` (wajib `mx-auto`, bukan rata kiri/kanan) |
| **Public Form / Auth** | `min-h-dvh` · `mx-auto max-w-[560px]` (`/f/[id]`) · `mx-auto max-w-md` (`/change-password`) · `lg:grid-cols-2` (`/login`) | `/f/[id]`, `/login`, `/change-password` |

**Unified 4-Column Bento Grid (`AdminDashboard`):**
- Seluruh kartu dashboard berada di dalam **satu** grid `grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4`:
  - Baris 1: 4 KPI card (`col-span-1` masing-masing).
  - Baris 2: **Activity Overview** (`col-span-2 xl:col-span-3`, bar stadium melebar penuh `w-full` mengikuti lebar kolom, 4 rentang: `Today` 24-jam `00:00..21:00`, `This Week`, `This Month`, `This Year`) + **Task Progress** (`col-span-2 xl:col-span-1`, gauge setengah lingkaran).
  - Baris 3: **Needs Your Action** (`col-span-2 xl:col-span-4`).
- Susunan satu grid memastikan garis vertikal antara KPI ke-3/ke-4 (**On-leave / Inside Dorm**) lurus presisi dengan batas **Activity Overview / Task Progress**.
- **Loading Antar Rentang Tanggal:** Perubahan rentang tanggal atau klik Refresh menampilkan skeleton blok penuh (`<CardBlock className="h-[19.375rem] rounded-card" />`) dengan warna terang `#EEF2F6`.

**Permissions `v2.1` Pattern (`/permissions`):**
- Header minimal (`Permissions` tanpa pill counter di judul) + Export CSV lingkaran + `Permission Settings` pill + tombol biru `+ New Permission` (tersedia untuk Student maupun Admin/Staff untuk membuat izin atas nama mahasiswa).
- 4 KPI putih minimalis tanpa gradien/ring berwarna (`Active Journeys` menampilkan rincian 2 baris `domestic / international` di samping angka).
- Toolbar kartu: Search pill di sisi `start` berdampingan dalam satu baris (mobile & desktop) dengan satu tombol pill **Filter** (`FilterPopover.tsx`, menampilkan badge jumlah filter aktif + tombol `Clear filters`) yang membuka dropdown berisi **All statuses** dan **All types**.
- Tabel 8 kolom terpisah (`Student | Room | Type | Destination | Dates & Transport | Status | Admin Note | Action`) pada `md+` dan Stacked Cards pada `< md`. Klik baris/kartu membuka **Permission Detail Dialog** (badge Type & Status di bagian atas kotak Destination/Trip Metadata, tombol tutup `✕` gelap di pojok kanan atas, tanpa tombol Close duplikat di footer).

**Complaints `v2.1` Pattern (`/complaints`):**
- Header minimal (`Complaints` tanpa subtitle counter) + Export CSV lingkaran + `Manage Categories` pill (Admin) + tombol biru `+ New Ticket`.
- 4 KPI putih minimalis tanpa gradien/ring berwarna (`Open Tickets` dengan rincian 2 baris `pending / in progress`, `Urgent & High` dengan rincian `urgent / high`, `Unassigned`, dan `Resolved (Month)`), interaktif untuk memfilter daftar.
- Satu toolbar terpadu di dalam workspace card: Search pill di sisi `start` berdampingan dengan satu tombol pill **Filter** (`FilterPopover.tsx`, berisi `Status`, `Priority`, `Category` + `Clear filters` dan badge jumlah aktif) serta switcher pill **Table | Kanban** di sisi `end`.
- Tabel 10 kolom terpisah (`Ticket # | Issue | Room | Category | Student | Priority | Status | Assigned | Date | Action`) pada `md+` (kolom `Ticket #`, `Room`, dan `Date` masing-masing terpisah), Stacked Cards pada `< md`, dan Kanban board 4 kolom responsif di dalam workspace card. Aksi cepat `Assign` (soft blue pill) untuk tiket terbuka yang belum ditugaskan dan `Update` / `View` (pill putih) untuk tiket lainnya.
- **Ticket Detail Modal (`v2.1` Split Helpdesk):** Pada desktop (`lg+`), layout dua kolom berdampingan: panel kiri (`#FFFFFF`) didedikasikan penuh untuk **Conversation** (bubble Internal Note ringkas rata pengirim bertint amber + ikon gembok, dan composer terpadu dengan switcher pill **Public Reply | Internal Note** serta tombol pill `Attach file`), sedangkan panel kanan (`#FAFBFD`) memuat seluruh **Ticket Info & Triage** (header bertumpuk `TKT-XXXX` di atas judul + tombol tutup `✕` tanpa border, kartu identitas mahasiswa di urutan pertama, diikuti deskripsi & lampiran, kategori, tanggal, selector `Status` & `Priority` berdampingan 2 kolom, `Assigned Staff`, dan footer aksi dengan `Mark as Resolved` di bagian paling bawah). Pada mobile/tablet (`< lg`), **Details** dan **Chat** dipisahkan menjadi dua Bottom Sheet terfokus; kartu mobile menyediakan tombol `Chat` tersendiri di samping `Assign`/`Update`/`View`, dan sheet Details menampilkan pasangan tombol `[Chat | Delete]` di atas `Mark as Resolved`.

**Documents `v2.1` Pattern (`/documents`):**
- Header minimal (`Documents`) + Export CSV lingkaran (kontekstual per tab) + `Print Settings` pill untuk Admin/Staff (inline satu baris dengan judul di mobile; tombol global `Ticket Window` dihapus karena dikonsolidasikan langsung ke baris `Return Ticket` pada tab `Document Types`), serta `+ Add Document` + `+ New Request` untuk Student.
- 4 KPI putih minimalis interaktif untuk Admin (`Pending Requests`, `Expiring Soon`, `Missing Vault Docs`, `Completed (Month)`) dan 3 KPI ringkas untuk Student (`Vault Completeness`, `Iqomah Validity`, `Active Requests`).
- 3 tab utama (`Requests`, `Student Vault`, `Document Types`) di dalam workspace card `rounded-card` standar dengan **compact 3-column mobile table** tanpa horizontal scroll (`Student / Request | Status | Action` pada Requests; `Student | Expiry | File` pada Student Vault) + pagination.
- **Next-Step Split Action Pill (`Start | ▾` → `Approve | ▾` → `Complete | ▾`):** Satu ketukan untuk memajukan status permintaan ke tahap berikutnya, chevron `▾` membuka dropdown seluruh status berkode titik + `View Details` + `Print A4 Dossier`, dan klik baris membuka **Split Review & Dossier Modal** (`size="2xl"` di desktop, Bottom Sheet di mobile).
- Tab `Student Vault` menggunakan underline sub-tab jenis dokumen (tanpa pill bertumpuk), Search + `FilterPopover` + chip kepatuhan interaktif, serta tap-row Vault Detail Bottom Sheet; Tab `Document Types` memindahkan form 10-switch ke modal `size="lg"` dengan grup toggle terstruktur (`Permissions & Access`, `Vault Behavior`, `Metadata & Attachments`).

**Students `v2.1` Pattern (`/students`):**
- Header minimal (`Students`) dengan 3 kontrol bersih: tombol lingkaran `Print Table` (`sm+`), dropdown `Manage ▾` (`⋯` di mobile, mengkonsolidasikan `Import CSV`, `Study Programs`, dan `Print Settings`), serta CTA utama `+ Add Student` (`+ Add` di mobile).
- 4 KPI putih minimalis interaktif (`Total Students`, `Academic Status`, `Expiring IDs`, `Study Programs`) dengan rincian 2 baris di samping angka utama.
- Satu Workspace Card (`rounded-card`, margin luar standar di mobile tanpa horizontal scroll) yang menggabungkan pill search, `FilterPopover` (`Status`, `Residence`, `Program`, `Nationality`, + `Sort` di mobile), pill `Sort` (`sm+`), tabel 8-kolom bersih di desktop (`Student ID | Student | Room | Nationality | Identity & Expiry | Status | Actions [WA + ⋯]`) dan **compact 3-column mobile table** (`Student | Status | Contact [WA + ›]`), serta paginasi.
- Klik baris membuka **Student Quick-View** (Side Drawer `480px` di desktop `sm+`, Bottom Sheet swipe-to-dismiss di mobile `< sm`) lengkap dengan kontak cepat, detail akademik & residensi, pratinjau scan paspor/iqomah, dan ringkasan 5-hari **Class Schedule & Transport**. Modal `Add / Edit Student` menggunakan `size="xl"` dengan bagian form terstruktur (`Identity & Contact`, `Residence & Arrival`, `Passport & Residency`).

**Announcements `v2.1` Pattern (`/announcements`):**
- Header minimal (`Announcements` tanpa subtitle counter) dengan CTA `+ New Announcement` (`+ New` di mobile) untuk Admin/Staff atau pill `Mark all as seen (N)` untuk Student, langsung menuju satu Workspace Card bersih tanpa baris KPI tambahan.
- Satu Workspace Card (`rounded-card`, margin luar standar di mobile tanpa horizontal scroll) dengan toolbar satu baris: pill search, `FilterPopover` terpadu (`Category`, `Scope: All / Pinned / Forms / Urgent / Unread`, + `Sort` di mobile), dan pill `Sort` (`sm+` untuk Staff).
- Daftar editorial tenang (`divide-y divide-slate-100`) dengan garis aksen `3.5px` di sisi `start` hanya untuk `Urgent` (rose) atau `Pinned` / `Unread` (blue), chip metadata ringkas, kontrol tenang `[Pin]` + `[⋯]` (Staff) atau tombol `Acknowledge` & kartu `Linked Form` inline (Student), serta paginasi.
- Modal **New / Edit Announcement (`size="xl"`)** memisahkan form ke 3 seksi kartu (`Content` dengan switcher bahasa `English * | العربية *` + editor kaya teks, `Classification & Visibility`, dan `Attachments`), dengan tombol **`Preview`** langsung di samping **`Publish Notice`** di footer untuk pratinjau penuh sebelum publikasi; klik baris membuka **Announcement Detail Dialog (`size="lg"` / Mobile Bottom Sheet)**.

#### Pola Khusus Halaman Forms (`/forms`, `/forms/new`, `/forms/[id]`, `/forms/[id]/responses`, `/f/[id]` · `v2.1`)
- **Daftar Forms (`/forms`):** Header minimal (`Forms` + `+ New Form` / `+ New` di mobile) + satu toolbar kartu putih (search pill + tab status pill dengan jumlah langsung di desktop, beralih ke `FilterPopover` di mobile tanpa tab meluber) diikuti grid 3 kolom `rounded-card` dengan dot `StatusBadge`, chip GPS, bilah progres kuota halus (`maxResponses`), serta footer pill (`Manage`, `Responses`, `Share`, hapus). Tampilan Student turut mendukung filter `All / Open / Submitted` dan kartu CTA penuh.
- **Form Editor (`/forms/new` & `/forms/[id]`):** Mempertahankan grid 2 kolom (`1fr` + rail kanan `380px`) dengan tombol **`Preview`** di header dan footer (menggantikan tab switch terpisah), kartu pertanyaan `University ID` terkunci + pertanyaan draggable dengan kotak opsi `bg-slate-50/70`, serta pengelompokan 4 pengaturan sekunder (`One Per Device`, `Max Responses`, `Auto-Announce`, `Allow Edit Response`) ke dalam satu kartu `Access & Delivery` berpemisah tipis.
- **Responses Console (`/forms/[id]/responses`):** Menggabungkan Print PDF / Excel / CSV ke satu menu `[Export ▾]` di samping `[+ Manual Entry]`, menempatkan tabel **Responses** dan **Not Responded** di dalam satu Workspace Card (`rounded-card`) dengan `FilterPopover` (Question & Option), kolom `Student ID` pertama + nama Arab lebih besar, badge lokasi terverifikasi, serta paginasi; dialog `ShareQrDialog`, `LocationDialog`, `ManualEntryDialog`, dan form publik `/f/[id]` seragam menggunakan `rounded-card`, tombol pill, serta kartu pilihan sentuh (`FormFieldRenderer`).

### 3.3 Mobile-First & Responsive Rules (Base Target: `375px` Mobile)
1. **Breakpoint Discipline (Tailwind Mobile-First):** Dilarang menulis aturan desktop dulu lalu menimpa untuk mobile; selalu tulis default mobile (`flex-col w-full gap-3`) lalu tingkatkan secara progresif dengan `sm:flex-row sm:w-auto sm:gap-4`, `md:`, `lg:`, dan `xl:`.
2. **Viewport Units:** Gunakan `min-h-dvh` (bukan `min-h-screen` / `100vh`) pada shell, auth pages, dan public form agar tinggi layar menyesuaikan address bar dinamis di browser mobile.
3. **Touch Target Minimum (Mobile):**
   - Primary/Secondary CTA & Form buttons: `min-h-10 sm:h-9` (`40px` di mobile, `36px` di desktop); primary CTA pada form/dialog di mobile memakai `w-full sm:w-auto`.
   - Icon-only interactive buttons (navigasi, close, refresh, row actions): minimal `h-10 w-10 sm:h-9 sm:w-9` (target sentuh aman, tidak di bawah `40px` di mobile).
   - Pill Tabs (`SegmentedTabs` / Dashboard switchers): `h-8 sm:h-7` dengan `flex w-full sm:w-auto flex-wrap items-center gap-1 rounded-2xl sm:rounded-full bg-slate-100 p-1 sm:p-[0.1875rem]` agar seluruh tab langsung terlihat rapi dalam 1–2 baris di mobile tanpa scroll horizontal tersembunyi.
4. **KPI Grid Mobile-First:**
   - Dashboard dengan 1 Hero KPI (`IqomahStatusCard`) + 3 KPI standar: gunakan `grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4` dengan Hero KPI `col-span-2 lg:col-span-1` sehingga seluruh KPI ringkas di layar `375px` tanpa mendorong `StudentHubCard` terlalu jauh ke bawah (*above the fold*).
   - Halaman dengan 4 KPI setara tanpa Hero: `grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4`.
5. **Zero Horizontal Overflow & Wrapping:**
   - Dilarang menggunakan lebar tetap `w-96` atau `w-[>300px]` tanpa breakpoint (gunakan `w-full sm:w-80`).
   - Wrapper tombol aksi pada `PageHeader` wajib memakai `flex flex-wrap items-center gap-2`.
   - Filter bars wajib `flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center` dengan input search `w-full sm:w-64` dan `Select` filter `w-full sm:w-[160px]`:
     - **Toolbar Search Bar:** wajib `rounded-full` dengan ikon pencarian di sisi `start-3.5` (`ps-9`); gunakan `bg-white border-slate-200 shadow-control` saat berada di atas kanvas halaman, atau `bg-slate-100/80 border-transparent focus-visible:bg-white focus-visible:border-slate-200` saat berada di dalam permukaan kartu putih (seperti `NeedsActionInboxCard` di Dashboard). Input di dalam form isian & dialog tetap `rounded-lg`.
     - **Toolbar Filter/Sort `SelectTrigger`:** dropdown filter & sort di toolbar halaman wajib memakai `rounded-full bg-white border-slate-200 shadow-control`, sedangkan `SelectTrigger` di dalam form isian & dialog tetap `rounded-lg`.
6. **Table vs Mobile Stacked Card Contract:**
   - **Wajib Stacked Card (`md:hidden`) + Table (`hidden md:block`):** Seluruh daftar yang diakses mahasiswa (`/documents`, `/permissions`, `/complaints`, `/announcements`) serta tabel admin ringkas ≤5 kolom (`/staff`, `CategoryManagerModal`, `ProgramsDialog`).
   - **Horizontal Scroll Table (`overflow-x-auto` + `min-w-[680px]`):** Diizinkan hanya untuk data grid padat khusus Admin dengan ≥6 kolom (`/students`, `/forms/[id]/responses`, `NeedsActionInboxCard`), dibungkus `components/ui/table.tsx` dengan kolom identitas/nama jelas di sisi start.
   - Kanban board (`/complaints`) wajib menggunakan `overflow-x-auto` atau breakpoint `grid-cols-1 md:grid-cols-2 xl:grid-cols-4` (hindari `md:grid-cols-4` dengan `min-w-[260px]` yang menembus `768px`).
7. **Mobile Dialog & Drawer Ergonomics (`v2.1` Bottom Sheet Rule):**
   - **Mobile (`< sm` / `< 640px`) — Bottom Sheet Dominan:** Seluruh `DialogContent` secara default (`mobileStyle="sheet"`) tampil sebagai **Bottom Sheet** yang menempel rapi di tepi bawah (`rounded-t-3xl`, grabber handle di atas, `max-h-[92dvh]`, `overflow-y-auto`, animasi `slide-in-from-bottom`, serta safe-area `pb-[max(1.25rem,env(safe-area-inset-bottom))]`) agar mudah dijangkau ibu jari.
   - **Desktop (`sm+` / `>= 640px`) — Popup Tradisional Terpusat:** Dialog secara otomatis beralih menjadi popup modal terpusat (`rounded-card`, `max-h-[90dvh]`, animasi zoom lembut).
   - **Pengecualian Terpusat (`mobileStyle="center"`):** Hanya digunakan untuk konfirmasi destruktif (`ConfirmDialog`) dan peringatan kritis/pemblokir (`OutsideGeofenceDialog`) agar pengguna tidak sengaja menutup atau menekan aksi berisiko.
   - **Skala Ukuran Dialog Resmi (`DialogContent size`):** Dilarang menggunakan `max-w-*` ad-hoc; selalu pilih salah satu dari 5 token ukuran resmi berikut:
     - `size="sm"` (`sm:max-w-md` · `28rem` / `448px`): Konfirmasi (`ConfirmDialog`), peringatan singkat (`OutsideGeofenceDialog`), aksi 1-field (`RejectPermissionDialog`).
     - `size="md"` *(default)* (`sm:max-w-lg` · `32rem` / `512px`): Form standar & pembaruan data (`New/Edit Permission`, `UpdatePermissionDialog`, `AddStaffDialog`).
     - `size="lg"` (`sm:max-w-xl` · `36rem` / `576px`): Detail item & pengaturan bertab (`PermissionDetailDialog`, `PermissionSettingsDialog`, `NewTicketDialog`).
     - `size="xl"` (`sm:max-w-3xl` · `48rem` / `768px`): Pengelola tabel/kategori & pratinjau cetak (`CategoryManagerModal`, `PrintSettingsDialog`).
     - `size="2xl"` (`sm:max-w-[58rem]` · `928px`): Workspace dua kolom (`TicketDetailModal`).
   - Drawer navigasi (`Sheet`) dan sticky action bar bawah wajib menambahkan padding aman `pb-[max(1rem,env(safe-area-inset-bottom))]`.

---

## 4. Component Architecture & Usage Contracts

### 4.1 Core UI Primitives (`components/ui/`)

| Komponen | Aturan & Standar `v2` |
|---|---|
| `Button` | Gunakan untuk **semua** aksi klik (dilarang raw `<button>` untuk CTA/toolbar). **Default global wajib `rounded-full` (`shape="pill"`)** untuk seluruh tombol aksi di aplikasi — termasuk di dalam `Dialog`, `ConfirmDialog`, `Sheet`, `Alert`, `ErrorState`, `EmptyState`, dan footer form (`min-h-10 sm:h-9 px-4`, primary/modal CTAs memakai `w-full sm:w-auto` di mobile; varian `pillPrimary` / `pillSecondary` untuk CTA halaman `text-xs font-semibold`; `destructive` memakai palet `rose-600`). Gunakan opt-out eksplisit `shape="rounded"` (`rounded-lg`) **hanya** untuk kontrol yang bertindak sebagai trigger field input form (`DatePicker`, `Combobox`). Tombol ikon-only minimal `h-10 w-10 sm:h-9 sm:w-9` dengan `aria-label` terlokalisasi. Saat submit/async, tampilkan `<Loader2 className="h-3.5 w-3.5 animate-spin"/>` + `disabled`. |
| `Input` / `Textarea` / `Select` | Wajib `text-base sm:text-sm min-h-10 sm:h-9` (`16px` di mobile untuk mencegah iOS Safari auto-zoom saat fokus dan memenuhi target sentuh minimal `40px`, turun ke `14px` / `36px` pada `sm:` ke atas). |
| `Card` | Permukaan utama `v2`: `rounded-[20px] border border-border bg-white shadow-card` dengan padding `p-4 sm:p-6`. |
| `Tabs` | Tambahkan `variant="pill"` (default untuk Hub & filter halaman): track `inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-slate-100 p-[3px]` (opsional `snap-x`), trigger aktif `bg-white font-semibold text-slate-900 shadow-xs rounded-full h-9 sm:h-7 px-3 text-xs`. Wajib meneruskan `dir={dir ?? i18n?.dir}`. |
| `Alert` | Tambahkan varian slim `v2` (`rounded-2xl px-4 py-3 text-xs`) untuk banner kontekstual (rose untuk missing docs/blocking, amber untuk expiring/warning). |
| `Dialog` & `Sheet` | Wajib untuk semua modal, form pop-up, dan drawer (dilarang membuat overlay `fixed inset-0` custom). `DialogContent` menggunakan `mobileStyle="sheet"` secara default (Bottom Sheet `rounded-t-3xl` + grabber di `< sm`, popup terpusat `rounded-card` di `sm+`) dan `mobileStyle="center"` khusus untuk `ConfirmDialog` & alert kritis. Gunakan prop `size` resmi (`"sm"` / `"md"` / `"lg"` / `"xl"` / `"2xl"`) daripada `max-w-*` ad-hoc. Tombol tutup `✕` memakai kontras gelap (`text-slate-700 hover:text-slate-950 stroke-[2.2]`). Wajib selalu menyertakan `<DialogDescription>` (untuk konten JSX non-string gunakan `<DialogDescription asChild><div className="...">{node}</div></DialogDescription>` agar patuh Radix `Slot`). Footer wajib memakai `flex flex-col-reverse gap-2 sm:flex-row sm:justify-end` (dilarang `sm:space-x-2`). |
| `DropdownMenu` & `Select` | Wajib meneruskan `dir={i18n?.dir}` dan hanya memakai logical spacing (`ps-*`, `pe-*`, `start-*`, `end-*`, `ms-auto`). Indikator centang di `SelectItem` berada di `end-2`, bukan `right-2`. |
| `PasswordInput` | Wajib dipakai untuk semua field password (termasuk pembuatan/reset akun di `/students` dan `/staff`), mewarisi `text-base sm:text-sm min-h-10 sm:h-9`. `aria-label` tombol toggle wajib menggunakan `t(...)`. |
| `Table` (`components/ui/table.tsx` — **Wajib dibuat di P0**) | Wrapper tunggal untuk data table di layar: otomatis `overflow-x-auto`, header `bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500`, cell `px-4 py-3 text-sm text-slate-700`, row hover `hover:bg-slate-50/60`, border `border-b border-slate-100`. Wajib dipasangkan dengan Mobile Stacked Card (`md:hidden`) untuk semua daftar mahasiswa & tabel admin ≤5 kolom. |

### 4.2 Shared Composition Components (`components/shared/`)

| Komponen | Status | Kontrak Pemakaian |
|---|---|---|
| `ConfirmDialog.tsx` | **Ada** | Wajib untuk **semua** aksi destruktif/pembatalan (hapus akun, hapus kategori, hapus pengumuman, batal izin/dokumen). **Dilarang keras** memakai `window.confirm()`, `window.prompt()`, atau dialog cancel kustom. |
| `FileUpload.tsx` & `FilePreview.tsx` | **Ada** | Standar tunggal upload & pratinjau lampiran. Perbaiki teks error hardcoded di `FilePreview.tsx:149` dan `text-left` di `:220`. |
| `PrintSettingsDialog.tsx` | **Ada** | Standar tunggal pengaturan kop surat & tanda tangan cetak untuk `/students`, `/documents`, dan `/forms`. Seluruh duplikasi print settings di `/documents` wajib dihapus dan diganti dengan komponen ini. |
| `RichTextContent.tsx` | **Ada** | Standar tunggal rendering teks berformat (announcements & dashboard). |
| `PageSkeleton.tsx` | **Ada (perlu selaras v2)** | Selaraskan container ke `mx-auto max-w-[1200px] space-y-5` dan heading skeleton ke skala `text-[22px] sm:text-[26px]` + card `rounded-[20px]`. |
| `PageHeader.tsx` | **Baru (P0)** | Props: `title`, `subtitle?`, `backHref?`, `actions?`, `meta?`. Merender layout header `v2` (`flex flex-wrap items-center justify-between gap-3`, `h1 text-[22px] sm:text-[26px] font-bold tracking-tight text-slate-900`). |
| `StatusBadge.tsx` | **Baru (P0)** | Peta warna terpusat untuk seluruh status (`pending`, `approved`, `rejected`, `in_progress`, `resolved`, `active`, `closed`, `expired`, `urgent`, `low`/`medium`/`high`, peran staff, tipe residensi). Gaya pill `rounded-full px-2.5 py-0.5 text-[11px] font-semibold border`. |
| `KpiCard.tsx` | **Baru (P0)** | Ekstraksi pola KPI Card `v2` (`rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card hover:-translate-y-0.5`, icon chip `h-10 w-10 rounded-full`, angka `text-[28px] sm:text-[34px] tabular-nums`, plus opsional varian `gradient`). |
| `EmptyState.tsx` | **Baru (P0)** | Standar `v2`: `rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/50 py-10 px-4 text-center` dengan ikon `h-10 w-10 rounded-full bg-white shadow-xs`, judul `text-sm font-semibold text-slate-900`, deskripsi `text-xs text-slate-500`, dan opsional CTA pill. |
| `ErrorState.tsx` | **Baru (P0)** | Standar `v2`: `rounded-2xl border border-rose-200 bg-rose-50/80 p-5 text-center` dengan pesan error terlokalisasi + tombol `Retry` (`Button` pill sekunder). Wajib dipakai di setiap halaman pada kegagalan initial fetch. |

### 4.3 Iconography Rules (`lucide-react`)
- **CTA Pill & Inline Action:** `h-3.5 w-3.5`
- **Standard Button, Alert & Nav Item:** `h-4 w-4`
- **KPI Icon Chip (dalam lingkaran `h-10 w-10`):** `h-[18px] w-[18px]`
- **Empty / Error State Icon:** `h-5 w-5` (dalam lingkaran `h-10 w-10`)
- **Loading Spinner:** Selalu `Loader2` dengan `animate-spin`.

---

## 5. Bilingual (EN/AR) & RTL-First Standards

### 5.1 CSS Logical Properties (Mandatory Mapping)

| Dilarang (Physical) | Wajib (Logical) | Catatan |
|---|---|---|
| `ml-*` / `mr-*` | `ms-*` / `me-*` | Margin inline start/end |
| `pl-*` / `pr-*` | `ps-*` / `pe-*` | Padding inline start/end |
| `left-*` / `right-*` | `start-*` / `end-*` | Positioning absolut/fixed |
| `text-left` / `text-right` | `text-start` / `text-end` | Alignment teks |
| `border-l` / `border-r` | `border-s` / `border-e` | Border sisi inline |
| `rounded-l-*` / `rounded-r-*` | `rounded-s-*` / `rounded-e-*` | Radius sudut inline |
| `space-x-*` / `space-x-reverse` | `gap-*` (dalam `flex`) | Lebih aman di LTR & RTL tanpa `rtl:space-x-reverse` |

**Pengecualian Sah (Hanya 3 Kasus):**
1. Radix positioning & animasi berbasis sisi (`left-[50%]`, `data-[side=left/right]:slide-in-from-*`, `Sheet side="left" | "right"`).
2. Kop surat cetak bilingual tetap (sisi Arab kanan / Inggris kiri dengan isolasi `dir="rtl"` dan `dir="ltr"` eksplisit).
3. Konten intrinsik LTR yang dibungkus `dir="ltr"`.

### 5.2 Mandatory `dir="ltr"` Data Types
Seluruh nilai dan field `<Input>` untuk data berikut **wajib** diberi `dir="ltr"` (dan `text-start` pada input agar sejajar konteks, atau `inline-block` saat berada di dalam kalimat Arab):
- NIM / Student ID, nomor Iqomah, nomor Paspor
- Nomor telepon / WhatsApp (`+966...`)
- Alamat email & URL / tautan form publik
- Kode tiket (`TKT-...`), kode bandara IATA (`HAS`, `JED`, `CGK`)
- Koordinat GPS (`lat, lng`) & metrik jarak (`150 m`)
- Tanggal ISO (`YYYY-MM-DD`) dan input `type="number"` / `type="date"` / `type="datetime-local"` / `type="tel"` / `type="email"`

### 5.3 Directional Icons & Arrows
- Ikon yang menyiratkan arah baca/navigasi (`ArrowLeft`, `ArrowRight`, `ArrowUpRight`, `ChevronRight`, `ChevronLeft`, `ExternalLink`, `Send`, `LogIn`, `LogOut`) **wajib** diberi kelas `rtl-flip` (atau `rtl:rotate-180` pada ikon horizontal murni).
- **Dilarang** menuliskan karakter panah literal `→` atau `←` di dalam string JSX/translasi; gunakan komponen ikon `ArrowRight` dengan `rtl-flip`.

### 5.4 i18n Hygiene (`i18n/translations.ts`)
- **Zero Hardcoded Strings:** Seluruh label UI, judul kolom, placeholder, `aria-label`, `title`, pesan error, empty state, dan label `sr-only` wajib melalui `t("...")` dari `I18nContext`.
- **Zero Non-EN/AR Leaks:** Bahasa aplikasi hanya Inggris (`en`) dan Arab (`ar`). Dilarang meninggalkan teks Bahasa Indonesia atau placeholder sementara di JSX.
- **Retire Inline Ternaries:** Hindari pola `lang === "ar" ? "..." : "..."` untuk teks statis baru; pindahkan ke `i18n/translations.ts` secara bertahap saat menyentuh modul terkait.

---

## 6. Print & Export Standards (`@media print`)

1. **Static Print Root Pattern:** Konten cetak A4 (daftar mahasiswa, laporan form, dossier dokumen) wajib menggunakan container statis `#<module>-print-root` yang didaftarkan di `app/globals.css` (`@media print`) dengan `thead { display: table-header-group; }` dan `tr { break-inside: avoid; }`. **Dilarang** membungkus dokumen cetak multi-halaman di dalam `fixed inset-0` (memutus paginasi).
2. **Single Print Settings Source:** Seluruh pengaturan kop surat, logo, dan tanda tangan cetak wajib memakai `components/shared/PrintSettingsDialog.tsx`.
3. **Bilingual Letterhead Isolation:** Pada blok kop surat resmi (Arab di kanan, Inggris di kiri), selalu pasang atribut eksplisit `dir="rtl"` pada blok Arab dan `dir="ltr"` pada blok Inggris agar tidak terbalik saat pengguna mencetak dari UI berbahasa Inggris.

---

## 7. Accessibility (A11y) Minimum Bar

1. **Heading Hierarchy:** Setiap route wajib memiliki tepat **satu `h1` yang terlihat** di mobile maupun desktop (termasuk `/login` pada viewport `< lg`).
2. **Interactive Controls:** Setiap tombol ikon-only wajib memiliki `aria-label` terlokalisasi. Dilarang menaruh `<button>` di dalam `<button>` atau elemen klik bersarang tanpa `e.stopPropagation()`.
3. **Radix Compliance:** Semua `<DialogContent>` wajib menyertakan `<DialogTitle>` dan `<DialogDescription>` (minimal `className="sr-only"` jika visual tidak memerlukan subteks) untuk menghindari peringatan a11y & error Radix `Slot`.
4. **Form Controls:** Input readonly menggunakan `disabled` / `readOnly`, bukan no-op `onChange={() => {}}`.

---

## 8. Engineering Workflow & PR Verification Gate

### 8.1 Branch Naming Convention (Selalu dari `main` terbaru)
- Dokumentasi desain: `docs/design-system`
- Fondasi & redesign modul: `feat/ui-<nama-modul>` (mis. `feat/ui-foundation`, `feat/ui-forms-alignment`)
- Perbaikan visual/RTL spesifik: `fix/ui-<nama-masalah>`
- **Dilarang** commit langsung ke `main`.

### 8.2 Mandatory Verification Gate (Wajib Lulus Sebelum PR)
```bash
npm run typecheck   # 0 errors
npm run lint        # 0 errors, jangan tambah warning baru
npm run build       # exit 0
```

### 8.3 Visual QA Checklist (4 Kombinasi Wajib)
Sebelum merge setiap PR UI, uji halaman terdampak pada keempat kondisi berikut:
- [ ] **Desktop (≥1280px) — Arab (RTL):** Navigasi, jarak ikon, dropdown/select checkmark, tabel, modal, dan `dir="ltr"` pada angka/ID.
- [ ] **Desktop (≥1280px) — Inggris (LTR):** Simetri header, badge, form, dan tidak ada teks Arab tertinggal.
- [ ] **Mobile (`375px`) — Arab (RTL) & Inggris (LTR):** Nol horizontal overflow pada halaman, `PageHeader` wrap rapi, `TabsList` scrollable, tabel padat punya `overflow-x-auto`.
- [ ] **No iOS Zoom & Touch Ergonomics:** Input/Select/Textarea menggunakan `16px` (`text-base`) di mobile; seluruh tombol & tab minimal `40px` (`min-h-10`); `Dialog` tidak terpotong oleh keyboard virtual (`max-h-[90dvh]`).
- [ ] **Above-the-Fold & Card Fallback:** KPI grid ringkas (`grid-cols-2` / Hero `col-span-2`), dan list non-dense beralih ke Stacked Card di `< md`.
- [ ] **States & Print (jika relevan):** Loading skeleton, Error + Retry, Empty state, dan Print Preview A4 multi-halaman.
