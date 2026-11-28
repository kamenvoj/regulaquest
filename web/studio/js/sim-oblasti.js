'use strict';
/* RegulaQuest Studio – Oblasti simulací (Vigilance, Správa ZP…): záložky oblastí, prostředí pro studenty
   (záložky, názvosloví, role studenta) a náhled pro studenta. Náhled kreslí stejný kód jako studentská část
   (sdilene/sim-pohled.js), takže redakce vidí přesně to, co studenti. */
window.RQSimPreview = (function () {
  // svět ze Studiového katalogu (stejný tvar jako snímek v průchodu)
  let W = null;
  async function world(force) {
    if (W && !force) return W;
    const c = await rpc('rq_sim_catalog', {}), live = L => (L || []).filter(x => !x.archived);
    W = { config: c.config, subjects: live(c.subjects), products: live(c.products), models: live(c.models), units: live(c.units), relations: c.relations || [], deliveries: c.deliveries || [], staff: live(c.staff), trainings: c.trainings || [], unit_events: c.unit_events || [] };
    return W;
  }
  // Ukázkový stav: start (seed) a posun o N dní; příprava se přeskočí
  function sample(def, seed, days) {
    let st = RQSim.start(def, seed || 1); if (st.phase === 'prep') st = RQSim.begin(def, st);
    if (days > 0) st = RQSim.advance(def, st, days * 24);
    return st;
  }
  // Vykreslí náhled do boxu; o = stav pohledu (záložka, zpráva…)
  function draw(box, def, area, st, o) {
    o.def = def; o.area = area; o.st = st;
    box.innerHTML = `<div class="sim-preview">${RQSimView.page(def, st, { ...o, preview: true, title: def.title, moduleLabel: area ? area.title : '' })}</div>`;
    RQSimView.bindView(box, o, () => draw(box, def, area, st, o));
  }
  return { world, sample, draw };
})();

window.RQSimAreas = (function () {
  let AREAS = null, sel = null, sub = 'sc', draft = null, pv = { sc: null, seed: 1, days: 3, o: { view: 0, open: null } };
  const H = s => esc(s == null ? '' : String(s));
  async function load(force) { if (!AREAS || force) AREAS = await rpc('rq_sim_areas', {}); if (!sel || !AREAS.some(a => a.id === sel)) sel = AREAS[0]?.id || null; return AREAS; }
  const area = id => (AREAS || []).find(a => a.id === (id || sel)) || null;
  const PT = { dashboard: 'Přehled', cases: 'Případy (určí scénář)', products: 'Produkty a dodávky (výrobce)', requests: 'Požadavky (objednávky)', staff: 'Personál a instruktáže', metrology: 'Metrologie', radiation: 'Ionizující záření', mail: 'Události / pošta', journal: 'Deník', sent: 'Odeslané', docs: 'Dokumentace (podklady)', evidence: 'Evidence ZP subjektu', directory: 'Adresář subjektů', spis: 'Spis (údaje o rolích – určí scénář)', text: 'Text' };

  // hlavička stránky Simulace: záložky oblastí + podzáložky
  function head(scenarios) {
    const a = area();
    return `<div class="page-head"><div><div class="eyebrow">SIMULACE / OBLASTI</div><h1>${H(a ? a.title : 'Simulace')}</h1><p>${H(a ? a.description : '')}</p></div>
        <div class="head-actions">${sub === 'sc' ? '<button class="btn accent" id="simNew">+ Nový scénář</button>' : ''}</div></div>
      <div class="sc-tiles sa-tabs">${(AREAS || []).map(x => `<button class="sc-tile${x.id === sel ? ' on' : ''}" data-area="${H(x.id)}"><b>${scenarios.filter(s => s.module === x.id).length}</b><span>${H(x.title)}</span></button>`).join('')}
        <button class="sc-tile" data-newarea><b>+</b><span>Nová oblast</span></button></div>
      <div class="se-tabs">${[['sc', 'Scénáře'], ['env', 'Prostředí pro studenty'], ['pv', 'Náhled pro studenta']].map(([k, l]) => `<button class="${k === sub ? 'on' : ''}" data-sub="${k}">${l}</button>`).join('')}</div>`;
  }
  function bindHead(box, rerender) {
    box.querySelectorAll('[data-area]').forEach(b => b.onclick = () => { sel = b.dataset.area; draft = null; pv.sc = null; rerender(); });
    box.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { sub = b.dataset.sub; rerender(); });
    box.querySelector('[data-newarea]')?.addEventListener('click', async () => {
      const title = prompt('Název nové oblasti (např. Veřejné zakázky):'); if (!title) return;
      const id = title.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
      try { await rpc('rq_sim_area_save', { p_id: id, p_patch: { title, environment: { panels: [{ id: 'prehled', type: 'dashboard', label: 'Přehled' }, { id: 'udalosti', type: 'mail', label: 'Události' }, { id: 'denik', type: 'journal', label: 'Deník' }] } } });
        await load(true); sel = id; sub = 'env'; rerender(); toast('Oblast založena – nastavte její prostředí.'); } catch (e) { toast(e.message, true); }
    });
  }

  // ---------- prostředí oblasti ----------
  async function envPage(box, rerender) {
    const a = area(); if (!a) { box.innerHTML = '<p class="fine">Žádná oblast.</p>'; return; }
    if (!draft) draft = JSON.parse(JSON.stringify({ title: a.title, description: a.description, environment: a.environment || {} }));
    let w = null; try { w = await RQSimPreview.world(); } catch { }
    const E = draft.environment, P = E.panels = E.panels || [], c = w?.config || {};
    const types = c.subject_types || [];
    const unitF = [{ id: 'inv', label: 'Inventární číslo' }, { id: 'sn', label: 'Výrobní číslo' }, ...(c.unit_fields || []).filter(f => !['inv', 'sn'].includes(f.id)), { id: 'vyrobce', label: 'Výrobce' }, ...(c.product_fields || []).filter(f => ['trida', 'btk', 'revize', 'mereni', 'izz'].includes(f.id))];
    const subjF = [...(c.common_subject_fields || []), ...types.flatMap(t => t.fields || [])].filter((f, i, L) => f.type !== 'heading' && f.type !== 'table' && L.findIndex(x => x.id === f.id) === i);
    const checks = (k, list, on) => `<span class="se-checks" data-echk="${H(k)}">${list.map(f => `<label><input type="checkbox" value="${H(f.id)}"${(on || []).includes(f.id) ? ' checked' : ''}> ${H(f.label)}</label>`).join('')}</span>`;
    box.querySelector('#saBody').innerHTML = `<p class="fine">Prostředí oblasti převezmou všechny její scénáře (pokud si scénář nezvolí vlastní rozvržení). Scénář dodá obsah: zprávy, role z katalogu, údaje ve spisu a úkony. Změna prostředí se projeví ve všech scénářích oblasti – zkontrolujte ji v Náhledu.</p>
      <div class="se-cols"><div><label class="se-f"><span>Název oblasti</span><input class="input" data-ek="title" value="${H(draft.title)}"></label>
        <label class="se-f"><span>Popis (vidí studenti u seznamu scénářů)</span><textarea class="input" rows="2" data-ek="description">${H(draft.description)}</textarea></label>
        <label class="se-f"><span>Role studenta (v hlavičce)</span><input class="input" data-ek="environment.student_role" value="${H(E.student_role)}" placeholder="např. Vigilance / PRRC"></label></div>
      <div><label class="se-f"><span>Organizace v hlavičce = role scénáře se značkou</span><input class="input" data-ek="environment.org_role" value="${H(E.org_role)}" placeholder="např. vyrobce, poskytovatel"></label>
        <p class="fine">Scénáře této oblasti mají mít roli s touto značkou (Role a svět); její název se ukáže v hlavičce, např. „Medivia Systems s.r.o.“.</p>
        <label class="se-f"><span>Název sloupce s úkony</span><input class="input" data-ek="environment.terms.actions" value="${H(E.terms?.actions)}" placeholder="Co uděláte"></label>
        <label class="se-f se-bool"><input type="checkbox" data-ekb="environment.journal_strip"${E.journal_strip ? ' checked' : ''}> Pod úkony zobrazit poslední záznamy deníku</label>
        <label class="se-f"><span>Druhy událostí (štítky zpráv, oddělte čárkou)</span><input class="input" data-ekl="environment.kinds" value="${H((E.kinds || []).join(', '))}"></label></div></div>
      <h3>Záložky prostředí</h3>
      ${P.map((p, i) => `<details class="se-card" open><summary><b>${H(p.label || PT[p.type])}</b> <span class="fine">${H(PT[p.type] || p.type)} · id ${H(p.id)}</span>
          <span class="se-move"><button class="btn tiny" data-emv="${i}.-1">↑</button><button class="btn tiny" data-emv="${i}.1">↓</button><button class="btn tiny danger" data-edel="${i}">×</button></span></summary>
        <div class="se-cols"><label class="se-f"><span>Název záložky</span><input class="input" data-ek="environment.panels.${i}.label" value="${H(p.label)}"></label>
          ${p.type === 'evidence' ? `<label class="se-f"><span>Evidence subjektu v roli (značka)</span><input class="input" data-ek="environment.panels.${i}.role" value="${H(p.role)}" placeholder="poskytovatel"></label>` : '<div></div>'}</div>
        ${p.type === 'evidence' ? `<div class="se-line"><span>Sloupce:</span>${checks(`environment.panels.${i}.fields`, unitF, p.fields)}</div>` : ''}
        ${p.type === 'directory' ? `<div class="se-line"><span>Typy subjektů:</span>${checks(`environment.panels.${i}.types`, types, p.types)}</div><div class="se-line"><span>Sloupce:</span>${checks(`environment.panels.${i}.fields`, subjF, p.fields)}</div>` : ''}
        ${p.type === 'text' ? `<label class="se-f"><span>Text</span><textarea class="input" rows="4" data-ek="environment.panels.${i}.body">${H(p.body)}</textarea></label>` : ''}
        ${p.type === 'products' ? '<p class="fine">Výrobky a dodávky výrobce v roli organizace (z katalogu). Scénář může přehled dodávek odkrýt až po úkonu.</p>' : ''}
        ${['staff', 'metrology', 'radiation', 'requests'].includes(p.type) ? '<p class="fine">Obsah z katalogu (organizace v hlavičce) a z průběhu simulace. Scénář může záložku skrýt (zapínatelné části).</p>' : ''}
        ${p.type === 'cases' ? '<p class="fine">Případy a údaje, které student určuje, definuje každý scénář (záložka Případy v editoru).</p>' : ''}
        ${p.type === 'spis' ? '<p class="fine">Které údaje a v jakém režimu (viditelné / na vyžádání / určí student) určuje každý scénář v záložce Pohled studenta.</p>' : ''}</details>`).join('')}
      <div class="se-addbar"><select class="select" data-eadd><option value="">+ Záložka…</option>${Object.entries(PT).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
        <button class="btn" data-ereset>Zahodit změny</button> <button class="btn accent" data-esave>Uložit prostředí</button></div>`;
    const el = box.querySelector('#saBody');
    const setP = (path, v) => { const ks = path.split('.').map(x => /^\d+$/.test(x) ? +x : x), last = ks.pop(); let o = draft; ks.forEach(k => { if (o[k] == null) o[k] = {}; o = o[k]; }); if (v === '' || v == null || (Array.isArray(v) && !v.length)) delete o[last]; else o[last] = v; };
    el.querySelectorAll('[data-ek]').forEach(i => i.onchange = () => setP(i.dataset.ek, i.value.trim()));
    el.querySelectorAll('[data-ekb]').forEach(i => i.onchange = () => setP(i.dataset.ekb, i.checked || undefined));
    el.querySelectorAll('[data-ekl]').forEach(i => i.onchange = () => setP(i.dataset.ekl, i.value.split(',').map(x => x.trim()).filter(Boolean)));
    el.querySelectorAll('[data-echk]').forEach(b => b.querySelectorAll('input').forEach(cb => cb.onchange = () => setP(b.dataset.echk, [...b.querySelectorAll('input:checked')].map(x => x.value))));
    el.querySelectorAll('[data-emv]').forEach(b => b.onclick = e => { e.preventDefault(); const [i, d] = b.dataset.emv.split('.').map(Number), j = i + d; if (j < 0 || j >= P.length) return; [P[i], P[j]] = [P[j], P[i]]; envPage(box, rerender); });
    el.querySelectorAll('[data-edel]').forEach(b => b.onclick = e => { e.preventDefault(); if (!confirm('Odebrat záložku z prostředí?')) return; P.splice(+b.dataset.edel, 1); envPage(box, rerender); });
    el.querySelector('[data-eadd]').onchange = e => { const t = e.target.value; if (!t) return; let id = t, n = 2; while (P.some(p => p.id === id)) id = t + n++; P.push({ id, type: t, label: PT[t].split(' ')[0] }); envPage(box, rerender); };
    el.querySelector('[data-ereset]').onclick = () => { draft = null; envPage(box, rerender); };
    el.querySelector('[data-esave]').onclick = async () => { try { await rpc('rq_sim_area_save', { p_id: a.id, p_patch: draft }); await load(true); draft = null; toast('Prostředí uloženo.'); rerender(); } catch (e) { toast(e.message, true); } };
  }

  // ---------- náhled pro studenta ----------
  async function previewPage(box, scenarios) {
    const a = area(), L = scenarios.filter(s => s.module === a?.id), el = box.querySelector('#saBody');
    if (!L.length) { el.innerHTML = '<p class="fine">Oblast zatím nemá žádný scénář. Náhled ukazuje prostředí naplněné scénářem – založte nejdřív scénář.</p>'; return; }
    if (!L.some(s => s.id === pv.sc)) pv.sc = L[0].id;
    let w; try { w = await RQSimPreview.world(); } catch (e) { el.innerHTML = `<div class="notice">${H(e.message)}</div>`; return; }
    const s = L.find(x => x.id === pv.sc), def = { ...s.definition, world: w };
    el.innerHTML = `<div class="sa-pvbar"><label>Scénář <select class="select" data-pvsc>${L.map(x => `<option value="${H(x.id)}"${x.id === pv.sc ? ' selected' : ''}>${H(x.title)}</option>`).join('')}</select></label>
        <label>Ukázka obsazení č. <input class="input tiny" type="number" min="1" data-pvseed value="${pv.seed}" style="width:70px"></label>
        <label>Stav po <input class="input tiny" type="number" min="0" step="0.5" data-pvdays value="${pv.days}" style="width:70px"> dnech</label>
        <span class="fine">Náhled je jen ukázka – úkony v něm nejdou provést. Celý průchod vyzkoušíte tlačítkem „▶ Vyzkoušet“ u scénáře – přímo tady ve Studiu.</span></div><div id="saPv"></div>`;
    let st; try { st = RQSimPreview.sample(def, pv.seed, pv.days); } catch (e) { el.querySelector('#saPv').innerHTML = `<div class="notice">Náhled se nepodařilo připravit: ${H(e.message)}</div>`; return; }
    RQSimPreview.draw(el.querySelector('#saPv'), def, a, st, pv.o);
    el.querySelector('[data-pvsc]').onchange = e => { pv.sc = e.target.value; pv.o = { view: 0, open: null }; previewPage(box, scenarios); };
    el.querySelector('[data-pvseed]').onchange = e => { pv.seed = Math.max(1, +e.target.value || 1); previewPage(box, scenarios); };
    el.querySelector('[data-pvdays]').onchange = e => { pv.days = Math.max(0, +e.target.value || 0); pv.o.open = null; previewPage(box, scenarios); };
  }
  return { load, area, head, bindHead, envPage, previewPage, sub: () => sub, sel: () => sel, list: () => AREAS || [] };
})();
