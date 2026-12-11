-- Tetesin: antrean persetujuan admin dan riwayat tindakan admin.
-- Aman dijalankan sekali di atas skema awal (20261211000000_init.sql). Tidak menghapus data apa pun.

-- ---------------------------------------------------------------- status drop point "ditolak"
-- Pengajuan yang ditolak dibedakan dari drop point aktif yang dinonaktifkan.
alter type public.drop_point_status add value if not exists 'ditolak';

alter table public.drop_points
  add column if not exists review_note text check (char_length(review_note) <= 200),
  add column if not exists reviewed_by uuid references public.profiles (id) on delete set null,
  add column if not exists reviewed_at timestamptz;

-- ---------------------------------------------------------------- riwayat tindakan admin
create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  note text check (char_length(note) <= 300),
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_log_created_idx on public.admin_log (created_at desc);
alter table public.admin_log enable row level security;
drop policy if exists admin_log_read on public.admin_log;
create policy admin_log_read on public.admin_log for select using (public.is_admin());

create or replace function public.log_admin(p_action text, p_type text, p_target text, p_note text default null,
  p_detail jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_log (actor_id, action, target_type, target_id, note, detail)
  values (auth.uid(), p_action, p_type, p_target, nullif(trim(p_note), ''), coalesce(p_detail, '{}'::jsonb))
$$;

-- ---------------------------------------------------------------- pengajuan peran pengepul
create table if not exists public.role_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.user_role not null check (role = 'pengepul'),
  note text not null check (char_length(note) between 10 and 300),
  status text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak')),
  review_note text check (char_length(review_note) <= 200),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists role_requests_one_pending on public.role_requests (user_id) where status = 'menunggu';
create index if not exists role_requests_status_idx on public.role_requests (status, created_at desc);
alter table public.role_requests enable row level security;
drop policy if exists role_requests_read on public.role_requests;
create policy role_requests_read on public.role_requests for select using (user_id = auth.uid() or public.is_admin());

create or replace function public.request_role(p_role public.user_role, p_note text)
returns public.role_requests language plpgsql security definer set search_path = public as $$
declare rec public.role_requests; cur public.user_role;
begin
  if auth.uid() is null then raise exception 'Harus masuk dulu' using errcode = '28000'; end if;
  if p_role <> 'pengepul' then raise exception 'Peran ini tidak bisa diajukan' using errcode = '22023'; end if;
  select role into cur from public.profiles where id = auth.uid();
  if cur = p_role or cur = 'admin' then raise exception 'Kamu sudah punya peran ini' using errcode = '55000'; end if;
  if p_note is null or char_length(trim(p_note)) < 10 then
    raise exception 'Ceritakan singkat usaha pengepulmu (minimal 10 huruf)' using errcode = '22023';
  end if;
  if exists (select 1 from public.role_requests where user_id = auth.uid() and status = 'menunggu') then
    raise exception 'Pengajuanmu masih ditinjau admin' using errcode = '53400';
  end if;
  insert into public.role_requests (user_id, role, note) values (auth.uid(), p_role, left(trim(p_note), 300)) returning * into rec;
  return rec;
end $$;

create or replace function public.review_role_request(p_id uuid, p_approve boolean, p_note text default null)
returns public.role_requests language plpgsql security definer set search_path = public as $$
declare rec public.role_requests;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  select * into rec from public.role_requests where id = p_id for update;
  if not found then raise exception 'Pengajuan tidak ditemukan' using errcode = 'P0002'; end if;
  if rec.status <> 'menunggu' then raise exception 'Pengajuan sudah %', rec.status using errcode = '55000'; end if;
  if not p_approve and (p_note is null or char_length(trim(p_note)) < 3) then
    raise exception 'Tulis alasan penolakan' using errcode = '22023';
  end if;
  update public.role_requests set status = case when p_approve then 'disetujui' else 'ditolak' end,
    review_note = nullif(trim(p_note), ''), reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_id returning * into rec;
  if p_approve then
    perform set_config('tetesin.bypass', 'on', true);
    update public.profiles set role = rec.role where id = rec.user_id and role <> 'admin';
    perform set_config('tetesin.bypass', 'off', true);
  end if;
  perform public.log_admin(case when p_approve then 'peran_disetujui' else 'peran_ditolak' end, 'role_request', p_id::text, p_note,
    jsonb_build_object('user_id', rec.user_id, 'role', rec.role));
  return rec;
end $$;

-- ---------------------------------------------------------------- tinjau drop point (dengan alasan)
drop function if exists public.set_drop_point_status(uuid, public.drop_point_status);
create or replace function public.set_drop_point_status(p_id uuid, p_status public.drop_point_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare dp public.drop_points;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_status::text in ('ditolak', 'nonaktif') and (p_note is null or char_length(trim(p_note)) < 3) then
    raise exception 'Tulis alasan untuk pemilik drop point' using errcode = '22023';
  end if;
  perform set_config('tetesin.bypass', 'on', true);
  update public.drop_points set status = p_status, review_note = nullif(trim(p_note), ''), reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_id returning * into dp;
  if not found then
    perform set_config('tetesin.bypass', 'off', true);
    raise exception 'Drop point tidak ditemukan' using errcode = 'P0002';
  end if;
  -- pemilik drop point yang disetujui otomatis jadi mitra (admin dan pengepul tetap)
  if p_status = 'aktif' and dp.owner_id is not null then
    update public.profiles set role = 'mitra' where id = dp.owner_id and role = 'kos';
  end if;
  perform set_config('tetesin.bypass', 'off', true);
  perform public.log_admin('drop_point_' || p_status::text, 'drop_point', p_id::text, p_note,
    jsonb_build_object('name', dp.name, 'owner_id', dp.owner_id));
end $$;

-- ---------------------------------------------------------------- pencairan, peran, koreksi: sekarang tercatat
create or replace function public.process_payout(p_id uuid, p_paid boolean, p_note text default null)
returns public.payouts
language plpgsql security definer set search_path = public as $$
declare rec public.payouts;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  select * into rec from public.payouts where id = p_id for update;
  if not found then raise exception 'Pencairan tidak ditemukan' using errcode = 'P0002'; end if;
  if rec.status <> 'diajukan' then raise exception 'Pencairan sudah %', rec.status using errcode = '55000'; end if;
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

create or replace function public.set_user_role(p_user uuid, p_role public.user_role)
returns void language plpgsql security definer set search_path = public as $$
declare old_role public.user_role;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  select role into old_role from public.profiles where id = p_user;
  if not found then raise exception 'Pengguna tidak ditemukan' using errcode = 'P0002'; end if;
  if p_user = auth.uid() and p_role <> 'admin' then
    raise exception 'Tidak bisa menurunkan peran admin sendiri' using errcode = '42501';
  end if;
  perform set_config('tetesin.bypass', 'on', true);
  update public.profiles set role = p_role where id = p_user;
  perform set_config('tetesin.bypass', 'off', true);
  perform public.log_admin('peran_diubah', 'user', p_user::text, null, jsonb_build_object('from', old_role, 'to', p_role));
end $$;

create or replace function public.admin_adjust_points(p_user uuid, p_delta integer, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_note is null or char_length(trim(p_note)) < 3 then raise exception 'Tulis catatan koreksi' using errcode = '22023'; end if;
  insert into public.points_ledger (user_id, delta, reason, note) values (p_user, p_delta, 'koreksi_admin', trim(p_note));
  perform public.log_admin('koreksi_poin', 'user', p_user::text, p_note, jsonb_build_object('delta', p_delta));
end $$;

-- Pengaturan harga lewat fungsi supaya tercatat di riwayat.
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
    updated_at = now()
  where id returning * into rec;
  perform public.log_admin('harga_diubah', 'settings', null, null, jsonb_build_object('before', before, 'after', to_jsonb(rec)));
  return rec;
end $$;

-- Admin menolak tiket setoran (misalnya tiket palsu atau drop point tutup). Menerima tetap lewat penimbangan mitra.
create or replace function public.admin_reject_deposit(p_code text, p_reason text)
returns public.deposits language plpgsql security definer set search_path = public as $$
declare rec public.deposits;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then raise exception 'Tulis alasan penolakan' using errcode = '22023'; end if;
  select * into rec from public.deposits where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Kode setoran tidak ditemukan' using errcode = 'P0002'; end if;
  if rec.status <> 'menunggu' then raise exception 'Setoran ini sudah %', rec.status using errcode = '55000'; end if;
  update public.deposits set status = 'ditolak', reject_reason = left(trim(p_reason), 200), verified_by = auth.uid(), verified_at = now()
    where id = rec.id returning * into rec;
  perform public.log_admin('setoran_ditolak', 'deposit', rec.code, p_reason, jsonb_build_object('user_id', rec.user_id));
  return rec;
end $$;

create or replace function public.admin_expire_deposits() returns integer
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  n := public.expire_old_deposits();
  if n > 0 then perform public.log_admin('setoran_kedaluwarsa', 'deposit', null, null, jsonb_build_object('count', n)); end if;
  return n;
end $$;

-- Ringkasan angka untuk halaman admin.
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
    'points_outstanding', (select coalesce(sum(delta), 0) from public.points_ledger)
  );
end $$;

-- Daftar pengguna untuk admin, dengan email akun (tidak bisa dibaca klien biasa).
create or replace function public.admin_users(p_q text default null, p_role public.user_role default null, p_limit integer default 100)
returns table (id uuid, name text, phone text, email text, role public.user_role, created_at timestamptz, balance integer)
language plpgsql stable security definer set search_path = public as $$
declare q text := nullif(trim(coalesce(p_q, '')), '');
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  return query
    select p.id, p.name, p.phone, u.email::text, p.role, p.created_at,
      coalesce((select sum(l.delta) from public.points_ledger l where l.user_id = p.id), 0)::integer
    from public.profiles p left join auth.users u on u.id = p.id
    where (p_role is null or p.role = p_role)
      and (q is null or p.name ilike '%' || q || '%' or u.email ilike '%' || q || '%'
        or p.phone like '%' || regexp_replace(regexp_replace(q, '\D', '', 'g'), '^0', '62') || '%' and q ~ '\d{4,}')
    order by p.created_at desc
    limit least(greatest(coalesce(p_limit, 100), 1), 300);
end $$;

-- ---------------------------------------------------------------- hak akses
grant select on public.admin_log, public.role_requests to authenticated;
revoke execute on function public.log_admin(text, text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.request_role(public.user_role, text), public.review_role_request(uuid, boolean, text),
  public.set_drop_point_status(uuid, public.drop_point_status, text), public.update_settings(jsonb),
  public.admin_reject_deposit(text, text), public.admin_expire_deposits(), public.admin_overview(),
  public.admin_users(text, public.user_role, integer) from public, anon;
grant execute on function public.request_role(public.user_role, text), public.review_role_request(uuid, boolean, text),
  public.set_drop_point_status(uuid, public.drop_point_status, text), public.update_settings(jsonb),
  public.admin_reject_deposit(text, text), public.admin_expire_deposits(), public.admin_overview(),
  public.admin_users(text, public.user_role, integer) to authenticated;
