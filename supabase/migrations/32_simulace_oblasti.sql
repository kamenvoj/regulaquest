-- RegulaQuest · 32 · Simulace – oblasti (Vigilance, Správa ZP…) a jejich prostředí pro studenty
-- * Oblast má vlastní prostředí (záložky, názvosloví, role studenta); scénáře oblasti ho dědí a dodají obsah.
-- * Scénář patří do oblasti přes sim_scenarios.module (= id oblasti).
-- Lze spustit opakovaně (výchozí prostředí se vloží jen u nové oblasti).

create table if not exists public.sim_areas (
  id text primary key,
  title text not null,
  description text not null default '',
  sort integer not null default 100,
  environment jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.sim_areas enable row level security;

insert into public.sim_areas(id, title, description, sort, environment) values
  ('vigilance', 'Vigilance', 'Nežádoucí příhody a nápravná opatření z pohledu výrobce.', 10, $env${"student_role": "Vigilance / PRRC", "org_role": "vyrobce", "terms": {"actions": "Úkony"}, "journal_strip": true, "kinds": ["Hlášení", "Stížnost", "Regulátor", "Oznámený subjekt", "Distributor", "Média", "Interní"], "panels": [{"id": "prehled", "type": "dashboard", "label": "Přehled"}, {"id": "udalosti", "type": "mail", "label": "Události"}, {"id": "denik", "type": "journal", "label": "Deník"}, {"id": "odeslane", "type": "sent", "label": "Odeslané"}, {"id": "dokumentace", "type": "docs", "label": "Dokumentace"}]}$env$::jsonb),
  ('sprava-zp', 'Správa ZP', 'Správa zdravotnických prostředků u poskytovatele – evidence, BTK, servis, metrologie, ionizující záření.', 20, $env${"student_role": "Oddělení zdravotnické techniky", "org_role": "poskytovatel", "terms": {"actions": "Úkony"}, "journal_strip": true, "kinds": ["Porucha", "Incident", "FSN výrobce", "SÚKL", "Kontrola", "Nabídka", "Interní"], "panels": [{"id": "prehled", "type": "dashboard", "label": "Přehled"}, {"id": "evidence", "type": "evidence", "label": "Evidence ZP", "role": "poskytovatel", "fields": ["inv", "sn", "umisteni", "stav", "btk_posl", "revize_posl"]}, {"id": "udalosti", "type": "mail", "label": "Události"}, {"id": "servis", "type": "directory", "label": "Servis a dodavatelé", "types": ["servis", "revize", "ams", "kalib", "zkus", "hodnoceni_izz"], "fields": ["adresa"]}, {"id": "denik", "type": "journal", "label": "Deník"}, {"id": "odeslane", "type": "sent", "label": "Odeslané"}, {"id": "dokumentace", "type": "docs", "label": "Dokumentace"}]}$env$::jsonb),
  ('obecne', 'Obecné', 'Simulace bez zvláštního prostředí.', 90, '{}')
on conflict (id) do nothing;

-- Oblasti vidí každý přihlášený (jen popis a prostředí, žádná data studentů)
create or replace function public.rq_sim_areas() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.rq_is_member() or public.rq_is_admin()) then return '[]'; end if;
  return coalesce((select jsonb_agg(to_jsonb(a) order by a.sort, a.title) from public.sim_areas a), '[]');
end $$;

create or replace function public.rq_sim_area_save(p_id text, p_patch jsonb default '{}') returns text
language plpgsql security definer set search_path = public as $$
declare v text := nullif(trim(p_id), '');
begin
  perform rq_private.require_admin();
  if v is null then raise exception 'Chybí id oblasti.'; end if;
  if v !~ '^[a-z0-9-]+$' then raise exception 'Id oblasti smí obsahovat jen malá písmena bez diakritiky, číslice a pomlčku.'; end if;
  if exists (select 1 from public.sim_areas where id = v) then
    update public.sim_areas set title = coalesce(p_patch->>'title', title), description = coalesce(p_patch->>'description', description),
      sort = coalesce((p_patch->>'sort')::int, sort), environment = coalesce(p_patch->'environment', environment), updated_at = now() where id = v;
  else
    insert into public.sim_areas(id, title, description, sort, environment)
    values (v, coalesce(p_patch->>'title', v), coalesce(p_patch->>'description', ''), coalesce((p_patch->>'sort')::int, 100), coalesce(p_patch->'environment', '{}'));
  end if;
  return v;
end $$;

create or replace function public.rq_sim_area_delete(p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  if exists (select 1 from public.sim_scenarios where module = p_id) then raise exception 'Oblast má scénáře – nejdřív je přesuňte nebo smažte.'; end if;
  delete from public.sim_areas where id = p_id;
end $$;

-- Scénář pro průchod: i s prostředím oblasti
create or replace function public.rq_sim_scenario(p_id text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not rq_private.can_see_scenario(p_id) then raise exception 'Simulace není dostupná.' using errcode = '42501'; end if;
  return (select jsonb_build_object('id', s.id, 'title', s.title, 'status', s.status, 'definition', s.definition,
      'area', (select to_jsonb(a) from public.sim_areas a where a.id = s.module),
      'world', case when rq_private.sim_uses_world(s.definition) then rq_private.sim_world() end,
      'run', (select to_jsonb(r) - 'user_id' from public.sim_runs r where r.scenario_id = s.id and r.user_id = auth.uid() and r.finished_at is null order by r.started_at desc limit 1))
    from public.sim_scenarios s where s.id = p_id);
end $$;

do $$ declare f text; begin
  foreach f in array array['public.rq_sim_areas()', 'public.rq_sim_area_save(text, jsonb)', 'public.rq_sim_area_delete(text)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
