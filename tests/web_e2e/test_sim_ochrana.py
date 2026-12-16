# Ochrana scénářů: záznam přístupů a neviditelné označení kopie – student načte scénář, text zprávy „unikne“,
# ve Studiu ho „Dohledat únik“ přiřadí k účtu. Spouštět po test_sim_doplnky.py.
import time, uuid, psycopg
from playwright.sync_api import sync_playwright
DSN = "host=/tmp/pg port=5544 user=postgres dbname=rqe2e"
c = psycopg.connect(DSN, autocommit=True)
g = c.execute("select id from student_groups where name = 'Testovací skupina'").fetchone()[0]
c.execute("insert into auth.users(id, email) values (%s, 'rq-test01@studenti.regulaquest.invalid') on conflict do nothing", (str(uuid.UUID(int=3)),))
c.execute("insert into profiles(user_id, username, role, group_id) values (%s, 'rq-test01', 'student', %s) on conflict (user_id) do update set group_id = excluded.group_id, active = true", (str(uuid.UUID(int=3)), g))
if not c.execute("select 1 from publications limit 1").fetchone():
    c.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uuid.UUID(int=1)),)); c.execute("set role authenticated"); c.execute("select rq_publish('test ochrany')"); c.execute("reset role")
c.execute("delete from sim_runs"); c.execute("delete from sim_exercises"); c.execute("delete from sim_access_log")
c.execute("update sim_scenarios set status = 'ready' where id = 'vigilance-infuzni-pumpa'")
c.execute("insert into sim_scenario_groups(scenario_id, group_id) values ('vigilance-infuzni-pumpa', %s) on conflict do nothing", (g,))
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    s = b.new_page(viewport={'width': 1300, 'height': 950}); s.on('pageerror', lambda e: errs.append('R ' + str(e)))
    s.goto('http://127.0.0.1:8765/ctecka/#/simulace'); s.fill('#rqUser', 'rq-test01'); s.fill('#rqPass', 'Heslo12345AB'); s.click('button[type=submit]'); time.sleep(1.5)
    s.goto('http://127.0.0.1:8765/ctecka/#/simulace/vigilance-infuzni-pumpa'); time.sleep(1.2)
    s.click('#simStart'); time.sleep(1)
    s.click('.sim-tabs button:has-text("Dokumentace")') if s.locator('.sim-tabs button:has-text("Dokumentace")').count() else None; time.sleep(0.4)
    leak = s.locator('.sim-body').first.inner_text()
    print('text vypadá běžně:', leak[:60].replace('\n', ' '), '| skryté znaky:', sum(ch in '​‌⁠' for ch in leak))
    p = b.new_page(viewport={'width': 1500, 'height': 1000}); p.on('pageerror', lambda e: errs.append('S ' + str(e)))
    p.goto('http://127.0.0.1:8765/studio/'); p.fill('#rqUser', 'vojta'); p.fill('#rqPass', 'Heslo12345AB'); p.click('button[type=submit]'); p.wait_for_selector('#page-home'); time.sleep(0.8)
    p.click('#spaces [data-space=sim]'); time.sleep(0.8); p.click('.nav-item[data-page=simteach]'); time.sleep(1); p.click('[data-ttab=audit]'); time.sleep(1)
    print('záznam přístupů:', [x.replace('\t', ' | ')[:80] for x in p.locator('.st-man table').last.locator('tr').all_inner_texts()[1:3]])
    p.fill('#trText', 'Kolega poslal: ' + leak + ' … konec'); p.click('[data-trace]'); time.sleep(1.2)
    print('dohledáno:', p.locator('.st-man table').first.locator('tr').nth(1).inner_text().replace('\t', ' | ')[:120])
    p.fill('#trText', leak.split('\n')[0]); p.click('[data-trace]'); time.sleep(1.2)
    print('jen první odstavec:', p.locator('.st-man table').first.locator('tr').nth(1).inner_text().replace('\t', ' | ')[:60])
    p.fill('#trText', 'Obyčejný text bez označení'); p.click('[data-trace]'); time.sleep(1)
    print('bez označení:', p.locator('.st-man .notice').inner_text()[:60])
    p.screenshot(path='/tmp/h1-ochrana.png', full_page=True)
print('chyby:', errs or 'žádné')
