-- RegulaQuest · 35 · Simulace – posuzování vyučujícím a ruční zásahy
-- * sim_reviews: položky, které student odeslal k posouzení (úkon s „review“); vyučující zvolí verdikt a komentář,
--   studentův průchod si verdikt převezme (rq_sim_updates) a potvrdí (rq_sim_updates_ack).
-- * sim_interventions: ruční události scénáře, které vyučující pošle jednomu / více / všem otevřeným průchodům.
-- * Fronta a seznam otevřených průchodů jsou jen pro správce (s přihlašovacími jmény studentů).
-- Lze spustit opakovaně.

create table if not exists public.sim_reviews (
  id          bigserial primary key,
  run_id      uuid not null references public.sim_runs(id) on delete cascade,
  key         text not null,
  action_id   text not null,
  label       text not null default '',
  payload     jsonb,
  created_at  timestamptz not null default now(),
  status      text not null default 'wait' check (status in ('wait', 'done')),
  verdict     text,
  comment     text not null default '',
  decided_by  uuid references auth.users(id) on delete set null,
  decided_at  timestamptz,
  applied     boolean not null default false,
  unique (run_id, key));
create index if not exists sim_reviews_wait on public.sim_reviews(status) where status = 'wait';
create table if not exists public.sim_interventions (
  id          bigserial primary key,
  run_id      uuid not null references public.sim_runs(id) on delete cascade,
  event_id    text not null,
  note        text not null default '',
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  applied     boolean not null default false);
create index if not exists sim_interventions_run on public.sim_interventions(run_id) where not applied;
alter table public.sim_reviews enable row level security;
alter table public.sim_interventions enable row level security;

-- student: odeslat k posouzení (jen vlastní neukončený průchod)
create or replace function public.rq_sim_review_submit(p_run uuid, p_key text, p_action text, p_label text default '', p_payload jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.sim_runs where id = p_run and user_id = auth.uid() and finished_at is null) then
    raise exception 'Průchod nenalezen nebo je uzavřený.' using errcode = '42501'; end if;
  if pg_column_size(p_payload) > 50000 then raise exception 'Odesílaný obsah je příliš velký.'; end if;
  insert into public.sim_reviews(run_id, key, action_id, label, payload)
  values (p_run, left(p_key, 120), left(p_action, 80), left(coalesce(p_label, ''), 300), p_payload)
  on conflict (run_id, key) do nothing;
end $$;

-- student: verdikty a zásahy, které jeho průchod ještě nepřevzal
create or replace function public.rq_sim_updates(p_run uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.sim_runs where id = p_run and user_id = auth.uid()) then
    raise exception 'Průchod nenalezen.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'key', key, 'verdict', verdict, 'comment', comment) order by decided_at)
                           from public.sim_reviews where run_id = p_run and status = 'done' and not applied), '[]'),
    'interventions', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'event_id', event_id, 'note', note) order by id)
                           from public.sim_interventions where run_id = p_run and not applied), '[]'));
end $$;

create or replace function public.rq_sim_updates_ack(p_run uuid, p_reviews bigint[] default '{}', p_interventions bigint[] default '{}') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.sim_runs where id = p_run and user_id = auth.uid()) then
    raise exception 'Průchod nenalezen.' using errcode = '42501'; end if;
  update public.sim_reviews set applied = true where run_id = p_run and id = any(coalesce(p_reviews, '{}'));
  update public.sim_interventions set applied = true where run_id = p_run and id = any(coalesce(p_interventions, '{}'));
end $$;

-- správce: fronta k posouzení (p_status 'wait' = čeká, 'done' = posouzené za posledních 14 dní)
create or replace function public.rq_sim_review_queue(p_status text default 'wait') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', v.id, 'run_id', v.run_id, 'key', v.key, 'action_id', v.action_id, 'label', v.label, 'payload', v.payload,
      'created_at', v.created_at, 'status', v.status, 'verdict', v.verdict, 'comment', v.comment, 'decided_at', v.decided_at, 'applied', v.applied,
      'scenario_id', r.scenario_id, 'scenario', coalesce(r.definition->>'title', s.title), 'username', p.username, 'is_admin', r.is_admin,
      'day', round(((r.state->>'t')::numeric) / 24, 1), 'finished', r.finished_at is not null,
      'review', (select a->'review' from jsonb_array_elements(coalesce(r.definition, s.definition)->'actions') a where a->>'id' = v.action_id limit 1))
      order by v.created_at)
    from public.sim_reviews v join public.sim_runs r on r.id = v.run_id join public.sim_scenarios s on s.id = r.scenario_id
    left join public.profiles p on p.user_id = r.user_id
    where (p_status = 'wait' and v.status = 'wait' and r.finished_at is null)
       or (p_status = 'done' and v.status = 'done' and v.decided_at > now() - interval '14 days')), '[]');
end $$;

create or replace function public.rq_sim_review_decide(p_id bigint, p_verdict text, p_comment text default '') returns void
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  perform rq_private.require_admin();
  select exists (select 1 from public.sim_reviews v join public.sim_runs r on r.id = v.run_id
                   cross join lateral jsonb_array_elements(r.definition->'actions') a
                   cross join lateral jsonb_array_elements(a->'review'->'verdicts') x
                  where v.id = p_id and a->>'id' = v.action_id and x->>'id' = p_verdict) into ok;
  if not ok then raise exception 'Neznámý verdikt.'; end if;
  update public.sim_reviews set status = 'done', verdict = p_verdict, comment = left(coalesce(p_comment, ''), 2000), decided_by = auth.uid(), decided_at = now()
   where id = p_id and status = 'wait';
  if not found then raise exception 'Položka už je posouzená.'; end if;
end $$;

-- správce: otevřené průchody scénáře (pro ruční zásahy) + ruční události z definice
create or replace function public.rq_sim_runs_open(p_scenario text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform rq_private.require_admin();
  return jsonb_build_object(
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e->>'id', 'label', coalesce(e->>'label', e->>'id')))
                          from public.sim_scenarios s, jsonb_array_elements(s.definition->'events') e where s.id = p_scenario and (e->>'manual')::boolean), '[]'),
    'runs', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'username', p.username, 'is_admin', r.is_admin, 'day', round(((r.state->>'t')::numeric) / 24, 1),
                          'updated_at', r.updated_at, 'started_at', r.started_at,
                          'waiting', (select count(*) from public.sim_reviews v where v.run_id = r.id and v.status = 'wait'),
                          'pending', (select count(*) from public.sim_interventions i where i.run_id = r.id and not i.applied),
                          'sent', coalesce((select jsonb_agg(distinct i.event_id) from public.sim_interventions i where i.run_id = r.id), '[]'))
                          order by r.updated_at desc)
                        from public.sim_runs r left join public.profiles p on p.user_id = r.user_id
                       where r.scenario_id = p_scenario and r.finished_at is null), '[]'));
end $$;

create or replace function public.rq_sim_intervene(p_runs uuid[], p_event text, p_note text default '') returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  perform rq_private.require_admin();
  insert into public.sim_interventions(run_id, event_id, note, created_by)
  select r.id, p_event, left(coalesce(p_note, ''), 2000), auth.uid() from public.sim_runs r
   where r.id = any(p_runs) and r.finished_at is null
     and exists (select 1 from jsonb_array_elements(r.definition->'events') e where e->>'id' = p_event and (e->>'manual')::boolean);
  get diagnostics n = row_count;
  return n;
end $$;

-- počet položek čekajících na posouzení (odznak v menu Studia)
create or replace function public.rq_sim_review_count() returns integer
language sql stable security definer set search_path = public as $$
  select case when public.rq_is_admin() then (select count(*)::int from public.sim_reviews v join public.sim_runs r on r.id = v.run_id where v.status = 'wait' and r.finished_at is null) else 0 end
$$;

do $$ declare f text; begin
  foreach f in array array['public.rq_sim_review_submit(uuid, text, text, text, jsonb)', 'public.rq_sim_updates(uuid)', 'public.rq_sim_updates_ack(uuid, bigint[], bigint[])',
    'public.rq_sim_review_queue(text)', 'public.rq_sim_review_decide(bigint, text, text)', 'public.rq_sim_runs_open(text)', 'public.rq_sim_intervene(uuid[], text, text)',
    'public.rq_sim_review_count()'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- Ukázkový scénář správy ZP: zpětná vazba po rozhodnutí o tlakoměru, zpráva řediteli k posouzení vyučujícím,
-- ruční událost „Neohlášená kontrola SÚKL“. Přepíše se jen dosud needitovaná verze (bez posouzení).
update public.sim_scenarios set definition = $sim${"version": 2, "module": "sprava-zp", "title": "Před kontrolou: technika na ARO a interně", "summary": "Za dva týdny přijde kontrola. Prověřte evidenci, měřidla, BTK, instruktáže i zdroj ionizujícího záření – a mezitím řešte, co přinesou provozní dny.", "role": "Oddělení zdravotnické techniky – {poskytovatel}", "minutes": 45, "intro": "Pracujete na oddělení zdravotnické techniky nemocnice. Vedení ohlásilo, že se za dva týdny čeká kontrola. Projděte evidenci zdravotnických prostředků a řešte události, které přijdou. Termíny vám nikdo nehlídá – zjistěte je z evidence (aktuální datum je u hodin).\n\nVšechny firmy, nemocnice, přístroje a údaje jsou smyšlené.", "time": {"mode": "step"}, "start_date": "2026-11-02", "max_day": 15, "clock": "Den {d}", "roles": [{"id": "poskytovatel", "label": "Nemocnice", "kind": "subject", "fixed": "s-lipovec"}, {"id": "tlakomer", "label": "Tlakoměr", "kind": "unit", "fixed": "k-lip-t2-0091"}, {"id": "pumpa", "label": "Pumpa s prošlou BTK", "kind": "unit", "fixed": "k-lip-004418"}, {"id": "rtg", "label": "Mobilní RTG", "kind": "unit", "fixed": "k-lip-rtg-01"}, {"id": "servis", "label": "Servisní organizace", "kind": "subject", "fixed": "s-servisplus"}], "messages": {"m_start": {"from": "Ředitel nemocnice", "subject": "Za dva týdny kontrola – prověřte techniku", "body": "Dobrý den,\n\nza dva týdny očekáváme kontrolu zaměřenou na zdravotnické prostředky. Prověřte prosím stav techniky na ARO a v interní ambulanci (evidence, BTK, měřidla, instruktáže, rentgen) a zjištěné nedostatky odstraňte.", "kind": "Interní"}, "m_porucha": {"from": "Interní ambulance – vrchní sestra", "subject": "Tlakoměr ukazuje podivné hodnoty", "body": "Digitální tlakoměr {tlakomer.sn} v ambulanci ukazuje u některých pacientů nesmyslné hodnoty. Měříme jím běžně dál, ale nejsme si jisté. Můžete se na to podívat?", "kind": "Porucha"}, "m_fsn": {"from": "Medivia Systems s.r.o.", "subject": "Bezpečnostní upozornění: InfuSIM P3, software 2.3", "body": "Bezpečnostní upozornění (FSN)\n\nU infuzních pump InfuSIM P3 se softwarem 2.3 může při změně rychlosti během bolusu dojít k podání vyšší dávky. Do aktualizace softwaru neměňte rychlost kontinuální infuze během běžícího bolusu. Aktualizaci na verzi 2.4 provede oprávněný servis.\n\nProsíme o předání informace všem uživatelům a potvrzení přijetí.", "kind": "FSN výrobce"}, "m_sestra": {"from": "ARO – staniční sestra", "subject": "Nová kolegyně na ARO", "body": "Od pondělí u nás nastupuje nová sestra (Sestra ARO 2). Bude obsluhovat i infuzní pumpy. Ukážeme jí to na směně, je to jednoduché.", "kind": "Interní"}, "m_kontrola": {"from": "SÚKL (simulace)", "subject": "Oznámení o zahájení kontroly", "body": "Oznamujeme zahájení kontroly plnění povinností poskytovatele zdravotních služeb při používání zdravotnických prostředků. Připravte prosím evidenci zdravotnických prostředků, záznamy o BTK, instruktážích a ověření měřidel.", "kind": "Kontrola"}, "m_ok": {"from": "Dodavatel", "subject": "Zakázka přijata", "body": "Vaši objednávku jsme přijali a provedeme ji v dohodnutém termínu.", "kind": "Interní"}, "m_ok_fsn": {"from": "ARO – staniční sestra", "subject": "Potvrzení přijetí upozornění", "body": "Upozornění jsme probrali se všemi, kdo pumpy obsluhují. Servis je objednaný.", "kind": "Interní"}, "p_rad": {"from": "Podklady – vnitřní předpisy", "subject": "Řád zdravotnické techniky (výňatek)", "body": "- každý zdravotnický prostředek je v evidenci oddělení zdravotnické techniky,\n- BTK, opravy a servis zadává oddělení jen osobám, které k tomu mají oprávnění (u servisu oprávnění od výrobce),\n- obsluhovat prostředek smí jen proškolený personál; instruktáž provádí výrobce nebo osoba jím pověřená, popř. proškolená osoba nemocnice podle návodu,\n- stanovená měřidla se používají jen s platným ověřením,\n- u zdrojů ionizujícího záření se hlídají zkoušky (přejímací, dlouhodobé stability, provozní stálosti).", "kind": ""}, "m_neohlasena": {"from": "SÚKL (simulace)", "kind": "Kontrola", "subject": "Kontrola dnes – neohlášená", "body": "Dobrý den, inspektoři SÚKL jsou na místě a zahajují kontrolu ještě dnes. Připravte prosím evidenci zdravotnických prostředků a záznamy o BTK, instruktážích a ověření měřidel."}}, "prep_messages": ["p_rad"], "start_messages": ["m_start"], "actions": [{"id": "a_overeni", "group": "Metrologie", "label": "Zadat ověření tlakoměru {tlakomer.sn}", "days": 2, "messages": ["m_ok"], "pick": {"prompt": "Komu zadáte ověření stanoveného měřidla?", "types": ["ams", "servis", "kalib"], "correct": {"where": [{"field": "typ", "eq": "ams"}]}}}, {"id": "a_tlak", "group": "Metrologie", "label": "Rozhodnout o tlakoměru {tlakomer.sn}", "days": 0, "choice": {"prompt": "Co s tlakoměrem uděláte do vyřešení?", "options": [{"id": "stop", "label": "Vyřadit z používání, dokud nebude ověřen"}, {"id": "use", "label": "Používat dál – ověření je objednané"}, {"id": "cal", "label": "Nechat ho zkalibrovat v servisu a používat dál"}]}, "feedback": [{"when": {"var": "a_tlak", "eq": "stop"}, "tone": "ok", "text": "Správně – stanovené měřidlo bez platného ověření se nesmí používat."}, {"tone": "bad", "text": "Pozor: tlakoměr nemá platné ověření. Objednané ověření ani kalibrace v servisu neopravňují ho používat."}]}, {"id": "a_btk", "group": "Údržba a servis", "label": "Objednat BTK pumpy {pumpa.sn}", "days": 2, "messages": ["m_ok"], "pick": {"prompt": "Komu zadáte BTK infuzní pumpy?", "types": ["servis", "revize", "ams"], "correct": {"rel": {"kind": "servisuje", "to": "pumpa"}}}}, {"id": "a_fsn", "group": "Hlášení a komunikace", "label": "Reagovat na bezpečnostní upozornění výrobce", "days": 1, "when": {"event": "e_fsn"}, "need": "Zatím žádné upozornění nepřišlo.", "messages": ["m_ok_fsn"], "choice": {"prompt": "Jak naložíte s upozorněním k pumpám InfuSIM P3?", "options": [{"id": "ok", "label": "Zjistit dotčené pumpy v evidenci, předat informaci obsluze, potvrdit přijetí výrobci a objednat aktualizaci u oprávněného servisu"}, {"id": "file", "label": "Založit upozornění do dokumentace"}, {"id": "stop", "label": "Vyřadit z provozu všechny infuzní pumpy"}]}}, {"id": "a_instr", "group": "Personál", "label": "Zajistit instruktáž nové sestry na infuzní pumpu", "days": 1, "when": {"event": "e_sestra"}, "need": "Zatím není koho proškolit.", "choice": {"prompt": "Jak zajistíte instruktáž Sestry ARO 2?", "options": [{"id": "ok", "label": "Instruktáž provede výrobce nebo osoba jím pověřená (popř. proškolená osoba nemocnice podle návodu) a zapíše se"}, {"id": "shift", "label": "Zaučí ji kolegyně na směně"}, {"id": "none", "label": "Instruktáž není potřeba"}]}}, {"id": "a_zds", "group": "Ionizující záření", "label": "Objednat zkoušku dlouhodobé stability mobilního RTG", "days": 3, "messages": ["m_ok"], "pick": {"prompt": "Komu zadáte zkoušku dlouhodobé stability?", "types": ["hodnoceni_izz", "servis", "zkus"], "correct": {"where": [{"field": "typ", "eq": "hodnoceni_izz"}]}}}, {"id": "a_zprava", "group": "Hlášení a komunikace", "label": "Poslat řediteli zprávu o připravenosti na kontrolu", "days": 0, "form": {"title": "Zpráva řediteli o připravenosti na kontrolu", "intro": "Stručně shrňte, co jste zjistili a co jste zařídili.", "fields": [{"id": "txt", "type": "text", "label": "Zjištění a opatření"}]}, "feedback": [{"when": {"text": {"field": "form.a_zprava.txt", "min_len": 80}}, "tone": "info", "text": "Zpráva odešla řediteli. Vyjádří se – sledujte zprávy."}, {"tone": "bad", "text": "Zpráva je hodně stručná – ředitel bude nejspíš chtít podrobnosti."}], "review": {"prompt": "Posuďte zprávu o připravenosti na kontrolu", "from": "Ředitel nemocnice", "timeout_days": 2, "timeout_verdict": "ok", "verdicts": [{"id": "ok", "label": "Přijato", "text": "Děkuji, zpráva je v pořádku."}, {"id": "back", "label": "Vráceno k doplnění", "text": "Zprávu prosím doplňte – chybí podstatné body (měřidla, BTK, instruktáže, rentgen).", "retry": true}]}}, {"id": "a_wait", "group": "Čas", "label": "Počkat jeden den", "days": 1, "repeat": true}, {"id": "a_close", "group": "Čas", "label": "Uzavřít a zobrazit rozbor", "days": 0, "end": true, "confirm": "Opravdu uzavřít? Další kroky už nepůjdou udělat."}], "events": [{"id": "e_porucha", "at_day": 1, "messages": ["m_porucha"]}, {"id": "e_fsn", "window_days": [2, 4], "messages": ["m_fsn"]}, {"id": "e_sestra", "at_day": 3, "messages": ["m_sestra"]}, {"id": "e_kontrola", "at_day": 10, "messages": ["m_kontrola"]}, {"id": "e_neohlasena", "manual": true, "label": "Neohlášená kontrola SÚKL", "messages": ["m_neohlasena"], "set": {"neohlasena": true}}], "cases": [{"id": "c_stav", "title": "Stav techniky – ARO a interní ambulance", "summary": "Prověřte evidenci před kontrolou. Odpovědi zapište zde.", "messages": ["m_start", "m_porucha", "m_fsn", "m_sestra", "m_kontrola"], "fields": [{"id": "stanovene", "label": "Je tlakoměr {tlakomer.sn} stanovené měřidlo?", "type": "select", "options": ["ano", "ne"], "correct": "ano"}, {"id": "overeni", "label": "Je jeho ověření platné?", "type": "select", "options": ["ano", "ne"], "correct": "ne"}, {"id": "pumpy", "label": "Kolik pump v nemocnici má software, kterého se týká upozornění výrobce?", "type": "number", "correct": 2}, {"id": "zds", "label": "Je zkouška dlouhodobé stability mobilního RTG v termínu?", "type": "select", "options": ["ano", "ne"], "correct": "ne"}]}], "rules": [{"id": "r_stanovene", "label": "Poznali jste stanovené měřidlo s propadlým ověřením", "ok": {"all": [{"det": {"role": "case:c_stav", "field": "stanovene"}, "is": "correct"}, {"det": {"role": "case:c_stav", "field": "overeni"}, "is": "correct"}]}, "good": "Tlakoměr je stanovené měřidlo (měření krevního tlaku pro zdravotní účely); ověření platí 2 roky a uplynulo.", "bad": "Tlakoměr pro zdravotní účely je stanovené měřidlo. Poslední ověření bylo v lednu 2023 a platí 2 roky – v listopadu 2026 už neplatí."}, {"id": "r_tlak", "label": "Tlakoměr bez platného ověření se nepoužívá", "ok": {"var": "a_tlak", "eq": "stop"}, "good": "Stanovené měřidlo bez platného ověření se nesmí používat – správně vyřazeno do ověření.", "bad": "Stanovené měřidlo bez platného ověření se nesmí používat. Objednané ověření ani kalibrace v servisu ho nenahrazují."}, {"id": "r_overeni", "label": "Ověření zadáno autorizovanému metrologickému středisku", "ok": {"picked": {"action": "a_overeni", "ok": true}}, "good": "Ověření stanovených měřidel provádí ČMI nebo autorizované metrologické středisko.", "bad": "Ověření stanoveného měřidla nemůže provést servis ani kalibrační laboratoř – jen ČMI nebo autorizované metrologické středisko."}, {"id": "r_btk", "label": "BTK pumpy zadána oprávněnému servisu před kontrolou", "ok": {"all": [{"picked": {"action": "a_btk", "ok": true}}, {"done_by": {"action": "a_btk", "day_lte": 10}}]}, "good": "BTK provádí osoba oprávněná výrobcem – správně a včas.", "bad": "Pumpa {pumpa.sn} má BTK po termínu (poslední v červnu 2025, interval 12 měsíců). BTK smí provést jen servis s oprávněním od výrobce – a měla být objednána před kontrolou."}, {"id": "r_fsn", "label": "Správná reakce na bezpečnostní upozornění výrobce", "only_if": {"event": "e_fsn"}, "ok": {"var": "a_fsn", "eq": "ok"}, "good": "Upozornění je třeba promítnout do praxe: dotčené pumpy, informace obsluze, potvrzení výrobci, aktualizace u oprávněného servisu.", "bad": "Upozornění výrobce nestačí založit; vyřadit všechny pumpy je zbytečně tvrdé. Je třeba najít dotčené pumpy, informovat obsluhu, potvrdit přijetí a zajistit aktualizaci."}, {"id": "r_pumpy", "label": "Správně určený počet dotčených pump", "ok": {"det": {"role": "case:c_stav", "field": "pumpy"}, "is": "correct"}, "good": "V evidenci jsou dvě pumpy InfuSIM P3 se softwarem 2.3.", "bad": "V evidenci nemocnice jsou dvě pumpy InfuSIM P3 se softwarem 2.3 – obě se upozornění týká."}, {"id": "r_instr", "label": "Nová sestra proškolena správně", "only_if": {"event": "e_sestra"}, "ok": {"var": "a_instr", "eq": "ok"}, "good": "Prostředek smí obsluhovat jen proškolená osoba; instruktáž se zapisuje.", "bad": "Zaučení na směně není instruktáž. Obsluhovat smí jen proškolená osoba – instruktáž provádí výrobce, osoba jím pověřená nebo proškolená osoba nemocnice podle návodu a zaznamená se."}, {"id": "r_zds", "label": "Zkouška dlouhodobé stability RTG zadána držiteli povolení", "ok": {"all": [{"det": {"role": "case:c_stav", "field": "zds"}, "is": "correct"}, {"picked": {"action": "a_zds", "ok": true}}]}, "good": "ZDS proběhla v říjnu 2024 a platí 12 měsíců – správně jste ji objednali u držitele povolení SÚJB.", "bad": "Poslední ZDS byla v říjnu 2024 (interval 12 měsíců). Zkoušku dlouhodobé stability provádí jen držitel povolení k hodnocení vlastností zdroje ionizujícího záření."}, {"id": "r_zprava", "label": "Zpráva vedení přijata", "only_if": {"started": "a_zprava"}, "ok": {"reviewed": {"action": "a_zprava", "verdict": "ok"}}, "good": "Vedení má přehled o stavu techniky a o tom, co jste zařídili.", "bad": "Zpráva vedení nebyla přijata – musí obsahovat zjištění i přijatá opatření."}], "outcomes": [{"min": 90, "label": "Připraveni na kontrolu", "text": "Evidence i technika jsou v pořádku."}, {"min": 60, "label": "Kontrola najde nedostatky", "text": "Hlavní věci jste vyřešili, ale něco zůstalo."}, {"min": 0, "label": "Kontrola dopadne špatně", "text": "Zásadní nedostatky zůstaly – projděte rozbor."}]}$sim$::jsonb, updated_at = now()
 where id = 'sprava-zp-kontrola' and definition::text not like '%"review"%'
   and definition->>'title' = 'Před kontrolou: technika na ARO a interně';
