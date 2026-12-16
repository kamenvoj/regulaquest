# Normy (výtahy): údaje o normě v dialogu dokumentu, osnova kapitol, vazba „předpoklad shody“ na MDR,
# ve studentské části karta normy s upozorněním „výtah, ne text normy“ a souvislosti u článku MDR.
import time, uuid, psycopg, json
from playwright.sync_api import sync_playwright
DSN = "host=/tmp/pg port=5544 user=postgres dbname=rqe2e"
c = psycopg.connect(DSN, autocommit=True)
c.execute("delete from relations where source_id in (select id from units where document_id = 'iso14971-cs') or target_id in (select id from units where document_id = 'iso14971-cs')")
c.execute("delete from units where document_id = 'iso14971-cs'"); c.execute("delete from documents where id = 'iso14971-cs'")
c.execute("""insert into documents(id, title, family, language, group_key, jurisdiction, document_type, publisher)
             values ('iso14971-cs', 'Zdravotnické prostředky – Aplikace řízení rizika na zdravotnické prostředky', 'ISO 14971', 'cs', 'iso14971', 'international', 'standard', 'ISO / ČAS')""")
mdr10 = c.execute("select u.id from units u join documents d on d.id = u.document_id where d.family = 'MDR' and d.language = 'cs' and u.label = 'Článek 10' and not u.archived and not d.archived order by u.id limit 1").fetchone()[0]
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    p = b.new_page(viewport={'width': 1500, 'height': 1000}); p.on('pageerror', lambda e: errs.append('S ' + str(e))); p.on('dialog', lambda d: d.accept())
    p.goto('http://127.0.0.1:8765/studio/'); p.fill('#rqUser', 'vojta'); p.fill('#rqPass', 'Heslo12345AB'); p.click('button[type=submit]'); p.wait_for_selector('#page-home'); time.sleep(1)
    p.click('.nav-item[data-page=documents]'); time.sleep(1); p.locator('[data-edit-metadata="iso14971-cs"]').first.click(); time.sleep(0.6)
    print('sekce normy v dialogu:', p.locator('#docNorm').count())
    p.fill('[data-nm=designation]', 'EN ISO 14971:2019+A11:2021'); p.fill('[data-nm=csn]', 'ČSN EN ISO 14971 ed. 2')
    p.fill('[data-nm=harmonised]', 'MDR | (EU) 2022/757 | 2022-05-11 | včetně A11:2021')
    p.fill('[data-nm=where]', 'ČSN online (knihovna ČVUT)')
    p.fill('[data-nm=scope]', 'Norma popisuje proces řízení rizik po celý životní cyklus prostředku.')
    p.fill('[data-nm=practice]', 'Výstupem je plán řízení rizik, analýza a zpráva o řízení rizik; NB je kontroluje v technické dokumentaci.')
    p.click('.norm-outline summary'); p.fill('#normOutline', '4 Obecné požadavky na systém řízení rizik\n4.1 Proces řízení rizik\n5 Analýza rizik\n5.1 Postup analýzy rizik')
    p.click('#normOutlineGo'); time.sleep(2.5)
    print('kapitoly v DB:', c.execute("select label, coalesce((select label from units x where x.id = u.parent_id), '-') from units u where document_id = 'iso14971-cs' order by sort_order").fetchall())
    p.locator('#modalContent button[type=submit]').click(); time.sleep(1.5)
    meta = c.execute("select meta from documents where id = 'iso14971-cs'").fetchone()[0]
    print('meta:', meta.get('designation'), '|', meta.get('harmonised'), '|', bool(meta.get('practice')))
    # shrnutí kapitoly, vazba předpoklad shody, publikace
    u41 = c.execute("select id from units where document_id = 'iso14971-cs' and label = '4.1'").fetchone()[0]
    c.execute("update units set body = 'Výrobce zavede a udržuje proces řízení rizik – vlastní shrnutí.', text_status = 'verified' where document_id = 'iso14971-cs'")
    c.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uuid.UUID(int=1)),)); c.execute("set role authenticated")
    rid = c.execute("select rq_new_relation(%s, %s, 'harmonised', 'Kapitola 4.1 pokrývá systém řízení rizik podle čl. 10 odst. 2 (podle přílohy ZA, vlastními slovy).')", (u41, mdr10)).fetchone()[0]
    c.execute("select rq_relation_status(%s, 'approved')", (rid,))
    c.execute("select rq_publish('normy')"); c.execute("reset role")
    r = b.new_page(viewport={'width': 1400, 'height': 1000}); r.on('pageerror', lambda e: errs.append('R ' + str(e)))
    r.goto('http://127.0.0.1:8765/ctecka/'); r.fill('#rqUser', 'vojta'); r.fill('#rqPass', 'Heslo12345AB'); r.click('button[type=submit]'); time.sleep(1.5)
    r.goto(f'http://127.0.0.1:8765/ctecka/#/u/{mdr10}'); time.sleep(1.2)
    print('MDR čl. 10 – souvislosti:', [x.replace('\n', ' ')[:90] for x in r.locator('.ctx-section h3').all_inner_texts()])
    r.goto(f'http://127.0.0.1:8765/ctecka/#/d/iso14971-cs'); time.sleep(1)
    if not r.locator('.norm-card').count(): r.goto('http://127.0.0.1:8765/ctecka/#/dokument/iso14971-cs'); time.sleep(1)
    print('karta normy:', r.locator('.norm-banner').first.inner_text()[:90] if r.locator('.norm-banner').count() else '?', '|', r.locator('.norm-card dl').inner_text().replace('\n', ' ')[:140] if r.locator('.norm-card').count() else '')
    r.screenshot(path='/tmp/n1-norma.png', full_page=True)
    r.goto(f'http://127.0.0.1:8765/ctecka/#/u/{u41}'); time.sleep(1)
    print('kapitola:', r.locator('.norm-banner').inner_text()[:80], '| souvislosti:', [x[:60] for x in r.locator('.ctx-section h3').all_inner_texts()])
print('chyby:', errs or 'žádné')
