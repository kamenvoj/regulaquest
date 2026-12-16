'use strict';
/* RegulaQuest Studio – Editor scénářů simulací.
   Univerzální stavebnice: Základ, Ukazatele, Zprávy a podklady, Akce, Události, Hodnocení, Časová osa, JSON.
   Editor upravuje definici scénáře (JSON) – nikdo ji nemusí psát ručně. Oborové „balíčky“ (RQSimPacks) přidávají
   hotové šablony akcí (např. formuláře pro Vigilanci). */
window.RQSimPacks = {
  obecne: { label: 'Obecné', actions: [
    { label: 'Uzavřít případ a zobrazit rozbor', group: 'Čas', days: 0, end: true, confirm: 'Opravdu uzavřít? Další kroky už nepůjdou udělat.' },
    { label: 'Počkat jeden den', group: 'Čas', days: 1, repeat: true },
    { label: 'Rozhodnutí (volba)', group: 'Rozhodnutí', days: 0, choice: { prompt: 'Jak rozhodnete?', options: [{ id: 'o1', label: 'Možnost A' }, { id: 'o2', label: 'Možnost B' }] } },
    { label: 'Formulář', group: 'Dokumenty', days: 0, form: { title: 'Formulář', fields: [{ id: 'f1', label: 'Pole', type: 'text' }] } } ] },
  vigilance: { label: 'Vigilance', actions: [
    { label: 'Posoudit závažnost události', group: 'Posoudit a nahlásit', days: 0, choice: { prompt: 'Jak událost vyhodnotíte?', var: 'severity', options: [
      { id: 'serious', label: 'Závažná nežádoucí příhoda' }, { id: 'threat', label: 'Závažné ohrožení veřejného zdraví' },
      { id: 'nonserious', label: 'Nežádoucí příhoda, která není závažná – sledovat v trendech' }, { id: 'user', label: 'Chyba obsluhy – nehlásit' }] } },
    { label: 'Podat hlášení příslušnému orgánu (SÚKL)', group: 'Posoudit a nahlásit', days: 0, form: { title: 'Hlášení závažné nežádoucí příhody (zjednodušený formulář)', fields: [
      { id: 'type', label: 'Typ hlášení', type: 'select', options: [{ id: 'initial', label: 'Počáteční' }, { id: 'combined', label: 'Kombinované počáteční a konečné' }, { id: 'final', label: 'Konečné' }] },
      { id: 'class', label: 'Klasifikace', type: 'select', options: [{ id: 'serious', label: 'Závažná nežádoucí příhoda' }, { id: 'threat', label: 'Závažné ohrožení veřejného zdraví' }, { id: 'death', label: 'Úmrtí nebo nepředvídané vážné zhoršení zdravotního stavu' }] },
      { id: 'content', label: 'Co hlášení obsahuje', type: 'checks', options: [{ id: 'event', label: 'Popis události a důsledků pro pacienta' }, { id: 'device', label: 'Identifikace prostředku' }, { id: 'cause', label: 'Předběžné hodnocení příčiny' }, { id: 'steps', label: 'Další plánované kroky šetření' }] }] } },
    { label: 'Zahájit bezpečnostní nápravné opatření (FSCA)', group: 'Nápravná opatření', days: 2, form: { title: 'Bezpečnostní nápravné opatření (FSCA)', fields: [
      { id: 'measure', label: 'Opatření', type: 'select', options: [{ id: 'fix', label: 'Oprava / aktualizace dotčených prostředků' }, { id: 'recall', label: 'Stažení z trhu' }, { id: 'warn', label: 'Jen upozornění uživatelů' }] },
      { id: 'notify', label: 'Příslušný orgán', type: 'checks', options: [{ id: 'before', label: 'Oznámit opatření příslušnému orgánu před jeho zahájením' }] }] } },
    { label: 'Připravit bezpečnostní upozornění (FSN)', group: 'Nápravná opatření', days: 1, form: { title: 'Bezpečnostní upozornění (FSN)', fields: [
      { id: 'content', label: 'Obsah upozornění', type: 'checks', options: [{ id: 'ident', label: 'Identifikace dotčených prostředků' }, { id: 'problem', label: 'Popis problému a rizika' }, { id: 'now', label: 'Co mají uživatelé udělat hned' }, { id: 'plan', label: 'Opatření výrobce a termíny' }, { id: 'forward', label: 'Žádost o předání a potvrzení přijetí' }, { id: 'contact', label: 'Kontakt na výrobce' }] }] } },
    { label: 'Podat konečnou zprávu', group: 'Posoudit a nahlásit', days: 1 },
    { label: 'Vyžádat vrácení prostředku k analýze', group: 'Zjistit víc', days: 3 },
    { label: 'Prověřit podobné stížnosti (trendy)', group: 'Zjistit víc', days: 1 } ] }
};

window.RQSimPacks['sprava-zp'] = { label: 'Správa ZP', actions: [
  { label: 'Objednat BTK přístroje', group: 'Údržba a servis', days: 2, pick: { prompt: 'Komu zadáte BTK?', types: ['servis', 'revize', 'ams'], correct: {} } },
  { label: 'Objednat opravu přístroje', group: 'Údržba a servis', days: 3, pick: { prompt: 'Komu zadáte opravu?', types: ['servis'], correct: {} } },
  { label: 'Objednat elektrorevizi', group: 'Údržba a servis', days: 2, pick: { prompt: 'Komu zadáte revizi?', types: ['revize', 'servis'], correct: { where: [{ field: 'typ', eq: 'revize' }] } } },
  { label: 'Zadat ověření stanoveného měřidla', group: 'Metrologie', days: 2, pick: { prompt: 'Komu zadáte ověření?', types: ['ams', 'kalib', 'servis'], correct: { where: [{ field: 'typ', eq: 'ams' }] } } },
  { label: 'Zadat kalibraci pracovního měřidla', group: 'Metrologie', days: 2, pick: { prompt: 'Komu zadáte kalibraci?', types: ['kalib', 'ams', 'servis'], correct: { where: [{ field: 'typ', eq: 'kalib' }] } } },
  { label: 'Objednat zkoušku dlouhodobé stability', group: 'Ionizující záření', days: 3, pick: { prompt: 'Komu zadáte zkoušku?', types: ['hodnoceni_izz', 'servis', 'zkus'], correct: { where: [{ field: 'typ', eq: 'hodnoceni_izz' }] } } },
  { label: 'Zajistit instruktáž obsluhy', group: 'Personál', days: 1, choice: { prompt: 'Jak zajistíte instruktáž?', options: [{ id: 'ok', label: 'Instruktáž provede výrobce / osoba jím pověřená (popř. proškolená osoba podle návodu) a zapíše se' }, { id: 'shift', label: 'Zaučení kolegou na směně' }, { id: 'none', label: 'Instruktáž není potřeba' }] } },
  { label: 'Převzít nový přístroj', group: 'Příjem přístroje', days: 1, form: { title: 'Převzetí nového přístroje', fields: [{ id: 'kroky', label: 'Co jste při převzetí zajistili', type: 'checks', options: [{ id: 'doc', label: 'Kontrola dokumentace (návod v češtině, prohlášení o shodě, označení CE)' }, { id: 'inst', label: 'Instalace a uvedení do provozu' }, { id: 'pz', label: 'Přejímací zkouška (u zdroje IZ)' }, { id: 'instr', label: 'Instruktáž obsluhy' }, { id: 'evid', label: 'Zařazení do evidence a plán BTK' }, { id: 'none', label: 'Rovnou předat oddělení k používání' }] }] } },
  { label: 'Nahlásit nežádoucí příhodu', group: 'Hlášení a komunikace', days: 0, form: { title: 'Hlášení nežádoucí příhody (poskytovatel)', fields: [{ id: 'komu', label: 'Komu hlásíte', type: 'checks', options: [{ id: 'sukl', label: 'SÚKL' }, { id: 'vyrobce', label: 'Výrobce' }, { id: 'dodavatel', label: 'Dodavatel / distributor' }] }, { id: 'pristroj', label: 'Co s přístrojem', type: 'select', options: [{ id: 'keep', label: 'Vyřadit z provozu a uchovat v původním stavu' }, { id: 'repair', label: 'Poslat rovnou do opravy' }, { id: 'use', label: 'Používat dál' }] }] } },
  { label: 'Vyřadit přístroj', group: 'Údržba a servis', days: 1, form: { title: 'Vyřazení přístroje', fields: [{ id: 'kroky', label: 'Co zajistíte', type: 'checks', options: [{ id: 'evid', label: 'Záznam o vyřazení v evidenci' }, { id: 'tech', label: 'Technické zneplatnění / odvoz' }, { id: 'data', label: 'Smazání dat pacientů z přístroje' }] }] } } ] };
window.RQSimEditor = (function () {
  let D = null, sc = null, tab = 'base', dirty = false, onBack = null, rawErr = '';
  const MODULES = { vigilance: 'Vigilance – nežádoucí příhody', obecne: 'Obecná simulace' };
  const TABS = [['base', 'Základ'], ['roles', 'Role a svět'], ['ui', 'Pohled studenta'], ['cases', 'Případy'], ['stages', 'Fáze'], ['ind', 'Ukazatele a náhoda'], ['msg', 'Zprávy a podklady'], ['act', 'Akce'], ['ev', 'Události'], ['rule', 'Hodnocení'], ['time', 'Časová osa'], ['check', 'Kontrola'], ['pv', 'Náhled'], ['try', '▶ Vyzkoušet'], ['json', 'JSON']];
  let WORLD = null, SIMRES = null;   // snímek katalogu (pro role a kontrolu) · výsledek zkušebních průchodů
  const withWorld = () => ({ ...D, world: WORLD });
  const clone = o => JSON.parse(JSON.stringify(o));
  const box = () => document.getElementById('simContent');
  const uid = (pre, taken) => { let i = 1; while (taken.has(pre + i)) i++; return pre + i; };
  const H = s => esc(s == null ? '' : String(s));

  // ---------- cesty v definici ----------
  const path = p => p.split('.').map(x => /^\d+$/.test(x) ? +x : x);
  function get(p) { return path(p).reduce((o, k) => o == null ? undefined : o[k], D); }
  function set(p, v) { const ks = path(p), last = ks.pop(); let o = D; ks.forEach((k, i) => { if (o[k] == null) o[k] = typeof ks[i + 1] === 'number' ? [] : {}; o = o[k]; }); if (v === undefined) { if (Array.isArray(o)) o.splice(last, 1); else delete o[last]; } else o[last] = v; }

  // ---------- seznamy pro nabídky ----------
  const acts = () => (D.actions || []).map(a => ({ id: a.id, label: a.label || a.id }));
  const evs = () => (D.events || []).map(e => ({ id: e.id, label: e.label || e.id }));
  const msgs = () => Object.entries(D.messages || {}).map(([id, m]) => ({ id, label: m.subject || id }));
  const inds = () => (D.indicators || []).filter(i => i.var).map(i => ({ id: i.var, label: i.label || i.var }));
  const rndNums = () => (D.randoms || []).filter(r => r.id && r.type === 'range').map(r => ({ id: 'rnd.' + r.id, label: `Náhodné číslo: ${r.label || r.id}` }));
  const spisL = mode => { const out = []; if (!mode || mode === 'student') (D.cases || []).forEach(c => (c.fields || []).forEach(f => out.push({ id: `case:${c.id}.${f.id}`, label: `Případ ${c.title || c.id} → ${f.label || f.id}` }))); ((D.ui && D.ui.panels) || []).filter(p => p.type === 'spis').forEach(p => (p.roles || []).forEach(r => (r.fields || []).filter(f => !mode || f.mode === mode).forEach(f => out.push({ id: r.role + '.' + f.id, label: `${(D.roles || []).find(x => x.id === r.role)?.label || r.role} → ${f.label || roleFields(r.role).find(x => x.id === f.id)?.label || f.id}` })))); return out; };
  const stagesL = () => (D.stages || []).map(x => ({ id: x.id, label: x.label || x.id }));
  const rolesL = () => (D.roles || []).map(r => ({ id: r.id, label: `${r.label || r.id} (${KIND[r.kind] || r.kind})` }));
  const KIND = { subject: 'subjekt', product: 'druh produktu', model: 'výrobek', unit: 'kus' };
  // pole, která má entita daného druhu (pro podmínky, úpravy a značky)
  function kindFields(kind, subjTypes) {
    const c = WORLD?.config || {}, ok = f => !['heading', 'table'].includes(f.type);
    const sp = [{ id: 'name', label: 'Název', type: 'text' }];
    if (kind === 'subject') { const ts = (c.subject_types || []).filter(t => !subjTypes?.length || subjTypes.includes(t.id)), seen = new Set();
      return [...sp, ...(c.common_subject_fields || []), ...ts.flatMap(t => t.fields || [])].filter(f => ok(f) && !seen.has(f.id) && seen.add(f.id)); }
    const pf = (c.product_fields || []).filter(ok), mf = (c.model_fields || []).filter(ok), uf = (c.unit_fields || []).filter(ok);
    const ex = [{ id: 'vyrobek', label: 'Výrobek (obchodní název)', type: 'text' }, { id: 'vyrobce', label: 'Výrobce (název)', type: 'text' }, { id: 'produkt', label: 'Druh produktu (název)', type: 'text' }];
    if (kind === 'product') return [...sp, ...pf];
    if (kind === 'model') return [...sp, ...ex, ...mf, ...pf];
    return [...sp, ...ex, { id: 'drzitel', label: 'Držitel (název)', type: 'text' }, ...uf, ...mf, ...pf];
  }
  const roleFields = id => { const r = (D.roles || []).find(x => x.id === id); return r ? kindFields(r.kind, r.filter?.types) : []; };
  const fieldOf = (role, f) => roleFields(role).find(x => x.id === f);
  function valInput(fd, v, attrs) {
    if (fd?.type === 'bool') return `<select class="select tiny" ${attrs}><option value="true"${v === true ? ' selected' : ''}>ano</option><option value="false"${v === false ? ' selected' : ''}>ne</option></select>`;
    if (fd?.options?.length && fd.type !== 'multi') return `<select class="select tiny" ${attrs}><option value=""></option>${fd.options.map(o => `<option${o === v ? ' selected' : ''}>${H(o)}</option>`).join('')}</select>`;
    if (fd?.type === 'number') return `<input class="input tiny" type="number" step="any" ${attrs} value="${H(v ?? '')}" style="width:90px">`;
    if (fd?.type === 'date') return `<input class="input tiny" type="date" ${attrs} value="${H(v ?? '')}">`;
    if (fd?.type === 'multi') return `<select class="select tiny" ${attrs}>${(fd.options || []).map(o => `<option${o === v ? ' selected' : ''}>${H(o)}</option>`).join('')}</select>`;
    return `<input class="input tiny" ${attrs} value="${H(v ?? '')}" style="width:150px">`;
  }
  const parseVal = (fd, v) => fd?.type === 'bool' ? v === 'true' : fd?.type === 'number' ? (v === '' ? '' : +v) : v;
  function flags() {
    const f = new Set(); const walk = o => { if (!o || typeof o !== 'object') return; if (o.set && typeof o.set === 'object') Object.keys(o.set).forEach(k => f.add(k)); Object.values(o).forEach(walk); };
    walk(D.actions); walk(D.events); return [...f];
  }
  // odpovědi: volby a pole formulářů
  function answers() {
    const out = [];
    (D.actions || []).forEach(a => {
      if (a.choice) out.push({ id: a.choice.var || a.id, label: `${a.label} (volba)`, kind: 'choice', options: a.choice.options || [] });
      (a.form?.fields || []).forEach(f => out.push({ id: `form.${a.id}.${f.id}`, label: `${a.label} → ${f.label || f.id}`, kind: f.type || 'text', options: f.options || [] }));
    });
    (D.randoms || []).filter(r => r.id && r.type !== 'range').forEach(r => out.push({ id: 'rnd.' + r.id, label: `Náhodná hodnota: ${r.label || r.id}`, kind: 'choice', options: (r.options || []).filter(Boolean).map(v => ({ id: v, label: v })) }));
    return out;
  }
  const opt = (list, v, empty) => (empty ? `<option value="">${H(empty)}</option>` : '') + list.map(x => `<option value="${H(x.id)}"${x.id === v ? ' selected' : ''}>${H(x.label)}</option>`).join('');
  function refSuggestions() {
    try {
      const docs = (db.documents || []).filter(d => !d.archived && d.language === 'cs');
      const out = []; docs.forEach(d => { out.push(d.family); db.units.filter(u => u.document_id === d.id && /^(Článek|Příloha|§)/.test(u.label || '')).slice(0, 400).forEach(u => out.push(`${d.family}|${u.label}`)); });
      return [...new Set(out)];
    } catch { return []; }
  }

  // ---------- skládačka podmínek ----------
  const ROWS = { act: 'Akce', event: 'Událost', flag: 'Příznak', answer: 'Odpověď / volba', ind: 'Ukazatel', time: 'Čas', within: 'Lhůta od příznaku', stage: 'Fáze', attr: 'Údaj ve světě', rel: 'Vztah ve světě', det: 'Určení studentem', revealed: 'Vyžádaný údaj', picked: 'Výběr subjektu', review: 'Posouzení vyučujícím', text: 'Text odpovědi' };
  function parseRow(c) {
    if (!c || typeof c !== 'object') return { t: 'raw', c };
    const n = c.not;
    if (n && !n.all && !n.any) {
      if (n.done) return { t: 'act', op: 'notdone', a: n.done };
      if (n.started) return { t: 'act', op: 'notstarted', a: n.started };
      if (n.event) return { t: 'event', op: 'notfired', e: n.event };
      if (n.flag) return { t: 'flag', op: 'notset', f: n.flag };
      if (n.var && 'eq' in n) return { t: 'answer', op: 'neq', v: n.var, val: n.eq };
      if (n.var && n.has_any) return { t: 'answer', op: 'not_has_any', v: n.var, val: n.has_any };
      if (n.stage) return { t: 'stage', op: 'not', sg: n.stage };
      if (n.attr && 'eq' in n) return { t: 'attr', op: 'neq', role: n.attr.role, fld: n.attr.field, x: n.eq };
      if (n.rel) return { t: 'rel', op: 'not', rk: n.rel.kind, from: n.rel.from, to: n.rel.to };
    }
    if (c.stage) return { t: 'stage', op: 'is', sg: c.stage };
    if (c.det) return { t: 'det', op: c.is || 'correct', k: c.det.role + '.' + c.det.field };
    if (c.revealed) return { t: 'revealed', op: 'yes', k: c.revealed.role + '.' + c.revealed.field };
    if (n && n.revealed) return { t: 'revealed', op: 'no', k: n.revealed.role + '.' + n.revealed.field };
    if (c.reviewed) return { t: 'review', a: c.reviewed.action, op: c.reviewed.status === 'wait' ? 'wait' : c.reviewed.status === 'none' ? 'none' : c.reviewed.verdict ? 'verdict' : 'done', vd: c.reviewed.verdict };
    if (c.text) return { t: 'text', v: c.text.field, op: c.text.min_len != null && !(c.text.any || c.text.all || []).length ? 'min' : (c.text.all || []).length ? 'all' : (c.text.none || []).length ? 'none' : 'any', words: c.text.any || c.text.all || c.text.none || [], n: c.text.min_len };
    if (c.picked) return { t: 'picked', op: c.picked.ok === false ? 'wrong' : c.picked.ok === 'none' ? 'none' : 'ok', a: c.picked.action };
    if (c.attr) { const op = c.empty ? 'empty' : 'gte' in c ? 'gte' : 'lte' in c ? 'lte' : c.has ? 'has' : 'eq' in c ? 'eq' : 'set';
      return { t: 'attr', op, role: c.attr.role, fld: c.attr.field, x: c.eq ?? c.gte ?? c.lte ?? c.has }; }
    if (c.rel) return { t: 'rel', op: 'is', rk: c.rel.kind, from: c.rel.from, to: c.rel.to };
    if (c.done) return { t: 'act', op: 'done', a: c.done };
    if (c.started) return { t: 'act', op: 'started', a: c.started };
    if (c.done_by) return { t: 'act', op: 'done_by', a: c.done_by.action, d: c.done_by.day_lte };
    if (c.started_by) return { t: 'act', op: 'started_by', a: c.started_by.action, d: c.started_by.day_lte };
    if (c.done_before) return { t: 'act', op: 'done_before', a: c.done_before[0], b: c.done_before[1] };
    if (c.event) return { t: 'event', op: 'fired', e: c.event };
    if (c.flag) return { t: 'flag', op: 'set', f: c.flag };
    if (c.day_gte != null) return { t: 'time', op: 'gte', d: c.day_gte };
    if (c.day_lte != null) return { t: 'time', op: 'lte', d: c.day_lte };
    if (c.within) return { t: 'within', a: c.within.action, f: c.within.from_flag, d: c.within.days };
    if (c.var) {
      const isInd = [...inds(), ...rndNums()].some(i => i.id === c.var);
      if ('gte' in c) return { t: 'ind', op: 'gte', v: c.var, n: c.gte };
      if ('lte' in c) return { t: 'ind', op: 'lte', v: c.var, n: c.lte };
      if ('eq' in c && isInd) return { t: 'ind', op: 'eq', v: c.var, n: c.eq };
      if ('eq' in c) return { t: 'answer', op: 'eq', v: c.var, val: c.eq };
      if (c.in) return { t: 'answer', op: 'in', v: c.var, val: c.in };
      if (c.has) return { t: 'answer', op: 'has', v: c.var, val: c.has };
      if (c.has_all) return { t: 'answer', op: 'has_all', v: c.var, val: c.has_all };
      if (c.has_any) return { t: 'answer', op: 'has_any', v: c.var, val: c.has_any };
      if (c.contains_any) return { t: 'answer', op: 'contains', v: c.var, val: c.contains_any };
    }
    return { t: 'raw', c };
  }
  function buildRow(r) {
    const num = x => x === '' || x == null || isNaN(+x) ? 0 : +x;
    switch (r.t) {
      case 'act': return { done: { done: r.a }, notdone: { not: { done: r.a } }, started: { started: r.a }, notstarted: { not: { started: r.a } },
        done_by: { done_by: { action: r.a, day_lte: num(r.d) } }, started_by: { started_by: { action: r.a, day_lte: num(r.d) } }, done_before: { done_before: [r.a, r.b || ''] } }[r.op] || { done: r.a };
      case 'event': return r.op === 'notfired' ? { not: { event: r.e } } : { event: r.e };
      case 'flag': return r.op === 'notset' ? { not: { flag: r.f } } : { flag: r.f };
      case 'time': return r.op === 'lte' ? { day_lte: num(r.d) } : { day_gte: num(r.d) };
      case 'within': return { within: { action: r.a, from_flag: r.f, days: num(r.d) } };
      case 'stage': return r.op === 'not' ? { not: { stage: r.sg } } : { stage: r.sg };
      case 'det': { const [role, field] = (r.k || '.').split('.'); return { det: { role, field }, is: r.op || 'correct' }; }
      case 'revealed': { const [role, field] = (r.k || '.').split('.'), q = { revealed: { role, field } }; return r.op === 'no' ? { not: q } : q; }
      case 'review': { const q = { action: r.a }; if (r.op === 'wait' || r.op === 'none') q.status = r.op; if (r.op === 'verdict') q.verdict = r.vd || ''; return { reviewed: q }; }
      case 'text': { const w = Array.isArray(r.words) ? r.words : String(r.words || '').split(',').map(x => x.trim()).filter(Boolean), q = { field: r.v };
        if (r.op === 'min') q.min_len = num(r.n); else q[r.op || 'any'] = w; return { text: q }; }
      case 'picked': return { picked: { action: r.a, ok: r.op === 'wrong' ? false : r.op === 'none' ? 'none' : true } };
      case 'rel': { const q = { from: r.from, to: r.to }; if (r.rk) q.kind = r.rk; return r.op === 'not' ? { not: { rel: q } } : { rel: q }; }
      case 'attr': { const a = { role: r.role, field: r.fld }, fd = fieldOf(r.role, r.fld), x = parseVal(fd, r.x ?? '');
        return { eq: { attr: a, eq: x }, neq: { not: { attr: a, eq: x } }, gte: { attr: a, gte: num(r.x) }, lte: { attr: a, lte: num(r.x) }, has: { attr: a, has: x }, empty: { attr: a, empty: true }, set: { attr: a } }[r.op] || { attr: a, eq: x }; }
      case 'ind': return r.op === 'lte' ? { var: r.v, lte: num(r.n) } : r.op === 'eq' ? { var: r.v, eq: num(r.n) } : { var: r.v, gte: num(r.n) };
      case 'answer': {
        const arr = Array.isArray(r.val) ? r.val : r.val ? [r.val] : [], one = Array.isArray(r.val) ? r.val[0] : r.val;
        return { eq: { var: r.v, eq: one ?? '' }, neq: { not: { var: r.v, eq: one ?? '' } }, in: { var: r.v, in: arr }, has: { var: r.v, has: one ?? '' },
          has_all: { var: r.v, has_all: arr }, has_any: { var: r.v, has_any: arr }, not_has_any: { not: { var: r.v, has_any: arr } }, contains: { var: r.v, contains_any: arr } }[r.op] || { var: r.v, eq: one ?? '' };
      }
      default: return r.c;
    }
  }
  const defaultRow = t => ({ act: { done: acts()[0]?.id || '' }, event: { event: evs()[0]?.id || '' }, flag: { flag: flags()[0] || '' }, answer: { var: answers()[0]?.id || '', eq: '' },
    ind: { var: inds()[0]?.id || '', gte: 0 }, time: { day_gte: 1 }, within: { within: { action: acts()[0]?.id || '', from_flag: flags()[0] || '', days: 10 } },
    stage: { stage: stagesL()[0]?.id || '' }, det: { det: { role: spisL('student')[0]?.id.split('.')[0] || '', field: spisL('student')[0]?.id.split('.')[1] || '' }, is: 'correct' },
    revealed: { revealed: { role: spisL('request')[0]?.id.split('.')[0] || '', field: spisL('request')[0]?.id.split('.')[1] || '' } }, picked: { picked: { action: (D.actions || []).find(a => a.pick)?.id || '', ok: true } }, review: { reviewed: { action: (D.actions || []).find(a => a.review)?.id || '' } }, text: { text: { field: answers().find(a => a.kind === 'text')?.id || '', any: [] } }, attr: { attr: { role: rolesL()[0]?.id || '', field: 'name' } }, rel: { rel: { from: rolesL()[0]?.id || '', to: rolesL()[1]?.id || '' } } })[t] || { done: '' };
  // skupina = {all:[...]} nebo {any:[...]}; jednotlivá podmínka se zobrazí jako skupina s jedním řádkem
  function asGroup(c) { if (!c) return { all: [] }; if (c.all || c.any) return c; return { all: [c] }; }
  function condUI(p, label, optional) {
    const c = get(p);
    if (optional && !c) return `<div class="se-cond-off"><button class="btn tiny" data-cond-on="${H(p)}">+ ${H(label)}</button></div>`;
    return `<div class="se-cond" data-cond="${H(p)}"><div class="se-cond-h"><b>${H(label)}</b>${optional ? `<button class="btn tiny" data-cond-off="${H(p)}">Odebrat</button>` : ''}</div>${groupUI(asGroup(c), p, 0)}</div>`;
  }
  function groupUI(g, p, depth) {
    const key = g.any ? 'any' : 'all', items = g[key];
    return `<div class="se-grp${depth ? ' nested' : ''}" data-grp="${H(p)}" data-key="${key}">
      <select class="select tiny" data-grp-mode>${[['all', 'Platí všechny podmínky'], ['any', 'Platí alespoň jedna']].map(([k, l]) => `<option value="${k}"${k === key ? ' selected' : ''}>${l}</option>`).join('')}</select>
      ${items.map((c, i) => (c && (c.all || c.any)) ? `<div class="se-row">${groupUI(c, `${p}|${key}.${i}`, depth + 1)}<button class="btn tiny danger" data-row-del="${i}">×</button></div>` : rowUI(parseRow(c), i)).join('')}
      <div class="se-add"><select class="select tiny" data-row-add><option value="">+ podmínka…</option>${Object.entries(ROWS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}${depth ? '' : '<option value="group">Skupina (a zároveň / nebo)</option>'}</select></div></div>`;
  }
  function rowUI(r, i) {
    const sel = (k, list, v, empty) => `<select class="select tiny" data-r="${k}">${opt(list, v, empty)}</select>`;
    const ops = l => `<select class="select tiny" data-r="op">${l.map(([k, t]) => `<option value="${k}"${k === r.op ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
    const numIn = (k, v, ph) => `<input class="input tiny" type="number" step="0.25" data-r="${k}" value="${H(v ?? '')}" placeholder="${H(ph || '')}" style="width:80px">`;
    let body = '';
    if (r.t === 'act') body = sel('a', acts(), r.a, '— akce —') + ops([['done', 'je hotová'], ['notdone', 'není hotová'], ['started', 'byla zahájena'], ['notstarted', 'nebyla zahájena'], ['done_by', 'hotová nejpozději v den'], ['started_by', 'zahájena nejpozději v den'], ['done_before', 'hotová dřív než akce']])
      + (['done_by', 'started_by'].includes(r.op) ? numIn('d', r.d, 'den') : '') + (r.op === 'done_before' ? sel('b', acts(), r.b, '— akce —') : '');
    else if (r.t === 'event') body = sel('e', evs(), r.e, '— událost —') + ops([['fired', 'nastala'], ['notfired', 'nenastala']]);
    else if (r.t === 'flag') body = `<input class="input tiny" list="seFlags" data-r="f" value="${H(r.f)}" placeholder="název příznaku" style="width:170px">` + ops([['set', 'je nastaven'], ['notset', 'není nastaven']]);
    else if (r.t === 'time') body = ops([['gte', 'den je alespoň'], ['lte', 'den je nejvýš']]) + numIn('d', r.d);
    else if (r.t === 'within') body = sel('a', acts(), r.a, '— akce —') + ' hotová do ' + numIn('d', r.d, 'dní') + ' dní od příznaku ' + `<input class="input tiny" list="seFlags" data-r="f" value="${H(r.f)}" style="width:150px">`;
    else if (r.t === 'ind') body = sel('v', [...inds(), ...rndNums()], r.v, '— ukazatel / náhodné číslo —') + ops([['gte', '≥'], ['lte', '≤'], ['eq', '=']]) + numIn('n', r.n);
    else if (r.t === 'answer') {
      const an = answers(), a = an.find(x => x.id === r.v), multi = ['in', 'has_all', 'has_any', 'not_has_any'].includes(r.op), vals = Array.isArray(r.val) ? r.val : r.val != null && r.val !== '' ? [r.val] : [];
      const opsL = a && a.kind === 'checks' ? [['has', 'obsahuje'], ['has_all', 'obsahuje vše z'], ['has_any', 'obsahuje některé z'], ['not_has_any', 'neobsahuje žádné z']]
        : a && a.kind === 'text' ? [['contains', 'text obsahuje některé slovo']] : [['eq', 'je'], ['neq', 'není'], ['in', 'je jedna z']];
      if (!opsL.some(o => o[0] === r.op)) r.op = opsL[0][0];
      body = `<select class="select tiny" data-r="v">${opt(an, r.v, '— odpověď —')}</select>` + ops(opsL);
      if (r.op === 'contains') body += `<input class="input tiny" data-r="words" value="${H(vals.join(', '))}" placeholder="slova oddělená čárkou" style="width:220px">`;
      else if (a && a.options.length) body += multi ? `<span class="se-checks">${a.options.map(o => `<label><input type="checkbox" data-r="vals" value="${H(o.id)}"${vals.includes(o.id) ? ' checked' : ''}> ${H(o.label)}</label>`).join('')}</span>`
        : `<select class="select tiny" data-r="val">${opt(a.options.map(o => ({ id: o.id, label: o.label })), vals[0], '— možnost —')}</select>`;
      else body += `<input class="input tiny" data-r="val" value="${H(vals[0] ?? '')}">`;
    } else if (r.t === 'det') body = sel('k', spisL('student'), r.k, '— údaj, který určuje student —') + ops([['correct', 'je určen správně'], ['wrong', 'je určen špatně'], ['unset', 'není určen']]);
    else if (r.t === 'revealed') body = sel('k', spisL('request'), r.k, '— údaj na vyžádání —') + ops([['yes', 'byl vyžádán'], ['no', 'nebyl vyžádán']]);
    else if (r.t === 'picked') body = sel('a', (D.actions || []).filter(a => a.pick).map(a => ({ id: a.id, label: a.label })), r.a, '— akce s výběrem —') + ops([['ok', 'vybrán správný subjekt'], ['wrong', 'vybrán špatný subjekt'], ['none', 'zatím nevybráno']]);
    else if (r.t === 'stage') body = ops([['is', 'je'], ['not', 'není']]) + sel('sg', stagesL(), r.sg, '— fáze —');
    else if (r.t === 'review') { const ra = (D.actions || []).filter(a => a.review), cur = ra.find(a => a.id === r.a);
      body = sel('a', ra.map(a => ({ id: a.id, label: a.label })), r.a, '— akce s posouzením —') + ops([['done', 'byla posouzena (jakkoli)'], ['verdict', 'dostala verdikt'], ['wait', 'čeká na posouzení'], ['none', 'nebyla odeslána']])
        + (r.op === 'verdict' ? sel('vd', (cur?.review?.verdicts || []).map(v => ({ id: v.id, label: v.label })), r.vd, '— verdikt —') : ''); }
    else if (r.t === 'text') body = sel('v', answers().filter(a => a.kind === 'text'), r.v, '— textové pole formuláře —') + ops([['any', 'obsahuje některé slovo'], ['all', 'obsahuje všechna slova'], ['none', 'neobsahuje žádné slovo'], ['min', 'má alespoň znaků']])
      + (r.op === 'min' ? numIn('n', r.n, 'znaků') : `<input class="input tiny" data-r="words" value="${H((r.words || []).join(', '))}" placeholder="slova oddělená čárkou (stačí část slova)" style="width:260px">`);
    else if (r.t === 'attr') { const fd = fieldOf(r.role, r.fld), num = fd?.type === 'number' || fd?.type === 'date';
      body = sel('role', rolesL(), r.role, '— role —') + `<select class="select tiny" data-r="fld">${opt(roleFields(r.role), r.fld, '— údaj —')}</select>`
        + ops([['eq', 'je'], ['neq', 'není'], ...(num ? [['gte', '≥'], ['lte', '≤']] : []), ...(fd?.type === 'multi' ? [['has', 'obsahuje']] : []), ['set', 'je vyplněno / ano'], ['empty', 'není vyplněno / ne']])
        + (['set', 'empty'].includes(r.op) ? '' : valInput(fd, r.x, 'data-r="x"')); }
    else if (r.t === 'rel') { const kinds = (WORLD?.config?.relation_kinds || []).map(k => ({ id: k.id, label: k.label }));
      body = sel('from', rolesL(), r.from, '— role (subjekt) —') + ops([['is', 'má vztah'], ['not', 'nemá vztah']]) + sel('rk', kinds, r.rk, 'jakýkoli') + ' k ' + sel('to', rolesL(), r.to, '— role —'); }
    else body = `<textarea class="input tiny mono" data-r="raw" rows="2" style="width:100%">${H(JSON.stringify(r.c))}</textarea>`;
    return `<div class="se-row" data-row="${i}" data-t="${r.t}"><span class="se-rt">${H(ROWS[r.t] || 'Vlastní (JSON)')}</span>${body}<button class="btn tiny danger" data-row-del="${i}" title="Odebrat">×</button></div>`;
  }
  // čtení řádku z formuláře
  function readRow(el) {
    const t = el.dataset.t, q = k => el.querySelector(`[data-r="${k}"]`), v = k => q(k) ? q(k).value : undefined;
    if (t === 'raw') { try { return JSON.parse(v('raw')); } catch { return null; } }
    const r = { t, op: v('op'), a: v('a'), b: v('b'), e: v('e'), f: v('f'), d: v('d'), v: v('v'), n: v('n'), sg: v('sg'), k: v('k'), role: v('role'), fld: v('fld'), x: v('x'), rk: v('rk'), from: v('from'), to: v('to'), vd: v('vd'), words: v('words') };
    if (t === 'answer') {
      if (q('words')) r.val = v('words').split(',').map(x => x.trim()).filter(Boolean);
      else if (el.querySelector('[data-r="vals"]')) r.val = [...el.querySelectorAll('[data-r="vals"]:checked')].map(x => x.value);
      else r.val = v('val');
    }
    return buildRow(r);
  }
  function readGroup(el) {
    const key = el.querySelector(':scope > [data-grp-mode]').value, items = [];
    el.querySelectorAll(':scope > .se-row').forEach(row => {
      const sub = row.querySelector(':scope > .se-grp');
      if (sub) items.push(readGroup(sub)); else { const c = readRow(row); if (c) items.push(c); }
    });
    return { [key]: items };
  }
  function simplify(g) { const key = g.all ? 'all' : 'any', it = g[key]; return it.length === 1 && key === 'all' ? it[0] : g; }
  function bindCond(root) {
    root.querySelectorAll('[data-cond-on]').forEach(b => b.onclick = () => { set(b.dataset.condOn, { all: [] }); touch(true); });
    root.querySelectorAll('[data-cond-off]').forEach(b => b.onclick = () => { set(b.dataset.condOff, undefined); touch(true); });
    root.querySelectorAll('.se-cond').forEach(cw => {
      const p = cw.dataset.cond, top = () => cw.querySelector(':scope > .se-grp');
      const save = re => { set(p, simplify(readGroup(top()))); touch(re); };
      cw.addEventListener('change', e => {
        const t = e.target;
        if (t.matches('[data-row-add]')) {
          const g = t.closest('.se-grp'), key = g.querySelector(':scope > [data-grp-mode]').value, cur = readGroup(g);
          cur[key].push(t.value === 'group' ? { any: [defaultRow('act')] } : defaultRow(t.value));
          replaceGroup(g, cur); save(true); return;
        }
        save(t.matches('[data-r="v"], [data-r="op"], [data-grp-mode], [data-r="a"], [data-r="role"], [data-r="fld"]'));
      });
      cw.addEventListener('click', e => {
        const b = e.target.closest('[data-row-del]'); if (!b) return;
        const g = b.closest('.se-grp'), cur = readGroup(g), key = Object.keys(cur)[0];
        cur[key].splice(+b.dataset.rowDel, 1); replaceGroup(g, cur); save(true);
      });
    });
  }
  // nahradí podskupinu v DOM novými daty (pro čtení celku)
  function replaceGroup(g, data) {
    const tmp = document.createElement('div'); tmp.innerHTML = groupUI(data, '', g.classList.contains('nested') ? 1 : 0);
    g.replaceWith(tmp.firstElementChild);
  }

  // ---------- efekty (zprávy, příznaky, ukazatele, konec) ----------
  function effUI(p, opts = {}) {
    const o = get(p) || {}, ms = o.messages || [], st = Object.keys(o.set || {}), ad = Object.entries(o.add || {});
    return `<div class="se-eff" data-eff="${H(p)}"><div class="se-eff-h">${H(opts.title || 'Co se stane')}</div>
      <div class="se-line"><span>Pošle zprávy:</span>${ms.map((m, i) => `<span class="se-chip">${H(D.messages?.[m]?.subject || m)}<button data-eff-del="messages.${i}">×</button></span>`).join('')}
        <select class="select tiny" data-eff-add="messages">${opt(msgs().filter(m => !ms.includes(m.id)), '', '+ zpráva…')}<option value="__new">+ nová zpráva…</option></select></div>
      <div class="se-line"><span>Nastaví příznaky:</span>${st.map(f => `<span class="se-chip">${H(f)}<button data-eff-del="set.${H(f)}">×</button></span>`).join('')}
        <input class="input tiny" list="seFlags" data-eff-add="set" placeholder="+ příznak (Enter)" style="width:160px"></div>
      ${inds().length ? `<div class="se-line"><span>Změní ukazatele:</span>${ad.map(([k, v]) => `<span class="se-chip">${H(inds().find(i => i.id === k)?.label || k)} <input class="input tiny" type="number" data-eff-num="${H(k)}" value="${H(v)}" style="width:80px"><button data-eff-del="add.${H(k)}">×</button></span>`).join('')}
        <select class="select tiny" data-eff-add="add">${opt(inds().filter(i => !(i.id in (o.add || {}))), '', '+ ukazatel…')}</select></div>` : ''}
      ${stagesL().length ? `<div class="se-line"><span>Přepne do fáze:</span><select class="select tiny" data-eff-goto>${opt(stagesL(), o.goto, '— nepřepíná —')}</select></div>` : ''}
      ${rolesL().length ? `<div class="se-line"><span>Změní údaj ve světě:</span>${Object.entries(o.wset || {}).map(([k, v]) => { const [ro, f] = k.split('.'), fd = fieldOf(ro, f);
          return `<span class="se-chip">${H((D.roles || []).find(x => x.id === ro)?.label || ro)} → ${H(fd?.label || f)} = ${valInput(fd, v, `data-eff-wv="${H(k)}"`)}<button data-eff-del="wset.${H(k)}">×</button></span>`; }).join('')}
        <select class="select tiny" data-eff-wadd><option value="">+ údaj…</option>${(D.roles || []).map(r => `<optgroup label="${H(r.label || r.id)}">${roleFields(r.id).map(f => `<option value="${H(r.id + '.' + f.id)}">${H(f.label)}</option>`).join('')}</optgroup>`).join('')}</select></div>` : ''}
      <div class="se-line"><span>Uzamkne akce (pozdě):</span>${(o.lock || []).map((a, i) => `<span class="se-chip">${H((D.actions || []).find(x => x.id === a)?.label || a)}<button data-eff-del="lock.${i}">×</button></span>`).join('')}
        <select class="select tiny" data-eff-lock>${opt((D.actions || []).filter(a => !(o.lock || []).includes(a.id)).map(a => ({ id: a.id, label: a.label })), '', '+ akce…')}</select></div>
      ${opts.end ? `<label class="se-line"><input type="checkbox" data-eff-end${o.end ? ' checked' : ''}> ukončí simulaci (rozbor)</label>` : ''}</div>`;
  }
  function bindEff(root) {
    root.querySelectorAll('.se-eff').forEach(el => {
      const p = el.dataset.eff, o = () => { if (!get(p)) set(p, {}); return get(p); };
      el.querySelectorAll('[data-eff-del]').forEach(b => b.onclick = () => { const [k, ...r] = b.dataset.effDel.split('.'), x = o(); if (k === 'messages' || k === 'lock') { x[k].splice(+r[0], 1); if (!x[k].length) delete x[k]; } else delete x[k][r.join('.')]; touch(true); });
      el.querySelector('[data-eff-lock]')?.addEventListener('change', e => { if (!e.target.value) return; const x = o(); (x.lock = x.lock || []).push(e.target.value); touch(true); });
      el.querySelectorAll('[data-eff-add]').forEach(inp => {
        const k = inp.dataset.effAdd;
        if (inp.tagName === 'SELECT') inp.onchange = () => {
          const x = o(), v = inp.value; if (!v) return;
          if (k === 'messages') { let id = v; if (v === '__new') { id = uid('m', new Set(Object.keys(D.messages || {}))); D.messages = D.messages || {}; D.messages[id] = { from: '', subject: 'Nová zpráva', body: '' }; toast('Zpráva založena – text doplňte v záložce Zprávy a podklady.'); } (x.messages = x.messages || []).push(id); }
          if (k === 'add') (x.add = x.add || {})[v] = 0;
          touch(true);
        };
        else inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) { e.preventDefault(); (o().set = o().set || {})[inp.value.trim().replace(/\s+/g, '_')] = true; touch(true); } };
      });
      el.querySelectorAll('[data-eff-num]').forEach(inp => inp.onchange = () => { o().add[inp.dataset.effNum] = +inp.value || 0; touch(false); });
      el.querySelector('[data-eff-end]')?.addEventListener('change', e => { if (e.target.checked) o().end = true; else delete o().end; touch(false); });
      el.querySelector(':scope > .se-line [data-eff-goto]')?.addEventListener('change', e => { if (e.target.value) o().goto = e.target.value; else delete o().goto; touch(true); });
      el.querySelector(':scope > .se-line [data-eff-wadd]')?.addEventListener('change', e => { const k = e.target.value; if (!k) return; (o().wset = o().wset || {})[k] = ''; touch(true); });
      el.querySelectorAll(':scope > .se-line [data-eff-wv]').forEach(inp => inp.addEventListener('change', () => { const k = inp.dataset.effWv, [ro, f] = k.split('.'); o().wset[k] = parseVal(fieldOf(ro, f), inp.value); touch(false); }));
    });
  }

  // ---------- jednoduchá pole (data-k = cesta, data-ty = num/bool/list) ----------
  const fld = (p, label, ty, extra = '') => {
    const v = get(p);
    if (ty === 'bool') return `<label class="se-f se-bool"><input type="checkbox" data-k="${H(p)}" data-ty="bool"${v ? ' checked' : ''} ${extra}> ${H(label)}</label>`;
    if (ty === 'area') return `<label class="se-f"><span>${H(label)}</span><textarea class="input" rows="${extra || 4}" data-k="${H(p)}">${H(v)}</textarea></label>`;
    return `<label class="se-f"><span>${H(label)}</span><input class="input" ${ty === 'num' ? 'type="number" step="any" data-ty="num"' : ''} data-k="${H(p)}" value="${H(v)}" ${extra}></label>`;
  };
  function bindFields(root) {
    root.querySelectorAll('[data-k]').forEach(inp => {
      const ev = inp.type === 'checkbox' || inp.tagName === 'SELECT' || inp.hasAttribute('data-re') ? 'change' : 'input';
      inp.addEventListener(ev, () => {
        const ty = inp.dataset.ty; let v = ty === 'bool' ? inp.checked : ty === 'num' ? (inp.value === '' ? undefined : +inp.value) : inp.value;
        if (ty === 'bool' && !v) v = undefined;
        set(inp.dataset.k, v); touch(inp.hasAttribute('data-re'));
      });
    });
  }

  // ---------- záložky ----------
  function tabBase() {
    const t = D.time || (D.time = { mode: 'step' }), live = t.mode === 'live';
    const perDay = live && t.rate ? (24 / t.rate) : null;
    return `<div class="se-cols"><div>
      ${fld('title', 'Název scénáře')}
      <label class="se-f"><span>Oblast</span><select class="select" data-k="module" data-re>${(window.RQSimAreas ? RQSimAreas.list() : []).map(a => ({ k: a.id, l: a.title })).concat(Object.entries(MODULES).filter(([k]) => !(window.RQSimAreas && RQSimAreas.area(k))).map(([k, l]) => ({ k, l }))).map(({ k, l }) => `<option value="${H(k)}"${k === D.module ? ' selected' : ''}>${H(l)}</option>`).join('')}</select></label>
      ${fld('summary', 'Krátký popis (na kartě v seznamu)', 'area', 2)}
      ${fld('role', 'Role studenta')}
      ${fld('intro', 'Úvod (zobrazí se před startem)', 'area', 6)}
      ${fld('minutes', 'Odhadovaná délka (minut)', 'num')}
    </div><div>
      <h3>Čas</h3>
      <label class="se-f"><span>Režim</span><select class="select" data-k="time.mode" data-re><option value="step"${!live ? ' selected' : ''}>Tahový – čas se posune jen krokem studenta</option><option value="live"${live ? ' selected' : ''}>Běžící hodiny</option></select></label>
      ${live ? `${fld('time.rate', 'Rychlost: simulovaných hodin za 1 minutu', 'num', 'min="0.1" data-re')}<p class="fine">${perDay ? `1 simulovaný den = ${Math.round(perDay * 10) / 10} min reálného času${D.max_day ? ` · celá simulace (${D.max_day} dní) ≈ ${Math.round(perDay * D.max_day)} min` : ''}` : ''}</p>
        ${fld('time.prep_minutes', 'Příprava – minut na seznámení s podklady (hodiny stojí)', 'num')}
        <label class="se-f se-bool"><input type="checkbox" data-k="time.pause_when_closed" data-ty="bool"${t.pause_when_closed !== false ? ' checked' : ''}> Při zavřeném okně se hodiny zastaví</label>` : ''}
      ${fld('max_day', 'Konec nejpozději v den (prázdné = bez limitu)', 'num', 'data-re')}
      ${fld('clock', 'Popis času (např. „Den {d} od přijetí hlášení“)')}
      <label class="se-f"><span>Datum dne 0 (volitelné – u hodin se ukáže datum; podle něj se počítají termíny BTK, ověření…)</span><input class="input" type="date" data-k="start_date" data-re value="${H(D.start_date || '')}"></label>
      ${fld('show_deadlines', 'Ukazovat studentům termíny (lhůty na Přehledu, další BTK / revize v evidenci)', 'bool')}
      <label class="se-f"><span>Zpětná vazba k akcím</span><select class="select" data-k="feedback_mode"><option value=""${D.feedback_mode === 'end' ? '' : ' selected'}>Hned po akci (okno „Zpětná vazba“)</option><option value="end"${D.feedback_mode === 'end' ? ' selected' : ''}>Skrytě – student ji uvidí až v rozboru</option></select></label>
      <h3>Konec simulace podmínkou</h3><p class="fine">Volitelné – např. „rozpočet ≤ 0“ nebo „nastala událost X“.</p>
      ${condUI('end_when', 'Simulace skončí, když…', true)}${D.end_when ? fld('end_text', 'Text při ukončení') : ''}
    </div></div>`;
  }
  function tabInd() {
    const L = D.indicators || [];
    return `<p class="fine">Ukazatele jsou čísla, která se v průběhu mění (rozpočet, počet pacientů v ohrožení, body důvěry…). Mění je akce, volby a události; podmínky s nimi umí pracovat (≥, ≤, =).</p>
      <table class="se-tbl"><tr><th>Název proměnné</th><th>Popisek pro studenta</th><th>Jednotka</th><th>Počáteční hodnota</th><th>Student vidí</th><th></th></tr>
      ${L.map((x, i) => `<tr><td><input class="input" data-k="indicators.${i}.var" value="${H(x.var)}" placeholder="např. rozpocet"></td><td><input class="input" data-k="indicators.${i}.label" value="${H(x.label)}"></td><td><input class="input" data-k="indicators.${i}.unit" value="${H(x.unit)}"></td>
        <td><input class="input" type="number" step="any" data-ty="num" data-k="indicators.${i}.start" value="${H(x.start)}"></td><td><input type="checkbox" ${x.visible === false ? '' : 'checked'} data-vis="${i}"></td>
        <td><button class="btn tiny danger" data-del="indicators.${i}">×</button></td></tr>`).join('')}</table>
      <button class="btn" data-addind>+ Ukazatel</button>
      <h3>Náhodné hodnoty</h3>
      <p class="fine">Každý průchod (a ve cvičení každý pokus nebo varianta) dostane jiné hodnoty. V textech je vložíte značkou <code>{rnd.id}</code> (např. „podáno {rnd.davka} ml“), v podmínkách a hodnocení je najdete jako „Náhodná hodnota“ (výběr) nebo v řádku Ukazatel (číslo).</p>
      <table class="se-tbl"><tr><th>id (do značky)</th><th>Popis</th><th>Druh</th><th>Hodnoty</th><th>Značka</th><th></th></tr>
      ${(D.randoms || []).map((r, i) => `<tr><td><input class="input" data-k="randoms.${i}.id" value="${H(r.id)}" style="width:110px"></td><td><input class="input" data-k="randoms.${i}.label" value="${H(r.label)}"></td>
        <td><select class="select" data-k="randoms.${i}.type" data-re><option value="pick"${r.type !== 'range' ? ' selected' : ''}>výběr ze seznamu</option><option value="range"${r.type === 'range' ? ' selected' : ''}>číslo v rozmezí</option></select></td>
        <td>${r.type === 'range' ? `od <input class="input tiny" type="number" step="any" data-ty="num" data-k="randoms.${i}.min" value="${H(r.min ?? '')}" style="width:70px"> do <input class="input tiny" type="number" step="any" data-ty="num" data-k="randoms.${i}.max" value="${H(r.max ?? '')}" style="width:70px"> krok <input class="input tiny" type="number" step="any" data-ty="num" data-k="randoms.${i}.step" value="${H(r.step ?? 1)}" style="width:60px">`
          : `<textarea class="textarea" rows="2" data-rndopts="${i}" placeholder="jedna možnost na řádek">${H((r.options || []).join('\n'))}</textarea>`}</td>
        <td><code>{rnd.${H(r.id)}}</code></td><td><button class="btn tiny danger" data-del="randoms.${i}">×</button></td></tr>`).join('')}</table>
      <button class="btn" data-addrnd>+ Náhodná hodnota</button>`;
  }
  function tabMsg() {
    const ms = Object.entries(D.messages || {}), prep = new Set(D.prep_messages || []), start = new Set(D.start_messages || []);
    const used = id => JSON.stringify([D.actions, D.events]).includes(`"${id}"`);
    return `<p class="fine"><b>Podklady</b> dostane student na začátku (při přípravě). <b>Úvodní</b> zprávy přijdou se startem simulace. Ostatní zprávy posílají akce a události.</p>
      ${ms.map(([id, m]) => `<details class="se-card" data-open-key="msg.${H(id)}"${openSet.has('msg.' + id) ? ' open' : ''}><summary><b>${H(m.subject || '(bez předmětu)')}</b> <span class="fine">${H(m.from || '')}</span>
          ${prep.has(id) ? '<span class="se-tag">podklad</span>' : ''}${start.has(id) ? '<span class="se-tag">úvodní</span>' : ''}${!prep.has(id) && !start.has(id) && !used(id) ? '<span class="se-tag warn">nepoužitá</span>' : ''}</summary>
        <div class="se-cols"><div>${fld(`messages.${id}.from`, 'Od koho')}${fld(`messages.${id}.subject`, 'Předmět')}
          <label class="se-f"><span>Druh (štítek v Událostech)</span><input class="input" list="seKinds" data-k="messages.${id}.kind" value="${H(m.kind)}" placeholder="např. Hlášení, Stížnost, Regulátor"></label></div>
        <div><label class="se-f se-bool"><input type="checkbox" data-msgflag="prep_messages" data-id="${H(id)}"${prep.has(id) ? ' checked' : ''}> Podklad (na začátku, při přípravě)</label>
          <label class="se-f se-bool"><input type="checkbox" data-msgflag="start_messages" data-id="${H(id)}"${start.has(id) ? ' checked' : ''}> Úvodní zpráva (se startem)</label>
          <button class="btn tiny danger" data-delmsg="${H(id)}">Smazat zprávu</button></div></div>
        ${fld(`messages.${id}.body`, 'Text (odstavce oddělte prázdným řádkem, odrážky začněte „- “)', 'area', 8)}
        <div class="se-line"><span>Odkazy na předpisy (student je uvidí pod zprávou):</span>${(m.refs || []).map((x, k) => `<span class="se-chip">${H(x.replace('|', ' – '))}<button data-del2="messages.${H(id)}.refs.${k}">×</button></span>`).join('')}
          <input class="input tiny" list="seRefs" data-addmref="${H(id)}" placeholder="např. MDR|Článek 87 (Enter)" style="width:240px"></div></details>`).join('')}
      <button class="btn" data-addmsg>+ Zpráva</button><datalist id="seRefs">${refSuggestions().map(x => `<option value="${H(x)}">`).join('')}</datalist><datalist id="seKinds">${(curArea()?.environment?.kinds || []).map(k => `<option value="${H(k)}">`).join('')}</datalist>`;
  }
  function tabAct() {
    const L = D.actions || [], groups = [...new Set(L.map(a => a.group).filter(Boolean))];
    const pack = RQSimPacks[D.module] || RQSimPacks.obecne;
    return `<p class="fine">Akce jsou tlačítka, která student může použít. „Trvání“ je simulovaný čas (při běžících hodinách běží souběžně a výsledek přijde později).</p>
      <datalist id="seGroups">${groups.map(g => `<option value="${H(g)}">`).join('')}</datalist>
      ${L.map((a, i) => { const ty = a.choice ? 'choice' : a.form ? 'form' : a.pick ? 'pick' : 'simple';
        return `<details class="se-card" data-open-key="act.${H(a.id)}"${openSet.has('act.' + a.id) ? ' open' : ''}><summary><b>${H(a.label || '(bez názvu)')}</b> <span class="fine">${H(a.group || '')} · ${a.days ? a.days + ' d' : 'hned'}${ty === 'choice' ? ' · volba' : ty === 'form' ? ' · formulář' : ''}${a.end ? ' · ukončí' : ''}</span>
          <span class="se-move"><button class="btn tiny" data-mv="actions.${i}.-1">↑</button><button class="btn tiny" data-mv="actions.${i}.1">↓</button></span></summary>
        <div class="se-cols"><div>${fld(`actions.${i}.label`, 'Popisek tlačítka')}
          <label class="se-f"><span>Skupina</span><input class="input" list="seGroups" data-k="actions.${i}.group" value="${H(a.group)}"></label>
          ${fld(`actions.${i}.days`, 'Trvání (dní, lze 0.5)', 'num')}
          <label class="se-f"><span>Typ</span><select class="select" data-acttype="${i}"><option value="simple"${ty === 'simple' ? ' selected' : ''}>Jednoduchá akce</option><option value="choice"${ty === 'choice' ? ' selected' : ''}>Volba (jedna z možností)</option><option value="form"${ty === 'form' ? ' selected' : ''}>Formulář</option><option value="pick"${ty === 'pick' ? ' selected' : ''}>Výběr subjektu z katalogu</option></select></label></div>
        <div>${fld(`actions.${i}.repeat`, 'Lze opakovat', 'bool')}${fld(`actions.${i}.confirm`, 'Potvrzovací otázka (volitelné)')}${fld(`actions.${i}.need`, 'Vysvětlení, když není dostupná')}
          <button class="btn tiny" data-dup="${i}">Duplikovat</button> <button class="btn tiny danger" data-del="actions.${i}">Smazat akci</button></div></div>
        ${stageSel(`actions.${i}`, a, 'Dostupná ve fázích')}
        ${condUI(`actions.${i}.when`, 'Dostupná jen když…', true)}
        ${ty === 'choice' ? choiceUI(i) : ty === 'form' ? formUI(i) : ty === 'pick' ? pickUI(i) : ''}
        ${effUI(`actions.${i}`, { title: 'Po dokončení akce', end: true })}
        ${fbUI(i)}${reviewUI(i)}</details>`; }).join('')}
      <div class="se-addbar"><button class="btn" data-addact>+ Akce</button> <select class="select tiny" data-tpl><option value="">+ ze šablony (${H(pack.label)})…</option>${[...pack.actions, ...(pack === RQSimPacks.obecne ? [] : RQSimPacks.obecne.actions)].map((t, k) => `<option value="${k}">${H(t.label)}</option>`).join('')}</select></div>`;
  }
  // zpětná vazba hned po akci: seznam „když platí → text (+ důsledky)“, použije se první platná položka
  const TONES = [['ok', 'Správně (zelená)'], ['bad', 'Chyba (červená)'], ['critical', 'Kritická chyba'], ['info', 'Informace']];
  function fbUI(i) {
    const L = D.actions[i].feedback || [];
    return `<div class="se-sub"><h4>Zpětná vazba hned po akci ${L.length ? `<span class="fine">(${L.length})</span>` : ''}</h4>
      <p class="fine">Po dokončení akce se použije <b>první</b> položka, jejíž podmínka platí (bez podmínky = vždy, dejte ji na konec). Student uvidí text v okně „Zpětná vazba“ – nebo až v rozboru, pokud to tak nastavíte v Základu. Důsledky mohou být i sankce (ukazatel, zpráva, příznak, fáze, konec).</p>
      ${L.map((f, k) => `<div class="se-fb"><div class="se-cols"><label class="se-f"><span>Vyznění</span><select class="select" data-k="actions.${i}.feedback.${k}.tone">${TONES.map(([v, l]) => `<option value="${v}"${(f.tone || 'info') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
          <div style="text-align:right"><button class="btn tiny" data-mv="actions.${i}.feedback.${k}.-1">↑</button><button class="btn tiny" data-mv="actions.${i}.feedback.${k}.1">↓</button> <button class="btn tiny danger" data-del2="actions.${i}.feedback.${k}">Odebrat</button></div></div>
        ${fld(`actions.${i}.feedback.${k}.text`, 'Text pro studenta', 'area', 2)}
        ${condUI(`actions.${i}.feedback.${k}.when`, 'Jen když…', true)}
        <details><summary class="fine">Důsledky (sankce, body…)</summary>${effUI(`actions.${i}.feedback.${k}`, { title: 'Když se tato zpětná vazba použije', end: true })}</details></div>`).join('')}
      <button class="btn tiny" data-addfb="${i}">+ Zpětná vazba</button></div>`;
  }
  // odeslat k posouzení vyučujícím: verdikty (každý s vlastními důsledky), čas běží / stojí, náhradní verdikt
  function reviewUI(i) {
    const a = D.actions[i], r = a.review;
    if (!r) return `<div class="se-sub"><h4>Posouzení vyučujícím</h4><p class="fine">Výsledek akce může posoudit vyučující (např. text hlášení). Student mezitím čeká, verdikt dostane jako zprávu a každý verdikt může spustit jiné pokračování.</p><button class="btn tiny" data-addrev="${i}">+ Odeslat k posouzení vyučujícím</button></div>`;
    const V = r.verdicts || [];
    return `<div class="se-sub se-rev"><h4>Posouzení vyučujícím</h4>
      <div class="se-cols">${fld(`actions.${i}.review.prompt`, 'Pokyn pro vyučujícího (co posoudit)')}${fld(`actions.${i}.review.from`, 'Verdikt přijde od (např. „SÚKL“, „Ředitel“) – prázdné = Vyučující')}</div>
      <label class="se-f"><span>Čas během posuzování</span><select class="select" data-revhold="${i}"><option value="run"${r.hold ? '' : ' selected'}>Běží dál – student může pokračovat</option><option value="hold"${r.hold ? ' selected' : ''}>Stojí – úkony jsou zamčené, dokud vyučující nerozhodne</option></select></label>
      ${r.hold ? '' : `<div class="se-cols"><label class="se-f"><span>Když vyučující nerozhodne do (dní simulace) – prázdné = čeká se libovolně dlouho</span><input class="input" type="number" min="0" step="0.5" data-ty="num" data-k="actions.${i}.review.timeout_days" value="${H(r.timeout_days ?? '')}"></label>
        <label class="se-f"><span>…platí verdikt</span><select class="select" data-k="actions.${i}.review.timeout_verdict" data-re>${opt(V.map(v => ({ id: v.id, label: v.label })), r.timeout_verdict, '— vyberte —')}</select></label></div>`}
      ${V.map((v, k) => `<details class="se-card se-verdict"${openSet.has(`rev.${a.id}.${k}`) ? ' open' : ''} data-open-key="rev.${H(a.id)}.${k}"><summary><b>Verdikt: ${H(v.label || v.id)}</b>${v.retry ? ' <span class="fine">· student může akci opakovat</span>' : ''}</summary>
        <div class="se-cols">${fld(`actions.${i}.review.verdicts.${k}.label`, 'Název verdiktu (tlačítko vyučujícího)')}<div style="text-align:right;padding-top:18px"><button class="btn tiny danger" data-del2="actions.${i}.review.verdicts.${k}">Odebrat verdikt</button></div></div>
        ${fld(`actions.${i}.review.verdicts.${k}.text`, 'Zpráva studentovi (k ní se připojí komentář vyučujícího)', 'area', 2)}
        ${fld(`actions.${i}.review.verdicts.${k}.retry`, 'Vráceno k přepracování – akce půjde provést znovu', 'bool')}
        ${effUI(`actions.${i}.review.verdicts.${k}`, { title: 'Co verdikt spustí', end: true })}</details>`).join('')}
      <button class="btn tiny" data-addverdict="${i}">+ Verdikt</button> <button class="btn tiny danger" data-delrev="${i}">Zrušit posouzení</button>
      <p class="fine">Na verdikt navážete podmínkou „Posouzení vyučujícím“ (v událostech, akcích i hodnocení).</p></div>`;
  }
  function choiceUI(i) {
    const c = D.actions[i].choice;
    return `<div class="se-sub"><h4>Volba</h4>${fld(`actions.${i}.choice.prompt`, 'Otázka')}
      <p class="fine">Odpověď se ukládá jako „${H(c.var || D.actions[i].id)}“ – použijete ji v podmínkách (Odpověď / volba).</p>
      ${(c.options || []).map((o, k) => `<div class="se-opt">${fld(`actions.${i}.choice.options.${k}.label`, `Možnost ${k + 1}`)}<button class="btn tiny danger" data-del="actions.${i}.choice.options.${k}">×</button>
        <details><summary class="fine">Důsledky této možnosti</summary>${effUI(`actions.${i}.choice.options.${k}`, { title: 'Když student zvolí tuto možnost', end: true })}</details></div>`).join('')}
      <button class="btn tiny" data-addopt="${i}">+ Možnost</button></div>`;
  }
  function pickUI(i) {
    const pk = D.actions[i].pick, types = WORLD?.config?.subject_types || [], c = pk.correct || {}, mode = c.role ? 'role' : c.rel ? 'rel' : 'none';
    const kinds = (WORLD?.config?.relation_kinds || []).map(k => ({ id: k.id, label: k.label }));
    const cand = (WORLD?.subjects || []).filter(x => !pk.types?.length || pk.types.includes(x.type)).length;
    return `<div class="se-sub"><h4>Výběr subjektu</h4>${fld(`actions.${i}.pick.prompt`, 'Otázka (např. „Komu zadáte opravu pumpy {pumpa}?“)')}
      <div class="se-line"><span>Nabízet subjekty typu:</span><span class="se-checks" data-picktypes="${i}">${types.map(t => `<label><input type="checkbox" value="${H(t.id)}"${(pk.types || []).includes(t.id) ? ' checked' : ''}> ${H(t.label)}</label>`).join('')}</span><span class="fine">(${cand} v katalogu)</span></div>
      <label class="se-f"><span>Správně je, když vybraný subjekt…</span><select class="select" data-pickmode="${i}"><option value="none"${mode === 'none' ? ' selected' : ''}>— nehodnotí se (jen zaznamenat) —</option><option value="role"${mode === 'role' ? ' selected' : ''}>je obsazen v roli</option><option value="rel"${mode === 'rel' ? ' selected' : ''}>má vztah k roli (např. oprávněný servis k pumpě)</option></select></label>
      ${mode === 'role' ? `<label class="se-f"><span>Role</span><select class="select" data-k="actions.${i}.pick.correct.role" data-re>${opt(rolesL(), c.role, '— role —')}</select></label>` : ''}
      ${mode === 'rel' ? `<div class="se-cols"><label class="se-f"><span>Druh vztahu</span><select class="select" data-k="actions.${i}.pick.correct.rel.kind" data-re>${opt(kinds, c.rel.kind, 'jakýkoli')}</select></label><label class="se-f"><span>K roli</span><select class="select" data-k="actions.${i}.pick.correct.rel.to" data-re>${opt(rolesL(), c.rel.to, '— role —')}</select></label></div>` : ''}
      <p class="fine">Výsledek použijete v podmínkách: „Výběr subjektu“ – správný / špatný / nevybráno.</p></div>`;
  }

  function formUI(i) {
    const f = D.actions[i].form;
    return `<div class="se-sub"><h4>Formulář</h4>${fld(`actions.${i}.form.title`, 'Nadpis formuláře')}${fld(`actions.${i}.form.intro`, 'Úvodní text', 'area', 2)}
      ${(f.fields || []).map((x, k) => `<div class="se-field"><div class="se-cols3">${fld(`actions.${i}.form.fields.${k}.label`, `Pole ${k + 1}`)}
        <label class="se-f"><span>Typ</span><select class="select" data-k="actions.${i}.form.fields.${k}.type" data-re>${[['select', 'Výběr jedné možnosti'], ['checks', 'Zaškrtávací (více možností)'], ['text', 'Volný text']].map(([v, l]) => `<option value="${v}"${(x.type || 'text') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <div><button class="btn tiny danger" data-del="actions.${i}.form.fields.${k}">Smazat pole</button></div></div>
        ${x.type === 'select' || x.type === 'checks' ? `<div class="se-optlist">${(x.options || []).map((o, m) => `<span class="se-chip"><input class="input tiny" data-k="actions.${i}.form.fields.${k}.options.${m}.label" value="${H(o.label)}" style="width:260px"><button data-del2="actions.${i}.form.fields.${k}.options.${m}">×</button></span>`).join('')}<button class="btn tiny" data-addfopt="${i}.${k}">+ možnost</button></div>` : '<p class="fine">Volný text – v hodnocení lze testovat, zda obsahuje některé slovo.</p>'}</div>`).join('')}
      <button class="btn tiny" data-addfield="${i}">+ Pole</button></div>`;
  }
  function stageSel(p, x, label) {
    if (!stagesL().length) return '';
    const on = new Set(x.stages || []);
    return `<div class="se-line"><span>${H(label)}:</span><span class="se-checks" data-stg="${H(p)}">${stagesL().map(sg => `<label><input type="checkbox" value="${H(sg.id)}"${on.has(sg.id) ? ' checked' : ''}> ${H(sg.label)}</label>`).join('')}</span><span class="fine">${on.size ? '' : '(nic = ve všech fázích)'}</span></div>`;
  }
  const TRIG = { when: 'Jakmile platí podmínka', at: 'V daný den', window: 'Náhodně v časovém okně', after: 'Po jiném dění (řetězení)', manual: 'Ručně – pošle vyučující' };
  const trigOf = e => e.manual ? 'manual' : e.after ? 'after' : e.window_days ? 'window' : e.at_day != null ? 'at' : 'when';
  function tabEv() {
    const L = D.events || [];
    return `<p class="fine">Události přicházejí samy – podle času, podmínek nebo jako důsledek jiného dění. „Náhodně v okně“ dává každému studentovi jiný okamžik; „pravděpodobnost“ určuje, zda událost v průchodu vůbec nastane.</p>
      ${L.map((e, i) => { const tg = trigOf(e);
        return `<details class="se-card"${openSet.has('ev.' + e.id) ? ' open' : ''} data-open-key="ev.${H(e.id)}"><summary><b>${H(e.label || e.id)}</b> <span class="fine">${H(trigLabel(e))}${e.probability != null ? ` · ${Math.round(e.probability * 100)} %` : ''}</span>
          <span class="se-move"><button class="btn tiny" data-mv="events.${i}.-1">↑</button><button class="btn tiny" data-mv="events.${i}.1">↓</button></span></summary>
        <div class="se-cols"><div>${fld(`events.${i}.label`, 'Název (pro vás)')}
          <label class="se-f"><span>Spouštěč</span><select class="select" data-trig="${i}">${Object.entries(TRIG).map(([k, l]) => `<option value="${k}"${k === tg ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
          ${tg === 'at' ? fld(`events.${i}.at_day`, 'Den', 'num') : ''}
          ${tg === 'window' ? `<div class="se-cols"><label class="se-f"><span>Od dne</span><input class="input" type="number" step="any" data-ty="num" data-k="events.${i}.window_days.0" value="${H(e.window_days[0])}"></label><label class="se-f"><span>Do dne</span><input class="input" type="number" step="any" data-ty="num" data-k="events.${i}.window_days.1" value="${H(e.window_days[1])}"></label></div>` : ''}
          ${tg === 'after' ? afterUI(i, e) : ''}
          <label class="se-f"><span>Pravděpodobnost, že v průchodu nastane (%) – prázdné = vždy</span><input class="input" type="number" min="0" max="100" data-prob="${i}" value="${e.probability == null ? '' : Math.round(e.probability * 100)}"></label></div>
        <div><button class="btn tiny" data-dupev="${i}">Duplikovat</button> <button class="btn tiny danger" data-del="events.${i}">Smazat událost</button></div></div>
        ${stageSel(`events.${i}`, e, 'Může nastat ve fázích')}
        ${tg === 'manual' ? '<p class="fine">Vyučující ji pošle ze stránky „Posuzování a zásahy“ jednomu, více nebo všem studentům (ve zkušebním průchodu tlačítkem v liště). Může k ní připsat poznámku.</p>' : condUI(`events.${i}.when`, tg === 'when' ? 'Nastane, jakmile…' : 'Nastane jen když v tu chvíli platí…', tg !== 'when')}
        ${effUI(`events.${i}`, { title: 'Co se stane', end: true })}
        ${tg !== 'when' && tg !== 'manual' && e.when ? (e.else ? effUI(`events.${i}.else`, { title: 'Jinak (podmínka neplatí)', end: true }) + `<button class="btn tiny" data-del="events.${i}.else">Odebrat větev „jinak“</button>` : `<button class="btn tiny" data-addelse="${i}">+ Větev „jinak“</button>`) : ''}</details>`; }).join('')}
      <button class="btn" data-addev>+ Událost</button>`;
  }
  function afterUI(i, e) {
    const k = e.after, kind = k.action != null ? 'action' : k.event != null ? 'event' : 'flag', range = !!k.days_range;
    return `<div class="se-sub"><label class="se-f"><span>Po čem</span><select class="select" data-afterkind="${i}">${[['action', 'Po dokončení akce'], ['event', 'Po události'], ['flag', 'Po nastavení příznaku']].map(([v, l]) => `<option value="${v}"${v === kind ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      ${kind === 'action' ? `<label class="se-f"><span>Akce</span><select class="select" data-k="events.${i}.after.action">${opt(acts(), k.action, '— akce —')}</select></label>`
        : kind === 'event' ? `<label class="se-f"><span>Událost</span><select class="select" data-k="events.${i}.after.event">${opt(evs().filter(x => x.id !== e.id), k.event, '— událost —')}</select></label>`
        : `<label class="se-f"><span>Příznak</span><input class="input" list="seFlags" data-k="events.${i}.after.flag" value="${H(k.flag)}"></label>`}
      <label class="se-f se-bool"><input type="checkbox" data-afterrange="${i}"${range ? ' checked' : ''}> Zpoždění náhodně v rozmezí</label>
      ${range ? `<div class="se-cols"><label class="se-f"><span>Za (od) dní</span><input class="input" type="number" step="any" data-ty="num" data-k="events.${i}.after.days_range.0" value="${H(k.days_range[0])}"></label><label class="se-f"><span>do dní</span><input class="input" type="number" step="any" data-ty="num" data-k="events.${i}.after.days_range.1" value="${H(k.days_range[1])}"></label></div>`
        : fld(`events.${i}.after.days`, 'Za kolik dní', 'num')}</div>`;
  }
  function trigLabel(e) {
    if (e.manual) return 'ručně – pošle vyučující';
    if (e.window_days) return `náhodně ${e.window_days[0]}.–${e.window_days[1]}. den`;
    if (e.at_day != null) return `${e.at_day}. den`;
    if (e.after) { const k = e.after, what = k.action ? acts().find(a => a.id === k.action)?.label : k.event ? evs().find(x => x.id === k.event)?.label : k.flag; return `${k.days_range ? k.days_range.join('–') : k.days || 0} d po: ${what || '?'}`; }
    return 'když platí podmínka';
  }
  function tabRule() {
    const L = D.rules || [], O = D.outcomes || [], sug = refSuggestions();
    return `<datalist id="seRefs">${sug.map(x => `<option value="${H(x)}">`).join('')}</datalist>
      <p class="fine">Pravidla se vyhodnotí na konci; výsledek = vážený podíl splněných. „Hodnotit jen když“ – pravidlo se použije jen v průchodech, kde dává smysl (např. jen pokud nastala druhá příhoda).</p>
      ${L.map((r, i) => `<details class="se-card"${openSet.has('rule.' + i) ? ' open' : ''} data-open-key="rule.${i}"><summary><b>${H(r.label || '(bez názvu)')}</b> <span class="fine">váha ${r.weight ?? 1}</span>
          <span class="se-move"><button class="btn tiny" data-mv="rules.${i}.-1">↑</button><button class="btn tiny" data-mv="rules.${i}.1">↓</button></span></summary>
        <div class="se-cols"><div>${fld(`rules.${i}.label`, 'Co se hodnotí (text pro studenta)')}${fld(`rules.${i}.weight`, 'Váha (výchozí 1)', 'num')}</div>
        <div><button class="btn tiny danger" data-del="rules.${i}">Smazat pravidlo</button></div></div>
        ${condUI(`rules.${i}.ok`, 'Splněno, když…', false)}
        ${condUI(`rules.${i}.only_if`, 'Hodnotit jen když…', true)}
        <div class="se-cols">${fld(`rules.${i}.good`, 'Vysvětlení, když splněno', 'area', 3)}${fld(`rules.${i}.bad`, 'Vysvětlení, když nesplněno', 'area', 3)}</div>
        <div class="se-line"><span>Odkazy na předpisy:</span>${(r.refs || []).map((x, k) => `<span class="se-chip">${H(x.replace('|', ' – '))}<button data-del2="rules.${i}.refs.${k}">×</button></span>`).join('')}
          <input class="input tiny" list="seRefs" data-addref="${i}" placeholder="např. MDR|Článek 87 (Enter)" style="width:240px"></div></details>`).join('')}
      <button class="btn" data-addrule>+ Pravidlo</button>
      <h3>Výsledné hodnocení</h3><table class="se-tbl"><tr><th>Od %</th><th>Označení</th><th>Text</th><th></th></tr>
      ${O.map((o, i) => `<tr><td><input class="input" type="number" data-ty="num" data-k="outcomes.${i}.min" value="${H(o.min)}" style="width:70px"></td><td><input class="input" data-k="outcomes.${i}.label" value="${H(o.label)}"></td><td><input class="input" data-k="outcomes.${i}.text" value="${H(o.text)}"></td><td><button class="btn tiny danger" data-del="outcomes.${i}">×</button></td></tr>`).join('')}</table>
      <button class="btn tiny" data-addout>+ Hranice</button>`;
  }
  function tabTime() {
    const L = D.events || [], max = D.max_day || Math.max(10, ...L.map(e => e.window_days ? e.window_days[1] : e.at_day || 0)) + 1;
    const x = d => Math.max(0, Math.min(100, d / max * 100));
    const deadlines = []; const walk = (o, lab) => { if (!o || typeof o !== 'object') return; if (o.done_by) deadlines.push({ d: o.done_by.day_lte, l: lab }); if (o.started_by) deadlines.push({ d: o.started_by.day_lte, l: lab }); Object.values(o).forEach(v => walk(v, lab)); };
    (D.rules || []).forEach(r => walk(r.ok, r.label));
    const ticks = []; for (let d = 0; d <= max; d += max > 30 ? 5 : max > 12 ? 2 : 1) ticks.push(d);
    const tm = D.time || {};
    return `<p class="fine">Přehled, kdy mohou nastat události (pruh = náhodné okno, tečka = pevný den) a lhůty z pravidel hodnocení. Události spouštěné podmínkou nebo po jiném dění jsou uvedeny pod osou.</p>
      ${tm.mode === 'live' && tm.prep_minutes ? `<p class="fine">Před dnem 0: příprava ${tm.prep_minutes} min (hodiny stojí).</p>` : ''}
      <div class="se-tl"><div class="se-tl-axis">${ticks.map(d => `<span style="left:${x(d)}%">${d}</span>`).join('')}</div>
      ${L.filter(e => e.at_day != null || e.window_days).map(e => `<div class="se-tl-row"><span class="se-tl-l">${H(e.label || e.id)}${e.probability != null ? ` (${Math.round(e.probability * 100)} %)` : ''}${e.when ? ' *' : ''}</span><div class="se-tl-track">${e.window_days ? `<i class="win" style="left:${x(e.window_days[0])}%;width:${Math.max(1, x(e.window_days[1]) - x(e.window_days[0]))}%"></i>` : `<i class="pt" style="left:${x(e.at_day)}%"></i>`}</div></div>`).join('')}
      ${deadlines.map(dl => `<div class="se-tl-row dl"><span class="se-tl-l">Lhůta: ${H(dl.l)}</span><div class="se-tl-track"><i class="pt dl" style="left:${x(dl.d)}%"></i></div></div>`).join('')}
      ${D.max_day ? `<div class="se-tl-row"><span class="se-tl-l">Konec simulace</span><div class="se-tl-track"><i class="pt end" style="left:${x(D.max_day)}%"></i></div></div>` : ''}</div>
      <p class="fine">* událost má podmínku v okamžiku spuštění – nemusí nastat.</p>
      <ul class="se-other">${L.filter(e => !(e.at_day != null || e.window_days)).map(e => `<li><b>${H(e.label || e.id)}</b> – ${H(trigLabel(e))}</li>`).join('')}</ul>`;
  }

  // ---------- Pohled studenta (panely) ----------
  const PANEL = { dashboard: 'Přehled', cases: 'Případy', products: 'Produkty a dodávky (výrobce)', requests: 'Požadavky (objednávky)', staff: 'Personál a instruktáže', metrology: 'Metrologie', radiation: 'Ionizující záření', mail: 'Pošta a události', journal: 'Deník', sent: 'Odeslané', docs: 'Dokumentace (podklady)', spis: 'Spis (údaje o rolích)', evidence: 'Evidence ZP subjektu', directory: 'Adresář subjektů', text: 'Text / podklady' };
  const MODES = [['visible', 'Viditelné'], ['request', 'Na vyžádání'], ['student', 'Určí student']];
  const curArea = () => window.RQSimAreas ? RQSimAreas.area(D.module) : null;
  const inherits = () => !(D.ui && Array.isArray(D.ui.panels) && D.ui.panels.length && D.ui.inherit !== true);
  // nastavení jednoho panelu; base = cesta v definici (ui.panels.N nebo ui.cfg.ID), p = panel (u zděděného sloučený s nastavením scénáře)
  function panelCfg(base, p, inherited) {
    const types = WORLD?.config?.subject_types || [];
    const unitF = [{ id: 'inv', label: 'Inventární číslo' }, { id: 'sn', label: 'Výrobní číslo' }, ...kindFields('unit').filter(f => !['sn', 'inv', 'name'].includes(f.id))];
    const subjF = kindFields('subject').filter(f => f.id !== 'name');
    const checks = (key, list, on) => `<span class="se-checks" data-uichk="${H(key)}">${list.map(f => `<label><input type="checkbox" value="${H(f.id)}"${(on || []).includes(f.id) ? ' checked' : ''}> ${H(f.label)}</label>`).join('')}</span>`;
    if (p.type === 'text') return fld(`${base}.body`, 'Text (lze značky {role.pole})', 'area', 6);
    if (p.type === 'metrology') return `<label class="se-f se-bool"><input type="checkbox" data-k="${base}.show_class" data-ty="bool" data-re${p.show_class ? ' checked' : ''}> Ukazovat sloupec „Stanovené“ (jinak to student musí určit sám)</label>`;
    if (p.type === 'products') return `<label class="se-f"><span>Přehled dodávek odkrýt až po akci (prázdné = hned)</span><select class="select" data-k="${base}.requires" data-re>${opt(acts(), p.requires, '— hned —')}</select></label>
      ${inherited ? '' : `<label class="se-f"><span>Výrobce (role)</span><select class="select" data-k="${base}.role" data-re>${opt((D.roles || []).filter(r => r.kind === 'subject').map(r => ({ id: r.id, label: r.label || r.id })), p.role, '— organizace z prostředí —')}</select></label>`}`;
    if (p.type === 'evidence') return `<label class="se-f"><span>Evidence kterého subjektu (role)${inherited ? ' – prázdné = podle oblasti' : ''}</span><select class="select" data-k="${base}.role" data-re>${opt((D.roles || []).filter(r => r.kind === 'subject').map(r => ({ id: r.id, label: r.label || r.id })), p.role, inherited ? '— podle oblasti —' : '— role —')}</select></label>
      ${inherited ? '' : `${fld(`${base}.intro`, 'Úvodní věta (volitelné)')}<div class="se-line"><span>Sloupce:</span>${checks(`${base}.fields`, unitF, p.fields)}</div>`}`;
    if (p.type === 'directory') return inherited ? '' : `<div class="se-line"><span>Typy subjektů:</span>${checks(`${base}.types`, types, p.types)}</div><div class="se-line"><span>Sloupce:</span>${checks(`${base}.fields`, subjF, p.fields)}</div>`;
    if (p.type === 'spis') { const R = get(`${base}.roles`) || [];
      return `${R.map((r, k) => `<div class="se-sub"><h4>${H((D.roles || []).find(x => x.id === r.role)?.label || r.role)} <span class="fine">{${H(r.role)}}</span> <button class="btn tiny danger" data-del="${base}.roles.${k}">×</button></h4>
        <table class="se-tbl"><tr><th>Údaj</th><th>Režim</th><th>Vyžádání: dní / od koho · tolerance</th><th>Popisek pro studenta (volitelné)</th><th></th></tr>
        ${(r.fields || []).map((f, m) => { const b = `${base}.roles.${k}.fields.${m}`, fd = roleFields(r.role).find(x => x.id === f.id);
          return `<tr><td>${H(fd?.label || f.id)}</td><td><select class="select tiny" data-k="${b}.mode" data-re>${MODES.map(([v, l]) => `<option value="${v}"${f.mode === v ? ' selected' : ''}>${l}</option>`).join('')}</select></td>
            <td>${f.mode === 'request' ? `<input class="input tiny" type="number" step="0.25" data-ty="num" data-k="${b}.days" value="${H(f.days ?? '')}" style="width:70px"> <input class="input tiny" data-k="${b}.from" value="${H(f.from || '')}" placeholder="např. AMS" style="width:110px">` : f.mode === 'student' && fd?.type === 'number' ? `tolerance <input class="input tiny" type="number" step="any" data-ty="num" data-k="${b}.tol" value="${H(f.tol ?? '')}" style="width:70px">` : ''}</td>
            <td><input class="input tiny" data-k="${b}.label" value="${H(f.label || '')}" placeholder="${H(fd?.label || '')}"></td><td><button class="btn tiny danger" data-del="${b}">×</button></td></tr>`; }).join('')}</table>
        <select class="select tiny" data-uiaddf="${base}.roles.${k}">${opt(roleFields(r.role).filter(f => !(r.fields || []).some(x => x.id === f.id)), '', '+ údaj…')}</select></div>`).join('')}
      <select class="select tiny" data-uiaddrole="${base}">${opt((D.roles || []).filter(r => !R.some(x => x.role === r.id)).map(r => ({ id: r.id, label: r.label || r.id })), '', '+ role do spisu…')}</select>`; }
    return '';
  }
  function tabUi() {
    if (!WORLD) return '<p class="fine">Načítám katalog…</p>';
    const A = curArea(), env = A?.environment || {}, inh = inherits(), P = (D.ui && D.ui.panels) || [];
    const warn = []; if (inh && env.org_role && !(D.roles || []).some(r => r.id === env.org_role)) warn.push(`Prostředí oblasti čeká roli se značkou {${env.org_role}} (organizace v hlavičce) – přidejte ji v záložce Role a svět.`);
    if (inh) (env.panels || []).filter(p => p.type === 'evidence').forEach(p => { const r = D.ui?.cfg?.[p.id]?.role || p.role; if (r && !(D.roles || []).some(x => x.id === r)) warn.push(`Záložka „${p.label}“ ukazuje evidenci role {${r}}, kterou scénář nemá.`); });
    return `<p class="fine">Co student v simulaci uvidí. Scénář buď převezme <b>prostředí oblasti</b> (doporučeno – stejné pro všechny scénáře oblasti, nastavuje se v Simulace → oblast → Prostředí pro studenty) a jen doplní obsah, nebo má <b>vlastní rozvržení</b>. Výsledek zkontrolujte v záložce Náhled.</p>
      <div class="se-line"><label><input type="radio" name="seUiMode" value="inherit"${inh ? ' checked' : ''}> Prostředí oblasti${A ? ` „${H(A.title)}“` : ''}</label> <label><input type="radio" name="seUiMode" value="own"${inh ? '' : ' checked'}> Vlastní rozvržení</label></div>
      ${warn.length ? `<ul class="warn">${warn.map(x => `<li>${H(x)}</li>`).join('')}</ul>` : ''}
      ${inh ? `${(env.panels || []).length ? '' : '<p class="fine">Oblast nemá žádné záložky – student uvidí klasický pohled (pošta, zpráva, úkony).</p>'}
        ${(env.panels || []).map(p => { const base = `ui.cfg.${p.id}`, mp = { ...p, ...(get(base) || {}) }, body = panelCfg(base, mp, true);
          return `<details class="se-card"${openSet.has('uic.' + p.id) ? ' open' : ''} data-open-key="uic.${H(p.id)}"><summary><b>${H(p.label || PANEL[p.type])}</b> <span class="fine">${H(PANEL[p.type] || p.type)}${mp.hidden ? ' · <b>v tomto scénáři skrytá</b>' : body ? ' · scénář doplňuje' : ''}</span></summary>
            <label class="se-f se-bool"><input type="checkbox" data-k="${base}.hidden" data-ty="bool" data-re${mp.hidden ? ' checked' : ''}> Skrýt tuto záložku v tomto scénáři</label>
            ${mp.hidden ? '' : body || '<p class="fine">Obsah plní automaticky simulace a katalog (zprávy, deník, evidence…).</p>'}</details>`; }).join('')}`
      : `${P.map((p, i) => `<details class="se-card"${openSet.has('ui.' + i) ? ' open' : ''} data-open-key="ui.${i}"><summary><b>${H(p.label || PANEL[p.type])}</b> <span class="fine">${H(PANEL[p.type] || p.type)}</span>
          <span class="se-move"><button class="btn tiny" data-mv="ui.panels.${i}.-1">↑</button><button class="btn tiny" data-mv="ui.panels.${i}.1">↓</button></span></summary>
          ${fld(`ui.panels.${i}.label`, 'Název záložky')}${panelCfg(`ui.panels.${i}`, p, false)}
          <p><button class="btn tiny danger" data-del="ui.panels.${i}">Odebrat panel</button></p></details>`).join('')}
        <div class="se-addbar"><select class="select" data-uiadd><option value="">+ Panel…</option>${Object.entries(PANEL).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>`}`;
  }
  function bindUi(el) {
    el.querySelectorAll('input[name=seUiMode]').forEach(r => r.onchange = () => {
      if (r.value === 'own') { const env = curArea()?.environment || {}; D.ui = { ...(D.ui || {}), panels: (env.panels || []).map(p => ({ ...p, ...(D.ui?.cfg?.[p.id] || {}) })) }; if (!D.ui.panels.length) D.ui.panels = [{ id: 'udalosti', type: 'mail', label: 'Pošta' }]; delete D.ui.inherit; }
      else { const cfg = {}; (D.ui?.panels || []).forEach(p => { if (p.id && ['spis', 'evidence', 'text'].includes(p.type)) cfg[p.id] = p.type === 'spis' ? { roles: p.roles || [] } : p.type === 'text' ? { body: p.body } : { role: p.role }; }); D.ui = { cfg }; }
      touch(true); });
    el.querySelector('[data-uiadd]')?.addEventListener('change', e => { const t = e.target.value; if (!t) return; const P = ((D.ui = D.ui || {}).panels = D.ui.panels || []); let id = t, n = 2; while (P.some(p => p.id === id)) id = t + n++; P.push({ id, type: t, label: PANEL[t].split(' ')[0], ...(t === 'spis' ? { roles: [] } : {}) }); openSet.add('ui.' + (P.length - 1)); touch(true); });
    el.querySelectorAll('[data-uichk]').forEach(box => box.querySelectorAll('input').forEach(cb => cb.onchange = () => { const v = [...box.querySelectorAll('input:checked')].map(x => x.value); set(box.dataset.uichk, v.length ? v : undefined); touch(false); }));
    el.querySelectorAll('[data-uiaddrole]').forEach(sl => sl.onchange = () => { if (!sl.value) return; const base = sl.dataset.uiaddrole, R = get(base + '.roles') || []; R.push({ role: sl.value, fields: [{ id: 'name', mode: 'visible' }] }); set(base + '.roles', R); touch(true); });
    el.querySelectorAll('[data-uiaddf]').forEach(sl => sl.onchange = () => { if (!sl.value) return; const r = get(sl.dataset.uiaddf); (r.fields = r.fields || []).push({ id: sl.value, mode: 'visible' }); touch(true); });
  }
  // ---------- Náhled pro studenta (neuložený stav editoru) ----------
  let PV = { seed: 1, days: 3, o: { view: 0, open: null } };
  function tabPv() { return `<div class="sa-pvbar"><label>Ukázka obsazení č. <input class="input tiny" type="number" min="1" data-pvseed value="${PV.seed}" style="width:70px"></label>
      <label>Stav po <input class="input tiny" type="number" min="0" step="0.5" data-pvdays value="${PV.days}" style="width:70px"> dnech</label>
      <span class="fine">Náhled ukazuje i neuložené změny. Úkony v něm nejdou provést – celý průchod vyzkoušíte v záložce ▶ Vyzkoušet.</span></div><div id="sePv"></div>`; }
  function bindPv(el) {
    const box = el.querySelector('#sePv'); if (!box) return;
    if (!WORLD) { box.innerHTML = '<p class="fine">Načítám katalog…</p>'; return; }
    try { const def = withWorld(); RQSimPreview.draw(box, def, curArea(), RQSimPreview.sample(def, PV.seed, PV.days), PV.o); } catch (e) { box.innerHTML = `<div class="notice">Náhled se nepodařilo připravit: ${H(e.message)}</div>`; }
    el.querySelector('[data-pvseed]').onchange = e => { PV.seed = Math.max(1, +e.target.value || 1); render(); };
    el.querySelector('[data-pvdays]').onchange = e => { PV.days = Math.max(0, +e.target.value || 0); PV.o.open = null; render(); };
  }

  // ---------- Vyzkoušet: celý průchod jako student, přímo ve Studiu (neukládá se) ----------
  let TRY = { player: null, st: null, sig: '', seed: 1 };
  function tabTry() { return `<p class="fine se-trynote">Průchod jako student – s <b>neuloženými</b> změnami, nic se neukládá a do výsledků se nepočítá. V liště je posun času, klíč (správné odpovědi a průběžné hodnocení) a ukončení s rozborem. Když scénář mezitím upravíte, průchod začne znovu.</p><div id="seTry"></div>`; }
  function tryStop() { if (TRY.player) { TRY.st = TRY.player.st; TRY.player.destroy(); TRY.player = null; } }
  function bindTry(el) {
    const bx = el.querySelector('#seTry'); if (!bx) return;
    if (!WORLD) { bx.innerHTML = '<p class="fine">Načítám katalog…</p>'; return; }
    const def = clone(withWorld()), sig = JSON.stringify(D), a = curArea();
    if (sig !== TRY.sig) { TRY.st = null; TRY.sig = sig; }
    try {
      TRY.player = RQSimPlayer.mount(bx, { def, area: a, title: D.title, status: sc ? sc.status : 'draft', moduleLabel: a ? a.title : (D.module || ''), st: TRY.st, seed: TRY.seed,
        tools: true, sandbox: true, toast: (m, e) => toast(m, e), restartConfirm: 'Začít zkušební průchod znovu?', back: '' });
    } catch (e) { bx.innerHTML = `<div class="notice">Průchod se nepodařilo spustit: ${H(e.message)}</div>`; }
  }

  // ---------- Případy ----------
  const CF_TYPES = [['number', 'Číslo'], ['select', 'Výběr z možností'], ['text', 'Text'], ['date', 'Datum'], ['bool', 'Ano / ne']];
  function tabCases() {
    const L = D.cases || [];
    return `<p class="fine">Případy jsou „spisy“, které student vidí v záložce Případy (pokud ji prostředí má): název, souhrn, související zprávy a údaje, které musí <b>určit sám</b> (např. den, kdy se výrobce o příhodě dozvěděl; dotčená verze; počet dotčených kusů). Správnou hodnotu zadáte zde – na určení studenta pak stavíte podmínky a hodnocení („Určení studentem“). Případ se může otevřít až později (např. po události).</p>
      ${L.map((c, i) => `<details class="se-card"${openSet.has('case.' + i) ? ' open' : ''} data-open-key="case.${i}"><summary><b>${H(c.title || c.id)}</b> <span class="fine">${(c.fields || []).length} údajů k určení${c.when ? ' · otevře se podmínkou' : ' · od začátku'}</span>
          <span class="se-move"><button class="btn tiny" data-mv="cases.${i}.-1">↑</button><button class="btn tiny" data-mv="cases.${i}.1">↓</button></span></summary>
        <div class="se-cols">${fld(`cases.${i}.title`, 'Název případu (lze značky {role.pole})')}<div class="fine" style="padding-top:22px">ID ${H(c.id)}</div></div>
        ${fld(`cases.${i}.summary`, 'Souhrn pro studenta', 'area', 2)}
        <div class="se-line"><span>Související zprávy:</span>${(c.messages || []).map((m, k) => `<span class="se-chip">${H(D.messages?.[m]?.subject || m)}<button data-del2="cases.${i}.messages.${k}">×</button></span>`).join('')}
          <select class="select tiny" data-casemsg="${i}">${opt(msgs().filter(m => !(c.messages || []).includes(m.id)), '', '+ zpráva…')}</select></div>
        ${condUI(`cases.${i}.when`, 'Případ se otevře, až…', true)}
        <div class="se-sub"><h4>Údaje, které určuje student</h4><table class="se-tbl"><tr><th>Otázka / údaj</th><th>Typ</th><th>Možnosti (u výběru, čárkou)</th><th>Správná hodnota</th><th>Tolerance</th><th></th></tr>
          ${(c.fields || []).map((f, k) => { const b = `cases.${i}.fields.${k}`, ev = f.correct && typeof f.correct === 'object' && f.correct.event_day;
            return `<tr><td><input class="input" data-k="${b}.label" value="${H(f.label)}"></td>
              <td><select class="select tiny" data-k="${b}.type" data-re>${CF_TYPES.map(([v, l]) => `<option value="${v}"${(f.type || 'text') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></td>
              <td>${f.type === 'select' ? `<input class="input tiny" data-cfopts="${b}" value="${H((f.options || []).join(', '))}">` : ''}</td>
              <td>${f.type === 'number' ? `<select class="select tiny" data-cfmode="${b}"><option value="val"${ev ? '' : ' selected'}>hodnota</option><option value="ev"${ev ? ' selected' : ''}>den události</option></select>
                  ${ev ? `<select class="select tiny" data-k="${b}.correct.event_day" data-re>${opt(evs(), f.correct.event_day, '— událost —')}</select>` : `<input class="input tiny" type="number" step="any" data-cfval="${b}" data-cft="number" value="${H(f.correct ?? '')}" style="width:90px">`}`
                : f.type === 'select' ? `<select class="select tiny" data-cfval="${b}" data-cft="select">${opt((f.options || []).map(o => ({ id: o, label: o })), f.correct, '—')}</select>`
                : f.type === 'bool' ? `<select class="select tiny" data-cfval="${b}" data-cft="bool"><option value="true"${f.correct === true ? ' selected' : ''}>ano</option><option value="false"${f.correct === false ? ' selected' : ''}>ne</option></select>`
                : `<input class="input tiny" ${f.type === 'date' ? 'type="date"' : ''} data-cfval="${b}" data-cft="text" value="${H(f.correct ?? '')}">`}</td>
              <td>${f.type === 'number' ? `<input class="input tiny" type="number" step="any" data-ty="num" data-k="${b}.tol" value="${H(f.tol ?? '')}" style="width:70px">` : ''}</td>
              <td><button class="btn tiny danger" data-del="${b}">×</button></td></tr>`; }).join('')}</table>
          <button class="btn tiny" data-caseaddf="${i}">+ údaj</button></div>
        <p><button class="btn tiny danger" data-del="cases.${i}">Smazat případ</button></p></details>`).join('')}
      <button class="btn" data-addcase>+ Případ</button>`;
  }
  function bindCases(el) {
    el.querySelector('[data-addcase]')?.addEventListener('click', () => { D.cases = D.cases || []; const id = uid('c', new Set(D.cases.map(c => c.id))); D.cases.push({ id, title: 'Nový případ', summary: '', messages: [], fields: [] }); openSet.add('case.' + (D.cases.length - 1)); touch(true); });
    el.querySelectorAll('[data-casemsg]').forEach(sl => sl.onchange = () => { if (!sl.value) return; const c = D.cases[+sl.dataset.casemsg]; (c.messages = c.messages || []).push(sl.value); touch(true); });
    el.querySelectorAll('[data-caseaddf]').forEach(b => b.onclick = () => { const c = D.cases[+b.dataset.caseaddf]; c.fields = c.fields || []; c.fields.push({ id: uid('u', new Set(c.fields.map(f => f.id))), label: 'Nový údaj', type: 'number', correct: 0 }); touch(true); });
    el.querySelectorAll('[data-cfopts]').forEach(inp => inp.onchange = () => { set(inp.dataset.cfopts + '.options', inp.value.split(',').map(x => x.trim()).filter(Boolean)); touch(true); });
    el.querySelectorAll('[data-cfval]').forEach(inp => inp.onchange = () => { const t = inp.dataset.cft; set(inp.dataset.cfval + '.correct', t === 'number' ? (inp.value === '' ? '' : +inp.value) : t === 'bool' ? inp.value === 'true' : inp.value); touch(false); });
    el.querySelectorAll('[data-cfmode]').forEach(sl => sl.onchange = () => { set(sl.dataset.cfmode + '.correct', sl.value === 'ev' ? { event_day: evs()[0]?.id || '' } : 0); touch(true); });
  }

  // ---------- Role a svět ----------
  const PATHS = { unit: [['model', 'výrobek'], ['product', 'druh produktu'], ['holder', 'držitel (subjekt)'], ['manufacturer', 'výrobce']], model: [['product', 'druh produktu'], ['manufacturer', 'výrobce']] };
  const pathKind = p => ({ model: 'model', product: 'product', holder: 'subject', manufacturer: 'subject' })[p];
  const entName = (kind, id) => { const m = WORLD ? RQSim.merged(WORLD, kind, id) : null; return m ? (kind === 'unit' ? `${m.name} – ${m.drzitel || '?'}` : m.name) : id; };
  const entList = kind => WORLD ? ({ subject: WORLD.subjects, product: WORLD.products, model: WORLD.models, unit: WORLD.units }[kind] || []).map(x => ({ id: x.id, label: entName(kind, x.id) })) : [];
  function sampleCast(seed, upto) {
    const st = { seed, cast: {}, log: [], t: 0 }, def = { ...withWorld(), roles: upto != null ? (D.roles || []).slice(0, upto) : D.roles };
    try { RQSim.cast(def, st); } catch { } return st;
  }
  function tabRoles() {
    const L = D.roles || [], types = WORLD?.config?.subject_types || [];
    if (!WORLD) return '<p class="fine">Načítám katalog…</p>';
    const sample = sampleCast(+(D._seed || 1));
    return `<p class="fine">Role propojují scénář s katalogem (Simulace → Subjekty a Produkty). Každá role se při startu průchodu obsadí: <b>pevně</b> konkrétní položkou, <b>náhodně</b> z položek, které splní podmínky (každý student dostane jiný případ), nebo <b>odvozeně</b> z jiné role (např. výrobek a výrobce daného kusu). V textech pak pište značky jako <code>{kus.sn}</code> nebo <code>{nemocnice}</code>; v podmínkách a efektech použijete „Údaj ve světě“ a „Vztah ve světě“.</p>
      ${L.map((r, i) => { const mode = r.fixed ? 'fixed' : r.from ? 'from' : 'random', prev = L.slice(0, i), cand = mode === 'random' ? RQSim.candidates(withWorld(), sampleCast(1, i), r) : [];
        return `<details class="se-card"${openSet.has('role.' + i) ? ' open' : ''} data-open-key="role.${i}"><summary><b>${H(r.label || r.id)}</b> <span class="fine">{${H(r.id)}} · ${H(KIND[r.kind] || r.kind)} · ${mode === 'fixed' ? 'pevně: ' + H(entName(r.kind, r.fixed)) : mode === 'from' ? `z role ${H(r.from.role)}` : `náhodně z ${cand.length}`} · ukázka: ${H(sample.cast[r.id] ? entName(r.kind, sample.cast[r.id]) : '—')}</span>
          <span class="se-move"><button class="btn tiny" data-mv="roles.${i}.-1">↑</button><button class="btn tiny" data-mv="roles.${i}.1">↓</button></span></summary>
        <div class="se-cols3">${fld(`roles.${i}.label`, 'Název role (pro vás)')}
          <label class="se-f"><span>Značka (id, bez diakritiky)</span><input class="input" data-roleid="${i}" value="${H(r.id)}"></label>
          <label class="se-f"><span>Druh</span><select class="select" data-rkind="${i}">${Object.entries(KIND).map(([k, l]) => `<option value="${k}"${k === r.kind ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
        <label class="se-f"><span>Obsazení</span><select class="select" data-rmode="${i}"><option value="random"${mode === 'random' ? ' selected' : ''}>Náhodně z vyhovujících</option><option value="fixed"${mode === 'fixed' ? ' selected' : ''}>Pevně</option>${prev.some(p => PATHS[p.kind]) || r.from ? `<option value="from"${mode === 'from' ? ' selected' : ''}>Odvozeně z jiné role</option>` : ''}</select></label>
        ${mode === 'fixed' ? `<label class="se-f"><span>Položka z katalogu</span><select class="select" data-k="roles.${i}.fixed" data-re>${opt(entList(r.kind), r.fixed, '— vyberte —')}</select></label>` : ''}
        ${mode === 'from' ? `<div class="se-cols"><label class="se-f"><span>Z role</span><select class="select" data-rfrom="${i}">${opt(prev.filter(p => PATHS[p.kind]).map(p => ({ id: p.id, label: p.label || p.id })), r.from.role, '— role —')}</select></label>
          <label class="se-f"><span>Co z ní</span><select class="select" data-rpath="${i}">${opt((PATHS[prev.find(p => p.id === r.from.role)?.kind] || []).map(([id, label]) => ({ id, label })), r.from.path, '—')}</select></label></div>` : ''}
        ${mode === 'random' ? `<div class="se-sub"><h4>Podmínky výběru</h4>
          ${r.kind === 'subject' ? `<div class="se-line"><span>Typ subjektu:</span><span class="se-checks" data-rtypes="${i}">${types.map(t => `<label><input type="checkbox" value="${H(t.id)}"${(r.filter?.types || []).includes(t.id) ? ' checked' : ''}> ${H(t.label)}</label>`).join('')}</span></div>` : ''}
          ${prev.length && r.kind !== 'subject' ? `<label class="se-f"><span>Patří k roli (kus u subjektu, výrobek výrobce / druhu, kus výrobku)</span><select class="select" data-k="roles.${i}.filter.of" data-re>${opt(prev.map(p => ({ id: p.id, label: `${p.label || p.id} (${KIND[p.kind]})` })), r.filter?.of, '— nezáleží —')}</select></label>` : ''}
          ${(r.filter?.where || []).map((w, k) => { const fd = kindFields(r.kind, r.filter?.types).find(f => f.id === w.field), op = w.empty ? 'empty' : 'gte' in w ? 'gte' : 'lte' in w ? 'lte' : 'eq' in w ? 'eq' : 'set';
            return `<div class="se-row" data-where="${i}.${k}"><span class="se-rt">Údaj</span><select class="select tiny" data-w="field">${opt(kindFields(r.kind, r.filter?.types), w.field, '— údaj —')}</select>
              <select class="select tiny" data-w="op">${[['eq', 'je'], ['gte', '≥'], ['lte', '≤'], ['set', 'je vyplněno / ano'], ['empty', 'není vyplněno / ne']].map(([k2, l]) => `<option value="${k2}"${k2 === op ? ' selected' : ''}>${l}</option>`).join('')}</select>
              ${['set', 'empty'].includes(op) ? '' : valInput(fd, w.eq ?? w.gte ?? w.lte, 'data-w="val"')}<button class="btn tiny danger" data-wdel="${i}.${k}">×</button></div>`; }).join('')}
          <button class="btn tiny" data-wadd="${i}">+ podmínka na údaj</button>
          <p class="fine">Vyhovuje ${cand.length}: ${cand.slice(0, 8).map(id => H(entName(r.kind, id))).join(', ')}${cand.length > 8 ? ' …' : ''}</p></div>` : ''}
        <div class="se-sub"><h4>Úpravy pro tento scénář</h4><p class="fine">Přepíše údaj jen v tomto scénáři (katalog se nemění) – např. certifikát propadlý, BTK neprovedena.</p>
          ${Object.entries(r.set || {}).map(([f, v]) => { const fd = kindFields(r.kind, r.filter?.types).find(x => x.id === f); return `<span class="se-chip">${H(fd?.label || f)} = ${valInput(fd, v, `data-rset="${i}.${H(f)}"`)}<button data-del2="roles.${i}.set.${H(f)}">×</button></span>`; }).join('')}
          <select class="select tiny" data-rsetadd="${i}">${opt(kindFields(r.kind, r.filter?.types).filter(f => !(f.id in (r.set || {}))), '', '+ upravit údaj…')}</select></div>
        <div class="se-line"><span>Značky do textů:</span><span class="se-tags">${kindFields(r.kind, r.filter?.types).slice(0, 40).map(f => `<code title="${H(f.label)}">{${H(r.id)}.${H(f.id)}}</code>`).join(' ')}</span></div>
        <p><button class="btn tiny danger" data-del="roles.${i}">Smazat roli</button></p></details>`; }).join('')}
      <div class="se-addbar"><select class="select" data-addrole><option value="">+ Role…</option>${Object.entries(KIND).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
      ${L.length ? `<h3>Ukázka obsazení</h3><p class="fine">Takhle by role obsadil průchod s náhodou č. <input class="input tiny" type="number" data-seed value="${H(D._seed || 1)}" style="width:80px"> <button class="btn tiny" data-seednext>Jiná ukázka</button></p>
        <table class="se-tbl">${L.map(r => `<tr><td>{${H(r.id)}}</td><td>${H(r.label || '')}</td><td><b>${H(sample.cast[r.id] ? entName(r.kind, sample.cast[r.id]) : '— nikdo —')}</b></td></tr>`).join('')}</table>` : ''}`;
  }
  function bindRoles(el) {
    el.querySelector('[data-addrole]')?.addEventListener('change', e => { const k = e.target.value; if (!k) return; D.roles = D.roles || [];
      const base = { subject: 'subjekt', product: 'produkt', model: 'vyrobek', unit: 'kus' }[k]; const id = D.roles.some(r => r.id === base) ? uid(base, new Set(D.roles.map(r => r.id))) : base;
      D.roles.push({ id, label: KIND[k][0].toUpperCase() + KIND[k].slice(1), kind: k, filter: {} }); openSet.add('role.' + (D.roles.length - 1)); touch(true); });
    el.querySelectorAll('[data-roleid]').forEach(inp => inp.onchange = () => { const r = D.roles[+inp.dataset.roleid], nid = inp.value.trim().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9_]/gi, '_').toLowerCase();
      if (!nid || D.roles.some(x => x !== r && x.id === nid)) { toast('Značka musí být jedinečná.', true); return render(); }
      const old = r.id; r.id = nid; let txt = JSON.stringify(D); txt = txt.split(`{${old}.`).join(`{${nid}.`).split(`{${old}}`).join(`{${nid}}`).split(`"role":"${old}"`).join(`"role":"${nid}"`).split(`"of":"${old}"`).join(`"of":"${nid}"`).split(`"from":"${old}"`).join(`"from":"${nid}"`).split(`"to":"${old}"`).join(`"to":"${nid}"`).split(`"${old}.`).join(`"${nid}.`);
      D = JSON.parse(txt); touch(true); });
    el.querySelectorAll('[data-rkind]').forEach(sl => sl.onchange = () => { const r = D.roles[+sl.dataset.rkind]; r.kind = sl.value; delete r.fixed; delete r.from; delete r.set; r.filter = {}; touch(true); });
    el.querySelectorAll('[data-rmode]').forEach(sl => sl.onchange = () => { const r = D.roles[+sl.dataset.rmode]; delete r.fixed; delete r.from; delete r.filter;
      if (sl.value === 'fixed') r.fixed = ''; else if (sl.value === 'from') { const p = D.roles.slice(0, +sl.dataset.rmode).find(x => PATHS[x.kind]); r.from = { role: p?.id || '', path: PATHS[p?.kind]?.[0]?.[0] || '' }; r.kind = pathKind(r.from.path) || r.kind; } else r.filter = {}; touch(true); });
    el.querySelectorAll('[data-rfrom]').forEach(sl => sl.onchange = () => { const r = D.roles[+sl.dataset.rfrom], p = D.roles.find(x => x.id === sl.value); r.from = { role: sl.value, path: PATHS[p?.kind]?.[0]?.[0] || '' }; r.kind = pathKind(r.from.path) || r.kind; touch(true); });
    el.querySelectorAll('[data-rpath]').forEach(sl => sl.onchange = () => { const r = D.roles[+sl.dataset.rpath]; r.from.path = sl.value; r.kind = pathKind(sl.value) || r.kind; touch(true); });
    el.querySelectorAll('[data-rtypes]').forEach(box => box.querySelectorAll('input').forEach(cb => cb.onchange = () => { const r = D.roles[+box.dataset.rtypes], v = [...box.querySelectorAll('input:checked')].map(x => x.value); r.filter = r.filter || {}; if (v.length) r.filter.types = v; else delete r.filter.types; touch(true); }));
    el.querySelectorAll('[data-wadd]').forEach(b => b.onclick = () => { const r = D.roles[+b.dataset.wadd]; r.filter = r.filter || {}; (r.filter.where = r.filter.where || []).push({ field: '' }); touch(true); });
    el.querySelectorAll('[data-wdel]').forEach(b => b.onclick = () => { const [i, k] = b.dataset.wdel.split('.'); D.roles[+i].filter.where.splice(+k, 1); touch(true); });
    el.querySelectorAll('[data-where]').forEach(row => row.addEventListener('change', e => { const [i, k] = row.dataset.where.split('.'), r = D.roles[+i], q = x => row.querySelector(`[data-w="${x}"]`)?.value;
      const field = q('field'), op = q('op'), fd = kindFields(r.kind, r.filter?.types).find(f => f.id === field), w = { field };
      if (op === 'empty') w.empty = true; else if (op === 'set') { } else w[op] = op === 'eq' ? parseVal(fd, q('val') ?? (fd?.type === 'bool' ? 'true' : '')) : +(q('val') || 0);
      r.filter.where[+k] = w; touch(e.target.matches('[data-w="field"], [data-w="op"]') || true); }));
    el.querySelectorAll('[data-rsetadd]').forEach(sl => sl.onchange = () => { if (!sl.value) return; const r = D.roles[+sl.dataset.rsetadd], fd = kindFields(r.kind, r.filter?.types).find(f => f.id === sl.value);
      (r.set = r.set || {})[sl.value] = fd?.type === 'bool' ? false : ''; touch(true); });
    el.querySelectorAll('[data-rset]').forEach(inp => inp.onchange = () => { const [i, f] = inp.dataset.rset.split('.'), r = D.roles[+i]; r.set[f] = parseVal(kindFields(r.kind, r.filter?.types).find(x => x.id === f), inp.value); touch(true); });
    el.querySelector('[data-seed]')?.addEventListener('change', e => { D._seed = +e.target.value || 1; render(); });
    el.querySelector('[data-seednext]')?.addEventListener('click', () => { D._seed = (D._seed || 1) + 1; render(); });
  }

  // ---------- Fáze ----------
  function transitions() {
    const out = {}, add = (from, to, how) => (out[from] = out[from] || []).push({ to, how });
    const here = x => x.stages?.length ? x.stages : (D.stages || []).map(s => s.id);
    (D.actions || []).forEach(a => here(a).forEach(sg => {
      if (a.goto && a.goto !== sg) add(sg, a.goto, `akce „${a.label}“`); if (a.end) add(sg, '__end', `akce „${a.label}“`);
      (a.choice?.options || []).forEach(o => { if (o.goto && o.goto !== sg) add(sg, o.goto, `volba „${a.label}: ${o.label}“`); if (o.end) add(sg, '__end', `volba „${o.label}“`); }); }));
    (D.events || []).forEach(e => here(e).forEach(sg => {
      if (e.goto && e.goto !== sg) add(sg, e.goto, `událost „${e.label || e.id}“`); if (e.end) add(sg, '__end', `událost „${e.label || e.id}“`);
      if (e.else?.goto && e.else.goto !== sg) add(sg, e.else.goto, `událost „${e.label || e.id}“ (jinak)`); if (e.else?.end) add(sg, '__end', `událost „${e.label || e.id}“ (jinak)`); }));
    return out;
  }
  function tabStages() {
    const L = D.stages || [], tr = transitions(), lab = id => id === '__end' ? '■ Konec simulace' : (L.find(x => x.id === id)?.label || id);
    return `<p class="fine">Fáze rozdělí scénář na etapy (např. Příprava → Šetření → Nápravná opatření → Uzavření). Akce a události lze omezit na fáze, přepnutí udělá efekt „Přepne do fáze“ u akce, volby nebo události. Scénář začíná v první fázi. Bez fází jsou všechny akce dostupné po celou dobu.</p>
      <table class="se-tbl"><tr><th>Název fáze</th><th>Popis pro studenta (volitelné)</th><th>ID</th><th></th></tr>
      ${L.map((x, i) => `<tr><td><input class="input" data-k="stages.${i}.label" value="${H(x.label)}"></td><td><input class="input" data-k="stages.${i}.text" value="${H(x.text)}"></td><td class="fine">${H(x.id)}${i === 0 ? ' · start' : ''}</td>
        <td class="se-nowrap"><button class="btn tiny" data-mv="stages.${i}.-1">↑</button><button class="btn tiny" data-mv="stages.${i}.1">↓</button><button class="btn tiny danger" data-del="stages.${i}">×</button></td></tr>`).join('')}</table>
      <button class="btn" data-addstage>+ Fáze</button>
      ${L.length ? `<h3>Průběh – přechody mezi fázemi</h3><div class="se-flow">${L.map((x, i) => `<div class="se-stage${i === 0 ? ' start' : ''}"><b>${H(x.label || x.id)}</b>
        <div class="fine">${(D.actions || []).filter(a => !a.stages?.length || a.stages.includes(x.id)).length} akcí · ${(D.events || []).filter(e => !e.stages?.length || e.stages.includes(x.id)).length} událostí</div>
        <ul>${(tr[x.id] || []).map(t => `<li>→ <b>${H(lab(t.to))}</b><br><span class="fine">${H(t.how)}</span></li>`).join('') || '<li class="warn">žádný východ</li>'}</ul></div>`).join('')}</div>` : ''}`;
  }
  function bindStages(el) {
    el.querySelector('[data-addstage]')?.addEventListener('click', () => { D.stages = D.stages || []; const id = uid('f', new Set(D.stages.map(x => x.id))); D.stages.push({ id, label: `Fáze ${D.stages.length + 1}` }); touch(true); });
  }

  // ---------- Kontrola ----------
  function tabCheck() {
    const errs = RQSim.validate(withWorld()), warns = warnings(), r = SIMRES, pc = (a, n) => n ? Math.round(a / n * 100) + ' %' : '—';
    const evName = id => (D.events || []).find(e => e.id === id)?.label || id, aName = id => (D.actions || []).find(a => a.id === id)?.label || id;
    return `<p class="fine">Chyby brání označit scénář jako připravený. Upozornění jsou místa, která mohou být záměr, ale stojí za kontrolu. <b>Zkušební průchody naslepo</b> projdou scénář mnohokrát s náhodnými rozhodnutími – ukážou větve a události, které nikdy nenastanou, mrtvá místa a rozložení hodnocení.</p>
      <h3>Chyby (${errs.length})</h3>${errs.length ? `<ul class="err">${errs.map(x => `<li>${H(x)}</li>`).join('')}</ul>` : '<p class="ok">✓ Bez chyb</p>'}
      <h3>Upozornění (${warns.length})</h3>${warns.length ? `<ul class="warn">${warns.map(x => `<li>${H(x)}</li>`).join('')}</ul>` : '<p class="ok">✓ Nic</p>'}
      <h3>Zkušební průchody naslepo</h3><p><input class="input tiny" type="number" data-simn value="200" style="width:90px"> průchodů <button class="btn accent" data-simrun>Spustit</button></p>
      ${r ? `<div class="se-simres">
        <p><b>${r.runs}</b> průchodů · skončilo ${pc(r.ended, r.runs)} (akcí ${r.how.action}, vypršením času ${r.how.time}, podmínkou ${r.how.cond}${r.how.stuck ? `, <span class="warn">uvízlo ${r.how.stuck}</span>` : ''}) · délka ${Math.min(...r.days).toFixed(1)}–${Math.max(...r.days).toFixed(1)} dne · hodnocení ${Math.min(...r.pct)}–${Math.max(...r.pct)} % (průměr ${Math.round(r.pct.reduce((a, b) => a + b, 0) / r.pct.length)} %)</p>
        ${r.errors.length ? `<ul class="err">${r.errors.map(x => `<li>Chyba při průchodu: ${H(x)}</li>`).join('')}</ul>` : ''}
        <div class="se-cols"><div><h4>Události</h4><table class="se-tbl">${(D.events || []).map(e => `<tr class="${r.events[e.id] ? '' : 'warn'}"><td>${H(evName(e.id))}</td><td>${pc(r.events[e.id] || 0, r.runs)}</td></tr>`).join('')}</table>
          <h4>Akce (kolikrát provedena)</h4><table class="se-tbl">${(D.actions || []).map(a => `<tr class="${r.actions[a.id] ? '' : 'warn'}"><td>${H(aName(a.id))}</td><td>${pc(r.actions[a.id] || 0, r.runs)}</td></tr>`).join('')}</table></div>
        <div>${(D.stages || []).length ? `<h4>Fáze (dosaženo)</h4><table class="se-tbl">${D.stages.map(x => `<tr class="${r.stages[x.id] ? '' : 'warn'}"><td>${H(x.label || x.id)}</td><td>${pc(r.stages[x.id] || 0, r.runs)}</td></tr>`).join('')}</table>` : ''}
          <h4>Výsledné hodnocení</h4><table class="se-tbl">${Object.entries(r.outcomes).map(([k, v]) => `<tr><td>${H(k)}</td><td>${pc(v, r.runs)}</td></tr>`).join('')}</table>
          <h4>Pravidla (splněno / hodnoceno)</h4><table class="se-tbl">${Object.values(r.rules).map(x => `<tr><td>${H(x.label)}</td><td>${x.ok}/${x.n}</td></tr>`).join('')}</table>
          ${Object.keys(r.roles).length ? `<h4>Obsazení rolí</h4><table class="se-tbl">${Object.entries(r.roles).map(([k, m]) => { const ro = (D.roles || []).find(x => x.id === k); return `<tr><td>{${H(k)}}</td><td>${Object.entries(m).map(([id, n]) => `${H(id === '—' ? '— nikdo —' : entName(ro?.kind, id))} ${pc(n, r.runs)}`).join(' · ')}</td></tr>`; }).join('')}</table>` : ''}</div></div>
        <p class="fine">Náhodný „student“ jedná bez rozmyslu – nízké hodnocení je v pořádku. Hledejte žlutě označené: událost, akce nebo fáze, které v žádném průchodu nenastaly.</p></div>` : ''}`;
  }
  function bindCheck(el) {
    el.querySelector('[data-simrun]')?.addEventListener('click', () => { const n = Math.max(10, Math.min(2000, +el.querySelector('[data-simn]').value || 200));
      const t0 = performance.now(); try { SIMRES = RQSim.simulate(withWorld(), n); } catch (e) { toast(e.message, true); return; } toast(`Hotovo za ${Math.round(performance.now() - t0)} ms.`); render(); });
  }

  function tabJson() {
    return `<p class="fine">Pro pokročilé: celá definice scénáře. Lze sem vložit scénář zkopírovaný odjinud a kliknout „Použít“.</p>
      <textarea class="input mono" id="seRaw" rows="26" spellcheck="false">${H(JSON.stringify(D, null, 2))}</textarea>${rawErr ? `<p class="err">${H(rawErr)}</p>` : ''}
      <p><button class="btn" data-rawapply>Použít</button></p>`;
  }

  // ---------- vykreslení ----------
  const openSet = new Set();
  function render() {
    const el = box(); if (!el || !D) return;
    tryStop();
    // zapamatuj si otevřené karty
    el.querySelectorAll('details[data-open-key]').forEach(d => { if (d.open) openSet.add(d.dataset.openKey); else openSet.delete(d.dataset.openKey); });
    const errs = RQSim.validate(withWorld()), warns = warnings();
    const sy = window.scrollY;
    el.innerHTML = `<div class="se">
      <div class="se-top"><div><div class="eyebrow">SIMULACE / EDITOR SCÉNÁŘE</div><h1>${H(D.title || 'Nový scénář')}</h1>
        <p class="fine">${sc ? (sc.status === 'ready' ? 'Připraveno – změny uvidí studenti v nových průchodech' : 'Koncept') : 'Nový scénář – zatím neuložený'}${dirty ? ' · <b class="se-dirty">neuložené změny</b>' : ''}</p></div>
        <div class="head-actions"><button class="btn" data-back>← Zpět na seznam</button><button class="btn" data-trytab>▶ Vyzkoušet</button>${sc ? `<a class="btn" href="${H(reader())}/#/simulace/${encodeURIComponent(sc.id)}" target="_blank" rel="noopener" data-try title="Uložená verze ve studentské části">Studentská část ↗</a>` : ''}<button class="btn accent" data-save>Uložit</button></div></div>
      <div class="se-tabs">${TABS.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${l}${k === 'act' ? ` (${(D.actions || []).length})` : k === 'ev' ? ` (${(D.events || []).length})` : k === 'rule' ? ` (${(D.rules || []).length})` : k === 'msg' ? ` (${Object.keys(D.messages || {}).length})` : k === 'roles' ? ` (${(D.roles || []).length})` : k === 'stages' ? ` (${(D.stages || []).length})` : k === 'cases' ? ` (${(D.cases || []).length})` : ''}</button>`).join('')}</div>
      <div class="se-main${tab === 'try' ? ' se-full' : ''}"><div class="se-body">${({ base: tabBase, cases: tabCases, pv: tabPv, try: tabTry, ui: tabUi, roles: tabRoles, stages: tabStages, ind: tabInd, msg: tabMsg, act: tabAct, ev: tabEv, rule: tabRule, time: tabTime, check: tabCheck, json: tabJson })[tab]()}</div>
        ${tab === 'try' ? '' : `<aside class="se-check"><h3>Kontrola</h3>${errs.length ? `<ul class="err">${errs.map(x => `<li>${H(x)}</li>`).join('')}</ul>` : '<p class="ok">✓ Bez chyb</p>'}
          ${warns.length ? `<h4>Upozornění</h4><ul class="warn">${warns.map(x => `<li>${H(x)}</li>`).join('')}</ul>` : ''}
          <p class="fine">Scénář s chybami lze uložit jako koncept, ale nelze ho označit jako připravený.</p></aside>`}</div>
      <datalist id="seFlags">${flags().map(f => `<option value="${H(f)}">`).join('')}</datalist></div>`;
    bind(el); window.scrollTo(0, sy);
  }
  const warnings = () => RQSim.warnings(withWorld());
  const reader = () => { const a = document.querySelector('[data-reader=""]'); return a ? a.href.replace(/\/$/, '') : ''; };
  let tt = null, rr = false;
  function touch(rerender) {
    dirty = true;
    if (rerender) { if (!rr) { rr = true; setTimeout(() => { rr = false; render(); }, 0); } return; }
    clearTimeout(tt); tt = setTimeout(() => { const c = box().querySelector('.se-check'); if (!c) return; const errs = RQSim.validate(withWorld()), warns = warnings();
      c.innerHTML = `<h3>Kontrola</h3>${errs.length ? `<ul class="err">${errs.map(x => `<li>${H(x)}</li>`).join('')}</ul>` : '<p class="ok">✓ Bez chyb</p>'}${warns.length ? `<h4>Upozornění</h4><ul class="warn">${warns.map(x => `<li>${H(x)}</li>`).join('')}</ul>` : ''}<p class="fine">Scénář s chybami lze uložit jako koncept, ale nelze ho označit jako připravený.</p>`;
      const d = box().querySelector('.se-top .fine'); if (d && !d.innerHTML.includes('se-dirty')) d.innerHTML += ' · <b class="se-dirty">neuložené změny</b>'; }, 250);
  }
  function bind(el) {
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { if (tab === 'json' && !applyRaw()) return; tab = b.dataset.tab; render(); });
    el.querySelector('[data-back]').onclick = () => { if (dirty && !confirm('Máte neuložené změny. Opravdu odejít?')) return; tryStop(); D = null; onBack && onBack(); };
    el.querySelector('[data-save]').onclick = save;
    el.querySelector('[data-try]')?.addEventListener('click', e => { if (dirty) { e.preventDefault(); toast('Ve studentské části je jen uložená verze – uložte, nebo použijte ▶ Vyzkoušet.', true); } });
    el.querySelector('[data-trytab]').onclick = () => { if (tab === 'json' && !applyRaw()) return; tab = 'try'; render(); window.scrollTo(0, 0); };
    bindFields(el); bindCond(el); bindEff(el);
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = e => { e.preventDefault(); if (!confirm('Smazat?')) return; set(b.dataset.del, undefined); touch(true); });
    el.querySelectorAll('[data-del2]').forEach(b => b.onclick = e => { e.preventDefault(); set(b.dataset.del2, undefined); touch(true); });
    el.querySelectorAll('[data-mv]').forEach(b => b.onclick = e => { e.preventDefault(); const ks = b.dataset.mv.split('.'), d = ks.pop(), i = ks.pop(), L = get(ks.join('.')), j = +i + +d; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; touch(true); });
    el.querySelectorAll('[data-stg]').forEach(box => box.querySelectorAll('input').forEach(cb => cb.onchange = () => {
      const v = [...box.querySelectorAll('input:checked')].map(x => x.value); set(box.dataset.stg + '.stages', v.length ? v : undefined); touch(true); }));
    bindRoles(el); bindStages(el); bindCheck(el); bindUi(el); bindCases(el); if (tab === 'pv') bindPv(el); if (tab === 'try') bindTry(el);
    el.querySelectorAll('[data-picktypes]').forEach(box => box.querySelectorAll('input').forEach(cb => cb.onchange = () => { D.actions[+box.dataset.picktypes].pick.types = [...box.querySelectorAll('input:checked')].map(x => x.value); touch(true); }));
    el.querySelectorAll('[data-pickmode]').forEach(sl => sl.onchange = () => { const pk = D.actions[+sl.dataset.pickmode].pick; pk.correct = sl.value === 'role' ? { role: rolesL()[0]?.id || '' } : sl.value === 'rel' ? { rel: { kind: '', to: rolesL()[0]?.id || '' } } : {}; touch(true); });
    // ukazatele
    el.querySelector('[data-addrnd]')?.addEventListener('click', () => { (D.randoms = D.randoms || []).push({ id: uid('hodnota', new Set((D.randoms || []).map(r => r.id))), label: '', type: 'pick', options: [] }); touch(true); });
    el.querySelectorAll('[data-rndopts]').forEach(t => t.onchange = () => { D.randoms[+t.dataset.rndopts].options = t.value.split('\n').map(x => x.trim()).filter(Boolean); touch(true); });
    el.querySelectorAll('[data-addmref]').forEach(inp => inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) { e.preventDefault(); const m = D.messages[inp.dataset.addmref]; (m.refs = m.refs || []).push(inp.value.trim()); touch(true); } });
    el.querySelector('[data-addind]')?.addEventListener('click', () => { (D.indicators = D.indicators || []).push({ var: uid('ukazatel', new Set((D.indicators || []).map(i => i.var))), label: 'Nový ukazatel', unit: '', start: 0 }); touch(true); });
    el.querySelectorAll('[data-vis]').forEach(cb => cb.onchange = () => { const x = D.indicators[+cb.dataset.vis]; if (cb.checked) delete x.visible; else x.visible = false; touch(false); });
    // zprávy
    el.querySelector('[data-addmsg]')?.addEventListener('click', () => { D.messages = D.messages || {}; const id = uid('m', new Set(Object.keys(D.messages))); D.messages[id] = { from: '', subject: 'Nová zpráva', body: '' }; openSet.add('msg.' + id); touch(true); });
    el.querySelectorAll('[data-msgflag]').forEach(cb => cb.onchange = () => { const k = cb.dataset.msgflag, L = new Set(D[k] || []); cb.checked ? L.add(cb.dataset.id) : L.delete(cb.dataset.id); D[k] = [...L]; touch(true); });
    el.querySelectorAll('[data-delmsg]').forEach(b => b.onclick = () => { const id = b.dataset.delmsg; if (!confirm('Smazat zprávu? Odkazy na ni z akcí a událostí se odeberou.')) return; delete D.messages[id];
      const strip = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o.messages)) o.messages = o.messages.filter(m => m !== id); Object.values(o).forEach(strip); };
      strip(D.actions); strip(D.events); ['prep_messages', 'start_messages'].forEach(k => D[k] = (D[k] || []).filter(m => m !== id)); touch(true); });
    // akce
    el.querySelector('[data-addact]')?.addEventListener('click', () => addAction({ label: 'Nová akce', group: '', days: 0 }));
    el.querySelector('[data-tpl]')?.addEventListener('change', e => { const pack = RQSimPacks[D.module] || RQSimPacks.obecne, all = [...pack.actions, ...(pack === RQSimPacks.obecne ? [] : RQSimPacks.obecne.actions)], t = all[+e.target.value]; if (t) addAction(clone(t)); });
    el.querySelectorAll('[data-dup]').forEach(b => b.onclick = e => { e.preventDefault(); const a = clone(D.actions[+b.dataset.dup]); a.label += ' (kopie)'; addAction(a); });
    el.querySelectorAll('[data-acttype]').forEach(s => s.onchange = () => { const a = D.actions[+s.dataset.acttype];
      if (s.value !== 'choice') delete a.choice; if (s.value !== 'form') delete a.form; if (s.value !== 'pick') delete a.pick;
      if (s.value === 'pick' && !a.pick) a.pick = { prompt: a.label, types: [], correct: {} };
      if (s.value === 'choice' && !a.choice) a.choice = { prompt: a.label, options: [{ id: 'o1', label: 'Možnost A' }, { id: 'o2', label: 'Možnost B' }] };
      if (s.value === 'form' && !a.form) a.form = { title: a.label, fields: [{ id: 'f1', label: 'Pole', type: 'text' }] };
      openSet.add('act.' + a.id); touch(true); });
    el.querySelectorAll('[data-addfb]').forEach(b => b.onclick = e => { e.preventDefault(); const a = D.actions[+b.dataset.addfb]; (a.feedback = a.feedback || []).push({ tone: 'ok', text: '' }); touch(true); });
    el.querySelectorAll('[data-addrev]').forEach(b => b.onclick = e => { e.preventDefault(); D.actions[+b.dataset.addrev].review = { prompt: '', verdicts: [{ id: 'ok', label: 'Přijato', text: '' }, { id: 'back', label: 'Vráceno k doplnění', text: '', retry: true }] }; touch(true); });
    el.querySelectorAll('[data-delrev]').forEach(b => b.onclick = e => { e.preventDefault(); if (!confirm('Zrušit posouzení vyučujícím u této akce?')) return; delete D.actions[+b.dataset.delrev].review; touch(true); });
    el.querySelectorAll('[data-addverdict]').forEach(b => b.onclick = e => { e.preventDefault(); const r = D.actions[+b.dataset.addverdict].review; (r.verdicts = r.verdicts || []).push({ id: uid('v', new Set(r.verdicts.map(v => v.id))), label: 'Nový verdikt', text: '' }); touch(true); });
    el.querySelectorAll('[data-revhold]').forEach(sl => sl.onchange = () => { const r = D.actions[+sl.dataset.revhold].review; if (sl.value === 'hold') { r.hold = true; delete r.timeout_days; delete r.timeout_verdict; } else delete r.hold; touch(true); });
    el.querySelectorAll('[data-addopt]').forEach(b => b.onclick = e => { e.preventDefault(); const c = D.actions[+b.dataset.addopt].choice; c.options.push({ id: uid('o', new Set(c.options.map(o => o.id))), label: 'Nová možnost' }); touch(true); });
    el.querySelectorAll('[data-addfield]').forEach(b => b.onclick = e => { e.preventDefault(); const f = D.actions[+b.dataset.addfield].form; f.fields = f.fields || []; f.fields.push({ id: uid('f', new Set(f.fields.map(x => x.id))), label: 'Nové pole', type: 'select', options: [{ id: 'o1', label: 'Možnost' }] }); touch(true); });
    el.querySelectorAll('[data-addfopt]').forEach(b => b.onclick = e => { e.preventDefault(); const [i, k] = b.dataset.addfopt.split('.'), fl = D.actions[+i].form.fields[+k]; fl.options = fl.options || []; fl.options.push({ id: uid('o', new Set(fl.options.map(o => o.id))), label: 'Možnost' }); touch(true); });
    // události
    el.querySelector('[data-addev]')?.addEventListener('click', () => { D.events = D.events || []; const id = uid('e', new Set(D.events.map(e => e.id))); D.events.push({ id, label: 'Nová událost', window_days: [1, 3] }); openSet.add('ev.' + id); touch(true); });
    el.querySelectorAll('[data-dupev]').forEach(b => b.onclick = e => { e.preventDefault(); const x = clone(D.events[+b.dataset.dupev]); x.id = uid('e', new Set(D.events.map(e => e.id))); x.label = (x.label || x.id) + ' (kopie)'; D.events.push(x); openSet.add('ev.' + x.id); touch(true); });
    el.querySelectorAll('[data-trig]').forEach(s => s.onchange = () => { const e = D.events[+s.dataset.trig]; delete e.at_day; delete e.window_days; delete e.after; delete e.manual;
      if (s.value === 'manual') { e.manual = true; delete e.when; delete e.else; delete e.probability; if (!e.label) e.label = 'Ruční událost'; }
      if (s.value === 'at') e.at_day = 1; if (s.value === 'window') e.window_days = [1, 3]; if (s.value === 'after') e.after = { action: acts()[0]?.id || '', days: 1 };
      if (s.value === 'when' && !e.when) e.when = { all: [] }; touch(true); });
    el.querySelectorAll('[data-afterkind]').forEach(s => s.onchange = () => { const k = D.events[+s.dataset.afterkind].after; delete k.action; delete k.event; delete k.flag; k[s.value] = ''; touch(true); });
    el.querySelectorAll('[data-afterrange]').forEach(cb => cb.onchange = () => { const k = D.events[+cb.dataset.afterrange].after; if (cb.checked) { k.days_range = [k.days || 1, (k.days || 1) + 2]; delete k.days; } else { k.days = k.days_range?.[0] || 1; delete k.days_range; } touch(true); });
    el.querySelectorAll('[data-prob]').forEach(inp => inp.onchange = () => { const e = D.events[+inp.dataset.prob]; if (inp.value === '') delete e.probability; else e.probability = Math.max(0, Math.min(100, +inp.value)) / 100; touch(false); });
    el.querySelectorAll('[data-addelse]').forEach(b => b.onclick = e => { e.preventDefault(); D.events[+b.dataset.addelse].else = { messages: [] }; touch(true); });
    // hodnocení
    el.querySelector('[data-addrule]')?.addEventListener('click', () => { D.rules = D.rules || []; D.rules.push({ id: uid('r', new Set(D.rules.map(r => r.id))), label: 'Nové pravidlo', ok: { all: [] }, good: '', bad: '' }); openSet.add('rule.' + (D.rules.length - 1)); touch(true); });
    el.querySelector('[data-addout]')?.addEventListener('click', () => { (D.outcomes = D.outcomes || []).push({ min: 0, label: '', text: '' }); touch(true); });
    el.querySelectorAll('[data-addref]').forEach(inp => inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) { e.preventDefault(); const r = D.rules[+inp.dataset.addref]; (r.refs = r.refs || []).push(inp.value.trim()); touch(true); } });
    // JSON
    el.querySelector('[data-rawapply]')?.addEventListener('click', () => { if (applyRaw()) { toast('Použito.'); render(); } });
  }
  function addAction(a) { D.actions = D.actions || []; a.id = uid('a', new Set(D.actions.map(x => x.id))); const ci = D.actions.findIndex(x => x.end); if (ci >= 0 && !a.end) D.actions.splice(ci, 0, a); else D.actions.push(a); openSet.add('act.' + a.id); touch(true); }
  function applyRaw() {
    const ta = box().querySelector('#seRaw'); if (!ta) return true;
    const txt = ta.value; if (txt === JSON.stringify(D, null, 2)) { rawErr = ''; return true; }
    try { D = JSON.parse(txt); rawErr = ''; dirty = true; return true; } catch (e) { rawErr = 'Neplatný JSON: ' + e.message; render(); return false; }
  }
  async function save() {
    if (tab === 'json' && !applyRaw()) return;
    const errs = RQSim.validate(withWorld());
    if (errs.length && !confirm(`Scénář má ${errs.length} chyb – uložit jako koncept i tak?`)) return;
    try {
      const out = clone(D); delete out._seed; delete out.world;
      const id = await rpc('rq_sim_save_scenario', { p_id: sc ? sc.id : null, p_patch: { definition: out } });
      if (!sc) sc = { id, status: 'draft' };
      if (errs.length && sc.status === 'ready') { await rpc('rq_sim_save_scenario', { p_id: sc.id, p_patch: { status: 'draft' } }); sc.status = 'draft'; toast('Uloženo – kvůli chybám vráceno do konceptu.', true); }
      else toast('Scénář uložen.');
      dirty = false; render();
    } catch (e) { toast(e.message, true); }
  }
  const BLANK = module => ({ version: 2, module, title: 'Nový scénář', summary: '', role: '', intro: '', minutes: 45,
    time: { mode: 'live', rate: 8, prep_minutes: 5, pause_when_closed: true }, max_day: 15, clock: 'Den {d}', indicators: [],
    messages: { m1: { from: '', subject: 'Úvodní zpráva', body: '' } }, prep_messages: [], start_messages: ['m1'],
    actions: [{ id: 'a1', group: 'Čas', label: 'Uzavřít případ a zobrazit rozbor', days: 0, end: true, confirm: 'Opravdu uzavřít? Další kroky už nepůjdou udělat.' }],
    events: [], rules: [], outcomes: [{ min: 90, label: 'Výborně zvládnuto', text: '' }, { min: 65, label: 'Zvládnuto s výhradami', text: '' }, { min: 0, label: 'Nezvládnuto', text: '' }] });
  async function loadWorld() {
    try { const c = await rpc('rq_sim_catalog', {}); const live = L => (L || []).filter(x => !x.archived);
      WORLD = { config: c.config, subjects: live(c.subjects), products: live(c.products), models: live(c.models), units: live(c.units), relations: c.relations || [], deliveries: c.deliveries || [], staff: live(c.staff), trainings: c.trainings || [], unit_events: c.unit_events || [] };
      if (D) render(); } catch (e) { toast('Katalog se nepodařilo načíst: ' + e.message, true); }
  }
  function open(scenario, back, opts = {}) {
    sc = scenario ? { id: scenario.id, status: scenario.status } : null;
    D = scenario ? clone(scenario.definition) : opts.definition ? clone(opts.definition) : BLANK(opts.module || 'vigilance');
    if (!scenario && opts.definition) D.title = (D.title || 'Scénář') + (opts.copy ? ' (kopie)' : '');
    tryStop(); TRY = { player: null, st: null, sig: '', seed: 1 };
    tab = opts.tab || 'base'; dirty = !scenario; onBack = back; openSet.clear(); rawErr = ''; SIMRES = null;
    render(); window.scrollTo(0, 0);
    loadWorld();
  }
  return { open, isOpen: () => !!D, redraw: render };
})();
