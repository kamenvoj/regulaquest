# Doplňky: náhodné hodnoty ve scénáři ({rnd.id} v textech), uzamčení akce efektem, odkazy zpráv na předpisy,
# rozbor skupiny k promítnutí (anonymně). Spouštět po test_sim_zivy.py.
import time, uuid, psycopg, json
from playwright.sync_api import sync_playwright
DSN = "host=/tmp/pg port=5544 user=postgres dbname=rqe2e"
c = psycopg.connect(DSN, autocommit=True)
g = c.execute("select id from student_groups where name = 'Testovací skupina'").fetchone()[0]
if not c.execute("select 1 from publications limit 1").fetchone():
    c.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uuid.UUID(int=1)),)); c.execute("set role authenticated"); c.execute("select rq_publish('test doplňků')"); c.execute("reset role")
c.execute("delete from sim_runs"); c.execute("delete from sim_exercises"); c.execute("delete from sim_teams")
c.execute("update sim_scenarios set status = 'ready' where id = 'vigilance-infuzni-pumpa'")
# cvičení s odevzdanými pokusy (pro rozbor skupiny)
c.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uuid.UUID(int=1)),)); c.execute("set role authenticated")
ex = c.execute("select rq_sim_exercise_save(null, %s::jsonb)", (json.dumps({'title': 'Vigilance – rozbor', 'scenarios': ['vigilance-infuzni-pumpa']}),)).fetchone()[0]
t = c.execute("select rq_sim_term_save(null, %s::jsonb)", (json.dumps({'exercise_id': str(ex), 'group_id': str(g), 'opens_at': '2000-01-01T00:00:00Z', 'closes_at': '2001-01-01T00:00:00Z'}),)).fetchone()[0]
c.execute("reset role")
users = [r[0] for r in c.execute("select user_id from profiles where group_id = %s and role = 'student' order by username limit 6", (g,)).fetchall()]
for i, u in enumerate(users):
    ok = ['r_class', 'r_mir'] if i % 2 else ['r_class']; bad = ['r_mir', 'r_trend'] if not i % 2 else ['r_trend']
    c.execute("insert into sim_runs(scenario_id, user_id, state, term_id, attempt, finished_at, result) values ('vigilance-infuzni-pumpa', %s, %s, %s, 1, now(), %s)",
              (u, json.dumps({'t': 100, 'vars': {'severity': 'serious' if i % 3 else 'user'}, 'log': []}), t, json.dumps({'pct': 40 + i * 10, 'outcome': 'Zvládnuto s výhradami' if i % 2 else 'Nezvládnuto', 'ok': [x for x in ok if x not in bad], 'bad': bad})))
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    p = b.new_page(viewport={'width': 1500, 'height': 1000}); p.on('pageerror', lambda e: errs.append('S ' + str(e))); p.on('dialog', lambda d: d.accept())
    p.goto('http://127.0.0.1:8765/studio/'); p.fill('#rqUser', 'vojta'); p.fill('#rqPass', 'Heslo12345AB'); p.click('button[type=submit]'); p.wait_for_selector('#page-home'); time.sleep(0.8)
    p.click('#spaces [data-space=sim]'); time.sleep(1); p.click('.sa-tabs [data-area="vigilance"]'); time.sleep(0.6)
    p.locator('.sim-sc [data-edit]').first.click(); time.sleep(1.2)
    p.click('.se-tabs [data-tab=ind]'); time.sleep(0.4); p.click('[data-addrnd]'); time.sleep(0.4)
    p.fill('[data-k="randoms.0.id"]', 'nemocnice2'); p.locator('[data-k="randoms.0.id"]').dispatch_event('change'); time.sleep(0.4)
    p.fill('[data-rndopts="0"]', 'Nemocnice Bor\nMěstská nemocnice Hrádek'); p.locator('[data-rndopts="0"]').dispatch_event('change'); time.sleep(0.4)
    print('značka:', p.locator('.se-body code').last.inner_text())
    p.click('.se-tabs [data-tab=msg]'); time.sleep(0.4)
    card = p.locator('details.se-card[data-open-key="msg.m_hlaseni"]'); card.locator('summary').click(); time.sleep(0.2)
    subj = card.locator('[data-k="messages.m_hlaseni.subject"]'); subj.fill('Podezření na předávkování – {rnd.nemocnice2}'); subj.dispatch_event('change'); time.sleep(0.4)
    card = p.locator('details.se-card[data-open-key="msg.m_hlaseni"]')
    if card.get_attribute('open') is None: card.locator('summary').click(); time.sleep(0.2)
    r = card.locator('[data-addmref="m_hlaseni"]'); r.fill('MDR|Článek 87'); r.press('Enter'); time.sleep(0.4)
    # uzamčení: událost „lhůta“ zamkne hlášení
    p.click('.se-tabs [data-tab=ev]'); time.sleep(0.4)
    ev = p.locator('details.se-card').filter(has_text='SÚKL').first; ev.locator('summary').click(); time.sleep(0.3)
    ev.locator('[data-eff-lock]').first.select_option('a_mir'); time.sleep(0.5)
    print('kontrola – chyby:', p.locator('.se-check .err li').all_inner_texts())
    p.click('[data-trytab]'); time.sleep(0.6); p.fill('#simSeed', '2'); p.click('#simStart'); time.sleep(0.8)
    if p.locator('#seTry #simBegin').count(): p.click('#seTry #simBegin'); time.sleep(0.5)
    p.click('#seTry .sim-tabs button:has-text("Události")'); time.sleep(0.4)
    print('zpráva s náhodnou hodnotou:', p.locator('#seTry .sim-msg h2').inner_text(), '| předpisy:', p.locator('#seTry .sim-refs').inner_text())
    p.click('#seTry [data-skip="72"]'); time.sleep(0.3)
    for _ in range(5): p.click('#seTry [data-skip="72"]'); time.sleep(0.3)
    print('po lhůtě – hlášení v úkonech:', p.locator('#seTry .sim-act', has_text='Podat hlášení příslušnému').count())
    p.screenshot(path='/tmp/g1-nahoda.png', full_page=True)
    p.click('[data-back]'); time.sleep(0.6)
    # rozbor skupiny
    p.click('.nav-item[data-page=simex]'); time.sleep(1); p.locator('.ex-card').first.click(); time.sleep(1); p.click('[data-sub=res]'); time.sleep(1.5)
    p.click('[data-debrief]'); time.sleep(1)
    print('rozbor skupiny:', p.locator('.db-kpi').inner_text().replace('\n', ' ')[:120])
    print('potíže:', [x.replace('\n', ' ')[:70] for x in p.locator('.db-rule .db-row').all_inner_texts()[:3]])
    print('rozhodování:', p.locator('.db-q h4').first.inner_text(), '|', [x.replace('\n', ' ')[:60] for x in p.locator('.db-q').first.locator('.db-row').all_inner_texts()[:4]])
    print('anonymní (bez kódů):', 'rq-' not in p.locator('.db').inner_text())
    p.screenshot(path='/tmp/g2-rozbor.png', full_page=True)
print('chyby:', errs or 'žádné')
