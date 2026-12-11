-- Tetesin: alur per peran dan aturan anti-kecurangan, plus laporan keuangan admin.
-- Jalankan sekali di atas 20261211000000_init.sql dan 20261211010000_admin.sql.
-- Aman dijalankan ulang. Tidak menghapus data apa pun.
--
-- Ringkasan aturan (semua dijaga di database, bukan hanya di tampilan):
-- 1. Poin setoran ditahan setelah mitra menimbang. Poin baru cair saat pengepul menjemput jerigen
--    dan berat jemputannya cocok dengan isi jerigen (selisih maksimal sesuai pengaturan, awal 5%).
--    Kalau tidak cocok, poin tetap ditahan dan admin mendapat tanda bahaya untuk diputuskan.
-- 2. Pembagian tugas: pengepul tidak bisa setor atau memverifikasi; pengepul tidak bisa menjemput dari
--    drop point miliknya atau tempat ia pernah setor; tidak ada yang memverifikasi setorannya sendiri;
--    admin tidak bisa memproses pencairan atau selisih jemput yang melibatkan akunnya sendiri.
-- 3. Satu nomor HP per akun dan satu nomor pencairan (e-wallet/pulsa) per akun. Nomor HP belum
--    diverifikasi lewat SMS; yang dijaga adalah tidak boleh dipakai dua akun.
-- 4. Batas liter harian per pengguna (awal 5 L) dan setoran tidak boleh melebihi sisa muatan drop point.
-- 5. Foto timbangan wajib saat mitra menerima setoran dan saat pengepul menjemput (Supabase Storage).
-- 6. Poin yang baru cair harus menunggu beberapa hari (awal 3 hari) sebelum bisa dicairkan.
-- 7. Tanda bahaya otomatis untuk admin.

-- ---------------------------------------------------------------- pengaturan baru
do $$ begin
  -- Batas harian awal turun dari 10 ke 5 liter, hanya saat migrasi ini pertama kali dijalankan
  -- dan hanya kalau admin belum mengubahnya.
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'settings' and column_name = 'pickup_tolerance_pct') then
    update public.settings set max_liters_per_day = 5 where max_liters_per_day = 10;
  end if;
end $$;
alter table public.settings
  add column if not exists pickup_tolerance_pct integer not null default 5 check (pickup_tolerance_pct between 0 and 50),
  add column if not exists payout_hold_days integer not null default 3 check (payout_hold_days between 0 and 30);
alter table public.settings alter column max_liters_per_day set default 5;

-- ---------------------------------------------------------------- nomor HP dan nomor pencairan
create or replace function public.norm_phone(p text) returns text
language sql immutable set search_path = public as $$
  select nullif(regexp_replace(regexp_replace(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '^0', '62'), '^8', '628'), '')
$$;

alter table public.profiles add column if not exists payout_number text check (payout_number ~ '^[0-9]{8,16}$');

-- Indeks unik hanya dibuat kalau belum ada nomor ganda. Nomor ganda lama muncul di tanda bahaya admin.
do $$ begin
  if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'profiles_phone_unique') then
    if exists (select public.norm_phone(phone) from public.profiles where phone is not null
               group by 1 having count(*) > 1) then
      raise notice 'Ada nomor HP dipakai lebih dari satu akun; indeks unik belum dibuat. Lihat tab Kecurangan di Admin.';
    else
      create unique index profiles_phone_unique on public.profiles (public.norm_phone(phone)) where phone is not null;
    end if;
  end if;
  if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'profiles_payout_number_unique') then
    create unique index profiles_payout_number_unique on public.profiles (payout_number) where payout_number is not null;
  end if;
end $$;

-- Akun baru dari login nomor HP: nomor disimpan hanya kalau belum dipakai akun lain.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare n text := public.norm_phone(new.phone);
begin
  if n is not null and exists (select 1 from public.profiles where public.norm_phone(phone) = n) then n := null; end if;
  insert into public.profiles (id, phone) values (new.id, n) on conflict (id) do nothing;
  return new;
end $$;

-- Pengguna mengisi nomor HP sendiri. Bisa diganti selama belum pernah mencairkan poin; setelah itu lewat admin.
create or replace function public.set_my_phone(p_phone text) returns text
language plpgsql security definer set search_path = public as $$
declare n text := public.norm_phone(p_phone); cur text;
begin
  if auth.uid() is null then raise exception 'Harus masuk dulu' using errcode = '28000'; end if;
  if n is null or n !~ '^62[0-9]{8,13}$' then
    raise exception 'Nomor HP tidak valid. Contoh: 0812 3456 7890' using errcode = '22023';
  end if;
  select phone into cur from public.profiles where id = auth.uid() for update;
  if public.norm_phone(cur) = n then return n; end if;
  if cur is not null and exists (select 1 from public.payouts where user_id = auth.uid()) then
    raise exception 'Nomor HP sudah terkunci karena akun ini pernah mencairkan poin. Hubungi admin untuk menggantinya' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id <> auth.uid() and public.norm_phone(phone) = n) then
    raise exception 'Nomor HP ini sudah dipakai akun lain' using errcode = '23505';
  end if;
  perform set_config('tetesin.bypass', 'on', true);
  update public.profiles set phone = n where id = auth.uid();
  perform set_config('tetesin.bypass', 'off', true);
  return n;
end $$;

-- Admin melepas nomor HP atau nomor pencairan sebuah akun (misalnya ganti nomor), tercatat di riwayat.
create or replace function public.admin_reset_numbers(p_user uuid, p_phone boolean, p_payout boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_note is null or char_length(trim(p_note)) < 3 then raise exception 'Tulis alasan' using errcode = '22023'; end if;
  perform set_config('tetesin.bypass', 'on', true);
  update public.profiles set phone = case when p_phone then null else phone end,
    payout_number = case when p_payout then null else payout_number end where id = p_user;
  get diagnostics n = row_count;
  perform set_config('tetesin.bypass', 'off', true);
  if n = 0 then raise exception 'Pengguna tidak ditemukan' using errcode = 'P0002'; end if;
  perform public.log_admin('nomor_direset', 'user', p_user::text, p_note, jsonb_build_object('phone', p_phone, 'payout', p_payout));
end $$;

-- ---------------------------------------------------------------- kolom poin tertahan dan foto
alter table public.pickups
  add column if not exists expected_liters numeric(7, 1),
  add column if not exists status text not null default 'cocok' check (status in ('cocok', 'selisih', 'dilepas', 'hangus')),
  add column if not exists scale_photo text check (char_length(scale_photo) <= 300),
  add column if not exists resolved_by uuid references public.profiles (id) on delete set null,
  add column if not exists resolved_at timestamptz,
  add column if not exists resolve_note text check (char_length(resolve_note) <= 200);
create index if not exists pickups_status_idx on public.pickups (status, created_at desc);
create index if not exists pickups_collector_idx on public.pickups (collector_id, created_at desc);

alter table public.deposits
  add column if not exists points_state text check (points_state in ('tertahan', 'cair', 'hangus')),
  add column if not exists mitra_id uuid references public.profiles (id) on delete set null,
  add column if not exists mitra_points integer check (mitra_points >= 0),
  add column if not exists pickup_id uuid references public.pickups (id) on delete set null,
  add column if not exists released_at timestamptz,
  add column if not exists scale_photo text check (char_length(scale_photo) <= 300);
-- Setoran yang diterima sebelum aturan ini poinnya sudah masuk buku besar: tandai sudah cair.
update public.deposits set points_state = 'cair', released_at = coalesce(verified_at, created_at)
  where status = 'diterima' and points_state is null;
create index if not exists deposits_held_idx on public.deposits (drop_point_id) where points_state = 'tertahan';
create index if not exists deposits_mitra_idx on public.deposits (mitra_id) where points_state = 'tertahan';
create index if not exists deposits_verified_idx on public.deposits (verified_at) where status = 'diterima';

-- ---------------------------------------------------------------- penyimpanan foto timbangan
-- Bucket privat "bukti". Setiap orang hanya mengunggah ke folder dengan id akunnya; admin bisa melihat semua.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('bukti', 'bukti', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
      on conflict (id) do nothing;
    execute 'drop policy if exists tetesin_bukti_insert on storage.objects';
    execute $p$create policy tetesin_bukti_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'bukti' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute 'drop policy if exists tetesin_bukti_read on storage.objects';
    execute $p$create policy tetesin_bukti_read on storage.objects for select to authenticated
      using (bucket_id = 'bukti' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))$p$;
  end if;
end $$;

-- Foto harus ada di folder milik pengunggah dan belum pernah dipakai untuk setoran atau jemputan lain.
create or replace function public.photo_ok(p_path text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare ok boolean;
begin
  if auth.uid() is null or p_path is null or p_path !~ ('^' || auth.uid()::text || '/[A-Za-z0-9._-]{1,120}$') then return false; end if;
  if exists (select 1 from public.deposits where scale_photo = p_path)
    or exists (select 1 from public.pickups where scale_photo = p_path) then return false; end if;
  if to_regclass('storage.objects') is null then return true; end if;
  execute 'select exists (select 1 from storage.objects where bucket_id = $1 and name = $2)' into ok using 'bukti', p_path;
  return ok;
end $$;

-- ---------------------------------------------------------------- setoran
create or replace function public.create_deposit(p_drop_point uuid, p_liters numeric, p_grade public.oil_grade default 'A')
returns public.deposits
language plpgsql security definer set search_path = public as $$
declare
  s public.settings;
  me public.profiles;
  dp public.drop_points;
  today_l numeric;
  queued numeric;
  pending int;
  rec public.deposits;
  tries int := 0;
begin
  if auth.uid() is null then raise exception 'Harus masuk dulu' using errcode = '28000'; end if;
  select * into s from public.settings;
  select * into me from public.profiles where id = auth.uid();
  if me.role = 'pengepul' then
    raise exception 'Akun pengepul tidak bisa membuat setoran. Pakai akun lain hanya kalau memang orang yang berbeda' using errcode = '42501';
  end if;
  if me.phone is null then
    raise exception 'Isi nomor HP di Profil dulu sebelum menyetor' using errcode = '55000';
  end if;
  if p_liters is null or p_liters < 0.1 or p_liters > 20 then
    raise exception 'Jumlah liter harus antara 0,1 dan 20' using errcode = '22023';
  end if;
  select * into dp from public.drop_points where id = p_drop_point for update;
  if not found or dp.status <> 'aktif' then
    raise exception 'Drop point tidak tersedia' using errcode = 'P0002';
  end if;
  if dp.owner_id = auth.uid() then
    raise exception 'Tidak bisa setor ke drop point milik sendiri' using errcode = '42501';
  end if;
  select count(*) into pending from public.deposits where user_id = auth.uid() and status = 'menunggu';
  if pending >= s.max_pending_deposits then
    raise exception 'Masih ada % setoran menunggu. Selesaikan dulu sebelum membuat yang baru', pending using errcode = '53400';
  end if;
  select coalesce(sum(coalesce(liters_verified, liters_claimed)), 0) into today_l from public.deposits
    where user_id = auth.uid() and status in ('menunggu', 'diterima')
      and created_at >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  if today_l + p_liters > s.max_liters_per_day then
    raise exception 'Batas harian % liter terlewati (hari ini sudah % liter)', s.max_liters_per_day, today_l using errcode = '53400';
  end if;
  select coalesce(sum(liters_claimed), 0) into queued from public.deposits
    where drop_point_id = dp.id and status = 'menunggu' and expires_at >= now();
  if dp.fill_liters + queued + p_liters > dp.capacity_liters then
    raise exception 'Drop point ini hampir penuh. Sisa muatan % liter', greatest(dp.capacity_liters - dp.fill_liters - queued, 0)
      using errcode = '53400';
  end if;
  loop
    begin
      insert into public.deposits (code, user_id, drop_point_id, liters_claimed, grade_claimed)
      values ('TS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)), auth.uid(), p_drop_point, round(p_liters, 2), p_grade)
      returning * into rec;
      return rec;
    exception when unique_violation then
      tries := tries + 1;
      if tries > 5 then raise; end if;
    end;
  end loop;
end $$;

-- Mitra menimbang. Poin dihitung dan ditahan; baru masuk saldo saat jemputan pengepul cocok.
drop function if exists public.verify_deposit(text, boolean, numeric, public.oil_grade, text);
create or replace function public.verify_deposit(p_code text, p_accept boolean, p_liters numeric default null,
  p_grade public.oil_grade default null, p_reason text default null, p_photo text default null)
returns public.deposits
language plpgsql security definer set search_path = public as $$
declare
  s public.settings;
  rec public.deposits;
  dp public.drop_points;
  pts int;
  mitra_pts int;
begin
  if auth.uid() is null then raise exception 'Harus masuk dulu' using errcode = '28000'; end if;
  if public.my_role() = 'pengepul' then
    raise exception 'Akun pengepul tidak bisa memverifikasi setoran' using errcode = '42501';
  end if;
  select * into s from public.settings;
  select * into rec from public.deposits where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Kode setoran tidak ditemukan' using errcode = 'P0002'; end if;
  select * into dp from public.drop_points where id = rec.drop_point_id for update;
  if dp.owner_id is distinct from auth.uid() and not public.is_admin() then
    raise exception 'Setoran ini bukan untuk drop point kamu' using errcode = '42501';
  end if;
  if rec.user_id = auth.uid() then
    raise exception 'Tidak bisa memverifikasi setoran sendiri' using errcode = '42501';
  end if;
  if rec.status <> 'menunggu' then
    raise exception 'Setoran ini sudah %', rec.status using errcode = '55000';
  end if;
  if rec.expires_at < now() then
    raise exception 'Kode setoran sudah kedaluwarsa' using errcode = '55000';
  end if;

  if not p_accept then
    if p_reason is null or char_length(trim(p_reason)) < 3 then
      raise exception 'Tulis alasan penolakan' using errcode = '22023';
    end if;
    update public.deposits set status = 'ditolak', reject_reason = left(trim(p_reason), 200), verified_by = auth.uid(), verified_at = now()
      where id = rec.id returning * into rec;
    return rec;
  end if;

  if p_liters is null or p_liters < 0.1 or p_liters > 50 then
    raise exception 'Hasil timbang harus antara 0,1 dan 50 liter' using errcode = '22023';
  end if;
  if not public.photo_ok(p_photo) then
    raise exception 'Foto timbangan wajib diunggah (foto baru untuk setiap setoran)' using errcode = '22023';
  end if;
  p_grade := coalesce(p_grade, rec.grade_claimed);
  if dp.fill_liters + p_liters > dp.capacity_liters then
    raise exception 'Jerigen penuh. Sisa muatan % liter', greatest(dp.capacity_liters - dp.fill_liters, 0) using errcode = '53400';
  end if;

  pts := public.points_for(p_liters, p_grade, s.depositor_share);
  mitra_pts := case when dp.owner_id is null then 0 else public.points_for(p_liters, p_grade, s.mitra_share) end;

  update public.deposits set status = 'diterima', liters_verified = round(p_liters, 2), grade_verified = p_grade,
    points = pts, mitra_id = dp.owner_id, mitra_points = mitra_pts, points_state = 'tertahan', scale_photo = p_photo,
    verified_by = auth.uid(), verified_at = now()
    where id = rec.id returning * into rec;
  perform set_config('tetesin.bypass', 'on', true);
  update public.drop_points set fill_liters = fill_liters + round(p_liters, 1) where id = dp.id;
  perform set_config('tetesin.bypass', 'off', true);
  return rec;
end $$;

-- Masukkan poin tertahan dari satu jemputan ke buku besar. Hanya dipanggil fungsi lain.
create or replace function public.release_pickup_points(p_pickup uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select * from public.deposits where pickup_id = p_pickup and points_state = 'tertahan' for update loop
    if coalesce(r.points, 0) > 0 then
      insert into public.points_ledger (user_id, delta, reason, deposit_id) values (r.user_id, r.points, 'setoran', r.id);
    end if;
    if coalesce(r.mitra_points, 0) > 0 and r.mitra_id is not null then
      insert into public.points_ledger (user_id, delta, reason, deposit_id) values (r.mitra_id, r.mitra_points, 'bagian_mitra', r.id);
    end if;
    update public.deposits set points_state = 'cair', released_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- jemput
-- Pengepul mengangkut seluruh isi jerigen, menimbang ulang, dan mengunggah foto timbangan.
drop function if exists public.record_pickup(uuid, numeric, text);
create or replace function public.record_pickup(p_drop_point uuid, p_liters numeric, p_note text default null, p_photo text default null)
returns public.pickups
language plpgsql security definer set search_path = public as $$
declare
  s public.settings;
  dp public.drop_points;
  rec public.pickups;
  expected numeric;
  ok boolean;
begin
  if public.my_role() not in ('pengepul', 'admin') then
    raise exception 'Hanya pengepul yang bisa mencatat penjemputan' using errcode = '42501';
  end if;
  select * into s from public.settings;
  select * into dp from public.drop_points where id = p_drop_point for update;
  if not found then raise exception 'Drop point tidak ditemukan' using errcode = 'P0002'; end if;
  if dp.owner_id = auth.uid() then
    raise exception 'Tidak bisa menjemput dari drop point milik sendiri' using errcode = '42501';
  end if;
  if exists (select 1 from public.deposits where drop_point_id = dp.id and user_id = auth.uid() and status in ('menunggu', 'diterima')) then
    raise exception 'Tidak bisa menjemput dari drop point tempat kamu pernah menyetor' using errcode = '42501';
  end if;
  expected := dp.fill_liters;
  if expected <= 0 then raise exception 'Jerigen di drop point ini masih kosong' using errcode = '55000'; end if;
  if p_liters is null or p_liters <= 0 or p_liters > 2000 then
    raise exception 'Isi hasil timbang ulang dalam liter' using errcode = '22023';
  end if;
  if not public.photo_ok(p_photo) then
    raise exception 'Foto timbangan wajib diunggah (foto baru untuk setiap jemputan)' using errcode = '22023';
  end if;
  ok := abs(round(p_liters, 1) - expected) <= expected * s.pickup_tolerance_pct / 100.0;
  insert into public.pickups (drop_point_id, collector_id, liters, price_per_liter, note, expected_liters, status, scale_photo)
    values (dp.id, auth.uid(), round(p_liters, 1), s.price_per_liter, nullif(left(trim(p_note), 200), ''), expected,
      case when ok then 'cocok' else 'selisih' end, p_photo)
    returning * into rec;
  update public.deposits set pickup_id = rec.id where drop_point_id = dp.id and points_state = 'tertahan' and pickup_id is null;
  if ok then perform public.release_pickup_points(rec.id); end if;
  perform set_config('tetesin.bypass', 'on', true);
  update public.drop_points set fill_liters = 0 where id = dp.id;
  perform set_config('tetesin.bypass', 'off', true);
  return rec;
end $$;

-- Admin memutuskan jemputan yang beratnya tidak cocok: poin dicairkan atau dihanguskan.
create or replace function public.admin_resolve_pickup(p_id uuid, p_release boolean, p_note text)
returns public.pickups language plpgsql security definer set search_path = public as $$
declare rec public.pickups; n int;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_note is null or char_length(trim(p_note)) < 3 then raise exception 'Tulis alasan keputusan' using errcode = '22023'; end if;
  select * into rec from public.pickups where id = p_id for update;
  if not found then raise exception 'Jemputan tidak ditemukan' using errcode = 'P0002'; end if;
  if rec.status <> 'selisih' then raise exception 'Jemputan ini sudah %', rec.status using errcode = '55000'; end if;
  if rec.collector_id = auth.uid() or exists (select 1 from public.deposits where pickup_id = p_id
      and (user_id = auth.uid() or mitra_id = auth.uid())) then
    raise exception 'Tidak bisa memutuskan jemputan yang melibatkan akunmu sendiri' using errcode = '42501';
  end if;
  if p_release then
    n := public.release_pickup_points(p_id);
  else
    update public.deposits set points_state = 'hangus' where pickup_id = p_id and points_state = 'tertahan';
    get diagnostics n = row_count;
  end if;
  update public.pickups set status = case when p_release then 'dilepas' else 'hangus' end,
    resolved_by = auth.uid(), resolved_at = now(), resolve_note = left(trim(p_note), 200)
    where id = p_id returning * into rec;
  perform public.log_admin(case when p_release then 'jemput_dilepas' else 'jemput_dihanguskan' end, 'pickup', p_id::text, p_note,
    jsonb_build_object('deposits', n, 'liters', rec.liters, 'expected', rec.expected_liters));
  return rec;
end $$;

-- ---------------------------------------------------------------- dompet dan pencairan
-- Saldo dibagi tiga: bisa dicairkan, masa tunggu (baru cair), dan tertahan (menunggu jemput pengepul).
create or replace function public.wallet_of(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with s as (select payout_hold_days as d from public.settings),
  l as (
    select coalesce(sum(delta), 0)::integer as bal,
      coalesce(sum(delta) filter (where reason in ('setoran', 'bagian_mitra')
        and created_at > now() - make_interval(days => (select d from s))), 0)::integer as hold
    from public.points_ledger where user_id = p_user
  ),
  p as (
    select (coalesce(sum(points) filter (where user_id = p_user), 0)
      + coalesce(sum(mitra_points) filter (where mitra_id = p_user), 0))::integer as pend
    from public.deposits where points_state = 'tertahan' and (user_id = p_user or mitra_id = p_user)
  )
  select jsonb_build_object('balance', l.bal, 'available', greatest(l.bal - l.hold, 0),
    'on_hold', least(l.hold, greatest(l.bal, 0)), 'pending', p.pend, 'hold_days', (select d from s))
  from l, p
$$;

create or replace function public.my_wallet() returns jsonb
language sql stable security definer set search_path = public as $$
  select public.wallet_of(auth.uid())
$$;

create or replace function public.request_payout(p_points integer, p_method public.payout_method, p_target text)
returns public.payouts
language plpgsql security definer set search_path = public as $$
declare
  s public.settings;
  me public.profiles;
  w jsonb;
  n text;
  rec public.payouts;
begin
  if auth.uid() is null then raise exception 'Harus masuk dulu' using errcode = '28000'; end if;
  select * into s from public.settings;
  -- kunci baris profil supaya dua permintaan bersamaan tidak memakai saldo yang sama
  select * into me from public.profiles where id = auth.uid() for update;
  if me.phone is null then raise exception 'Isi nomor HP di Profil dulu sebelum mencairkan poin' using errcode = '55000'; end if;
  if p_points is null or p_points < s.min_payout_points then
    raise exception 'Minimal pencairan % poin', s.min_payout_points using errcode = '22023';
  end if;
  if p_target is null or char_length(trim(p_target)) < 4 then
    raise exception 'Isi nomor tujuan' using errcode = '22023';
  end if;
  if exists (select 1 from public.payouts where user_id = auth.uid() and status = 'diajukan') then
    raise exception 'Masih ada pencairan yang diproses' using errcode = '53400';
  end if;
  w := public.wallet_of(auth.uid());
  if (w->>'available')::int < p_points then
    if (w->>'balance')::int >= p_points then
      raise exception 'Baru % poin yang bisa dicairkan. Poin yang baru cair menunggu % hari dulu', (w->>'available')::int, s.payout_hold_days
        using errcode = '53400';
    end if;
    raise exception 'Saldo poin tidak cukup (saldo %)', (w->>'balance')::int using errcode = '53400';
  end if;
  -- Satu nomor e-wallet atau pulsa per akun, dan nomor itu tidak boleh dipakai akun lain.
  if p_method in ('ewallet', 'pulsa') then
    n := public.norm_phone(substring(p_target from '[0-9][0-9 .-]{6,}[0-9]'));
    if n is null or n !~ '^62[0-9]{8,13}$' then
      raise exception 'Tulis nomor tujuan yang benar, misalnya 0812 3456 7890' using errcode = '22023';
    end if;
    if me.payout_number is not null and me.payout_number <> n then
      raise exception 'Akun ini hanya bisa mencairkan ke nomor berakhiran %. Minta admin kalau ingin mengganti', right(me.payout_number, 4)
        using errcode = '42501';
    end if;
    if exists (select 1 from public.profiles where id <> auth.uid() and payout_number = n)
      or exists (select 1 from public.payouts where user_id <> auth.uid() and method in ('ewallet', 'pulsa')
                 and public.norm_phone(substring(target from '[0-9][0-9 .-]{6,}[0-9]')) = n) then
      raise exception 'Nomor tujuan ini sudah dipakai akun lain' using errcode = '23505';
    end if;
    if me.payout_number is null then
      update public.profiles set payout_number = n where id = auth.uid();
    end if;
  end if;
  insert into public.payouts (user_id, points, method, target) values (auth.uid(), p_points, p_method, trim(p_target))
    returning * into rec;
  insert into public.points_ledger (user_id, delta, reason, payout_id) values (auth.uid(), -p_points, 'pencairan', rec.id);
  return rec;
end $$;

create or replace function public.process_payout(p_id uuid, p_paid boolean, p_note text default null)
returns public.payouts
language plpgsql security definer set search_path = public as $$
declare rec public.payouts;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  select * into rec from public.payouts where id = p_id for update;
  if not found then raise exception 'Pencairan tidak ditemukan' using errcode = 'P0002'; end if;
  if rec.status <> 'diajukan' then raise exception 'Pencairan sudah %', rec.status using errcode = '55000'; end if;
  if rec.user_id = auth.uid() and p_paid then
    raise exception 'Pencairan milikmu sendiri harus disetujui admin lain' using errcode = '42501';
  end if;
  if not p_paid and (p_note is null or char_length(trim(p_note)) < 3) then
    raise exception 'Tulis alasan penolakan' using errcode = '22023';
  end if;
  update public.payouts set status = case when p_paid then 'dibayar'::public.payout_status else 'ditolak' end,
    admin_note = nullif(trim(p_note), ''), processed_by = auth.uid(), processed_at = now()
    where id = p_id returning * into rec;
  if not p_paid then
    insert into public.points_ledger (user_id, delta, reason, payout_id, note)
      values (rec.user_id, rec.points, 'pencairan_batal', rec.id, nullif(trim(p_note), ''));
  end if;
  perform public.log_admin(case when p_paid then 'pencairan_dibayar' else 'pencairan_ditolak' end, 'payout', p_id::text, p_note,
    jsonb_build_object('user_id', rec.user_id, 'points', rec.points, 'method', rec.method));
  return rec;
end $$;

-- Admin tidak bisa memberi koreksi poin ke akunnya sendiri.
create or replace function public.admin_adjust_points(p_user uuid, p_delta integer, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'Koreksi poin untuk akunmu sendiri harus dilakukan admin lain' using errcode = '42501'; end if;
  if p_note is null or char_length(trim(p_note)) < 3 then raise exception 'Tulis catatan koreksi' using errcode = '22023'; end if;
  insert into public.points_ledger (user_id, delta, reason, note) values (p_user, p_delta, 'koreksi_admin', trim(p_note));
  perform public.log_admin('koreksi_poin', 'user', p_user::text, p_note, jsonb_build_object('delta', p_delta));
end $$;

-- ---------------------------------------------------------------- pengaturan
create or replace function public.update_settings(p jsonb)
returns public.settings language plpgsql security definer set search_path = public as $$
declare rec public.settings; before jsonb;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  select to_jsonb(s) into before from public.settings s;
  update public.settings set
    price_per_liter = coalesce((p->>'price_per_liter')::integer, price_per_liter),
    depositor_share = coalesce((p->>'depositor_share')::integer, depositor_share),
    mitra_share = coalesce((p->>'mitra_share')::integer, mitra_share),
    grade_b_factor = coalesce((p->>'grade_b_factor')::numeric, grade_b_factor),
    rupiah_per_point = coalesce((p->>'rupiah_per_point')::integer, rupiah_per_point),
    max_liters_per_day = coalesce((p->>'max_liters_per_day')::numeric, max_liters_per_day),
    max_pending_deposits = coalesce((p->>'max_pending_deposits')::integer, max_pending_deposits),
    min_payout_points = coalesce((p->>'min_payout_points')::integer, min_payout_points),
    pickup_tolerance_pct = coalesce((p->>'pickup_tolerance_pct')::integer, pickup_tolerance_pct),
    payout_hold_days = coalesce((p->>'payout_hold_days')::integer, payout_hold_days),
    updated_at = now()
  where id returning * into rec;
  perform public.log_admin('harga_diubah', 'settings', null, null, jsonb_build_object('before', before, 'after', to_jsonb(rec)));
  return rec;
end $$;

-- ---------------------------------------------------------------- tanda bahaya untuk admin
create table if not exists public.flag_reviews (
  key text primary key,
  note text check (char_length(note) <= 200),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz not null default now()
);
alter table public.flag_reviews enable row level security;
drop policy if exists flag_reviews_read on public.flag_reviews;
create policy flag_reviews_read on public.flag_reviews for select using (public.is_admin());

-- Dihitung langsung dari data, jadi tidak bisa terlewat. Tanda yang sudah dicek admin disembunyikan
-- sampai buktinya bertambah (kuncinya ikut berubah).
create or replace function public.admin_flags()
returns table (key text, kind text, level text, title text, detail text, users uuid[], ref text, at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  return query
  with f as (
    -- berat jemput tidak cocok dengan isi jerigen
    select 'selisih:' || pk.id::text as key, 'selisih_jemput'::text as kind, 'tinggi'::text as level,
      'Berat jemput tidak cocok'::text as title,
      format('%s: pengepul menimbang %s L, tercatat %s L (selisih %s%%)', d.name, pk.liters, pk.expected_liters,
        round(abs(pk.liters - pk.expected_liters) * 100 / nullif(pk.expected_liters, 0))) as detail,
      array_remove(array[pk.collector_id, d.owner_id], null) as users, pk.id::text as ref, pk.created_at as at
    from public.pickups pk join public.drop_points d on d.id = pk.drop_point_id
    where pk.status = 'selisih'
    union all
    -- nomor HP sama di beberapa akun (data lama sebelum aturan unik)
    select 'hp:' || x.n || ':' || x.c, 'hp_ganda', 'tinggi', 'Nomor HP dipakai beberapa akun',
      format('Nomor berakhiran %s dipakai %s akun', right(x.n, 4), x.c), x.u, x.n, x.at
    from (select public.norm_phone(phone) as n, count(*) as c, array_agg(id) as u, max(created_at) as at
          from public.profiles where phone is not null group by 1 having count(*) > 1) x
    union all
    -- nomor pencairan sama di beberapa akun
    select 'cair:' || x.n || ':' || x.c, 'nomor_cair_ganda', 'tinggi', 'Nomor pencairan dipakai beberapa akun',
      format('Nomor berakhiran %s dipakai %s akun untuk pencairan', right(x.n, 4), x.c), x.u, x.n, x.at
    from (select y.n, count(distinct y.user_id) as c, array_agg(distinct y.user_id) as u, max(y.at) as at
          from (select public.norm_phone(substring(target from '[0-9][0-9 .-]{6,}[0-9]')) as n, user_id, created_at as at
                from public.payouts where method in ('ewallet', 'pulsa')
                union all select payout_number, id, created_at from public.profiles where payout_number is not null) y
          where y.n is not null group by y.n having count(distinct y.user_id) > 1) x
    union all
    -- selalu setor ke drop point yang sama (minimal 5 setoran dalam 30 hari, semuanya di satu tempat)
    select 'mitra:' || x.user_id || ':' || x.dp || ':' || (x.c / 5), 'mitra_sama', 'rendah', 'Selalu setor ke drop point yang sama',
      format('%s setoran dalam 30 hari, semuanya di %s', x.c, x.name), array_remove(array[x.user_id, x.owner_id], null), x.dp::text, x.at
    from (select dep.user_id, min(dep.drop_point_id::text)::uuid as dp, count(*)::int as c, max(dep.verified_at) as at,
            min(d.name) as name, min(d.owner_id::text)::uuid as owner_id
          from public.deposits dep join public.drop_points d on d.id = dep.drop_point_id
          where dep.status = 'diterima' and dep.verified_at > now() - interval '30 days'
          group by dep.user_id having count(*) >= 5 and count(distinct dep.drop_point_id) = 1) x
    union all
    -- pengepul yang jemputannya berulang kali lebih ringan dari catatan (3 kali atau lebih dalam 60 hari)
    select 'ringan:' || x.collector_id || ':' || x.c, 'jemput_ringan', 'sedang', 'Jemputan sering lebih ringan dari catatan',
      format('%s jemputan dalam 60 hari lebih ringan dari isi jerigen yang tercatat', x.c), array[x.collector_id], x.collector_id::text, x.at
    from (select collector_id, count(*)::int as c, max(created_at) as at from public.pickups
          where expected_liters is not null and liters < expected_liters and created_at > now() - interval '60 days'
          group by collector_id having count(*) >= 3) x
  )
  select f.key, f.kind, f.level, f.title, f.detail, f.users, f.ref, f.at from f
  where not exists (select 1 from public.flag_reviews r where r.key = f.key)
  order by case f.level when 'tinggi' then 0 when 'sedang' then 1 else 2 end, f.at desc nulls last;
end $$;

create or replace function public.admin_review_flag(p_key text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_key is null or p_key like 'selisih:%' then
    raise exception 'Selisih jemput diputuskan dengan tombol cairkan atau hanguskan' using errcode = '22023';
  end if;
  insert into public.flag_reviews (key, note, reviewed_by) values (p_key, nullif(left(trim(p_note), 200), ''), auth.uid())
    on conflict (key) do update set note = excluded.note, reviewed_by = excluded.reviewed_by, reviewed_at = now();
  perform public.log_admin('tanda_dicek', 'flag', p_key, p_note);
end $$;

-- Ringkasan angka untuk halaman admin (ditambah tanda bahaya dan poin tertahan).
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'drop_points_pending', (select count(*) from public.drop_points where status = 'menunggu'),
    'payouts_pending', (select count(*) from public.payouts where status = 'diajukan'),
    'payouts_pending_points', (select coalesce(sum(points), 0) from public.payouts where status = 'diajukan'),
    'roles_pending', (select count(*) from public.role_requests where status = 'menunggu'),
    'deposits_pending', (select count(*) from public.deposits where status = 'menunggu' and expires_at >= now()),
    'deposits_overdue', (select count(*) from public.deposits where status = 'menunggu' and expires_at < now()),
    'users', (select count(*) from public.profiles),
    'drop_points_active', (select count(*) from public.drop_points where status = 'aktif'),
    'liters_accepted', (select coalesce(sum(liters_verified), 0) from public.deposits where status = 'diterima'),
    'points_outstanding', (select coalesce(sum(delta), 0) from public.points_ledger),
    'points_held', (select coalesce(sum(coalesce(points, 0) + coalesce(mitra_points, 0)), 0) from public.deposits where points_state = 'tertahan'),
    'pickups_mismatch', (select count(*) from public.pickups where status = 'selisih'),
    'flags', (select count(*) from public.admin_flags())
  );
end $$;

-- ---------------------------------------------------------------- laporan keuangan
-- Per hari, minggu, atau bulan (zona Asia/Jakarta). Nilai rupiah poin memakai kurs poin saat ini.
create or replace function public.admin_report(p_from date, p_to date, p_unit text default 'day')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  s public.settings;
  t0 timestamptz;
  t1 timestamptz;
  step interval;
  res jsonb;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_unit not in ('day', 'week', 'month') then raise exception 'Satuan harus day, week, atau month' using errcode = '22023'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800 then
    raise exception 'Rentang tanggal tidak valid (maksimal 800 hari)' using errcode = '22023';
  end if;
  select * into s from public.settings;
  p_from := date_trunc(p_unit, p_from::timestamp)::date;
  t0 := p_from::timestamp at time zone 'Asia/Jakarta';
  t1 := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';
  step := case p_unit when 'day' then interval '1 day' when 'week' then interval '1 week' else interval '1 month' end;

  with periods as (
    select g::date as period from generate_series(p_from::timestamp, p_to::timestamp, step) g
  ),
  dep as (
    select date_trunc(p_unit, verified_at at time zone 'Asia/Jakarta')::date as period,
      count(*)::int as deposits, sum(liters_verified) as liters_in,
      sum(coalesce(points, 0) + coalesce(mitra_points, 0))::bigint as points_issued
    from public.deposits where status = 'diterima' and verified_at >= t0 and verified_at < t1 group by 1
  ),
  pk as (
    select date_trunc(p_unit, created_at at time zone 'Asia/Jakarta')::date as period,
      count(*)::int as pickups, sum(liters) as pickup_liters, sum(liters * price_per_liter)::bigint as revenue_rp
    from public.pickups where created_at >= t0 and created_at < t1 group by 1
  ),
  rel as (
    select date_trunc(p_unit, created_at at time zone 'Asia/Jakarta')::date as period, sum(delta)::bigint as points_released
    from public.points_ledger where reason in ('setoran', 'bagian_mitra') and created_at >= t0 and created_at < t1 group by 1
  ),
  req as (
    select date_trunc(p_unit, created_at at time zone 'Asia/Jakarta')::date as period, sum(points)::bigint as payout_requested
    from public.payouts where created_at >= t0 and created_at < t1 group by 1
  ),
  paid as (
    select date_trunc(p_unit, processed_at at time zone 'Asia/Jakarta')::date as period, sum(points)::bigint as payout_paid
    from public.payouts where status = 'dibayar' and processed_at >= t0 and processed_at < t1 group by 1
  ),
  series as (
    select p.period,
      coalesce(dep.deposits, 0) as deposits, coalesce(dep.liters_in, 0) as liters_in, coalesce(dep.points_issued, 0) as points_issued,
      coalesce(pk.pickups, 0) as pickups, coalesce(pk.pickup_liters, 0) as pickup_liters, coalesce(pk.revenue_rp, 0) as revenue_rp,
      coalesce(rel.points_released, 0) as points_released,
      coalesce(rel.points_released, 0) * s.rupiah_per_point as released_rp,
      coalesce(req.payout_requested, 0) as payout_requested,
      coalesce(paid.payout_paid, 0) as payout_paid,
      coalesce(paid.payout_paid, 0) * s.rupiah_per_point as paid_rp,
      coalesce(pk.revenue_rp, 0) - coalesce(rel.points_released, 0) * s.rupiah_per_point as margin_rp
    from periods p
      left join dep using (period) left join pk using (period) left join rel using (period)
      left join req using (period) left join paid using (period)
    order by p.period
  )
  select jsonb_build_object(
    'unit', p_unit, 'from', p_from, 'to', p_to, 'rupiah_per_point', s.rupiah_per_point,
    'series', coalesce((select jsonb_agg(to_jsonb(x) order by x.period) from series x), '[]'::jsonb),
    'top_drop_points', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.liters_in desc) from (
        select d.id, d.name, coalesce(sum(dep.liters_verified), 0) as liters_in, count(dep.id)::int as deposits,
          (select coalesce(sum(liters), 0) from public.pickups pk where pk.drop_point_id = d.id and pk.created_at >= t0 and pk.created_at < t1) as pickup_liters
        from public.drop_points d join public.deposits dep on dep.drop_point_id = d.id
        where dep.status = 'diterima' and dep.verified_at >= t0 and dep.verified_at < t1
        group by d.id, d.name order by 3 desc limit 10) x), '[]'::jsonb),
    'collectors', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.liters desc) from (
        select pk.collector_id as id, coalesce(nullif(pr.name, ''), 'Tanpa nama') as name, count(*)::int as pickups,
          sum(pk.liters) as liters, sum(pk.liters * pk.price_per_liter)::bigint as revenue_rp,
          count(*) filter (where pk.status <> 'cocok')::int as mismatches
        from public.pickups pk left join public.profiles pr on pr.id = pk.collector_id
        where pk.created_at >= t0 and pk.created_at < t1
        group by pk.collector_id, pr.name order by 4 desc limit 20) x), '[]'::jsonb),
    'snapshot', jsonb_build_object(
      'points_held', (select coalesce(sum(coalesce(points, 0) + coalesce(mitra_points, 0)), 0) from public.deposits where points_state = 'tertahan'),
      'points_outstanding', (select coalesce(sum(delta), 0) from public.points_ledger),
      'payouts_pending_points', (select coalesce(sum(points), 0) from public.payouts where status = 'diajukan'),
      'liters_in_jerrycans', (select coalesce(sum(fill_liters), 0) from public.drop_points where status = 'aktif'))
  ) into res;
  return res;
end $$;

-- ---------------------------------------------------------------- hak akses
revoke all on public.flag_reviews from anon, authenticated;
grant select on public.flag_reviews to authenticated;
grant update (pickup_tolerance_pct, payout_hold_days) on public.settings to authenticated;

revoke execute on function public.norm_phone(text), public.set_my_phone(text),
  public.admin_reset_numbers(uuid, boolean, boolean, text), public.photo_ok(text),
  public.create_deposit(uuid, numeric, public.oil_grade),
  public.verify_deposit(text, boolean, numeric, public.oil_grade, text, text),
  public.release_pickup_points(uuid), public.record_pickup(uuid, numeric, text, text),
  public.admin_resolve_pickup(uuid, boolean, text), public.wallet_of(uuid), public.my_wallet(),
  public.request_payout(integer, public.payout_method, text), public.process_payout(uuid, boolean, text),
  public.update_settings(jsonb), public.admin_flags(), public.admin_review_flag(text, text),
  public.admin_overview(), public.admin_report(date, date, text), public.handle_new_user()
  from public, anon, authenticated;
grant execute on function public.norm_phone(text) to anon, authenticated;
grant execute on function public.set_my_phone(text), public.admin_reset_numbers(uuid, boolean, boolean, text),
  public.create_deposit(uuid, numeric, public.oil_grade),
  public.verify_deposit(text, boolean, numeric, public.oil_grade, text, text),
  public.record_pickup(uuid, numeric, text, text), public.admin_resolve_pickup(uuid, boolean, text),
  public.my_wallet(), public.request_payout(integer, public.payout_method, text),
  public.process_payout(uuid, boolean, text), public.update_settings(jsonb), public.admin_flags(),
  public.admin_review_flag(text, text), public.admin_overview(), public.admin_report(date, date, text)
  to authenticated;
