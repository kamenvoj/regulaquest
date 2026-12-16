# Živý panel vyučujícího: termín cvičení, stavy účastníků (nezačal / hraje / odevzdáno), den simulace a poslední krok,
# zpráva vybraným, pozastavení a spuštění (studentovi stojí čas a úkony), ruční událost, prodloužení termínu.
# Spouštět po test_sim_tymy.py.
import time, uuid, psycopg, json
from playwright.sync_api import sync_playwright
DSN = "host=/tmp/pg port=5544 user=postgres dbname=rqe2e"
c = psycopg.connect(DSN, autocommit=True)
g = c.execute("select id from student_groups where name = 'Testovací skupina'").fetchone()[0]
sid = str(uuid.UUID(int=3))
c.execute("insert into auth.users(id, email) values (%s, 'rq-test01@studenti.regulaquest.invalid') on conflict do nothing", (sid,))
c.execute("insert into profiles(user_id, username, role, group_id) values (%s, 'rq-test01', 'student', %s) on conflict (user_id) do update set group_id = excluded.group_id, active = true", (sid, g))
if not c.execute("select 1 from publications limit 1").fetchone():
    c.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uuid.UUID(int=1)),)); c.execute("set role authenticated"); c.execute("select rq_publish('test živě')"); c.execute("reset role")
c.execute("delete from sim_runs"); c.execute("delete from sim_exercises"); c.execute("delete from sim_teams")
c.execute("update sim_scenarios set status = 'ready' where id in ('vigilance-infuzni-pumpa', 'sprava-zp-kontrola')")
c.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uuid.UUID(int=1)),)); c.execute("set role authenticated")
ex = c.execute("select rq_sim_exercise_save(null, %s::jsonb)", (json.dumps({'title': 'Správa ZP – živě', 'scenarios': ['sprava-zp-kontrola']}),)).fetchone()[0]
c.execute("select rq_sim_term_save(null, %s::jsonb)", (json.dumps({'exercise_id': str(ex), 'group_id': str(g), 'opens_at': '2000-01-01T00:00:00Z', 'closes_at': '2999-01-01T00:00:00Z', 'live': True}),))
c.execute("reset role")
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    s = b.new_page(viewport={'width': 1300, 'height': 950}); s.on('pageerror', lambda e: errs.append('R ' + str(e))); s.on('dialog', lambda d: d.accept())
    s.goto('http://127.0.0.1:8765/ctecka/#/simulace'); s.fill('#rqUser', 'rq-test01'); s.fill('#rqPass', 'Heslo12345AB'); s.click('button[type=submit]'); time.sleep(1.5)
    s.goto('http://127.0.0.1:8765/ctecka/#/simulace'); time.sleep(1.2)
    s.locator('.sim-ex a.btn', has_text='Začít').click(); time.sleep(0.8); s.click('#simStart'); time.sleep(1)
    s.locator('.sim-act', has_text='Počkat jeden den').click(); time.sleep(1)
    p = b.new_page(viewport={'width': 1500, 'height': 1000}); p.on('pageerror', lambda e: errs.append('S ' + str(e))); p.on('dialog', lambda d: d.accept())
    p.goto('http://127.0.0.1:8765/studio/'); p.fill('#rqUser', 'vojta'); p.fill('#rqPass', 'Heslo12345AB'); p.click('button[type=submit]'); p.wait_for_selector('#page-home'); time.sleep(0.8)
    p.click('#spaces [data-space=sim]'); time.sleep(0.8); p.click('.nav-item[data-page=simex]'); time.sleep(1); p.locator('.ex-card').first.click(); time.sleep(2)
    print('záložka:', p.locator('#simExContent .se-tabs button.on').inner_text(), '| souhrn:', p.locator('#lvSum').inner_text().replace('\n', ' '))
    card = p.locator('.lv-card.play'); print('hraje:', card.inner_text().replace('\n', ' | ')[:200])
    card.locator('[data-lvsel]').check(); p.fill('#lvMsg', 'Nezapomeňte na tlakoměr.'); p.click('[data-lvmsg]'); time.sleep(1)
    p.click('[data-lvpause]'); time.sleep(1)
    s.evaluate("SM.player.pull()"); time.sleep(2)
    print('student – banner:', s.locator('.sim-wait').inner_text()[:80], '| úkony zamčené:', s.locator('.sim-act:not([disabled])').count() == 0)
    s.click('.sim-tabs button:has-text("Události")'); time.sleep(0.4); print('student – pošta:', s.locator('.sim-inbox .subj').all_inner_texts()[:2])
    time.sleep(10); print('panel po obnově:', p.locator('#lvSum').inner_text().replace('\n', ' ')[:120])
    p.screenshot(path='/tmp/f1-zive.png', full_page=True)
    p.click('[data-lvresume]'); time.sleep(0.8); p.select_option('#lvEv', 'e_neohlasena'); p.click('[data-lvev]'); time.sleep(1)
    s.evaluate("SM.player.pull()"); time.sleep(2)
    print('student po spuštění – úkony:', s.locator('.sim-act:not([disabled])').count() > 0, '| pošta:', s.locator('.sim-inbox .subj').all_inner_texts()[:1])
    left0 = p.locator('#lvLeft').inner_text(); p.click('[data-ext]'); time.sleep(1.5); print('prodloužení:', left0, '→', p.locator('#lvLeft').inner_text())
print('chyby:', errs or 'žádné')
