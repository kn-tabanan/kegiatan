create table public.kegiatan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tanggal date not null,
  nama text not null check (char_length(nama) between 1 and 200),
  kategori text,
  lokasi text,
  keterangan text,
  links text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.kegiatan (user_id, tanggal desc);

alter table public.kegiatan enable row level security;

create policy "baca data sendiri" on public.kegiatan for select using (auth.uid() = user_id);
create policy "tambah data sendiri" on public.kegiatan for insert with check (auth.uid() = user_id);
create policy "ubah data sendiri" on public.kegiatan for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "hapus data sendiri" on public.kegiatan for delete using (auth.uid() = user_id);

create function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger kegiatan_updated before update on public.kegiatan
for each row execute function public.set_updated_at();

revoke all on table public.kegiatan from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.kegiatan to authenticated;
