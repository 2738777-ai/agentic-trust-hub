-- 屍潮守城 公開排行榜：貼到 Supabase 的 SQL Editor，按 Run 一次就好（跑第二次也不會壞）
-- 規則：誰都能新增一局、誰都能看榜；沒有人能改或刪別人的（連網頁也不行，只有你在後台可以）

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  device text not null check (char_length(device) between 8 and 40),
  name text not null check (char_length(name) between 1 and 12),
  score int not null check (score between 0 and 100000),
  kills int not null check (kills between 0 and 20000),
  team_kills int check (team_kills between 0 and 50000),
  weapon text not null check (weapon in ('步槍', '機槍', '弓箭', '榴彈')),
  diff int not null check (diff between 0 and 2),
  win int not null check (win in (0, 1)),
  seconds int check (seconds between 0 and 600),
  rules text check (char_length(rules) <= 20)
);
-- P3 起：帶上場的伴（救到的人取的名字），最多 8 個字，可以空著
alter table public.scores add column if not exists buddy text check (char_length(buddy) <= 8);
alter table public.scores enable row level security;
drop policy if exists "大家都能看分數" on public.scores;
drop policy if exists "大家都能新增一局" on public.scores;
create policy "大家都能看分數" on public.scores for select to anon, authenticated using (true);
create policy "大家都能新增一局" on public.scores for insert to anon, authenticated with check (true);
grant select, insert on public.scores to anon, authenticated;

-- 錄影：只准新增，網頁讀不到；你在後台看得到（之後拿高手的錄影給機器人學、也拿來驗分數）
create table if not exists public.replays (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  device text not null check (char_length(device) between 8 and 40),
  name text check (char_length(name) <= 12),
  score int,
  rules text check (char_length(rules) <= 20),
  data jsonb not null check (pg_column_size(data) < 200000)
);
alter table public.replays enable row level security;
drop policy if exists "大家都能新增錄影" on public.replays;
create policy "大家都能新增錄影" on public.replays for insert to anon, authenticated with check (true);
grant insert on public.replays to anon, authenticated;

-- 排行榜：同一台手機、同一個暱稱，只留最好的一局
create or replace view public.rank_best with (security_invoker = on) as
  select distinct on (device, name) device, name, score, kills, weapon, diff, win, created_at, buddy
  from public.scores
  order by device, name, score desc, created_at;
grant select on public.rank_best to anon, authenticated;
