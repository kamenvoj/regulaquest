'use strict';
/* RegulaQuest Studio – Katalog simulací („svět“): Subjekty (skupiny → typy → seznam → detail), Produkty (druh produktu
   → výrobky výrobců → kusy; ZP i jiné produkty), vztahy a Nastavení polí. Katalog obsahuje úplnou „pravdu“; co z ní
   student uvidí, určí scénář. Vše je smyšlené. */
window.RQSimCat = (function () {
  let C = null, selSub = null, selProd = null, q = '', grp = '', typeF = '', showArch = false, cfgDraft = null;
  let sortK = 'name', sortDir = 1, prodF = '';
  const H = s => esc(s == null ? '' : String(s));
  async function load(force) { if (!C || force) C = await rpc('rq_sim_catalog', {}); return C; }
  const cfg = () => C.config || {};
  const types = () => cfg().subject_types || [];
  const groups = () => cfg().subject_groups || [{ id: '', label: 'Subjekty' }];
  const stype = id => types().find(t => t.id === id) || { id, label: id, fields: [] };
  const common = () => cfg().common_subject_fields || [];
  const subFields = t => [...common(), ...(t.fields || [])];
  const sub = id => C.subjects.find(s => s.id === id), prod = id => C.products.find(p => p.id === id), model = id => C.models.find(m => m.id === id);
  const rk = id => (cfg().relation_kinds || []).find(k => k.id === id) || { id, label: id, target: 'model' };
  const modelName = m => m ? `${m.name} (${sub(m.manufacturer_id)?.name || '?'})` : '?';
  const fmtDate = d => d ? new Date(d).toLocaleDateString('cs-CZ') : '';
  const plural = (n, a, b, c) => `${n} ${n === 1 ? a : n > 1 && n < 5 ? b : c}`;
  const codes = name => cfg().codelists?.[name] || [];
  // Pokrývá vztah výrobek m? (přímo výrobek, nebo výrobce se všemi / vybranými výrobky)
  const covers = (r, m) => (r.target_kind === 'model' && r.target_id === m.id) ||
    (r.target_kind === 'subject' && r.target_id === m.manufacturer_id && rk(r.kind).covers_models && (!Array.isArray(r.data?.vyrobky) || r.data.vyrobky.includes(m.id)));
  function targetName(r) {
    if (r.target_kind === 'model') return modelName(model(r.target_id));
    const n = sub(r.target_id)?.name || '?';
    if (!rk(r.kind).covers_models) return n;
    const v = r.data?.vyrobky;
    return Array.isArray(v) ? `${n} – ${v.map(id => model(id)?.name || id).join(', ') || 'žádné výrobky'}` : `${n} – všechny ZP výrobce`;
  }

  // ---------- pole ----------
  const WIDE = new Set(['heading', 'table', 'multi']);
  const visibleFields = (fields, data) => (fields || []).filter(f => !f.when || data[f.when]);
  function cellInput(f, v, attrs) {
    if (f.type === 'bool') return `<input type="checkbox" ${attrs}${v ? ' checked' : ''}>`;
    if (f.type === 'select') return `<select class="select" ${attrs}><option value=""></option>${(f.options || []).map(o => `<option${o === v ? ' selected' : ''}>${H(o)}</option>`).join('')}${v && !(f.options || []).includes(v) ? `<option selected>${H(v)}</option>` : ''}</select>`;
    if (f.type === 'number') return `<input class="input" type="number" step="any" ${attrs} value="${H(v)}">`;
    if (f.type === 'date') return `<input class="input" type="date" ${attrs} value="${H(v)}">`;
    if (f.type === 'subject') return `<select class="select" ${attrs}><option value=""></option>${C.subjects.filter(s => !f.subject_type || s.type === f.subject_type).map(s => `<option value="${H(s.id)}"${s.id === v ? ' selected' : ''}>${H(s.name)}</option>`).join('')}</select>`;
    return `<input class="input" ${attrs} value="${H(v)}">`;
  }
  function fieldInput(f, v, key) {
    if (f.type === 'heading') return `<h4 class="sc-h sc-wide">${H(f.label)}</h4>`;
    if (f.type === 'multi') { const a = Array.isArray(v) ? v : [];
      return `<div class="sc-f sc-wide"><span>${H(f.label)}</span><div class="sc-multi" data-multi="${H(key)}">${(f.options || []).map(o => `<label><input type="checkbox" value="${H(o)}"${a.includes(o) ? ' checked' : ''}> ${H(o)}</label>`).join('')}</div></div>`; }
    if (f.type === 'table') { const rows = Array.isArray(v) ? v : [], cols = f.columns || [];
      return `<div class="sc-f sc-wide"><span>${H(f.label)}</span><table class="sc-tbl sc-inner" data-tbl="${H(key)}"><tr>${cols.map(c => `<th>${H(c.label)}</th>`).join('')}<th></th></tr>
        ${rows.map((r, i) => `<tr>${cols.map(c => `<td>${c.type === 'codes' ? codesCell(c, r, i, key) : cellInput(c, r[c.id], `data-tcell="${i}.${H(c.id)}" data-ft="${H(c.type || 'text')}"`)}</td>`).join('')}<td><button class="btn tiny danger" data-tdel="${i}">×</button></td></tr>`).join('')}</table>
        <button class="btn tiny" data-tadd="${H(key)}">+ řádek</button></div>`; }
    const a = `data-fk="${H(key)}" data-ft="${H(f.type || 'text')}"`;
    if (f.type === 'bool') return `<label class="sc-f sc-bool"><input type="checkbox" ${a}${v ? ' checked' : ''}> ${H(f.label)}</label>`;
    return `<label class="sc-f"><span>${H(f.label)}</span>${cellInput(f, v, a)}</label>`;
  }
  function codesCell(c, row, i) {
    const list = Array.isArray(row[c.id]) ? row[c.id] : [];
    return `<button class="btn tiny" data-codes="${i}.${H(c.id)}" title="${H(list.join(', '))}">${list.length ? H(list.length > 4 ? list.slice(0, 4).join(', ') + ` … (+${list.length - 4})` : list.join(', ')) : 'Vybrat kódy…'}</button>`;
  }
  function readVal(el) { const t = el.dataset.ft; if (t === 'bool') return el.checked || undefined; if (t === 'number') return el.value === '' ? undefined : +el.value; return el.value === '' ? undefined : el.value; }
  const flash = el => { el.classList.add('sc-saved'); setTimeout(() => el.classList.remove('sc-saved'), 700); };
  // Obecné napojení polí (jednoduchá, vícenásobný výběr, tabulky): getD() vrátí data, saveD(d) uloží; po změně struktury překreslit
  function bindFields(root, getD, saveD, redraw, fieldDefs) {
    const put = async (k, v, el, structural) => { const d = { ...(getD() || {}) }; if (v === undefined || (Array.isArray(v) && !v.length && !structural)) delete d[k]; else d[k] = v;
      try { await saveD(d); if (el) flash(el); } catch (e) { toast(e.message, true); } if (structural && redraw) redraw(); };
    root.querySelectorAll('[data-fk]').forEach(el => el.addEventListener('change', () => put(el.dataset.fk, readVal(el), el, el.dataset.ft === 'bool')));
    root.querySelectorAll('[data-multi]').forEach(box => box.querySelectorAll('input').forEach(ch => ch.addEventListener('change', () =>
      put(box.dataset.multi, [...box.querySelectorAll('input:checked')].map(x => x.value), box, false))));
    root.querySelectorAll('[data-tbl]').forEach(tb => {
      const k = tb.dataset.tbl, rows = () => (Array.isArray(getD()?.[k]) ? getD()[k] : []).map(r => ({ ...r }));
      tb.querySelectorAll('[data-tcell]').forEach(el => el.addEventListener('change', () => { const [i, c] = el.dataset.tcell.split('.'), R = rows(), v = readVal(el);
        if (v === undefined) delete R[+i][c]; else R[+i][c] = v; put(k, R, el, false); }));
      tb.querySelectorAll('[data-tdel]').forEach(b => b.onclick = () => { const R = rows(); R.splice(+b.dataset.tdel, 1); put(k, R, null, true); });
      tb.querySelectorAll('[data-codes]').forEach(b => b.onclick = () => { const [i, c] = b.dataset.codes.split('.'), R = rows(), def = (fieldDefs || []).find(f => f.id === k)?.columns?.find(x => x.id === c);
        codesDialog(def, R[+i], sel => { R[+i][c] = sel; put(k, R, null, true); }); });
    });
    root.querySelectorAll('[data-tadd]').forEach(b => b.onclick = () => { const k = b.dataset.tadd, R = Array.isArray(getD()?.[k]) ? [...getD()[k]] : []; R.push({}); put(k, R, null, true); });
  }
  function codesDialog(col, row, done) {
    if (!col) return;
    const pre = col.filter_map?.[row?.[col.filter_by]], all = codes(col.codelist).filter(x => !pre || x.code.startsWith(pre)), sel = new Set(row?.[col.id] || []);
    document.getElementById('scCodes')?.remove();
    const box = document.createElement('div'); box.id = 'scCodes'; box.className = 'sim-overlay';
    const grpOf = c => c.code.split(' ')[0];
    box.innerHTML = `<div class="sim-modal" style="width:min(820px,100%)"><h2>${H(col.label)}${pre ? '' : ' – nejdřív lze zvolit předpis'}</h2>
      <input class="input" placeholder="Hledat kód nebo text…" data-cq>
      <div class="sc-codes">${[...new Set(all.map(grpOf))].map(g => `<div class="sc-grp">${H(g)}</div>${all.filter(x => grpOf(x) === g).map(x => `<label data-crow="${H((x.code + ' ' + x.label).toLowerCase())}"><input type="checkbox" value="${H(x.code)}"${sel.has(x.code) ? ' checked' : ''}> <b>${H(x.code)}</b> ${H(x.label)}</label>`).join('')}`).join('')}</div>
      <div class="modal-actions"><button class="btn" data-cx>Zrušit</button><button class="btn accent" data-cok>Použít</button></div></div>`;
    document.body.appendChild(box);
    box.querySelector('[data-cq]').oninput = e => { const t = e.target.value.toLowerCase(); box.querySelectorAll('[data-crow]').forEach(l => { l.style.display = l.dataset.crow.includes(t) ? '' : 'none'; });
      box.querySelectorAll('.sc-codes .sc-grp').forEach(g => { let n = g.nextElementSibling, any = false; while (n && !n.classList.contains('sc-grp')) { if (n.style.display !== 'none') any = true; n = n.nextElementSibling; } g.style.display = any ? '' : 'none'; }); };
    box.querySelector('[data-cx]').onclick = () => box.remove();
    box.querySelector('[data-cok]').onclick = () => { const v = [...box.querySelectorAll('.sc-codes input:checked')].map(x => x.value); box.remove(); done(v); };
  }
  function listVal(f, v) {
    if (v === undefined || v === null || v === '') return '';
    if (f.type === 'bool') return v ? '✓' : '';
    if (f.type === 'multi') return Array.isArray(v) ? v.join(', ') : '';
    if (f.type === 'table') return Array.isArray(v) ? plural(v.length, 'řádek', 'řádky', 'řádků') : '';
    if (f.type === 'date') return fmtDate(v);
    if (f.type === 'subject') return sub(v)?.name || '';
    return String(v);
  }
  async function act(p, msg) { try { await p; await load(true); render(); if (msg) toast(msg); } catch (e) { toast(e.message, true); } }
  const save = (kind, id, patch) => rpc('rq_sim_cat_save', { p_kind: kind, p_id: id, p_patch: patch });

  /* ---------- Subjekty: přehled ---------- */
  function renderSubjects(box) {
    const s = selSub && sub(selSub);
    if (s) return renderSubjectPage(box, s);
    const live = C.subjects.filter(x => showArch || !x.archived);
    const inGrp = g => live.filter(x => !g || stype(x.type).group === g);
    const gTypes = types().filter(t => !grp || t.group === grp);
    const list = live.filter(x => (!grp || stype(x.type).group === grp) && (!typeF || x.type === typeF) && (!q || (x.name + ' ' + JSON.stringify(x.data)).toLowerCase().includes(q.toLowerCase())));
    const one = typeF ? stype(typeF) : null;
    const cols = [{ id: 'name', label: 'Název' }, ...(one ? [] : [{ id: '_type', label: 'Typ' }]),
      ...[...common(), ...(one ? one.fields || [] : [])].filter(f => f.list || (!one && f.id === 'adresa')), { id: '_vazby', label: 'Vazby' }];
    const fdef = (x, c) => [...common(), ...(stype(x.type).fields || [])].find(f => f.id === c.id) || c;
    const val = (x, c) => c.id === 'name' ? x.name : c.id === '_type' ? stype(x.type).label : c.id === '_vazby' ? vazby(x) : listVal(fdef(x, c), x.data?.[c.id]);
    list.sort((a, b) => sortDir * String(val(a, { id: sortK }) ?? '').localeCompare(String(val(b, { id: sortK }) ?? ''), 'cs', { numeric: true }));
    box.innerHTML = `<div class="page-head"><div><div class="eyebrow">SIMULACE / KATALOG</div><h1>Subjekty</h1>
      <p>Smyšlené firmy a instituce. Vyberte skupinu a typ, v seznamu klikněte na subjekt. Vztahy zadané u subjektu jsou vidět i u druhé strany a u výrobků. Co z údajů student uvidí, určí scénář.</p></div>
      <div class="head-actions"><button class="btn accent" data-newsub>+ ${H(one ? one.label : 'Subjekt')}</button></div></div>
      <div class="sc-tiles">${[{ id: '', label: 'Vše' }, ...groups()].map(g => `<button class="sc-tile${g.id === grp ? ' on' : ''}" data-grp="${H(g.id)}"><b>${inGrp(g.id).length}</b><span>${H(g.label)}</span></button>`).join('')}</div>
      ${grp ? `<div class="sc-chips"><button class="sc-chip${!typeF ? ' on' : ''}" data-typ="">Všechny typy skupiny</button>${gTypes.map(t => `<button class="sc-chip${t.id === typeF ? ' on' : ''}" data-typ="${H(t.id)}">${H(t.label)} <small>${live.filter(x => x.type === t.id).length}</small></button>`).join('')}</div>` : ''}
      <div class="sc-toolbar"><input class="input" placeholder="Hledat v názvech a údajích…" data-q value="${H(q)}"><label class="fine"><input type="checkbox" data-arch${showArch ? ' checked' : ''}> i archivované</label><span class="fine">${plural(list.length, 'subjekt', 'subjekty', 'subjektů')}</span></div>
      <div class="sc-detail sc-listbox">${list.length ? `<table class="sc-tbl sc-rows"><tr>${cols.map(c => `<th data-sort="${H(c.id)}">${H(c.label)}${sortK === c.id ? (sortDir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr>
        ${list.map(x => `<tr data-open="${H(x.id)}" class="${x.archived ? 'arch' : ''}">${cols.map(c => `<td>${c.id === 'name' ? `<b>${H(x.name)}</b>` : H(val(x, c))}</td>`).join('')}</tr>`).join('')}</table>` : '<p class="fine">Žádný subjekt neodpovídá výběru.</p>'}</div>`;
    box.querySelector('[data-q]').oninput = e => { q = e.target.value; clearTimeout(box._t); box._t = setTimeout(() => { render(); const i = box.querySelector('[data-q]'); i.focus(); i.setSelectionRange(q.length, q.length); }, 250); };
    box.querySelector('[data-arch]').onchange = e => { showArch = e.target.checked; render(); };
    box.querySelectorAll('[data-grp]').forEach(b => b.onclick = () => { grp = b.dataset.grp; typeF = ''; render(); });
    box.querySelectorAll('[data-typ]').forEach(b => b.onclick = () => { typeF = b.dataset.typ; render(); });
    box.querySelectorAll('[data-sort]').forEach(th => th.onclick = () => { if (sortK === th.dataset.sort) sortDir = -sortDir; else { sortK = th.dataset.sort; sortDir = 1; } render(); });
    box.querySelectorAll('[data-open]').forEach(tr => tr.onclick = () => { selSub = tr.dataset.open; render(); window.scrollTo(0, 0); });
    box.querySelector('[data-newsub]').onclick = () => {
      const t = typeF || (grp ? (types().find(x => x.group === grp) || {}).id : '') || 'vyrobce';
      act(save('subject', null, { type: t, name: `Nový subjekt – ${stype(t).label}`, data: { usazeni: 'ČR' } }).then(id => { selSub = id; }), 'Subjekt založen – vyplňte název a údaje.');
    };
  }
  function vazby(x) {
    const m = C.models.filter(y => y.manufacturer_id === x.id).length, u = C.units.filter(y => y.holder_id === x.id).length,
      r = C.relations.filter(y => y.subject_id === x.id || (y.target_kind === 'subject' && y.target_id === x.id)).length;
    return [m && plural(m, 'výrobek', 'výrobky', 'výrobků'), u && plural(u, 'kus', 'kusy', 'kusů'), r && plural(r, 'vztah', 'vztahy', 'vztahů')].filter(Boolean).join(' · ');
  }

  /* ---------- Subjekty: detail ---------- */
  function renderSubjectPage(box, s) {
    const t = stype(s.type), back = typeF ? stype(typeF).label : grp ? groups().find(g => g.id === grp)?.label : 'všech subjektů';
    box.innerHTML = `<div class="sc-back"><button class="btn tiny" data-back>← Zpět na seznam (${H(back)})</button><span class="fine">SIMULACE / KATALOG / ${H(groups().find(g => g.id === t.group)?.label || '')} / ${H(t.label)}</span></div>
      <section class="sc-detail">${subjectDetail(s)}</section>`;
    box.querySelector('[data-back]').onclick = () => { selSub = null; render(); };
    bindSubject(box.querySelector('.sc-detail'), s);
  }
  function subjectDetail(s) {
    const t = stype(s.type), d = s.data || {};
    const out = C.relations.filter(r => r.subject_id === s.id), inc = C.relations.filter(r => r.target_kind === 'subject' && r.target_id === s.id);
    const models = C.models.filter(m => m.manufacturer_id === s.id), units = C.units.filter(u => u.holder_id === s.id);
    return `<div class="sc-head"><input class="input sc-name" data-name value="${H(s.name)}">
        <select class="select" data-type>${groups().map(g => `<optgroup label="${H(g.label)}">${types().filter(x => (x.group || '') === g.id).map(x => `<option value="${H(x.id)}"${x.id === s.type ? ' selected' : ''}>${H(x.label)}</option>`).join('')}</optgroup>`).join('')}</select>
        <button class="btn tiny" data-archsub>${s.archived ? 'Obnovit z archivu' : 'Archivovat'}</button><button class="btn tiny danger" data-delsub>Smazat</button></div>
      <p class="fine">ID ${H(s.id)}${s.archived ? ' · archivováno' : ''}</p>
      <div class="sc-fields">${visibleFields(subFields(t), d).map(f => fieldInput(f, d[f.id], f.id)).join('')}</div>
      ${s.type === 'vyrobce' || models.length ? `<h3>Výrobky (${models.length})</h3>${models.length ? `<table class="sc-tbl"><tr><th>Výrobek</th><th>Druh produktu</th><th>Kusů</th><th></th></tr>
        ${models.map(m => `<tr class="${m.archived ? 'arch' : ''}"><td><b>${H(m.name)}</b></td><td>${H(prod(m.product_id)?.name || '?')}</td><td>${C.units.filter(u => u.model_id === m.id).length}</td><td><button class="btn tiny" data-openprod="${H(m.product_id)}">Otevřít v Produktech</button></td></tr>`).join('')}</table>` : ''}
        <div class="sc-add"><select class="select" data-newmodel-p><option value="">Druh produktu…</option>${C.products.filter(p => !p.archived).map(p => `<option value="${H(p.id)}">${H(p.name)}</option>`).join('')}</select><input class="input" data-newmodel-n placeholder="Obchodní název výrobku"><button class="btn" data-newmodel>+ Výrobek</button></div>` : ''}
      <h3>Kusy u tohoto subjektu (${units.length})</h3>
      ${units.length ? `<table class="sc-tbl"><tr><th>Výrobek</th><th>Výrobní číslo</th><th>Umístění</th><th>Stav</th><th></th></tr>${units.map(u => `<tr class="${u.archived ? 'arch' : ''}"><td>${H(modelName(model(u.model_id)))}</td><td>${H(u.data.sn)}</td><td>${H(u.data.umisteni)}</td><td>${H(u.data.stav)}</td><td><button class="btn tiny" data-unit="${H(u.id)}">Upravit</button></td></tr>`).join('')}</table>` : '<p class="fine">Žádné kusy.</p>'}
      <div class="sc-add"><select class="select" data-newunit-m><option value="">Výrobek…</option>${C.models.filter(m => !m.archived).map(m => `<option value="${H(m.id)}">${H(modelName(m))}</option>`).join('')}</select><button class="btn" data-newunit>+ Kus</button></div>
      ${s.type === 'poskytovatel' || (C.staff || []).some(x => x.holder_id === s.id) ? staffSection(s) : ''}
      <h3>Vztahy</h3>${relTable(out, true)}
      <div class="sc-add"><select class="select" data-newrel-k><option value="">Druh vztahu…</option>${(cfg().relation_kinds || []).map(k => `<option value="${H(k.id)}">${H(k.label)}</option>`).join('')}</select>
        <select class="select" data-newrel-t disabled><option value="">nejdřív zvolte druh</option></select><button class="btn" data-newrel>+ Vztah</button></div>
      ${inc.length ? `<h3>Vztahy k tomuto subjektu</h3>${relTable(inc, false)}` : ''}`;
  }
  // personál poskytovatele (jen role, bez jmen) a jeho instruktáže
  function staffSection(s) {
    const L = (C.staff || []).filter(x => x.holder_id === s.id), mods = C.models.filter(m => !m.archived);
    return `<h3>Personál a instruktáže (${L.length})</h3><p class="fine">Jen role, bez jmen (např. „Sestra ARO 1“).</p>
      <table class="sc-tbl"><tr><th>Pracovník (role)</th><th>Oddělení</th><th>Instruktáže</th><th></th></tr>${L.map(x => `<tr data-staff="${H(x.id)}"><td><input class="input" data-sk="role" value="${H(x.role)}"></td><td><input class="input" data-sk="department" value="${H(x.department)}"></td>
        <td>${(C.trainings || []).filter(t => t.staff_id === x.id).map(t => `<span class="se-chip">${H(model(t.model_id)?.name || t.model_id)} · ${H(fmtDate(t.trained))}${t.by_id ? ' · ' + H(sub(t.by_id)?.name || '') : ''}<button data-trdel="${t.id}">×</button></span>`).join(' ')}
          <span class="sc-add"><select class="select tiny" data-trm><option value="">+ instruktáž na…</option>${mods.map(m => `<option value="${H(m.id)}">${H(m.name)}</option>`).join('')}</select><input class="input tiny" type="date" data-trd><select class="select tiny" data-trb><option value="">kým…</option>${C.subjects.filter(z => !z.archived).map(z => `<option value="${H(z.id)}">${H(z.name)}</option>`).join('')}</select><button class="btn tiny" data-tradd>Přidat</button></span></td>
        <td><button class="btn tiny danger" data-stdel="${H(x.id)}">×</button></td></tr>`).join('')}</table>
      <div class="sc-add"><input class="input" data-newst-r placeholder="Role, např. Sestra ARO 3"><input class="input" data-newst-d placeholder="Oddělení"><button class="btn" data-newst>+ Pracovník</button></div>`;
  }
  function bindStaff(el, s) {
    el.querySelectorAll('[data-staff]').forEach(tr => {
      tr.querySelectorAll('[data-sk]').forEach(inp => inp.onchange = async () => { try { await rpc('rq_sim_staff_save', { p_id: tr.dataset.staff, p_patch: { [inp.dataset.sk]: inp.value } }); flash(inp); } catch (e) { toast(e.message, true); } });
      tr.querySelector('[data-tradd]').onclick = () => { const m = tr.querySelector('[data-trm]').value; if (!m) return toast('Vyberte výrobek.', true);
        act(rpc('rq_sim_training_save', { p_id: null, p_patch: { staff_id: tr.dataset.staff, model_id: m, trained: tr.querySelector('[data-trd]').value, by_id: tr.querySelector('[data-trb]').value } }), 'Instruktáž přidána.'); };
    });
    el.querySelectorAll('[data-trdel]').forEach(b => b.onclick = () => act(rpc('rq_sim_training_delete', { p_id: +b.dataset.trdel }), 'Instruktáž odebrána.'));
    el.querySelectorAll('[data-stdel]').forEach(b => b.onclick = () => { if (confirm('Smazat pracovníka i jeho instruktáže?')) act(rpc('rq_sim_staff_delete', { p_id: b.dataset.stdel }), 'Smazáno.'); });
    el.querySelector('[data-newst]')?.addEventListener('click', () => { const r = el.querySelector('[data-newst-r]').value.trim(); if (!r) return toast('Zadejte roli.', true);
      act(rpc('rq_sim_staff_save', { p_id: null, p_patch: { holder_id: s.id, role: r, department: el.querySelector('[data-newst-d]').value.trim() } }), 'Pracovník přidán.'); });
  }
  const EV_KINDS = ['Instalace', 'BTK', 'Oprava', 'Elektrorevize', 'Ověření', 'Kalibrace', 'Přejímací zkouška', 'Zkouška dlouhodobé stability', 'Zkouška provozní stálosti', 'Aktualizace SW', 'Vyřazení'];
  function relDetails(r) {
    const fs = [...(cfg().relation_fields || []), ...(rk(r.kind).fields || [])];
    return fs.filter(f => r.data?.[f.id] !== undefined && r.data[f.id] !== '').map(f => `${H(f.label)}: ${H(listVal(f, r.data[f.id]))}`).join(' · ');
  }
  function relTable(rels, own) {
    if (!rels.length) return '<p class="fine">Žádné vztahy.</p>';
    return `<table class="sc-tbl"><tr><th>${own ? 'Vztah' : 'Kdo'}</th><th>${own ? 'K čemu' : 'Vztah'}</th><th>Podrobnosti</th><th></th></tr>${rels.map(r => `<tr><td>${own ? H(rk(r.kind).label) : `<a href="#" data-gosub="${H(r.subject_id)}">${H(sub(r.subject_id)?.name || '?')}</a>`}</td>
      <td>${own ? (r.target_kind === 'subject' ? `<a href="#" data-gosub="${H(r.target_id)}">${H(targetName(r))}</a>` : H(targetName(r))) : H(rk(r.kind).label)}</td>
      <td class="fine">${relDetails(r)}</td>
      <td class="sc-nowrap"><button class="btn tiny" data-rel="${r.id}">Upravit</button>${own ? ` <button class="btn tiny danger" data-reldel="${r.id}">×</button>` : ''}</td></tr>`).join('')}</table>`;
  }
  function bindSubject(el, s) {
    bindFields(el.querySelector('.sc-fields'), () => s.data, async d => { s.data = d; await save('subject', s.id, { data: d }); }, () => render(), subFields(stype(s.type)));
    el.querySelector('[data-name]').onchange = async e => { try { await save('subject', s.id, { name: e.target.value }); s.name = e.target.value; flash(e.target); } catch (er) { toast(er.message, true); } };
    el.querySelector('[data-type]').onchange = e => act(save('subject', s.id, { type: e.target.value }), 'Typ změněn.');
    el.querySelector('[data-archsub]').onclick = () => act(save('subject', s.id, { archived: !s.archived }), s.archived ? 'Obnoveno.' : 'Archivováno.');
    el.querySelector('[data-delsub]').onclick = () => { if (confirm(`Smazat „${s.name}“? (Jde jen u nepoužitého subjektu, jinak archivujte.)`)) act(rpc('rq_sim_cat_delete', { p_kind: 'subject', p_id: s.id }).then(() => { selSub = null; }), 'Smazáno.'); };
    el.querySelectorAll('[data-gosub]').forEach(a => a.onclick = e => { e.preventDefault(); selSub = a.dataset.gosub; render(); window.scrollTo(0, 0); });
    el.querySelectorAll('[data-openprod]').forEach(b => b.onclick = () => { selProd = b.dataset.openprod; setPage('simprod'); });
    el.querySelector('[data-newmodel]')?.addEventListener('click', () => {
      const p = el.querySelector('[data-newmodel-p]').value, n = el.querySelector('[data-newmodel-n]').value.trim();
      if (!p || !n) return toast('Vyberte druh produktu a zadejte obchodní název.', true);
      act(save('model', null, { product_id: p, manufacturer_id: s.id, name: n }), 'Výrobek přidán.');
    });
    el.querySelector('[data-newunit]').onclick = () => { const m = el.querySelector('[data-newunit-m]').value; if (!m) return toast('Vyberte výrobek.', true);
      act(save('unit', null, { model_id: m, holder_id: s.id, data: { stav: 'V provozu', sw: model(m)?.data?.sw } }), 'Kus přidán – doplňte výrobní číslo a další údaje.'); };
    el.querySelectorAll('[data-unit]').forEach(b => b.onclick = () => unitDialog(C.units.find(u => u.id === b.dataset.unit)));
    const kSel = el.querySelector('[data-newrel-k]'), tSel = el.querySelector('[data-newrel-t]');
    kSel.onchange = () => { const k = rk(kSel.value); tSel.disabled = !kSel.value;
      const okT = x => !k.target_types || k.target_types.includes(x.type);
      tSel.innerHTML = !kSel.value ? '<option value="">nejdřív zvolte druh</option>' : k.target === 'subject'
        ? `<option value="">${k.target_types ? H(k.target_types.map(x => stype(x).label).join(' / ')) : 'Subjekt'}…</option>${C.subjects.filter(x => x.id !== s.id && !x.archived && okT(x)).map(x => `<option value="${H(x.id)}">${H(x.name)}${k.target_types ? '' : ` (${H(stype(x.type).label)})`}</option>`).join('')}`
        : `<option value="">Výrobek…</option>${C.models.filter(m => !m.archived).map(m => `<option value="${H(m.id)}">${H(modelName(m))}</option>`).join('')}`; };
    el.querySelector('[data-newrel]').onclick = () => { if (!kSel.value || !tSel.value) return toast('Zvolte druh vztahu a cíl.', true);
      act(rpc('rq_sim_rel_save', { p_id: null, p_patch: { subject_id: s.id, kind: kSel.value, target_kind: rk(kSel.value).target, target_id: tSel.value, data: {} } }).then(id => relDialog({ id })), null); };
    el.querySelectorAll('[data-rel]').forEach(b => b.onclick = () => relDialog(C.relations.find(r => r.id === +b.dataset.rel)));
    bindStaff(el, s);
    el.querySelectorAll('[data-reldel]').forEach(b => b.onclick = () => { if (confirm('Smazat vztah?')) act(rpc('rq_sim_rel_delete', { p_id: +b.dataset.reldel }), 'Vztah smazán.'); });
  }
  function dialog(title, inner, onBind) {
    document.getElementById('scDlg')?.remove();
    const box = document.createElement('div'); box.id = 'scDlg'; box.className = 'sim-overlay';
    box.innerHTML = `<div class="sim-modal" style="width:min(760px,100%)"><h2>${H(title)}</h2><div data-body>${inner}</div><div class="modal-actions"><button class="btn accent" data-x>Hotovo</button></div></div>`;
    document.body.appendChild(box);
    box.querySelector('[data-x]').onclick = async () => { box.remove(); await load(true); render(); };
    onBind(box);
  }
  function unitDialog(u) {
    if (!u) return;
    const m = model(u.model_id);
    dialog(`Kus – ${modelName(m)}`, `<div class="sc-fields">${(cfg().unit_fields || []).map(f => fieldInput(f, u.data?.[f.id], f.id)).join('')}
      <label class="sc-f"><span>U subjektu</span><select class="select" data-holder><option value="">—</option>${C.subjects.filter(s => !s.archived).map(s => `<option value="${H(s.id)}"${s.id === u.holder_id ? ' selected' : ''}>${H(s.name)}</option>`).join('')}</select></label></div>
      <h3>Historie kusu</h3><table class="sc-tbl"><tr><th>Datum</th><th>Úkon</th><th>Kdo</th><th>Výsledek</th><th>Poznámka</th><th></th></tr>${(C.unit_events || []).filter(e => e.unit_id === u.id).map(e => `<tr data-uev="${e.id}"><td><input class="input" type="date" data-ek="happened" value="${H(e.happened || '')}"></td>
        <td><select class="select" data-ek="kind">${[...new Set([...EV_KINDS, e.kind])].map(k => `<option${k === e.kind ? ' selected' : ''}>${H(k)}</option>`).join('')}</select></td>
        <td><select class="select" data-ek="by_id"><option value=""></option>${C.subjects.filter(z => !z.archived || z.id === e.by_id).map(z => `<option value="${H(z.id)}"${z.id === e.by_id ? ' selected' : ''}>${H(z.name)}</option>`).join('')}</select></td>
        <td><input class="input" data-ek="result" value="${H(e.result)}" style="width:100px"></td><td><input class="input" data-ek="note" value="${H(e.note)}"></td><td><button class="btn tiny danger" data-uevdel="${e.id}">×</button></td></tr>`).join('')}</table>
      <p><button class="btn tiny" data-uevadd>+ záznam do historie</button></p>
      <p><button class="btn tiny" data-uarch>${u.archived ? 'Obnovit' : 'Archivovat kus'}</button> <button class="btn tiny danger" data-udel>Smazat kus</button></p>`, box => {
      bindFields(box, () => u.data, async d => { u.data = d; await save('unit', u.id, { data: d }); }, null, cfg().unit_fields);
      box.querySelector('[data-holder]').onchange = async e => { try { await save('unit', u.id, { holder_id: e.target.value }); flash(e.target); } catch (er) { toast(er.message, true); } };
      box.querySelectorAll('[data-uev]').forEach(tr => tr.querySelectorAll('[data-ek]').forEach(inp => inp.onchange = async () => { try { await rpc('rq_sim_unit_event_save', { p_id: +tr.dataset.uev, p_patch: { [inp.dataset.ek]: inp.value } }); flash(inp); } catch (e) { toast(e.message, true); } }));
      box.querySelectorAll('[data-uevdel]').forEach(b => b.onclick = async () => { await rpc('rq_sim_unit_event_delete', { p_id: +b.dataset.uevdel }); await load(true); unitDialog(C.units.find(x => x.id === u.id)); });
      box.querySelector('[data-uevadd]').onclick = async () => { await rpc('rq_sim_unit_event_save', { p_id: null, p_patch: { unit_id: u.id, kind: 'BTK' } }); await load(true); unitDialog(C.units.find(x => x.id === u.id)); };
      box.querySelector('[data-uarch]').onclick = async () => { await save('unit', u.id, { archived: !u.archived }); box.querySelector('[data-x]').click(); };
      box.querySelector('[data-udel]').onclick = async () => { if (!confirm('Smazat kus?')) return; try { await rpc('rq_sim_cat_delete', { p_kind: 'unit', p_id: u.id }); box.querySelector('[data-x]').click(); } catch (e) { toast(e.message, true); } };
    });
  }
  function relDialog(r0) {
    let r = r0 && r0.subject_id ? r0 : null;
    if (!r) { load(true).then(() => { const x = C.relations.find(y => y.id === r0?.id); if (x) relDialog(x); else render(); }); return; }
    const k = rk(r.kind), fs = [...(cfg().relation_fields || []), ...(k.fields || [])];
    const body = () => {
      let scope = '';
      if (k.covers_models && r.target_kind === 'subject') {
        const ms = C.models.filter(m => m.manufacturer_id === r.target_id && !m.archived), v = r.data?.vyrobky, all = !Array.isArray(v);
        scope = `<div class="sc-f sc-wide"><span>Na které výrobky výrobce se vztah vztahuje</span>
          <label class="sc-bool" style="margin-top:4px"><input type="radio" name="scScope" value="all"${all ? ' checked' : ''}> všechny ZP výrobce (i budoucí)</label>
          <label class="sc-bool" style="margin-top:4px"><input type="radio" name="scScope" value="sel"${all ? '' : ' checked'}> jen vybrané výrobky:</label>
          <div class="sc-multi" data-scope>${ms.map(m => `<label><input type="checkbox" value="${H(m.id)}"${!all && v.includes(m.id) ? ' checked' : ''}${all ? ' disabled' : ''}> ${H(m.name)}</label>`).join('') || '<span class="fine">Výrobce zatím nemá žádné výrobky.</span>'}</div></div>`;
      }
      return `<div class="sc-fields">${scope}${fs.map(f => fieldInput(f, r.data?.[f.id], f.id)).join('')}</div>`;
    };
    const saveD = async d => { r.data = d; await rpc('rq_sim_rel_save', { p_id: r.id, p_patch: { data: d } }); };
    dialog(`${sub(r.subject_id)?.name} – ${k.label} – ${sub(r.target_id)?.name || targetName(r)}`, body(), function bindAll(box) {
      const b = box.querySelector('[data-body]');
      bindFields(b, () => r.data, saveD, () => { b.innerHTML = body(); bindAll(box); }, fs);
      b.querySelectorAll('input[name=scScope]').forEach(x => x.onchange = async () => { const d = { ...(r.data || {}) };
        if (x.value === 'all') delete d.vyrobky; else d.vyrobky = []; await saveD(d); b.innerHTML = body(); bindAll(box); });
      b.querySelectorAll('[data-scope] input').forEach(x => x.onchange = async () => { const d = { ...(r.data || {}) };
        d.vyrobky = [...b.querySelectorAll('[data-scope] input:checked')].map(y => y.value); try { await saveD(d); flash(b.querySelector('[data-scope]')); } catch (e) { toast(e.message, true); } });
    });
  }

  /* ---------- Produkty ---------- */
  const kinds = () => cfg().product_kinds || [{ id: 'zp', label: 'Zdravotnický prostředek' }];
  const pkind = p => p.data?.kategorie || 'zp';
  const pFields = p => (cfg().product_fields || []).filter(f => !f.scope || f.scope === pkind(p));
  const PF = [['', 'Vše'], ['k:zp', 'Zdravotnické prostředky'], ['k:jiny', 'Jiné produkty'], ['f:mereni', 's měřicí funkcí'], ['f:izz', 'se zdrojem IZ'], ['f:software', 'se softwarem'], ['f:ai', 's AI']];
  function renderProducts(box) {
    const okF = p => !prodF || (prodF.startsWith('k:') ? pkind(p) === prodF.slice(2) : !!p.data?.[prodF.slice(2)]);
    const list = C.products.filter(p => (showArch || !p.archived) && okF(p) && (!q || (p.name + ' ' + JSON.stringify(p.data)).toLowerCase().includes(q.toLowerCase())));
    if (!selProd && list.length) selProd = list[0].id;
    const p = prod(selProd);
    box.innerHTML = `<div class="page-head"><div><div class="eyebrow">SIMULACE / KATALOG</div><h1>Produkty</h1>
      <p>Druhy produktů – zdravotnické prostředky i jiné produkty (IT systémy, software…) – a jejich vlastnosti. Výrobky konkrétních výrobců vlastnosti dědí a smí je přepsat; kusy evidují subjekty.</p></div>
      <div class="head-actions"><button class="btn accent" data-newprod>+ Druh produktu</button></div></div>
      <div class="sc-chips">${PF.map(([v, l]) => `<button class="sc-chip${v === prodF ? ' on' : ''}" data-pf="${v}">${H(l)}</button>`).join('')}</div>
      <div class="sc-split"><aside class="sc-list"><input class="input" placeholder="Hledat…" data-q value="${H(q)}"><label class="fine"><input type="checkbox" data-arch${showArch ? ' checked' : ''}> i archivované</label>
        ${kinds().map(k => { const xs = list.filter(x => pkind(x) === k.id); return xs.length ? `<div class="sc-grp">${H(k.label)}</div>${xs.map(x => `<button class="sc-item${x.id === selProd ? ' on' : ''}${x.archived ? ' arch' : ''}" data-sel="${H(x.id)}">${H(x.name)}<small>${plural(C.models.filter(m => m.product_id === x.id).length, 'výrobek', 'výrobky', 'výrobků')}${x.data?.trida ? ' · třída ' + H(x.data.trida) : ''}</small></button>`).join('')}` : ''; }).join('') || '<p class="fine">Nic neodpovídá filtru.</p>'}
      </aside><section class="sc-detail">${p ? productDetail(p) : '<p class="fine">Vyberte produkt.</p>'}</section></div>`;
    box.querySelector('[data-q]').oninput = e => { q = e.target.value; clearTimeout(box._t); box._t = setTimeout(() => { render(); const i = box.querySelector('[data-q]'); i.focus(); i.setSelectionRange(q.length, q.length); }, 250); };
    box.querySelector('[data-arch]').onchange = e => { showArch = e.target.checked; render(); };
    box.querySelectorAll('[data-pf]').forEach(b => b.onclick = () => { prodF = b.dataset.pf; selProd = null; render(); });
    box.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => { selProd = b.dataset.sel; render(); });
    box.querySelector('[data-newprod]').onclick = () => { const kat = prodF === 'k:jiny' ? 'jiny' : 'zp';
      act(save('product', null, { name: kat === 'zp' ? 'Nový zdravotnický prostředek' : 'Nový produkt', data: { kategorie: kat } }).then(id => { selProd = id; }), 'Produkt založen.'); };
    if (p) bindProduct(box.querySelector('.sc-detail'), p);
  }
  function productDetail(p) {
    const d = p.data || {}, models = C.models.filter(m => m.product_id === p.id);
    return `<div class="sc-prod-main"><div class="sc-head"><input class="input sc-name" data-pname value="${H(p.name)}">
        <select class="select" data-pkind>${kinds().map(k => `<option value="${H(k.id)}"${k.id === pkind(p) ? ' selected' : ''}>${H(k.label)}</option>`).join('')}</select>
        <button class="btn tiny" data-archprod>${p.archived ? 'Obnovit z archivu' : 'Archivovat'}</button><button class="btn tiny danger" data-delprod>Smazat</button></div>
      <p class="fine">ID ${H(p.id)} · vlastnosti druhu produktu (výrobky je zdědí)</p>
      <div class="sc-fields">${visibleFields(pFields(p), d).map(f => fieldInput(f, d[f.id], f.id)).join('')}</div></div>
      <h3>Výrobky výrobců (${models.length})</h3>
      ${models.map(m => modelCard(m, p)).join('') || '<p class="fine">Zatím žádný výrobce tento produkt nevyrábí.</p>'}
      <div class="sc-add"><select class="select" data-newmodel-m><option value="">Výrobce…</option>${C.subjects.filter(s => s.type === 'vyrobce' && !s.archived).map(s => `<option value="${H(s.id)}">${H(s.name)}</option>`).join('')}</select><input class="input" data-newmodel-n placeholder="Obchodní název"><button class="btn" data-newmodel>+ Výrobek</button></div>`;
  }
  const inheritable = f => !['heading', 'table', 'multi'].includes(f.type);
  function modelCard(m, p) {
    const d = m.data || {}, pf = pFields(p).filter(inheritable), over = pf.filter(f => f.id in d);
    const rels = C.relations.filter(r => covers(r, m)), units = C.units.filter(u => u.model_id === m.id);
    const holders = {}; units.forEach(u => { const n = sub(u.holder_id)?.name || '(bez subjektu)'; holders[n] = (holders[n] || 0) + 1; });
    return `<details class="sc-model${m.archived ? ' arch' : ''}" data-model="${H(m.id)}"><summary><b>${H(m.name)}</b> <span class="fine">${H(sub(m.manufacturer_id)?.name || '?')} · ${plural(units.length, 'kus', 'kusy', 'kusů')} · ${plural(rels.length, 'vztah', 'vztahy', 'vztahů')}${over.length ? ` · přepsáno: ${over.map(f => H(f.label)).join(', ')}` : ''}</span></summary>
      <div class="sc-head"><input class="input sc-name" data-mk="name" value="${H(m.name)}"><select class="select" data-mk="manufacturer_id">${C.subjects.filter(s => s.type === 'vyrobce').map(s => `<option value="${H(s.id)}"${s.id === m.manufacturer_id ? ' selected' : ''}>${H(s.name)}</option>`).join('')}</select>
        <button class="btn tiny" data-march>${m.archived ? 'Obnovit' : 'Archivovat'}</button><button class="btn tiny danger" data-mdel>Smazat</button></div>
      <div class="sc-fields" data-mfields>${(cfg().model_fields || []).map(f => fieldInput(f, d[f.id], f.id)).join('')}</div>
      <h4>Vlastnosti zděděné z druhu produktu</h4>
      <table class="sc-tbl" data-mover>${visibleFields(pf, { ...p.data, ...d }).map(f => { const own = f.id in d, val = own ? d[f.id] : p.data?.[f.id];
        return `<tr><td>${H(f.label)}</td><td>${own ? `<span class="sc-over">${cellInput(f, val, `data-ofk="${H(f.id)}" data-ft="${H(f.type || 'text')}"`)}</span>` : `<span class="fine">${H(f.type === 'bool' ? (val ? 'ano' : 'ne') : val ?? '—')}</span>`}</td>
          <td>${own ? `<button class="btn tiny" data-unover="${H(f.id)}">Zpět na zděděné</button>` : `<button class="btn tiny" data-over="${H(f.id)}">Přepsat</button>`}</td></tr>`; }).join('')}</table>
      <h4>Dodávky (${(C.deliveries || []).filter(x => x.model_id === m.id).length})</h4>
      <table class="sc-tbl" data-dlv="${H(m.id)}"><tr><th>Datum</th><th>Odběratel</th><th>Země</th><th>Počet ks</th><th>Verze SW (nyní)</th><th>Poznámka</th><th></th></tr>
        ${(C.deliveries || []).filter(x => x.model_id === m.id).map(x => `<tr data-dl="${x.id}"><td><input class="input" type="date" data-dk="delivered" value="${H(x.delivered || '')}"></td>
          <td><select class="select" data-dk="customer_id">${C.subjects.filter(z => !z.archived || z.id === x.customer_id).map(z => `<option value="${H(z.id)}"${z.id === x.customer_id ? ' selected' : ''}>${H(z.name)}</option>`).join('')}</select></td>
          <td><input class="input" data-dk="country" value="${H(x.country)}" style="width:60px"></td><td><input class="input" type="number" min="1" data-dk="quantity" value="${H(x.quantity)}" style="width:80px"></td>
          <td><input class="input" data-dk="sw" value="${H(x.sw)}" style="width:80px"></td><td><input class="input" data-dk="note" value="${H(x.note)}"></td><td><button class="btn tiny danger" data-dldel="${x.id}">×</button></td></tr>`).join('')}
        <tr><td colspan="7" class="fine">Celkem dodáno ${(C.deliveries || []).filter(x => x.model_id === m.id).reduce((a, x) => a + (x.quantity || 0), 0)} ks.</td></tr></table>
      <div class="sc-add"><select class="select" data-dlnew-c><option value="">Odběratel…</option>${C.subjects.filter(z => !z.archived && z.id !== m.manufacturer_id).map(z => `<option value="${H(z.id)}">${H(z.name)} (${H(stype(z.type).label)})</option>`).join('')}</select>
        <input class="input" type="number" min="1" data-dlnew-q placeholder="Počet ks" style="width:110px"><input class="input" data-dlnew-sw placeholder="Verze SW" style="width:110px"><input class="input" data-dlnew-co placeholder="Země" value="CZ" style="width:70px"><button class="btn" data-dlnew>+ Dodávka</button></div>
      <h4>Kdo s výrobkem pracuje</h4>
      <ul class="sc-who"><li><b>${H(sub(m.manufacturer_id)?.name || '?')}</b> – výrobce</li>
        ${rels.map(r => `<li><b>${H(sub(r.subject_id)?.name || '?')}</b> – ${H(rk(r.kind).label)}${r.target_kind === 'subject' ? (Array.isArray(r.data?.vyrobky) ? ' (vybrané výrobky)' : ' (všechny ZP výrobce)') : ''}${r.data?.cislo ? ` (${H(r.data.cislo)})` : ''}${r.data?.do ? `, do ${H(fmtDate(r.data.do))}` : ''}</li>`).join('')}
        ${Object.entries(holders).map(([n, k]) => `<li><b>${H(n)}</b> – provozuje ${plural(k, 'kus', 'kusy', 'kusů')}</li>`).join('')}</ul>
      <p class="fine">Vztahy (distribuce, servis, certifikát…) zadáte u subjektu v Subjektech.</p></details>`;
  }
  function bindProduct(el, p) {
    const main = el.querySelector('.sc-prod-main');
    bindFields(main.querySelector('.sc-fields'), () => p.data, async d => { p.data = d; await save('product', p.id, { data: d }); }, () => render(), pFields(p));
    main.querySelector('[data-pname]').onchange = async e => { try { await save('product', p.id, { name: e.target.value }); p.name = e.target.value; flash(e.target); } catch (er) { toast(er.message, true); } };
    main.querySelector('[data-pkind]').onchange = e => act(save('product', p.id, { data: { ...(p.data || {}), kategorie: e.target.value } }), null);
    el.querySelector('[data-archprod]').onclick = () => act(save('product', p.id, { archived: !p.archived }), p.archived ? 'Obnoveno.' : 'Archivováno.');
    el.querySelector('[data-delprod]').onclick = () => { if (confirm(`Smazat „${p.name}“?`)) act(rpc('rq_sim_cat_delete', { p_kind: 'product', p_id: p.id }).then(() => { selProd = null; }), 'Smazáno.'); };
    el.querySelector('[data-newmodel]').onclick = () => { const s = el.querySelector('[data-newmodel-m]').value, n = el.querySelector('[data-newmodel-n]').value.trim();
      if (!s || !n) return toast('Vyberte výrobce a zadejte obchodní název.', true);
      act(save('model', null, { product_id: p.id, manufacturer_id: s, name: n }), 'Výrobek přidán.'); };
    el.querySelectorAll('[data-model]').forEach(card => {
      const m = model(card.dataset.model); if (!m) return;
      card.addEventListener('toggle', () => { card.open ? openModels.add(m.id) : openModels.delete(m.id); });
      if (openModels.has(m.id)) card.open = true;
      bindFields(card.querySelector('[data-mfields]'), () => m.data, async d => { m.data = d; await save('model', m.id, { data: d }); }, () => render(), cfg().model_fields);
      card.querySelectorAll('[data-ofk]').forEach(inp => inp.addEventListener('change', async () => {
        const d = { ...(m.data || {}) }, v = readVal(inp); d[inp.dataset.ofk] = inp.dataset.ft === 'bool' ? !!inp.checked : (v ?? ''); m.data = d;
        try { await save('model', m.id, { data: d }); flash(inp); } catch (e) { toast(e.message, true); }
      }));
      card.querySelectorAll('[data-mk]').forEach(inp => inp.addEventListener('change', () => act(save('model', m.id, { [inp.dataset.mk]: inp.value }), null)));
      card.querySelectorAll('[data-over]').forEach(b => b.onclick = () => { const d = { ...(m.data || {}) }; d[b.dataset.over] = p.data?.[b.dataset.over] ?? (pfDef(b.dataset.over)?.type === 'bool' ? false : ''); act(save('model', m.id, { data: d }), null); });
      card.querySelectorAll('[data-unover]').forEach(b => b.onclick = () => { const d = { ...(m.data || {}) }; delete d[b.dataset.unover]; act(save('model', m.id, { data: d }), null); });
      card.querySelectorAll('[data-dl]').forEach(tr => tr.querySelectorAll('[data-dk]').forEach(inp => inp.addEventListener('change', async () => {
        try { await rpc('rq_sim_delivery_save', { p_id: +tr.dataset.dl, p_patch: { [inp.dataset.dk]: inp.dataset.dk === 'quantity' ? +inp.value : inp.value } }); const x = C.deliveries.find(y => y.id === +tr.dataset.dl); if (x) x[inp.dataset.dk] = inp.dataset.dk === 'quantity' ? +inp.value : inp.value; flash(inp); } catch (e) { toast(e.message, true); } })));
      card.querySelectorAll('[data-dldel]').forEach(b => b.onclick = () => { if (confirm('Smazat dodávku?')) act(rpc('rq_sim_delivery_delete', { p_id: +b.dataset.dldel }), 'Dodávka smazána.'); });
      card.querySelector('[data-dlnew]').onclick = () => { const c = card.querySelector('[data-dlnew-c]').value, q = +card.querySelector('[data-dlnew-q]').value || 0;
        if (!c || q < 1) return toast('Vyberte odběratele a zadejte počet kusů.', true);
        act(rpc('rq_sim_delivery_save', { p_id: null, p_patch: { model_id: m.id, supplier_id: m.manufacturer_id, customer_id: c, quantity: q, sw: card.querySelector('[data-dlnew-sw]').value, country: card.querySelector('[data-dlnew-co]').value || 'CZ' } }), 'Dodávka přidána.'); };
      card.querySelector('[data-march]').onclick = () => act(save('model', m.id, { archived: !m.archived }), null);
      card.querySelector('[data-mdel]').onclick = () => { if (confirm(`Smazat výrobek „${m.name}“?`)) act(rpc('rq_sim_cat_delete', { p_kind: 'model', p_id: m.id }), 'Smazáno.'); };
    });
  }
  const openModels = new Set();
  const pfDef = id => (cfg().product_fields || []).find(f => f.id === id);

  /* ---------- Nastavení polí ---------- */
  const TYPES = [['text', 'Text'], ['number', 'Číslo'], ['date', 'Datum'], ['bool', 'Ano / ne'], ['select', 'Výběr'], ['multi', 'Více možností'], ['subject', 'Odkaz na subjekt'], ['heading', 'Nadpis oddílu'], ['table', 'Tabulka']];
  const slug = s => (s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'pole';
  function fieldsEditor(list, key, boolPool, opts = {}) {
    return `<table class="sc-tbl sc-cfg"><tr><th>Popisek</th><th>Typ</th><th>Možnosti / nastavení</th>${boolPool ? '<th>Zobrazit jen když</th>' : ''}${opts.scope ? '<th>Platí pro</th>' : ''}${opts.list ? '<th>V seznamu</th>' : ''}<th>ID</th><th></th></tr>
      ${list.map((f, i) => `<tr><td><input class="input" data-cf="${key}.${i}.label" value="${H(f.label)}"></td>
        <td><select class="select" data-cf="${key}.${i}.type">${TYPES.map(([v, l]) => `<option value="${v}"${(f.type || 'text') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></td>
        <td>${f.type === 'select' || f.type === 'multi' ? `<input class="input" data-cfopt="${key}.${i}" value="${H((f.options || []).join(', '))}" title="oddělte čárkou">`
          : f.type === 'subject' ? `<select class="select" data-cf="${key}.${i}.subject_type"><option value="">libovolný typ</option>${(cfgDraft.subject_types || []).map(t => `<option value="${H(t.id)}"${t.id === f.subject_type ? ' selected' : ''}>${H(t.label)}</option>`).join('')}</select>`
          : f.type === 'table' ? `<span class="fine">sloupce: ${H((f.columns || []).map(c => c.label).join(', ') || '—')}</span>` : ''}</td>
        ${boolPool ? `<td><select class="select" data-cf="${key}.${i}.when"><option value="">vždy</option>${boolPool.filter(b => b.id !== f.id).map(b => `<option value="${H(b.id)}"${b.id === f.when ? ' selected' : ''}>${H(b.label)}</option>`).join('')}</select></td>` : ''}
        ${opts.scope ? `<td><select class="select" data-cf="${key}.${i}.scope"><option value="">všechny produkty</option>${(cfgDraft.product_kinds || []).map(k => `<option value="${H(k.id)}"${k.id === f.scope ? ' selected' : ''}>${H(k.label)}</option>`).join('')}</select></td>` : ''}
        ${opts.list ? `<td>${f.type === 'heading' ? '' : `<input type="checkbox" data-cflist="${key}.${i}"${f.list ? ' checked' : ''}>`}</td>` : ''}
        <td class="fine">${H(f.id)}</td><td class="sc-nowrap"><button class="btn tiny" data-cmv="${key}.${i}.-1">↑</button><button class="btn tiny" data-cmv="${key}.${i}.1">↓</button><button class="btn tiny danger" data-cdel="${key}.${i}">×</button></td></tr>`).join('')}</table>
      <button class="btn tiny" data-cadd="${key}">+ pole</button>`;
  }
  const cget = p => p.split('.').reduce((o, k) => o?.[/^\d+$/.test(k) ? +k : k], cfgDraft);
  function renderConfig(box) {
    if (!cfgDraft) cfgDraft = JSON.parse(JSON.stringify(cfg()));
    const D = cfgDraft; D.subject_groups = D.subject_groups || []; D.common_subject_fields = D.common_subject_fields || [];
    const bools = L => (L || []).filter(f => f.type === 'bool');
    const relTypes = k => `<div class="sc-multi" data-cfrt="${k}">${(D.subject_types || []).map(t => `<label><input type="checkbox" value="${H(t.id)}"${(D.relation_kinds[k].target_types || []).includes(t.id) ? ' checked' : ''}> ${H(t.label)}</label>`).join('')}</div>`;
    box.innerHTML = `<div class="page-head"><div><div class="eyebrow">SIMULACE / KATALOG</div><h1>Nastavení polí</h1>
      <p>Jaké údaje se u subjektů, produktů, výrobků, kusů a vztahů evidují. Nové pole se objeví ve formulářích; ve scénáři pak určíte, zda ho student uvidí. ID polí se nemění (scénáře na ně odkazují). „V seznamu“ = sloupec v přehledu subjektů.</p></div>
      <div class="head-actions"><button class="btn" data-creset>Zahodit změny</button><button class="btn accent" data-csave>Uložit nastavení</button></div></div>
      <h2>Skupiny subjektů</h2><table class="sc-tbl sc-cfg">${D.subject_groups.map((g, i) => `<tr><td><input class="input" data-cf="subject_groups.${i}.label" value="${H(g.label)}"></td><td class="fine">${H(g.id)} · ${(D.subject_types || []).filter(t => t.group === g.id).length} typů</td><td class="sc-nowrap"><button class="btn tiny" data-cmv="subject_groups.${i}.-1">↑</button><button class="btn tiny" data-cmv="subject_groups.${i}.1">↓</button><button class="btn tiny danger" data-cdel="subject_groups.${i}">×</button></td></tr>`).join('')}</table>
      <button class="btn tiny" data-caddgrp>+ skupina</button>
      <h2>Společná pole všech subjektů</h2>${fieldsEditor(D.common_subject_fields, 'common_subject_fields', null, { list: true })}
      <h2>Typy subjektů</h2>${(D.subject_types || []).map((t, i) => `<details class="se-card"><summary><b>${H(t.label)}</b> <span class="fine">${H(D.subject_groups.find(g => g.id === t.group)?.label || 'bez skupiny')} · ${(t.fields || []).length} polí · ID ${H(t.id)}</span></summary>
        <div class="sc-fields"><label class="sc-f"><span>Název typu</span><input class="input" data-cf="subject_types.${i}.label" value="${H(t.label)}"></label>
        <label class="sc-f"><span>Skupina</span><select class="select" data-cf="subject_types.${i}.group"><option value="">—</option>${D.subject_groups.map(g => `<option value="${H(g.id)}"${g.id === t.group ? ' selected' : ''}>${H(g.label)}</option>`).join('')}</select></label></div>
        ${fieldsEditor(t.fields || [], `subject_types.${i}.fields`, bools(t.fields), { list: true })}
        <p><button class="btn tiny danger" data-cdel="subject_types.${i}">Smazat typ</button></p></details>`).join('')}
      <button class="btn tiny" data-caddtype>+ typ subjektu</button>
      <h2>Druh produktu</h2><p class="fine">„Zobrazit jen když“ – pole se ukáže, jen když je zaškrtnuta vlastnost (např. stanovené měřidlo jen u produktu s měřicí funkcí). „Platí pro“ – jen u zdravotnických prostředků, jen u jiných produktů, nebo u všech.</p>${fieldsEditor(D.product_fields || [], 'product_fields', bools(D.product_fields), { scope: true })}
      <h2>Výrobek výrobce</h2>${fieldsEditor(D.model_fields || [], 'model_fields', null)}
      <h2>Kus</h2>${fieldsEditor(D.unit_fields || [], 'unit_fields', null)}
      <h2>Druhy vztahů</h2><table class="sc-tbl sc-cfg"><tr><th>Název</th><th>Vztah k</th><th>Povolené typy cíle (nic = jakýkoli)</th><th>ID</th><th></th></tr>${(D.relation_kinds || []).map((k, i) => `<tr><td><input class="input" data-cf="relation_kinds.${i}.label" value="${H(k.label)}"></td>
        <td><select class="select" data-cf="relation_kinds.${i}.target"><option value="model"${k.target === 'model' ? ' selected' : ''}>výrobku</option><option value="subject"${k.target === 'subject' ? ' selected' : ''}>subjektu</option></select>
          ${k.target === 'subject' ? `<label class="fine"><input type="checkbox" data-cfcov="${i}"${k.covers_models ? ' checked' : ''}> s výběrem výrobků výrobce</label>` : ''}</td>
        <td>${k.target === 'subject' ? relTypes(i) : ''}</td><td class="fine">${H(k.id)}</td><td><button class="btn tiny danger" data-cdel="relation_kinds.${i}">×</button></td></tr>`).join('')}</table>
      <button class="btn tiny" data-caddrel>+ druh vztahu</button>
      <h2>Podrobnosti vztahů</h2>${fieldsEditor(D.relation_fields || [], 'relation_fields', null)}
      <p class="fine">Kódy pro jmenování oznámených subjektů (prov. nařízení (EU) 2017/2185): ${(D.codelists?.nb || []).length} kódů.</p>`;
    const setP = (p, v) => { const ks = p.split('.').map(k => /^\d+$/.test(k) ? +k : k), last = ks.pop(); const o = ks.reduce((a, k) => a[k], D); if (v === '' || v === undefined) delete o[last]; else o[last] = v; };
    box.querySelectorAll('[data-cf]').forEach(el => el.onchange = () => { setP(el.dataset.cf, el.value); if (el.tagName === 'SELECT') renderConfig(box); });
    box.querySelectorAll('[data-cfopt]').forEach(el => el.onchange = () => { cget(el.dataset.cfopt).options = el.value.split(',').map(x => x.trim()).filter(Boolean); });
    box.querySelectorAll('[data-cflist]').forEach(el => el.onchange = () => { const f = cget(el.dataset.cflist); if (el.checked) f.list = true; else delete f.list; });
    box.querySelectorAll('[data-cfcov]').forEach(el => el.onchange = () => { const k = D.relation_kinds[+el.dataset.cfcov]; if (el.checked) k.covers_models = true; else delete k.covers_models; });
    box.querySelectorAll('[data-cfrt]').forEach(el => el.querySelectorAll('input').forEach(ch => ch.onchange = () => { const k = D.relation_kinds[+el.dataset.cfrt], v = [...el.querySelectorAll('input:checked')].map(x => x.value); if (v.length) k.target_types = v; else delete k.target_types; }));
    box.querySelectorAll('[data-cdel]').forEach(b => b.onclick = () => { if (!confirm('Odebrat? Hodnoty u položek zůstanou uložené, jen se přestanou zobrazovat.')) return; const ks = b.dataset.cdel.split('.'), i = +ks.pop(); cget(ks.join('.')).splice(i, 1); renderConfig(box); });
    box.querySelectorAll('[data-cmv]').forEach(b => b.onclick = () => { const ks = b.dataset.cmv.split('.'), d = +ks.pop(), i = +ks.pop(), L = cget(ks.join('.')), j = i + d; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; renderConfig(box); });
    box.querySelectorAll('[data-cadd]').forEach(b => b.onclick = () => { const L = cget(b.dataset.cadd) || []; const label = prompt('Popisek nového pole:'); if (!label) return;
      let id = slug(label); const ids = new Set(L.map(f => f.id)); while (ids.has(id)) id += '_2'; L.push({ id, label, type: 'text' }); renderConfig(box); });
    box.querySelector('[data-caddgrp]').onclick = () => { const label = prompt('Název nové skupiny subjektů:'); if (!label) return; D.subject_groups.push({ id: slug(label), label }); renderConfig(box); };
    box.querySelector('[data-caddtype]').onclick = () => { const label = prompt('Název nového typu subjektu:'); if (!label) return; let id = slug(label); while (D.subject_types.some(t => t.id === id)) id += '_2'; D.subject_types.push({ id, label, group: grp || D.subject_groups[D.subject_groups.length - 1]?.id || '', fields: [] }); renderConfig(box); };
    box.querySelector('[data-caddrel]').onclick = () => { const label = prompt('Název druhu vztahu (např. „Pronajímá“):'); if (!label) return; (D.relation_kinds = D.relation_kinds || []).push({ id: slug(label), label, target: 'model' }); renderConfig(box); };
    box.querySelector('[data-creset]').onclick = () => { cfgDraft = null; renderConfig(box); };
    box.querySelector('[data-csave]').onclick = async () => { try { await rpc('rq_sim_cat_config', { p_config: D }); await load(true); cfgDraft = null; renderConfig(box); toast('Nastavení uloženo.'); } catch (e) { toast(e.message, true); } };
  }

  let pageNow = 'simsub';
  async function render(p) {
    if (p) { if (p !== pageNow) q = ''; pageNow = p; }
    const box = document.getElementById(pageNow === 'simsub' ? 'simSubContent' : pageNow === 'simprod' ? 'simProdContent' : 'simCfgContent'); if (!box) return;
    if (!C) { box.innerHTML = '<p class="fine">Načítám…</p>'; try { await load(); } catch (e) { box.innerHTML = `<div class="notice">${H(e.message)}</div>`; return; } }
    if (pageNow === 'simsub') renderSubjects(box); else if (pageNow === 'simprod') renderProducts(box); else renderConfig(box);
  }
  return { render, load, data: () => C };
})();
