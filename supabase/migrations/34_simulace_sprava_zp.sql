-- RegulaQuest · 34 · Simulace – Správa ZP: personál, instruktáže, historie kusů; prostředí oblasti; ukázkový scénář
-- * Katalog: personál poskytovatele (jen role, bez jmen), instruktáže (kdo, na který výrobek, kdy, kým),
--   historie kusu (BTK, opravy, revize, ověření, kalibrace, PZ, ZDS, ZPS…).
-- * Prostředí oblasti Správa ZP doplněno o Požadavky, Personál a instruktáže, Metrologie, Ionizující záření, Případy
--   (jen pokud je ještě výchozí z migrace 32).
-- * Ukázkový scénář „Před kontrolou: technika na ARO a interně“ (koncept).
-- Lze spustit opakovaně.

create table if not exists public.sim_staff (
  id text primary key, holder_id text not null references public.sim_subjects(id), role text not null,
  department text not null default '', data jsonb not null default '{}', archived boolean not null default false);
create table if not exists public.sim_trainings (
  id bigserial primary key, staff_id text not null references public.sim_staff(id) on delete cascade, model_id text not null references public.sim_models(id),
  trained date, by_id text references public.sim_subjects(id), note text not null default '');
create table if not exists public.sim_unit_events (
  id bigserial primary key, unit_id text not null references public.sim_units(id) on delete cascade, kind text not null,
  happened date, by_id text references public.sim_subjects(id), result text not null default '', note text not null default '');
alter table public.sim_staff enable row level security;
alter table public.sim_trainings enable row level security;
alter table public.sim_unit_events enable row level security;

create or replace function public.rq_sim_staff_save(p_id text default null, p_patch jsonb default '{}') returns text
language plpgsql security definer set search_path = public as $$
declare v text := nullif(p_id, '');
begin
  perform rq_private.require_admin();
  if v is null then
    v := 'o-' || substr(md5(random()::text), 1, 8);
    insert into public.sim_staff(id, holder_id, role, department, data) values (v, p_patch->>'holder_id', coalesce(p_patch->>'role', 'Nový pracovník'), coalesce(p_patch->>'department', ''), coalesce(p_patch->'data', '{}'));
  else
    update public.sim_staff set role = coalesce(p_patch->>'role', role), department = coalesce(p_patch->>'department', department),
      data = coalesce(p_patch->'data', data), archived = coalesce((p_patch->>'archived')::boolean, archived) where id = v;
  end if;
  return v;
end $$;
create or replace function public.rq_sim_staff_delete(p_id text) returns void
language plpgsql security definer set search_path = public as $$ begin perform rq_private.require_admin(); delete from public.sim_staff where id = p_id; end $$;

create or replace function public.rq_sim_training_save(p_id bigint default null, p_patch jsonb default '{}') returns bigint
language plpgsql security definer set search_path = public as $$
declare v bigint := p_id;
begin
  perform rq_private.require_admin();
  if v is null then
    insert into public.sim_trainings(staff_id, model_id, trained, by_id, note) values (p_patch->>'staff_id', p_patch->>'model_id', nullif(p_patch->>'trained', '')::date, nullif(p_patch->>'by_id', ''), coalesce(p_patch->>'note', '')) returning id into v;
  else
    update public.sim_trainings set model_id = coalesce(nullif(p_patch->>'model_id', ''), model_id),
      trained = case when p_patch ? 'trained' then nullif(p_patch->>'trained', '')::date else trained end,
      by_id = case when p_patch ? 'by_id' then nullif(p_patch->>'by_id', '') else by_id end, note = coalesce(p_patch->>'note', note) where id = v;
  end if;
  return v;
end $$;
create or replace function public.rq_sim_training_delete(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$ begin perform rq_private.require_admin(); delete from public.sim_trainings where id = p_id; end $$;

create or replace function public.rq_sim_unit_event_save(p_id bigint default null, p_patch jsonb default '{}') returns bigint
language plpgsql security definer set search_path = public as $$
declare v bigint := p_id;
begin
  perform rq_private.require_admin();
  if v is null then
    insert into public.sim_unit_events(unit_id, kind, happened, by_id, result, note) values (p_patch->>'unit_id', coalesce(p_patch->>'kind', 'BTK'), nullif(p_patch->>'happened', '')::date, nullif(p_patch->>'by_id', ''), coalesce(p_patch->>'result', ''), coalesce(p_patch->>'note', '')) returning id into v;
  else
    update public.sim_unit_events set kind = coalesce(p_patch->>'kind', kind),
      happened = case when p_patch ? 'happened' then nullif(p_patch->>'happened', '')::date else happened end,
      by_id = case when p_patch ? 'by_id' then nullif(p_patch->>'by_id', '') else by_id end,
      result = coalesce(p_patch->>'result', result), note = coalesce(p_patch->>'note', note) where id = v;
  end if;
  return v;
end $$;
create or replace function public.rq_sim_unit_event_delete(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$ begin perform rq_private.require_admin(); delete from public.sim_unit_events where id = p_id; end $$;

do $$ declare f text; begin
  foreach f in array array['public.rq_sim_staff_save(text, jsonb)', 'public.rq_sim_staff_delete(text)', 'public.rq_sim_training_save(bigint, jsonb)', 'public.rq_sim_training_delete(bigint)',
    'public.rq_sim_unit_event_save(bigint, jsonb)', 'public.rq_sim_unit_event_delete(bigint)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

create or replace function public.rq_sim_catalog() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  return jsonb_build_object(
    'config', (select config from public.sim_catalog_config where id = 1),
    'subjects', coalesce((select jsonb_agg(to_jsonb(s) order by s.type, s.name) from public.sim_subjects s), '[]'),
    'products', coalesce((select jsonb_agg(to_jsonb(p) order by p.name) from public.sim_products p), '[]'),
    'models', coalesce((select jsonb_agg(to_jsonb(m) order by m.name) from public.sim_models m), '[]'),
    'units', coalesce((select jsonb_agg(to_jsonb(u) order by u.id) from public.sim_units u), '[]'),
    'relations', coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from public.sim_relations r), '[]'),
    'deliveries', coalesce((select jsonb_agg(to_jsonb(d) order by d.delivered nulls last, d.id) from public.sim_deliveries d), '[]'),
    'staff', coalesce((select jsonb_agg(to_jsonb(x) order by x.holder_id, x.department, x.role) from public.sim_staff x), '[]'),
    'trainings', coalesce((select jsonb_agg(to_jsonb(x) order by x.trained nulls last, x.id) from public.sim_trainings x), '[]'),
    'unit_events', coalesce((select jsonb_agg(to_jsonb(x) order by x.happened nulls last, x.id) from public.sim_unit_events x), '[]'));
end $$;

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
    'relations', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'subject_id', subject_id, 'kind', kind, 'target_kind', target_kind, 'target_id', target_id, 'data', data) order by id) from public.sim_relations), '[]'),
    'deliveries', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'model_id', model_id, 'supplier_id', supplier_id, 'customer_id', customer_id, 'country', country, 'quantity', quantity, 'delivered', delivered, 'sw', sw, 'note', note) order by delivered nulls last, id) from public.sim_deliveries), '[]'),
    'staff', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'holder_id', holder_id, 'role', role, 'department', department, 'data', data) order by holder_id, department, role) from public.sim_staff where not archived), '[]'),
    'trainings', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'staff_id', staff_id, 'model_id', model_id, 'trained', trained, 'by_id', by_id, 'note', note) order by trained nulls last, id) from public.sim_trainings), '[]'),
    'unit_events', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'unit_id', unit_id, 'kind', kind, 'happened', happened, 'by_id', by_id, 'result', result, 'note', note) order by happened nulls last, id) from public.sim_unit_events), '[]'))
$$;
revoke all on function rq_private.sim_world() from public;

-- ukázková data: mobilní RTG, personál ARO, instruktáže, historie kusů
insert into public.sim_subjects(id, type, name, data) values
  ('s-radtech', 'vyrobce', 'RadTech Imaging a.s. (simulace)', '{"adresa": "Bor (fiktivní)", "usazeni": "ČR", "srn": "SIM-CZ-MF-000456", "qms": true}')
on conflict (id) do nothing;
-- kategorie zdroje: rentgen pro skiagrafii je jednoduchý zdroj (opraveno z původní ukázky)
update public.sim_products set data = data || '{"izz_kat": "Jednoduchý", "pz": true, "zds": 12}' where id = 'p-rtg-mobil' and data->>'izz_kat' = 'Významný';
insert into public.sim_models(id, product_id, manufacturer_id, name, data) values
  ('v-radsim-m1', 'p-rtg-mobil', 's-radtech', 'RadSIM M1', '{"sw": "3.1"}')
on conflict (id) do nothing;
insert into public.sim_units(id, model_id, holder_id, data) values
  ('k-lip-rtg-01', 'v-radsim-m1', 's-lipovec', '{"sn": "SIM-RM1-0007", "inv": "LIP-RTG-07", "umisteni": "ARO", "stav": "V provozu", "instalace": "2022-04-20", "btk_posl": "2026-03-02", "zds_posl": "2024-10-15", "zps_posl": "2026-10-01"}')
on conflict (id) do nothing;
update public.sim_units set data = data || '{"inv": "LIP-INF-17", "btk_posl": "2026-06-10"}' where id = 'k-lip-004417' and not data ? 'inv';
update public.sim_units set data = data || '{"inv": "LIP-INF-18", "btk_posl": "2025-06-12"}' where id = 'k-lip-004418' and not data ? 'inv';
update public.sim_units set data = data || '{"inv": "LIP-TLK-91"}' where id = 'k-lip-t2-0091' and not data ? 'inv';
insert into public.sim_staff(id, holder_id, role, department) values
  ('o-lip-1', 's-lipovec', 'Sestra ARO 1', 'ARO'), ('o-lip-2', 's-lipovec', 'Sestra ARO 2', 'ARO'),
  ('o-lip-3', 's-lipovec', 'Lékař ARO 1', 'ARO'), ('o-lip-4', 's-lipovec', 'Radiologický asistent 1', 'Radiodiagnostika'),
  ('o-lip-5', 's-lipovec', 'Sestra interní ambulance 1', 'Interní ambulance')
on conflict (id) do nothing;
insert into public.sim_trainings(staff_id, model_id, trained, by_id, note)
select * from (values ('o-lip-1', 'v-infusim-p3', date '2022-05-10', 's-medivia', 'první instruktáž při instalaci'),
  ('o-lip-3', 'v-infusim-p3', date '2022-05-10', 's-medivia', 'první instruktáž při instalaci'),
  ('o-lip-4', 'v-radsim-m1', date '2022-04-20', 's-radtech', 'instruktáž při instalaci'),
  ('o-lip-5', 'v-pressim-t2', date '2023-01-15', 's-medivia', '')) v(a, b, c, d, e)
where not exists (select 1 from public.sim_trainings);
insert into public.sim_unit_events(unit_id, kind, happened, by_id, result, note)
select * from (values
  ('k-lip-004417', 'Instalace', date '2022-05-10', 's-medivia', '', ''), ('k-lip-004417', 'BTK', date '2025-06-12', 's-servisplus', 'Vyhovuje', ''), ('k-lip-004417', 'BTK', date '2026-06-10', 's-servisplus', 'Vyhovuje', 'aktualizace SW 2.3'),
  ('k-lip-004418', 'Instalace', date '2022-05-10', 's-medivia', '', ''), ('k-lip-004418', 'BTK', date '2025-06-12', 's-servisplus', 'Vyhovuje', 'aktualizace SW 2.3'),
  ('k-lip-t2-0091', 'Ověření', date '2023-01-10', 's-ams1', 'Vyhovuje', 'úřední značka'), ('k-lip-t2-0091', 'BTK', date '2024-02-01', 's-servisplus', 'Vyhovuje', ''),
  ('k-lip-rtg-01', 'Přejímací zkouška', date '2022-04-20', 's-rtgtest', 'Vyhovuje', ''), ('k-lip-rtg-01', 'Zkouška dlouhodobé stability', date '2024-10-15', 's-rtgtest', 'Vyhovuje', ''),
  ('k-lip-rtg-01', 'Zkouška provozní stálosti', date '2026-10-01', 's-lipovec', 'Vyhovuje', 'provádí nemocnice'), ('k-lip-rtg-01', 'BTK', date '2026-03-02', 's-servisplus', 'Vyhovuje', '')
) v(a, b, c, d, e, f) where not exists (select 1 from public.sim_unit_events);
insert into public.sim_relations(subject_id, kind, target_kind, target_id, data)
select 's-ams1', 'overuje', 'subject', 's-lipovec', '{"od": "2020-01-01", "cislo": "SIM-SML-AMS-3"}' where not exists (select 1 from public.sim_relations where kind = 'overuje');

update public.sim_areas set environment = $env${"student_role": "Oddělení zdravotnické techniky", "org_role": "poskytovatel", "terms": {"actions": "Úkony"}, "journal_strip": true, "kinds": ["Porucha", "Incident", "FSN výrobce", "SÚKL", "Kontrola", "Nabídka", "Interní"], "panels": [{"id": "prehled", "type": "dashboard", "label": "Přehled"}, {"id": "evidence", "type": "evidence", "label": "Evidence ZP", "role": "poskytovatel", "fields": ["inv", "sn", "umisteni", "stav", "btk_posl", "revize_posl"]}, {"id": "udalosti", "type": "mail", "label": "Události"}, {"id": "pozadavky", "type": "requests", "label": "Požadavky"}, {"id": "personal", "type": "staff", "label": "Personál a instruktáže"}, {"id": "servis", "type": "directory", "label": "Servis a dodavatelé", "types": ["servis", "revize", "ams", "kalib", "zkus", "hodnoceni_izz"], "fields": ["adresa"]}, {"id": "metrologie", "type": "metrology", "label": "Metrologie"}, {"id": "zareni", "type": "radiation", "label": "Ionizující záření"}, {"id": "pripady", "type": "cases", "label": "Případy"}, {"id": "denik", "type": "journal", "label": "Deník"}, {"id": "odeslane", "type": "sent", "label": "Odeslané"}, {"id": "dokumentace", "type": "docs", "label": "Dokumentace"}]}$env$::jsonb, updated_at = now()
 where id = 'sprava-zp' and environment->'panels' = $old$[{"id": "prehled", "type": "dashboard", "label": "Přehled"}, {"id": "evidence", "type": "evidence", "label": "Evidence ZP", "role": "poskytovatel", "fields": ["inv", "sn", "umisteni", "stav", "btk_posl", "revize_posl"]}, {"id": "udalosti", "type": "mail", "label": "Události"}, {"id": "servis", "type": "directory", "label": "Servis a dodavatelé", "types": ["servis", "revize", "ams", "kalib", "zkus", "hodnoceni_izz"], "fields": ["adresa"]}, {"id": "denik", "type": "journal", "label": "Deník"}, {"id": "odeslane", "type": "sent", "label": "Odeslané"}, {"id": "dokumentace", "type": "docs", "label": "Dokumentace"}]$old$::jsonb;

insert into public.sim_scenarios(id, module, title, summary, status, definition)
values ('sprava-zp-kontrola', 'sprava-zp', $t$Před kontrolou: technika na ARO a interně$t$, $t$Za dva týdny přijde kontrola. Prověřte evidenci, měřidla, BTK, instruktáže i zdroj ionizujícího záření – a mezitím řešte, co přinesou provozní dny.$t$, 'draft', $sim${"version": 2, "module": "sprava-zp", "title": "Před kontrolou: technika na ARO a interně", "summary": "Za dva týdny přijde kontrola. Prověřte evidenci, měřidla, BTK, instruktáže i zdroj ionizujícího záření – a mezitím řešte, co přinesou provozní dny.", "role": "Oddělení zdravotnické techniky – {poskytovatel}", "minutes": 45, "intro": "Pracujete na oddělení zdravotnické techniky nemocnice. Vedení ohlásilo, že se za dva týdny čeká kontrola. Projděte evidenci zdravotnických prostředků a řešte události, které přijdou. Termíny vám nikdo nehlídá – zjistěte je z evidence (aktuální datum je u hodin).\n\nVšechny firmy, nemocnice, přístroje a údaje jsou smyšlené.", "time": {"mode": "step"}, "start_date": "2026-11-02", "max_day": 15, "clock": "Den {d}", "roles": [{"id": "poskytovatel", "label": "Nemocnice", "kind": "subject", "fixed": "s-lipovec"}, {"id": "tlakomer", "label": "Tlakoměr", "kind": "unit", "fixed": "k-lip-t2-0091"}, {"id": "pumpa", "label": "Pumpa s prošlou BTK", "kind": "unit", "fixed": "k-lip-004418"}, {"id": "rtg", "label": "Mobilní RTG", "kind": "unit", "fixed": "k-lip-rtg-01"}, {"id": "servis", "label": "Servisní organizace", "kind": "subject", "fixed": "s-servisplus"}], "messages": {"m_start": {"from": "Ředitel nemocnice", "subject": "Za dva týdny kontrola – prověřte techniku", "body": "Dobrý den,\n\nza dva týdny očekáváme kontrolu zaměřenou na zdravotnické prostředky. Prověřte prosím stav techniky na ARO a v interní ambulanci (evidence, BTK, měřidla, instruktáže, rentgen) a zjištěné nedostatky odstraňte.", "kind": "Interní"}, "m_porucha": {"from": "Interní ambulance – vrchní sestra", "subject": "Tlakoměr ukazuje podivné hodnoty", "body": "Digitální tlakoměr {tlakomer.sn} v ambulanci ukazuje u některých pacientů nesmyslné hodnoty. Měříme jím běžně dál, ale nejsme si jisté. Můžete se na to podívat?", "kind": "Porucha"}, "m_fsn": {"from": "Medivia Systems s.r.o.", "subject": "Bezpečnostní upozornění: InfuSIM P3, software 2.3", "body": "Bezpečnostní upozornění (FSN)\n\nU infuzních pump InfuSIM P3 se softwarem 2.3 může při změně rychlosti během bolusu dojít k podání vyšší dávky. Do aktualizace softwaru neměňte rychlost kontinuální infuze během běžícího bolusu. Aktualizaci na verzi 2.4 provede oprávněný servis.\n\nProsíme o předání informace všem uživatelům a potvrzení přijetí.", "kind": "FSN výrobce"}, "m_sestra": {"from": "ARO – staniční sestra", "subject": "Nová kolegyně na ARO", "body": "Od pondělí u nás nastupuje nová sestra (Sestra ARO 2). Bude obsluhovat i infuzní pumpy. Ukážeme jí to na směně, je to jednoduché.", "kind": "Interní"}, "m_kontrola": {"from": "SÚKL (simulace)", "subject": "Oznámení o zahájení kontroly", "body": "Oznamujeme zahájení kontroly plnění povinností poskytovatele zdravotních služeb při používání zdravotnických prostředků. Připravte prosím evidenci zdravotnických prostředků, záznamy o BTK, instruktážích a ověření měřidel.", "kind": "Kontrola"}, "m_ok": {"from": "Dodavatel", "subject": "Zakázka přijata", "body": "Vaši objednávku jsme přijali a provedeme ji v dohodnutém termínu.", "kind": "Interní"}, "m_ok_fsn": {"from": "ARO – staniční sestra", "subject": "Potvrzení přijetí upozornění", "body": "Upozornění jsme probrali se všemi, kdo pumpy obsluhují. Servis je objednaný.", "kind": "Interní"}, "p_rad": {"from": "Podklady – vnitřní předpisy", "subject": "Řád zdravotnické techniky (výňatek)", "body": "- každý zdravotnický prostředek je v evidenci oddělení zdravotnické techniky,\n- BTK, opravy a servis zadává oddělení jen osobám, které k tomu mají oprávnění (u servisu oprávnění od výrobce),\n- obsluhovat prostředek smí jen proškolený personál; instruktáž provádí výrobce nebo osoba jím pověřená, popř. proškolená osoba nemocnice podle návodu,\n- stanovená měřidla se používají jen s platným ověřením,\n- u zdrojů ionizujícího záření se hlídají zkoušky (přejímací, dlouhodobé stability, provozní stálosti).", "kind": ""}}, "prep_messages": ["p_rad"], "start_messages": ["m_start"], "actions": [{"id": "a_overeni", "group": "Metrologie", "label": "Zadat ověření tlakoměru {tlakomer.sn}", "days": 2, "messages": ["m_ok"], "pick": {"prompt": "Komu zadáte ověření stanoveného měřidla?", "types": ["ams", "servis", "kalib"], "correct": {"where": [{"field": "typ", "eq": "ams"}]}}}, {"id": "a_tlak", "group": "Metrologie", "label": "Rozhodnout o tlakoměru {tlakomer.sn}", "days": 0, "choice": {"prompt": "Co s tlakoměrem uděláte do vyřešení?", "options": [{"id": "stop", "label": "Vyřadit z používání, dokud nebude ověřen"}, {"id": "use", "label": "Používat dál – ověření je objednané"}, {"id": "cal", "label": "Nechat ho zkalibrovat v servisu a používat dál"}]}}, {"id": "a_btk", "group": "Údržba a servis", "label": "Objednat BTK pumpy {pumpa.sn}", "days": 2, "messages": ["m_ok"], "pick": {"prompt": "Komu zadáte BTK infuzní pumpy?", "types": ["servis", "revize", "ams"], "correct": {"rel": {"kind": "servisuje", "to": "pumpa"}}}}, {"id": "a_fsn", "group": "Hlášení a komunikace", "label": "Reagovat na bezpečnostní upozornění výrobce", "days": 1, "when": {"event": "e_fsn"}, "need": "Zatím žádné upozornění nepřišlo.", "messages": ["m_ok_fsn"], "choice": {"prompt": "Jak naložíte s upozorněním k pumpám InfuSIM P3?", "options": [{"id": "ok", "label": "Zjistit dotčené pumpy v evidenci, předat informaci obsluze, potvrdit přijetí výrobci a objednat aktualizaci u oprávněného servisu"}, {"id": "file", "label": "Založit upozornění do dokumentace"}, {"id": "stop", "label": "Vyřadit z provozu všechny infuzní pumpy"}]}}, {"id": "a_instr", "group": "Personál", "label": "Zajistit instruktáž nové sestry na infuzní pumpu", "days": 1, "when": {"event": "e_sestra"}, "need": "Zatím není koho proškolit.", "choice": {"prompt": "Jak zajistíte instruktáž Sestry ARO 2?", "options": [{"id": "ok", "label": "Instruktáž provede výrobce nebo osoba jím pověřená (popř. proškolená osoba nemocnice podle návodu) a zapíše se"}, {"id": "shift", "label": "Zaučí ji kolegyně na směně"}, {"id": "none", "label": "Instruktáž není potřeba"}]}}, {"id": "a_zds", "group": "Ionizující záření", "label": "Objednat zkoušku dlouhodobé stability mobilního RTG", "days": 3, "messages": ["m_ok"], "pick": {"prompt": "Komu zadáte zkoušku dlouhodobé stability?", "types": ["hodnoceni_izz", "servis", "zkus"], "correct": {"where": [{"field": "typ", "eq": "hodnoceni_izz"}]}}}, {"id": "a_wait", "group": "Čas", "label": "Počkat jeden den", "days": 1, "repeat": true}, {"id": "a_close", "group": "Čas", "label": "Uzavřít a zobrazit rozbor", "days": 0, "end": true, "confirm": "Opravdu uzavřít? Další kroky už nepůjdou udělat."}], "events": [{"id": "e_porucha", "at_day": 1, "messages": ["m_porucha"]}, {"id": "e_fsn", "window_days": [2, 4], "messages": ["m_fsn"]}, {"id": "e_sestra", "at_day": 3, "messages": ["m_sestra"]}, {"id": "e_kontrola", "at_day": 10, "messages": ["m_kontrola"]}], "cases": [{"id": "c_stav", "title": "Stav techniky – ARO a interní ambulance", "summary": "Prověřte evidenci před kontrolou. Odpovědi zapište zde.", "messages": ["m_start", "m_porucha", "m_fsn", "m_sestra", "m_kontrola"], "fields": [{"id": "stanovene", "label": "Je tlakoměr {tlakomer.sn} stanovené měřidlo?", "type": "select", "options": ["ano", "ne"], "correct": "ano"}, {"id": "overeni", "label": "Je jeho ověření platné?", "type": "select", "options": ["ano", "ne"], "correct": "ne"}, {"id": "pumpy", "label": "Kolik pump v nemocnici má software, kterého se týká upozornění výrobce?", "type": "number", "correct": 2}, {"id": "zds", "label": "Je zkouška dlouhodobé stability mobilního RTG v termínu?", "type": "select", "options": ["ano", "ne"], "correct": "ne"}]}], "rules": [{"id": "r_stanovene", "label": "Poznali jste stanovené měřidlo s propadlým ověřením", "ok": {"all": [{"det": {"role": "case:c_stav", "field": "stanovene"}, "is": "correct"}, {"det": {"role": "case:c_stav", "field": "overeni"}, "is": "correct"}]}, "good": "Tlakoměr je stanovené měřidlo (měření krevního tlaku pro zdravotní účely); ověření platí 2 roky a uplynulo.", "bad": "Tlakoměr pro zdravotní účely je stanovené měřidlo. Poslední ověření bylo v lednu 2023 a platí 2 roky – v listopadu 2026 už neplatí."}, {"id": "r_tlak", "label": "Tlakoměr bez platného ověření se nepoužívá", "ok": {"var": "a_tlak", "eq": "stop"}, "good": "Stanovené měřidlo bez platného ověření se nesmí používat – správně vyřazeno do ověření.", "bad": "Stanovené měřidlo bez platného ověření se nesmí používat. Objednané ověření ani kalibrace v servisu ho nenahrazují."}, {"id": "r_overeni", "label": "Ověření zadáno autorizovanému metrologickému středisku", "ok": {"picked": {"action": "a_overeni", "ok": true}}, "good": "Ověření stanovených měřidel provádí ČMI nebo autorizované metrologické středisko.", "bad": "Ověření stanoveného měřidla nemůže provést servis ani kalibrační laboratoř – jen ČMI nebo autorizované metrologické středisko."}, {"id": "r_btk", "label": "BTK pumpy zadána oprávněnému servisu před kontrolou", "ok": {"all": [{"picked": {"action": "a_btk", "ok": true}}, {"done_by": {"action": "a_btk", "day_lte": 10}}]}, "good": "BTK provádí osoba oprávněná výrobcem – správně a včas.", "bad": "Pumpa {pumpa.sn} má BTK po termínu (poslední v červnu 2025, interval 12 měsíců). BTK smí provést jen servis s oprávněním od výrobce – a měla být objednána před kontrolou."}, {"id": "r_fsn", "label": "Správná reakce na bezpečnostní upozornění výrobce", "only_if": {"event": "e_fsn"}, "ok": {"var": "a_fsn", "eq": "ok"}, "good": "Upozornění je třeba promítnout do praxe: dotčené pumpy, informace obsluze, potvrzení výrobci, aktualizace u oprávněného servisu.", "bad": "Upozornění výrobce nestačí založit; vyřadit všechny pumpy je zbytečně tvrdé. Je třeba najít dotčené pumpy, informovat obsluhu, potvrdit přijetí a zajistit aktualizaci."}, {"id": "r_pumpy", "label": "Správně určený počet dotčených pump", "ok": {"det": {"role": "case:c_stav", "field": "pumpy"}, "is": "correct"}, "good": "V evidenci jsou dvě pumpy InfuSIM P3 se softwarem 2.3.", "bad": "V evidenci nemocnice jsou dvě pumpy InfuSIM P3 se softwarem 2.3 – obě se upozornění týká."}, {"id": "r_instr", "label": "Nová sestra proškolena správně", "only_if": {"event": "e_sestra"}, "ok": {"var": "a_instr", "eq": "ok"}, "good": "Prostředek smí obsluhovat jen proškolená osoba; instruktáž se zapisuje.", "bad": "Zaučení na směně není instruktáž. Obsluhovat smí jen proškolená osoba – instruktáž provádí výrobce, osoba jím pověřená nebo proškolená osoba nemocnice podle návodu a zaznamená se."}, {"id": "r_zds", "label": "Zkouška dlouhodobé stability RTG zadána držiteli povolení", "ok": {"all": [{"det": {"role": "case:c_stav", "field": "zds"}, "is": "correct"}, {"picked": {"action": "a_zds", "ok": true}}]}, "good": "ZDS proběhla v říjnu 2024 a platí 12 měsíců – správně jste ji objednali u držitele povolení SÚJB.", "bad": "Poslední ZDS byla v říjnu 2024 (interval 12 měsíců). Zkoušku dlouhodobé stability provádí jen držitel povolení k hodnocení vlastností zdroje ionizujícího záření."}], "outcomes": [{"min": 90, "label": "Připraveni na kontrolu", "text": "Evidence i technika jsou v pořádku."}, {"min": 60, "label": "Kontrola najde nedostatky", "text": "Hlavní věci jste vyřešili, ale něco zůstalo."}, {"min": 0, "label": "Kontrola dopadne špatně", "text": "Zásadní nedostatky zůstaly – projděte rozbor."}]}$sim$::jsonb)
on conflict (id) do nothing;
