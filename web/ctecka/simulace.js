/* RegulaQuest – Simulace ve studentské části: seznam, průchod scénářem, rozbor.
   Jádro výpočtu je společné se Studiem (sdilene/simulace.js). Průchod se ukládá k účtu, aby šel přerušit a dokončit;
   průchod si nese kopii scénáře, ve které začal. Běžící hodiny tikají v prohlížeči a stav se průběžně ukládá. */
const SM = { areas: [], areaSel: null, area: null, list: [], sid: null, def: null, title: '', status: '', run: null, st: null, save: Promise.resolve(), player: null };
const SIM_MODULES = { vigilance: 'Vigilance – nežádoucí příhody' };
const simAdmin = () => !!(RQ && RQ.me && RQ.me.isAdmin);

async function loadSims(){
  try { const { data, error } = await RQ.client.rpc('rq_sim_list'); if (!error && Array.isArray(data)) SM.list = data; } catch {}
  try { const { data, error } = await RQ.client.rpc('rq_sim_areas'); if (!error && Array.isArray(data)) SM.areas = data; } catch {}
  const sp = $('#spaces'); if (sp) sp.hidden = !SM.list.length;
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
  if (S.view === 'simlist') return renderSimList();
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
    ${areas.length > 1 ? `<nav class="sim-areas" aria-label="Oblasti">${areas.map(a => `<a href="#" data-area="${esc(a.id)}" class="${a.id === SM.areaSel ? 'on' : ''}">${esc(a.title)}</a>`).join('')}</nav>` : ''}
    ${area && area.description ? `<p class="muted">${esc(area.description)}</p>` : ''}
    ${list.length ? `<div class="sim-cards">${list.map(s => {
      const open = s.runs.find(r => !r.finished_at), done = s.runs.filter(r => r.finished_at && r.result && r.result.pct != null);
      return `<article class="sim-card"><div class="kind">${esc((area && area.id !== '__jine' && area.title) || SIM_MODULES[s.module] || s.module)}${s.status === 'draft' ? ' <span class="draft-tag">koncept – vidí jen redakce</span>' : ''}</div>
        <h2>${esc(s.title)}</h2><p>${esc(s.summary)}</p>
        <div class="muted">${s.role ? esc(s.role) + ' · ' : ''}${s.minutes ? `asi ${s.minutes} minut` : ''}</div>
        <div class="sim-card-act"><a class="btn acc" href="#/simulace/${encodeURIComponent(s.id)}">${open ? 'Pokračovat' : done.length ? 'Zkusit znovu' : 'Spustit'}</a>
        ${done.length ? `<span class="muted">Dokončeno ${done.length}× · naposledy <a href="#/simulace/${encodeURIComponent(s.id)}/rozbor/${done[0].id}">${done[0].result.pct} % – ${esc(done[0].result.outcome || '')}</a></span>` : ''}</div></article>`; }).join('')}</div>`
      : '<p class="muted">Zatím vám není zpřístupněná žádná simulace.</p>'}</div>`;
  box.querySelectorAll('[data-area]').forEach(a => a.onclick = e => { e.preventDefault(); SM.areaSel = a.dataset.area; renderSimList(); });
}

/* ---------- průchod ---------- */
async function simLoad(id){
  const { data, error } = await RQ.client.rpc('rq_sim_scenario', { p_id: id });
  if (error) throw new Error(error.message);
  SM.sid = id; SM.title = data.title; SM.status = data.status; SM.area = data.area || null;
  SM.def = { ...((data.run && data.run.definition) || data.definition), world: (data.run && data.run.world) || data.world || null };
  SM.run = data.run ? data.run.id : null; SM.st = data.run ? RQSim.upgrade(data.run.state) : null;
  if (SM.st && RQSim.live(SM.def) && SM.def.time?.pause_when_closed === false && SM.st.saved_at && SM.st.phase === 'run'){
    SM.st = RQSim.advance(SM.def, SM.st, (Date.now() - SM.st.saved_at) / 60000 * SM.def.time.rate);   // hodiny běžely i při zavřeném okně
  }
}
function simSave(result){
  if (!SM.st) return SM.save;
  SM.st.saved_at = Date.now();
  const st = SM.st, sid = SM.sid;
  SM.save = SM.save.then(async () => {
    const { data, error } = await RQ.client.rpc('rq_sim_save_run', { p_scenario_id: sid, p_run: SM.run, p_state: st, p_result: result || null });
    if (error) throw new Error(error.message);
    SM.run = data;
  }).catch(e => toast('Průběh se nepodařilo uložit: ' + e.message));
  return SM.save;
}
async function renderSimPlay(){
  const box = $('#panelText'), id = S.simId;
  if (SM.sid !== id || SM.def == null){
    simStop();
    box.innerHTML = '<p class="muted">Načítám simulaci…</p>';
    try { await simLoad(id); } catch (e) { box.innerHTML = `<div class="sim-page"><h1>Simulace není dostupná</h1><p class="muted">${esc(e.message)}</p><p><a href="#/simulace">Zpět na simulace</a></p></div>`; return; }
    if (S.view !== 'sim' || S.simId !== id) return;
  }
  document.title = `${SM.title} · Simulace · RegulaQuest`;
  simMount();
}
// Průchod kreslí společný přehrávač (sdilene/sim-hrac.js); tady jen ukládání k účtu a přechod na rozbor
function simMount(){
  simStop();
  SM.player = RQSimPlayer.mount($('#panelText'), {
    def: SM.def, area: SM.area, title: SM.title, status: SM.status, st: SM.st,
    moduleLabel: (SM.area && SM.area.title) || SIM_MODULES[SM.def.module] || SM.def.module || '',
    tools: simAdmin(), toast: m => toast(m), ref: simRef, back: '<a class="btn" href="#/simulace">Zpět</a>',
    save: (st, result) => { SM.st = st; return simSave(result); },
    // posouzení vyučujícím a ruční zásahy (průchod musí být uložený – má id)
    review: async (key, r, a, sum) => { await SM.save; if (!SM.run) throw new Error('průchod ještě není uložený');
      const { error } = await RQ.client.rpc('rq_sim_review_submit', { p_run: SM.run, p_key: key, p_action: r.action, p_label: a ? RQSim.text(SM.def, SM.st, a.label) : r.action, p_payload: { raw: r.payload, summary: sum, day: Math.round(r.t / 2.4) / 10 } });
      if (error) throw new Error(error.message); },
    poll: async () => { if (!SM.run) return null; const { data, error } = await RQ.client.rpc('rq_sim_updates', { p_run: SM.run }); if (error) throw error; return data; },
    ack: async (rs, is) => { await SM.save; const { error } = await RQ.client.rpc('rq_sim_updates_ack', { p_run: SM.run, p_reviews: rs, p_interventions: is }); if (error) throw error; },
    restart: async () => { await simSave({ pct: null, outcome: 'Nedokončeno', ok: [], bad: [] }); SM.st = null; SM.run = null; await simLoad(SM.sid); simMount(); },
    finish: async (st, ev) => {
      SM.st = st;
      await simSave({ pct: ev.pct, outcome: ev.outcome ? ev.outcome.label : '', ok: ev.items.filter(x => x.ok).map(x => x.rule.id), bad: ev.items.filter(x => !x.ok).map(x => x.rule.id) });
      const rid = SM.run; SM.player = null; SM.st = null; SM.run = null; SM.def = null;
      loadSims();
      location.hash = `#/simulace/${encodeURIComponent(S.simId)}/rozbor/${rid}`;
    }
  });
}
function simStop(){ if (SM.player){ SM.player.destroy(); SM.player = null; } }

/* ---------- rozbor ---------- */
async function renderSimResult(){
  const box = $('#panelText'); box.innerHTML = '<p class="muted">Načítám rozbor…</p>';
  let run, def, title;
  try {
    const [r, s] = await Promise.all([RQ.client.rpc('rq_sim_run', { p_run: S.simRun }), RQ.client.rpc('rq_sim_scenario', { p_id: S.simId })]);
    if (r.error || s.error) throw new Error((r.error || s.error).message);
    run = r.data; def = { ...((run && run.definition) || s.data.definition), world: (run && run.world) || null }; title = s.data.title;
  } catch (e) { box.innerHTML = `<div class="sim-page"><h1>Rozbor není dostupný</h1><p class="muted">${esc(e.message)}</p></div>`; return; }
  if (!run || S.view !== 'simdone') { if (!run) box.innerHTML = '<div class="sim-page"><h1>Rozbor nenalezen</h1></div>'; return; }
  const st = RQSim.upgrade(run.state);
  document.title = `Rozbor · ${title} · RegulaQuest`;
  box.innerHTML = RQSimPlayer.result(def, st, { title, ref: simRef, actions: `<p><a class="btn acc" href="#/simulace/${encodeURIComponent(S.simId)}">Zkusit znovu</a> <a class="btn" href="#/simulace">Zpět na simulace</a></p>` });
}
