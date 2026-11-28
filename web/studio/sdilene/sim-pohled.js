/* RegulaQuest – pohled studenta v simulaci (společný: studentská část i náhled ve Studiu).
   Prostředí = prostředí oblasti (Vigilance, Správa ZP…) zděděné do scénáře, nebo vlastní rozvržení scénáře.
   Funkce vracejí HTML; obsluhu událostí (kliknutí) si dělá každá aplikace sama podle data-atributů. */
(function (root) {
  'use strict';
  const H = s => (root.esc ? root.esc(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));
  const PANEL = { dashboard: 'Přehled', mail: 'Pošta', spis: 'Spis', evidence: 'Evidence', directory: 'Adresář', text: 'Podklady', journal: 'Deník', sent: 'Odeslané', docs: 'Dokumentace' };
  const VIEW_TYPES = Object.keys(PANEL);
  const fmtPlain = v => { if (v === true) return 'ano'; if (v === false) return 'ne'; if (v == null || v === '') return '—'; if (Array.isArray(v)) return v.map(x => typeof x === 'object' ? Object.values(x).join(' ') : x).join(', ');
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split('-'); return `${+d}. ${+m}. ${y}`; } return String(v); };
  const textHtml = t => H(t || '').split(/\n{2,}/).map(p => /^- /m.test(p) ? `<ul>${p.split('\n').filter(l => l.trim()).map(l => `<li>${l.replace(/^- /, '')}</li>`).join('')}</ul>` : `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  const dur = h => { const d = Math.floor(h / 24 + 1e-9), r = Math.round(h - d * 24); return [d ? `${d} d` : '', r ? `${r} h` : ''].filter(Boolean).join(' ') || 'méně než hodina'; };
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  // Účinné prostředí: vlastní panely scénáře, nebo prostředí oblasti (+ nastavení panelů ze scénáře)
  function ui(def, area) {
    const env = (area && area.environment) || {}, own = def.ui && Array.isArray(def.ui.panels) && def.ui.panels.length && def.ui.inherit !== true;
    const cfg = (def.ui && def.ui.cfg) || {};
    const panels = own ? def.ui.panels : (env.panels || []).map(p => ({ ...p, ...(cfg[p.id] || {}) }));
    return { panels, own: !!own, terms: { actions: 'Co uděláte', ...(env.terms || {}), ...((def.ui && def.ui.terms) || {}) },
      student_role: (def.ui && def.ui.student_role) || env.student_role || '', org_role: (def.ui && def.ui.org_role) || env.org_role || '',
      journal_strip: (def.ui && def.ui.journal_strip) ?? env.journal_strip ?? false, kinds: env.kinds || [] };
  }
  function fieldLabel(def, id) {
    const c = def.world?.config || {}; const L = [...(c.common_subject_fields || []), ...(c.subject_types || []).flatMap(t => t.fields || []), ...(c.unit_fields || []), ...(c.model_fields || []), ...(c.product_fields || [])];
    return ({ name: 'Název', vyrobce: 'Výrobce', produkt: 'Druh produktu', drzitel: 'Držitel', vyrobek: 'Výrobek' })[id] || L.find(f => f.id === id)?.label || id;
  }
  const T = (def, st, s) => RQSim.text(def, st, s);
  const clock = (def, t) => RQSim.clock(def, t);

  // ---------- panely ----------
  function mailList(def, st, o, U) {
    const docsSep = U.panels.some(p => p.type === 'docs'), prep = new Set(def.prep_messages || []);
    let items = st.inbox.map((m, i) => ({ ...m, i })).filter(m => !(docsSep && prep.has(m.id))).reverse();
    const kinds = [...new Set(items.map(m => def.messages[m.id]?.kind).filter(Boolean))];
    if (o.kind) items = items.filter(m => def.messages[m.id]?.kind === o.kind);
    const cur = o.open != null ? st.inbox[o.open] : null, msg = cur && def.messages[cur.id];
    return `${kinds.length ? `<div class="sim-kinds"><button type="button" data-kind="" class="${o.kind ? '' : 'on'}">Vše</button>${kinds.map(k => `<button type="button" data-kind="${H(k)}" class="${o.kind === k ? 'on' : ''}">${H(k)}</button>`).join('')}</div>` : ''}
      <div class="sim-mail"><section class="sim-inbox" aria-label="Pošta"><ul>${items.map(m => { const mm = def.messages[m.id] || {}; return `<li><button type="button" data-msg="${m.i}" class="${m.i === o.open ? 'on' : ''}${m.read ? '' : ' unread'}"><span class="from">${mm.kind ? `<i class="sim-kind">${H(mm.kind)}</i>` : ''}${H(T(def, st, mm.from || ''))}</span><span class="subj">${H(T(def, st, mm.subject || ''))}</span><span class="day">${H(clock(def, m.t))}</span></button></li>`; }).join('') || '<li class="muted" style="padding:8px">Zatím nic.</li>'}</ul></section>
      <section class="sim-msg" aria-label="Zpráva">${msg ? `<div class="sim-msg-h"><div class="from">${H(T(def, st, msg.from || ''))}</div><h2>${H(T(def, st, msg.subject || ''))}</h2><div class="muted">${H(clock(def, cur.t))}</div></div><div class="sim-body">${textHtml(T(def, st, msg.body))}</div>` : '<p class="muted">Vyberte zprávu.</p>'}</section></div>`;
  }
  function docs(def, st, o) {
    const ids = (def.prep_messages || []).filter(id => def.messages[id]), cur = o.doc && ids.includes(o.doc) ? o.doc : ids[0], m = cur && def.messages[cur];
    return `<div class="sim-mail"><section class="sim-inbox"><ul>${ids.map(id => `<li><button type="button" data-doc="${H(id)}" class="${id === cur ? 'on' : ''}"><span class="subj">${H(T(def, st, def.messages[id].subject || id))}</span><span class="from">${H(T(def, st, def.messages[id].from || ''))}</span></button></li>`).join('') || '<li class="muted" style="padding:8px">Žádné dokumenty.</li>'}</ul></section>
      <section class="sim-msg">${m ? `<div class="sim-msg-h"><h2>${H(T(def, st, m.subject || ''))}</h2><div class="muted">${H(T(def, st, m.from || ''))}</div></div><div class="sim-body">${textHtml(T(def, st, m.body))}</div>` : ''}</section></div>`;
  }
  const JK = { msg: 'Přijato', start: 'Zahájeno', act: 'Úkon', det: 'Určení', stage: 'Fáze', end: 'Konec', warn: 'Upozornění' };
  const JF = [['', 'Vše'], ['msg', 'Přijaté'], ['act', 'Úkony'], ['det', 'Určení'], ['stage', 'Fáze']];
  function journal(def, st, o) {
    const f = o.jf || '', L = st.log.map((l, i) => ({ ...l, i })).filter(l => !f || l.kind === f || (f === 'act' && l.kind === 'start')).reverse();
    const msgIdx = ref => { for (let i = st.inbox.length - 1; i >= 0; i--) if (st.inbox[i].id === ref) return i; return null; };
    return `<div class="sim-kinds">${JF.map(([k, l]) => `<button type="button" data-jf="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <ol class="sim-journal">${L.map(l => { const mi = l.kind === 'msg' && l.ref ? msgIdx(l.ref) : null;
        return `<li class="k-${H(l.kind)}"><time>${H(clock(def, l.t))}</time><span class="k">${H(JK[l.kind] || l.kind)}</span><span>${mi != null ? `<a href="#" data-msg="${mi}" data-tomail>${H(T(def, st, l.text))}</a>` : H(T(def, st, l.text))}</span></li>`; }).join('') || '<li class="muted">Zatím žádné záznamy.</li>'}</ol>`;
  }
  function sentPanel(def, st) {
    const S = (st.sent || []).slice().reverse();
    return S.map(x => { const a = (def.actions || []).find(y => y.id === x.id); if (!a) return '';
      const rows = a.form ? (a.form.fields || []).map(f => { const v = x.payload?.form?.[f.id], ops = f.options || [];
        const val = f.type === 'checks' ? (v || []).map(id => ops.find(o => o.id === id)?.label || id).join('; ') : f.type === 'select' ? (ops.find(o => o.id === v)?.label || v) : v;
        return `<dt>${H(T(def, st, f.label))}</dt><dd>${H(val || '—')}</dd>`; }).join('')
        : a.pick ? `<dt>Zadáno</dt><dd>${H((def.world?.subjects || []).find(s => s.id === x.payload?.pick)?.name || x.payload?.pick)}</dd>` : '';
      return `<div class="sim-card2 sim-sent"><h3>${H(T(def, st, a.form?.title || a.label))}</h3><div class="muted">${H(clock(def, x.t))}</div><dl>${rows}</dl></div>`; }).join('') || '<p class="muted">Zatím jste nic neodeslali.</p>';
  }
  function dashboard(def, st, U, o) {
    const prep = new Set(U.panels.some(p => p.type === 'docs') ? def.prep_messages || [] : []);
    const unread = st.inbox.map((m, i) => ({ ...m, i })).filter(m => !m.read && !prep.has(m.id)).reverse();
    const stage = (def.stages || []).find(x => x.id === st.stage);
    return `<div class="sim-dash">
      <div class="sim-card2"><h3>Nové události</h3><div class="big">${unread.length}</div><ul>${unread.slice(0, 4).map(m => `<li><a href="#" data-msg="${m.i}" data-tomail>${H(T(def, st, def.messages[m.id]?.subject || ''))}</a></li>`).join('')}</ul></div>
      <div class="sim-card2"><h3>Probíhá</h3><div class="big">${st.pending.length}</div><ul>${st.pending.map(p => `<li>${H(T(def, st, p.text))} <span class="muted">– hotovo za ${dur(Math.max(0, p.due - st.t))}</span></li>`).join('')}</ul></div>
      ${stage ? `<div class="sim-card2"><h3>Fáze</h3><b>${H(stage.label || stage.id)}</b>${stage.text ? `<p class="muted">${H(T(def, st, stage.text))}</p>` : ''}</div>` : ''}
      ${(st.sent || []).length ? `<div class="sim-card2"><h3>Odesláno</h3><div class="big">${st.sent.length}</div></div>` : ''}
      ${(def.show_deadlines && (def.deadlines || []).length) ? `<div class="sim-card2"><h3>Lhůty</h3><ul>${def.deadlines.map(d => `<li>${H(T(def, st, d.label))}: ${d.day * 24 - st.t > 0 ? 'zbývá ' + dur(d.day * 24 - st.t) : '<b>uplynula</b>'}</li>`).join('')}</ul></div>` : ''}
    </div>`;
  }
  function panel(def, st, p, U, o) {
    const w = def.world || {};
    if (p.type === 'dashboard') return dashboard(def, st, U, o);
    if (p.type === 'mail') return mailList(def, st, o, U);
    if (p.type === 'docs') return docs(def, st, o);
    if (p.type === 'journal') return journal(def, st, o);
    if (p.type === 'sent') return sentPanel(def, st);
    if (p.type === 'text') return `<div class="sim-body">${textHtml(T(def, st, p.body || ''))}</div>`;
    if (p.type === 'spis') return (p.roles || []).map(r => { const rd = (def.roles || []).find(x => x.id === r.role);
      return `<div class="sim-card2"><h3>${H(r.title || rd?.label || r.role)}: ${H(RQSim.attr(def, st, r.role, 'name') || '—')}</h3><table class="sim-tbl">${(r.fields || []).map(f => { const k = r.role + '.' + f.id, lab = H(f.label || fieldLabel(def, f.id));
        if (f.mode === 'visible') return `<tr><th>${lab}</th><td>${H(fmtPlain(RQSim.attr(def, st, r.role, f.id)))}</td></tr>`;
        if (f.mode === 'request') { const rev = st.revealed?.[k] != null, pend = st.pending.some(x => x.id === 'req:' + k);
          return `<tr><th>${lab}</th><td>${rev ? H(fmtPlain(RQSim.attr(def, st, r.role, f.id))) : pend ? '<span class="muted">vyžádáno, čeká se na odpověď…</span>' : `<button type="button" class="btn small" data-req="${H(k)}">Vyžádat${f.from ? ' od ' + H(f.from) : ''}${f.days ? ' (' + dur(f.days * 24) + ')' : ''}</button>`}</td></tr>`; }
        const fd = RQSim.fieldDef(def, r.role, f.id), cur = st.det?.[k]?.v;
        const inp = fd?.type === 'bool' ? `<select class="input" data-det="${H(k)}"><option value=""></option><option value="true"${cur === true ? ' selected' : ''}>ano</option><option value="false"${cur === false ? ' selected' : ''}>ne</option></select>`
          : fd?.options?.length ? `<select class="input" data-det="${H(k)}"><option value=""></option>${fd.options.map(x => `<option${x === cur ? ' selected' : ''}>${H(x)}</option>`).join('')}</select>`
          : `<input class="input" ${fd?.type === 'number' ? 'type="number" step="any"' : fd?.type === 'date' ? 'type="date"' : ''} data-det="${H(k)}" value="${H(cur ?? '')}">`;
        return `<tr class="det"><th>${lab}<small>určíte vy</small></th><td>${inp}</td></tr>`; }).join('')}</table></div>`; }).join('') || '<p class="muted">Spis je prázdný.</p>';
    if (p.type === 'evidence') { const holder = st.cast?.[p.role], units = (w.units || []).filter(u => u.holder_id === holder), fs = p.fields || ['sn', 'umisteni', 'stav'];
      return `<p class="muted">${H(p.intro ? T(def, st, p.intro) : 'Evidence zdravotnických prostředků – ' + (RQSim.attr(def, st, p.role, 'name') || ''))}</p><table class="sim-tbl wide"><tr><th>Prostředek</th>${fs.map(f => `<th>${H(fieldLabel(def, f))}</th>`).join('')}</tr>
        ${units.map(u => { const m = RQSim.merged(w, 'unit', u.id) || {}; return `<tr><td><b>${H(m.vyrobek || '')}</b><br><small class="muted">${H(m.vyrobce || '')}</small></td>${fs.map(f => `<td>${H(fmtPlain(m[f]))}</td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="${fs.length + 1}" class="muted">${p.role ? 'Žádné záznamy.' : 'Scénář zatím neurčil, čí evidence se zobrazí.'}</td></tr>`}</table>`; }
    if (p.type === 'directory') { const subs = (w.subjects || []).filter(x => !p.types?.length || p.types.includes(x.type)), fs = p.fields || ['adresa'], tl = id => (w.config?.subject_types || []).find(t => t.id === id)?.label || id;
      return `<input class="input" placeholder="Hledat v adresáři…" data-dirq><table class="sim-tbl wide"><tr><th>Subjekt</th><th>Typ</th>${fs.map(f => `<th>${H(fieldLabel(def, f))}</th>`).join('')}</tr>
        ${subs.map(x => { const m = RQSim.merged(w, 'subject', x.id) || {}; return `<tr data-dirrow="${H((x.name + ' ' + tl(x.type)).toLowerCase())}"><td><b>${H(x.name)}</b></td><td>${H(tl(x.type))}</td>${fs.map(f => `<td>${H(fmtPlain(m[f]))}</td>`).join('')}</tr>`; }).join('')}</table>`; }
    return '';
  }

  // ---------- celá stránka průchodu ----------
  // o: { title, status, moduleLabel, area, open, view, kind, jf, doc, debug (HTML ladicí lišty), preview }
  function page(def, st, o = {}) {
    const U = ui(def, o.area), views = U.panels.filter(p => VIEW_TYPES.includes(p.type)), vi = Math.min(o.view || 0, Math.max(0, views.length - 1)), cv = views[vi] || {};
    const prep = st.phase === 'prep', stage = (def.stages || []).find(x => x.id === st.stage);
    const groups = []; RQSim.actions(def, st).forEach(x => { let g = groups.find(g => g.name === (x.a.group || 'Akce')); if (!g) groups.push(g = { name: x.a.group || 'Akce', xs: [] }); g.xs.push(x); });
    const dd = n => n ? dur(n * 24) : 'hned';
    const org = U.org_role ? RQSim.attr(def, st, U.org_role, 'name') : '';
    const acts = `<section class="sim-acts" aria-label="${H(U.terms.actions)}"><h2>${H(U.terms.actions)}</h2>
        ${st.pending.length ? `<div class="sim-pend"><h3>Probíhá</h3>${st.pending.map(p => `<div class="sim-pend-i"><span>${H(T(def, st, p.text))}</span><small data-eta="${p.due}">hotovo za ${dur(Math.max(0, p.due - st.t))}</small></div>`).join('')}</div>` : ''}
        ${groups.map(g => `<div class="sim-g"><h3>${H(g.name)}</h3>${g.xs.map(x => `<button type="button" class="sim-act" data-act="${H(x.a.id)}"${x.ok && !o.preview ? '' : ` disabled title="${H(x.need)}"`}><span>${H(T(def, st, x.a.label))}</span><small>${x.a.end ? '' : dd(x.a.days || 0)}</small></button>${!x.ok && x.need && !prep ? `<div class="sim-need">${H(T(def, st, x.need))}</div>` : ''}`).join('')}</div>`).join('')}
        ${U.journal_strip ? `<div class="sim-strip"><h3>Poslední záznamy</h3><ol>${st.log.slice(-5).reverse().map(l => `<li><time>${H(clock(def, l.t))}</time>${H(T(def, st, l.text))}</li>`).join('')}</ol></div>` : ''}</section>`;
    let main;
    if (views.length) main = `<div class="sim-grid2"><section class="sim-main"><div class="sim-tabs" role="tablist">${views.map((v, k) => `<button type="button" role="tab" data-view="${k}" class="${k === vi ? 'on' : ''}">${H(v.label || PANEL[v.type] || v.type)}${v.type === 'mail' && st.inbox.some(m => !m.read && !(U.panels.some(p => p.type === 'docs') && (def.prep_messages || []).includes(m.id))) ? ' <i class="dot"></i>' : ''}</button>`).join('')}</div>
      ${panel(def, st, cv, U, o)}</section>${acts}</div>`;
    else { const inbox = st.inbox.map((m, i) => ({ ...m, i })).reverse(), cur = o.open != null ? st.inbox[o.open] : null, msg = cur && def.messages[cur.id];
      main = `<div class="sim-grid">
      <section class="sim-inbox" aria-label="Pošta"><h2>Pošta a podklady</h2><ul>${inbox.map(m => { const mm = def.messages[m.id] || {}; return `<li><button type="button" data-msg="${m.i}" class="${m.i === o.open ? 'on' : ''}${m.read ? '' : ' unread'}"><span class="from">${H(T(def, st, mm.from || ''))}</span><span class="subj">${H(T(def, st, mm.subject || ''))}</span><span class="day">${H(clock(def, m.t))}</span></button></li>`; }).join('')}</ul></section>
      <section class="sim-msg" aria-label="Zpráva">${msg ? `<div class="sim-msg-h"><div class="from">${H(T(def, st, msg.from || ''))}</div><h2>${H(T(def, st, msg.subject || ''))}</h2><div class="muted">${H(clock(def, cur.t))}</div></div><div class="sim-body">${textHtml(T(def, st, msg.body))}</div>` : '<p class="muted">Žádná zpráva.</p>'}</section>
      ${acts}</div>`; }
    return `<div class="sim-play">
    <div class="sim-head"><div><div class="eyebrow">Simulace · ${H(o.moduleLabel || '')}${o.status === 'draft' ? ' · koncept' : ''}</div><h1>${H(o.title || def.title || '')}</h1>
      ${org ? `<div><span class="sim-org">${H(org)}</span>${U.student_role ? ` <span class="muted">· ${H(U.student_role)}</span>` : ''}</div>` : def.role ? `<div class="muted">${H(T(def, st, def.role))}</div>` : U.student_role ? `<div class="muted">${H(U.student_role)}</div>` : ''}
      ${stage ? `<div class="sim-stage">${H(stage.label || stage.id)}</div>` : ''}</div>
      <div class="sim-clock" aria-live="off"><strong id="simClock" class="${RQSim.live(def) && !prep ? 'live' : ''}">${prep ? 'Příprava' : H(clock(def, st.t))}</strong>${o.preview ? '' : '<button type="button" class="btn small" id="simRestart" title="Zahodit tento průchod a začít znovu">Začít znovu</button>'}</div></div>
    ${(def.indicators || []).some(i => i.visible !== false) ? `<div class="sim-ind">${(def.indicators || []).filter(i => i.visible !== false).map(i => `<span><small>${H(i.label || i.var)}</small><b>${Number(st.vars[i.var] ?? i.start ?? 0).toLocaleString('cs-CZ')}${i.unit ? ' ' + H(i.unit) : ''}</b></span>`).join('')}</div>` : ''}
    ${prep ? `<div class="sim-prep"><div><b>Seznamte se s podklady.</b> Hodiny zatím stojí. Krize začne za <b id="simPrepLeft">${mmss(st.prep_ms)}</b>.</div>${o.preview ? '' : '<button type="button" class="btn acc" id="simBegin">Jsem připraven(a), začít</button>'}</div>` : ''}
    ${o.debug || ''}
    ${main}
    <details class="sim-log"><summary>Průběh (${st.log.length})</summary><ol>${st.log.map(l => `<li class="k-${l.kind}"><span>${H(clock(def, l.t))}</span> ${H(T(def, st, l.text))}</li>`).join('')}</ol></details></div>`;
  }
  // Ovládání, které je stejné všude (záložky, zprávy, filtry, adresář); o = stav pohledu, redraw() překreslí
  function bindView(box, o, redraw) {
    box.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { o.view = +b.dataset.view; redraw(); });
    box.querySelectorAll('[data-msg]').forEach(b => b.onclick = e => { e.preventDefault(); o.open = +b.dataset.msg;
      if (b.hasAttribute('data-tomail')) { const U = ui(o.def, o.area), vs = U.panels.filter(p => VIEW_TYPES.includes(p.type)), id = o.st?.inbox?.[o.open]?.id;
        const isDoc = id && (o.def.prep_messages || []).includes(id) && vs.some(p => p.type === 'docs');
        const k = vs.findIndex(p => p.type === (isDoc ? 'docs' : 'mail')); if (k >= 0) o.view = k; if (isDoc) o.doc = id; }
      redraw(); });
    box.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { o.kind = b.dataset.kind; redraw(); });
    box.querySelectorAll('[data-jf]').forEach(b => b.onclick = () => { o.jf = b.dataset.jf; redraw(); });
    box.querySelectorAll('[data-doc]').forEach(b => b.onclick = () => { o.doc = b.dataset.doc; redraw(); });
    box.querySelector('[data-dirq]')?.addEventListener('input', e => { const t = e.target.value.toLowerCase(); box.querySelectorAll('[data-dirrow]').forEach(r => { r.hidden = !r.dataset.dirrow.includes(t); }); });
  }
  root.RQSimView = { ui, page, panel, bindView, PANEL, fmtPlain, textHtml, dur, mmss, fieldLabel };
})(typeof window !== 'undefined' ? window : globalThis);
