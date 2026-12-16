-- RegulaQuest · 39 · Simulace – rozbor skupiny po cvičení
-- * rq_sim_exercise_debrief: anonymní podklad k promítnutí – odevzdané pokusy (výsledek, splněná a nesplněná pravidla,
--   odpovědi z voleb a formulářů). Bez jmen; účastník je jen anonymní klíč, aby šlo vybrat započtený pokus.
-- Lze spustit opakovaně.

create or replace function public.rq_sim_exercise_debrief(p_id uuid, p_term bigint default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'who', md5(coalesce(r.team_id::text, r.user_id::text) || p_id::text), 'scenario_id', r.scenario_id, 'term_id', r.term_id,
      'started_at', r.started_at, 'finished_at', r.finished_at, 'result', r.result, 'vars', r.state->'vars', 'fb', r.state->'fb')
      order by r.finished_at)
    from public.sim_runs r join public.sim_exercise_terms t on t.id = r.term_id
   where t.exercise_id = p_id and (p_term is null or r.term_id = p_term) and r.finished_at is not null and not r.is_admin
     and r.result is not null and r.result->>'pct' is not null), '[]');
end $$;

revoke all on function public.rq_sim_exercise_debrief(uuid, bigint) from public, anon;
grant execute on function public.rq_sim_exercise_debrief(uuid, bigint) to authenticated;
