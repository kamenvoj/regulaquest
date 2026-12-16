-- RegulaQuest · 40 · Simulace – záznam přístupů a označení kopie scénáře
-- * sim_access_log: kdo si kdy který scénář načetl (nejvýš jeden záznam za 10 minut na účet a scénář).
-- * Neviditelné označení kopie: do textů scénáře (úvod, zprávy, pokyny akcí, popisy pravidel) se vkládá kód účtu
--   zapsaný neviditelnými znaky (U+2060 / U+200B / U+200C). Zkopírovaný text nese kód s sebou; ve Studiu ho
--   „Dohledat únik“ přečte a dohledá účet. Uložené scénáře v databázi se nemění.
-- Lze spustit opakovaně.

create table if not exists public.sim_access_log (
  id          bigserial primary key,
  user_id     uuid references auth.users(id) on delete set null,
  scenario_id text not null,
  term_id     bigint,
  mark        text not null,
  at          timestamptz not null default now());
create index if not exists sim_access_log_mark on public.sim_access_log(mark);
create index if not exists sim_access_log_at on public.sim_access_log(at desc);
alter table public.sim_access_log enable row level security;

-- kód účtu pro scénář (8 hex znaků = 32 bitů)
create or replace function rq_private.wm_code(p_user uuid, p_scenario text) returns text
language sql immutable as $$ select substr(md5(coalesce(p_user::text, '') || '|' || p_scenario || '|rq-wm'), 1, 8) $$;
-- kód → neviditelné znaky: U+2060 (začátek/konec), U+200B = 0, U+200C = 1
create or replace function rq_private.wm_zw(p_code text) returns text
language plpgsql immutable as $$
declare v bigint := ('x' || p_code)::bit(32)::bigint; i int; out text := chr(8288);
begin
  for i in reverse 31..0 loop out := out || case when (v >> i) & 1 = 1 then chr(8204) else chr(8203) end; end loop;
  return out || chr(8288);
end $$;
-- definice s vloženým označením (za každý odstavec úvodu a zpráv, na konec vysvětlení pravidel)
create or replace function rq_private.wm_def(p_def jsonb, p_code text) returns jsonb
language plpgsql immutable as $$
declare d jsonb := p_def; z text := rq_private.wm_zw(p_code); k text; i int;
begin
  if d is null or jsonb_typeof(d) <> 'object' then return d; end if;
  if jsonb_typeof(d->'intro') = 'string' then d := jsonb_set(d, '{intro}', to_jsonb(replace(d->>'intro', E'\n\n', z || E'\n\n') || z)); end if;
  if jsonb_typeof(d->'messages') = 'object' then
    for k in select jsonb_object_keys(d->'messages') loop
      if jsonb_typeof(d->'messages'->k->'body') = 'string' then d := jsonb_set(d, array['messages', k, 'body'], to_jsonb(replace(d->'messages'->k->>'body', E'\n\n', z || E'\n\n') || z)); end if;
    end loop;
  end if;
  if jsonb_typeof(d->'rules') = 'array' then
    for i in 0..jsonb_array_length(d->'rules') - 1 loop
      if jsonb_typeof(d->'rules'->i->'bad') = 'string' then d := jsonb_set(d, array['rules', i::text, 'bad'], to_jsonb((d->'rules'->i->>'bad') || z)); end if;
      if jsonb_typeof(d->'rules'->i->'good') = 'string' then d := jsonb_set(d, array['rules', i::text, 'good'], to_jsonb((d->'rules'->i->>'good') || z)); end if;
    end loop;
  end if;
  return d;
end $$;
create or replace function rq_private.log_access(p_scenario text, p_term bigint, p_mark text) returns void
language sql security definer set search_path = public as $$
  insert into public.sim_access_log(user_id, scenario_id, term_id, mark)
  select auth.uid(), p_scenario, p_term, p_mark
   where not exists (select 1 from public.sim_access_log l where l.user_id = auth.uid() and l.scenario_id = p_scenario and l.at > now() - interval '10 minutes')
$$;

create or replace function public.rq_sim_scenario(p_id text, p_term bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare tj jsonb; tm uuid := rq_private.my_team(); team boolean := false; mk text := rq_private.wm_code(auth.uid(), p_id); res jsonb;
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
  perform rq_private.log_access(p_id, p_term, mk);
  res := (select jsonb_build_object('id', s.id, 'title', s.title, 'status', s.status, 'definition', rq_private.wm_def(s.definition, mk),
      'area', (select to_jsonb(a) from public.sim_areas a where a.id = s.module),
      'world', case when rq_private.sim_uses_world(s.definition) then rq_private.sim_world() end,
      'term', tj,
      'run', (select to_jsonb(r) - 'user_id' - 'driver' || jsonb_build_object('driving', r.driver is null or r.driver = auth.uid()) from public.sim_runs r
               where r.scenario_id = s.id and r.finished_at is null and r.term_id is not distinct from p_term
                 and (case when team then r.team_id is not distinct from tm and tm is not null else r.user_id = auth.uid() end)
               order by r.started_at desc limit 1))
    from public.sim_scenarios s where s.id = p_id);
  if res->'run'->'definition' is not null and jsonb_typeof(res->'run'->'definition') = 'object' then
    res := jsonb_set(res, '{run,definition}', rq_private.wm_def(res->'run'->'definition', mk)); end if;
  return res;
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
  return to_jsonb(r) - 'user_id' - 'driver' || case when r.definition is not null then jsonb_build_object('definition', rq_private.wm_def(r.definition, rq_private.wm_code(auth.uid(), r.scenario_id))) else '{}'::jsonb end;
end $$;

-- ---------- Studio ----------
create or replace function public.rq_sim_access_log(p_scenario text default null, p_limit int default 300) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('at', l.at, 'username', p.username, 'role', p.role, 'scenario_id', l.scenario_id, 'scenario', s.title,
      'term_id', l.term_id, 'mark', l.mark) order by l.at desc)
    from (select * from public.sim_access_log where p_scenario is null or scenario_id = p_scenario order by at desc limit least(coalesce(p_limit, 300), 2000)) l
    left join public.profiles p on p.user_id = l.user_id left join public.sim_scenarios s on s.id = l.scenario_id), '[]');
end $$;
-- kód z označení → účet (nejdřív podle záznamu přístupů, jinak přepočtem pro všechny účty a scénáře)
create or replace function public.rq_sim_trace(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c text := lower(trim(p_code));
begin
  perform rq_private.require_admin();
  return coalesce((select jsonb_agg(distinct jsonb_build_object('username', p.username, 'role', p.role, 'scenario_id', s.id, 'scenario', s.title,
      'first', (select min(l.at) from public.sim_access_log l where l.user_id = p.user_id and l.scenario_id = s.id),
      'last', (select max(l.at) from public.sim_access_log l where l.user_id = p.user_id and l.scenario_id = s.id),
      'loads', (select count(*) from public.sim_access_log l where l.user_id = p.user_id and l.scenario_id = s.id)))
    from public.profiles p cross join public.sim_scenarios s where rq_private.wm_code(p.user_id, s.id) = c), '[]');
end $$;

do $$ declare f text; begin
  foreach f in array array['public.rq_sim_scenario(text, bigint)', 'public.rq_sim_run(uuid)', 'public.rq_sim_access_log(text, integer)', 'public.rq_sim_trace(text)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
