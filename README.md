# Tetesin

Setetes jelantah, jadi poin. Tetesin menghubungkan anak kos yang punya minyak goreng bekas, warung atau laundry yang jadi drop point, dan pengepul yang membeli jelantah untuk biodiesel.

## Isi repo

| Bagian | Isi |
| --- | --- |
| `src/` | Aplikasi Next.js 16 (App Router): landing page 3D, masuk dengan OTP SMS, dan aplikasi per peran |
| `supabase/migrations/` | Skema database, aturan keamanan (RLS), dan semua fungsi bisnis |
| `supabase/tests/` | Uji aturan bisnis langsung di Postgres |
| `e2e/` | Uji alur lengkap di browser (Playwright) |
| `prototype/` | Prototipe hackathon satu file, datanya simulasi di browser |

## Cara kerja

- **Anak kos** masuk dengan nomor HP, menandai lokasi kos, memilih drop point terdekat, membuat tiket setor (kode `TS-XXXXXX` + QR), lalu mencairkan poin.
- **Mitra** mendaftarkan warungnya. Setelah admin menyetujui, perannya otomatis jadi mitra. Mitra menimbang, memindai QR atau mengetik kode, lalu menerima atau menolak setoran. Mitra dapat bagian poin per liter.
- **Pengepul** (peran diberikan admin) melihat drop point dari jerigen paling penuh dan mencatat liter yang diangkut.
- **Admin** menyetujui drop point, membayar pencairan secara manual, mengubah peran, mengoreksi poin, dan mengatur harga.

Keamanan ada di database, bukan di tampilan:

- Semua penulisan penting (setoran, verifikasi, poin, pencairan, jemput, peran) hanya lewat fungsi `security definer` yang memeriksa siapa pemanggilnya.
- Poin disimpan sebagai buku besar (`points_ledger`) yang hanya bisa ditambah, dan saldo dihitung dari jumlahnya.
- Pengguna tidak bisa mengubah peran atau nomor HP sendiri, memverifikasi setorannya sendiri, menyetor ke drop point miliknya, atau melewati batas liter per hari dan jumlah tiket menunggu.

## Menjalankan untuk produksi

### 1. Supabase

1. Buat proyek di [supabase.com](https://supabase.com) (region Singapura paling dekat).
2. Buka **SQL Editor**, tempel isi `supabase/migrations/20261211000000_init.sql`, lalu jalankan. Kalau memakai Supabase CLI: `supabase link` lalu `supabase db push`.
3. **Authentication > Sign In / Providers > Phone**: aktifkan, pilih penyedia SMS (Twilio, MessageBird, Vonage, atau Textlocal) dan isi kuncinya. Panjang OTP: 6. Tanpa penyedia SMS, kode tidak terkirim dan pengguna tidak bisa masuk.
4. **Authentication > URL Configuration**: isi Site URL dengan `https://www.tetesin.cv`.
5. Jadwalkan kedaluwarsa tiket (Database > Extensions > aktifkan `pg_cron`), lalu jalankan di SQL Editor:
   ```sql
   select cron.schedule('kedaluwarsa-tiket', '*/30 * * * *', 'select public.expire_old_deposits()');
   ```
6. Jadikan akunmu admin pertama. Masuk dulu ke situs dengan nomor HP-mu, lalu jalankan:
   ```sql
   do $$ begin
     perform set_config('tetesin.bypass', 'on', true);
     update public.profiles set role = 'admin' where phone = '6281234567890'; -- nomor HP-mu, format 62...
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
3. Deploy. Setiap push ke `main` akan dideploy ulang otomatis.
4. Project > Settings > Domains: `tetesin.cv` dan `www.tetesin.cv` (sudah terpasang; `tetesin.cv` dialihkan ke `www`). `vercel.json` memastikan proyek dibangun sebagai Next.js di region Singapura.
5. Di tempat kamu membeli domain, isi DNS persis seperti yang ditampilkan Vercel. Biasanya:
   - `A` untuk `@` ke `76.76.21.21`
   - `CNAME` untuk `www` ke `cname.vercel-dns.com`

   Sertifikat HTTPS dibuat otomatis setelah DNS tersambung (bisa beberapa menit sampai beberapa jam).
6. Di Supabase > Authentication > URL Configuration, isi Site URL dengan `https://www.tetesin.cv`.

Kalau kunci Supabase belum diisi, situs tetap bisa dideploy: landing page tampil dengan harga contoh, dan halaman masuk menjelaskan bahwa server belum tersambung. Setelah kunci diisi, klik Redeploy di Vercel.

### 3. Sebelum dibuka untuk umum

- Halaman `/privasi` dan `/syarat` masih **draf**. Minta ahli hukum meninjaunya (UU 27/2022 tentang Pelindungan Data Pribadi).
- Pencairan poin dibayar manual oleh admin. Kalau volume besar dan ingin otomatis lewat penyedia pembayaran, cek dulu aturan Bank Indonesia soal uang elektronik dan program loyalitas.
- Ubin peta memakai server OpenStreetMap, yang punya [batas pemakaian](https://operations.osmfoundation.org/policies/tiles/). Untuk ribuan pengguna aktif, pakai penyedia ubin berbayar (MapTiler, Stadia, dan sejenisnya) dengan mengganti URL di `src/components/map/LeafletMap.tsx`.
- Atur batas kirim SMS di Supabase (Authentication > Rate Limits) supaya biaya SMS tidak bisa disalahgunakan.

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
BASE_URL=http://localhost:3000 DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run test:e2e
```

Skrip ini **mengosongkan semua data** di database tersebut (`e2e/reset.sql`). Jangan arahkan ke database produksi.
