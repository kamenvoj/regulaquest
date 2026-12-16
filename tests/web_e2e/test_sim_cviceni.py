# Cvičení: založení ve Studiu (scénář, pokusy, výsledky po termínu), termíny po paralelkách, otevření a ukončení termínu,
# kód termínu pro hosta z jiné paralelky, průchod studenta ve cvičení, skryté a pak zveřejněné výsledky, procvičování,
# výsledky ve Studiu (tabulka, rozbor pokusu, potíže). Spouštět po test_simulace.py.
import time, uuid, psycopg
from playwright.sync_api import sync_playwright
DSN = "host=/tmp/pg port=5544 user=postgres dbname=rqe2e"
c = psycopg.connect(DSN, autocommit=True)
g = c.execute("select id from student_groups order by created_at limit 1").fetchone()[0]
g2 = c.execute("insert into student_groups(name) values ('Paralelka B') on conflict (name) do update set name = excluded.name returning id").fetchone()[0]
for i, (u, grp) in enumerate([('rq-test01', g), ('rq-test02', g2)]):
    sid = str(uuid.UUID(int=3 + i * 100))
    c.execute("insert into auth.users(id, email) values (%s, %s) on conflict do nothing", (sid, u + '@studenti.regulaquest.invalid'))
    c.execute("insert into profiles(user_id, username, role, group_id) values (%s, %s, 'student', %s) on conflict (user_id) do update set group_id = excluded.group_id, active = true", (sid, u, grp))
if not c.execute("select 1 from publications limit 1").fetchone():
    c.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uuid.UUID(int=1)),)); c.execute("set role authenticated")
    c.execute("select rq_publish('test cvičení')"); c.execute("reset role")
c.execute("delete from sim_runs"); c.execute("delete from sim_exercises"); c.execute("delete from sim_scenario_groups")
c.execute("update sim_scenarios set status = 'ready' where id = 'vigilance-infuzni-pumpa'")
errs = []
def login(p, url, user):
    p.goto(url); p.fill('#rqUser', user); p.fill('#rqPass', 'Heslo12345AB'); p.click('button[type=submit]')
with sync_playwright() as pw:
    b = pw.chromium.launch()
    p = b.new_page(viewport={'width': 1500, 'height': 1000}); p.on('pageerror', lambda e: errs.append('S ' + str(e))); p.on('dialog', lambda d: d.accept())
    login(p, 'http://127.0.0.1:8765/studio/', 'vojta'); p.wait_for_selector('#page-home'); time.sleep(0.8)
    p.click('#spaces [data-space=sim]'); time.sleep(0.8)
    p.click('.nav-item[data-page=simex]'); time.sleep(1)
    p.click('[data-new]'); time.sleep(1)
    p.fill('#exSet [name=title]', 'Vigilance – cvičení 1'); p.fill('#exSet [name=note]', 'Pracujte samostatně.')
    p.check('#exSet input[name=sc][value="vigilance-infuzni-pumpa"]'); p.fill('#exSet [name=attempts]', '2'); p.select_option('#exSet [name=results]', 'close')
    p.click('#exSet button[type=submit]'); time.sleep(1)
    p.click('[data-sub=terms]'); time.sleep(0.5); p.click('[data-addterm]'); time.sleep(1); p.click('[data-addterm]'); time.sleep(1)
    rows = p.locator('[data-term]')
    rows.nth(0).locator('[data-f=group_id]').select_option(str(g)); time.sleep(0.8)
    p.locator('[data-term]').nth(1).locator('[data-f=group_id]').select_option(str(g2)); time.sleep(0.8)
    p.locator('[data-term]').nth(0).locator('[data-now]').click(); time.sleep(1)
    print('termíny:', [x.replace('\n', ' ')[:70] for x in p.locator('[data-term] td:nth-child(7)').all_inner_texts()])
    codeA = p.locator('[data-term]').nth(0).locator('.ex-code').inner_text()
    p.screenshot(path='/tmp/e1-terminy.png', full_page=True)
    p.locator('[data-term]').nth(0).locator('[data-show]').click(); time.sleep(0.4); p.screenshot(path='/tmp/e2-kod.png'); p.click('.ex-proj button'); time.sleep(0.3)
    # student A
    r = b.new_page(viewport={'width': 1400, 'height': 1000}); r.on('pageerror', lambda e: errs.append('R ' + str(e))); r.on('dialog', lambda d: d.accept())
    login(r, 'http://127.0.0.1:8765/ctecka/#/simulace', 'rq-test01'); time.sleep(1.5)
    r.goto('http://127.0.0.1:8765/ctecka/#/simulace'); time.sleep(1.2)
    print('student – cvičení:', r.locator('.sim-ex').first.inner_text().replace('\n', ' | ')[:220])
    r.screenshot(path='/tmp/e3-student.png', full_page=True)
    r.locator('.sim-ex a.btn', has_text='Začít').click(); time.sleep(0.8)
    print('úvod:', r.locator('.sim-intro .eyebrow').inner_text()); r.click('#simStart'); time.sleep(1)
    if r.locator('#simBegin').count(): r.click('#simBegin'); time.sleep(0.6)
    r.locator('.sim-act', has_text='Vyžádat si podrobnosti').click(); time.sleep(0.5)
    r.locator('.sim-act', has_text='Uzavřít').click(); time.sleep(1.5)
    print('po odevzdání:', r.locator('.sim-page').inner_text().replace('\n', ' | ')[:160])
    r.goto('http://127.0.0.1:8765/ctecka/#/simulace'); time.sleep(1.5)
    print('seznam po pokusu:', r.locator('.sim-ex').first.inner_text().replace('\n', ' | ')[:260])
    print('procvičování zatím:', r.locator('h2.sim-h2', has_text='Procvičování').count())
    # host z paralelky B kódem termínu A
    h = b.new_page(viewport={'width': 1300, 'height': 900}); h.on('pageerror', lambda e: errs.append('H ' + str(e)))
    login(h, 'http://127.0.0.1:8765/ctecka/#/simulace', 'rq-test02'); time.sleep(1.5); h.goto('http://127.0.0.1:8765/ctecka/#/simulace'); time.sleep(1.2)
    print('host před kódem:', h.locator('.sim-ex .kind').first.inner_text())
    h.locator('.sim-joinbox summary').click(); h.fill('#simJoin input', codeA.lower()); h.click('#simJoin button'); time.sleep(1.5)
    print('host po kódu:', h.locator('.sim-ex .kind').first.inner_text())
    # ukončení termínu → výsledky a procvičování
    p.click('[data-sub=terms]'); time.sleep(0.5); p.locator('[data-term]').nth(0).locator('[data-stop]').click(); time.sleep(1)
    r.evaluate("SM.loadedAt = 0"); r.goto('http://127.0.0.1:8765/ctecka/#/'); time.sleep(0.5); r.goto('http://127.0.0.1:8765/ctecka/#/simulace'); time.sleep(1.5)
    print('po skončení:', r.locator('.sim-ex').first.inner_text().replace('\n', ' | ')[:260], '| procvičování:', r.locator('.sim-card:not(.sim-ex) h2').all_inner_texts())
    r.locator('.sim-ex-res a').first.click(); time.sleep(1.5); print('rozbor:', r.locator('.sim-score strong').inner_text() if r.locator('.sim-score').count() else r.locator('.sim-page').inner_text()[:80])
    # výsledky ve Studiu
    p.click('[data-sub=res]'); time.sleep(1.5)
    print('Studio výsledky:', p.locator('.ex-rhead span').first.inner_text(), '| řádky:', [x.replace('\t', ' | ')[:90] for x in p.locator('.ex-res tr').all_inner_texts()[1:]])
    print('potíže:', p.locator('h3:has-text("potíže") + p + table tr').count() - 1)
    p.screenshot(path='/tmp/e4-vysledky.png', full_page=True)
    p.locator('.ex-res [data-run]').first.click(); time.sleep(1); print('rozbor ve Studiu:', p.locator('.ex-rundlg .sim-score strong').inner_text()); p.click('.ex-rundlg [data-x]')
    p.click('[data-back]'); time.sleep(0.6); print('seznam cvičení:', p.locator('.ex-card').first.inner_text().replace('\n', ' | ')[:200])
print('chyby:', errs or 'žádné')
