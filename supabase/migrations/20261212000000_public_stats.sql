-- Angka dampak untuk halaman depan. Hanya total agregat, tanpa data pribadi, jadi aman dibaca pengunjung tanpa akun.
create or replace function public.public_stats()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'drop_points', (select count(*) from public.drop_points where status = 'aktif'),
    'liters_accepted', coalesce((select sum(liters_verified) from public.deposits where status = 'diterima'), 0),
    'liters_picked', coalesce((select sum(liters) from public.pickups), 0),
    'depositors', (select count(distinct user_id) from public.deposits where status = 'diterima')
  );
$$;
revoke all on function public.public_stats() from public;
grant execute on function public.public_stats() to anon, authenticated;
