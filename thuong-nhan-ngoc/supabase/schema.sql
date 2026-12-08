-- Chạy một lần trong Supabase → SQL Editor → New query → Run.
-- Mỗi bàn online là một dòng; toàn bộ trạng thái bàn nằm trong cột data (jsonb).
create table if not exists public.rooms (
  code text primary key check (code ~ '^[A-Z0-9]{4}$'),
  version integer not null default 1,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.rooms enable row level security;

drop policy if exists "rooms_select" on public.rooms;
drop policy if exists "rooms_insert" on public.rooms;
drop policy if exists "rooms_update" on public.rooms;
create policy "rooms_select" on public.rooms for select to anon, authenticated using (true);
create policy "rooms_insert" on public.rooms for insert to anon, authenticated with check (true);
create policy "rooms_update" on public.rooms for update to anon, authenticated using (true) with check (true);

-- Bật realtime cho bảng (nếu báo "already member" thì bỏ qua).
alter publication supabase_realtime add table public.rooms;

-- Dọn bàn bỏ quên quá 2 ngày (chạy tay khi cần, hoặc đặt lịch bằng pg_cron).
-- delete from public.rooms where updated_at < now() - interval '2 days';
