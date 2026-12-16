'use strict';
/* RegulaQuest – import českého předpisu (zákon, vyhláška, nařízení vlády) ze souboru DOCX z e-Sbírky
   nebo z prostého textu (TXT). Rozpozná části, hlavy, díly a oddíly, paragrafy a jejich odstavce,
   přílohy, poznámky pod čarou a tabulky. Každý odstavec zdroje musí skončit v některé části dokumentu,
   jinak je import zablokován. Nic neověřuje: všechny texty přicházejí jako „Nutno ověřit“. */
(function () {
  // ---------------------------------------------------------------- ZIP (DOCX) bez knihoven
  async function unzip(buffer, wanted) {
    const u8 = new Uint8Array(buffer), dv = new DataView(buffer), out = {};
    let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('Soubor není platný DOCX (nejde otevřít jako archiv).');
    const count = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    const dec = new TextDecoder('utf-8');
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (!wanted.includes(name)) continue;
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      const data = u8.subarray(start, start + csize);
      let bytes;
      if (method === 0) bytes = data;
      else if (method === 8) bytes = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      else throw new Error('DOCX používá nepodporovanou kompresi.');
      out[name] = dec.decode(bytes);
    }
    return out;
  }

  // ---------------------------------------------------------------- čtení WordprocessingML
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', ')': '⁾' };
  const sup = s => String(s).replace(/[0-9)]/g, c => SUP[c]);
  const kids = (n, name) => n ? [...n.childNodes].filter(c => c.nodeType === 1 && (!name || c.localName === name)) : [];
  const kid = (n, name) => kids(n, name)[0] || null;
  const attr = (n, name) => n ? (n.getAttribute('w:' + name) ?? n.getAttribute(name)) : null;
  const on = n => !!n && !['0', 'false', 'off'].includes(String(attr(n, 'val') ?? '').toLowerCase());
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');

  const ROM = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  const roman = n => { let s = ''; for (const [v, r] of ROM) while (n >= v) { s += r; n -= v; } return s; };
  const letter = n => { let s = ''; while (n > 0) { n--; s = String.fromCharCode(97 + n % 26) + s; n = Math.floor(n / 26); } return s; };
  function fmt(n, f) {
    switch (f) {
      case 'lowerLetter': return letter(n);
      case 'upperLetter': return letter(n).toUpperCase();
      case 'lowerRoman': return roman(n);
      case 'upperRoman': return roman(n).toUpperCase();
      case 'bullet': return '';
      case 'none': return '';
      default: return String(n);
    }
  }

  function numbering(numXml, stylesXml) {
    const abs = {}, nums = {}, styles = {};
    if (numXml) {
      const d = xml(numXml).documentElement;
      for (const a of kids(d, 'abstractNum')) {
        const lv = {};
        for (const l of kids(a, 'lvl')) lv[attr(l, 'ilvl')] = { start: +(attr(kid(l, 'start'), 'val') || 1), fmt: attr(kid(l, 'numFmt'), 'val') || 'decimal', text: attr(kid(l, 'lvlText'), 'val') ?? '' };
        abs[attr(a, 'abstractNumId')] = lv;
      }
      for (const n of kids(d, 'num')) {
        const base = abs[attr(kid(n, 'abstractNumId'), 'val')] || {}, lv = {};
        for (const k in base) lv[k] = { ...base[k] };
        for (const o of kids(n, 'lvlOverride')) {
          const i = attr(o, 'ilvl'), so = kid(o, 'startOverride'), l = kid(o, 'lvl');
          if (l) lv[i] = { start: +(attr(kid(l, 'start'), 'val') || 1), fmt: attr(kid(l, 'numFmt'), 'val') || 'decimal', text: attr(kid(l, 'lvlText'), 'val') ?? '' };
          if (so && lv[i]) lv[i].start = +attr(so, 'val');
        }
        nums[attr(n, 'numId')] = lv;
      }
    }
    if (stylesXml) {
      const d = xml(stylesXml).documentElement;
      for (const s of kids(d, 'style')) {
        const pPr = kid(s, 'pPr'), np = kid(pPr, 'numPr');
        styles[attr(s, 'styleId')] = { based: attr(kid(s, 'basedOn'), 'val'), numId: np ? attr(kid(np, 'numId'), 'val') : null, ilvl: np ? attr(kid(np, 'ilvl'), 'val') : null };
      }
    }
    const counters = {};
    function styleNum(id, depth = 0) {
      const s = styles[id]; if (!s || depth > 10) return null;
      return s.numId ? { numId: s.numId, ilvl: s.ilvl || '0' } : styleNum(s.based, depth + 1);
    }
    return function label(pPr) {
      let numId = null, ilvl = null;
      const np = kid(pPr, 'numPr');
      if (np) { numId = attr(kid(np, 'numId'), 'val'); ilvl = attr(kid(np, 'ilvl'), 'val'); }
      if (!numId) { const sn = styleNum(attr(kid(pPr, 'pStyle'), 'val')); if (sn) { numId = sn.numId; ilvl = ilvl ?? sn.ilvl; } }
      if (!numId || numId === '0' || !nums[numId]) return '';
      const lv = nums[numId], i = +(ilvl || 0), c = counters[numId] = counters[numId] || [];
      if (!lv[i]) return '';
      c[i] = c[i] == null ? lv[i].start : c[i] + 1;
      for (let k = i + 1; k < 10; k++) c[k] = null;
      if (lv[i].fmt === 'bullet') return '–';
      return lv[i].text.replace(/%(\d)/g, (_, k) => { const j = +k - 1; return fmt(c[j] ?? (lv[j] ? lv[j].start : 1), lv[j] ? lv[j].fmt : 'decimal'); });
    };
  }

  async function readDocx(buffer) {
    const f = await unzip(buffer, ['word/document.xml', 'word/footnotes.xml', 'word/numbering.xml', 'word/styles.xml']);
    if (!f['word/document.xml']) throw new Error('V souboru chybí text dokumentu (word/document.xml). Je to opravdu DOCX?');
    const label = numbering(f['word/numbering.xml'], f['word/styles.xml']);
    const notes = {}, noteNo = {}; let seq = 0;
    if (f['word/footnotes.xml']) {
      for (const n of kids(xml(f['word/footnotes.xml']).documentElement, 'footnote')) {
        const t = attr(n, 'type'); if (t === 'separator' || t === 'continuationSeparator' || t === 'continuationNotice') continue;
        notes[attr(n, 'id')] = kids(n, 'p').map(p => para(p, true).text).join(' ').replace(/\s+/g, ' ').trim();
      }
    }
    // text odstavce; footnote = text uvnitř poznámky (bez odkazu na sebe sama)
    function para(p, footnote = false) {
      let text = '', bold = 0, plain = 0, custom = false;
      const run = (r) => {
        const rPr = kid(r, 'rPr'), b = on(kid(rPr, 'b')), sp = attr(kid(rPr, 'vertAlign'), 'val') === 'superscript';
        for (const c of kids(r)) {
          const n = c.localName;
          let t = '';
          if (n === 't') t = c.textContent;
          else if (n === 'tab') t = '\t';
          else if (n === 'br' || n === 'cr') t = '\n';
          else if (n === 'noBreakHyphen') t = '-';
          else if (n === 'footnoteReference' && !footnote) {
            if (attr(c, 'customMarkFollows') && on(c)) { custom = true; continue; }
            const id = attr(c, 'id'); if (!(id in noteNo)) noteNo[id] = ++seq;
            t = sup(noteNo[id] + ')');
          }
          if (!t) continue;
          if (custom || (sp && /^[\d)\s]+$/.test(t))) { t = sup(t.replace(/\s/g, '')); custom = false; }
          if (t.trim()) { if (b) bold += t.length; else plain += t.length; }
          text += t;
        }
      };
      const walk = (n) => {
        for (const c of kids(n)) {
          const k = c.localName;
          if (k === 'r') run(c);
          else if (['del', 'moveFrom', 'instrText', 'pPr', 'rPr', 'proofErr', 'bookmarkStart', 'bookmarkEnd'].includes(k)) continue;
          else walk(c);   // hyperlink, ins, smartTag, sdt, fldSimple…
        }
      };
      walk(p);
      const lab = footnote ? '' : label(kid(p, 'pPr'));
      if (lab && text.trim()) text = lab + ' ' + text.replace(/^\s+/, '');
      return { t: 'p', text, bold: bold > 0 && plain === 0 };
    }
    function table(tbl) {
      const grid = [];
      kids(tbl, 'tr').forEach((tr, r) => {
        const row = []; let col = 0;
        for (const tc of kids(tr, 'tc')) {
          const pr = kid(tc, 'tcPr'), span = +(attr(kid(pr, 'gridSpan'), 'val') || 1), vm = kid(pr, 'vMerge');
          const text = cellText(tc);
          row.push({ text, colspan: span, col, merge: vm ? (attr(vm, 'val') === 'restart' ? 'restart' : 'cont') : '' });
          col += span;
        }
        grid.push(row);
      });
      // svislé sloučení → rowspan
      const rows = grid.map(() => []);
      grid.forEach((row, r) => row.forEach(c => {
        if (c.merge === 'cont') return;
        let rs = 1;
        if (c.merge === 'restart') while (grid[r + rs] && grid[r + rs].some(x => x.col === c.col && x.merge === 'cont')) rs++;
        rows[r].push({ text: c.text, header: false, align: 'left', colspan: c.colspan, rowspan: rs });
      }));
      // obsah navazujících sloučených buněk (měl by být prázdný) se nesmí ztratit
      const lost = grid.flat().filter(c => c.merge === 'cont' && c.text.trim()).map(c => c.text);
      if (lost.length && rows[0] && rows[0][0]) rows[0][0].text += '\n' + lost.join('\n');
      return { t: 'table', rows: rows.filter(r => r.length) };
    }
    function cellText(tc) {
      const out = [];
      for (const c of kids(tc)) {
        if (c.localName === 'p') out.push(para(c).text);
        else if (c.localName === 'tbl') out.push(table(c).rows.map(r => r.map(x => x.text).join(' | ')).join('\n'));
      }
      return out.join('\n').replace(/[ \t ]+/g, ' ').replace(/ *\n */g, '\n').trim();
    }
    const body = kid(xml(f['word/document.xml']).documentElement, 'body');
    if (!body) throw new Error('DOCX nemá čitelný obsah.');
    const items = [];
    const walkBody = (n) => {
      for (const c of kids(n)) {
        if (c.localName === 'p') items.push(para(c));
        else if (c.localName === 'tbl') items.push(table(c));
        else if (['sdt', 'sdtContent', 'customXml'].includes(c.localName)) walkBody(c);
      }
    };
    walkBody(body);
    // poznámky pod čarou ve stejném číslování jako odkazy v textu
    const footnotes = {};
    for (const [id, n] of Object.entries(noteNo)) if (notes[id]) footnotes[n] = notes[id];
    return { items, footnotes };
  }

  // ---------------------------------------------------------------- rozpoznání struktury
  const norm = s => String(s || '').replace(/[   ]/g, ' ').replace(/\t/g, ' ').replace(/ {2,}/g, ' ').trim();
  const UP = 'A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ';
  const RE = {
    part: new RegExp(`^ČÁST\\s+([${UP}]+|\\d+)$`),
    head: /^HLAVA\s+([IVXLC]+|\d+)$/,
    dil: /^Díl\s+(\d+)$/,
    oddil: /^Oddíl\s+(\d+)$/,
    pododdil: /^Pododdíl\s+(\d+)$/,
    sec: /^§\s*(\d{1,4})\s*([a-z]{0,2})(?:\s*(?:až|–|-)\s*(\d{1,4}\s*[a-z]{0,2}))?$/,
    annex: /^(?:PŘÍLOHA|Příloha)(?:\s+(?:č\.|číslo)\s*(\d{1,3}))?(?:\s+k\s+(?:zákonu|vyhlášce|nařízení)\b.*)?$/,
    par: /^\((\d{1,3})([a-z]?)\)\s*/,
    note: /^(\d{1,3})\)\s+\S/,
    noteSup: /^([⁰¹²³⁴⁵⁶⁷⁸⁹]+)⁾\s*\S/,
    novel: /^Čl\.\s*[IVXLC]+$/,
    sign: /\bv\.\s*r\.$/,
  };
  const STRUCT = [['part', 'part', 'c'], ['head', 'chapter', 'h'], ['dil', 'section', 'd'], ['oddil', 'section', 'o'], ['pododdil', 'section', 'p']];
  const ORD = ['PRVNÍ', 'DRUHÁ', 'TŘETÍ', 'ČTVRTÁ', 'PÁTÁ', 'ŠESTÁ', 'SEDMÁ', 'OSMÁ', 'DEVÁTÁ', 'DESÁTÁ', 'JEDENÁCTÁ', 'DVANÁCTÁ', 'TŘINÁCTÁ', 'ČTRNÁCTÁ', 'PATNÁCTÁ', 'ŠESTNÁCTÁ', 'SEDMNÁCTÁ', 'OSMNÁCTÁ', 'DEVATENÁCTÁ', 'DVACÁTÁ'];
  const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
  const structNo = (key, v) => key === 'part' ? (/^\d+$/.test(v) ? +v : ORD.indexOf(v) + 1 || v.toLowerCase()) : key === 'head' ? (/^\d+$/.test(v) ? +v : ROMANS.indexOf(v) + 1 || v.toLowerCase()) : +v;
  const isStruct = t => STRUCT.some(([k]) => RE[k].test(t)) || RE.sec.test(t) || RE.annex.test(t);
  // nadpis: krátký řádek bez koncové interpunkce, který nezačíná jako text ustanovení
  const looksHeading = (t, bold) => t.length <= 200 && !/[.:;,]$/.test(t) && !RE.par.test(t) && !/^[a-z]{1,2}\)\s/.test(t)
    && !/^\d+[.)]\s/.test(t) && !isStruct(t) && !/^zrušen/i.test(t) && !RE.novel.test(t) && !RE.sign.test(t) && (bold || t.length <= 120);
  // odsazení písmen a bodů (stejně jako u předpisů EU)
  const indent = t => /^[a-z]{1,2}\)\s/.test(t) ? '  ' + t : /^\d{1,2}\.\s/.test(t) ? '    ' + t : t;
  const supNum = s => String(s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function parse(rawItems, footnotes, documentId, filename, source) {
    const errors = [], warnings = [];
    // odstavce s více řádky rozdělit; prázdné vynechat
    const items = [];
    for (const it of rawItems) {
      if (it.t === 'table') { if (it.rows.some(r => r.some(c => c.text.trim()))) items.push(it); continue; }
      for (const line of String(it.text).split('\n')) { const t = norm(line); if (t) items.push({ t: 'p', text: t, bold: it.bold }); }
    }
    if (!items.length) throw new Error('Soubor neobsahuje žádný text.');
    const notes = { ...footnotes };
    const used = new Array(items.length).fill(false);
    const units = [], path = [], structures = [];
    let seq = 0, cur = null, front = null, end = null, pendingGroup = null, inAnnex = false;
    const sortNext = () => (++seq) * 10;
    const start = (u) => { u.parts = []; u.sort_order = sortNext(); units.push(u); return u; };
    const add = (u, i) => { u.parts.push(items[i]); used[i] = true; };
    const take = i => { used[i] = true; };
    const parentId = () => path.length ? path[path.length - 1].id : null;
    // čísla poznámek, na která text odkazuje (slovo1) nebo horní index)
    const refNums = new Set();
    for (const it of items) if (it.t === 'p') {
      for (const m of it.text.matchAll(/[^\s\d(§/.,-](\d{1,3})\)/g)) refNums.add(+m[1]);
      for (const m of it.text.matchAll(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)⁾/g)) refNums.add(+supNum(m[1]));
    }

    for (let i = 0; i < items.length; i++) {
      const it = items[i], t = it.t === 'p' ? it.text : '';
      // poznámky pod čarou vložené jako text („1) Nařízení …“)
      if (t && (RE.note.test(t) || RE.noteSup.test(t))) {
        const m = RE.note.exec(t) || RE.noteSup.exec(t), n = +supNum(m[1]);
        if ((!inAnnex || refNums.has(n)) && (!notes[n] || notes[n] === t.replace(/^\S+\s*/, ''))) { notes[n] = t.replace(/^(\d{1,3}\)|[⁰¹²³⁴⁵⁶⁷⁸⁹]+⁾)\s*/, ''); take(i); continue; }
      }
      // části, hlavy, díly, oddíly
      const sk = t && !inAnnex ? STRUCT.find(([k]) => RE[k].test(t)) : null;
      if (sk) {
        const [key, kind, tok] = sk, level = STRUCT.findIndex(x => x[0] === key);
        while (path.length && path[path.length - 1].level >= level) path.pop();
        const no = structNo(key, RE[key].exec(t)[1]);
        const id = `${documentId}-sec-${[...path.map(p => p.tok), tok + no].join('-')}`;
        let heading = '';
        if (items[i + 1] && items[i + 1].t === 'p' && looksHeading(items[i + 1].text, true)) { heading = items[i + 1].text; take(i + 1); }
        take(i);
        const u = start({ id, parent_id: parentId(), kind, label: t, heading, locator: t });
        path.push({ id, level, tok: tok + no });
        structures.push(u); cur = null; pendingGroup = null;
        if (heading) i++;
        continue;
      }
      // paragraf
      const ms = t && !inAnnex ? RE.sec.exec(t) : null;
      if (ms) {
        const num = ms[1], suf = ms[2], label = ms[3] ? `§ ${num}${suf} až ${ms[3].replace(/\s/g, '')}` : `§ ${num}${suf}`;
        let heading = '';
        if (items[i + 1] && items[i + 1].t === 'p' && looksHeading(items[i + 1].text, items[i + 1].bold) && items[i + 2]) { heading = items[i + 1].text; take(i + 1); }
        if (pendingGroup) { heading = heading ? `${pendingGroup.text} – ${heading}` : pendingGroup.text; take(pendingGroup.i); pendingGroup = null; }
        take(i);
        cur = start({ id: `${documentId}-art-${num}${suf}`, parent_id: parentId(), kind: 'article', label, heading, locator: label, num: +num, suf });
        if (heading && items[i + 1] && used[i + 1]) i++;
        continue;
      }
      // příloha
      const ma = t && t.length < 220 ? RE.annex.exec(t) : null;
      if (ma && (cur || units.length || front)) {
        inAnnex = true; path.length = 0; pendingGroup = null;
        const n = ma[1] || '1';
        let heading = '';
        if (items[i + 1] && items[i + 1].t === 'p' && looksHeading(items[i + 1].text, true)) { heading = items[i + 1].text; take(i + 1); }
        take(i);
        cur = start({ id: `${documentId}-annex-${n}`, parent_id: null, kind: 'annex', label: ma[1] ? `Příloha č. ${n}` : 'Příloha', heading, locator: ma[1] ? `Příloha č. ${n}` : 'Příloha' });
        if (heading) i++;
        continue;
      }
      // články novel a podpisy na konci předpisu
      if (t && !inAnnex && (RE.novel.test(t) || RE.sign.test(t)) && (cur || units.length)) {
        if (!end) end = start({ id: `${documentId}-end`, parent_id: null, kind: 'other', label: 'Závěrečné údaje', heading: '', locator: 'Závěr' });
        cur = end; add(end, i); continue;
      }
      // skupinový nadpis nad paragrafem (např. „Společná ustanovení“)
      if (t && !inAnnex && (cur || units.length) && looksHeading(t, it.bold)
          && items[i + 1] && items[i + 1].t === 'p' && RE.sec.test(items[i + 1].text)) { pendingGroup = { text: t, i }; continue; }
      // běžný text
      if (!cur && !units.length) { if (!front) { front = { id: `${documentId}-front`, parent_id: null, kind: 'other', label: 'Úvodní ustanovení', heading: '', locator: 'Úvod', parts: [], sort_order: 0 }; } add(front, i); continue; }
      if (!cur) {   // text pod částí/hlavou před prvním paragrafem
        const s = structures[structures.length - 1];
        if (s) { add(s, i); continue; }
      }
      add(cur || units[units.length - 1], i);
    }
    if (front) { units.unshift(front); front.heading = front.parts.find(p => p.t === 'p' && /^o\s|^kterým|^,\s*kterým/i.test(p.text))?.text || ''; }

    // ---------------------------------------------------------------- texty, odstavce, poznámky
    const noteRe = /([^\s\d(§/.,-])(\d{1,3})\)(?=[\s,.;:]|$)/g;
    const markRefs = s => Object.keys(notes).length ? s.replace(noteRe, (m, a, n) => notes[n] ? a + sup(n + ')') : m) : s;
    const refsIn = s => [...new Set([...s.matchAll(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)⁾/g)].map(m => +supNum(m[1])))].filter(n => notes[n]);
    const noteLines = s => { const ns = refsIn(s); return ns.length ? '\n\n' + ns.map(n => `${sup(n + ')')} ${notes[n]}`).join('\n') : ''; };
    const textOf = parts => {
      const out = []; let prevPar = false;
      for (const p of parts) {
        if (p.t === 'table') { out.push(p.rows.map(r => r.map(c => c.text.replace(/\n/g, ' ')).join(' | ')).join('\n')); prevPar = false; continue; }
        const t = markRefs(p.text), isPar = RE.par.test(t);
        if (out.length && (isPar || prevPar && !/^[a-z]{1,2}\)\s|^\d{1,2}\.\s/.test(t))) out.push('');
        out.push(indent(t)); prevPar = isPar || prevPar;
      }
      return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    };
    const blocksOf = (parts, tail) => {
      const blocks = []; let buf = [];
      const flush = () => { if (buf.length) { blocks.push({ type: 'text', html: esc(textOf(buf)).replace(/\n/g, '<br>') }); buf = []; } };
      for (const p of parts) {
        if (p.t !== 'table') { buf.push(p); continue; }
        flush();
        const rows = p.rows.map(r => r.map(c => ({ ...c, text: markRefs(c.text) })));
        for (let k = 0; k < rows.length; k += 80) {
          const part = rows.slice(k, k + 80);
          // sloučení přes hranici dělení tabulky zkrátit
          part.forEach((r, ri) => r.forEach(c => { c.rowspan = Math.min(c.rowspan, part.length - ri); }));
          blocks.push({ type: 'table', caption: k ? 'Pokračování tabulky' : '', notes: '', rows: part });
        }
        if (rows.length > 80) warnings.push('Tabulka s více než 80 řádky byla rozdělena na více částí.');
      }
      flush();
      if (tail) blocks.push({ type: 'text', html: esc(tail.trim()).replace(/\n/g, '<br>') });
      return blocks;
    };
    const out = [];
    let sections = 0, inserted = [], paragraphs = 0, tables = 0;
    for (const u of units) {
      const body = textOf(u.parts), tail = noteLines(body);
      const hasTable = u.parts.some(p => p.t === 'table');
      tables += u.parts.filter(p => p.t === 'table').length;
      const unit = { id: u.id, parent_id: u.parent_id, kind: u.kind, label: u.label, heading: u.heading, locator: u.locator,
                     document_id: documentId, source_note: source, sort_order: u.sort_order };
      if (hasTable) unit.content_blocks = blocksOf(u.parts, tail); else unit.body = body + tail;
      out.push(unit);
      if (u.kind !== 'article') continue;
      sections++; if (u.suf) inserted.push(u.num + u.suf);
      // odstavce (1), (2)…
      const starts = [];
      u.parts.forEach((p, j) => { const m = p.t === 'p' && RE.par.exec(p.text); if (m) starts.push([j, m[1] + m[2], +m[1], m[2]]); });
      const plain = starts.filter(s => !s[3]).map(s => s[2]);
      if (!starts.length || plain[0] !== 1 || plain.some((k, x) => k !== x + 1)) {
        if (starts.length > 1) warnings.push(`${u.label}: odstavce nejsou číslované souvisle od 1 – odstavce se samostatně nevytvořily.`);
        continue;
      }
      if (new Set(starts.map(s => s[1])).size !== starts.length) { warnings.push(`${u.label}: duplicitní číslo odstavce – odstavce se samostatně nevytvořily.`); continue; }
      starts.forEach(([j, key, k], x) => {
        const parts = u.parts.slice(j, x + 1 < starts.length ? starts[x + 1][0] : u.parts.length);
        const pb = textOf(parts), pt = noteLines(pb);
        const pu = { id: `${u.id}-par-${key}`, parent_id: u.id, kind: 'paragraph', label: `Odstavec ${key}`, heading: '',
                     locator: `${u.label} odst. ${key}`, document_id: documentId, source_note: source,
                     sort_order: 2000000 + u.sort_order * 100 + x + 1 };
        if (parts.some(p => p.t === 'table')) pu.content_blocks = blocksOf(parts, pt); else pu.body = pb + pt;
        out.push(pu); paragraphs++;
      });
    }

    // ---------------------------------------------------------------- kontroly
    const lost = used.map((u, i) => u ? -1 : i).filter(i => i >= 0);
    if (lost.length) errors.push(`Ztráta textu: ${lost.length} odstavců zdroje se nepodařilo zařadit (např. „${String(items[lost[0]].text || 'tabulka').slice(0, 60)}“). Import je zablokován.`);
    if (!sections) errors.push('V souboru nejsou paragrafy (řádky „§ 1“, „§ 2“…). Zkontrolujte, že jde o znění předpisu z e-Sbírky.');
    const ids = out.map(u => u.id);
    if (new Set(ids).size !== ids.length) {
      const dup = ids.filter((x, k) => ids.indexOf(x) !== k);
      errors.push(`Duplicitní označení částí (${[...new Set(dup)].slice(0, 3).map(x => x.slice(documentId.length + 1)).join(', ')}). Import je zablokován.`);
    }
    const nums = units.filter(u => u.kind === 'article' && !u.suf).map(u => u.num);
    if (nums.some((k, x) => x && k <= nums[x - 1])) warnings.push('Paragrafy nejdou po sobě vzestupně – zkontrolujte strukturu.');
    else if (nums.length && (nums[0] !== 1 || nums.some((k, x) => x && k !== nums[x - 1] + 1))) warnings.push('Číslování paragrafů není souvislé – zkontrolujte, zda soubor obsahuje celý předpis (zrušené paragrafy mají být uvedeny jako „zrušen“).');
    const unusedNotes = Object.keys(notes).filter(n => !out.some(u => refsIn(u.body || JSON.stringify(u.content_blocks || '')).includes(+n)));
    if (unusedNotes.length) warnings.push(`Poznámky pod čarou bez odkazu v textu: ${unusedNotes.slice(0, 5).join(', ')}${unusedNotes.length > 5 ? '…' : ''} (zůstanou jen v originálu).`);
    warnings.push('Kontrola ověřuje, že žádný odstavec zdroje nechybí, ne správnost struktury, tabulek a poznámek. Texty je nutné ověřit proti zdroji.');
    return { units: out, errors, warnings, notes,
      info: { sections, inserted, paragraphs, annexes: units.filter(u => u.kind === 'annex').length,
              structures: structures.length, notes: Object.keys(notes).length, tables } };
  }

  // ---------------------------------------------------------------- údaje o předpisu
  function identify(units) {
    const front = units.find(u => u.id.endsWith('-front'));
    const txt = front ? (front.body || '') + ' ' + front.heading : '';
    const num = /(\d{1,4})\s*\/\s*(\d{4})\s*Sb\./.exec(txt);
    const dm = /(?:účinn\S*|znění)\s+(?:od|ke?\s+dni|ke?)\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/i.exec(txt);
    const date = dm ? `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}` : '';
    const dateText = dm ? `${+dm[1]}. ${+dm[2]}. ${dm[3]}` : '';
    return {
      celex: '', language: 'cs', cz: true, date, dateText,
      number: num ? `${num[1]}/${num[2]} Sb.` : '',
      versionText: dateText ? `Znění účinné od ${dateText}` : '',
      url: num ? `https://www.e-sbirka.cz/sb/${num[2]}/${num[1]}` : '',
    };
  }

  function finish(p, filename, format) {
    p.id = identify(p.units);
    p.id.format = format;
    p.amendments = {}; p.unitMarks = {};
    if (!p.id.number) p.warnings.unshift('Ve úvodu souboru není číslo předpisu („…/… Sb.“).');
    if (!p.id.dateText) p.warnings.unshift('V souboru není datum účinnosti znění – verzi dokumentu doplňte ručně.');
    return p;
  }
  async function parseDocx(buffer, documentId, filename) {
    const { items, footnotes } = await readDocx(buffer);
    const src = `e-Sbírka (DOCX), ${filename}; automatický import, nutná kontrola originálu.`;
    return finish(parse(items, footnotes, documentId, filename, src), filename, 'esbirka-docx');
  }
  function parseText(text, documentId, filename) {
    const items = String(text).replace(/\r/g, '').split('\n').map(t => ({ t: 'p', text: t, bold: false }));
    const src = `Text předpisu (TXT), ${filename}; automatický import, nutná kontrola originálu.`;
    return finish(parse(items, {}, documentId, filename, src), filename, 'text');
  }

  window.RQCz = { parseDocx, parseText, readDocx, parse };
})();
