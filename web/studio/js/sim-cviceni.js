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
    el.querySelectorAll('[data-open]').forEach(c => { const go = () => { cur = D.exercises.find(e => e.id === c.dataset.open); view = 'detail'; sub = !cur.terms.length ? 'set' : cur.terms.some(t => stateOf(t) === 'open') ? 'live' : 'terms'; R = null; lvTerm = null; render(); };
      c.onclick = go; c.onkeydown = e => { if (e.key === 'Enter') go(); }; });
  }

  // ---------- detail ----------
  function detail(el) {
    const e = cur;
    el.innerHTML = `<div class="page-head"><div><div class="eyebrow">SIMULACE / CVIČENÍ</div><h1>${H(e.title)}</h1>${e.archived ? '<span class="tag">archiv</span>' : ''}</div>
        <div class="head-actions"><button class="btn" data-back>← Seznam</button><button class="btn" data-copy title="Nastavení bez termínů – např. na další semestr">Kopírovat</button>
        <button class="btn" data-arch>${e.archived ? 'Obnovit z archivu' : 'Archivovat'}</button><button class="btn danger" data-del>Smazat</button></div></div>
      <div class="se-tabs">${[['live', '● Živě'], ['set', 'Nastavení'], ['terms', `Termíny (${e.terms.length})`], ['res', 'Výsledky']].map(([k, l]) => `<button class="${k === sub ? 'on' : ''}" data-sub="${k}">${l}</button>`).join('')}</div>
      <div id="exBody">${sub === 'set' ? settings(e) : sub === 'terms' ? terms(e) : '<p class="fine">Načítám…</p>'}</div>`;
    el.querySelector('[data-back]').onclick = () => { if (dirty && !confirm('Neuložené změny nastavení se ztratí. Pokračovat?')) return; dirty = false; view = 'list'; cur = null; render(); };
    el.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { if (dirty && !confirm('Neuložené změny nastavení se ztratí. Pokračovat?')) return; dirty = false; sub = b.dataset.sub; render(); });
    el.querySelector('[data-copy]').onclick = async () => { try { const id = await rpc('rq_sim_exercise_copy', { p_id: e.id }); await load(); cur = D.exercises.find(x => x.id === id); sub = 'set'; toast('Zkopírováno – doplňte termíny.'); render(); } catch (x) { toast(x.message, true); } };
    el.querySelector('[data-arch]').onclick = () => save({ archived: !e.archived });
    el.querySelector('[data-del]').onclick = async () => { if (!confirm(`Smazat cvičení „${e.title}“ včetně termínů?`)) return;
      try { await rpc('rq_sim_exercise_delete', { p_id: e.id }); await load(); view = 'list'; cur = null; render(); } catch (x) { toast(x.message, true); } };
    if (lvTimer && sub !== 'live') { clearInterval(lvTimer); lvTimer = null; }
    if (sub === 'set') bindSettings(el, e); else if (sub === 'terms') bindTerms(el, e); else if (sub === 'live') live(el.querySelector('#exBody'), e); else results(el.querySelector('#exBody'), e);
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

  // ---------- živý panel (obnova po 10 s) ----------
  let LV = null, lvTerm = null, lvTimer = null, lvSel = new Set();
  const ago = t => { const m = Math.round((Date.now() - +new Date(t)) / 60000); return m < 1 ? 'teď' : m < 60 ? `před ${m} min` : `před ${Math.round(m / 60)} h`; };
  async function live(el, e) {
    if (!e.terms.length) { el.innerHTML = '<p class="notice">Cvičení nemá termín (Termíny).</p>'; return; }
    if (!lvTerm || !e.terms.some(t => t.id === lvTerm)) { const o = e.terms.find(t => stateOf(t) === 'open') || e.terms.find(t => stateOf(t) === 'upcoming') || e.terms[e.terms.length - 1]; lvTerm = o.id; }
    if (!DEFS) { try { const a = await rpc('rq_sim_admin', {}); DEFS = Object.fromEntries(a.scenarios.map(s => [s.id, s.definition])); } catch (x) { toast(x.message, true); } }
    const T = e.terms.find(t => t.id === lvTerm), evs = [...new Map(e.scenarios.flatMap(id => (DEFS?.[id]?.events || []).filter(x => x.manual).map(x => [x.id, x.label || x.id]))).entries()];
    el.innerHTML = `<div class="lv-bar"><label>Termín <select class="select" data-lvt>${e.terms.map(t => `<option value="${t.id}"${t.id === lvTerm ? ' selected' : ''}>${H(t.group || t.label || 'termín')} · ${H(when(t.opens_at))}${stateOf(t) === 'open' ? ' · probíhá' : ''}</option>`).join('')}</select></label>
        <span id="lvLeft" class="fine"></span><button class="btn tiny" data-ext>+10 min</button>${stateOf(T) === 'open' ? '<button class="btn tiny" data-lvstop>Ukončit termín</button>' : '<button class="btn tiny accent" data-lvopen>Otevřít teď</button>'}
        <span class="fine">kód <b class="ex-code">${H(T.code)}</b></span><button class="btn tiny" data-lvshow>Promítnout kód</button></div>
      <div id="lvSum" class="lv-sum"></div>
      <div class="lv-tools"><button class="btn tiny" data-selall>Vybrat všechny hrající</button><button class="btn tiny" data-selnone>Zrušit výběr</button> <span class="fine" id="lvSelN"></span>
        <textarea class="textarea" id="lvMsg" rows="1" placeholder="Zpráva vybraným (přijde jako zpráva od vyučujícího)"></textarea><button class="btn tiny accent" data-lvmsg>Poslat zprávu</button>
        <button class="btn tiny" data-lvpause>Pozastavit</button><button class="btn tiny" data-lvresume>Spustit</button>
        ${evs.length ? `<select class="select" id="lvEv">${evs.map(([id, l]) => `<option value="${H(id)}">${H(l)}</option>`).join('')}</select><button class="btn tiny" data-lvev>Poslat událost</button>` : ''}</div>
      <div id="lvGrid" class="lv-grid"><p class="fine">Načítám…</p></div>`;
    el.querySelector('[data-lvt]').onchange = ev => { lvTerm = +ev.target.value; lvSel.clear(); live(el, e); };
    const tput = async (patch, msg) => { try { await rpc('rq_sim_term_save', { p_id: lvTerm, p_patch: patch }); await load(); toast(msg); live(el, cur); } catch (x) { toast(x.message, true); } };
    el.querySelector('[data-ext]').onclick = () => tput({ closes_at: new Date(Math.max(Date.now(), +new Date(T.closes_at)) + 10 * 60000).toISOString() }, 'Termín prodloužen o 10 minut.');
    el.querySelector('[data-lvstop]')?.addEventListener('click', () => { if (confirm('Ukončit termín teď? Rozpracované pokusy půjde uložit ještě 15 minut.')) tput({ closes_at: new Date().toISOString() }, 'Termín je ukončený.'); });
    el.querySelector('[data-lvopen]')?.addEventListener('click', () => { const dur = Math.max(30 * 60000, +new Date(T.closes_at) - +new Date(T.opens_at)); tput({ opens_at: new Date().toISOString(), closes_at: new Date(Date.now() + dur).toISOString() }, 'Termín je otevřený.'); });
    el.querySelector('[data-lvshow]').onclick = () => showCode(T.code, T);
    const send = async (ev, note, msg) => { if (!lvSel.size) { toast('Vyberte aspoň jeden průchod.', true); return false; }
      try { const n = await rpc('rq_sim_intervene', { p_runs: [...lvSel], p_event: ev, p_note: note || '' }); toast(`${msg} (${n})`); refresh(el, e); return true; } catch (x) { toast(x.message, true); return false; } };
    el.querySelector('[data-lvmsg]').onclick = async () => { const t = el.querySelector('#lvMsg').value.trim(); if (!t) { toast('Napište text zprávy.', true); return; } if (await send('_msg', t, 'Zpráva odeslána')) el.querySelector('#lvMsg').value = ''; };
    el.querySelector('[data-lvpause]').onclick = () => send('_pause', '', 'Pozastaveno');
    el.querySelector('[data-lvresume]').onclick = () => send('_resume', '', 'Spuštěno');
    el.querySelector('[data-lvev]')?.addEventListener('click', () => send(el.querySelector('#lvEv').value, '', 'Událost odeslána'));
    el.querySelector('[data-selall]').onclick = () => { (LV?.rows || []).forEach(r => { if (r.run && !r.run.finished_at) lvSel.add(r.run.id); }); draw(el, e); };
    el.querySelector('[data-selnone]').onclick = () => { lvSel.clear(); draw(el, e); };
    await refresh(el, e);
    if (lvTimer) clearInterval(lvTimer);
    lvTimer = setInterval(() => { if (!el.isConnected || sub !== 'live' || view !== 'detail') { clearInterval(lvTimer); lvTimer = null; return; } if (!document.hidden) refresh(el, e); }, 10000);
  }
  async function refresh(el, e) { try { LV = await rpc('rq_sim_live', { p_term: lvTerm }); } catch (x) { return; } draw(el, e); }
  function draw(el, e) {
    if (!LV || !el.isConnected) return;
    const T = LV.term, left = Math.round((+new Date(T.closes_at) - Date.now()) / 60000), now = Date.now();
    const lt = el.querySelector('#lvLeft'); if (lt) lt.textContent = left <= 0 ? 'termín skončil' : left > 24 * 60 ? `konec ${when(T.closes_at)}` : `do konce ${left >= 90 ? Math.round(left / 60) + ' h' : left + ' min'}`;
    const G = [], seen = new Map();          // týmy: jedna karta na tým
    LV.rows.forEach(r => { const k = LV.mode === 'team' && r.team_id ? r.team_id : r.user_id;
      if (!seen.has(k)) { seen.set(k, { key: k, team: LV.mode === 'team' ? r.team : null, members: [], run: r.run, runs: r.runs, guest: r.guest }); G.push(seen.get(k)); }
      seen.get(k).members.push(r.username + (r.guest ? ' (host)' : '')); });
    const st = g => { const r = g.run; if (!r) return 'none'; if (r.finished_at) return 'done'; if (r.tpause) return 'paused'; if (now - +new Date(r.updated_at) > 5 * 60000) return 'idle'; return 'play'; };
    const ORD = { play: 0, idle: 1, paused: 2, done: 3, none: 4 }; G.sort((x, y) => ORD[st(x)] - ORD[st(y)]);
    const cnt = k => G.filter(g => st(g) === k).length, wait = G.reduce((a, g) => a + (g.run && !g.run.finished_at ? g.run.waiting : 0), 0);
    el.querySelector('#lvSum').innerHTML = `<span class="lv-k play">hraje <b>${cnt('play')}</b></span><span class="lv-k idle">nečinných 5+ min <b>${cnt('idle')}</b></span><span class="lv-k paused">pozastaveno <b>${cnt('paused')}</b></span><span class="lv-k done">odevzdalo <b>${cnt('done')}</b></span><span class="lv-k none">nezačalo <b>${cnt('none')}</b></span>${wait ? `<span class="lv-k wait">čeká na posouzení <b>${wait}</b> <a href="#" data-goq>otevřít frontu</a></span>` : ''}<span class="fine">obnoveno ${new Date(LV.now).toLocaleTimeString('cs-CZ')}</span>`;
    el.querySelector('[data-goq]')?.addEventListener('click', ev => { ev.preventDefault(); document.querySelector('.nav-item[data-page=simteach]')?.click(); });
    const SL = { none: 'nezačal(a)', play: 'hraje', idle: 'nečinný', paused: 'pozastaveno', done: 'odevzdáno' };
    el.querySelector('#lvGrid').innerHTML = G.map(g => { const r = g.run, s = st(g), def = r ? DEFS?.[r.scenario_id] : null;
      const ind = def && r && r.vars ? (def.indicators || []).filter(i => i.visible !== false).map(i => `<span>${H(i.label || i.var)} <b>${Number(r.vars[i.var] ?? i.start ?? 0).toLocaleString('cs-CZ')}${i.unit ? ' ' + H(i.unit) : ''}</b></span>`).join('') : '';
      const stg = def && r && r.stage ? (def.stages || []).find(x => x.id === r.stage)?.label : '';
      return `<article class="lv-card ${s}">${r && !r.finished_at ? `<input type="checkbox" data-lvsel="${H(r.id)}"${lvSel.has(r.id) ? ' checked' : ''} aria-label="vybrat">` : ''}
        <div class="lv-n"><b>${H(g.team || g.members[0])}</b>${g.team ? `<div class="fine">${g.members.map(H).join(', ')}</div>` : g.guest ? ' <span class="tag">host</span>' : ''}</div>
        <div class="lv-s"><span class="tag ${s === 'play' ? 'good' : s === 'idle' || s === 'paused' ? 'warn' : ''}">${SL[s]}</span>${r ? ` <span class="fine">${r.attempt || 1}. pokus</span>` : ''}</div>
        ${r ? `<div class="lv-c">${def ? H(RQSim.clock(def, Number(r.t) || 0)) : ''}${stg ? ' · ' + H(stg) : ''}${r.finished_at && r.result ? ` · <b>${r.result.pct ?? '—'} %</b>` : ''}</div>
          ${ind ? `<div class="lv-ind">${ind}</div>` : ''}
          ${r.last && !r.finished_at ? `<div class="lv-last">${H(String(r.last.text || '').slice(0, 110))}</div>` : ''}
          <div class="fine">${r.finished_at ? 'odevzdáno ' + H(ago(r.finished_at)) : 'naposledy ' + H(ago(r.updated_at))}${r.driver && LV.mode === 'team' && !r.finished_at ? ' · řídí ' + H(r.driver) : ''}</div>
          ${r.waiting && !r.finished_at ? `<div class="lv-b wait">čeká na posouzení: ${r.waiting}</div>` : ''}${r.pending ? `<div class="lv-b">zásah zatím nepřevzat: ${r.pending}</div>` : ''}` : ''}</article>`; }).join('') || '<p class="fine">V termínu nejsou žádní účastníci.</p>';
    const upd = () => { const n = el.querySelector('#lvSelN'); if (n) n.textContent = lvSel.size ? `vybráno ${lvSel.size}` : ''; };
    el.querySelectorAll('[data-lvsel]').forEach(cb => cb.onchange = () => { cb.checked ? lvSel.add(cb.dataset.lvsel) : lvSel.delete(cb.dataset.lvsel); upd(); });
    upd();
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
        <button class="btn accent" data-debrief>Promítnout rozbor skupiny</button><button class="btn" data-csv>Export CSV</button><button class="btn" data-reload>⟳</button></div>
      <table class="se-tbl ex-res"><tr><th>Student</th>${R.mode === 'team' ? '<th>Tým</th>' : ''}<th>Termín</th><th>Stav</th><th>Výsledek</th><th>Pokusy</th><th>Naposledy</th></tr>
      ${rows.map(r => { const c = counted(e, r.runs), last = r.runs[r.runs.length - 1]; return `<tr><td><b>${H(r.username)}</b>${r.guest ? ' <span class="tag">host</span>' : ''}</td>${R.mode === 'team' ? `<td>${H(r.team || '—')}</td>` : ''}<td>${H(tl(r.term_id))}</td><td>${stat(r)}</td>
        <td>${c ? `<b>${c.result.pct} %</b> <span class="fine">${H(c.result.outcome || '')}</span>` : '—'}</td>
        <td>${r.runs.map(x => `<a href="#" data-run="${H(x.id)}" title="${H(scTitle(x.scenario_id))}">${x.attempt || '?'}.${x.finished_at ? (x.result && x.result.pct != null ? ' ' + x.result.pct + ' %' : ' nedokončeno') : ' …'}</a>`).join(' · ')}</td>
        <td class="fine">${last ? H(when(last.updated_at)) : ''}</td></tr>`; }).join('')}</table>
      ${rl.length ? `<h3>Co dělalo potíže</h3><p class="fine">Podíl započtených pokusů, které pravidlo nesplnily – podklad pro rozbor na hodině.</p><table class="se-tbl"><tr><th>Pravidlo</th><th>Scénář</th><th>Nesplněno</th></tr>${rl.map(x => `<tr><td>${H(x.label)}</td><td class="fine">${H(x.sc)}</td><td><span class="ex-bar"><i style="width:${Math.round(100 * x.bad / x.n)}%"></i></span> ${x.bad} z ${x.n}</td></tr>`).join('')}</table>` : ''}`;
    el.querySelector('[data-rterm]').onchange = ev => { rTerm = ev.target.value; results(el, e); };
    el.querySelector('[data-reload]').onclick = () => results(el, e);
    el.querySelector('[data-debrief]').onclick = () => debrief(e, rTerm ? +rTerm : null);
    el.querySelector('[data-csv]').onclick = () => {
      const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, L = [['student', 'tym', 'termin', 'host', 'pokusu', 'odevzdano', 'vysledek_pct', 'hodnoceni'].join(';')];
      rows.forEach(r => { const c = counted(e, r.runs); L.push([r.username, r.team || '', tl(r.term_id), r.guest ? 'ano' : '', r.runs.length, r.runs.some(x => x.finished_at) ? 'ano' : 'ne', c ? c.result.pct : '', c ? c.result.outcome || '' : ''].map(q).join(';')); });
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = `${e.title.replace(/[^\w\-]+/g, '_')}_vysledky.csv`; a.click();
    };
    el.querySelectorAll('[data-run]').forEach(a => a.onclick = async ev => { ev.preventDefault(); runDialog(a.dataset.run); });
  }
  // ---------- rozbor skupiny k promítnutí (anonymně) ----------
  async function debrief(e, term) {
    let L; try { L = await rpc('rq_sim_exercise_debrief', { p_id: e.id, p_term: term }); } catch (x) { toast(x.message, true); return; }
    if (!L.length) { toast('Zatím není nic odevzdaného.', true); return; }
    // započtený pokus každého účastníka (podle nastavení cvičení)
    const by = {}; L.forEach(r => { const k = r.who, c = by[k]; if (!c || (e.score === 'last' ? +new Date(r.finished_at) > +new Date(c.finished_at) : r.result.pct > c.result.pct)) by[k] = r; });
    const C = Object.values(by), n = C.length, avg = Math.round(C.reduce((a, r) => a + r.result.pct, 0) / n);
    const bins = [0, 0, 0, 0, 0]; C.forEach(r => bins[Math.min(4, Math.floor(r.result.pct / 20))]++); const mx = Math.max(...bins, 1);
    const oc = {}; C.forEach(r => { const k = r.result.outcome || '—'; oc[k] = (oc[k] || 0) + 1; });
    const sids = [...new Set(C.map(r => r.scenario_id))];
    const sec = sids.map(sid => {
      const def = DEFS?.[sid] || {}, R = C.filter(r => r.scenario_id === sid), m = R.length;
      const rules = (def.rules || []).map(ru => { const ap = R.filter(r => (r.result.ok || []).includes(ru.id) || (r.result.bad || []).includes(ru.id)), bad = ap.filter(r => (r.result.bad || []).includes(ru.id)).length; return { ru, ap: ap.length, bad }; })
        .filter(x => x.ap).sort((a, b) => b.bad / b.ap - a.bad / a.ap);
      const qs = []; (def.actions || []).forEach(a => {
        if (a.choice) qs.push({ label: a.choice.prompt || a.label, key: a.choice.var || a.id, opts: a.choice.options || [] });
        (a.form?.fields || []).filter(f => f.type === 'select' || f.type === 'checks').forEach(f => qs.push({ label: `${a.form.title || a.label} → ${f.label}`, key: `form.${a.id}.${f.id}`, opts: f.options || [], multi: f.type === 'checks' })); });
      const qh = qs.map(q => { const ans = R.map(r => r.vars?.[q.key]).filter(v => v != null && v !== ''), cnt = {}; ans.forEach(v => (Array.isArray(v) ? v : [v]).forEach(x => { cnt[x] = (cnt[x] || 0) + 1; }));
        if (!ans.length) return ''; return `<div class="db-q"><h4>${H(RQSim.text(def, null, q.label))} <span>(${ans.length} z ${m} odpovědělo)</span></h4>${q.opts.map(o => `<div class="db-row"><span>${H(o.label)}</span><i style="width:${Math.round(100 * (cnt[o.id] || 0) / ans.length)}%"></i><b>${Math.round(100 * (cnt[o.id] || 0) / ans.length)} %</b></div>`).join('')}</div>`; }).join('');
      return `<section><h2>${H(def.title || scTitle(sid))}${sids.length > 1 ? ` <span>(${m})</span>` : ''}</h2>
        <h3>Co dělalo potíže</h3>${rules.slice(0, 8).map(x => `<div class="db-rule ${x.bad / x.ap >= .5 ? 'hard' : ''}"><div class="db-row"><span><b>${H(x.ru.label)}</b></span><i style="width:${Math.round(100 * x.bad / x.ap)}%"></i><b>${Math.round(100 * x.bad / x.ap)} % nesplnilo</b></div>
          ${x.bad ? `<p>${H(x.ru.bad || '')}${(x.ru.refs || []).length ? ` <span class="db-ref">${H(x.ru.refs.map(r => r.replace('|', ' – ')).join(' · '))}</span>` : ''}</p>` : ''}</div>`).join('')}
        ${qh ? `<h3>Jak se rozhodovali</h3>${qh}` : ''}</section>`; }).join('');
    const T = term ? e.terms.find(t => t.id === term) : null;
    const ov = document.createElement('div'); ov.className = 'db-ovl';
    ov.innerHTML = `<div class="db"><div class="db-top"><div><div class="db-eye">Rozbor cvičení${T ? ' · ' + H(T.group || T.label || '') : ''}</div><h1>${H(e.title)}</h1></div><button class="btn" data-x>Zavřít</button></div>
      <div class="db-kpi"><div><b>${n}</b><span>${e.mode === 'team' ? 'týmů' : 'odevzdaných'}</span></div><div><b>${avg} %</b><span>průměr</span></div>
        <div class="db-hist">${bins.map((b, i) => `<div><i style="height:${Math.round(100 * b / mx)}%"></i><span>${i * 20}–${i === 4 ? 100 : i * 20 + 19}</span><b>${b}</b></div>`).join('')}</div>
        <div class="db-oc">${Object.entries(oc).map(([k, v]) => `<div><b>${v}</b> ${H(k)}</div>`).join('')}</div></div>
      ${sec}<p class="db-foot">Anonymní souhrn – bez jmen a kódů studentů. Započten ${e.score === 'last' ? 'poslední' : 'nejlepší'} pokus každého ${e.mode === 'team' ? 'týmu' : 'účastníka'}.</p></div>`;
    document.body.appendChild(ov); const x = () => ov.remove(); ov.querySelector('[data-x]').onclick = x;
    document.addEventListener('keydown', function k(ev) { if (ev.key === 'Escape') { x(); document.removeEventListener('keydown', k); } });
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
