# Tetesin

Setetes jelantah, jadi poin. Tetesin menghubungkan siapa saja yang punya minyak goreng bekas (rumah tangga, anak kos, usaha kuliner), tempat yang jadi drop point (warung, bank sampah, masjid, pos RT, laundry), dan pengepul yang membeli jelantah untuk biodiesel.

## Isi repo

| Bagian | Isi |
| --- | --- |
| `src/` | Aplikasi Next.js 16 (App Router): landing page 3D, masuk dengan Google atau OTP SMS, tema terang/gelap, Bahasa Indonesia/English, dan aplikasi per peran |
| `supabase/migrations/` | Skema database, aturan keamanan (RLS), dan semua fungsi bisnis |
| `supabase/tests/` | Uji aturan bisnis langsung di Postgres |
| `e2e/` | Uji alur lengkap di browser (Playwright) |
| `prototype/` | Prototipe hackathon satu file, datanya simulasi di browser |

## Cara kerja

- **Pengguna** (semua orang yang mendaftar, tanpa memilih jenis pengguna; di database tetap bernilai `kos`) masuk dengan akun Google atau nomor HP, menandai lokasinya (rumah, kos, atau tempat usaha), memilih drop point terdekat, membuat tiket setor (kode `TS-XXXXXX` + QR), lalu mencairkan poin.
- **Mitra** mendaftarkan warungnya. Setelah admin menyetujui, perannya otomatis jadi mitra. Mitra menimbang, memindai QR atau mengetik kode, lalu menerima atau menolak setoran. Mitra dapat bagian poin per liter.
- **Pengepul** mengajukan diri dari halaman Profil, lalu admin menyetujuinya. Pengepul melihat drop point dari jerigen paling penuh dan mencatat liter yang diangkut.
- **Admin** punya antrean persetujuan di `/admin`: drop point baru, pencairan poin, calon pengepul, dan tiket setoran lewat waktu. Setiap penolakan wajib diberi alasan yang dilihat pengguna, dan setiap tindakan admin tercatat di tab Riwayat (tabel `admin_log`). Admin juga mengubah peran, mengoreksi poin, dan mengatur harga.

Keamanan ada di database, bukan di tampilan:

- Semua penulisan penting (setoran, verifikasi, poin, pencairan, jemput, peran) hanya lewat fungsi `security definer` yang memeriksa siapa pemanggilnya.
- Poin disimpan sebagai buku besar (`points_ledger`) yang hanya bisa ditambah, dan saldo dihitung dari jumlahnya.
- Pengguna tidak bisa mengubah peran atau nomor HP sendiri, memverifikasi setorannya sendiri, menyetor ke drop point miliknya, atau melewati batas liter per hari dan jumlah tiket menunggu.

## Menjalankan untuk produksi

### 1. Supabase

1. Buat proyek di [supabase.com](https://supabase.com) (region Singapura paling dekat).
2. Gunakan Supabase CLI (`supabase link` lalu `supabase db push`) untuk menerapkan semua migrasi berurutan. Untuk instalasi baru melalui SQL Editor, jalankan setiap berkas di `supabase/migrations/` sesuai urutan nama: init, admin, antifraud, public_stats, dan migrasi berikutnya. Jangan menjalankan ulang migrasi secara manual tanpa memeriksa riwayat dan backup.
3. Masuk dengan Google: ikuti bagian [Masuk dengan Google](#masuk-dengan-google) di bawah.
4. **Authentication > URL Configuration**: isi Site URL dengan `https://www.tetesin.cv`, lalu tambahkan Redirect URLs `https://www.tetesin.cv/auth/callback` dan `http://localhost:3000/auth/callback`.
   - Masuk dengan nomor HP tidak wajib. Kalau mau dipakai: **Authentication > Sign In / Providers > Phone**, aktifkan, pilih penyedia SMS (Twilio, MessageBird, Vonage, atau Textlocal) dan isi kuncinya, panjang OTP 6. Kalau tidak dipakai, isi `NEXT_PUBLIC_PHONE_LOGIN=off` di Vercel supaya formulir nomor HP disembunyikan.
5. Jadwalkan kedaluwarsa tiket (Database > Extensions > aktifkan `pg_cron`), lalu jalankan di SQL Editor:
   ```sql
   select cron.schedule('kedaluwarsa-tiket', '*/30 * * * *', 'select public.expire_old_deposits()');
   ```
6. Jadikan akunmu admin pertama. Masuk dulu ke situs, lalu jalankan salah satu (sesuai cara masukmu):
   ```sql
   do $$ begin
     perform set_config('tetesin.bypass', 'on', true);
     -- masuk dengan Google:
     update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'kamu@gmail.com');
     -- atau masuk dengan nomor HP (format 62...):
     -- update public.profiles set role = 'admin' where phone = '6281234567890';
   end $$;
   ```
   Peran memang dikunci, bahkan dari SQL Editor, kecuali dengan baris `set_config` di atas.

### 2. Vercel dan domain tetesin.cv

1. Buka [vercel.com/new](https://vercel.com/new), impor repo `S4annn/tetesin` (branch `main`). Framework Next.js terdeteksi otomatis, tidak perlu mengubah pengaturan build.
2. Sebelum klik Deploy, isi Environment Variables (kunci ada di Supabase > Project Settings > API Keys):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (rahasia, untuk fitur hapus akun)
   - `NEXT_PUBLIC_CONTACT_EMAIL`
   - `NEXT_PUBLIC_SITE_URL` tidak wajib: kalau kosong, situs memakai `https://www.tetesin.cv`.
   - `NEXT_PUBLIC_PHONE_LOGIN=off` tidak wajib: menyembunyikan masuk dengan nomor HP (misalnya kalau belum ada penyedia SMS).
   - `NEXT_PUBLIC_GOOGLE_LOGIN=off` tidak wajib: menyembunyikan tombol Google.
3. Deploy. Setiap push ke `main` akan dideploy ulang otomatis.
4. Project > Settings > Domains: `tetesin.cv` dan `www.tetesin.cv` (sudah terpasang; `tetesin.cv` dialihkan ke `www`). `vercel.json` memastikan proyek dibangun sebagai Next.js di region Singapura.
5. Di tempat kamu membeli domain, isi DNS persis seperti yang ditampilkan Vercel. Biasanya:
   - `A` untuk `@` ke `76.76.21.21`
   - `CNAME` untuk `www` ke `cname.vercel-dns.com`

   Sertifikat HTTPS dibuat otomatis setelah DNS tersambung (bisa beberapa menit sampai beberapa jam).
6. Di Supabase > Authentication > URL Configuration, isi Site URL dengan `https://www.tetesin.cv`.

Kalau kunci Supabase belum diisi, situs tetap bisa dideploy: landing page tampil dengan harga contoh, dan halaman masuk menjelaskan bahwa server belum tersambung. Setelah kunci diisi, klik Redeploy di Vercel.

### Masuk dengan Google

Tombol "Masuk dengan Google" memakai Supabase Auth. Akun Google dan akun nomor HP adalah dua akun terpisah, walaupun milik orang yang sama.

1. Supabase > **Authentication > Sign In / Providers > Google**: aktifkan, lalu salin **Callback URL** yang tampil (bentuknya `https://<ref-proyek>.supabase.co/auth/v1/callback`). Biarkan halaman ini terbuka.
2. [Google Cloud Console](https://console.cloud.google.com): buat atau pilih proyek.
   - **APIs & Services > OAuth consent screen** (di konsol baru: **Google Auth Platform**): isi nama aplikasi Tetesin, email dukungan, dan domain `tetesin.cv`. Scope cukup `email`, `profile`, `openid`.
   - **Clients** (atau **Credentials > Create credentials > OAuth client ID**): tipe **Web application**.
     - Authorized JavaScript origins: `https://www.tetesin.cv` dan `http://localhost:3000`
     - Authorized redirect URIs: Callback URL dari Supabase di langkah 1
   - Simpan, lalu salin Client ID dan Client Secret.
3. Kembali ke Supabase, tempel Client ID dan Client Secret di pengaturan Google, lalu Save.
4. Pastikan Redirect URLs di **Authentication > URL Configuration** sudah berisi `https://www.tetesin.cv/auth/callback` (langkah Supabase nomor 4).
5. Selama aplikasi di Google masih berstatus **Testing**, hanya email yang didaftarkan sebagai test user yang bisa masuk. Klik **Publish app** di layar consent kalau sudah siap dipakai umum.

Alurnya: tombol mengarah ke Google, Google kembali ke Supabase, lalu Supabase mengarahkan ke `/auth/callback` di situs ini. Pengguna baru diminta mengisi nama panggilan (diisi otomatis dari nama Google).

### 3. Sebelum dibuka untuk umum

- Halaman `/privasi` dan `/syarat` masih **draf**. Minta ahli hukum meninjaunya (UU 27/2022 tentang Pelindungan Data Pribadi).
- Pencairan poin dibayar manual oleh admin. Kalau volume besar dan ingin otomatis lewat penyedia pembayaran, cek dulu aturan Bank Indonesia soal uang elektronik dan program loyalitas.
- Ubin peta memakai server OpenStreetMap, yang punya [batas pemakaian](https://operations.osmfoundation.org/policies/tiles/). Untuk ribuan pengguna aktif, pakai penyedia ubin berbayar (MapTiler, Stadia, dan sejenisnya) dengan mengganti URL di `src/components/map/LeafletMap.tsx`.
- Kalau masuk dengan nomor HP dipakai, atur batas kirim SMS di Supabase (Authentication > Rate Limits) supaya biaya SMS tidak bisa disalahgunakan.

## Pengembangan lokal

```bash
npm install
cp .env.example .env.local   # isi dengan kunci proyek Supabase (atau Supabase lokal)
npm run dev
```

Tanpa kunci Supabase, landing page tetap tampil dengan harga contoh, dan halaman masuk menjelaskan bahwa server belum tersambung.

## Pengujian

| Perintah | Isi |
| --- | --- |
| `npm run typecheck`, `npm run lint` | TypeScript dan ESLint |
| `npm test` | Rumus poin dan format nomor HP (Vitest) |
| `npm run test:db` | Migrasi + 25 skenario aturan bisnis di Postgres kosong. Butuh `psql`; atur `PGHOST`, `PGPORT`, `PGUSER` |
| `npm run test:e2e` | 73 pemeriksaan alur di browser untuk keempat peran |

### Uji end-to-end

`e2e/flow.mjs` butuh Supabase lokal (misalnya `supabase start` dari Supabase CLI) dengan migrasi terpasang dan nomor uji OTP berikut, semuanya berkode `123456`:

```
6281200000001, 6281200000002, 6281200000003, 6281200000004
```

Di Supabase CLI, isi bagian `[auth.sms.test_otp]` di `supabase/config.toml`. Lalu:

```bash
npm i -D playwright
npm run build && npm start &
ALLOW_E2E_RESET=yes BASE_URL=http://localhost:3000 DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run test:e2e
```

Skrip ini **mengosongkan semua data** di database tersebut (`e2e/reset.sql`). Jangan arahkan ke database produksi.

## Kesiapan produksi

Lihat [checklist peluncuran](docs/production-readiness.md). CI menjalankan pemeriksaan aplikasi dan database terisolasi pada pull request. Manifest web app disediakan tanpa cache offline data pribadi. E2E tetap harus dijalankan di lingkungan lokal.
