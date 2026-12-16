'use strict';
/* RegulaQuest Studio – cvičení simulací: nastavení (scénáře, přidělení, pokusy, varianta, výsledky, procvičování),
   termíny po paralelkách (skupinách) s kódem termínu a výsledky s přihlašovacími jmény (jen správci). */
window.RQSimEx = (function () {
  const H = s => esc(s == null ? '' : String(s));
  let D = null, cur = null, view = 'list', sub = 'set', R = null, rTerm = '', DEFS = null, dirty = false;
  const box = () => document.getElementById('simExContent');
  const local = t => { if (!t) return ''; const d = new Date(t); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const when = t => t ? new Date(t).toLocaleString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const stateOf = t => { const n = Date.now(); return n < +new Date(t.opens_at) ? 'upcoming' : n <= +new Date(t.closes_at) ? 'open' : 'closed'; };
  const ST = { upcoming: ['Brzy', ''], open: ['Probíhá', 'good'], closed: ['Skončilo', 'muted'] };
  const scTitle = id => (D?.scenarios || []).find(s => s.id === id)?.title || id;

  async function load() { D = await rpc('rq_sim_exercises_admin', {}); if (cur) cur = D.exercises.find(e => e.id === cur.id) || null; }
  async function render() {
    const el = box(); if (!el) return;
    if (!D) { el.innerHTML = '<p class="fine">Načítám…</p>'; try { await load(); } catch (e) { el.innerHTML = `<div class="notice">${H(e.message)}</div>`; return; } }
    if (view === 'teams') return teams(el);
    if (view === 'list' || !cur) return list(el);
    detail(el);
  }

  // ---------- seznam ----------
  function list(el) {
    const L = D.exercises, act = L.filter(e => !e.archived), arch = L.filter(e => e.archived);
    const card = e => { const T = e.terms, nx = T.find(t => stateOf(t) !== 'closed'), fin = T.reduce((a, t) => a + t.finished, 0), stu = T.reduce((a, t) => a + t.students + t.guests, 0);
      return `<article class="ex-card" data-open="${H(e.id)}" tabindex="0"><div class="ex-h"><b>${H(e.title)}</b>${T.some(t => stateOf(t) === 'open') ? '<span class="tag good">probíhá</span>' : ''}</div>
        <div class="fine">${e.scenarios.map(scTitle).map(H).join(' · ') || '<span class="bad">bez scénáře</span>'}</div>
        <div class="fine">${T.length} ${T.length === 1 ? 'termín' : T.length < 5 ? 'termíny' : 'termínů'}${nx ? ` · nejbližší ${H(when(nx.opens_at))}${nx.group ? ' (' + H(nx.group) + ')' : ''}` : ''} · odevzdalo ${fin} z ${stu}</div></article>`; };
    el.innerHTML = `<div class="page-head"><div><div class="eyebrow">SIMULACE / CVIČENÍ</div><h1>Cvičení</h1>
        <p>Cvičení = scénář(e) a pravidla. Každá paralelka (skupina) má vlastní termín a kód; host z jiné paralelky se připojí kódem. Po skončení se scénář studentům přesune do Procvičování.</p></div>
        <div class="head-actions"><button class="btn" data-teams>Týmy v paralelkách</button><button class="btn accent" data-new>+ Nové cvičení</button></div></div>
      ${act.length ? `<div class="ex-list">${act.map(card).join('')}</div>` : '<p class="fine">Zatím žádné cvičení.</p>'}
      ${arch.length ? `<details class="ex-arch"><summary>Archiv (${arch.length})</summary><div class="ex-list">${arch.map(card).join('')}</div></details>` : ''}`;
    el.querySelector('[data-teams]').onclick = () => { view = 'teams'; render(); };
    el.querySelector('[data-new]').onclick = async () => {
      try { const id = await rpc('rq_sim_exercise_save', { p_id: null, p_patch: { title: 'Nové cvičení' } }); await load(); cur = D.exercises.find(e => e.id === id); view = 'detail'; sub = 'set'; render(); } catch (e) { toast(e.message, true); } };
    el.querySelectorAll('[data-open]').forEach(c => { const go = () => { cur = D.exercises.find(e => e.id === c.dataset.open); view = 'detail'; sub = cur.terms.length ? 'terms' : 'set'; R = null; render(); };
      c.onclick = go; c.onkeydown = e => { if (e.key === 'Enter') go(); }; });
  }

  // ---------- detail ----------
  function detail(el) {
    const e = cur;
    el.innerHTML = `<div class="page-head"><div><div class="eyebrow">SIMULACE / CVIČENÍ</div><h1>${H(e.title)}</h1>${e.archived ? '<span class="tag">archiv</span>' : ''}</div>
        <div class="head-actions"><button class="btn" data-back>← Seznam</button><button class="btn" data-copy title="Nastavení bez termínů – např. na další semestr">Kopírovat</button>
        <button class="btn" data-arch>${e.archived ? 'Obnovit z archivu' : 'Archivovat'}</button><button class="btn danger" data-del>Smazat</button></div></div>
      <div class="se-tabs">${[['set', 'Nastavení'], ['terms', `Termíny (${e.terms.length})`], ['res', 'Výsledky']].map(([k, l]) => `<button class="${k === sub ? 'on' : ''}" data-sub="${k}">${l}</button>`).join('')}</div>
      <div id="exBody">${sub === 'set' ? settings(e) : sub === 'terms' ? terms(e) : '<p class="fine">Načítám výsledky…</p>'}</div>`;
    el.querySelector('[data-back]').onclick = () => { if (dirty && !confirm('Neuložené změny nastavení se ztratí. Pokračovat?')) return; dirty = false; view = 'list'; cur = null; render(); };
    el.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { if (dirty && !confirm('Neuložené změny nastavení se ztratí. Pokračovat?')) return; dirty = false; sub = b.dataset.sub; render(); });
    el.querySelector('[data-copy]').onclick = async () => { try { const id = await rpc('rq_sim_exercise_copy', { p_id: e.id }); await load(); cur = D.exercises.find(x => x.id === id); sub = 'set'; toast('Zkopírováno – doplňte termíny.'); render(); } catch (x) { toast(x.message, true); } };
    el.querySelector('[data-arch]').onclick = () => save({ archived: !e.archived });
    el.querySelector('[data-del]').onclick = async () => { if (!confirm(`Smazat cvičení „${e.title}“ včetně termínů?`)) return;
      try { await rpc('rq_sim_exercise_delete', { p_id: e.id }); await load(); view = 'list'; cur = null; render(); } catch (x) { toast(x.message, true); } };
    if (sub === 'set') bindSettings(el, e); else if (sub === 'terms') bindTerms(el, e); else results(el.querySelector('#exBody'), e);
  }
  async function save(patch, msg) {
    try { await rpc('rq_sim_exercise_save', { p_id: cur.id, p_patch: patch }); dirty = false; await load(); toast(msg || 'Uloženo.'); render(); } catch (x) { toast(x.message, true); }
  }

  function settings(e) {
    const S = D.scenarios, sel = new Set(e.scenarios), opt = (n, v, L) => `<select class="select" name="${n}">${L.map(([k, l]) => `<option value="${k}"${String(v) === String(k) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    const drafts = e.scenarios.filter(id => S.find(s => s.id === id)?.status === 'draft');
    return `<form class="ex-form" id="exSet">
      <label class="form-field"><span>Název</span><input class="input" name="title" value="${H(e.title)}" maxlength="200"></label>
      <label class="form-field"><span>Pokyn pro studenty (nepovinný)</span><textarea class="textarea" name="note" rows="2">${H(e.note)}</textarea></label>
      <fieldset class="ex-sc"><legend>Scénáře</legend>${S.map(s => `<label><input type="checkbox" name="sc" value="${H(s.id)}"${sel.has(s.id) ? ' checked' : ''}> ${H(s.title)} <span class="fine">· ${H(s.module)}${s.status === 'draft' ? ' · <span class="bad">koncept – studenti ho neuvidí</span>' : ''}</span></label>`).join('')}</fieldset>
      ${drafts.length ? `<p class="notice">Koncept ${drafts.map(scTitle).map(H).join(', ')} studenti ve cvičení neuvidí – v editoru ho přepněte na „připraveno“.</p>` : ''}
      <div class="ex-grid">
        <label class="form-field"><span>Přidělení scénáře</span>${opt('assign', e.assign, [['same', 'Všichni stejný (první zaškrtnutý)'], ['choice', 'Student si vybere'], ['random', 'Náhodně – každý student jeden']])}</label>
        <label class="form-field"><span>Práce</span>${opt('mode', e.mode, [['solo', 'Samostatně'], ['team', 'V týmech (stálé týmy paralelky, jeden společný průchod)']])}</label>
        <label class="form-field"><span>Počet pokusů (0 = neomezeně, dokud běží termín)</span><input class="input" type="number" min="0" max="20" name="attempts" value="${H(e.attempts)}"></label>
        <label class="form-field"><span>Počítá se pokus</span>${opt('score', e.score, [['best', 'Nejlepší'], ['last', 'Poslední']])}</label>
        <label class="form-field"><span>Varianta</span>${opt('variant', e.variant, [['attempt', 'Každý pokus jiná (jiné obsazení rolí, časování, náhodné události)'], ['same', 'Stejná pro všechny a všechny pokusy (srovnatelné hodnocení)']])}</label>
        <label class="form-field"><span>Kdy studenti uvidí výsledek a rozbor</span>${opt('results', e.results, [['finish', 'Hned po dokončení pokusu'], ['close', 'Po skončení termínu'], ['manual', 'Až je zveřejním']])}</label>
      </div>
      ${e.results === 'manual' ? `<p class="ex-rel">${e.released ? '<span class="tag good">výsledky zveřejněny</span> <button type="button" class="btn tiny" data-rel="0">Skrýt</button>' : '<span class="tag">výsledky skryté</span> <button type="button" class="btn tiny accent" data-rel="1">Zveřejnit výsledky</button>'}</p>` : ''}
      <div class="ex-grid"><label class="form-field ex-chk"><input type="checkbox" name="practice"${e.practice ? ' checked' : ''}> <span>Po skončení termínu nabídnout scénář v Procvičování (neomezeně, bez hodnocení)</span></label>
        <label class="form-field"><span>Procvičování dostupné do (prázdné = dokud ho nevypnete)</span><input class="input" type="date" name="practice_until" value="${H(e.practice_until || '')}"></label></div>
      <p><button class="btn accent" type="submit">Uložit nastavení</button></p></form>`;
  }
  function bindSettings(el, e) {
    const f = el.querySelector('#exSet');
    f.addEventListener('input', () => { dirty = true; });
    f.onsubmit = ev => { ev.preventDefault(); const fd = new FormData(f);
      save({ title: fd.get('title'), note: fd.get('note'), scenarios: fd.getAll('sc'), assign: fd.get('assign'), mode: fd.get('mode'), attempts: +fd.get('attempts') || 0,
        score: fd.get('score'), variant: fd.get('variant'), results: fd.get('results'), practice: fd.get('practice') === 'on', practice_until: fd.get('practice_until') || '' }); };
    el.querySelector('[data-rel]')?.addEventListener('click', b => save({ released: b.target.dataset.rel === '1' }, b.target.dataset.rel === '1' ? 'Výsledky jsou zveřejněné.' : 'Výsledky jsou skryté.'));
  }

  // ---------- termíny ----------
  function terms(e) {
    const G = D.groups;
    return `<p class="fine">Každá paralelka má vlastní termín. Živé cvičení otevřete na hodině tlačítkem „Otevřít teď“. Kód termínu ukažte studentům z jiné paralelky – po zadání se jim cvičení započítá v tomto termínu.</p>
      ${!e.scenarios.length ? '<p class="notice">Cvičení zatím nemá scénář (Nastavení).</p>' : ''}
      <table class="se-tbl ex-terms"><tr><th>Paralelka</th><th>Označení</th><th>Od</th><th>Do</th><th>Na hodině</th><th>Kód</th><th>Stav</th><th></th></tr>
      ${e.terms.map(t => { const s = stateOf(t); return `<tr data-term="${t.id}">
        <td><select class="select" data-f="group_id"><option value="">— jen kódem —</option>${G.map(g => `<option value="${H(g.id)}"${g.id === t.group_id ? ' selected' : ''}>${H(g.name)}</option>`).join('')}</select></td>
        <td><input class="input" data-f="label" value="${H(t.label)}" placeholder="např. úterý 9:15" style="width:150px"></td>
        <td><input class="input" type="datetime-local" data-f="opens_at" value="${local(t.opens_at)}"></td>
        <td><input class="input" type="datetime-local" data-f="closes_at" value="${local(t.closes_at)}"></td>
        <td style="text-align:center"><input type="checkbox" data-f="live"${t.live ? ' checked' : ''}></td>
        <td><b class="ex-code">${H(t.code)}</b><br><button class="btn tiny" data-show="${H(t.code)}">Promítnout</button><button class="btn tiny" data-newcode title="Starý kód přestane platit">Nový</button></td>
        <td><span class="tag ${ST[s][1]}">${ST[s][0]}</span><div class="fine">${t.students} studentů${t.guests ? ` + ${t.guests} hostů` : ''}<br>začalo ${t.started} · odevzdalo ${t.finished}</div></td>
        <td>${s !== 'open' ? '<button class="btn tiny accent" data-now>Otevřít teď</button>' : '<button class="btn tiny" data-stop>Ukončit teď</button>'}<button class="btn tiny danger" data-tdel>×</button></td></tr>`; }).join('')}</table>
      <p><button class="btn" data-addterm>+ Termín</button></p>`;
  }
  function bindTerms(el, e) {
    const put = async (id, patch, msg) => { try { await rpc('rq_sim_term_save', { p_id: id, p_patch: patch }); await load(); if (msg) toast(msg); render(); } catch (x) { toast(x.message, true); } };
    el.querySelectorAll('[data-term]').forEach(tr => {
      const id = +tr.dataset.term, t = e.terms.find(x => x.id === id);
      tr.querySelectorAll('[data-f]').forEach(inp => inp.onchange = () => {
        const f = inp.dataset.f, v = inp.type === 'checkbox' ? inp.checked : f.endsWith('_at') ? (inp.value ? new Date(inp.value).toISOString() : null) : inp.value;
        if (f.endsWith('_at') && !v) return;
        put(id, { [f]: v }, 'Termín uložen.'); });
      tr.querySelector('[data-now]')?.addEventListener('click', () => { const now = new Date(), dur = Math.max(30 * 60000, +new Date(t.closes_at) - +new Date(t.opens_at)); put(id, { opens_at: now.toISOString(), closes_at: new Date(+now + dur).toISOString() }, 'Termín je otevřený – konec za ' + Math.round(dur / 60000) + ' min.'); });
      tr.querySelector('[data-stop]')?.addEventListener('click', () => { if (confirm('Ukončit termín teď? Rozpracované pokusy půjde uložit ještě 15 minut, nový pokus už nikdo nezačne.')) put(id, { closes_at: new Date().toISOString() }, 'Termín je ukončený.'); });
      tr.querySelector('[data-newcode]').onclick = () => { if (confirm('Vygenerovat nový kód? Starý přestane platit.')) put(id, { new_code: true }); };
      tr.querySelector('[data-tdel]').onclick = async () => { if (!confirm('Smazat termín?')) return; try { await rpc('rq_sim_term_delete', { p_id: id }); await load(); render(); } catch (x) { toast(x.message, true); } };
      tr.querySelector('[data-show]').onclick = () => showCode(t.code, t);
    });
    el.querySelector('[data-addterm]').onclick = () => {
      const last = e.terms[e.terms.length - 1], st = last ? new Date(+new Date(last.opens_at) + 86400000) : (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 15, 0, 0); return d; })();
      const dur = last ? +new Date(last.closes_at) - +new Date(last.opens_at) : 90 * 60000;
      put(null, { exercise_id: e.id, opens_at: st.toISOString(), closes_at: new Date(+st + dur).toISOString(), live: last ? last.live : true }, 'Termín přidán – upravte paralelku a čas.');
    };
  }
  function showCode(code, t) {
    const ov = document.createElement('div'); ov.className = 'ex-proj';
    ov.innerHTML = `<div><div class="fine">${H(cur.title)}${t.label ? ' · ' + H(t.label) : ''}</div><p>Jste dnes na jiné paralelce? V aplikaci → Simulace zadejte kód termínu:</p><div class="ex-big">${H(code)}</div><button class="btn">Zavřít</button></div>`;
    document.body.appendChild(ov); const x = () => ov.remove(); ov.querySelector('button').onclick = x; ov.onclick = ev => { if (ev.target === ov) x(); };
    document.addEventListener('keydown', function k(ev) { if (ev.key === 'Escape') { x(); document.removeEventListener('keydown', k); } });
  }

  // ---------- týmy v paralelce ----------
  let tGroup = '', TEAMS = null, STU = null;
  async function teams(el) {
    if (!tGroup && D.groups.length) tGroup = D.groups[0].id;
    try { [TEAMS, STU] = tGroup ? await Promise.all([rpc('rq_sim_teams_admin', { p_group: tGroup }), rpc('rq_sim_group_students', { p_group: tGroup })]) : [[], []]; }
    catch (x) { el.innerHTML = `<div class="notice">${H(x.message)}</div>`; return; }
    const free = STU.filter(u => !u.team_id), mv = u => `<select class="select tiny" data-mv="${H(u.user_id)}"><option value="">${u.team_id ? 'přesunout…' : 'přidat do…'}</option>${TEAMS.filter(t => t.id !== u.team_id).map(t => `<option value="${H(t.id)}">${H(t.name)}</option>`).join('')}${u.team_id ? '<option value="-">bez týmu</option>' : ''}</select>`;
    el.innerHTML = `<div class="page-head"><div><div class="eyebrow">SIMULACE / CVIČENÍ / TÝMY</div><h1>Týmy v paralelkách</h1>
        <p>Týmy si zakládají studenti sami (automatický název bez jmen, kód pro přidání) a vydrží přes semestr. Tady složení zkontrolujete a upravíte. Studenti jsou vidět jen pod přihlašovacím kódem.</p></div>
        <div class="head-actions"><button class="btn" data-back>← Cvičení</button></div></div>
      <label class="form-field" style="max-width:420px"><span>Paralelka</span><select class="select" data-tg>${D.groups.map(g => `<option value="${H(g.id)}"${g.id === tGroup ? ' selected' : ''}>${H(g.name)}</option>`).join('')}</select></label>
      <div class="ex-teams">${TEAMS.map(t => `<article class="st-card"><div class="st-h"><b>${H(t.name)}</b><span class="ex-code">${H(t.code)}</span></div>
          <ul class="ex-mem">${t.members.map(m => `<li>${H(m.username)} ${mv({ user_id: m.user_id, team_id: t.id })}</li>`).join('') || '<li class="fine">prázdný</li>'}</ul>
          <div class="fine">${t.runs ? `týmových průchodů: ${t.runs}` : ''}</div><button class="btn tiny danger" data-tdel2="${H(t.id)}">${t.runs ? 'Vyprázdnit' : 'Rozpustit'}</button></article>`).join('') || '<p class="fine">V paralelce zatím není žádný tým.</p>'}</div>
      <p><button class="btn" data-tadd>+ Prázdný tým</button></p>
      <h3>Bez týmu (${free.length})</h3><ul class="ex-mem">${free.map(u => `<li>${H(u.username)} ${mv(u)}</li>`).join('') || '<li class="fine">všichni jsou v týmu</li>'}</ul>`;
    el.querySelector('[data-back]').onclick = () => { view = 'list'; render(); };
    el.querySelector('[data-tg]').onchange = e => { tGroup = e.target.value; teams(el); };
    const op = async (a) => { try { await rpc('rq_sim_team_admin', a); teams(el); } catch (x) { toast(x.message, true); } };
    el.querySelectorAll('[data-mv]').forEach(s => s.onchange = () => { if (!s.value) return; op({ p_op: 'move', p_team: s.value === '-' ? null : s.value, p_user: s.dataset.mv, p_group: null }); });
    el.querySelectorAll('[data-tdel2]').forEach(b => b.onclick = () => { if (confirm('Rozpustit tým? Členové budou bez týmu.')) op({ p_op: 'delete', p_team: b.dataset.tdel2, p_user: null, p_group: null }); });
    el.querySelector('[data-tadd]').onclick = () => op({ p_op: 'create', p_team: null, p_user: null, p_group: tGroup });
  }

  // ---------- výsledky ----------
  const counted = (e, runs) => { const f = runs.filter(r => r.finished_at && r.result && r.result.pct != null); if (!f.length) return null;
    return e.score === 'last' ? f[f.length - 1] : f.reduce((a, b) => (b.result.pct > a.result.pct ? b : a)); };
  async function results(el, e) {
    try { R = await rpc('rq_sim_exercise_results', { p_id: e.id }); if (!DEFS) { const a = await rpc('rq_sim_admin', {}); DEFS = Object.fromEntries(a.scenarios.map(s => [s.id, s.definition])); } }
    catch (x) { el.innerHTML = `<div class="notice">${H(x.message)}</div>`; return; }
    const rows = R.rows.filter(r => !rTerm || String(r.term_id) === rTerm), tl = id => { const t = e.terms.find(x => x.id === id); return t ? (t.group || t.label || 'termín ' + id) : '—'; };
    const C = rows.map(r => counted(e, r.runs)).filter(Boolean), avg = C.length ? Math.round(C.reduce((a, r) => a + r.result.pct, 0) / C.length) : null;
    // pravidla: kolik započtených pokusů je nesplnilo (pro rozbor na hodině)
    const rs = {}; C.forEach(r => { (r.result.bad || []).forEach(id => { (rs[r.scenario_id + '|' + id] = rs[r.scenario_id + '|' + id] || { bad: 0, n: 0 }).bad++; }); [...(r.result.ok || []), ...(r.result.bad || [])].forEach(id => { (rs[r.scenario_id + '|' + id] = rs[r.scenario_id + '|' + id] || { bad: 0, n: 0 }).n++; }); });
    const rl = Object.entries(rs).map(([k, v]) => { const [sid, rid] = k.split('|'), rule = (DEFS[sid]?.rules || []).find(x => x.id === rid); return { label: rule ? rule.label : rid, sc: scTitle(sid), ...v }; }).filter(x => x.bad).sort((a, b) => b.bad / b.n - a.bad / a.n);
    const stat = r => { const o = r.runs.find(x => !x.finished_at); return o ? `rozpracováno (den ${o.day ?? '?'})` : r.runs.length ? 'odevzdáno' : '<span class="fine">nezačal(a)</span>'; };
    el.innerHTML = `<div class="ex-rhead"><label>Termín <select class="select" data-rterm><option value="">Všechny</option>${e.terms.map(t => `<option value="${t.id}"${String(t.id) === rTerm ? ' selected' : ''}>${H(tl(t.id))} · ${H(when(t.opens_at))}</option>`).join('')}</select></label>
        <span>Účastníků <b>${rows.length}</b> · odevzdalo <b>${rows.filter(r => r.runs.some(x => x.finished_at)).length}</b> · průměr <b>${avg != null ? avg + ' %' : '—'}</b> <span class="fine">(počítá se ${e.score === 'last' ? 'poslední' : 'nejlepší'} pokus)</span></span>
        <button class="btn" data-csv>Export CSV</button><button class="btn" data-reload>⟳</button></div>
      <table class="se-tbl ex-res"><tr><th>Student</th>${R.mode === 'team' ? '<th>Tým</th>' : ''}<th>Termín</th><th>Stav</th><th>Výsledek</th><th>Pokusy</th><th>Naposledy</th></tr>
      ${rows.map(r => { const c = counted(e, r.runs), last = r.runs[r.runs.length - 1]; return `<tr><td><b>${H(r.username)}</b>${r.guest ? ' <span class="tag">host</span>' : ''}</td>${R.mode === 'team' ? `<td>${H(r.team || '—')}</td>` : ''}<td>${H(tl(r.term_id))}</td><td>${stat(r)}</td>
        <td>${c ? `<b>${c.result.pct} %</b> <span class="fine">${H(c.result.outcome || '')}</span>` : '—'}</td>
        <td>${r.runs.map(x => `<a href="#" data-run="${H(x.id)}" title="${H(scTitle(x.scenario_id))}">${x.attempt || '?'}.${x.finished_at ? (x.result && x.result.pct != null ? ' ' + x.result.pct + ' %' : ' nedokončeno') : ' …'}</a>`).join(' · ')}</td>
        <td class="fine">${last ? H(when(last.updated_at)) : ''}</td></tr>`; }).join('')}</table>
      ${rl.length ? `<h3>Co dělalo potíže</h3><p class="fine">Podíl započtených pokusů, které pravidlo nesplnily – podklad pro rozbor na hodině.</p><table class="se-tbl"><tr><th>Pravidlo</th><th>Scénář</th><th>Nesplněno</th></tr>${rl.map(x => `<tr><td>${H(x.label)}</td><td class="fine">${H(x.sc)}</td><td><span class="ex-bar"><i style="width:${Math.round(100 * x.bad / x.n)}%"></i></span> ${x.bad} z ${x.n}</td></tr>`).join('')}</table>` : ''}`;
    el.querySelector('[data-rterm]').onchange = ev => { rTerm = ev.target.value; results(el, e); };
    el.querySelector('[data-reload]').onclick = () => results(el, e);
    el.querySelector('[data-csv]').onclick = () => {
      const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, L = [['student', 'tym', 'termin', 'host', 'pokusu', 'odevzdano', 'vysledek_pct', 'hodnoceni'].join(';')];
      rows.forEach(r => { const c = counted(e, r.runs); L.push([r.username, r.team || '', tl(r.term_id), r.guest ? 'ano' : '', r.runs.length, r.runs.some(x => x.finished_at) ? 'ano' : 'ne', c ? c.result.pct : '', c ? c.result.outcome || '' : ''].map(q).join(';')); });
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = `${e.title.replace(/[^\w\-]+/g, '_')}_vysledky.csv`; a.click();
    };
    el.querySelectorAll('[data-run]').forEach(a => a.onclick = async ev => { ev.preventDefault(); runDialog(a.dataset.run); });
  }
  async function runDialog(id) {
    let r; try { r = await rpc('rq_sim_run_admin', { p_run: id }); } catch (x) { toast(x.message, true); return; }
    const def = { ...(r.definition || DEFS[r.scenario_id] || {}), world: r.world || null }, st = RQSim.upgrade(r.state);
    const ov = document.createElement('div'); ov.className = 'sim-ovl';
    ov.innerHTML = `<div class="sim-dlgbox ex-rundlg"><div style="text-align:right"><button class="btn" data-x>Zavřít</button></div>
      <p class="fine"><b>${H(r.username)}</b> · ${r.attempt || '?'}. pokus · ${r.finished_at ? 'odevzdáno ' + H(when(r.finished_at)) : 'rozpracováno – hodnocení podle současného stavu'}</p>
      ${RQSimPlayer.result(def, st, { title: def.title })}</div>`;
    document.body.appendChild(ov); ov.querySelector('[data-x]').onclick = () => ov.remove(); ov.onclick = ev => { if (ev.target === ov) ov.remove(); };
  }

  return { render: async () => { D = null; DEFS = null; await render(); } };
})();
