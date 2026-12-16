-- RegulaQuest · 38 · Simulace – živý panel vyučujícího
-- * rq_sim_live: stav termínu cvičení pro vyučujícího (jen správci, s přihlašovacími jmény) – kdo nezačal / hraje / odevzdal,
--   den simulace, fáze, ukazatele, poslední krok, nečinnost, co čeká na posouzení, nepřevzaté zásahy.
-- * Ruční zásahy umí i obecné akce panelu: _msg (zpráva), _pause / _resume (pozastavit a pustit simulaci).
-- Lze spustit opakovaně.

create or replace function public.rq_sim_intervene(p_runs uuid[], p_event text, p_note text default '') returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  perform rq_private.require_admin();
  if p_event = '_msg' and coalesce(trim(p_note), '') = '' then raise exception 'Napište text zprávy.'; end if;
  insert into public.sim_interventions(run_id, event_id, note, created_by)
  select r.id, p_event, left(coalesce(p_note, ''), 2000), auth.uid() from public.sim_runs r
   where r.id = any(p_runs) and r.finished_at is null
     and (p_event in ('_msg', '_pause', '_resume')
          or exists (select 1 from jsonb_array_elements(r.definition->'events') e where e->>'id' = p_event and (e->>'manual')::boolean));
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.rq_sim_live(p_term bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ex uuid; team boolean;
begin
  perform rq_private.require_admin();
  select t.exercise_id, e.mode = 'team' into ex, team from public.sim_exercise_terms t join public.sim_exercises e on e.id = t.exercise_id where t.id = p_term;
  if ex is null then raise exception 'Termín nenalezen.'; end if;
  return jsonb_build_object('now', now(), 'mode', case when team then 'team' else 'solo' end,
    'term', (select jsonb_build_object('id', t.id, 'opens_at', t.opens_at, 'closes_at', t.closes_at, 'code', t.code, 'label', t.label) from public.sim_exercise_terms t where t.id = p_term),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('user_id', u.user_id, 'username', p.username, 'guest', u.guest,
        'team_id', tm.id, 'team', tm.name,
        'runs', (select count(*) from public.sim_runs r where r.term_id = p_term and (r.user_id = u.user_id or (team and r.team_id = tm.id))),
        'run', (select jsonb_build_object('id', r.id, 'scenario_id', r.scenario_id, 'attempt', r.attempt, 'started_at', r.started_at, 'updated_at', r.updated_at,
                   'finished_at', r.finished_at, 'result', r.result, 't', r.state->'t', 'phase', r.state->'phase', 'stage', r.state->'stage', 'vars', r.state->'vars',
                   'tpause', coalesce((r.state->>'tpause')::boolean, false), 'log_n', jsonb_array_length(coalesce(r.state->'log', '[]')), 'last', r.state->'log'->-1,
                   'driver', (select d.username from public.profiles d where d.user_id = r.driver),
                   'waiting', (select count(*) from public.sim_reviews v where v.run_id = r.id and v.status = 'wait'),
                   'pending', (select count(*) from public.sim_interventions i where i.run_id = r.id and not i.applied))
                 from public.sim_runs r where r.term_id = p_term and (r.user_id = u.user_id or (team and r.team_id = tm.id))
                 order by r.started_at desc limit 1))
      order by tm.name nulls last, p.username)
      from (select p.user_id, false guest from public.sim_exercise_terms t join public.profiles p on p.group_id = t.group_id and p.role = 'student' and p.active
             where t.id = p_term
               and not exists (select 1 from public.sim_exercise_guests g join public.sim_exercise_terms t2 on t2.id = g.term_id where g.user_id = p.user_id and t2.exercise_id = ex and t2.id <> p_term)
            union select g.user_id, true from public.sim_exercise_guests g where g.term_id = p_term
            union select r.user_id, false from public.sim_runs r where r.term_id = p_term and r.is_admin) u
      join public.profiles p on p.user_id = u.user_id
      left join lateral (select t.id, t.name from public.sim_team_members m join public.sim_teams t on t.id = m.team_id where m.user_id = u.user_id order by m.joined_at desc limit 1) tm on team), '[]'));
end $$;

do $$ declare f text; begin
  foreach f in array array['public.rq_sim_intervene(uuid[], text, text)', 'public.rq_sim_live(bigint)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
