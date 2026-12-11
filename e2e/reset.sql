-- HANYA untuk database uji lokal: mengosongkan semua data aplikasi dan akun.
truncate public.pickups, public.points_ledger, public.payouts, public.deposits, public.drop_points cascade;
delete from auth.users;
update public.settings set price_per_liter = 7000, depositor_share = 70;
