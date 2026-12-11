-- Uji aturan bisnis dan RLS. Jalankan lewat scripts/test-db.sh (Postgres lokal + supabase_stub.sql).
\set ON_ERROR_STOP on
\set QUIET on
\o /dev/null

create schema t;
grant usage on schema t to anon, authenticated;
-- Jalankan SQL dan pastikan gagal dengan pesan yang cocok.
create function t.fails(q text, pat text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'SEHARUSNYA GAGAL: %', q;
exception when others then
  if sqlerrm like 'SEHARUSNYA GAGAL%' then raise; end if;
  if sqlerrm !~* pat then raise exception 'Pesan salah untuk %: % (harap: %)', q, sqlerrm, pat; end if;
end $$;
create function t.eq(got anyelement, want anyelement, what text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'GAGAL %: dapat %, harap %', what, got, want; end if;
  raise notice 'ok  %', what;
end $$;
grant execute on all functions in schema t to anon, authenticated;

-- pengguna uji
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-00000000000a', '6281200000001'),  -- kos1
  ('00000000-0000-0000-0000-00000000000b', '6281200000002'),  -- kos2
  ('00000000-0000-0000-0000-00000000000c', '6281200000003'),  -- calon mitra
  ('00000000-0000-0000-0000-00000000000d', '6281200000004'),  -- pengepul
  ('00000000-0000-0000-0000-00000000000e', '6281200000005');  -- admin
select set_config('tetesin.bypass', 'on', false);
update public.profiles set role = 'pengepul' where id = '00000000-0000-0000-0000-00000000000d';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000e';
select set_config('tetesin.bypass', 'off', false);
select t.eq((select count(*)::int from public.profiles), 5, 'profil dibuat otomatis dari auth.users');

-- ===== calon mitra mendaftarkan drop point
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
insert into public.drop_points (name, address, hours, lat, lng, capacity_liters)
  values ('Warung Bu Sri', 'Gang Kos 1 No. 4', '07.00-21.00', -7.7700, 110.3770, 20);
select t.eq((select status::text from public.drop_points), 'menunggu', 'drop point baru berstatus menunggu');
select t.eq((select owner_id from public.drop_points), '00000000-0000-0000-0000-00000000000c'::uuid, 'pemilik = pendaftar');
select t.fails($$insert into public.drop_points (name, address, lat, lng, fill_liters) values ('Curang', 'x x x', 0, 0, 99)$$, 'permission denied');
select t.fails($$update public.drop_points set status = 'aktif'$$, 'permission denied');
select t.fails($$select public.set_drop_point_status((select id from public.drop_points), 'aktif')$$, 'Khusus admin');
reset role;

set role anon;
select set_config('request.jwt.claim.sub', '', false);
select t.eq((select count(*)::int from public.drop_points), 0, 'anon tidak melihat drop point yang belum aktif');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
select public.set_drop_point_status((select id from public.drop_points), 'aktif');
reset role;
select t.eq((select role::text from public.profiles where id = '00000000-0000-0000-0000-00000000000c'), 'mitra', 'pemilik otomatis jadi mitra');

set role anon;
select set_config('request.jwt.claim.sub', '', false);
select t.eq((select count(*)::int from public.nearest_drop_points(-7.7705, 110.3772)), 1, 'anon bisa cari drop point terdekat');
select t.eq((select distance_m from public.nearest_drop_points(-7.7705, 110.3772)) between 50 and 70, true, 'jarak dihitung dalam meter');
select t.fails($$select * from public.deposits$$, 'permission denied');
select t.fails($$select public.create_deposit((select id from public.drop_points), 1, 'A')$$, 'permission denied');
reset role;

-- ===== anak kos membuat setoran
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select set_config('t.code', (select code from public.create_deposit((select id from public.drop_points), 1.5, 'A')), false);
select t.eq(current_setting('t.code') ~ '^TS-[0-9A-F]{6}$', true, 'kode setoran berformat TS-XXXXXX');
select t.fails($$update public.deposits set status = 'diterima'$$, 'permission denied');
select t.fails($$insert into public.points_ledger (user_id, delta, reason) values (auth.uid(), 99999, 'setoran')$$, 'permission denied');
select t.fails($$select public.create_deposit((select id from public.drop_points), 25, 'A')$$, 'antara 0,1 dan 20');
select t.fails($$select public.create_deposit((select id from public.drop_points), 9, 'A')$$, 'Batas harian');
select t.fails($$update public.profiles set role = 'admin' where id = auth.uid()$$, 'tidak bisa diubah|permission denied');
update public.profiles set name = 'Dina', kos_lat = -7.771, kos_lng = 110.378 where id = auth.uid();
select t.eq((select name from public.profiles where id = auth.uid()), 'Dina', 'pengguna bisa ubah nama sendiri');
select t.eq((select count(*)::int from public.profiles), 1, 'pengguna hanya melihat profil sendiri');
select t.fails($$select public.verify_deposit(current_setting('t.code'), true, 1.5, 'A')$$, 'bukan untuk drop point kamu');
reset role;

-- kos lain tidak bisa melihat setoran kos1
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select t.eq((select count(*)::int from public.deposits), 0, 'kos lain tidak melihat setoran orang');
reset role;

-- ===== mitra memverifikasi (poin ditahan sampai jemput)
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select t.fails($$select public.create_deposit((select id from public.drop_points), 1, 'A')$$, 'milik sendiri');
select t.eq((select count(*)::int from public.deposits), 1, 'mitra melihat setoran di drop point miliknya');
select t.fails($$select public.verify_deposit(current_setting('t.code'), false, null, null, 'x')$$, 'alasan');
select t.fails($$select public.verify_deposit(current_setting('t.code'), true, 1.4, 'B')$$, 'Foto timbangan');
select t.fails($$select public.verify_deposit(current_setting('t.code'), true, 1.4, 'B', null, '00000000-0000-0000-0000-00000000000a/x.jpg')$$, 'Foto timbangan');
select t.fails($$select public.verify_deposit(current_setting('t.code'), true, 30, 'A', null, '00000000-0000-0000-0000-00000000000c/v1.jpg')$$, 'Jerigen penuh');
select t.eq((select points from public.verify_deposit(lower(current_setting('t.code')), true, 1.4, 'B', null, '00000000-0000-0000-0000-00000000000c/v1.jpg')), 548,
  'poin = 1,4 L x 7000 x 70% x 0,8 / 10');
select t.fails($$select public.verify_deposit(current_setting('t.code'), true, 1.4, 'B', null, '00000000-0000-0000-0000-00000000000c/v2.jpg')$$, 'sudah diterima');
select t.eq(public.my_balance(), 0, 'bagian mitra belum masuk saldo sebelum dijemput');
select t.eq((public.my_wallet()->>'pending')::int, 117, 'bagian mitra 15% tertahan');
select t.eq((select fill_liters from public.drop_points), 1.4::numeric, 'isi jerigen bertambah');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.eq(public.my_balance(), 0, 'poin penyetor tertahan sebelum dijemput');
select t.eq((public.my_wallet()->>'pending')::int, 548, 'dompet menunjukkan poin tertahan');
select t.eq((select points_state from public.deposits where code = current_setting('t.code')), 'tertahan', 'status poin tertahan');
select t.fails($$select public.record_pickup((select id from public.drop_points), 1)$$, 'Hanya pengepul');
reset role;

-- ===== pengepul menjemput: berat cocok, poin cair
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
select t.fails($$select public.create_deposit((select id from public.drop_points), 1, 'A')$$, 'pengepul tidak bisa membuat setoran');
select t.fails($$select public.verify_deposit(current_setting('t.code'), true, 1.4, 'A', null, '00000000-0000-0000-0000-00000000000d/p.jpg')$$, 'pengepul tidak bisa memverifikasi');
select t.fails($$select public.record_pickup((select id from public.drop_points), 1.4, 'Jemput sore')$$, 'Foto timbangan');
select t.fails($$select public.record_pickup((select id from public.drop_points), 1.4, 'x', '00000000-0000-0000-0000-00000000000c/v1.jpg')$$, 'Foto timbangan');
select t.eq((select status from public.record_pickup((select id from public.drop_points), 1.4, 'Jemput sore', '00000000-0000-0000-0000-00000000000d/p1.jpg')), 'cocok', 'berat jemput cocok');
select t.eq((select fill_liters from public.drop_points), 0::numeric, 'jerigen kosong lagi setelah dijemput');
select t.fails($$select public.record_pickup((select id from public.drop_points), 1, 'x', '00000000-0000-0000-0000-00000000000d/p2.jpg')$$, 'masih kosong');
select t.fails($$update public.drop_points set fill_liters = 0$$, 'permission denied');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select t.eq(public.my_balance(), 117, 'bagian mitra cair setelah jemput cocok');
reset role;

-- ===== saldo, masa tunggu, dan pencairan
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.eq(public.my_balance(), 548, 'saldo kos1 setelah jemput');
select t.eq((public.my_wallet()->>'available')::int, 0, 'poin baru cair masih masa tunggu');
select t.eq((select status::text from public.deposits where code = current_setting('t.code')), 'diterima', 'kos1 melihat setoran diterima');
select t.fails($$select public.request_payout(500, 'pulsa', '081200000001')$$, 'Minimal pencairan');
select t.fails($$select public.admin_adjust_points(auth.uid(), 5000, 'curang')$$, 'Khusus admin');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
select public.admin_adjust_points('00000000-0000-0000-0000-00000000000a', 1000, 'bonus pilot');
select t.fails($$select public.admin_adjust_points(auth.uid(), 1000, 'untuk saya')$$, 'admin lain');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.fails($$select public.request_payout(5000, 'pulsa', '081200000001')$$, 'tidak cukup');
select t.fails($$select public.request_payout(1200, 'ewallet', '081200000001')$$, 'Baru 1000 poin');
select t.fails($$select public.request_payout(1000, 'ewallet', 'DANA saya')$$, 'nomor tujuan');
select set_config('t.payout', (select id::text from public.request_payout(1000, 'ewallet', '0812-0000-0001 (DANA)')), false);
select t.eq(public.my_balance(), 548, 'saldo langsung dipotong saat pengajuan');
select t.eq((select payout_number from public.profiles where id = auth.uid()), '6281200000001', 'nomor pencairan terikat ke akun');
select t.fails($$select public.request_payout(1000, 'pulsa', '081200000001')$$, 'tidak cukup|diproses');
select t.fails($$select public.set_my_phone('081299999999')$$, 'terkunci');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
select public.process_payout(current_setting('t.payout')::uuid, false, 'Nomor e-wallet tidak aktif');
select t.fails($$select public.process_payout(current_setting('t.payout')::uuid, true)$$, 'sudah ditolak');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.eq(public.my_balance(), 1548, 'pencairan ditolak, poin kembali');
select t.eq((select count(*)::int from public.points_ledger), 4, 'buku besar mencatat 4 mutasi');
select t.fails($$select public.request_payout(1000, 'ewallet', '081277777777')$$, 'berakhiran 0001');
-- batas harian 5 L: 1,4 L sudah diterima hari ini, jadi 3,6 L masih boleh, 3,7 L tidak
select t.fails($$select public.create_deposit((select id from public.drop_points), 3.7, 'A')$$, 'Batas harian');
select t.eq((select status::text from public.create_deposit((select id from public.drop_points), 3.5, 'A')), 'menunggu', 'setoran dalam batas harian diterima');
reset role;

-- ===== kedaluwarsa
update public.deposits set expires_at = now() - interval '1 minute' where status = 'menunggu';
select t.eq(public.expire_old_deposits(), 1, 'setoran lewat batas waktu ditandai kedaluwarsa');

-- ===== antrean admin (migrasi 20261211010000_admin.sql)
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
insert into public.drop_points (name, address, hours, lat, lng) values ('Laundry Kilat', 'Jl. Melati 2', '08-20', -7.77, 110.38);
select t.fails($$select public.request_role('pengepul', 'pendek')$$, 'minimal 10');
select t.eq((select status from public.request_role('pengepul', 'Pengepul jelantah wilayah Sleman, punya pikap')), 'menunggu', 'kos mengajukan jadi pengepul');
select t.fails($$select public.request_role('pengepul', 'Pengepul jelantah wilayah Sleman lagi')$$, 'masih ditinjau');
select t.fails($$select public.admin_overview()$$, 'Khusus admin');
select t.fails($$select * from public.admin_users()$$, 'Khusus admin');
select t.eq((select count(*)::int from public.admin_log), 0, 'bukan admin tidak melihat riwayat admin');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
select t.fails($$select public.set_drop_point_status((select id from public.drop_points where name = 'Laundry Kilat'), 'ditolak')$$, 'alasan');
select public.set_drop_point_status((select id from public.drop_points where name = 'Laundry Kilat'), 'ditolak', 'Lokasi di luar area uji coba');
select t.eq((select (admin_overview()->>'roles_pending')::int), 1, 'ringkasan admin menghitung pengajuan pengepul');
select t.fails($$select public.review_role_request((select id from public.role_requests), false)$$, 'alasan');
select public.review_role_request((select id from public.role_requests), true, null);
select t.fails($$select public.set_user_role('00000000-0000-0000-0000-00000000000e', 'kos')$$, 'admin sendiri');
select t.eq((select price_per_liter from public.update_settings('{"price_per_liter": 7500}')), 7500, 'admin mengubah harga lewat fungsi');
select t.eq((select count(*)::int from public.admin_users('kilat')), 0, 'cari pengguna admin');
select t.eq((select count(*)::int from public.admin_log), 6, 'semua tindakan admin tercatat di riwayat');
reset role;
select t.eq((select role::text from public.profiles where id = '00000000-0000-0000-0000-00000000000b'), 'pengepul', 'pengajuan disetujui, peran jadi pengepul');

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select t.eq((select status::text || ':' || review_note from public.drop_points where name = 'Laundry Kilat'), 'ditolak:Lokasi di luar area uji coba', 'pemilik melihat alasan penolakan');
select t.eq((select status from public.role_requests), 'disetujui', 'pemohon melihat status pengajuan');
select t.fails($$update public.drop_points set review_note = 'ok' where name = 'Laundry Kilat'$$, 'permission denied');
reset role;

-- ===== anti-kecurangan (migrasi 20261211020000_antifraud.sql)
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000f');  -- pengguna baru tanpa nomor HP
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', false);
select t.fails($$select public.create_deposit((select id from public.drop_points where name = 'Warung Bu Sri'), 1, 'A')$$, 'nomor HP');
select t.fails($$select public.set_my_phone('0812 0000 0001')$$, 'akun lain');
select t.fails($$select public.set_my_phone('12')$$, 'tidak valid');
select t.eq(public.set_my_phone('0812-3456-7890'), '6281234567890', 'nomor HP disimpan dalam format 62');
select t.fails($$update public.profiles set phone = '6280000000000' where id = auth.uid()$$, 'permission denied|tidak bisa diubah');
select t.fails($$select public.release_pickup_points(gen_random_uuid())$$, 'permission denied');
select t.fails($$select public.admin_report(current_date, current_date, 'day')$$, 'Khusus admin');
select t.fails($$select * from public.admin_flags()$$, 'Khusus admin');
reset role;

-- mitra mengecilkan kapasitas jerigen; setoran tidak boleh melebihi sisa muatan
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
update public.drop_points set capacity_liters = 4 where name = 'Warung Bu Sri';
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', false);
select set_config('t.code2', (select code from public.create_deposit((select id from public.drop_points where name = 'Warung Bu Sri'), 3, 'A')), false);
select t.fails($$select public.create_deposit((select id from public.drop_points where name = 'Warung Bu Sri'), 1.5, 'A')$$, 'hampir penuh');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select t.fails($$select public.verify_deposit(current_setting('t.code2'), true, 3, 'A', null, '00000000-0000-0000-0000-00000000000c/v1.jpg')$$, 'Foto timbangan');
select t.eq((select points_state from public.verify_deposit(current_setting('t.code2'), true, 3, 'A', null, '00000000-0000-0000-0000-00000000000c/v3.jpg')), 'tertahan', 'setoran kedua tertahan');
reset role;

-- penyetor dijadikan pengepul: tidak bisa menjemput dari drop point tempat ia setor
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
select public.set_user_role('00000000-0000-0000-0000-00000000000f', 'pengepul');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', false);
select t.fails($$select public.record_pickup((select id from public.drop_points where name = 'Warung Bu Sri'), 3, null, '00000000-0000-0000-0000-00000000000f/p.jpg')$$, 'pernah menyetor');
reset role;

-- jemputan jauh lebih ringan: poin tetap tertahan dan admin mendapat tanda bahaya
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
select set_config('t.pk', (select id::text from public.record_pickup((select id from public.drop_points where name = 'Warung Bu Sri'), 2, null, '00000000-0000-0000-0000-00000000000d/p3.jpg')), false);
select t.eq((select status from public.pickups where id = current_setting('t.pk')::uuid), 'selisih', 'jemputan 2 L dari catatan 3 L ditandai selisih');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', false);
select t.eq(public.my_balance(), 0, 'poin tidak cair saat berat tidak cocok');
select t.eq((public.my_wallet()->>'pending')::int, 1575, 'poin masih tertahan (harga 7500)');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
select t.eq((select count(*)::int from public.admin_flags() where kind = 'selisih_jemput'), 1, 'admin melihat tanda selisih jemput');
select t.eq((select (admin_overview()->>'pickups_mismatch')::int), 1, 'ringkasan admin menghitung selisih jemput');
select t.fails($$select public.admin_review_flag('selisih:' || current_setting('t.pk'))$$, 'cairkan atau hanguskan');
select t.fails($$select public.admin_resolve_pickup(current_setting('t.pk')::uuid, false, '')$$, 'alasan');
select t.eq((select status from public.admin_resolve_pickup(current_setting('t.pk')::uuid, false, 'Minyak hilang 1 liter')), 'hangus', 'admin menghanguskan poin');
select t.eq((select points_state from public.deposits where code = current_setting('t.code2')), 'hangus', 'setoran ikut hangus');
select t.eq((select count(*)::int from public.admin_flags() where kind = 'selisih_jemput'), 0, 'tanda selisih hilang setelah diputuskan');
select public.update_settings('{"payout_hold_days": 0}');
select public.admin_adjust_points('00000000-0000-0000-0000-00000000000b', 1000, 'uji nomor ganda');
-- laporan keuangan: liter masuk 1,4 + 3 L; pendapatan 1,4 x 7000 + 2 x 7500
select t.eq((select sum((x->>'liters_in')::numeric) from jsonb_array_elements(public.admin_report(current_date - 7, current_date + 1, 'day')->'series') x), 4.4::numeric, 'laporan harian menjumlah liter masuk');
select t.eq((select sum((x->>'revenue_rp')::numeric) from jsonb_array_elements(public.admin_report(current_date - 7, current_date + 1, 'week')->'series') x), 24800::numeric, 'laporan mingguan menjumlah pendapatan jemput');
select t.eq((select jsonb_array_length(public.admin_report(current_date - 60, current_date, 'month')->'series') between 2 and 3), true, 'laporan bulanan per bulan');
select t.eq((select jsonb_array_length(public.admin_report(current_date - 7, current_date + 1, 'day')->'collectors')), 1, 'laporan per pengepul');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.eq((public.my_wallet()->>'available')::int, 1548, 'tanpa masa tunggu semua poin bisa dicairkan');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select t.fails($$select public.request_payout(1000, 'ewallet', '081200000001')$$, 'sudah dipakai akun lain');
reset role;

\echo SEMUA UJI LULUS
