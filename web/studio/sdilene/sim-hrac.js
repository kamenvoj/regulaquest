/* RegulaQuest – přehrávač simulace (společný: studentská část i „Vyzkoušet“ ve Studiu).
   Kreslí úvod, průchod (hodiny, úkony, dialogy, určování údajů, ladicí lišta) a rozbor. Kam se průchod ukládá,
   rozhoduje aplikace (o.save); ve Studiu se neukládá nikam (zkušební průchod). */
(function (root) {
  'use strict';
  const H = s => (root.esc ? root.esc(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));
  const textHtml = t => H(t || '').split(/\n{2,}/).map(p => /^- /m.test(p) ? `<ul>${p.split('\n').filter(l => l.trim()).map(l => `<li>${l.replace(/^- /, '')}</li>`).join('')}</ul>` : `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  const dur = h => { const d = Math.floor(h / 24 + 1e-9), r = Math.round(h - d * 24); return [d ? `${d} d` : '', r ? `${r} h` : ''].filter(Boolean).join(' ') || 'méně než hodina'; };
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const fmt = v => { if (v === true) return 'ano'; if (v === false) return 'ne'; if (v == null || v === '') return '—'; if (Array.isArray(v)) return v.join(' / ');
    if (typeof v === 'object') return JSON.stringify(v); if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split('-'); return `${+d}. ${+m}. ${y}`; } return String(v); };
  const BTN = 'btn acc accent';

  // ---------- rozbor (i pro uložený průchod ve studentské části) ----------
  function result(def, st, o = {}) {
    const ev = RQSim.evaluate(def, st), cls = ev.pct >= 90 ? 'good' : ev.pct >= 65 ? 'mid' : 'bad', T = s => RQSim.text(def, st, s || ''), ref = o.ref || (r => H(r.replace('|', ' – ')));
    return `<div class="sim-page sim-result"><div class="eyebrow">Simulace · rozbor${o.sandbox ? ' · zkušební průchod' : ''}</div><h1>${H(o.title || def.title || '')}</h1>
      <div class="sim-score ${cls}"><strong>${ev.pct} %</strong><div><b>${H(ev.outcome ? ev.outcome.label : '')}</b><p>${H(ev.outcome ? ev.outcome.text : '')}</p></div></div>
      <h2>Co se povedlo a co ne</h2><ul class="sim-rules">${ev.items.map(x => `<li class="${x.ok ? 'ok' : 'no'}"><span class="mk" aria-hidden="true">${x.ok ? '✓' : '✗'}</span><div><b>${H(T(x.rule.label))}</b><p>${H(T(x.ok ? x.rule.good : x.rule.bad))}</p>${(x.rule.refs || []).length ? `<div class="refs">Předpisy: ${x.rule.refs.map(ref).join(' · ')}</div>` : ''}</div></li>`).join('')}</ul>
      ${(st.fb || []).length ? `<h2>Zpětná vazba k jednotlivým krokům</h2><ul class="sim-fblist">${st.fb.map(f => `<li class="${H(f.tone)}"><b>${H(T((def.actions || []).find(a => a.id === f.action)?.label || f.action))}</b> (${H(RQSim.clock(def, f.t))}): ${H(T(f.text))}</li>`).join('')}</ul>` : ''}
      ${Object.values(st.reviews || {}).length ? `<h2>Posouzení vyučujícím</h2><ul class="sim-fblist">${Object.values(st.reviews).map(r => { const a = (def.actions || []).find(x => x.id === r.action), v = (a?.review?.verdicts || []).find(x => x.id === r.verdict);
        return `<li><b>${H(T(a?.label || r.action))}</b>: ${r.status === 'wait' ? 'nebylo posouzeno' : H(v ? v.label : r.verdict) + (r.by === 'time' ? ' (vyučující nerozhodl včas)' : '')}${r.comment ? ` – <i>${H(r.comment)}</i>` : ''}</li>`; }).join('')}</ul>` : ''}
      <h2>Průběh</h2><ol class="sim-timeline">${st.log.map(l => `<li class="k-${l.kind}"><span>${H(RQSim.clock(def, l.t))}</span> ${H(T(l.text))}</li>`).join('')}</ol>
      ${o.actions || ''}</div>`;
  }

  // ---------- klíč pro autora (jen ve zkušebním průchodu) ----------
  function key(def, st) {
    const ev = RQSim.evaluate(def, st), T = s => RQSim.text(def, st, s || '');
    const det = RQSim.spisFields(def).filter(f => f.mode === 'student').map(f => {
      const truth = RQSim.attr(def, st, f.role, f.id), got = st.det && st.det[f.role + '.' + f.id];
      const ok = got ? RQSim.detOk(def, st, f.role, f.id, got.v) : null;
      return `<li class="${ok == null ? '' : ok ? 'ok' : 'no'}"><b>${H(T(f.label || f.id))}</b> <span class="muted">(${H(f.role.startsWith('case:') ? T((def.cases || []).find(c => 'case:' + c.id === f.role)?.title || f.role) : f.role)})</span>: správně <b>${H(fmt(truth))}</b>${f.tol ? ` ± ${H(f.tol)}` : ''}${got ? ` · zapsáno ${H(fmt(got.v))} ${ok ? '✓' : '✗'}` : ''}</li>`; });
    const picks = (def.actions || []).filter(a => a.pick).map(a => {
      const good = RQSim.pickCandidates(def, st, a.pick).filter(c => RQSim.pickOk(def, st, a.pick, c.id)).map(c => c.name);
      return `<li><b>${H(T(a.label))}</b>: ${good.length ? H(good.join(', ')) : '<span class="bad">žádný kandidát nevyhovuje</span>'}</li>`; });
    return `<div class="sim-key"><b>Klíč pro autora</b> <span class="muted">– vidíte jen ve zkušebním průchodu ve Studiu</span>
      <div class="sim-key-cols"><div><h4>Hodnocení teď: ${ev.pct} %${ev.outcome ? ' · ' + H(ev.outcome.label) : ''}</h4><ul>${ev.items.map(x => `<li class="${x.ok ? 'ok' : 'no'}">${x.ok ? '✓' : '✗'} ${H(T(x.rule.label))}</li>`).join('')}</ul></div>
      ${det.length ? `<div><h4>Údaje, které určí student</h4><ul>${det.join('')}</ul></div>` : ''}
      ${picks.length ? `<div><h4>Správný výběr subjektu</h4><ul>${picks.join('')}</ul></div>` : ''}</div></div>`;
  }

  /* o: { def, area, title, status, moduleLabel, st, tools (ladicí lišta), sandbox (klíč, volba obsazení, rozbor na místě),
          save(st, result) → Promise, finish(st, ev), toast(msg, err), ref(ref) → html, back (html odkazu zpět), restartConfirm } */
  function mount(box, o) {
    const P = { st: o.st || null, vo: { view: 0, open: null, kind: '', jf: '', doc: null }, timer: null, last: 0, savedAt: 0, speed: 1, dbg: false, key: !!o.sandbox, busy: false, alive: true, seed: o.seed || 1, fbN: null, poll: null, sending: false, ro: !!o.readonly, watch: null, seen: null };
    const def = o.def, toast = o.toast || ((m) => root.alert && root.alert(m)), T = s => RQSim.text(def, P.st, s);
    const save = r => { if (!o.save || !P.st || P.ro) return Promise.resolve(); P.st.saved_at = Date.now(); P.savedAt = Date.now(); return o.save(P.st, r); };
    const $ = s => box.querySelector(s);

    function intro() {
      const tm = def.time || {};
      box.innerHTML = `<div class="sim-page sim-intro"><div class="eyebrow">Simulace · ${H(o.moduleLabel || '')}${o.sandbox ? ' · zkušební průchod' : ''}</div><h1>${H(o.title || def.title || '')}</h1>
        ${def.role ? `<p class="sim-role">Vaše role: <b>${H(def.role)}</b></p>` : ''}${textHtml(def.intro)}
        ${RQSim.live(def) ? `<p class="muted">Běžící čas: 1 minuta = ${dur(tm.rate)} simulovaného času${tm.prep_minutes ? ` · příprava ${tm.prep_minutes} min` : ''}.</p>` : '<p class="muted">Čas se posouvá jen vašimi kroky.</p>'}
        ${o.sandbox ? `<p class="sim-sandbox">Zkušební průchod se nikam neukládá. <label>Obsazení rolí a náhoda č. <input type="number" min="1" id="simSeed" value="${P.seed}" style="width:80px"></label></p>` : ''}
        <p><button type="button" class="${BTN}" id="simStart">Začít simulaci</button> ${o.back || ''}</p></div>`;
      $('#simStart').onclick = async () => {
        if (o.sandbox) P.seed = Math.max(1, +($('#simSeed')?.value || 1));
        P.st = RQSim.start(def, o.sandbox ? P.seed : o.seed); P.fbN = null; P.vo = { view: 0, open: null, kind: '', jf: '', doc: null };
        await save(); paint(); run();
      };
    }

    function run() {
      stopTimer();
      if (P.ro) return;
      if (!P.alive || !P.st || !RQSim.live(def) || P.st.ended) return;
      P.last = Date.now(); P.timer = setInterval(tick, 1000);
    }
    function stopTimer() { if (P.timer) { clearInterval(P.timer); P.timer = null; return true; } return false; }
    function tick() {
      if (!P.alive || !P.st || !box.isConnected) { stop(); return; }
      const now = Date.now(), dt = now - P.last; P.last = now;
      if (document.hidden && def.time?.pause_when_closed !== false) return;
      const st0 = P.st;
      if (st0.phase === 'prep') {
        const left = st0.prep_ms - dt * P.speed;
        if (left <= 0) { P.st = RQSim.begin(def, st0); P.vo.open = null; save(); paint(); return; }
        st0.prep_ms = left; const el = $('#simPrepLeft'); if (el) el.textContent = mmss(left); return;
      }
      const n0 = st0.inbox.length, p0 = st0.pending.length;
      P.st = RQSim.advance(def, st0, dt / 60000 * def.time.rate * P.speed);
      if (P.st.ended) return finish();
      if (P.st.inbox.length !== n0 || P.st.pending.length !== p0) { if (P.st.inbox.length > n0) P.vo.open = P.st.inbox.length - 1; save(); paint(); return; }
      const c = $('#simClock'); if (c) c.textContent = RQSim.clock(def, P.st.t);
      box.querySelectorAll('[data-eta]').forEach(e => { e.textContent = 'hotovo za ' + dur(Math.max(0, +e.dataset.eta - P.st.t)); });
      if (now - P.savedAt > 15000) save();
    }

    function paint() {
      if (!P.alive) return;
      const st = P.st, vo = P.vo; vo.def = def; vo.area = o.area; vo.st = st;
      const U = RQSimView.ui(def, o.area), docsSep = U.panels.some(p => p.type === 'docs'), views = U.panels.filter(p => p.type in RQSimView.PANEL);
      const cv = views[Math.min(vo.view || 0, Math.max(0, views.length - 1))] || {};
      if (vo.open == null) { for (let i = st.inbox.length - 1; i >= 0; i--) if (!(docsSep && (def.prep_messages || []).includes(st.inbox[i].id))) { vo.open = i; break; } }
      const cur = vo.open != null ? st.inbox[vo.open] : null;
      if (cur && !cur.read && (!views.length || cv.type === 'mail')) cur.read = true;
      box.innerHTML = RQSimView.page(def, st, { ...vo, title: o.title, status: o.status, moduleLabel: o.moduleLabel, ref: o.ref, debug: o.tools ? debugBar() : '' });
      RQSimView.bindView(box, vo, paint);
      box.querySelectorAll('[data-act]').forEach(b => b.onclick = () => doAct(b.dataset.act));
      box.querySelectorAll('[data-req]').forEach(b => b.onclick = () => doAct('req:' + b.dataset.req));
      box.querySelectorAll('[data-det]').forEach(el => el.onchange = () => {
        const [role, field] = el.dataset.det.split('.'), fd = RQSim.fieldDef(def, role, field), v = el.value === '' ? null : fd?.type === 'bool' ? el.value === 'true' : fd?.type === 'number' ? +el.value : el.value;
        if (v == null) return;
        try { P.st = RQSim.determine(def, P.st, role, field, v); save(); toast('Zapsáno.'); paint(); } catch (e) { toast(e.message, true); } });
      $('#simBegin')?.addEventListener('click', () => { P.st = RQSim.begin(def, P.st); P.vo.open = null; save(); paint(); });
      $('#simRestart')?.addEventListener('click', async () => {
        if (!confirm(o.restartConfirm || 'Zahodit tento průchod a začít znovu?')) return;
        stopTimer(); if (o.restart) return o.restart();
        P.st = null; intro();
      });
      if (o.tools) bindDebug();
      if (P.ro) { roMode(); return; }
      afterChange();
    }
    // týmový průchod: řídí jiný člen → jen sledování (o.watch po 4 s), převzetí řízení (o.take)
    function roMode() {
      box.querySelectorAll('[data-act],[data-req],[data-det],#simRestart,#simBegin,.sim-debug button').forEach(b => { b.disabled = true; });
      const bn = document.createElement('div'); bn.className = 'sim-ro';
      bn.innerHTML = `<span>Úkony teď dělá <b>${H(P.driver || 'jiný člen týmu')}</b> – sledujete průběh (obnovuje se sám).</span> <button type="button" class="${BTN}" data-take>Převzít řízení</button>`;
      const head = box.querySelector('.sim-head'); (head ? head.parentNode : box).insertBefore(bn, head ? head.nextSibling : box.firstChild);
      bn.querySelector('[data-take]').onclick = take;
      if (!P.watch && o.watch) P.watch = setInterval(watchTick, 4000);
    }
    async function watchTick() {
      if (!P.alive || !P.ro || document.hidden) return;
      let w; try { w = await o.watch(); } catch { return; }
      if (!w || !P.alive || !P.ro) return;
      if (w.finished_at) { clearInterval(P.watch); P.watch = null; if (o.teamDone) o.teamDone(); return; }
      if (w.driving) return setRo(false, w.state);
      P.driver = w.driver;
      if (w.updated_at !== P.seen) { P.seen = w.updated_at; const n0 = P.st ? P.st.inbox.length : 0; P.st = RQSim.upgrade(w.state); if (P.st.inbox.length > n0) P.vo.open = P.st.inbox.length - 1; paint(); }
    }
    async function take() {
      if (!o.take) return;
      try { const r = await o.take(); setRo(false, r && r.state); toast('Řízení je vaše.'); } catch (e) { toast(e.message, true); }
    }
    function setRo(on, state, driver) {
      P.ro = !!on; if (driver !== undefined) P.driver = driver;
      if (state) P.st = RQSim.upgrade(state);
      if (P.ro) { stopTimer(); } else { if (P.watch) { clearInterval(P.watch); P.watch = null; } if (P.st && RQSim.live(def) && P.st.saved_at && P.st.phase === 'run' && def.time?.pause_when_closed === false) P.st = RQSim.advance(def, P.st, 0); }
      paint(); if (!P.ro) run();
    }
    // nová zpětná vazba → dialog; nové položky k posouzení → odeslat vyučujícímu (o.review)
    function afterChange() {
      const st = P.st; if (!st) return;
      const fb = st.fb || []; if (P.fbN == null) P.fbN = fb.length;
      if (fb.length > P.fbN) { const nw = fb.slice(P.fbN).filter(f => f.show && f.text); P.fbN = fb.length; if (nw.length) fbDialog(nw); }
      const un = RQSim.waiting(st).filter(r => !r.sent);
      if (o.review && un.length && !P.sending) {
        P.sending = true;
        Promise.all(un.map(r => o.review(r.key, r, def.actions.find(a => a.id === r.action), summary(def.actions.find(a => a.id === r.action), r.payload)).then(() => { if (P.st.reviews?.[r.key]) P.st.reviews[r.key].sent = true; })))
          .then(() => save()).catch(e => toast('Odeslání k posouzení se nepovedlo: ' + e.message, true)).finally(() => { P.sending = false; });
      }
    }
    // čitelný obsah odeslané položky pro vyučujícího: [{label, value}]
    function summary(a, pl) {
      if (!a) return [];
      if (a.form) return (a.form.fields || []).map(f => { const v = pl?.form?.[f.id], ops = f.options || [];
        return { label: T(f.label), value: f.type === 'checks' ? (v || []).map(id => T(ops.find(x => x.id === id)?.label || id)).join('; ') : f.type === 'select' ? T(ops.find(x => x.id === v)?.label || v || '') : String(v || '') }; });
      if (a.choice) return [{ label: T(a.choice.prompt || a.label), value: T(a.choice.options.find(x => x.id === pl?.choice)?.label || pl?.choice || '') }];
      if (a.pick) return [{ label: T(a.pick.prompt || a.label), value: (def.world?.subjects || []).find(x => x.id === pl?.pick)?.name || pl?.pick || '' }];
      return [];
    }
    function fbDialog(L) {
      document.getElementById('simFb')?.remove();
      const ov = document.createElement('div'); ov.id = 'simFb'; ov.className = 'sim-ovl';
      const TN = { ok: 'Správně', bad: 'Pozor', info: 'Zpětná vazba', critical: 'Kritická chyba' };
      ov.innerHTML = `<div class="sim-dlgbox sim-fbdlg" role="dialog" aria-modal="true">${L.map(f => `<div class="tone ${H(f.tone === 'critical' ? 'bad' : f.tone)}">${H(TN[f.tone] || TN.info)}</div><p>${H(T(f.text))}</p>`).join('')}
        <div class="sim-dlg-act"><button type="button" class="${BTN}" data-x>Rozumím</button></div></div>`;
      document.body.appendChild(ov); const x = ov.querySelector('[data-x]'); x.onclick = () => ov.remove(); x.focus();
      ov.addEventListener('keydown', e => { if (e.key === 'Escape') ov.remove(); });
    }
    // verdikty a ruční zásahy od vyučujícího (o.poll → {reviews:[{id,key,verdict,comment}], interventions:[{id,event_id,note}]})
    async function pull() {
      if (!o.poll || !P.alive || !P.st || P.st.ended) return;
      let u; try { u = await o.poll(); } catch { return; }
      if (!P.alive || !P.st || !u) return;
      const rs = [], is = []; let st = P.st;
      (u.reviews || []).forEach(r => { st = RQSim.verdict(def, st, r.key, r.verdict, r.comment); rs.push(r.id); });
      (u.interventions || []).forEach(x => { if (!(st.ivDone || []).includes(x.id)) { st = RQSim.manual(def, st, x.event_id, x.note); st.ivDone = [...(st.ivDone || []), x.id]; } is.push(x.id); });
      if (!rs.length && !is.length) return;
      const n0 = P.st.inbox.length; P.st = st; if (st.inbox.length > n0) P.vo.open = st.inbox.length - 1;
      const ev = (u.interventions || []).map(x => x.event_id);
      toast(rs.length ? 'Vyučující posoudil(a) vaši práci – podívejte se do zpráv.' : ev.includes('_pause') ? 'Vyučující simulaci pozastavil.' : ev.includes('_resume') ? 'Simulace znovu běží.' : 'Přišla nová zpráva od vyučujícího.');
      await save(); if (o.ack) o.ack(rs, is).catch(() => {});
      if (P.st.ended) return finish();
      paint(); if (!P.timer) run();
    }
    // ve zkušebním průchodu hraje autor i vyučujícího
    function teach(key, vid) {
      const c = box.querySelector(`[data-vcomment="${CSS.escape(key)}"]`)?.value || '';
      const n0 = P.st.inbox.length; P.st = RQSim.verdict(def, P.st, key, vid, c); if (P.st.inbox.length > n0) P.vo.open = P.st.inbox.length - 1;
      if (P.st.ended) return finish(); paint(); if (!P.timer) run();
    }
    function teachManual(eid) {
      const n = box.querySelector('#simManNote')?.value || '';
      const n0 = P.st.inbox.length; P.st = RQSim.manual(def, P.st, eid, n); if (P.st.inbox.length > n0) P.vo.open = P.st.inbox.length - 1;
      if (P.st.ended) return finish(); paint();
    }

    // Ladicí lišta (redakce): rychlost, posun času, stav; ve Studiu i klíč
    function debugBar() {
      const st = P.st, live = RQSim.live(def);
      return `<div class="sim-debug"><b>${o.sandbox ? 'Zkušební průchod (neukládá se)' : 'Ladění (vidí jen redakce)'}</b>
        ${live ? `<label>Rychlost <select id="simSpeed">${[1, 5, 20, 60].map(x => `<option value="${x}"${P.speed === x ? ' selected' : ''}>×${x}</option>`).join('')}</select></label>` : ''}
        <button type="button" class="btn small" data-skip="6">+6 h</button><button type="button" class="btn small" data-skip="24">+1 den</button><button type="button" class="btn small" data-skip="72">+3 dny</button>
        ${o.sandbox ? `<label><input type="checkbox" id="simKey"${P.key ? ' checked' : ''}> klíč</label><span class="muted">obsazení č. ${H(st.seed)}</span><button type="button" class="btn small" id="simEnd">Ukončit a rozbor</button>` : ''}
        <label><input type="checkbox" id="simDbgShow"${P.dbg ? ' checked' : ''}> stav</label>
        ${P.dbg ? `<pre>${H(JSON.stringify({ den: +(st.t / 24).toFixed(2), faze: st.phase, etapa: st.stage, seed: st.seed, role: st.cast, zmeny_sveta: st.wset,
          naplanovano: Object.fromEntries(Object.entries(st.sched).map(([k, v]) => [k, v === -1 ? 'v tomto průchodu nenastane' : 'den ' + (v / 24).toFixed(2)])),
          probiha: st.pending.map(p => p.id + ' → den ' + (p.due / 24).toFixed(2)), stav: st.vars, urceno: st.det, vyzadano: st.revealed, hotovo: Object.fromEntries(Object.entries(st.done).map(([k, v]) => [k, 'den ' + (v / 24).toFixed(2)])) }, null, 1))}</pre>` : ''}
        ${o.sandbox ? teacherRow(st) : ''}
        ${o.sandbox && P.key ? key(def, st) : ''}</div>`;
    }
    function teacherRow(st) {
      const W = RQSim.waiting(st), M = (def.events || []).filter(e => e.manual);
      if (!W.length && !M.length) return '';
      return `<div class="sim-teach"><b>Jako vyučující:</b>
        ${W.map(r => { const a = def.actions.find(x => x.id === r.action); return `<div class="sim-teach-r"><span>${H(T(a?.label || r.action))}</span><input class="input" placeholder="komentář (nepovinný)" data-vcomment="${H(r.key)}">${(a?.review?.verdicts || []).map(v => `<button type="button" class="btn small" data-verdict="${H(r.key)}|${H(v.id)}">${H(v.label)}</button>`).join('')}</div>`; }).join('')}
        ${M.length ? `<div class="sim-teach-r"><span>Ruční událost</span><select id="simMan">${M.map(e => `<option value="${H(e.id)}">${H(e.label || e.id)}${st.fired[e.id] != null ? ' (už poslána)' : ''}</option>`).join('')}</select><input class="input" id="simManNote" placeholder="poznámka studentovi (nepovinná)"><button type="button" class="btn small" id="simManGo">Poslat</button></div>` : ''}</div>`;
    }
    function bindDebug() {
      $('#simSpeed')?.addEventListener('change', e => { P.speed = +e.target.value; });
      $('#simDbgShow')?.addEventListener('change', e => { P.dbg = e.target.checked; paint(); });
      $('#simKey')?.addEventListener('change', e => { P.key = e.target.checked; paint(); });
      $('#simEnd')?.addEventListener('click', () => finish());
      box.querySelectorAll('[data-verdict]').forEach(b => b.onclick = () => { const [k, v] = b.dataset.verdict.split('|'); teach(k, v); });
      $('#simManGo')?.addEventListener('click', () => teachManual($('#simMan').value));
      box.querySelectorAll('.sim-debug [data-skip]').forEach(b => b.onclick = () => skip(+b.dataset.skip));
    }
    // posun času o h hodin (ladicí lišta, testy)
    function skip(h) {
      if (!P.st) return;
      if (P.st.phase === 'prep') P.st = RQSim.begin(def, P.st);
      const n0 = P.st.inbox.length;
      P.st = RQSim.advance(def, P.st, h);
      if (P.st.ended) return finish();
      if (P.st.inbox.length > n0) P.vo.open = P.st.inbox.length - 1;
      save(); paint();
    }

    async function doAct(id) {
      if (P.busy || P.ro) return;
      const a = id.startsWith('req:') ? { id } : def.actions.find(x => x.id === id); if (!a) return;
      if (a.confirm && !confirm(a.confirm)) return;
      let payload = null;
      if (a.choice || a.form || a.pick) { payload = await dialog(a); if (!payload) return; }
      P.busy = true;
      try {
        const n0 = P.st.inbox.length;
        P.st = RQSim.act(def, P.st, id, payload);
        if (P.st.inbox.length > n0) P.vo.open = P.st.inbox.length - 1;
        if (P.st.ended) return finish();
        save(); paint(); if (!P.timer) run();
      } catch (e) { toast(e.message, true); }
      finally { P.busy = false; }
    }

    async function finish() {
      stopTimer();
      const st = P.st, ev = RQSim.evaluate(def, st);
      if (o.finish && (await o.finish(st, ev)) !== false) return;
      box.innerHTML = result(def, st, { title: o.title, ref: o.ref, sandbox: o.sandbox, actions: `<p><button type="button" class="${BTN}" id="simAgain">Zkusit znovu</button> ${o.back || ''}</p>` });
      $('#simAgain').onclick = () => { P.st = null; P.fbN = null; intro(); };
    }

    // Volba, formulář nebo výběr subjektu v dialogu → {choice} / {form} / {pick}. Hodiny mezitím běží.
    function dialog(a) {
      return new Promise(resolve => {
        document.getElementById('simDlg')?.remove();
        const ov = document.createElement('div'); ov.id = 'simDlg'; ov.className = 'sim-ovl';
        const f = a.form, c = a.choice, pk = a.pick, days = a.days || 0;
        const pc = pk ? RQSim.pickCandidates(def, P.st, pk) : [], tl = id => (def.world?.config?.subject_types || []).find(t => t.id === id)?.label || id;
        ov.innerHTML = `<form class="sim-dlgbox sim-dlg" role="dialog" aria-modal="true" aria-labelledby="simDlgH">
          <h2 id="simDlgH">${H(T(c ? (c.prompt || a.label) : pk ? (pk.prompt || a.label) : (f.title || a.label)))}</h2>${f && f.intro ? `<p class="muted">${H(T(f.intro))}</p>` : ''}
          ${pk ? `<input class="input" placeholder="Hledat…" data-pq><div class="sim-opts sim-pick">${pc.map((x, i) => `<label data-prow="${H((x.name + ' ' + tl(x.type)).toLowerCase())}"><input type="radio" name="pk" value="${H(x.id)}"${i ? '' : ' required'}> ${H(x.name)} <span class="muted">· ${H(tl(x.type))}</span></label>`).join('')}</div>` : ''}
          ${c ? `<div class="sim-opts">${c.options.map((x, i) => `<label><input type="radio" name="ch" value="${H(x.id)}"${i ? '' : ' required'}> ${H(T(x.label))}</label>`).join('')}</div>` : ''}
          ${f ? (f.fields || []).map(fl => `<fieldset class="sim-field"><legend>${H(T(fl.label))}</legend>${
              fl.type === 'select' ? fl.options.map((x, i) => `<label><input type="radio" name="f_${H(fl.id)}" value="${H(x.id)}"${i ? '' : ' required'}> ${H(T(x.label))}</label>`).join('')
            : fl.type === 'checks' ? fl.options.map(x => `<label><input type="checkbox" name="f_${H(fl.id)}" value="${H(x.id)}"> ${H(T(x.label))}</label>`).join('')
            : `<textarea name="f_${H(fl.id)}" rows="3"></textarea>`}</fieldset>`).join('') : ''}
          ${RQSim.live(def) ? '<p class="muted">Hodiny mezitím běží.</p>' : ''}
          <div class="sim-dlg-act"><button type="button" class="btn" data-x>Zrušit</button><button type="submit" class="${BTN}">${days ? `Provést (${dur(days * 24)})` : 'Provést'}</button></div></form>`;
        document.body.appendChild(ov);
        const done = v => { ov.remove(); resolve(v); };
        ov.querySelector('[data-x]').onclick = () => done(null);
        ov.addEventListener('keydown', e => { if (e.key === 'Escape') done(null); });
        ov.querySelector('form').onsubmit = e => {
          e.preventDefault(); const fd = new FormData(e.target);
          if (c) return done({ choice: fd.get('ch') });
          if (pk) return done({ pick: fd.get('pk') });
          const out = {}; (f.fields || []).forEach(fl => { out[fl.id] = fl.type === 'checks' ? fd.getAll('f_' + fl.id) : (fd.get('f_' + fl.id) || ''); });
          done({ form: out });
        };
        ov.querySelector('[data-pq]')?.addEventListener('input', e => { const t = e.target.value.toLowerCase(); ov.querySelectorAll('[data-prow]').forEach(r => { r.hidden = !r.dataset.prow.includes(t); }); });
        ov.querySelector('input, textarea')?.focus();
      });
    }

    function stop() { if (stopTimer() && P.st && !P.st.ended) save(); }
    function onHide() { if (!P.alive) return; if (document.hidden) { if (P.timer) save(); } else P.last = Date.now(); }
    document.addEventListener('visibilitychange', onHide);
    root.addEventListener && root.addEventListener('pagehide', () => { if (P.alive && P.timer && P.st) save(); });

    if (o.poll) P.poll = setInterval(pull, o.pollMs || 15000);
    P.driver = o.driver;
    if (P.st) { paint(); run(); if (!P.ro) pull(); } else intro();
    return {
      get st() { return P.st; }, paint, stop, skip, setRo, get ro() { return P.ro; },
      pull, destroy() { stop(); P.alive = false; if (P.poll) clearInterval(P.poll); if (P.watch) clearInterval(P.watch); document.removeEventListener('visibilitychange', onHide); document.getElementById('simDlg')?.remove(); }
    };
  }

  root.RQSimPlayer = { mount, result, key };
})(typeof window !== 'undefined' ? window : globalThis);
