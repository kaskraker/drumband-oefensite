-- Statistieken voor de oefensite (drumband.kunst-veredelt.be), in dezelfde Supabase als de Pannenkoekenbak.
-- Anoniem: enkel een willekeurig toestelnummer, geen namen of e-mailadressen.
-- Mag je opnieuw uitvoeren zonder schade.
--
-- STAP 1: vervang KIES-HIER-JE-CODE door een eigen lange code (bv. vier woorden). Zet die code nergens op GitHub.
-- STAP 2: plak alles in Supabase > SQL Editor en druk op Run.
-- STAP 3: open drumband.kunst-veredelt.be/statistiek.html en vul je code in.

create table if not exists oefen_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  device text not null check (length(device) <= 64),
  ev text not null check (length(ev) <= 32),
  page text check (length(page) <= 32),
  piece text check (length(piece) <= 64),
  part text check (length(part) <= 64),
  lvl text check (lvl in ('starter','gevorderd')),
  n int check (n between 0 and 1000),
  secs int check (secs between 0 and 14400),
  mob boolean,
  app boolean
);
create index if not exists oefen_events_at on oefen_events (at);
alter table oefen_events enable row level security;
revoke all on oefen_events from anon, authenticated;
grant insert on oefen_events to anon, authenticated;
grant usage on sequence oefen_events_id_seq to anon, authenticated;
drop policy if exists "oe_ins" on oefen_events;
create policy "oe_ins" on oefen_events for insert to anon, authenticated with check (true);

create table if not exists app_secret (k text primary key, v text not null);
alter table app_secret enable row level security;
revoke all on app_secret from anon, authenticated;
insert into app_secret (k, v) values ('oefensite', 'KIES-HIER-JE-CODE')
  on conflict (k) do update set v = excluded.v;

-- geeft de gebeurtenissen van de laatste dagen terug; het toestelnummer enkel als korte, onomkeerbare code
create or replace function oefen_stats(code text, dagen int default 120) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from app_secret where k = 'oefensite' and v = code) then
    perform pg_sleep(1.5);
    raise exception 'geen toegang' using errcode = '42501';
  end if;
  return (select coalesce(json_agg(json_build_array(
      extract(epoch from e.at)::bigint, substr(md5(e.device), 1, 10), e.ev, e.page, e.piece, e.part, e.lvl, e.n, e.secs, e.mob, e.app
    ) order by e.at), '[]'::json)
    from oefen_events e where e.at > now() - make_interval(days => least(greatest(dagen, 1), 400)));
end $$;
revoke all on function oefen_stats(text, int) from public;
grant execute on function oefen_stats(text, int) to anon, authenticated;
