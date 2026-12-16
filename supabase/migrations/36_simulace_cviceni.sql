-- RegulaQuest · 36 · Simulace – cvičení
-- * Cvičení (sim_exercises): scénář(e) a pravidla – přidělení scénáře (stejný / na výběr / náhodně), pokusy, varianta,
--   kdy studenti uvidí výsledky, procvičování po skončení. Samostatně; týmy přijdou v dalším kroku (mode = 'team').
-- * Termíny (sim_exercise_terms): pro každou paralelku (skupinu z Přístupů) vlastní čas od–do, živé / domácí, kód termínu.
-- * Host z jiné paralelky se připojí kódem termínu (sim_exercise_guests) – počítá se mu tento termín.
-- * Průchody ve cvičení nesou term_id a číslo pokusu; procvičování = průchody bez termínu.
-- Lze spustit opakovaně.

create table if not exists public.sim_exercises (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (length(title) between 1 and 200),
  note         text not null default '',
  scenarios    text[] not null default '{}',
  assign       text not null default 'same' check (assign in ('same', 'choice', 'random')),
  mode         text not null default 'solo' check (mode in ('solo', 'team')),
  attempts     integer not null default 0 check (attempts >= 0),          -- 0 = neomezeně, dokud běží termín
  score        text not null default 'best' check (score in ('best', 'last')),
  variant      text not null default 'attempt' check (variant in ('attempt', 'same')),
  results      text not null default 'finish' check (results in ('finish', 'close', 'manual')),
  released     boolean not null default false,
  practice     boolean not null default true,
  practice_until date,
  archived     boolean not null default false,
  created_at   timestamptz not null default now(),
  created_by   uuid,
  updated_at   timestamptz not null default now());
create table if not exists public.sim_exercise_terms (
  id           bigserial primary key,
  exercise_id  uuid not null references public.sim_exercises(id) on delete cascade,
  group_id     uuid references public.student_groups(id) on delete set null,
  label        text not null default '',
  live         boolean not null default false,
  opens_at     timestamptz not null,
  closes_at    timestamptz not null,
  code         text not null unique,
  check (closes_at > opens_at));
create index if not exists sim_exercise_terms_ex on public.sim_exercise_terms(exercise_id);
create table if not exists public.sim_exercise_guests (
  term_id      bigint not null references public.sim_exercise_terms(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  joined_at    timestamptz not null default now(),
  primary key (term_id, user_id));
alter table public.sim_runs add column if not exists term_id bigint references public.sim_exercise_terms(id) on delete set null;
alter table public.sim_runs add column if not exists attempt integer;
create index if not exists sim_runs_term on public.sim_runs(term_id) where term_id is not null;
alter table public.sim_exercises enable row level security;
alter table public.sim_exercise_terms enable row level security;
alter table public.sim_exercise_guests enable row level security;

-- ---------- pomocné ----------
-- termín cvičení, do kterého uživatel patří (host kódem má přednost před vlastní paralelkou)
create or replace function rq_private.my_term(p_exercise uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select t.id from public.sim_exercise_terms t join public.sim_exercise_guests g on g.term_id = t.id and g.user_id = auth.uid() where t.exercise_id = p_exercise order by g.joined_at desc limit 1),
    (select t.id from public.sim_exercise_terms t join public.profiles p on p.group_id = t.group_id and p.user_id = auth.uid() where t.exercise_id = p_exercise order by t.opens_at limit 1))
$$;
-- scénáře, které uživatel v cvičení smí hrát (náhodné přidělení je stálé: podle cvičení a účtu)
create or replace function rq_private.ex_scenarios(p_exercise uuid, p_user uuid default auth.uid()) returns text[]
language sql stable security definer set search_path = public as $$
  select case when e.assign = 'random' and cardinality(e.scenarios) > 0
              then array[e.scenarios[1 + abs(hashtext(e.id::text || p_user::text)) % cardinality(e.scenarios)]]
              when e.assign = 'same' then e.scenarios[1:1] else e.scenarios end
    from public.sim_exercises e where e.id = p_exercise
$$;
create or replace function rq_private.ex_results_visible(p_term bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select e.results = 'finish' or (e.results = 'close' and now() > t.closes_at) or (e.results = 'manual' and e.released)
    from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id where t.id = p_term
$$;
create or replace function rq_private.ex_seed(p_exercise uuid) returns integer
language sql immutable as $$ select 1 + abs(hashtext('rq-ex-' || p_exercise::text)) % 999983 $$;
create or replace function rq_private.gen_code() returns text
language plpgsql volatile as $$
declare c text; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  loop
    c := ''; for i in 1..6 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    exit when not exists (select 1 from public.sim_exercise_terms where code = c);
  end loop;
  return c;
end $$;
-- smí uživatel hrát scénář v termínu? (patří do termínu, termín běží – s 15 min rezervou na uložení, scénář je jeho)
create or replace function rq_private.can_play_term(p_term bigint, p_scenario text, p_grace boolean default false) returns boolean
language sql stable security definer set search_path = public as $$
  select public.rq_is_member() and exists (
    select 1 from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id
     where t.id = p_term and not e.archived and rq_private.my_term(e.id) = t.id
       and now() >= t.opens_at and now() <= t.closes_at + case when p_grace then interval '15 minutes' else interval '0' end
       and p_scenario = any(rq_private.ex_scenarios(e.id))
       and exists (select 1 from public.sim_scenarios s where s.id = p_scenario and (s.status = 'ready' or public.rq_is_admin())))
$$;

-- procvičování: scénář z cvičení, jehož termín uživateli skončil (a procvičování je zapnuté)
create or replace function rq_private.can_see_scenario(p_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.rq_is_admin() or (public.rq_is_member() and exists (
    select 1 from public.sim_scenarios s where s.id = p_id and s.status = 'ready' and (
      exists (select 1 from public.sim_scenario_groups g join public.profiles p on p.group_id = g.group_id
               where g.scenario_id = s.id and p.user_id = auth.uid() and g.visible_from <= rq_private.today_cz())
      or exists (select 1 from public.sim_exercises e join public.sim_exercise_terms t on t.id = rq_private.my_term(e.id)
                  where s.id = any(e.scenarios) and e.practice and not e.archived and t.closes_at < now()
                    and (e.practice_until is null or e.practice_until >= rq_private.today_cz())))))
$$;

-- ---------- student ----------
create or replace function public.rq_sim_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.rq_is_member() then return '[]'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'module', s.module, 'title', s.title, 'summary', s.summary, 'status', s.status,
      'minutes', s.definition->'minutes', 'role', s.definition->'role',
      'runs', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'started_at', r.started_at, 'finished_at', r.finished_at, 'result', r.result) order by r.started_at desc)
                          from public.sim_runs r where r.scenario_id = s.id and r.user_id = auth.uid() and r.term_id is null), '[]'))
      order by s.module, s.title)
    from public.sim_scenarios s where rq_private.can_see_scenario(s.id)), '[]');
end $$;

-- cvičení studenta: jeho termíny (nadcházející, běžící, skončené za posledních 60 dní)
create or replace function public.rq_sim_exercises() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.rq_is_member() then return '[]'; end if;
  return coalesce((select jsonb_agg(x order by (x->>'opens_at')) from (
    select jsonb_build_object('id', e.id, 'title', e.title, 'note', e.note, 'assign', e.assign, 'attempts', e.attempts, 'score', e.score, 'variant', e.variant,
        'results', e.results, 'practice', e.practice, 'term', t.id, 'label', t.label, 'live', t.live, 'opens_at', t.opens_at, 'closes_at', t.closes_at,
        'guest', exists (select 1 from public.sim_exercise_guests g where g.term_id = t.id and g.user_id = auth.uid()),
        'state', case when now() < t.opens_at then 'upcoming' when now() <= t.closes_at then 'open' else 'closed' end,
        'results_visible', rq_private.ex_results_visible(t.id),
        'scenarios', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'module', s.module, 'title', s.title, 'summary', s.summary, 'minutes', s.definition->'minutes', 'role', s.definition->'role'))
                                 from public.sim_scenarios s where s.id = any(rq_private.ex_scenarios(e.id)) and (s.status = 'ready' or public.rq_is_admin())), '[]'),
        'runs', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'scenario_id', r.scenario_id, 'attempt', r.attempt, 'started_at', r.started_at, 'finished_at', r.finished_at,
                                 'result', case when rq_private.ex_results_visible(t.id) then r.result end) order by r.started_at)
                            from public.sim_runs r where r.term_id = t.id and r.user_id = auth.uid()), '[]')) x
      from public.sim_exercises e join public.sim_exercise_terms t on t.id = rq_private.my_term(e.id)
     where not e.archived and t.closes_at > now() - interval '60 days') q), '[]');
end $$;

create or replace function public.rq_sim_exercise_join(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t record;
begin
  if not public.rq_is_member() then raise exception 'Přihlaste se.' using errcode = '42501'; end if;
  select * into t from public.sim_exercise_terms where code = upper(trim(p_code));
  if t.id is null then raise exception 'Kód termínu neplatí.'; end if;
  if now() > t.closes_at then raise exception 'Tento termín už skončil.'; end if;
  insert into public.sim_exercise_guests(term_id, user_id) values (t.id, auth.uid()) on conflict do nothing;
  return jsonb_build_object('term', t.id, 'exercise', t.exercise_id);
end $$;

-- scénář (s volitelným termínem cvičení); u cvičení vrací i údaje termínu a seed varianty
drop function if exists public.rq_sim_scenario(text);
create or replace function public.rq_sim_scenario(p_id text, p_term bigint default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tj jsonb;
begin
  if p_term is null then
    if not rq_private.can_see_scenario(p_id) then raise exception 'Simulace není dostupná.' using errcode = '42501'; end if;
  else
    if not exists (select 1 from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id
                    where t.id = p_term and rq_private.my_term(e.id) = t.id and p_id = any(rq_private.ex_scenarios(e.id))) then
      raise exception 'Simulace v tomto cvičení není dostupná.' using errcode = '42501'; end if;
    select jsonb_build_object('id', t.id, 'label', t.label, 'live', t.live, 'opens_at', t.opens_at, 'closes_at', t.closes_at,
        'state', case when now() < t.opens_at then 'upcoming' when now() <= t.closes_at then 'open' else 'closed' end,
        'exercise', jsonb_build_object('id', e.id, 'title', e.title, 'attempts', e.attempts, 'variant', e.variant, 'results', e.results),
        'results_visible', rq_private.ex_results_visible(t.id),
        'used', (select count(*) from public.sim_runs r where r.term_id = t.id and r.user_id = auth.uid()),
        'seed', case when e.variant = 'same' then rq_private.ex_seed(e.id) end)
      into tj from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id where t.id = p_term;
  end if;
  return (select jsonb_build_object('id', s.id, 'title', s.title, 'status', s.status, 'definition', s.definition,
      'area', (select to_jsonb(a) from public.sim_areas a where a.id = s.module),
      'world', case when rq_private.sim_uses_world(s.definition) then rq_private.sim_world() end,
      'term', tj,
      'run', (select to_jsonb(r) - 'user_id' from public.sim_runs r where r.scenario_id = s.id and r.user_id = auth.uid() and r.finished_at is null
                and r.term_id is not distinct from p_term order by r.started_at desc limit 1))
    from public.sim_scenarios s where s.id = p_id);
end $$;

-- uložení průběhu; s termínem = pokus ve cvičení (kontrola termínu a počtu pokusů)
drop function if exists public.rq_sim_save_run(text, uuid, jsonb, jsonb);
create or replace function public.rq_sim_save_run(p_scenario_id text, p_run uuid default null, p_state jsonb default '{}', p_result jsonb default null, p_term bigint default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid := p_run; d jsonb; n int; lim int;
begin
  if pg_column_size(p_state) > 200000 then raise exception 'Průběh je příliš velký.'; end if;
  if p_term is null then
    if not rq_private.can_see_scenario(p_scenario_id) then raise exception 'Simulace není dostupná.' using errcode = '42501'; end if;
  elsif not rq_private.can_play_term(p_term, p_scenario_id, v is not null) then
    raise exception 'Termín cvičení neběží – průběh nelze uložit.' using errcode = '42501';
  end if;
  if v is null then
    if p_term is not null then
      select count(*) into n from public.sim_runs where term_id = p_term and user_id = auth.uid();
      select e.attempts into lim from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id where t.id = p_term;
      if lim > 0 and n >= lim then raise exception 'Vyčerpali jste všechny pokusy v tomto cvičení.'; end if;
      if exists (select 1 from public.sim_runs where term_id = p_term and user_id = auth.uid() and finished_at is null) then
        raise exception 'Rozpracovaný pokus už máte – pokračujte v něm.'; end if;
    end if;
    select definition into d from public.sim_scenarios where id = p_scenario_id;
    insert into public.sim_runs(scenario_id, user_id, is_admin, state, definition, world, term_id, attempt)
    values (p_scenario_id, auth.uid(), public.rq_is_admin(), p_state, d, case when rq_private.sim_uses_world(d) then rq_private.sim_world() end,
            p_term, case when p_term is not null then n + 1 end)
    returning id into v;
  else
    update public.sim_runs set state = p_state, updated_at = now(),
           result = coalesce(p_result, result), finished_at = case when p_result is not null then coalesce(finished_at, now()) else finished_at end
     where id = v and user_id = auth.uid() and scenario_id = p_scenario_id and finished_at is null and term_id is not distinct from p_term;
    if not found then raise exception 'Průchod nelze uložit (je už uzavřený?).'; end if;
  end if;
  return v;
end $$;

-- vlastní průchod; ve cvičení se stav a výsledek ukážou, až to cvičení dovolí
create or replace function public.rq_sim_run(p_run uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.sim_runs where id = p_run and user_id = auth.uid();
  if r.id is null then return null; end if;
  if r.term_id is not null and r.finished_at is not null and not rq_private.ex_results_visible(r.term_id) and not public.rq_is_admin() then
    return jsonb_build_object('id', r.id, 'scenario_id', r.scenario_id, 'term_id', r.term_id, 'attempt', r.attempt, 'finished_at', r.finished_at, 'hidden', true,
      'results', (select e.results from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id where t.id = r.term_id),
      'closes_at', (select closes_at from public.sim_exercise_terms where id = r.term_id));
  end if;
  return to_jsonb(r) - 'user_id';
end $$;

-- ---------- Studio ----------
create or replace function public.rq_sim_exercises_admin() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  return jsonb_build_object(
    'exercises', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'note', e.note, 'scenarios', to_jsonb(e.scenarios), 'assign', e.assign, 'mode', e.mode,
        'attempts', e.attempts, 'score', e.score, 'variant', e.variant, 'results', e.results, 'released', e.released, 'practice', e.practice,
        'practice_until', e.practice_until, 'archived', e.archived, 'created_at', e.created_at, 'updated_at', e.updated_at,
        'terms', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'group_id', t.group_id, 'group', g.name, 'label', t.label, 'live', t.live,
              'opens_at', t.opens_at, 'closes_at', t.closes_at, 'code', t.code,
              'students', (select count(*) from public.profiles p where p.group_id = t.group_id and p.role = 'student' and p.active),
              'guests', (select count(*) from public.sim_exercise_guests x where x.term_id = t.id),
              'started', (select count(distinct r.user_id) from public.sim_runs r where r.term_id = t.id and not r.is_admin),
              'finished', (select count(distinct r.user_id) from public.sim_runs r where r.term_id = t.id and not r.is_admin and r.finished_at is not null))
            order by t.opens_at) from public.sim_exercise_terms t left join public.student_groups g on g.id = t.group_id where t.exercise_id = e.id), '[]'))
      order by e.archived, e.created_at desc) from public.sim_exercises e), '[]'),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.name) from public.student_groups g where g.active), '[]'),
    'scenarios', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'module', s.module, 'status', s.status) order by s.module, s.title) from public.sim_scenarios s), '[]'));
end $$;

create or replace function public.rq_sim_exercise_save(p_id uuid, p_patch jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid := p_id;
begin
  perform rq_private.require_admin();
  if v is null then
    insert into public.sim_exercises(title, created_by) values (coalesce(nullif(trim(p_patch->>'title'), ''), 'Nové cvičení'), auth.uid()) returning id into v;
  end if;
  update public.sim_exercises set
    title = coalesce(nullif(trim(p_patch->>'title'), ''), title),
    note = coalesce(p_patch->>'note', note),
    scenarios = case when p_patch ? 'scenarios' then array(select jsonb_array_elements_text(p_patch->'scenarios')) else scenarios end,
    assign = coalesce(p_patch->>'assign', assign), mode = coalesce(p_patch->>'mode', mode),
    attempts = coalesce((p_patch->>'attempts')::int, attempts), score = coalesce(p_patch->>'score', score),
    variant = coalesce(p_patch->>'variant', variant), results = coalesce(p_patch->>'results', results),
    released = coalesce((p_patch->>'released')::boolean, released), practice = coalesce((p_patch->>'practice')::boolean, practice),
    practice_until = case when p_patch ? 'practice_until' then nullif(p_patch->>'practice_until', '')::date else practice_until end,
    archived = coalesce((p_patch->>'archived')::boolean, archived), updated_at = now()
   where id = v;
  if exists (select 1 from public.sim_exercises e where e.id = v and exists (select 1 from unnest(e.scenarios) x where not exists (select 1 from public.sim_scenarios s where s.id = x))) then
    raise exception 'Cvičení odkazuje na neexistující scénář.'; end if;
  return v;
end $$;

-- kopie cvičení (nastavení bez termínů a výsledků) – např. na další semestr
create or replace function public.rq_sim_exercise_copy(p_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform rq_private.require_admin();
  insert into public.sim_exercises(title, note, scenarios, assign, mode, attempts, score, variant, results, practice, practice_until, created_by)
  select title || ' (kopie)', note, scenarios, assign, mode, attempts, score, variant, results, practice, practice_until, auth.uid() from public.sim_exercises where id = p_id
  returning id into v;
  if v is null then raise exception 'Cvičení nenalezeno.'; end if;
  return v;
end $$;

create or replace function public.rq_sim_exercise_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  if exists (select 1 from public.sim_runs r join public.sim_exercise_terms t on t.id = r.term_id where t.exercise_id = p_id and not r.is_admin) then
    raise exception 'Ve cvičení už jsou průchody studentů – cvičení můžete jen archivovat.'; end if;
  delete from public.sim_exercises where id = p_id;
end $$;

create or replace function public.rq_sim_term_save(p_id bigint, p_patch jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v bigint := p_id;
begin
  perform rq_private.require_admin();
  if v is null then
    insert into public.sim_exercise_terms(exercise_id, group_id, label, live, opens_at, closes_at, code)
    values ((p_patch->>'exercise_id')::uuid, nullif(p_patch->>'group_id', '')::uuid, coalesce(p_patch->>'label', ''), coalesce((p_patch->>'live')::boolean, false),
            coalesce((p_patch->>'opens_at')::timestamptz, now()), coalesce((p_patch->>'closes_at')::timestamptz, now() + interval '90 minutes'), rq_private.gen_code())
    returning id into v;
  else
    update public.sim_exercise_terms set
      group_id = case when p_patch ? 'group_id' then nullif(p_patch->>'group_id', '')::uuid else group_id end,
      label = coalesce(p_patch->>'label', label), live = coalesce((p_patch->>'live')::boolean, live),
      opens_at = coalesce((p_patch->>'opens_at')::timestamptz, opens_at), closes_at = coalesce((p_patch->>'closes_at')::timestamptz, closes_at),
      code = case when (p_patch->>'new_code')::boolean then rq_private.gen_code() else code end
     where id = v;
  end if;
  return v;
end $$;

create or replace function public.rq_sim_term_delete(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  if exists (select 1 from public.sim_runs where term_id = p_id and not is_admin) then raise exception 'V termínu už jsou průchody studentů.'; end if;
  delete from public.sim_exercise_terms where id = p_id;
end $$;

-- výsledky cvičení (jen správci; s přihlašovacími jmény): účastníci termínů a jejich pokusy
create or replace function public.rq_sim_exercise_results(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  return jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_object('term_id', u.term_id, 'user_id', u.user_id, 'username', p.username, 'guest', u.guest,
        'runs', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'scenario_id', r.scenario_id, 'attempt', r.attempt, 'started_at', r.started_at, 'updated_at', r.updated_at,
                    'finished_at', r.finished_at, 'result', r.result, 'day', round(((r.state->>'t')::numeric) / 24, 1)) order by r.started_at)
                  from public.sim_runs r where r.term_id = u.term_id and r.user_id = u.user_id), '[]'))
      order by p.username)
      from (select t.id term_id, p.user_id, false guest from public.sim_exercise_terms t join public.profiles p on p.group_id = t.group_id and p.role = 'student' and p.active
             where t.exercise_id = p_id
               and not exists (select 1 from public.sim_exercise_guests g join public.sim_exercise_terms t2 on t2.id = g.term_id where g.user_id = p.user_id and t2.exercise_id = p_id and t2.id <> t.id)
            union select g.term_id, g.user_id, true from public.sim_exercise_guests g join public.sim_exercise_terms t on t.id = g.term_id where t.exercise_id = p_id
            union select r.term_id, r.user_id, false from public.sim_runs r join public.sim_exercise_terms t on t.id = r.term_id
             where t.exercise_id = p_id and r.is_admin) u
      join public.profiles p on p.user_id = u.user_id), '[]'));
end $$;

-- průchod pro rozbor ve Studiu (definice, svět, stav)
create or replace function public.rq_sim_run_admin(p_run uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  return (select to_jsonb(r) - 'user_id' || jsonb_build_object('username', p.username) from public.sim_runs r left join public.profiles p on p.user_id = r.user_id where r.id = p_run);
end $$;

do $$ declare f text; begin
  foreach f in array array['public.rq_sim_list()', 'public.rq_sim_exercises()', 'public.rq_sim_exercise_join(text)', 'public.rq_sim_scenario(text, bigint)',
    'public.rq_sim_save_run(text, uuid, jsonb, jsonb, bigint)', 'public.rq_sim_run(uuid)', 'public.rq_sim_exercises_admin()', 'public.rq_sim_exercise_save(uuid, jsonb)',
    'public.rq_sim_exercise_copy(uuid)', 'public.rq_sim_exercise_delete(uuid)', 'public.rq_sim_term_save(bigint, jsonb)', 'public.rq_sim_term_delete(bigint)',
    'public.rq_sim_exercise_results(uuid)', 'public.rq_sim_run_admin(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
