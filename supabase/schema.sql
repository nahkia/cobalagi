-- Skema Supabase untuk Dashboard Keuangan Tempe (draf siap jalankan; sesuaikan sebelum produksi)
-- Mengikuti src/data/schemas.js. Setiap tabel transaksi memiliki unit_kode untuk multi-unit & RLS.

create table unit_usaha (
  id uuid primary key default gen_random_uuid(),
  kode text unique not null, nama text not null, wilayah text, klaster text, manager text, status text default 'Aktif'
);

create type app_role as enum ('admin','monev','manajemen','manager_unit');
create table profiles (
  user_id uuid primary key references auth.users on delete cascade,
  nama text, role app_role not null default 'manajemen',
  unit_kode text references unit_usaha(kode)            -- wajib diisi untuk manager_unit
);

create table penjualan (id uuid primary key default gen_random_uuid(), tanggal date not null, unit text not null references unit_usaha(kode),
  no_trx text, produk text, qty int, harga numeric, bruto numeric, retur_qty int default 0, retur_nilai numeric default 0, diskon numeric default 0, bersih numeric,
  jenis text check (jenis in ('Tunai','Kredit')), antarunit boolean default false, pelanggan text);
create table pembelian (id uuid primary key default gen_random_uuid(), tanggal date not null, unit text not null references unit_usaha(kode), bahan text, jumlah numeric, satuan text, harga numeric, total numeric, supplier text);
create table produksi (id uuid primary key default gen_random_uuid(), tanggal date not null, unit text not null references unit_usaha(kode), produk text, jumlah int,
  kedelai_kg numeric, kedelai_rp numeric, ragi_kg numeric, ragi_rp numeric, plastik_pcs numeric, plastik_rp numeric, gagal int, layak int);
create table bop (id uuid primary key default gen_random_uuid(), tanggal date not null, unit text not null references unit_usaha(kode), gas numeric, listrik numeric, air numeric, pemeliharaan numeric, penyusutan numeric, tkl numeric, total numeric);
create table kas_harian (id uuid primary key default gen_random_uuid(), tanggal date not null, unit text not null references unit_usaha(kode), masuk numeric, keluar numeric, ket text);
create table laba_rugi_bulanan (id uuid primary key default gen_random_uuid(), periode text not null, unit text not null references unit_usaha(kode), beban_operasional numeric, pendapatan_lain numeric, beban_lain numeric, beban_pajak numeric);
create table neraca (id uuid primary key default gen_random_uuid(), tanggal date not null, unit text not null references unit_usaha(kode), kas numeric, piutang numeric, persediaan numeric, aset_tetap numeric, utang_usaha numeric, pinjaman numeric, ekuitas_lain numeric, laba_berjalan numeric);
create table target (id uuid primary key default gen_random_uuid(), unit text not null references unit_usaha(kode), periode text not null, omzet numeric, laba numeric, hpp_pct numeric, bop_pct numeric);
create table riwayat_perubahan (id uuid primary key default gen_random_uuid(), waktu timestamptz default now(), pengguna text, tabel text, aksi text, ringkasan text, user_id uuid default auth.uid());

create index on penjualan (unit, tanggal); create index on pembelian (unit, tanggal); create index on produksi (unit, tanggal); create index on bop (unit, tanggal); create index on kas_harian (unit, tanggal);

-- ===== Row Level Security =====
create function app_role_of() returns app_role language sql stable security definer as $$ select role from profiles where user_id = auth.uid() $$;
create function app_unit_of() returns text language sql stable security definer as $$ select unit_kode from profiles where user_id = auth.uid() $$;

do $$ declare t text; begin
  foreach t in array array['penjualan','pembelian','produksi','bop','kas_harian','laba_rugi_bulanan','neraca','target'] loop
    execute format('alter table %I enable row level security', t);
    -- lihat: admin/monev/manajemen semua unit; manager_unit hanya unitnya
    execute format($f$create policy "baca_%1$s" on %1$I for select using (app_role_of() in ('admin','monev','manajemen') or (app_role_of()='manager_unit' and unit = app_unit_of()))$f$, t);
    -- tulis: admin & monev
    execute format($f$create policy "tulis_%1$s" on %1$I for all using (app_role_of() in ('admin','monev')) with check (app_role_of() in ('admin','monev'))$f$, t);
  end loop;
end $$;
alter table unit_usaha enable row level security;
create policy "baca_unit" on unit_usaha for select using (app_role_of() in ('admin','monev','manajemen') or kode = app_unit_of());
create policy "tulis_unit" on unit_usaha for all using (app_role_of() = 'admin') with check (app_role_of() = 'admin');
alter table profiles enable row level security;
create policy "profil_sendiri" on profiles for select using (user_id = auth.uid() or app_role_of() = 'admin');
create policy "kelola_profil" on profiles for all using (app_role_of() = 'admin') with check (app_role_of() = 'admin');
alter table riwayat_perubahan enable row level security;
create policy "baca_riwayat" on riwayat_perubahan for select using (app_role_of() in ('admin','monev'));
create policy "isi_riwayat" on riwayat_perubahan for insert with check (auth.uid() is not null);
