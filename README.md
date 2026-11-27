# Catatan Kegiatan & Dokumentasi

Aplikasi web untuk mencatat kegiatan kerja harian beserta link dokumentasinya (Google Drive, Google Foto, atau tautan lainnya), dilengkapi pencarian, filter per tahun/kategori, pengelompokan bulanan, edit langsung di tabel, dan ekspor ke CSV/Google Sheets untuk rekap laporan akhir tahun.

## 1. Membuat Project Supabase

1. Buka [Supabase Dashboard](https://supabase.com/dashboard) dan login.
2. Klik **New project**, pilih organisasi, isi nama project (misalnya `catatan-kegiatan`), buat database password, pilih region terdekat (misalnya **Southeast Asia (Singapore)**), lalu klik **Create new project**.
3. Tunggu beberapa saat hingga project selesai dibuat.
4. Buka **Project Settings → API** (atau **Data API / API Keys**):
   - Salin **Project URL** (`https://xxxx.supabase.co`) untuk `VITE_SUPABASE_URL`.
   - Salin **anon / public key** untuk `VITE_SUPABASE_ANON_KEY`.
   - **Penting:** Jangan pernah menaruh `service_role` key di aplikasi frontend.

## 2. Menjalankan Migrasi Database

1. Di Supabase Dashboard, buka menu **SQL Editor → New query**.
2. Salin seluruh isi file `supabase/migrations/20261126000001_create_kegiatan.sql`.
3. Tempel ke editor dan klik **Run** (atau gunakan Supabase CLI `supabase db push` jika memakai CLI).
4. Pastikan tabel `public.kegiatan` sudah muncul di menu **Table Editor**, status **RLS Enabled** aktif, dan hak akses `GRANT ... TO authenticated` di bagian akhir file migrasi ikut dijalankan.

## 3. Menonaktifkan Pendaftaran Publik & Konfirmasi Email

Karena aplikasi ini tidak memakai halaman pendaftaran publik dan menggunakan format email internal `{username}@kegiatan.local`:

1. Di Supabase Dashboard, buka **Authentication → Sign In / Providers** (atau **Authentication → Configuration → Sign In / Up**).
2. Pada bagian **User Signups**, matikan toggle **Allow new users to sign up** / **Enable email signups**, lalu simpan.
3. Pada bagian **Email** provider, pastikan toggle **Enable Email provider** tetap **AKTIF** agar user tetap bisa masuk, dan matikan **Confirm email** (karena domain `@kegiatan.local` adalah alamat internal yang tidak menerima email sungguhan).

## 4. Membuat User Pertama

1. Buka **Authentication → Users** di Supabase Dashboard.
2. Klik **Add user → Create new user**.
3. Masukkan email dengan format `{username_lowercase}@kegiatan.local`, contoh:
   - Username `budi.santoso` → Email: `budi.santoso@kegiatan.local`
   - Username `ani_staff` → Email: `ani_staff@kegiatan.local`
4. Masukkan password minimal **8 karakter**.
5. Pastikan opsi **Auto Confirm User** dicentang/aktif.
6. Klik **Create user**. Pengguna kini dapat login di aplikasi cukup dengan mengetikkan username (`budi.santoso`) dan password tersebut.

## 5. Mengisi Environment Variable & Menjalankan Lokal

1. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
2. Isi nilai `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` pada file `.env`.
3. Jalankan aplikasi:
   ```bash
   npm install
   npm run dev
   ```

## 6. Cara Deploy (Vercel atau Netlify)

### Deploy ke Vercel
1. Hubungkan repositori Git Anda ke [Vercel](https://vercel.com/new).
2. Framework preset: **Vite** (`Build Command`: `npm run build`, `Output Directory`: `dist`).
3. Tambahkan **Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Klik **Deploy**.

### Deploy ke Netlify
1. Hubungkan repositori Git Anda ke [Netlify](https://app.netlify.com/).
2. Atur **Build command**: `npm run build`, **Publish directory**: `dist`.
3. Di **Site configuration → Environment variables**, tambahkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
4. Klik **Deploy site**.
