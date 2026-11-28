# Scénář nad katalogem: role (náhodně / odvozeně), zástupné značky v textech, fáze, podmínky na údaje a vztahy ve světě,
# kontrola při tvorbě a zkušební průchody naslepo v editoru; průchod ve studentské části se snímkem světa.
# Spouštět po test_sim_katalog.py (migrace 29–31).
import json, time, psycopg
from playwright.sync_api import sync_playwright
DSN = "host=/tmp/pg port=5544 user=postgres dbname=rqe2e"
c = psycopg.connect(DSN, autocommit=True)
DEF = {"version": 2, "module": "obecne", "title": "Test – měřidlo v nemocnici", "summary": "Test světa.", "role": "Technik {nemocnice}", "intro": "Test.",
  "time": {"mode": "step"}, "max_day": 10, "clock": "Den {d}",
  "stages": [{"id": "f1", "label": "Zjištění"}, {"id": "f2", "label": "Řešení"}],
  "roles": [{"id": "kus", "label": "Měřidlo", "kind": "unit", "filter": {"where": [{"field": "mereni", "eq": True}]}},
            {"id": "nemocnice", "label": "Nemocnice", "kind": "subject", "from": {"role": "kus", "path": "holder"}},
            {"id": "pumpa", "label": "Pumpa", "kind": "unit", "filter": {"of": "nemocnice", "where": [{"field": "produkt", "eq": "Volumetrická infuzní pumpa"}]}, "set": {"btk_posl": "2024-01-15"}},
            {"id": "servis", "label": "Servis", "kind": "subject", "filter": {"types": ["servis"]}}],
  "messages": {"m1": {"from": "{nemocnice}", "subject": "Měřidlo {kus.sn} – {kus.vyrobek}", "body": "Stanovené měřidlo: {kus.stanovene}. Pumpa {pumpa}, poslední BTK {pumpa.btk_posl}."}},
  "start_messages": ["m1"],
  "ui": {"panels": [{"type": "spis", "label": "Spis", "roles": [{"role": "kus", "fields": [{"id": "sn", "mode": "visible"}, {"id": "vyrobek", "mode": "visible"},
        {"id": "stanovene", "mode": "student", "label": "Je to stanovené měřidlo?"}, {"id": "overeni_posl", "mode": "request", "days": 1, "from": "AMS"}]}]},
    {"type": "evidence", "label": "Evidence ZP", "role": "nemocnice", "fields": ["sn", "umisteni", "stav"]},
    {"type": "directory", "label": "Adresář", "types": ["servis", "ams", "organ"], "fields": ["adresa"]}, {"type": "mail", "label": "Pošta"}]},
  "actions": [{"id": "a1", "label": "Prověřit {kus}", "days": 1, "goto": "f2", "stages": ["f1"]},
              {"id": "a3", "label": "Zadat servis pumpy", "days": 0, "stages": ["f2"], "pick": {"prompt": "Komu zadáte servis pumpy {pumpa}?", "types": ["servis", "ams"], "correct": {"rel": {"kind": "servisuje", "to": "pumpa"}}}},
              {"id": "a2", "label": "Uzavřít", "days": 0, "end": True, "stages": ["f2"]}],
  "rules": [{"id": "r1", "label": "Měřidlo je stanovené", "ok": {"attr": {"role": "kus", "field": "stanovene"}, "eq": True}},
            {"id": "r2", "label": "Servis je oprávněný pro pumpu", "ok": {"rel": {"from": "servis", "to": "pumpa", "kind": "servisuje"}}},
            {"id": "r3", "label": "Správně určeno stanovené měřidlo", "ok": {"det": {"role": "kus", "field": "stanovene"}, "is": "correct"}},
            {"id": "r4", "label": "Servis zadán oprávněné firmě", "ok": {"picked": {"action": "a3", "ok": True}}}],
  "outcomes": [{"min": 0, "label": "Hotovo", "text": ""}]}
import uuid
if not c.execute("select 1 from publications limit 1").fetchone():      # studentská část potřebuje publikaci
    c.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uuid.UUID(int=1)),)); c.execute("set role authenticated")
    c.execute("select rq_publish('test světa')"); c.execute("reset role")
c.execute("delete from sim_runs where scenario_id = 'test-svet'"); c.execute("delete from sim_scenarios where id = 'test-svet'")
c.execute("insert into sim_scenarios(id, module, title, summary, status, definition) values ('test-svet', 'obecne', %s, 'Test.', 'draft', %s)", (DEF['title'], json.dumps(DEF)))
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    p = b.new_page(viewport={'width': 1500, 'height': 1000}); p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: d.accept())
    p.goto('http://127.0.0.1:8765/studio/'); p.fill('#rqUser', 'vojta'); p.fill('#rqPass', 'Heslo12345AB'); p.click('button[type=submit]')
    p.wait_for_selector('#page-home'); time.sleep(0.8)
    p.click('#spaces [data-space=sim]'); time.sleep(1)
    p.click('.sa-tabs [data-area="obecne"]'); time.sleep(0.6)
    p.locator('.sim-sc', has_text='Test – měřidlo').locator('[data-edit]').click(); time.sleep(1.2)
    p.click('.se-tabs [data-tab=roles]'); time.sleep(0.6)
    print('role:', [t.split('\n')[0] for t in p.locator('.se-body details.se-card summary').all_inner_texts()])
    print('ukázka obsazení:', p.locator('.se-body table.se-tbl').last.inner_text().replace('\n', ' | ').replace('\t', ' '))
    p.locator('.se-body details.se-card summary').first.click(); time.sleep(0.3)
    p.screenshot(path='/tmp/s1-role.png', full_page=True)
    p.select_option('[data-addrole]', 'subject'); time.sleep(0.6)
    card = p.locator('.se-body details.se-card').last
    if not card.evaluate('d => d.open'): card.locator('summary').click(); time.sleep(0.2)
    card.locator('[data-rtypes] input[value=nb]').check(); time.sleep(0.6)
    print('nová role – kandidáti:', p.locator('.se-body details.se-card').last.locator('.se-sub p.fine', has_text='Vyhovuje').inner_text())
    p.click('.se-tabs [data-tab=ui]'); time.sleep(0.4)
    print('panely:', [t.split('\n')[0] for t in p.locator('.se-body details.se-card summary').all_inner_texts()])
    p.locator('.se-body details.se-card summary').first.click(); time.sleep(0.3)
    p.screenshot(path='/tmp/s5-pohled.png', full_page=True)
    p.click('.se-tabs [data-tab=stages]'); time.sleep(0.4)
    print('fáze:', p.locator('.se-flow .se-stage').all_inner_texts())
    p.screenshot(path='/tmp/s2-faze.png', full_page=True)
    p.click('.se-tabs [data-tab=rule]'); time.sleep(0.4); p.locator('.se-body details.se-card summary').first.click(); time.sleep(0.3)
    print('podmínka na údaj:', p.locator('.se-body details.se-card').first.locator('.se-row[data-t=attr]').inner_text().replace('\n', ' ')[:120])
    p.click('.se-tabs [data-tab=check]'); time.sleep(0.4)
    p.fill('[data-simn]', '100'); p.click('[data-simrun]'); time.sleep(1.5)
    print('průchody naslepo:', p.locator('.se-simres p').first.inner_text())
    p.screenshot(path='/tmp/s3-kontrola.png', full_page=True)
    p.click('[data-save]'); time.sleep(1)
    d = c.execute("select definition from sim_scenarios where id = 'test-svet'").fetchone()[0]
    print('uloženo – rolí:', len(d['roles']), '| world v definici:', 'world' in d)
    # studentská část (správce vidí koncept)
    p = b.new_page(viewport={'width': 1400, 'height': 1000}); p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: d.accept())
    p.goto('http://127.0.0.1:8765/ctecka/#/simulace/test-svet'); p.fill('#rqUser', 'vojta'); p.fill('#rqPass', 'Heslo12345AB'); p.click('button[type=submit]')
    p.wait_for_selector('#simStart'); p.click('#simStart'); time.sleep(1.5)
    print('role studenta:', p.locator('.sim-head .muted').first.inner_text(), '| fáze:', p.locator('.sim-stage').inner_text())
    p.click('.sim-tabs button:has-text("Pošta")'); time.sleep(0.4)
    print('zpráva:', p.locator('.sim-msg h2').inner_text(), '|', p.locator('.sim-msg .sim-body').inner_text().replace('\n', ' '))
    print('akce:', p.locator('.sim-act span').all_inner_texts())
    print('záložky:', p.locator('.sim-tabs button').all_inner_texts())
    p.click('.sim-tabs button:has-text("Spis")'); time.sleep(0.4)
    p.select_option('[data-det="kus.stanovene"]', 'true'); time.sleep(0.8)
    p.click('[data-req="kus.overeni_posl"]'); time.sleep(1)
    print('spis:', p.locator('.sim-card2').inner_text().replace('\n', ' | ')[:300])
    p.screenshot(path='/tmp/s4-student.png', full_page=True)
    p.click('.sim-tabs button:has-text("Evidence")'); time.sleep(0.4); print('evidence řádků:', p.locator('.sim-tbl.wide tr').count() - 1)
    p.click('.sim-tabs button:has-text("Adresář")'); time.sleep(0.4); print('adresář řádků:', p.locator('.sim-tbl.wide tr').count() - 1)
    p.screenshot(path='/tmp/s6-adresar.png', full_page=True)
    p.locator('.sim-act', has_text='Prověřit').click(); time.sleep(1.2)
    print('po akci – fáze:', p.locator('.sim-stage').inner_text(), '| akce:', p.locator('.sim-act span').all_inner_texts())
    p.locator('.sim-act', has_text='Zadat servis').click(); time.sleep(0.5)
    print('výběr – otázka:', p.locator('#simDlgH').inner_text(), '| nabídka:', p.locator('#simDlg .sim-pick label').all_inner_texts())
    p.locator('#simDlg .sim-pick label', has_text='ServisPlus').locator('input').check(); p.click('#simDlg button[type=submit]'); time.sleep(1)
    p.locator('.sim-act', has_text='Uzavřít').click(); time.sleep(2.5)
    print('rozbor:', [t.replace('\n', ' ')[:60] for t in p.locator('.sim-rules li').all_inner_texts()])
    print('DB průchod:', c.execute("select world is not null, state->'cast'->>'kus', state->'det', state->'revealed' is not null from sim_runs where scenario_id='test-svet' order by started_at desc limit 1").fetchone())
print('chyby:', errs or 'žádné')
