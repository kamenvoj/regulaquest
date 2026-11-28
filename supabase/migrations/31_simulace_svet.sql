-- RegulaQuest · 31 · Simulace – scénáře nad katalogem („svět“)
-- * Scénář s rolemi (nemocnice, prostředek, kus, servis…) si při startu obsadí role z katalogu. Průchod si uloží
--   snímek katalogu (sim_runs.world) – pozdější úpravy katalogu rozehrané průchody ani rozbory nezmění.
-- * rq_sim_scenario vrací aktuální snímek světa jen u scénáře, který role používá.
-- Lze spustit opakovaně.

alter table public.sim_runs add column if not exists world jsonb;

-- Snímek katalogu pro simulaci: jen nearchivované položky a nastavení polí (popisky, druhy vztahů)
create or replace function rq_private.sim_world() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'config', (select jsonb_build_object('subject_types', config->'subject_types', 'common_subject_fields', config->'common_subject_fields',
        'product_kinds', config->'product_kinds', 'product_fields', config->'product_fields', 'model_fields', config->'model_fields',
        'unit_fields', config->'unit_fields', 'relation_kinds', config->'relation_kinds', 'relation_fields', config->'relation_fields')
      from public.sim_catalog_config where id = 1),
    'subjects', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'type', type, 'name', name, 'data', data) order by id) from public.sim_subjects where not archived), '[]'),
    'products', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'data', data) order by id) from public.sim_products where not archived), '[]'),
    'models', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'product_id', product_id, 'manufacturer_id', manufacturer_id, 'name', name, 'data', data) order by id) from public.sim_models where not archived), '[]'),
    'units', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'model_id', model_id, 'holder_id', holder_id, 'data', data) order by id) from public.sim_units where not archived), '[]'),
    'relations', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'subject_id', subject_id, 'kind', kind, 'target_kind', target_kind, 'target_id', target_id, 'data', data) order by id) from public.sim_relations), '[]'))
$$;
revoke all on function rq_private.sim_world() from public;

create or replace function rq_private.sim_uses_world(p_def jsonb) returns boolean
language sql immutable as $$ select jsonb_typeof(p_def->'roles') = 'array' and jsonb_array_length(p_def->'roles') > 0 $$;

create or replace function public.rq_sim_scenario(p_id text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not rq_private.can_see_scenario(p_id) then raise exception 'Simulace není dostupná.' using errcode = '42501'; end if;
  return (select jsonb_build_object('id', s.id, 'title', s.title, 'status', s.status, 'definition', s.definition,
      'world', case when rq_private.sim_uses_world(s.definition) then rq_private.sim_world() end,
      'run', (select to_jsonb(r) - 'user_id' from public.sim_runs r where r.scenario_id = s.id and r.user_id = auth.uid() and r.finished_at is null order by r.started_at desc limit 1))
    from public.sim_scenarios s where s.id = p_id);
end $$;

create or replace function public.rq_sim_save_run(p_scenario_id text, p_run uuid default null, p_state jsonb default '{}', p_result jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid := p_run; d jsonb;
begin
  if not rq_private.can_see_scenario(p_scenario_id) then raise exception 'Simulace není dostupná.' using errcode = '42501'; end if;
  if pg_column_size(p_state) > 200000 then raise exception 'Průběh je příliš velký.'; end if;
  if v is null then
    select definition into d from public.sim_scenarios where id = p_scenario_id;
    insert into public.sim_runs(scenario_id, user_id, is_admin, state, definition, world)
    values (p_scenario_id, auth.uid(), public.rq_is_admin(), p_state, d, case when rq_private.sim_uses_world(d) then rq_private.sim_world() end)
    returning id into v;
  else
    update public.sim_runs set state = p_state, updated_at = now(),
           result = coalesce(p_result, result), finished_at = case when p_result is not null then coalesce(finished_at, now()) else finished_at end
     where id = v and user_id = auth.uid() and scenario_id = p_scenario_id and finished_at is null;
    if not found then raise exception 'Průchod nelze uložit (je už uzavřený?).'; end if;
  end if;
  return v;
end $$;
