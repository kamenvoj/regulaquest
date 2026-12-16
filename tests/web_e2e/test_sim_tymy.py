# Týmy: student založí tým (automatický název, kód), druhý se přidá kódem; týmové cvičení – jeden společný průchod,
# druhý člen sleduje (jen čtení, obnova), převezme řízení, první pak jen sleduje; odevzdání týmu; Studio – týmy
# v paralelce a výsledky s týmem. Spouštět po test_sim_cviceni.py.
import time, uuid, psycopg, json
from playwright.sync_api import sync_playwright
DSN = "host=/tmp/pg port=5544 user=postgres dbname=rqe2e"
c = psycopg.connect(DSN, autocommit=True)
g = c.execute("select id from student_groups where name = 'Testovací skupina'").fetchone()[0]
for i, u in enumerate(['rq-test01', 'rq-test02']):
    sid = str(uuid.UUID(int=3 + i * 100))
    c.execute("insert into auth.users(id, email) values (%s, %s) on conflict do nothing", (sid, u + '@studenti.regulaquest.invalid'))
    c.execute("insert into profiles(user_id, username, role, group_id) values (%s, %s, 'student', %s) on conflict (user_id) do update set group_id = excluded.group_id, active = true", (sid, u, g))
if not c.execute("select 1 from publications limit 1").fetchone():
    c.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uuid.UUID(int=1)),)); c.execute("set role authenticated")
    c.execute("select rq_publish('test týmů')"); c.execute("reset role")
c.execute("delete from sim_runs"); c.execute("delete from sim_exercises"); c.execute("delete from sim_teams")
c.execute("update sim_scenarios set status = 'ready' where id = 'vigilance-infuzni-pumpa'")
c.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uuid.UUID(int=1)),)); c.execute("set role authenticated")
ex = c.execute("select rq_sim_exercise_save(null, %s::jsonb)", (json.dumps({'title': 'Vigilance v týmech', 'scenarios': ['vigilance-infuzni-pumpa'], 'mode': 'team', 'attempts': 1}),)).fetchone()[0]
c.execute("select rq_sim_term_save(null, %s::jsonb)", (json.dumps({'exercise_id': str(ex), 'group_id': str(g), 'opens_at': '2000-01-01T00:00:00Z', 'closes_at': '2999-01-01T00:00:00Z', 'live': True}),))
c.execute("reset role")
errs = []
def login(p, user):
    p.goto('http://127.0.0.1:8765/ctecka/#/simulace'); p.fill('#rqUser', user); p.fill('#rqPass', 'Heslo12345AB'); p.click('button[type=submit]'); time.sleep(1.5)
    p.goto('http://127.0.0.1:8765/ctecka/#/simulace'); time.sleep(1.2)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    a = b.new_page(viewport={'width': 1300, 'height': 950}); a.on('pageerror', lambda e: errs.append('A ' + str(e))); a.on('dialog', lambda d: d.accept())
    login(a, 'rq-test01')
    print('A – bez týmu:', a.locator('#simTeam').inner_text().replace('\n', ' ')[:120], '| tlačítko Začít:', a.locator('.sim-ex a.btn').count())
    a.click('[data-tnew]'); time.sleep(1.2)
    team = a.locator('#simTeam').inner_text().replace('\n', ' '); code = a.locator('#simTeam .code').inner_text()
    print('A – tým:', team[:140])
    a.locator('.sim-ex a.btn', has_text='Začít').click(); time.sleep(0.8); a.click('#simStart'); time.sleep(1)
    if a.locator('#simBegin').count(): a.click('#simBegin'); time.sleep(0.6)
    a.locator('.sim-act', has_text='Vyžádat si podrobnosti').click(); time.sleep(1)
    bb = b.new_page(viewport={'width': 1300, 'height': 950}); bb.on('pageerror', lambda e: errs.append('B ' + str(e))); bb.on('dialog', lambda d: d.accept())
    login(bb, 'rq-test02'); bb.fill('[data-tjoin] input', code.lower()); bb.click('[data-tjoin] button'); time.sleep(1.2)
    print('B – tým:', bb.locator('#simTeam').inner_text().replace('\n', ' ')[:140])
    bb.locator('.sim-ex a.btn', has_text='Pokračovat').click(); time.sleep(5)
    print('B – sleduje:', bb.locator('.sim-ro').inner_text().replace('\n', ' ')[:110], '| úkony zamčené:', bb.locator('.sim-act:not([disabled])').count() == 0)
    n0 = len(bb.locator('.sim-log li').all_inner_texts())
    a.locator('.sim-act', has_text='Prověřit podobné').click(); time.sleep(6)
    print('B – vidí nový krok A:', len(bb.locator('.sim-log li').all_inner_texts()) > n0)
    bb.screenshot(path='/tmp/t1-sleduje.png', full_page=True)
    bb.click('.sim-ro [data-take]'); time.sleep(1.5)
    print('B – řídí:', bb.locator('.sim-ro').count() == 0, '| úkony:', bb.locator('.sim-act:not([disabled])').count() > 0)
    a.locator('.sim-act', has_text='Zjistit, kolik pump').click(); time.sleep(2)
    print('A – po převzetí sleduje:', a.locator('.sim-ro').count() == 1)
    bb.locator('.sim-act', has_text='Uzavřít').click(); time.sleep(2)
    print('B – rozbor:', bb.locator('.sim-score strong').inner_text() if bb.locator('.sim-score').count() else bb.locator('.sim-page').inner_text()[:80])
    time.sleep(5); print('A – po odevzdání týmu:', a.url.split('#')[1], '|', a.locator('.sim-score strong').inner_text() if a.locator('.sim-score').count() else '?')
    # Studio
    p = b.new_page(viewport={'width': 1500, 'height': 1000}); p.on('pageerror', lambda e: errs.append('S ' + str(e))); p.on('dialog', lambda d: d.accept())
    p.goto('http://127.0.0.1:8765/studio/'); p.fill('#rqUser', 'vojta'); p.fill('#rqPass', 'Heslo12345AB'); p.click('button[type=submit]'); p.wait_for_selector('#page-home'); time.sleep(0.8)
    p.click('#spaces [data-space=sim]'); time.sleep(0.8); p.click('.nav-item[data-page=simex]'); time.sleep(1)
    p.click('[data-teams]'); time.sleep(1); p.select_option('[data-tg]', str(g)); time.sleep(1)
    print('Studio týmy:', [x.replace('\n', ' ')[:90] for x in p.locator('.ex-teams .st-card').all_inner_texts()], '| bez týmu:', p.locator('h3:has-text("Bez týmu")').inner_text())
    p.screenshot(path='/tmp/t2-tymy.png', full_page=True)
    p.click('[data-back]'); time.sleep(0.6); p.locator('.ex-card').first.click(); time.sleep(1); p.click('[data-sub=res]'); time.sleep(1.5)
    print('Studio výsledky:', [x.replace('\t', ' | ')[:90] for x in p.locator('.ex-res tr').all_inner_texts()[1:3]])
print('chyby:', errs or 'žádné')
