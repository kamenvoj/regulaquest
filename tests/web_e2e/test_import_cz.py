"""Import českého předpisu z DOCX (e-Sbírka) ve Studiu: první import a aktualizace na nové znění.
Testovací DOCX se vytvoří skriptem (python-docx), žádné skutečné soubory z e-Sbírky nejsou potřeba."""
import time, psycopg
from docx import Document
from playwright.sync_api import sync_playwright
DB = "host=/tmp/pg port=5544 user=postgres dbname=rqe2e"


def make(path, novela=False):
    d = Document()
    def p(t, bold=False):
        para = d.add_paragraph(); r = para.add_run(t); r.bold = bold; return para
    p('375/2022 Sb.'); p('ZÁKON', True); p('ze dne 3. listopadu 2022')
    p('o zdravotnických prostředcích a diagnostických zdravotnických prostředcích in vitro – test importu', True)
    p('Znění účinné od 1. 7. 2026' if novela else 'Znění účinné od 1. 1. 2026')
    p('Parlament se usnesl na tomto zákoně České republiky:')
    p('ČÁST PRVNÍ', True); p('OBECNÁ USTANOVENÍ', True)
    p('§ 1', True); p('Předmět úpravy', True)
    x = p('Tento zákon upravuje v návaznosti na přímo použitelné předpisy Evropské unie')
    r = x.add_run('1)'); r.font.superscript = True; x.add_run(' práva a povinnosti osob.')
    p('§ 2', True); p('Vymezení pojmů', True)
    p('(1) Pro účely tohoto zákona se rozumí'); p('a) prostředkem zdravotnický prostředek,'); p('b) distributorem osoba podle nařízení.')
    p('(2) Poskytovatelem se rozumí poskytovatel zdravotních služeb.')
    p('HLAVA I', True); p('PŮSOBNOST', True)
    p('§ 3'); p('Ústav vykonává dozor nad trhem a provádí kontroly.' if novela else 'Ústav vykonává dozor nad trhem.')
    p('§ 4'); p('zrušen')
    if novela:
        p('§ 4a', True); p('Spolupráce', True); p('Ústav spolupracuje s ministerstvem.')
    p('ČÁST DRUHÁ', True); p('ÚČINNOST', True)
    p('§ 5'); p('Tento zákon nabývá účinnosti dnem 1. ledna 2023.')
    p('Pekarová Adamová v. r.')
    p('Příloha č. 1 k zákonu č. 375/2022 Sb.', True); p('Údaje ohlášení', True)
    t = d.add_table(rows=2, cols=2)
    for (i, j), v in {(0, 0): 'Údaj', (0, 1): 'Popis', (1, 0): 'Sídlo', (1, 1): 'Adresa'}.items(): t.cell(i, j).text = v
    p('1) Nařízení Evropského parlamentu a Rady (EU) 2017/745.')
    d.save(path)


make('/tmp/zakon_cz_1.docx'); make('/tmp/zakon_cz_2.docx', novela=True)
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); p = b.new_page(viewport={'width': 1400, 'height': 900})
    err = []; p.on('pageerror', lambda e: err.append(str(e))); p.on('dialog', lambda d: d.accept())
    p.goto('http://127.0.0.1:8765/studio/'); p.fill('#rqUser', 'vojta'); p.fill('#rqPass', 'Heslo12345AB'); p.click('button[type=submit]'); p.wait_for_selector('#page-home'); time.sleep(0.5)
    p.click('#homeNewDoc')
    for k, v in {'title': 'Zákon o ZP – test importu', 'family': 'ZoZP-test', 'version': 'x'}.items(): p.fill(f'#modalContent [name={k}]', v)
    if p.locator('#modalContent [name=document_type]').count(): p.select_option('#modalContent [name=document_type]', 'law')
    p.click('#modalContent button[type=submit]'); time.sleep(0.8)
    doc = p.evaluate("[...db.documents].reverse().find(d=>d.family==='ZoZP-test').id")

    def imp(path):
        p.click('#homeImport' if p.is_visible('#homeImport') else '#importBtn'); time.sleep(0.3)
        p.select_option('#modalContent [name=doc]', doc)
        p.set_input_files('#impFile', path); p.click('#impCheck')
        p.wait_for_function("!document.querySelector('#impGo').disabled || document.querySelector('#impReport').textContent.includes('Chyba')", timeout=20000)
        rep = p.inner_text('#impReport'); print(rep[:600].replace('\n', ' | '))
        p.click('#impGo'); p.wait_for_function("!document.querySelector('#modal').open", timeout=60000); time.sleep(0.5)
        return rep

    rep = imp('/tmp/zakon_cz_1.docx')
    if '375/2022 Sb.' not in rep or '5 paragrafů' not in rep: errors.append('report: ' + rep[:200])
    with psycopg.connect(DB) as c:
        rows = dict(c.execute("select substr(id, length(%s)+2), coalesce(parent_id,'') from units where document_id=%s", (doc, doc)).fetchall())
        need = {'front': '', 'sec-c1': '', 'art-1': f'{doc}-sec-c1', 'art-2-par-2': f'{doc}-art-2', 'sec-c1-h1': f'{doc}-sec-c1',
                'art-3': f'{doc}-sec-c1-h1', 'art-5': f'{doc}-sec-c2', 'annex-1': '', 'end': ''}
        for k, v in need.items():
            if rows.get(k) != v: errors.append(f'jednotka {k}: {rows.get(k)!r} ≠ {v!r}')
        body1 = c.execute("select body from units where id=%s", (f'{doc}-art-1',)).fetchone()[0]
        if '¹⁾ Nařízení Evropského parlamentu' not in body1: errors.append('poznámka pod čarou: ' + body1)
        blocks = c.execute("select content_blocks from units where id=%s", (f'{doc}-annex-1',)).fetchone()[0]
        if not blocks or blocks[0]['type'] != 'table': errors.append('tabulka přílohy: %r' % blocks)
        ver = c.execute("select version, url from documents where id=%s", (doc,)).fetchone()
        if ver[0] != 'Znění účinné od 1. 1. 2026' or 'e-sbirka.cz/sb/2022/375' not in ver[1]: errors.append('verze: %r' % (ver,))
        fmt = c.execute("select format from import_log where document_id=%s order by id desc limit 1", (doc,)).fetchone()[0]
        if fmt != 'esbirka-docx': errors.append('formát: ' + fmt)
        c.execute("update units set text_status='verified' where document_id=%s", (doc,))
    p.click('#refreshTop'); time.sleep(1.2)

    rep = imp('/tmp/zakon_cz_2.docx')
    if 'Aktualizace na nové znění' not in rep: errors.append('aktualizace: ' + rep[:200])
    with psycopg.connect(DB) as c:
        st = dict(c.execute("select substr(id, length(%s)+2), text_status from units where document_id=%s and not archived", (doc, doc)).fetchall())
        if st.get('art-3') != 'needs_review': errors.append('§ 3 po změně: %r' % st.get('art-3'))
        if st.get('art-2') != 'verified': errors.append('§ 2 beze změny: %r' % st.get('art-2'))
        if 'art-4a' not in st: errors.append('§ 4a nepřibyl')
    p.screenshot(path='/tmp/import-cz.png')
    errors += err
    b.close()
print('chyby:', '; '.join(errors) if errors else 'žádné')
