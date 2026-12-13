# Tetesin — checklist peluncuran

Jangan menganggap fitur siap hanya karena sudah ada di kode. Validasi di staging sebelum merge dan deploy.

## P0: sebelum pilot publik
- [ ] CI lulus: typecheck, lint, unit test, build, database test.
- [ ] Jalankan E2E empat peran di Supabase lokal; jangan gunakan data produksi.
- [ ] Validasi seluruh migrasi dan backup; lakukan simulasi pemulihan.
- [ ] Uji RLS lintas akun/peran, replay transaksi, konkurensi pencairan, bukti foto, dan batas setoran.
- [ ] Verifikasi Google OAuth, domain HTTPS, rate limit OTP, dan jadwal kedaluwarsa tiket.
- [ ] Tinjau privasi, syarat, retensi data, dan kontak pengaduan bersama pemilik usaha/ahli hukum.
- [ ] Siapkan monitoring error tanpa mengirim token, nomor HP, lokasi atau data pembayaran.
- [ ] Uji CSP report-only pada login, peta, QR, dan WebGL sebelum enforcement.
- [ ] Rekonsiliasi pembayaran manual dan tetapkan prosedur sengketa serta SLA yang realistis.

## P1: pengalaman pengguna
- [ ] Uji mobile, keyboard, pembaca layar, reduced motion, dan jaringan lambat.
- [ ] PWA: ikon, manifest, instalasi; jangan cache halaman akun, saldo, tiket atau API privat.
- [ ] Dashboard dampak: gunakan liter aktual; faktor emisi hanya jika metodologi terverifikasi.
- [ ] Notifikasi dengan persetujuan pengguna; jangan kirim data sensitif.
- [ ] Penggabungan identitas: verifikasi kepemilikan kedua akun dan rekonsiliasi ledger secara atomik.

## P2: pertumbuhan
- [ ] Pickup B2B: cakupan, minimum volume, jadwal, kapasitas, dan biaya.
- [ ] Referral/gamification: hadiah hanya untuk setoran terverifikasi, cegah akun ganda.
- [ ] Traceability: bukti serah terima hingga pengolah, bukan klaim tanpa bukti.
- [ ] Payout otomatis: pilih penyedia, verifikasi aturan, gunakan webhook bertanda tangan, idempotensi dan rekonsiliasi.
- [ ] Analitik operasional dengan akses berbasis peran dan agregasi data.

## Dependensi eksternal
Akun dan konfigurasi Supabase, Vercel, OAuth, penyedia notifikasi/pembayaran, kebijakan bisnis, serta persetujuan hukum harus diverifikasi oleh pemilik. Jangan memasukkan secret ke Git atau mengaktifkan integrasi berbayar tanpa persetujuan.
