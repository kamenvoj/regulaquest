/* RegulaQuest – Simulace ve studentské části: seznam, průchod scénářem, rozbor.
   Jádro výpočtu je společné se Studiem (sdilene/simulace.js). Průchod se ukládá k účtu, aby šel přerušit a dokončit;
   průchod si nese kopii scénáře, ve které začal. Běžící hodiny tikají v prohlížeči a stav se průběžně ukládá. */
const SM = { ex: [], team: null, term: null, tid: null, areas: [], areaSel: null, area: null, list: [], sid: null, def: null, title: '', status: '', run: null, st: null, save: Promise.resolve(), player: null };
const SIM_MODULES = { vigilance: 'Vigilance – nežádoucí příhody' };
const simAdmin = () => !!(RQ && RQ.me && RQ.me.isAdmin);

async function loadSims(){
  SM.loadedAt = Date.now();
  try { const { data, error } = await RQ.client.rpc('rq_sim_list'); if (!error && Array.isArray(data)) SM.list = data; } catch {}
  try { const { data, error } = await RQ.client.rpc('rq_sim_areas'); if (!error && Array.isArray(data)) SM.areas = data; } catch {}
  try { const { data, error } = await RQ.client.rpc('rq_sim_exercises'); if (!error && Array.isArray(data)) SM.ex = data; } catch {}
  try { const { data, error } = await RQ.client.rpc('rq_sim_team_mine'); if (!error) SM.team = data || null; } catch {}
  const sp = $('#spaces'); if (sp) sp.hidden = !SM.list.length && !SM.ex.length;
}
function simSpace(){ return (S.view || '').startsWith('sim'); }
function spacesMark(){
  document.querySelectorAll('#spaces a').forEach(a => a.classList.toggle('on', (a.dataset.space === 'sim') === simSpace()));
  document.body.classList.toggle('space-sim', simSpace());
  if (S.view !== 'sim') simStop();
}

// Odkaz na ustanovení „MDR|Článek 87“ → přímo do Legislativy (pokud je dokument publikovaný), jinak jen text
function simRef(ref){
  const [fam, label] = ref.split('|'), up = fam.toUpperCase();
  const docs = [...S.docs.values()].filter(d => (d.family || '').toUpperCase() === up).sort((a, b) => (a.language === 'cs' ? -1 : 0) - (b.language === 'cs' ? -1 : 0));
  if (!label){ const d = docs[0]; return d ? `<a href="#/d/${encodeURIComponent(d.id)}">${esc(fam)}</a>` : esc(fam); }
  for (const d of docs){
    const u = [...S.units.values()].find(x => x.document_id === d.id && x.label === label);
    if (u) return `<a href="#/u/${encodeURIComponent(u.id)}">${esc(fam)} – ${esc(label)}</a>`;
  }
  return `${esc(fam)} – ${esc(label)}`;
}
// texty se zástupnými značkami {role.pole} (obsazení rolí z katalogu v tomto průchodu)

function renderSim(){
  spacesMark();
  if (S.view === 'simlist'){
    if (Date.now() - (SM.loadedAt || 0) > 20000){ SM.loadedAt = Date.now(); loadSims().then(() => { if (S.view === 'simlist') renderSimList(); }); }
    return renderSimList();
  }
  if (S.view === 'simdone') return renderSimResult();
  return renderSimPlay();
}

/* ---------- seznam ---------- */
function renderSimList(){
  document.title = 'Simulace · RegulaQuest';
  const box = $('#panelText');
  const areas = SM.areas.filter(a => SM.list.some(s => s.module === a.id));
  const orphan = SM.list.filter(s => !SM.areas.some(a => a.id === s.module));
  if (orphan.length) areas.push({ id: '__jine', title: 'Ostatní', description: '' });
  if (!areas.some(a => a.id === SM.areaSel)) SM.areaSel = areas[0] ? areas[0].id : null;
  const area = areas.find(a => a.id === SM.areaSel), list = SM.list.filter(s => area && (area.id === '__jine' ? orphan.includes(s) : s.module === area.id));
  box.innerHTML = `<div class="sim-page"><div class="eyebrow">Simulace</div><h1>Simulace</h1>
    <p class="lead">Vyzkoušejte si regulatorní práci v praxi. Rozhodujete sami, čas běží a každé rozhodnutí má důsledky. Na konci dostanete rozbor s odkazy na předpisy. Simulace můžete opakovat – průběh bude pokaždé trochu jiný.</p>
    ${simExHtml()}
    ${SM.ex.length && SM.list.length ? '<h2 class="sim-h2">Procvičování</h2><p class="muted">Neomezeně a bez hodnocení – scénáře, které máte zpřístupněné, a scénáře z ukončených cvičení.</p>' : ''}
    ${areas.length > 1 ? `<nav class="sim-areas" aria-label="Oblasti">${areas.map(a => `<a href="#" data-area="${esc(a.id)}" class="${a.id === SM.areaSel ? 'on' : ''}">${esc(a.title)}</a>`).join('')}</nav>` : ''}
    ${area && area.description ? `<p class="muted">${esc(area.description)}</p>` : ''}
    ${list.length ? `<div class="sim-cards">${list.map(s => {
      const open = s.runs.find(r => !r.finished_at), done = s.runs.filter(r => r.finished_at && r.result && r.result.pct != null);
      return `<article class="sim-card"><div class="kind">${esc((area && area.id !== '__jine' && area.title) || SIM_MODULES[s.module] || s.module)}${s.status === 'draft' ? ' <span class="draft-tag">koncept – vidí jen redakce</span>' : ''}</div>
        <h2>${esc(s.title)}</h2><p>${esc(s.summary)}</p>
        <div class="muted">${s.role ? esc(s.role) + ' · ' : ''}${s.minutes ? `asi ${s.minutes} minut` : ''}</div>
        <div class="sim-card-act"><a class="btn acc" href="#/simulace/${encodeURIComponent(s.id)}">${open ? 'Pokračovat' : done.length ? 'Zkusit znovu' : 'Spustit'}</a>
        ${done.length ? `<span class="muted">Dokončeno ${done.length}× · naposledy <a href="#/simulace/${encodeURIComponent(s.id)}/rozbor/${done[0].id}">${done[0].result.pct} % – ${esc(done[0].result.outcome || '')}</a></span>` : ''}</div></article>`; }).join('')}</div>`
      : SM.ex.length ? '' : '<p class="muted">Zatím vám není zpřístupněná žádná simulace.</p>'}</div>`;
  box.querySelectorAll('[data-area]').forEach(a => a.onclick = e => { e.preventDefault(); SM.areaSel = a.dataset.area; renderSimList(); });
  const tb = box.querySelector('#simTeam');
  if (tb){
    const run = async (fn, args, msg) => { const { error } = await RQ.client.rpc(fn, args || {}); if (error) { toast(error.message); return; } toast(msg); await loadSims(); renderSimList(); };
    tb.querySelector('[data-tnew]')?.addEventListener('click', () => run('rq_sim_team_create', {}, 'Tým je založený – kód pošlete spolužákům.'));
    tb.querySelector('[data-tleave]')?.addEventListener('click', () => { if (confirm('Opustit tým? Rozpracované týmové pokusy zůstanou týmu.')) run('rq_sim_team_leave', {}, 'Tým jste opustili.'); });
    const f = tb.querySelector('[data-tjoin]'); if (f) f.onsubmit = e => { e.preventDefault(); const c = f.querySelector('input').value.trim(); if (c) run('rq_sim_team_join', { p_code: c }, 'Jste v týmu.'); };
  }
  const jf = box.querySelector('#simJoin');
  if (jf) jf.onsubmit = async e => {
    e.preventDefault(); const code = jf.querySelector('input').value.trim(); if (!code) return;
    const { error } = await RQ.client.rpc('rq_sim_exercise_join', { p_code: code });
    if (error) { toast(error.message); return; }
    toast('Připojeno k termínu.'); await loadSims(); renderSimList();
  };
}

/* ---------- cvičení ---------- */
const simWhen = t => new Date(t).toLocaleString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
function simExHtml(){
  const L = SM.ex;
  const join = `<form id="simJoin" class="sim-join"><label>Jste dnes na jiné paralelce? Kód termínu: <input class="input" maxlength="8" autocomplete="off" placeholder="např. K7M2QX"></label><button class="btn" type="submit">Připojit</button></form>`;
  if (!L.length) return SM.list.length ? `<details class="sim-joinbox"><summary class="muted">Mám kód termínu cvičení</summary>${join}</details>` : join;
  const ST = { upcoming: 'Brzy', open: 'Probíhá', closed: 'Skončilo' };
  const tm = SM.team, needTeam = L.some(x => x.mode === 'team');
  const teamBox = !needTeam && !tm ? '' : `<div class="sim-team" id="simTeam">${tm
      ? `<span>Váš tým: <b>${esc(tm.name)}</b> · kód pro přidání <span class="code">${esc(tm.code)}</span></span><span class="muted">Členové: ${tm.members.map(m => esc(m.username) + (m.me ? ' (vy)' : '')).join(', ')}</span><button class="btn" type="button" data-tleave>Opustit tým</button>`
      : `<span><b>Týmová cvičení:</b> nejdřív založte tým, nebo se přidejte kódem, který vám dá spolužák.</span><button class="btn acc" type="button" data-tnew>Založit tým</button>
         <form data-tjoin class="sim-join"><input class="input" maxlength="8" placeholder="kód týmu" autocomplete="off"><button class="btn" type="submit">Přidat se</button></form>`}</div>`;
  return `<h2 class="sim-h2">Cvičení</h2>${teamBox}<div class="sim-cards">${L.map(x => {
    const used = x.runs.length, open = x.runs.find(r => !r.finished_at), left = x.attempts ? Math.max(0, x.attempts - used) : null;
    const done = x.runs.filter(r => r.finished_at);
    const best = done.filter(r => r.result && r.result.pct != null).map(r => r.result.pct);
    const score = best.length ? (x.score === 'last' ? best[best.length - 1] : Math.max(...best)) : null;
    const noTeam = x.mode === 'team' && !SM.team;
    const canStart = x.state === 'open' && !noTeam && (open || left == null || left > 0);
    const btns = x.state !== 'open' ? '' : x.scenarios.map(s => { const o = x.runs.find(r => !r.finished_at && r.scenario_id === s.id);
      return canStart && (!open || o) ? `<a class="btn acc" href="#/simulace/${encodeURIComponent(s.id)}/cviceni/${x.term}">${o ? 'Pokračovat' : used ? 'Další pokus' : 'Začít'}${x.scenarios.length > 1 ? ': ' + esc(s.title) : ''}</a>` : ''; }).join(' ');
    return `<article class="sim-card sim-ex ${esc(x.state)}"><div class="kind">Cvičení · ${ST[x.state]}${x.live ? ' · na hodině' : ''}${x.mode === 'team' ? ' · v týmu' : ''}${x.guest ? ' · host' : ''}</div>
      <h2>${esc(x.title)}</h2>${x.note ? `<p>${esc(x.note)}</p>` : ''}
      <div class="muted">${x.label ? esc(x.label) + ' · ' : ''}${simWhen(x.opens_at)} – ${simWhen(x.closes_at)}</div>
      ${x.scenarios.length === 1 ? `<p><b>${esc(x.scenarios[0].title)}</b>${x.scenarios[0].minutes ? ` <span class="muted">· asi ${x.scenarios[0].minutes} minut</span>` : ''}</p>` : `<p class="muted">${x.assign === 'choice' ? 'Vyberte si jeden ze scénářů.' : ''}</p>`}
      <div class="muted">${x.attempts ? `Pokusy: ${used} z ${x.attempts}` : `Pokusů: ${used} (počet není omezený)`}${x.attempts !== 1 ? ` · počítá se ${x.score === 'last' ? 'poslední' : 'nejlepší'}` : ''}${x.variant === 'attempt' && x.attempts !== 1 ? ' · každý pokus je trochu jiný' : ''}</div>
      ${done.length ? `<div class="sim-ex-res">${x.results_visible
          ? `Výsledek: <b>${score != null ? score + ' %' : '—'}</b> ${done.map(r => `<a href="#/simulace/${encodeURIComponent(r.scenario_id)}/cviceni/${x.term}/rozbor/${r.id}">${r.attempt}. pokus${r.result && r.result.pct != null ? ' – ' + r.result.pct + ' %' : ''}</a>`).join(' · ')}`
          : `Odevzdáno ${done.length}×. ${x.results === 'close' ? 'Výsledky uvidíte po skončení termínu.' : 'Výsledky uvidíte, až je vyučující zveřejní.'}`}</div>` : ''}
      <div class="sim-card-act">${btns}${x.state === 'open' && noTeam ? '<span class="muted">Pracuje se v týmu – založte tým nebo se přidejte.</span>' : x.state === 'open' && !canStart ? '<span class="muted">Pokusy jsou vyčerpané.</span>' : ''}${x.state === 'closed' && x.practice ? '<span class="muted">Scénář najdete v Procvičování.</span>' : ''}</div></article>`; }).join('')}</div>
    <details class="sim-joinbox"><summary class="muted">Mám kód termínu jiné paralelky</summary>${join}</details>`;
}

/* ---------- průchod ---------- */
async function simLoad(id, term){
  const { data, error } = await RQ.client.rpc('rq_sim_scenario', { p_id: id, p_term: term || null });
  if (error) throw new Error(error.message);
  SM.sid = id; SM.tid = term || null; SM.term = data.term || null; SM.title = data.title; SM.status = data.status; SM.area = data.area || null;
  SM.def = { ...((data.run && data.run.definition) || data.definition), world: (data.run && data.run.world) || data.world || null };
  SM.run = data.run ? data.run.id : null; SM.st = data.run ? RQSim.upgrade(data.run.state) : null;
  SM.driving = !data.run || data.run.driving !== false;
  if (SM.st && RQSim.live(SM.def) && SM.def.time?.pause_when_closed === false && SM.st.saved_at && SM.st.phase === 'run'){
    SM.st = RQSim.advance(SM.def, SM.st, (Date.now() - SM.st.saved_at) / 60000 * SM.def.time.rate);   // hodiny běžely i při zavřeném okně
  }
}
function simSave(result){
  if (!SM.st) return SM.save;
  SM.st.saved_at = Date.now();
  const st = SM.st, sid = SM.sid;
  SM.save = SM.save.then(async () => {
    const { data, error } = await RQ.client.rpc('rq_sim_save_run', { p_scenario_id: sid, p_run: SM.run, p_state: st, p_result: result || null, p_term: SM.tid });
    if (error) throw new Error(error.message);
    SM.run = data;
  }).catch(async e => {
    if (/Řízení převzal/.test(e.message)) { toast('Řízení převzal jiný člen týmu – teď sledujete.'); SM.player && SM.player.setRo(true); return; }
    if (/Rozpracovaný pokus už máte/.test(e.message)) { toast('Tým už pokus začal – připojuji vás.'); await simLoad(SM.sid, SM.tid); renderSimPlay(); return; }
    toast('Průběh se nepodařilo uložit: ' + e.message);
  });
  return SM.save;
}
async function renderSimPlay(){
  const box = $('#panelText'), id = S.simId, term = S.simTerm || null;
  if (SM.sid !== id || SM.def == null || SM.tid !== term){
    simStop();
    box.innerHTML = '<p class="muted">Načítám simulaci…</p>';
    try { await simLoad(id, term); } catch (e) { box.innerHTML = `<div class="sim-page"><h1>Simulace není dostupná</h1><p class="muted">${esc(e.message)}</p><p><a href="#/simulace">Zpět na simulace</a></p></div>`; return; }
    if (S.view !== 'sim' || S.simId !== id) return;
  }
  document.title = `${SM.title} · Simulace · RegulaQuest`;
  const T = SM.term;
  if (T && !SM.st && (T.state !== 'open' || (T.exercise.attempts && T.used >= T.exercise.attempts))){
    simStop();
    box.innerHTML = `<div class="sim-page"><div class="eyebrow">Cvičení · ${esc(T.exercise.title)}</div><h1>${esc(SM.title)}</h1>
      <p>${T.state === 'upcoming' ? `Cvičení začne ${simWhen(T.opens_at)}.` : T.state === 'closed' ? 'Termín cvičení skončil.' : 'Všechny pokusy v tomto cvičení jste už využili.'}</p>
      <p><a class="btn" href="#/simulace">Zpět na simulace</a></p></div>`;
    return;
  }
  simMount();
}
// Průchod kreslí společný přehrávač (sdilene/sim-hrac.js); tady jen ukládání k účtu a přechod na rozbor
function simMount(){
  simStop();
  SM.player = RQSimPlayer.mount($('#panelText'), {
    def: SM.def, area: SM.area, title: SM.title, status: SM.status, st: SM.st,
    moduleLabel: SM.term ? 'Cvičení · ' + SM.term.exercise.title : (SM.area && SM.area.title) || SIM_MODULES[SM.def.module] || SM.def.module || '',
    seed: SM.term && SM.term.seed ? SM.term.seed : undefined,
    readonly: SM.term && SM.term.exercise.mode === 'team' && !SM.driving,
    watch: async () => { if (!SM.run) return null; const { data, error } = await RQ.client.rpc('rq_sim_run_watch', { p_run: SM.run }); if (error) throw error; return data; },
    take: async () => { const { data, error } = await RQ.client.rpc('rq_sim_take_control', { p_run: SM.run }); if (error) throw new Error(error.message); SM.st = RQSim.upgrade(data.state); return data; },
    teamDone: () => { const rid = SM.run, tid = SM.tid; simStop(); SM.st = null; SM.run = null; SM.def = null; loadSims(); toast('Tým pokus odevzdal.'); location.hash = `#/simulace/${encodeURIComponent(S.simId)}/cviceni/${tid}/rozbor/${rid}`; },
    restartConfirm: SM.term ? (SM.term.exercise.attempts ? `Tento pokus se uloží jako nedokončený a započítá se. Zbývá ${Math.max(0, SM.term.exercise.attempts - SM.term.used)} pokusů. Pokračovat?` : 'Tento pokus se uloží jako nedokončený. Začít nový pokus?') : undefined,
    tools: simAdmin(), toast: m => toast(m), ref: simRef, back: '<a class="btn" href="#/simulace">Zpět</a>',
    save: (st, result) => { SM.st = st; return simSave(result); },
    // posouzení vyučujícím a ruční zásahy (průchod musí být uložený – má id)
    review: async (key, r, a, sum) => { await SM.save; if (!SM.run) throw new Error('průchod ještě není uložený');
      const { error } = await RQ.client.rpc('rq_sim_review_submit', { p_run: SM.run, p_key: key, p_action: r.action, p_label: a ? RQSim.text(SM.def, SM.st, a.label) : r.action, p_payload: { raw: r.payload, summary: sum, day: Math.round(r.t / 2.4) / 10 } });
      if (error) throw new Error(error.message); },
    poll: async () => { if (!SM.run) return null; const { data, error } = await RQ.client.rpc('rq_sim_updates', { p_run: SM.run }); if (error) throw error; return data; },
    ack: async (rs, is) => { await SM.save; const { error } = await RQ.client.rpc('rq_sim_updates_ack', { p_run: SM.run, p_reviews: rs, p_interventions: is }); if (error) throw error; },
    restart: async () => { await simSave({ pct: null, outcome: 'Nedokončeno', ok: [], bad: [] }); SM.st = null; SM.run = null; await simLoad(SM.sid, SM.tid); renderSimPlay(); },
    finish: async (st, ev) => {
      SM.st = st;
      await simSave({ pct: ev.pct, outcome: ev.outcome ? ev.outcome.label : '', ok: ev.items.filter(x => x.ok).map(x => x.rule.id), bad: ev.items.filter(x => !x.ok).map(x => x.rule.id) });
      const rid = SM.run, tid = SM.tid; SM.player = null; SM.st = null; SM.run = null; SM.def = null;
      loadSims();
      location.hash = `#/simulace/${encodeURIComponent(S.simId)}${tid ? '/cviceni/' + tid : ''}/rozbor/${rid}`;
    }
  });
}
function simStop(){ if (SM.player){ SM.player.destroy(); SM.player = null; } }

/* ---------- rozbor ---------- */
async function renderSimResult(){
  const box = $('#panelText'); box.innerHTML = '<p class="muted">Načítám rozbor…</p>';
  let run, def, title;
  try {
    const [r, s] = await Promise.all([RQ.client.rpc('rq_sim_run', { p_run: S.simRun }), RQ.client.rpc('rq_sim_scenario', { p_id: S.simId, p_term: S.simTerm || null })]);
    if (r.error || s.error) throw new Error((r.error || s.error).message);
    run = r.data; def = { ...((run && run.definition) || s.data.definition), world: (run && run.world) || null }; title = s.data.title;
  } catch (e) { box.innerHTML = `<div class="sim-page"><h1>Rozbor není dostupný</h1><p class="muted">${esc(e.message)}</p></div>`; return; }
  if (!run || S.view !== 'simdone') { if (!run) box.innerHTML = '<div class="sim-page"><h1>Rozbor nenalezen</h1></div>'; return; }
  if (run.hidden){
    box.innerHTML = `<div class="sim-page"><div class="eyebrow">Cvičení · odevzdáno</div><h1>${esc(title)}</h1>
      <p>Pokus je odevzdaný. ${run.results === 'close' ? `Výsledky a rozbor uvidíte po skončení termínu (${simWhen(run.closes_at)}).` : 'Výsledky a rozbor uvidíte, až je vyučující zveřejní.'}</p>
      <p><a class="btn acc" href="#/simulace">Zpět na simulace</a></p></div>`;
    return;
  }
  const st = RQSim.upgrade(run.state);
  document.title = `Rozbor · ${title} · RegulaQuest`;
  box.innerHTML = RQSimPlayer.result(def, st, { title, ref: simRef, actions: S.simTerm ? '<p><a class="btn acc" href="#/simulace">Zpět na simulace</a></p>' : `<p><a class="btn acc" href="#/simulace/${encodeURIComponent(S.simId)}">Zkusit znovu</a> <a class="btn" href="#/simulace">Zpět na simulace</a></p>` });
}
