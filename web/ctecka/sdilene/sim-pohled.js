/* RegulaQuest – pohled studenta v simulaci (společný: studentská část i náhled ve Studiu).
   Prostředí = prostředí oblasti (Vigilance, Správa ZP…) zděděné do scénáře, nebo vlastní rozvržení scénáře.
   Funkce vracejí HTML; obsluhu událostí (kliknutí) si dělá každá aplikace sama podle data-atributů. */
(function (root) {
  'use strict';
  const H = s => (root.esc ? root.esc(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));
  const PANEL = { dashboard: 'Přehled', cases: 'Případy', products: 'Produkty a dodávky', requests: 'Požadavky', staff: 'Personál', metrology: 'Metrologie', radiation: 'Ionizující záření', mail: 'Pošta', spis: 'Spis', evidence: 'Evidence', directory: 'Adresář', text: 'Podklady', journal: 'Deník', sent: 'Odeslané', docs: 'Dokumentace' };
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
    const panels = (own ? def.ui.panels : (env.panels || []).map(p => ({ ...p, ...(cfg[p.id] || {}) }))).filter(p => !p.hidden);
    return { panels, own: !!own, terms: { actions: 'Co uděláte', ...(env.terms || {}), ...((def.ui && def.ui.terms) || {}) },
      student_role: (def.ui && def.ui.student_role) || env.student_role || '', org_role: (def.ui && def.ui.org_role) || env.org_role || '',
      journal_strip: (def.ui && def.ui.journal_strip) ?? env.journal_strip ?? false, kinds: env.kinds || [] };
  }
  function fieldLabel(def, id) {
    const c = def.world?.config || {}; const L = [...(c.common_subject_fields || []), ...(c.subject_types || []).flatMap(t => t.fields || []), ...(c.unit_fields || []), ...(c.model_fields || []), ...(c.product_fields || [])];
    return ({ name: 'Název', vyrobce: 'Výrobce', produkt: 'Druh produktu', drzitel: 'Držitel', vyrobek: 'Výrobek' })[id] || L.find(f => f.id === id)?.label || id;
  }
  const T = (def, st, s) => RQSim.text(def, st, s);
  // odkazy zprávy na předpisy (ve studentské části vedou do Legislativy – funkce o.ref z aplikace)
  let REF = null;
  const refsHtml = m => (m && (m.refs || []).length) ? `<div class="sim-refs">Předpisy: ${m.refs.map(r => REF ? REF(r) : H(String(r).replace('|', ' – '))).join(' · ')}</div>` : '';
  // zprávy scénáře + zprávy vzniklé za běhu (verdikty, poznámky vyučujícího)
  const MS = (def, st) => (st && st.xmsg ? { ...(def.messages || {}), ...st.xmsg } : (def.messages || {}));
  const clock = (def, t) => RQSim.clock(def, t);

  // ---------- panely ----------
  function mailList(def, st, o, U) {
    const docsSep = U.panels.some(p => p.type === 'docs'), prep = new Set(def.prep_messages || []);
    let items = st.inbox.map((m, i) => ({ ...m, i })).filter(m => !(docsSep && prep.has(m.id))).reverse();
    const kinds = [...new Set(items.map(m => MS(def, st)[m.id]?.kind).filter(Boolean))];
    if (o.kind) items = items.filter(m => MS(def, st)[m.id]?.kind === o.kind);
    const cur = o.open != null ? st.inbox[o.open] : null, msg = cur && MS(def, st)[cur.id];
    return `${kinds.length ? `<div class="sim-kinds"><button type="button" data-kind="" class="${o.kind ? '' : 'on'}">Vše</button>${kinds.map(k => `<button type="button" data-kind="${H(k)}" class="${o.kind === k ? 'on' : ''}">${H(k)}</button>`).join('')}</div>` : ''}
      <div class="sim-mail"><section class="sim-inbox" aria-label="Pošta"><ul>${items.map(m => { const mm = MS(def, st)[m.id] || {}; return `<li><button type="button" data-msg="${m.i}" class="${m.i === o.open ? 'on' : ''}${m.read ? '' : ' unread'}"><span class="from">${mm.kind ? `<i class="sim-kind">${H(mm.kind)}</i>` : ''}${H(T(def, st, mm.from || ''))}</span><span class="subj">${H(T(def, st, mm.subject || ''))}</span><span class="day">${H(clock(def, m.t))}</span></button></li>`; }).join('') || '<li class="muted" style="padding:8px">Zatím nic.</li>'}</ul></section>
      <section class="sim-msg" aria-label="Zpráva">${msg ? `<div class="sim-msg-h"><div class="from">${H(T(def, st, msg.from || ''))}</div><h2>${H(T(def, st, msg.subject || ''))}</h2><div class="muted">${H(clock(def, cur.t))}</div></div><div class="sim-body">${textHtml(T(def, st, msg.body))}</div>${refsHtml(msg)}` : '<p class="muted">Vyberte zprávu.</p>'}</section></div>`;
  }
  function docs(def, st, o) {
    const ids = (def.prep_messages || []).filter(id => MS(def, st)[id]), cur = o.doc && ids.includes(o.doc) ? o.doc : ids[0], m = cur && MS(def, st)[cur];
    return `<div class="sim-mail"><section class="sim-inbox"><ul>${ids.map(id => `<li><button type="button" data-doc="${H(id)}" class="${id === cur ? 'on' : ''}"><span class="subj">${H(T(def, st, MS(def, st)[id].subject || id))}</span><span class="from">${H(T(def, st, MS(def, st)[id].from || ''))}</span></button></li>`).join('') || '<li class="muted" style="padding:8px">Žádné dokumenty.</li>'}</ul></section>
      <section class="sim-msg">${m ? `<div class="sim-msg-h"><h2>${H(T(def, st, m.subject || ''))}</h2><div class="muted">${H(T(def, st, m.from || ''))}</div></div><div class="sim-body">${textHtml(T(def, st, m.body))}</div>${refsHtml(m)}` : ''}</section></div>`;
  }
  const JK = { msg: 'Přijato', start: 'Zahájeno', act: 'Úkon', det: 'Určení', stage: 'Fáze', end: 'Konec', warn: 'Upozornění', fb: 'Zpětná vazba', review: 'K posouzení', verdict: 'Posouzeno', teacher: 'Vyučující' };
  const JF = [['', 'Vše'], ['msg', 'Přijaté'], ['act', 'Úkony'], ['det', 'Určení'], ['review', 'Posouzení'], ['stage', 'Fáze']];
  function journal(def, st, o) {
    const f = o.jf || '', L = st.log.map((l, i) => ({ ...l, i })).filter(l => !f || l.kind === f || (f === 'act' && l.kind === 'start') || (f === 'review' && ['verdict', 'fb', 'teacher'].includes(l.kind))).reverse();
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
      const rv = a.review ? Object.values(st.reviews || {}).filter(r => r.action === a.id && r.t >= x.t - 1e-9).sort((p, q) => p.t - q.t)[0] : null;
      const vd = rv && rv.status === 'done' ? (a.review.verdicts || []).find(v => v.id === rv.verdict) : null;
      const badge = !a.review ? '' : !rv ? '<span class="sim-badge">bude odesláno k posouzení</span>' : rv.status === 'wait' ? '<span class="sim-badge wait">čeká na posouzení</span>' : `<span class="sim-badge done">${H(vd ? vd.label : rv.verdict)}</span>`;
      return `<div class="sim-card2 sim-sent"><h3>${H(T(def, st, a.form?.title || a.label))} ${badge}</h3><div class="muted">${H(clock(def, x.t))}</div><dl>${rows}</dl>${rv && rv.comment ? `<p class="sim-comment"><b>Komentář:</b> ${H(rv.comment)}</p>` : ''}</div>`; }).join('') || '<p class="muted">Zatím jste nic neodeslali.</p>';
  }
  function dashboard(def, st, U, o) {
    const prep = new Set(U.panels.some(p => p.type === 'docs') ? def.prep_messages || [] : []);
    const unread = st.inbox.map((m, i) => ({ ...m, i })).filter(m => !m.read && !prep.has(m.id)).reverse();
    const stage = (def.stages || []).find(x => x.id === st.stage);
    return `<div class="sim-dash">
      <div class="sim-card2"><h3>Nové události</h3><div class="big">${unread.length}</div><ul>${unread.slice(0, 4).map(m => `<li><a href="#" data-msg="${m.i}" data-tomail>${H(T(def, st, MS(def, st)[m.id]?.subject || ''))}</a></li>`).join('')}</ul></div>
      ${(def.cases || []).length ? `<div class="sim-card2"><h3>Otevřené případy</h3><div class="big">${def.cases.filter(c => RQSim.caseOpen(def, st, c)).length}</div><ul>${def.cases.filter(c => RQSim.caseOpen(def, st, c)).map(c => `<li>${H(T(def, st, c.title || c.id))}</li>`).join('')}</ul></div>` : ''}
      <div class="sim-card2"><h3>Probíhá</h3><div class="big">${st.pending.length}</div><ul>${st.pending.map(p => `<li>${H(T(def, st, p.text))} <span class="muted">– hotovo za ${dur(Math.max(0, p.due - st.t))}</span></li>`).join('')}</ul></div>
      ${stage ? `<div class="sim-card2"><h3>Fáze</h3><b>${H(stage.label || stage.id)}</b>${stage.text ? `<p class="muted">${H(T(def, st, stage.text))}</p>` : ''}</div>` : ''}
      ${(st.sent || []).length ? `<div class="sim-card2"><h3>Odesláno</h3><div class="big">${st.sent.length}</div></div>` : ''}
      ${(def.show_deadlines && (def.deadlines || []).length) ? `<div class="sim-card2"><h3>Lhůty</h3><ul>${def.deadlines.map(d => `<li>${H(T(def, st, d.label))}: ${d.day * 24 - st.t > 0 ? 'zbývá ' + dur(d.day * 24 - st.t) : '<b>uplynula</b>'}</li>`).join('')}</ul></div>` : ''}
    </div>`;
  }

  // ---------- případy (spis případu: souhrn, související zprávy, údaje určované studentem) ----------
  function detInput(def, st, k, fd) {
    const cur = st.det?.[k]?.v;
    if (fd?.type === 'bool') return `<select class="input" data-det="${H(k)}"><option value=""></option><option value="true"${cur === true ? ' selected' : ''}>ano</option><option value="false"${cur === false ? ' selected' : ''}>ne</option></select>`;
    if (fd?.options?.length) return `<select class="input" data-det="${H(k)}"><option value=""></option>${fd.options.map(x => `<option${x === cur ? ' selected' : ''}>${H(x)}</option>`).join('')}</select>`;
    return `<input class="input" ${fd?.type === 'number' ? 'type="number" step="any"' : fd?.type === 'date' ? 'type="date"' : ''} data-det="${H(k)}" value="${H(cur ?? '')}">`;
  }
  function cases(def, st) {
    const open = (def.cases || []).filter(c => RQSim.caseOpen(def, st, c));
    if (!open.length) return '<p class="muted">Zatím žádný případ.</p>';
    return open.map(c => { const ms = st.inbox.map((m, i) => ({ ...m, i })).filter(m => (c.messages || []).includes(m.id));
      return `<div class="sim-card2"><h3>${H(T(def, st, c.title || c.id))}</h3>${c.summary ? `<p>${H(T(def, st, c.summary))}</p>` : ''}
        ${ms.length ? `<h4 class="sim-h4">Související zprávy</h4><ul class="sim-links">${ms.map(m => `<li><a href="#" data-msg="${m.i}" data-tomail>${H(T(def, st, MS(def, st)[m.id]?.subject || m.id))}</a> <span class="muted">· ${H(clock(def, m.t))}</span></li>`).join('')}</ul>` : ''}
        ${(c.fields || []).length ? `<h4 class="sim-h4">Vaše posouzení</h4><table class="sim-tbl">${c.fields.map(f => { const k = `case:${c.id}.${f.id}`; return `<tr class="det"><th>${H(T(def, st, f.label || f.id))}<small>určíte vy</small></th><td>${detInput(def, st, k, RQSim.fieldDef(def, 'case:' + c.id, f.id))}</td></tr>`; }).join('')}</table>` : ''}</div>`; }).join('');
  }
  // ---------- produkty a dodávky (databáze výrobce) ----------
  function products(def, st, p, U, o) {
    const w = def.world || {}, mfr = st.cast?.[p.role || U.org_role], models = (w.models || []).filter(m => m.manufacturer_id === mfr), mids = new Set(models.map(m => m.id));
    if (!mfr) return '<p class="muted">Scénář neurčil výrobce (role organizace).</p>';
    const sname = id => (w.subjects || []).find(x => x.id === id)?.name || id, stype = id => { const t = (w.subjects || []).find(x => x.id === id)?.type; return (w.config?.subject_types || []).find(x => x.id === t)?.label || t || ''; };
    const cert = m => (w.relations || []).filter(r => r.kind === 'certifikoval' && r.target_kind === 'model' && r.target_id === m.id);
    const locked = p.requires && st.done?.[p.requires] == null, f = o.pf || {};
    const D = (w.deliveries || []).filter(d => mids.has(d.model_id)), opts = (k, fn) => [...new Set(D.map(fn).filter(Boolean))].sort();
    const L = D.filter(d => (!f.m || d.model_id === f.m) && (!f.sw || d.sw === f.sw) && (!f.c || d.country === f.c) && (!f.t || stype(d.customer_id) === f.t));
    const sel = (k, list, lab) => `<label>${lab} <select class="input" data-pf="${k}"><option value="">vše</option>${list.map(x => `<option value="${H(x.v)}"${f[k] === x.v ? ' selected' : ''}>${H(x.l)}</option>`).join('')}</select></label>`;
    const units = (w.units || []).filter(u => mids.has(u.model_id));
    return `<h3 class="sim-h3">Výrobky</h3><table class="sim-tbl wide"><tr><th>Výrobek</th><th>Druh</th><th>Třída</th><th>Verze SW</th><th>Certifikát</th></tr>
      ${models.map(m => { const mm = RQSim.merged(w, 'model', m.id) || {}; return `<tr><td><b>${H(m.name)}</b></td><td>${H(mm.produkt || '')}</td><td>${H(fmtPlain(mm.trida))}</td><td>${H(fmtPlain(mm.sw))}</td>
        <td>${cert(m).map(r => `${H(sname(r.subject_id))}${r.data?.cislo ? ' · ' + H(r.data.cislo) : ''}${r.data?.do ? ' · do ' + H(fmtPlain(r.data.do)) : ''}`).join('<br>') || '—'}</td></tr>`; }).join('') || '<tr><td colspan="5" class="muted">Žádné výrobky.</td></tr>'}</table>
      <h3 class="sim-h3">Dodávky a instalovaná základna</h3>
      ${locked ? `<p class="muted">Přehled dodávek zatím nemáte k dispozici – vyžádejte si ho${(def.actions || []).find(a => a.id === p.requires) ? ` (úkon „${H(T(def, st, def.actions.find(a => a.id === p.requires).label))}“)` : ''}.</p>` : `
      <div class="sim-filters">${sel('m', models.map(m => ({ v: m.id, l: m.name })), 'Výrobek')}${sel('sw', opts('sw', d => d.sw).map(x => ({ v: x, l: x })), 'Verze SW')}${sel('c', opts('c', d => d.country).map(x => ({ v: x, l: x })), 'Země')}${sel('t', [...new Set(D.map(d => stype(d.customer_id)))].map(x => ({ v: x, l: x })), 'Odběratel')}</div>
      <table class="sim-tbl wide"><tr><th>Datum</th><th>Výrobek</th><th>Odběratel</th><th>Země</th><th>Počet ks</th><th>Verze SW (nyní)</th></tr>
      ${L.map(d => `<tr><td>${H(fmtPlain(d.delivered))}</td><td>${H(models.find(m => m.id === d.model_id)?.name || '')}</td><td><b>${H(sname(d.customer_id))}</b><br><small class="muted">${H(stype(d.customer_id))}</small></td><td>${H(d.country)}</td><td>${d.quantity}</td><td>${H(d.sw || '—')}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Žádné dodávky.</td></tr>'}
      <tr class="sum"><td colspan="4"><b>Celkem (podle filtru)</b></td><td><b>${L.reduce((a, d) => a + (d.quantity || 0), 0)}</b></td><td></td></tr></table>
      ${units.length ? `<h3 class="sim-h3">Jednotlivě evidované kusy</h3><table class="sim-tbl wide"><tr><th>Výrobní číslo</th><th>Výrobek</th><th>U koho</th><th>Verze SW</th><th>Stav</th></tr>${units.map(u => { const m = RQSim.merged(w, 'unit', u.id) || {}; return `<tr><td>${H(m.sn || '')}</td><td>${H(m.vyrobek || '')}</td><td>${H(m.drzitel || '')}</td><td>${H(fmtPlain(m.sw))}</td><td>${H(fmtPlain(m.stav))}</td></tr>`; }).join('')}</table>` : ''}`}`;
  }

  // ---------- Správa ZP: evidence s kartou přístroje, personál, požadavky, metrologie, ionizující záření ----------
  const sname = (w, id) => (w.subjects || []).find(x => x.id === id)?.name || id || '—';
  const addMonths = (iso, m) => { if (!iso || !m) return null; const x = new Date(iso + 'T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() + Number(m)); return x.toISOString().slice(0, 10); };
  function dueCell(def, st, last, months) {
    const due = addMonths(last, months), now = RQSim.today(def, st.t);
    if (!def.show_deadlines || !due) return '';
    return ` <small class="${now && due < now ? 'sim-over' : 'muted'}">(další ${H(fmtPlain(due))}${now && due < now ? ' – po termínu' : ''})</small>`;
  }
  function unitCard(def, st, uid) {
    const w = def.world || {}, m = RQSim.merged(w, 'unit', uid) || {}, ev = (w.unit_events || []).filter(e => e.unit_id === uid).slice().sort((a, b) => String(b.happened).localeCompare(String(a.happened)));
    const tr = (w.trainings || []).filter(t => t.model_id === m.model_id && (w.staff || []).some(s => s.id === t.staff_id && s.holder_id === m.holder_id));
    const row = (l, v, extra) => `<tr><th>${H(l)}</th><td>${H(fmtPlain(v))}${extra || ''}</td></tr>`;
    return `<p><button type="button" class="btn small" data-unit="">← Zpět na evidenci</button></p>
      <div class="sim-card2"><h3>${H(m.vyrobek || '')} · ${H(m.sn || '')}</h3><table class="sim-tbl">
        ${row('Inventární číslo', m.inv)}${row('Výrobce', m.vyrobce)}${row('Druh', m.produkt)}${row('Třída', m.trida)}${row('Umístění', m.umisteni)}${row('Stav', m.stav)}${row('Vlastnictví', m.vlastnictvi)}
        ${row('Verze SW', m.sw)}${row('Instalace', m.instalace)}${row('Interval BTK (měsíce)', m.btk)}${row('Poslední BTK', m.btk_posl, dueCell(def, st, m.btk_posl, m.btk))}
        ${m.revize ? row('Interval elektrorevize (měsíce)', m.revize) + row('Poslední elektrorevize', m.revize_posl, dueCell(def, st, m.revize_posl, m.revize)) : ''}
        ${m.mereni ? row('Poslední ověření / kalibrace', m.overeni_posl) : ''}${m.izz ? row('Kategorie zdroje IZ', m.izz_kat) : ''}</table>
      <h4 class="sim-h4">Historie</h4><table class="sim-tbl wide"><tr><th>Datum</th><th>Úkon</th><th>Kdo</th><th>Výsledek</th><th>Poznámka</th></tr>
        ${ev.map(e => `<tr><td>${H(fmtPlain(e.happened))}</td><td>${H(e.kind)}</td><td>${H(sname(w, e.by_id))}</td><td>${H(e.result || '')}</td><td>${H(e.note || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Bez záznamů.</td></tr>'}</table>
      <h4 class="sim-h4">Proškolený personál na tento výrobek</h4><ul class="sim-links">${tr.map(t => `<li>${H((w.staff || []).find(s => s.id === t.staff_id)?.role || '')} – ${H(fmtPlain(t.trained))}, ${H(sname(w, t.by_id))}</li>`).join('') || '<li class="muted">nikdo</li>'}</ul></div>`;
  }
  function evidence(def, st, p, U, o) {
    const w = def.world || {}, holder = st.cast?.[p.role || U.org_role];
    if (o.unit && (w.units || []).some(u => u.id === o.unit && u.holder_id === holder)) return unitCard(def, st, o.unit);
    const units = (w.units || []).filter(u => u.holder_id === holder), fs = p.fields || ['sn', 'umisteni', 'stav'];
    return `<p class="muted">${H(p.intro ? T(def, st, p.intro) : 'Evidence zdravotnických prostředků – ' + (RQSim.attr(def, st, p.role || U.org_role, 'name') || ''))}. Kliknutím na řádek otevřete kartu přístroje.</p><table class="sim-tbl wide"><tr><th>Prostředek</th>${fs.map(f => `<th>${H(fieldLabel(def, f))}</th>`).join('')}</tr>
      ${units.map(u => { const m = RQSim.merged(w, 'unit', u.id) || {}; return `<tr class="sim-row" data-unit="${H(u.id)}"><td><b>${H(m.vyrobek || '')}</b><br><small class="muted">${H(m.vyrobce || '')}${m.mereni ? ' · měřidlo' : ''}${m.izz ? ' · zdroj IZ' : ''}</small></td>${fs.map(f => `<td>${H(fmtPlain(m[f]))}${f === 'btk_posl' ? dueCell(def, st, m.btk_posl, m.btk) : f === 'revize_posl' ? dueCell(def, st, m.revize_posl, m.revize) : ''}</td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="${fs.length + 1}" class="muted">${(p.role || U.org_role) ? 'Žádné záznamy.' : 'Scénář zatím neurčil, čí evidence se zobrazí.'}</td></tr>`}</table>`;
  }
  function staff(def, st, p, U) {
    const w = def.world || {}, holder = st.cast?.[p.role || U.org_role], L = (w.staff || []).filter(s => s.holder_id === holder);
    const mname = id => (w.models || []).find(m => m.id === id)?.name || id;
    return `<table class="sim-tbl wide"><tr><th>Pracovník</th><th>Oddělení</th><th>Instruktáže</th></tr>${L.map(s => { const tr = (w.trainings || []).filter(t => t.staff_id === s.id);
      return `<tr><td><b>${H(s.role)}</b></td><td>${H(s.department || '')}</td><td>${tr.map(t => `${H(mname(t.model_id))} – ${H(fmtPlain(t.trained))} (${H(sname(w, t.by_id))})`).join('<br>') || '<span class="muted">žádná</span>'}</td></tr>`; }).join('') || '<tr><td colspan="3" class="muted">Žádný personál.</td></tr>'}</table>`;
  }
  function requests(def, st) {
    const w = def.world || {}, rows = [];
    (st.pending || []).forEach(x => { const a = (def.actions || []).find(y => y.id === x.id); if (a && a.pick) rows.push({ a, who: x.payload?.pick, t: x.due - (a.days || 0) * 24, state: `probíhá – hotovo za ${dur(Math.max(0, x.due - st.t))}` }); });
    (st.sent || []).forEach(x => { const a = (def.actions || []).find(y => y.id === x.id); if (a && a.pick && !rows.some(r => r.a.id === a.id && r.state.startsWith('probíhá'))) rows.push({ a, who: x.payload?.pick, t: x.t, state: 'vyřízeno' }); });
    return `<table class="sim-tbl wide"><tr><th>Požadavek</th><th>Komu</th><th>Zadáno</th><th>Stav</th></tr>${rows.map(r => `<tr><td>${H(T(def, st, r.a.label))}</td><td>${H(sname(w, r.who))}</td><td>${H(clock(def, r.t))}</td><td>${H(r.state)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Zatím žádné požadavky. Zadáte je úkony vpravo.</td></tr>'}</table>`;
  }
  const lastEv = (w, uid, kinds) => (w.unit_events || []).filter(e => e.unit_id === uid && kinds.includes(e.kind)).sort((a, b) => String(b.happened).localeCompare(String(a.happened)))[0];
  function metrology(def, st, p, U) {
    const w = def.world || {}, holder = st.cast?.[p.role || U.org_role], units = (w.units || []).filter(u => u.holder_id === holder).map(u => RQSim.merged(w, 'unit', u.id)).filter(m => m && m.mereni);
    return `<p class="muted">Prostředky s měřicí funkcí v evidenci.</p><table class="sim-tbl wide"><tr><th>Měřidlo</th><th>Měřená veličina</th>${p.show_class ? '<th>Stanovené</th>' : ''}<th>Poslední ověření / kalibrace</th><th>Kdo</th><th>Umístění</th></tr>
      ${units.map(m => { const e = lastEv(w, m.id, ['Ověření', 'Kalibrace']); return `<tr class="sim-row" data-unitgo="${H(m.id)}"><td><b>${H(m.vyrobek)}</b><br><small class="muted">${H(m.sn || '')}</small></td><td>${H(fmtPlain(m.velicina))}</td>${p.show_class ? `<td>${H(fmtPlain(m.stanovene))}</td>` : ''}<td>${H(fmtPlain(e?.happened || m.overeni_posl))}${e ? ` <small class="muted">(${H(e.kind.toLowerCase())})</small>` : ''}</td><td>${H(e ? sname(w, e.by_id) : '—')}</td><td>${H(fmtPlain(m.umisteni))}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Žádná měřidla.</td></tr>'}</table>`;
  }
  function radiation(def, st, p, U) {
    const w = def.world || {}, role = p.role || U.org_role, holder = st.cast?.[role], o = RQSim.merged(w, 'subject', holder) || {};
    const units = (w.units || []).filter(u => u.holder_id === holder).map(u => RQSim.merged(w, 'unit', u.id)).filter(m => m && m.izz);
    const d = (m, kinds, f) => { const e = lastEv(w, m.id, kinds); return e ? `${H(fmtPlain(e.happened))}<br><small class="muted">${H(sname(w, e.by_id))}</small>` : H(fmtPlain(m[f])); };
    return `<div class="sim-card2"><h3>Radiační ochrana – ${H(o.name || '')}</h3><table class="sim-tbl"><tr><th>Režim podle atomového zákona</th><td>${H(fmtPlain(o.ro_rezim))}</td></tr><tr><th>Ustanovená osoba</th><td>${H(fmtPlain(o.ro_osoba))}</td></tr><tr><th>Kategorie pracoviště</th><td>${H(fmtPlain(o.ro_kat))}</td></tr><tr><th>Klinický radiologický fyzik</th><td>${H(fmtPlain(o.krf))}</td></tr></table></div>
      <table class="sim-tbl wide"><tr><th>Zdroj</th><th>Kategorie</th><th>Přejímací zkouška</th><th>Dlouhodobá stabilita (interval)</th><th>Provozní stálost</th></tr>
      ${units.map(m => `<tr class="sim-row" data-unitgo="${H(m.id)}"><td><b>${H(m.vyrobek)}</b><br><small class="muted">${H(m.sn || '')} · ${H(fmtPlain(m.umisteni))}</small></td><td>${H(fmtPlain(m.izz_kat))}</td><td>${d(m, ['Přejímací zkouška'], '')}</td><td>${d(m, ['Zkouška dlouhodobé stability'], 'zds_posl')}<br><small class="muted">${m.zds ? 'každých ' + H(m.zds) + ' měs.' : ''}</small></td><td>${d(m, ['Zkouška provozní stálosti'], 'zps_posl')}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Žádné zdroje ionizujícího záření.</td></tr>'}</table>`;
  }
  function panel(def, st, p, U, o) {
    const w = def.world || {};
    if (p.type === 'dashboard') return dashboard(def, st, U, o);
    if (p.type === 'cases') return cases(def, st);
    if (p.type === 'products') return products(def, st, p, U, o);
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
    if (p.type === 'evidence' && (p.card !== false)) return evidence(def, st, p, U, o);
    if (p.type === 'staff') return staff(def, st, p, U);
    if (p.type === 'requests') return requests(def, st);
    if (p.type === 'metrology') return metrology(def, st, p, U);
    if (p.type === 'radiation') return radiation(def, st, p, U);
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
  function waitBanner(def, st) {
    if (st.tpause) return '<div class="sim-wait hold"><b>Vyučující simulaci pozastavil.</b> Čas stojí a úkony počkají, než ji znovu spustí.</div>';
    const W = RQSim.waiting ? RQSim.waiting(st) : []; if (!W.length) return '';
    const hold = W.some(r => r.hold);
    return `<div class="sim-wait${hold ? ' hold' : ''}"><b>Čeká na posouzení vyučujícím:</b> ${W.map(r => H(T(def, st, (def.actions || []).find(a => a.id === r.action)?.label || r.action))).join(', ')}.
      ${hold ? ' Čas stojí a další úkony počkají, než se vyučující vyjádří.' : ' Čas běží dál – můžete pokračovat.'}</div>`;
  }
  function page(def, st, o = {}) {
    REF = o.ref || null;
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
    else { const inbox = st.inbox.map((m, i) => ({ ...m, i })).reverse(), cur = o.open != null ? st.inbox[o.open] : null, msg = cur && MS(def, st)[cur.id];
      main = `<div class="sim-grid">
      <section class="sim-inbox" aria-label="Pošta"><h2>Pošta a podklady</h2><ul>${inbox.map(m => { const mm = MS(def, st)[m.id] || {}; return `<li><button type="button" data-msg="${m.i}" class="${m.i === o.open ? 'on' : ''}${m.read ? '' : ' unread'}"><span class="from">${H(T(def, st, mm.from || ''))}</span><span class="subj">${H(T(def, st, mm.subject || ''))}</span><span class="day">${H(clock(def, m.t))}</span></button></li>`; }).join('')}</ul></section>
      <section class="sim-msg" aria-label="Zpráva">${msg ? `<div class="sim-msg-h"><div class="from">${H(T(def, st, msg.from || ''))}</div><h2>${H(T(def, st, msg.subject || ''))}</h2><div class="muted">${H(clock(def, cur.t))}</div></div><div class="sim-body">${textHtml(T(def, st, msg.body))}</div>${refsHtml(msg)}` : '<p class="muted">Žádná zpráva.</p>'}</section>
      ${acts}</div>`; }
    return `<div class="sim-play">
    <div class="sim-head"><div><div class="eyebrow">Simulace · ${H(o.moduleLabel || '')}${o.status === 'draft' ? ' · koncept' : ''}</div><h1>${H(o.title || def.title || '')}</h1>
      ${org ? `<div><span class="sim-org">${H(org)}</span>${U.student_role ? ` <span class="muted">· ${H(U.student_role)}</span>` : ''}</div>` : def.role ? `<div class="muted">${H(T(def, st, def.role))}</div>` : U.student_role ? `<div class="muted">${H(U.student_role)}</div>` : ''}
      ${stage ? `<div class="sim-stage">${H(stage.label || stage.id)}</div>` : ''}</div>
      <div class="sim-clock" aria-live="off"><strong id="simClock" class="${RQSim.live(def) && !prep ? 'live' : ''}">${prep ? 'Příprava' : H(clock(def, st.t))}</strong>${o.preview ? '' : '<button type="button" class="btn small" id="simRestart" title="Zahodit tento průchod a začít znovu">Začít znovu</button>'}</div></div>
    ${(def.indicators || []).some(i => i.visible !== false) ? `<div class="sim-ind">${(def.indicators || []).filter(i => i.visible !== false).map(i => `<span><small>${H(i.label || i.var)}</small><b>${Number(st.vars[i.var] ?? i.start ?? 0).toLocaleString('cs-CZ')}${i.unit ? ' ' + H(i.unit) : ''}</b></span>`).join('')}</div>` : ''}
    ${prep ? `<div class="sim-prep"><div><b>Seznamte se s podklady.</b> Hodiny zatím stojí. Krize začne za <b id="simPrepLeft">${mmss(st.prep_ms)}</b>.</div>${o.preview ? '' : '<button type="button" class="btn acc" id="simBegin">Jsem připraven(a), začít</button>'}</div>` : ''}
    ${o.debug || ''}
    ${waitBanner(def, st)}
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
    box.querySelectorAll('[data-unit]').forEach(r => r.onclick = () => { o.unit = r.dataset.unit || null; redraw(); });
    box.querySelectorAll('[data-unitgo]').forEach(r => r.onclick = () => { const U = ui(o.def, o.area), vs = U.panels.filter(p => VIEW_TYPES.includes(p.type)), k = vs.findIndex(p => p.type === 'evidence'); if (k >= 0) { o.view = k; o.unit = r.dataset.unitgo; redraw(); } });
    box.querySelectorAll('[data-pf]').forEach(sl => sl.onchange = () => { o.pf = { ...(o.pf || {}), [sl.dataset.pf]: sl.value }; redraw(); });
    box.querySelector('[data-dirq]')?.addEventListener('input', e => { const t = e.target.value.toLowerCase(); box.querySelectorAll('[data-dirrow]').forEach(r => { r.hidden = !r.dataset.dirrow.includes(t); }); });
  }
  root.RQSimView = { ui, page, panel, bindView, PANEL, fmtPlain, textHtml, dur, mmss, fieldLabel };
})(typeof window !== 'undefined' ? window : globalThis);
