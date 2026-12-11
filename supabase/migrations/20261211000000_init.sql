-- Tetesin: skema awal.
-- Prinsip: semua perubahan saldo poin, status setoran, dan isi jerigen hanya lewat fungsi
-- (RPC) di bawah. Tabel tidak bisa ditulis langsung oleh klien; RLS hanya membuka baca.

-- ---------------------------------------------------------------- tipe
create type public.user_role as enum ('kos', 'mitra', 'pengepul', 'admin');
create type public.oil_grade as enum ('A', 'B');
create type public.deposit_status as enum ('menunggu', 'diterima', 'ditolak', 'kedaluwarsa');
create type public.drop_point_status as enum ('menunggu', 'aktif', 'nonaktif');
create type public.payout_status as enum ('diajukan', 'dibayar', 'ditolak');
create type public.payout_method as enum ('ewallet', 'pulsa', 'voucher');

-- ---------------------------------------------------------------- pengaturan (satu baris)
create table public.settings (
  id boolean primary key default true check (id),
  price_per_liter integer not null default 7000 check (price_per_liter between 0 and 100000),
  depositor_share integer not null default 70 check (depositor_share between 0 and 100),
  mitra_share integer not null default 15 check (mitra_share between 0 and 100),
  grade_b_factor numeric(3, 2) not null default 0.80 check (grade_b_factor between 0 and 1),
  rupiah_per_point integer not null default 10 check (rupiah_per_point > 0),
  max_liters_per_day numeric(5, 1) not null default 10 check (max_liters_per_day > 0),
  max_pending_deposits integer not null default 5 check (max_pending_deposits > 0),
  min_payout_points integer not null default 1000 check (min_payout_points > 0),
  updated_at timestamptz not null default now(),
  constraint shares_le_100 check (depositor_share + mitra_share <= 100)
);
insert into public.settings default values;

-- ---------------------------------------------------------------- profil
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  phone text,
  name text not null default '' check (char_length(name) <= 60),
  role public.user_role not null default 'kos',
  kos_lat double precision check (kos_lat between -90 and 90),
  kos_lng double precision check (kos_lng between -180 and 180),
  created_at timestamptz not null default now()
);

create table public.drop_points (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 3 and 80),
  address text not null check (char_length(address) between 3 and 160),
  hours text not null default '' check (char_length(hours) <= 60),
  open_24h boolean not null default false,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  capacity_liters numeric(6, 1) not null default 20 check (capacity_liters > 0 and capacity_liters <= 1000),
  fill_liters numeric(7, 1) not null default 0 check (fill_liters >= 0),
  status public.drop_point_status not null default 'menunggu',
  created_at timestamptz not null default now()
);
create index drop_points_status_idx on public.drop_points (status);
create index drop_points_owner_idx on public.drop_points (owner_id);

create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  user_id uuid not null references public.profiles (id) on delete cascade,
  drop_point_id uuid not null references public.drop_points (id) on delete restrict,
  liters_claimed numeric(5, 2) not null check (liters_claimed > 0 and liters_claimed <= 20),
  grade_claimed public.oil_grade not null default 'A',
  status public.deposit_status not null default 'menunggu',
  liters_verified numeric(5, 2) check (liters_verified > 0 and liters_verified <= 50),
  grade_verified public.oil_grade,
  points integer check (points >= 0),
  reject_reason text check (char_length(reject_reason) <= 200),
  verified_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  expires_at timestamptz not null default now() + interval '3 days'
);
create index deposits_user_idx on public.deposits (user_id, created_at desc);
create index deposits_dp_idx on public.deposits (drop_point_id, status);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  points integer not null check (points > 0),
  method public.payout_method not null,
  target text not null check (char_length(target) between 4 and 60),
  status public.payout_status not null default 'diajukan',
  admin_note text check (char_length(admin_note) <= 200),
  processed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index payouts_user_idx on public.payouts (user_id, created_at desc);
create index payouts_status_idx on public.payouts (status);

-- Buku besar poin: saldo = jumlah delta. Tidak pernah diubah, hanya ditambah.
create table public.points_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null check (reason in ('setoran', 'bagian_mitra', 'pencairan', 'pencairan_batal', 'koreksi_admin')),
  deposit_id uuid references public.deposits (id) on delete set null,
  payout_id uuid references public.payouts (id) on delete set null,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index points_ledger_user_idx on public.points_ledger (user_id, created_at desc);

create table public.pickups (
  id uuid primary key default gen_random_uuid(),
  drop_point_id uuid not null references public.drop_points (id) on delete restrict,
  collector_id uuid not null references public.profiles (id) on delete restrict,
  liters numeric(7, 1) not null check (liters > 0 and liters <= 2000),
  price_per_liter integer not null,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index pickups_dp_idx on public.pickups (drop_point_id, created_at desc);

-- ---------------------------------------------------------------- helper
create function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

create view public.point_balances with (security_invoker = true) as
  select user_id, coalesce(sum(delta), 0)::integer as balance
  from public.points_ledger group by user_id;

create function public.my_balance() returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(delta), 0)::integer from public.points_ledger where user_id = auth.uid()
$$;

-- Profil dibuat otomatis saat akun Supabase Auth dibuat (login OTP pertama).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone) values (new.id, new.phone) on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Peran hanya bisa diubah admin (lewat set_user_role). Pengguna boleh ubah nama dan lokasi kos.
create function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('tetesin.bypass', true) = 'on' then return new; end if;
  if new.role is distinct from old.role or new.phone is distinct from old.phone or new.id <> old.id then
    raise exception 'Peran dan nomor HP tidak bisa diubah dari sini' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile();

-- Pemilik drop point boleh ubah info tempat, tapi status, isi jerigen, dan pemilik hanya lewat fungsi.
create function public.protect_drop_point() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('tetesin.bypass', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    if not public.is_admin() then
      new.status := 'menunggu';
      new.fill_liters := 0;
      new.owner_id := auth.uid();
    end if;
    return new;
  end if;
  if not public.is_admin() and (new.status is distinct from old.status or new.fill_liters is distinct from old.fill_liters
      or new.owner_id is distinct from old.owner_id) then
    raise exception 'Status, isi jerigen, dan pemilik hanya bisa diubah lewat proses resmi' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger drop_points_protect before insert or update on public.drop_points
  for each row execute function public.protect_drop_point();

-- ---------------------------------------------------------------- RLS
alter table public.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.drop_points enable row level security;
alter table public.deposits enable row level security;
alter table public.payouts enable row level security;
alter table public.points_ledger enable row level security;
alter table public.pickups enable row level security;

create policy settings_read on public.settings for select using (true);
create policy settings_admin on public.settings for update using (public.is_admin()) with check (public.is_admin());

create policy profiles_read on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_update_self on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy dp_read on public.drop_points for select
  using (status = 'aktif' or owner_id = auth.uid() or public.is_admin());
create policy dp_insert on public.drop_points for insert to authenticated
  with check (auth.uid() is not null);
create policy dp_update on public.drop_points for update
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());

create policy deposits_read on public.deposits for select using (
  user_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.drop_points d where d.id = drop_point_id and d.owner_id = auth.uid())
);
create policy ledger_read on public.points_ledger for select using (user_id = auth.uid() or public.is_admin());
create policy payouts_read on public.payouts for select using (user_id = auth.uid() or public.is_admin());
create policy pickups_read on public.pickups for select using (
  collector_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.drop_points d where d.id = drop_point_id and d.owner_id = auth.uid())
);

-- ---------------------------------------------------------------- fungsi bisnis
create function public.points_for(p_liters numeric, p_grade public.oil_grade, p_share integer)
returns integer language sql stable set search_path = public as $$
  select floor(p_liters * s.price_per_liter * p_share / 100.0
    * (case when p_grade = 'A' then 1 else s.grade_b_factor end) / s.rupiah_per_point)::integer
  from public.settings s
$$;

create function public.create_deposit(p_drop_point uuid, p_liters numeric, p_grade public.oil_grade default 'A')
returns public.deposits
language plpgsql security definer set search_path = public as $$
declare
  s public.settings;
  dp public.drop_points;
  today_l numeric;
  pending int;
  rec public.deposits;
  tries int := 0;
begin
  if auth.uid() is null then raise exception 'Harus masuk dulu' using errcode = '28000'; end if;
  select * into s from public.settings;
  if p_liters is null or p_liters < 0.1 or p_liters > 20 then
    raise exception 'Jumlah liter harus antara 0,1 dan 20' using errcode = '22023';
  end if;
  select * into dp from public.drop_points where id = p_drop_point;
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
  select coalesce(sum(liters_claimed), 0) into today_l from public.deposits
    where user_id = auth.uid() and status in ('menunggu', 'diterima')
      and created_at >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  if today_l + p_liters > s.max_liters_per_day then
    raise exception 'Batas harian % liter terlewati', s.max_liters_per_day using errcode = '53400';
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

create function public.verify_deposit(p_code text, p_accept boolean, p_liters numeric default null,
  p_grade public.oil_grade default null, p_reason text default null)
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
    update public.deposits set status = 'ditolak', reject_reason = trim(p_reason), verified_by = auth.uid(), verified_at = now()
      where id = rec.id returning * into rec;
    return rec;
  end if;

  if p_liters is null or p_liters < 0.1 or p_liters > 50 then
    raise exception 'Hasil timbang harus antara 0,1 dan 50 liter' using errcode = '22023';
  end if;
  p_grade := coalesce(p_grade, rec.grade_claimed);
  if dp.fill_liters + p_liters > dp.capacity_liters then
    raise exception 'Jerigen penuh. Sisa muatan % liter', greatest(dp.capacity_liters - dp.fill_liters, 0) using errcode = '53400';
  end if;

  pts := public.points_for(p_liters, p_grade, s.depositor_share);
  mitra_pts := public.points_for(p_liters, p_grade, s.mitra_share);

  update public.deposits set status = 'diterima', liters_verified = round(p_liters, 2), grade_verified = p_grade,
    points = pts, verified_by = auth.uid(), verified_at = now()
    where id = rec.id returning * into rec;
  perform set_config('tetesin.bypass', 'on', true);
  update public.drop_points set fill_liters = fill_liters + round(p_liters, 1) where id = dp.id;
  perform set_config('tetesin.bypass', 'off', true);
  if pts > 0 then
    insert into public.points_ledger (user_id, delta, reason, deposit_id) values (rec.user_id, pts, 'setoran', rec.id);
  end if;
  if mitra_pts > 0 and dp.owner_id is not null then
    insert into public.points_ledger (user_id, delta, reason, deposit_id) values (dp.owner_id, mitra_pts, 'bagian_mitra', rec.id);
  end if;
  return rec;
end $$;

create function public.record_pickup(p_drop_point uuid, p_liters numeric, p_note text default null)
returns public.pickups
language plpgsql security definer set search_path = public as $$
declare
  dp public.drop_points;
  rec public.pickups;
begin
  if public.my_role() not in ('pengepul', 'admin') then
    raise exception 'Hanya pengepul yang bisa mencatat penjemputan' using errcode = '42501';
  end if;
  select * into dp from public.drop_points where id = p_drop_point for update;
  if not found then raise exception 'Drop point tidak ditemukan' using errcode = 'P0002'; end if;
  if p_liters is null or p_liters <= 0 or p_liters > dp.fill_liters + 1 then
    raise exception 'Liter diangkut harus antara 0 dan isi jerigen (% L)', dp.fill_liters using errcode = '22023';
  end if;
  insert into public.pickups (drop_point_id, collector_id, liters, price_per_liter, note)
    values (dp.id, auth.uid(), round(p_liters, 1), (select price_per_liter from public.settings), nullif(trim(p_note), ''))
    returning * into rec;
  perform set_config('tetesin.bypass', 'on', true);
  update public.drop_points set fill_liters = greatest(fill_liters - round(p_liters, 1), 0) where id = dp.id;
  perform set_config('tetesin.bypass', 'off', true);
  return rec;
end $$;

create function public.request_payout(p_points integer, p_method public.payout_method, p_target text)
returns public.payouts
language plpgsql security definer set search_path = public as $$
declare
  s public.settings;
  bal int;
  rec public.payouts;
begin
  if auth.uid() is null then raise exception 'Harus masuk dulu' using errcode = '28000'; end if;
  select * into s from public.settings;
  -- kunci baris profil supaya dua permintaan bersamaan tidak memakai saldo yang sama
  perform 1 from public.profiles where id = auth.uid() for update;
  if p_points is null or p_points < s.min_payout_points then
    raise exception 'Minimal pencairan % poin', s.min_payout_points using errcode = '22023';
  end if;
  if p_target is null or char_length(trim(p_target)) < 4 then
    raise exception 'Isi nomor tujuan' using errcode = '22023';
  end if;
  if exists (select 1 from public.payouts where user_id = auth.uid() and status = 'diajukan') then
    raise exception 'Masih ada pencairan yang diproses' using errcode = '53400';
  end if;
  bal := public.my_balance();
  if bal < p_points then
    raise exception 'Saldo poin tidak cukup (saldo %)', bal using errcode = '53400';
  end if;
  insert into public.payouts (user_id, points, method, target) values (auth.uid(), p_points, p_method, trim(p_target))
    returning * into rec;
  insert into public.points_ledger (user_id, delta, reason, payout_id) values (auth.uid(), -p_points, 'pencairan', rec.id);
  return rec;
end $$;

create function public.process_payout(p_id uuid, p_paid boolean, p_note text default null)
returns public.payouts
language plpgsql security definer set search_path = public as $$
declare rec public.payouts;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  select * into rec from public.payouts where id = p_id for update;
  if not found then raise exception 'Pencairan tidak ditemukan' using errcode = 'P0002'; end if;
  if rec.status <> 'diajukan' then raise exception 'Pencairan sudah %', rec.status using errcode = '55000'; end if;
  update public.payouts set status = case when p_paid then 'dibayar'::public.payout_status else 'ditolak' end,
    admin_note = nullif(trim(p_note), ''), processed_by = auth.uid(), processed_at = now()
    where id = p_id returning * into rec;
  if not p_paid then
    insert into public.points_ledger (user_id, delta, reason, payout_id, note)
      values (rec.user_id, rec.points, 'pencairan_batal', rec.id, nullif(trim(p_note), ''));
  end if;
  return rec;
end $$;

create function public.set_user_role(p_user uuid, p_role public.user_role)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'Pengguna tidak ditemukan' using errcode = 'P0002';
  end if;
  perform set_config('tetesin.bypass', 'on', true);
  update public.profiles set role = p_role where id = p_user;
  perform set_config('tetesin.bypass', 'off', true);
end $$;

create function public.set_drop_point_status(p_id uuid, p_status public.drop_point_status)
returns void language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  update public.drop_points set status = p_status where id = p_id returning owner_id into owner;
  if not found then raise exception 'Drop point tidak ditemukan' using errcode = 'P0002'; end if;
  -- pemilik drop point yang disetujui otomatis jadi mitra (admin tetap admin)
  if p_status = 'aktif' and owner is not null then
    perform set_config('tetesin.bypass', 'on', true);
    update public.profiles set role = 'mitra' where id = owner and role = 'kos';
    perform set_config('tetesin.bypass', 'off', true);
  end if;
end $$;

create function public.admin_adjust_points(p_user uuid, p_delta integer, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_note is null or char_length(trim(p_note)) < 3 then raise exception 'Tulis catatan koreksi' using errcode = '22023'; end if;
  insert into public.points_ledger (user_id, delta, reason, note) values (p_user, p_delta, 'koreksi_admin', trim(p_note));
end $$;

-- Drop point aktif terdekat dari sebuah titik (jarak lurus, meter).
create function public.nearest_drop_points(p_lat double precision, p_lng double precision, p_limit integer default 20)
returns table (id uuid, name text, address text, hours text, open_24h boolean, lat double precision, lng double precision,
  capacity_liters numeric, fill_liters numeric, distance_m integer)
language sql stable security invoker set search_path = public as $$
  select d.id, d.name, d.address, d.hours, d.open_24h, d.lat, d.lng, d.capacity_liters, d.fill_liters,
    round(2 * 6371000 * asin(sqrt(
      power(sin(radians(d.lat - p_lat) / 2), 2)
      + cos(radians(p_lat)) * cos(radians(d.lat)) * power(sin(radians(d.lng - p_lng) / 2), 2)
    )))::integer as distance_m
  from public.drop_points d
  where d.status = 'aktif'
  order by distance_m
  limit least(greatest(p_limit, 1), 100)
$$;

-- Tandai setoran yang lewat batas waktu. Jadwalkan dengan pg_cron (lihat README).
create function public.expire_old_deposits() returns integer
language sql security definer set search_path = public as $$
  with x as (update public.deposits set status = 'kedaluwarsa' where status = 'menunggu' and expires_at < now() returning 1)
  select count(*)::integer from x
$$;

-- ---------------------------------------------------------------- hak akses
revoke all on all tables in schema public from anon, authenticated;
grant select on public.settings, public.drop_points to anon;
grant select on public.settings, public.drop_points, public.deposits, public.points_ledger, public.payouts,
  public.pickups, public.point_balances to authenticated;
grant select, update (name, kos_lat, kos_lng) on public.profiles to authenticated;
grant insert (name, address, hours, open_24h, lat, lng, capacity_liters) on public.drop_points to authenticated;
grant update (name, address, hours, open_24h, lat, lng, capacity_liters) on public.drop_points to authenticated;
grant update (price_per_liter, depositor_share, mitra_share, grade_b_factor, rupiah_per_point, max_liters_per_day,
  max_pending_deposits, min_payout_points, updated_at) on public.settings to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.nearest_drop_points(double precision, double precision, integer) to anon, authenticated;
grant execute on function public.points_for(numeric, public.oil_grade, integer) to anon, authenticated;
-- dipakai di policy RLS, jadi anon juga perlu bisa memanggilnya
grant execute on function public.my_role(), public.is_admin() to anon;
grant execute on function public.my_role(), public.is_admin(), public.my_balance(),
  public.create_deposit(uuid, numeric, public.oil_grade),
  public.verify_deposit(text, boolean, numeric, public.oil_grade, text),
  public.record_pickup(uuid, numeric, text),
  public.request_payout(integer, public.payout_method, text),
  public.process_payout(uuid, boolean, text),
  public.set_user_role(uuid, public.user_role),
  public.set_drop_point_status(uuid, public.drop_point_status),
  public.admin_adjust_points(uuid, integer, text) to authenticated;
