'use strict';
/* RegulaQuest Studio – vedení simulací: fronta „k posouzení“ (verdikty a komentáře vyučujícího) a ruční zásahy
   (ruční události scénáře poslané jednomu, více nebo všem otevřeným průchodům). Přihlašovací jména studentů
   se ukazují jen tady (správcům). Odznak v menu ukazuje počet položek čekajících na posouzení. */
window.RQSimTeach = (function () {
  const H = s => esc(s == null ? '' : String(s));
  let LOG = [], logSc = '', TRACE = null;
  let tab = 'wait', Q = [], DONE = [], SC = null, runsSc = null, RUNS = null, sel = new Set(), timer = null, lastCount = null;
  const box = () => document.getElementById('simTeachContent');
  const when = t => t ? new Date(t).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const visible = () => !document.getElementById('page-simteach')?.classList.contains('hidden');

  async function render() {
    const el = box(); if (!el) return;
    if (!el.innerHTML) el.innerHTML = '<p class="fine">Načítám…</p>';
    try {
      if (tab === 'wait') Q = await rpc('rq_sim_review_queue', { p_status: 'wait' });
      else if (tab === 'done') DONE = await rpc('rq_sim_review_queue', { p_status: 'done' });
      else if (tab === 'audit') { if (!SC) SC = (await rpc('rq_sim_admin', {})).scenarios || []; LOG = await rpc('rq_sim_access_log', { p_scenario: logSc || null, p_limit: 300 }); }
      else { if (!SC) SC = (await rpc('rq_sim_admin', {})).scenarios || []; if (!runsSc && SC.length) runsSc = SC[0].id; if (runsSc) RUNS = await rpc('rq_sim_runs_open', { p_scenario: runsSc }); }
    } catch (e) { el.innerHTML = `<div class="notice">${H(e.message)}</div>`; return; }
    if (tab === 'wait') badge(Q.length);
    const keepComments = {}; el.querySelectorAll('[data-vc]').forEach(t => { if (t.value) keepComments[t.dataset.vc] = t.value; });
    el.innerHTML = `<div class="page-head"><div><div class="eyebrow">SIMULACE / VEDENÍ</div><h1>Posuzování a zásahy</h1>
        <p>Co studenti odeslali k posouzení, a ruční události, které můžete poslat do běžících průchodů. Jména studentů vidí jen správci.</p></div>
        <div class="head-actions"><button class="btn" data-refresh>⟳ Obnovit</button></div></div>
      <div class="se-tabs">${[['wait', `Čeká na posouzení (${Q.length})`], ['done', 'Posouzené (14 dní)'], ['man', 'Ruční zásahy'], ['audit', 'Přístupy a úniky']].map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-ttab="${k}">${l}</button>`).join('')}</div>
      ${tab === 'wait' ? queue(Q, true) : tab === 'done' ? queue(DONE, false) : tab === 'audit' ? audit() : manual()}`;
    Object.entries(keepComments).forEach(([k, v]) => { const t = el.querySelector(`[data-vc="${k}"]`); if (t) t.value = v; });
    bind(el);
  }

  function payloadHtml(p) {
    const S = p && Array.isArray(p.summary) ? p.summary : [];
    return S.length ? `<dl class="st-dl">${S.map(x => `<dt>${H(x.label)}</dt><dd>${H(x.value || '—').replace(/\n/g, '<br>')}</dd>`).join('')}</dl>` : '<p class="fine">Bez obsahu (jen provedený úkon).</p>';
  }
  function queue(L, open) {
    if (!L.length) return `<p class="fine st-empty">${open ? 'Nic nečeká na posouzení. Stránka se sama obnovuje každých 15 s.' : 'Za posledních 14 dní nic.'}</p>`;
    return `<div class="st-list">${L.map(x => { const V = x.review?.verdicts || [], vd = V.find(v => v.id === x.verdict);
      return `<article class="st-card"><div class="st-h"><div><b>${H(x.label)}</b><div class="fine">${H(x.scenario)} · <b>${H(x.username || '?')}</b>${x.is_admin ? ' (redakce)' : ''} · den simulace ${H(x.payload?.day ?? x.day)} · odesláno ${H(when(x.created_at))}</div></div>
          ${open ? (x.review?.hold ? '<span class="tag warn">studentovi stojí čas</span>' : x.review?.timeout_days ? `<span class="tag">bez vyjádření do ${H(x.review.timeout_days)} dnů simulace platí „${H(V.find(v => v.id === x.review.timeout_verdict)?.label || '')}“</span>` : '') : `<span class="tag good">${H(vd ? vd.label : x.verdict)}</span>`}</div>
        ${x.review?.prompt ? `<p class="st-prompt">${H(x.review.prompt)}</p>` : ''}
        ${payloadHtml(x.payload)}
        ${open ? `<textarea class="textarea" rows="2" data-vc="${x.id}" placeholder="Komentář pro studenta (nepovinný)"></textarea>
          <div class="st-v">${V.map(v => `<button class="btn${v.retry ? '' : ' accent'}" data-decide="${x.id}" data-v="${H(v.id)}" title="${H(v.text || '')}">${H(v.label)}</button>`).join('')}</div>`
          : `${x.comment ? `<p class="fine">Komentář: ${H(x.comment)}</p>` : ''}<p class="fine">Posouzeno ${H(when(x.decided_at))}${x.applied ? ' · student už verdikt viděl' : ' · student ho uvidí, až simulaci otevře'}</p>`}</article>`; }).join('')}</div>`;
  }
  function manual() {
    if (!SC || !SC.length) return '<p class="fine">Žádné scénáře.</p>';
    const ev = RUNS?.events || [], runs = RUNS?.runs || [];
    return `<div class="st-man"><label class="form-field"><span>Scénář</span><select class="select" data-msc>${SC.map(s => `<option value="${H(s.id)}"${s.id === runsSc ? ' selected' : ''}>${H(s.title)}</option>`).join('')}</select></label>
      ${!ev.length ? '<p class="notice">Scénář nemá žádné ruční události. Přidáte je v editoru scénáře (Události → spouštěč „Ručně – pošle vyučující“).</p>' : ''}
      <h3>Otevřené průchody (${runs.length})</h3>
      ${runs.length ? `<div class="st-sel"><button class="btn tiny" data-all>Vybrat vše</button><button class="btn tiny" data-none>Zrušit výběr</button>
          <label>Náhodně <input class="input tiny" type="number" min="1" value="3" data-rn style="width:60px"></label><button class="btn tiny" data-rand>Vybrat náhodně</button></div>
        <table class="se-tbl st-runs"><tr><th></th><th>Student</th><th>Den simulace</th><th>Naposledy</th><th>Čeká na posouzení</th><th>Už posláno</th></tr>
        ${runs.map(r => `<tr><td><input type="checkbox" data-run="${H(r.id)}"${sel.has(r.id) ? ' checked' : ''}></td><td><b>${H(r.username || '?')}</b>${r.is_admin ? ' <span class="fine">(redakce)</span>' : ''}</td><td>${H(r.day)}</td><td>${H(when(r.updated_at))}</td><td>${r.waiting || ''}</td>
          <td class="fine">${(r.sent || []).map(id => H(ev.find(e => e.id === id)?.label || id)).join(', ')}${r.pending ? ` <span class="tag warn">${r.pending} čeká na převzetí</span>` : ''}</td></tr>`).join('')}</table>` : '<p class="fine">Nikdo teď scénář nehraje.</p>'}
      ${ev.length && runs.length ? `<div class="st-send"><label class="form-field"><span>Ruční událost</span><select class="select" data-mev>${ev.map(e => `<option value="${H(e.id)}">${H(e.label)}</option>`).join('')}</select></label>
        <label class="form-field"><span>Poznámka studentovi (nepovinná – přijde jako zpráva od vyučujícího)</span><textarea class="textarea" rows="2" data-mnote></textarea></label>
        <button class="btn accent" data-msend>Poslat vybraným (${sel.size})</button> <span class="fine">Student událost dostane do 15 s, pokud má simulaci otevřenou, jinak při dalším otevření.</span></div>` : ''}</div>`;
  }

  // ---------- přístupy a dohledání úniku ----------
  // neviditelné označení: U+2060, 32× U+200B (0) / U+200C (1), U+2060 → 8 hex znaků
  function decodeMarks(t) {
    const out = new Set(), re = /\u2060([\u200b\u200c]{32})\u2060/g; let m;
    while ((m = re.exec(t))) { let v = 0; for (const ch of m[1]) v = (v * 2) + (ch === '\u200c' ? 1 : 0); out.add(v.toString(16).padStart(8, '0')); }
    return [...out];
  }
  function audit() {
    return `<div class="st-man"><h3>Dohledat únik</h3>
      <p class="fine">Každý účet dostává texty scénáře s neviditelným označením (úvod, zprávy, vysvětlení v rozboru). Když se text scénáře objeví mimo aplikaci, vložte ho sem – označení se přečte a ukáže, ze kterého účtu kopie pochází. Funguje u zkopírovaného textu, ne u snímku obrazovky nebo přepsaného textu.</p>
      <textarea class="textarea" rows="4" id="trText" placeholder="Vložte zkopírovaný text scénáře…"></textarea>
      <p><button class="btn accent" data-trace>Dohledat</button></p>
      ${TRACE ? (TRACE.length ? `<table class="se-tbl"><tr><th>Účet</th><th>Scénář</th><th>Načteno</th></tr>${TRACE.map(x => `<tr><td><b>${H(x.username)}</b> <span class="fine">${H(x.role)}</span></td><td>${H(x.scenario)}</td><td class="fine">${x.loads ? `${x.loads}× · poprvé ${H(when(x.first))} · naposledy ${H(when(x.last))}` : 'v záznamu přístupů není'}</td></tr>`).join('')}</table>`
        : '<p class="notice">V textu není žádné rozpoznatelné označení (mohl být přepsaný, upravený nebo jde jen o část bez označených pasáží).</p>') : ''}
      <h3>Záznam přístupů</h3>
      <label class="form-field" style="max-width:420px"><span>Scénář</span><select class="select" data-lsc><option value="">Všechny</option>${(SC || []).map(s => `<option value="${H(s.id)}"${s.id === logSc ? ' selected' : ''}>${H(s.title)}</option>`).join('')}</select></label>
      <p class="fine">Kdo si kdy scénář načetl (nejvýš jeden záznam za 10 minut na účet a scénář). Posledních 300 záznamů.</p>
      <table class="se-tbl"><tr><th>Kdy</th><th>Účet</th><th>Scénář</th><th>Ve cvičení</th></tr>${LOG.map(l => `<tr><td class="fine">${H(when(l.at))}</td><td>${H(l.username || '?')} <span class="fine">${H(l.role || '')}</span></td><td>${H(l.scenario || l.scenario_id)}</td><td class="fine">${l.term_id ? 'ano' : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="fine">Zatím žádné záznamy.</td></tr>'}</table></div>`;
  }
  function bind(el) {
    el.querySelector('[data-lsc]')?.addEventListener('change', e => { logSc = e.target.value; render(); });
    el.querySelector('[data-trace]')?.addEventListener('click', async () => {
      const codes = decodeMarks(el.querySelector('#trText').value); TRACE = [];
      for (const c of codes) { try { TRACE.push(...await rpc('rq_sim_trace', { p_code: c })); } catch (x) { toast(x.message, true); } }
      render();
    });
    el.querySelector('[data-refresh]').onclick = () => { SC = null; render(); };
    el.querySelectorAll('[data-ttab]').forEach(b => b.onclick = () => { tab = b.dataset.ttab; render(); });
    el.querySelectorAll('[data-decide]').forEach(b => b.onclick = async () => {
      const id = +b.dataset.decide, c = el.querySelector(`[data-vc="${id}"]`)?.value || '';
      b.disabled = true;
      try { await rpc('rq_sim_review_decide', { p_id: id, p_verdict: b.dataset.v, p_comment: c }); toast('Posouzeno – student verdikt uvidí ve zprávách.'); } catch (e) { toast(e.message, true); }
      const t = el.querySelector(`[data-vc="${id}"]`); if (t) t.value = '';
      render();
    });
    el.querySelector('[data-msc]')?.addEventListener('change', e => { runsSc = e.target.value; sel.clear(); render(); });
    el.querySelectorAll('[data-run]').forEach(cb => cb.onchange = () => { cb.checked ? sel.add(cb.dataset.run) : sel.delete(cb.dataset.run); const b = el.querySelector('[data-msend]'); if (b) b.textContent = `Poslat vybraným (${sel.size})`; });
    el.querySelector('[data-all]')?.addEventListener('click', () => { (RUNS?.runs || []).forEach(r => sel.add(r.id)); render(); });
    el.querySelector('[data-none]')?.addEventListener('click', () => { sel.clear(); render(); });
    el.querySelector('[data-rand]')?.addEventListener('click', () => { const n = Math.max(1, +el.querySelector('[data-rn]').value || 1), L = (RUNS?.runs || []).map(r => r.id).sort(() => Math.random() - 0.5); sel = new Set(L.slice(0, n)); render(); });
    el.querySelector('[data-msend]')?.addEventListener('click', async () => {
      if (!sel.size) { toast('Vyberte aspoň jeden průchod.', true); return; }
      const ev = el.querySelector('[data-mev]').value, note = el.querySelector('[data-mnote]').value || '';
      try { const n = await rpc('rq_sim_intervene', { p_runs: [...sel], p_event: ev, p_note: note }); toast(`Posláno do ${n} průchodů.`); sel.clear(); render(); } catch (e) { toast(e.message, true); }
    });
  }

  // odznak v menu + upozornění na nové položky (každých 30 s; na otevřené stránce fronty obnova po 15 s)
  function badge(n) {
    const el = document.getElementById('navTeach'); if (el) el.textContent = n || '';
    if (lastCount != null && n > lastCount && !visible()) toast(`Nová položka k posouzení v simulaci (${n} čeká).`);
    lastCount = n;
  }
  async function poll() {
    if (document.hidden || typeof rpc !== 'function') return;
    try { if (visible() && tab === 'wait') { const ta = box()?.querySelector('textarea:focus'); if (!ta) render(); } else badge(await rpc('rq_sim_review_count', {})); } catch { }
  }
  function startPolling() { if (timer) return; timer = setInterval(() => { poll(); }, 15000); setTimeout(poll, 3000); }
  startPolling();
  return { render, poll };
})();
