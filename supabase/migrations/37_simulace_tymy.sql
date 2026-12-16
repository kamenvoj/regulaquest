-- RegulaQuest · 37 · Simulace – týmy
-- * Stálé týmy v paralelce (sim_teams): student tým založí (automatický název bez jmen, např. „Tým Argon“) a ostatní
--   se přidají kódem; správce složení upraví. Student je nejvýš v jednom týmu své paralelky.
-- * Cvičení v týmech (sim_exercises.mode = 'team'): tým má jeden společný průchod, výsledek patří všem členům.
--   Úkony dělá člen, který má řízení (sim_runs.driver); ostatní sledují a řízení si mohou převzít.
-- Lze spustit opakovaně.

create table if not exists public.sim_teams (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid references public.student_groups(id) on delete cascade,
  name        text not null,
  code        text not null unique,
  created_at  timestamptz not null default now(),
  created_by  uuid);
create table if not exists public.sim_team_members (
  team_id     uuid not null references public.sim_teams(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  joined_at   timestamptz not null default now(),
  primary key (team_id, user_id));
create index if not exists sim_team_members_user on public.sim_team_members(user_id);
alter table public.sim_teams enable row level security;
alter table public.sim_team_members enable row level security;
alter table public.sim_runs add column if not exists team_id uuid references public.sim_teams(id) on delete set null;
alter table public.sim_runs add column if not exists driver uuid;
alter table public.sim_runs add column if not exists driver_at timestamptz;
create index if not exists sim_runs_team on public.sim_runs(team_id) where team_id is not null;

-- kódy termínů i týmů se nesmí plést
create or replace function rq_private.gen_code() returns text
language plpgsql volatile as $$
declare c text; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  loop
    c := ''; for i in 1..6 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    exit when not exists (select 1 from public.sim_exercise_terms where code = c) and not exists (select 1 from public.sim_teams where code = c);
  end loop;
  return c;
end $$;

-- tým uživatele (v jeho paralelce; host jiné paralelky si bere tým s sebou)
create or replace function rq_private.my_team() returns uuid
language sql stable security definer set search_path = public as $$
  select m.team_id from public.sim_team_members m where m.user_id = auth.uid() order by m.joined_at desc limit 1
$$;
create or replace function rq_private.team_name(p_group uuid) returns text
language plpgsql volatile security definer set search_path = public as $$
declare w text[] := array['Argon','Bor','Cín','Draslík','Fluor','Galium','Helium','Chrom','Iridium','Jod','Kobalt','Lithium','Mangan','Neon',
  'Osmium','Platina','Rhodium','Selen','Titan','Uran','Vanad','Wolfram','Xenon','Zinek','Zlato','Stříbro','Měď','Nikl','Hořčík','Křemík','Kyslík','Dusík'];
  n text; i int := 0;
begin
  loop
    n := 'Tým ' || w[1 + floor(random() * array_length(w, 1))::int];
    if i > 40 then n := n || ' ' || (2 + floor(random() * 98))::int; end if;
    exit when not exists (select 1 from public.sim_teams where group_id is not distinct from p_group and name = n);
    i := i + 1;
  end loop;
  return n;
end $$;
create or replace function rq_private.team_json(p_team uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', t.id, 'name', t.name, 'code', t.code, 'group_id', t.group_id,
    'members', coalesce((select jsonb_agg(jsonb_build_object('username', p.username, 'me', m.user_id = auth.uid()) order by m.joined_at)
                           from public.sim_team_members m join public.profiles p on p.user_id = m.user_id where m.team_id = t.id), '[]'))
    from public.sim_teams t where t.id = p_team
$$;

-- ---------- student: tým ----------
create or replace function public.rq_sim_team_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.rq_is_member() then rq_private.team_json(rq_private.my_team()) end
$$;
create or replace function public.rq_sim_team_create() returns jsonb
language plpgsql security definer set search_path = public as $$
declare g uuid; t uuid;
begin
  if not public.rq_is_member() then raise exception 'Přihlaste se.' using errcode = '42501'; end if;
  select group_id into g from public.profiles where user_id = auth.uid();
  delete from public.sim_team_members where user_id = auth.uid();
  insert into public.sim_teams(group_id, name, code, created_by) values (g, rq_private.team_name(g), rq_private.gen_code(), auth.uid()) returning id into t;
  insert into public.sim_team_members(team_id, user_id) values (t, auth.uid());
  delete from public.sim_teams x where not exists (select 1 from public.sim_team_members m where m.team_id = x.id) and not exists (select 1 from public.sim_runs r where r.team_id = x.id);
  return rq_private.team_json(t);
end $$;
create or replace function public.rq_sim_team_join(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if not public.rq_is_member() then raise exception 'Přihlaste se.' using errcode = '42501'; end if;
  select id into t from public.sim_teams where code = upper(trim(p_code));
  if t is null then raise exception 'Kód týmu neplatí.'; end if;
  if (select count(*) from public.sim_team_members where team_id = t) >= 8 then raise exception 'Tým je plný (nejvýš 8 členů).'; end if;
  delete from public.sim_team_members where user_id = auth.uid() and team_id <> t;
  insert into public.sim_team_members(team_id, user_id) values (t, auth.uid()) on conflict do nothing;
  delete from public.sim_teams x where not exists (select 1 from public.sim_team_members m where m.team_id = x.id) and not exists (select 1 from public.sim_runs r where r.team_id = x.id);
  return rq_private.team_json(t);
end $$;
create or replace function public.rq_sim_team_leave() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.sim_team_members where user_id = auth.uid();
  delete from public.sim_teams x where not exists (select 1 from public.sim_team_members m where m.team_id = x.id) and not exists (select 1 from public.sim_runs r where r.team_id = x.id);
end $$;

-- ---------- průchody: tým ----------
-- průchod, ke kterému má uživatel přístup (vlastní, nebo týmový)
create or replace function rq_private.run_mine(p_run uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sim_runs r where r.id = p_run and (r.user_id = auth.uid() or (r.team_id is not null and r.team_id = rq_private.my_team())))
$$;

create or replace function public.rq_sim_exercises() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tm uuid := rq_private.my_team();
begin
  if not public.rq_is_member() then return '[]'; end if;
  return coalesce((select jsonb_agg(x order by (x->>'opens_at')) from (
    select jsonb_build_object('id', e.id, 'title', e.title, 'note', e.note, 'assign', e.assign, 'mode', e.mode, 'attempts', e.attempts, 'score', e.score, 'variant', e.variant,
        'results', e.results, 'practice', e.practice, 'term', t.id, 'label', t.label, 'live', t.live, 'opens_at', t.opens_at, 'closes_at', t.closes_at,
        'guest', exists (select 1 from public.sim_exercise_guests g where g.term_id = t.id and g.user_id = auth.uid()),
        'state', case when now() < t.opens_at then 'upcoming' when now() <= t.closes_at then 'open' else 'closed' end,
        'results_visible', rq_private.ex_results_visible(t.id),
        'scenarios', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'module', s.module, 'title', s.title, 'summary', s.summary, 'minutes', s.definition->'minutes', 'role', s.definition->'role'))
                                 from public.sim_scenarios s where s.id = any(rq_private.ex_scenarios(e.id, case when e.mode = 'team' and tm is not null then tm else auth.uid() end)) and (s.status = 'ready' or public.rq_is_admin())), '[]'),
        'runs', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'scenario_id', r.scenario_id, 'attempt', r.attempt, 'started_at', r.started_at, 'finished_at', r.finished_at,
                                 'result', case when rq_private.ex_results_visible(t.id) then r.result end) order by r.started_at)
                            from public.sim_runs r where r.term_id = t.id and (case when e.mode = 'team' then r.team_id is not distinct from tm and tm is not null else r.user_id = auth.uid() end)), '[]')) x
      from public.sim_exercises e join public.sim_exercise_terms t on t.id = rq_private.my_term(e.id)
     where not e.archived and t.closes_at > now() - interval '60 days') q), '[]');
end $$;

-- týmové cvičení: náhodné přidělení podle týmu (ex_scenarios bere „klíč“ uživatele nebo týmu)
create or replace function rq_private.can_play_term(p_term bigint, p_scenario text, p_grace boolean default false) returns boolean
language sql stable security definer set search_path = public as $$
  select public.rq_is_member() and exists (
    select 1 from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id
     where t.id = p_term and not e.archived and rq_private.my_term(e.id) = t.id
       and now() >= t.opens_at and now() <= t.closes_at + case when p_grace then interval '15 minutes' else interval '0' end
       and (e.mode <> 'team' or rq_private.my_team() is not null)
       and p_scenario = any(rq_private.ex_scenarios(e.id, case when e.mode = 'team' then rq_private.my_team() else auth.uid() end))
       and exists (select 1 from public.sim_scenarios s where s.id = p_scenario and (s.status = 'ready' or public.rq_is_admin())))
$$;

create or replace function public.rq_sim_scenario(p_id text, p_term bigint default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tj jsonb; tm uuid := rq_private.my_team(); team boolean := false;
begin
  if p_term is null then
    if not rq_private.can_see_scenario(p_id) then raise exception 'Simulace není dostupná.' using errcode = '42501'; end if;
  else
    select e.mode = 'team' into team from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id where t.id = p_term;
    if not exists (select 1 from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id
                    where t.id = p_term and rq_private.my_term(e.id) = t.id and p_id = any(rq_private.ex_scenarios(e.id, case when team and tm is not null then tm else auth.uid() end))) then
      raise exception 'Simulace v tomto cvičení není dostupná.' using errcode = '42501'; end if;
    select jsonb_build_object('id', t.id, 'label', t.label, 'live', t.live, 'opens_at', t.opens_at, 'closes_at', t.closes_at,
        'state', case when now() < t.opens_at then 'upcoming' when now() <= t.closes_at then 'open' else 'closed' end,
        'exercise', jsonb_build_object('id', e.id, 'title', e.title, 'attempts', e.attempts, 'variant', e.variant, 'results', e.results, 'mode', e.mode),
        'results_visible', rq_private.ex_results_visible(t.id),
        'team', case when team then rq_private.team_json(tm) end,
        'used', (select count(*) from public.sim_runs r where r.term_id = t.id and (case when team then r.team_id is not distinct from tm and tm is not null else r.user_id = auth.uid() end)),
        'seed', case when e.variant = 'same' then rq_private.ex_seed(e.id) end)
      into tj from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id where t.id = p_term;
  end if;
  return (select jsonb_build_object('id', s.id, 'title', s.title, 'status', s.status, 'definition', s.definition,
      'area', (select to_jsonb(a) from public.sim_areas a where a.id = s.module),
      'world', case when rq_private.sim_uses_world(s.definition) then rq_private.sim_world() end,
      'term', tj,
      'run', (select to_jsonb(r) - 'user_id' - 'driver' || jsonb_build_object('driving', r.driver is null or r.driver = auth.uid()) from public.sim_runs r
               where r.scenario_id = s.id and r.finished_at is null and r.term_id is not distinct from p_term
                 and (case when team then r.team_id is not distinct from tm and tm is not null else r.user_id = auth.uid() end)
               order by r.started_at desc limit 1))
    from public.sim_scenarios s where s.id = p_id);
end $$;

create or replace function public.rq_sim_save_run(p_scenario_id text, p_run uuid default null, p_state jsonb default '{}', p_result jsonb default null, p_term bigint default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid := p_run; d jsonb; n int; lim int; team boolean := false; tm uuid := rq_private.my_team(); r record;
begin
  if pg_column_size(p_state) > 200000 then raise exception 'Průběh je příliš velký.'; end if;
  if p_term is null then
    if not rq_private.can_see_scenario(p_scenario_id) then raise exception 'Simulace není dostupná.' using errcode = '42501'; end if;
  else
    if not rq_private.can_play_term(p_term, p_scenario_id, v is not null) then raise exception 'Termín cvičení neběží – průběh nelze uložit.' using errcode = '42501'; end if;
    select e.mode = 'team' into team from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id where t.id = p_term;
  end if;
  if v is null then
    if p_term is not null then
      select count(*) into n from public.sim_runs where term_id = p_term and (case when team then team_id = tm else user_id = auth.uid() end);
      select e.attempts into lim from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id where t.id = p_term;
      if lim > 0 and n >= lim then raise exception 'Vyčerpali jste všechny pokusy v tomto cvičení.'; end if;
      if exists (select 1 from public.sim_runs where term_id = p_term and finished_at is null and (case when team then team_id = tm else user_id = auth.uid() end)) then
        raise exception 'Rozpracovaný pokus už máte – pokračujte v něm.'; end if;
    end if;
    select definition into d from public.sim_scenarios where id = p_scenario_id;
    insert into public.sim_runs(scenario_id, user_id, is_admin, state, definition, world, term_id, attempt, team_id, driver, driver_at)
    values (p_scenario_id, auth.uid(), public.rq_is_admin(), p_state, d, case when rq_private.sim_uses_world(d) then rq_private.sim_world() end,
            p_term, case when p_term is not null then n + 1 end, case when team then tm end, case when team then auth.uid() end, case when team then now() end)
    returning id into v;
  else
    select * into r from public.sim_runs where id = v and scenario_id = p_scenario_id and term_id is not distinct from p_term and rq_private.run_mine(v);
    if r.id is null or r.finished_at is not null then raise exception 'Průchod nelze uložit (je už uzavřený?).'; end if;
    if r.team_id is not null and r.driver is not null and r.driver <> auth.uid() then raise exception 'Řízení převzal jiný člen týmu.' using errcode = 'P0001', hint = 'driver'; end if;
    update public.sim_runs set state = p_state, updated_at = now(), driver_at = case when team_id is not null then now() else driver_at end,
           result = coalesce(p_result, result), finished_at = case when p_result is not null then coalesce(finished_at, now()) else finished_at end
     where id = v;
  end if;
  return v;
end $$;

-- týmový průchod: sledování (stav + kdo řídí) a převzetí řízení
create or replace function public.rq_sim_run_watch(p_run uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not rq_private.run_mine(p_run) then return null; end if;
  return (select jsonb_build_object('id', r.id, 'state', r.state, 'updated_at', r.updated_at, 'finished_at', r.finished_at,
      'driving', r.driver is null or r.driver = auth.uid(), 'driver', (select p.username from public.profiles p where p.user_id = r.driver), 'driver_at', r.driver_at)
    from public.sim_runs r where r.id = p_run);
end $$;
create or replace function public.rq_sim_take_control(p_run uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not rq_private.run_mine(p_run) then raise exception 'Průchod nenalezen.' using errcode = '42501'; end if;
  update public.sim_runs set driver = auth.uid(), driver_at = now() where id = p_run and finished_at is null and team_id is not null;
  return (select jsonb_build_object('state', state, 'updated_at', updated_at) from public.sim_runs where id = p_run);
end $$;

create or replace function public.rq_sim_run(p_run uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.sim_runs where id = p_run and rq_private.run_mine(p_run);
  if r.id is null then return null; end if;
  if r.term_id is not null and r.finished_at is not null and not rq_private.ex_results_visible(r.term_id) and not public.rq_is_admin() then
    return jsonb_build_object('id', r.id, 'scenario_id', r.scenario_id, 'term_id', r.term_id, 'attempt', r.attempt, 'finished_at', r.finished_at, 'hidden', true,
      'results', (select e.results from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id where t.id = r.term_id),
      'closes_at', (select closes_at from public.sim_exercise_terms where id = r.term_id));
  end if;
  return to_jsonb(r) - 'user_id' - 'driver';
end $$;

-- posouzení a ruční zásahy fungují i pro týmový průchod (kterýkoli člen)
create or replace function public.rq_sim_review_submit(p_run uuid, p_key text, p_action text, p_label text default '', p_payload jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.sim_runs where id = p_run and finished_at is null and rq_private.run_mine(p_run)) then
    raise exception 'Průchod nenalezen nebo je uzavřený.' using errcode = '42501'; end if;
  if pg_column_size(p_payload) > 50000 then raise exception 'Odesílaný obsah je příliš velký.'; end if;
  insert into public.sim_reviews(run_id, key, action_id, label, payload)
  values (p_run, left(p_key, 120), left(p_action, 80), left(coalesce(p_label, ''), 300), p_payload)
  on conflict (run_id, key) do nothing;
end $$;
create or replace function public.rq_sim_updates(p_run uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not rq_private.run_mine(p_run) then raise exception 'Průchod nenalezen.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'key', key, 'verdict', verdict, 'comment', comment) order by decided_at)
                           from public.sim_reviews where run_id = p_run and status = 'done' and not applied), '[]'),
    'interventions', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'event_id', event_id, 'note', note) order by id)
                           from public.sim_interventions where run_id = p_run and not applied), '[]'));
end $$;
create or replace function public.rq_sim_updates_ack(p_run uuid, p_reviews bigint[] default '{}', p_interventions bigint[] default '{}') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not rq_private.run_mine(p_run) then raise exception 'Průchod nenalezen.' using errcode = '42501'; end if;
  update public.sim_reviews set applied = true where run_id = p_run and id = any(coalesce(p_reviews, '{}'));
  update public.sim_interventions set applied = true where run_id = p_run and id = any(coalesce(p_interventions, '{}'));
end $$;

-- ---------- Studio ----------
create or replace function public.rq_sim_teams_admin(p_group uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'code', t.code, 'group_id', t.group_id, 'group', g.name, 'created_at', t.created_at,
      'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'username', p.username) order by p.username)
                             from public.sim_team_members m join public.profiles p on p.user_id = m.user_id where m.team_id = t.id), '[]'),
      'runs', (select count(*) from public.sim_runs r where r.team_id = t.id)) order by g.name, t.name)
    from public.sim_teams t left join public.student_groups g on g.id = t.group_id
   where p_group is null or t.group_id = p_group), '[]');
end $$;
-- studenti paralelky a jejich tým (pro rozdělování ve Studiu)
create or replace function public.rq_sim_group_students(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', p.user_id, 'username', p.username,
      'team_id', (select m.team_id from public.sim_team_members m where m.user_id = p.user_id order by m.joined_at desc limit 1)) order by p.username)
    from public.profiles p where p.group_id = p_group and p.role = 'student' and p.active), '[]');
end $$;
-- p_op: 'create' (p_group), 'move' (p_user → p_team, prázdné p_team = odebrat z týmu), 'delete' (p_team; jen bez průchodů, jinak se jen vyprázdní)
create or replace function public.rq_sim_team_admin(p_op text, p_team uuid default null, p_user uuid default null, p_group uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  perform rq_private.require_admin();
  if p_op = 'create' then
    insert into public.sim_teams(group_id, name, code, created_by) values (p_group, rq_private.team_name(p_group), rq_private.gen_code(), auth.uid()) returning id into t;
    return t;
  elsif p_op = 'move' then
    delete from public.sim_team_members where user_id = p_user;
    if p_team is not null then insert into public.sim_team_members(team_id, user_id) values (p_team, p_user); end if;
    return p_team;
  elsif p_op = 'delete' then
    delete from public.sim_team_members where team_id = p_team;
    delete from public.sim_teams where id = p_team and not exists (select 1 from public.sim_runs r where r.team_id = p_team);
    return null;
  end if;
  raise exception 'Neznámá operace.';
end $$;

-- výsledky cvičení: u týmového cvičení se členům počítají průchody týmu
create or replace function public.rq_sim_exercise_results(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare team boolean;
begin
  perform rq_private.require_admin();
  select mode = 'team' into team from public.sim_exercises where id = p_id;
  return jsonb_build_object('mode', case when team then 'team' else 'solo' end,
    'rows', coalesce((select jsonb_agg(jsonb_build_object('term_id', u.term_id, 'user_id', u.user_id, 'username', p.username, 'guest', u.guest,
        'team', (select t.name from public.sim_team_members m join public.sim_teams t on t.id = m.team_id where m.user_id = u.user_id limit 1),
        'runs', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'scenario_id', r.scenario_id, 'attempt', r.attempt, 'started_at', r.started_at, 'updated_at', r.updated_at,
                    'finished_at', r.finished_at, 'result', r.result, 'day', round(((r.state->>'t')::numeric) / 24, 1)) order by r.started_at)
                  from public.sim_runs r where r.term_id = u.term_id
                    and (r.user_id = u.user_id or (team and r.team_id in (select m.team_id from public.sim_team_members m where m.user_id = u.user_id)))), '[]'))
      order by p.username)
      from (select t.id term_id, p.user_id, false guest from public.sim_exercise_terms t join public.profiles p on p.group_id = t.group_id and p.role = 'student' and p.active
             where t.exercise_id = p_id
               and not exists (select 1 from public.sim_exercise_guests g join public.sim_exercise_terms t2 on t2.id = g.term_id where g.user_id = p.user_id and t2.exercise_id = p_id and t2.id <> t.id)
            union select g.term_id, g.user_id, true from public.sim_exercise_guests g join public.sim_exercise_terms t on t.id = g.term_id where t.exercise_id = p_id
            union select r.term_id, r.user_id, false from public.sim_runs r join public.sim_exercise_terms t on t.id = r.term_id
             where t.exercise_id = p_id and r.is_admin) u
      join public.profiles p on p.user_id = u.user_id), '[]'));
end $$;

do $$ declare f text; begin
  foreach f in array array['public.rq_sim_team_mine()', 'public.rq_sim_team_create()', 'public.rq_sim_team_join(text)', 'public.rq_sim_team_leave()',
    'public.rq_sim_exercises()', 'public.rq_sim_scenario(text, bigint)', 'public.rq_sim_save_run(text, uuid, jsonb, jsonb, bigint)', 'public.rq_sim_run_watch(uuid)',
    'public.rq_sim_take_control(uuid)', 'public.rq_sim_run(uuid)', 'public.rq_sim_review_submit(uuid, text, text, text, jsonb)', 'public.rq_sim_updates(uuid)',
    'public.rq_sim_updates_ack(uuid, bigint[], bigint[])', 'public.rq_sim_teams_admin(uuid)', 'public.rq_sim_group_students(uuid)', 'public.rq_sim_team_admin(text, uuid, uuid, uuid)',
    'public.rq_sim_exercise_results(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
