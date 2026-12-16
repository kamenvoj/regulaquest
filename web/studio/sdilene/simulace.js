/* RegulaQuest – společné jádro simulací (Studio i studentská část), verze 2.
   Scénář (JSON) popisuje podklady, zprávy, akce studenta, události a pravidla hodnocení. Jádro je čistě výpočetní.

   Čas: simulované hodiny (st.t). Ve scénáři se zadává ve dnech (desetinná čísla jdou: 0.5 = 12 h).
   Režimy (def.time.mode):
     • „step“ – tahový: čas se posune jen akcí (domácí procvičování),
     • „live“ – běžící hodiny: def.time.rate = simulovaných hodin za 1 minutu reálného času; akce s délkou běží souběžně
       a výsledek přijde později. Volitelně příprava (def.time.prep_minutes) – hodiny stojí, student čte podklady.
   Události (def.events): spouštěč
     • when            – jakmile platí podmínka,
     • at_day          – v daný den,
     • window_days     – [od, do]: každý průchod dostane náhodný okamžik v rozmezí,
     • after           – {action|event|flag, days | days_range} – po jiném dění (řetězení),
     • probability     – 0–1: zda událost v daném průchodu vůbec nastane (losuje se jednou),
     • u at_day/window/after lze přidat when (podmínku v okamžiku spuštění) a else (co se stane, když neplatí).
   Náhoda je odvozená ze seedu průchodu – po obnovení stránky se nemění.
   Fáze (def.stages [{id,label}]): průběh scénáře po etapách; akce a události mohou mít stages:[…] (dostupné jen v nich),
     efekt goto:'id' přepne fázi, podmínka {stage:'id'}.
   Svět (katalog): def.roles [{id,label,kind:'subject'|'product'|'model'|'unit', fixed | filter | from:{role,path}, set:{pole:hodnota}}]
     se obsadí při startu (náhodně podle seedu, ze snímku katalogu world); texty mohou obsahovat {role.pole};
     podmínky {attr:{role,field}, eq|in|gte|lte|…}, {rel:{kind, from, to}}; efekt wset:{'role.pole': hodnota}.
   Stav: { v:2, t, phase, stage, cast{}, wset{}, prep_ms, seed, sched{}, pending[], vars, done{}, fired{}, inbox[], log[], ended } */
(function (root) {
  'use strict';
  const clone = o => JSON.parse(JSON.stringify(o));
  const H = 24;
  const days = st => st.t / H;

  // ---------- náhoda se seedem (mulberry32) ----------
  function rnd(st, key) {
    let h = (st.seed >>> 0) ^ 0x9e3779b9;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 2654435761);
    h += 0x6D2B79F5; let x = h;
    x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }

  // ---------- podmínky (dny) ----------
  function test(c, st) {
    if (!c) return true;
    if (Array.isArray(c)) return c.every(x => test(x, st));
    if (c.all) return c.all.every(x => test(x, st));
    if (c.any) return c.any.some(x => test(x, st));
    if (c.not) return !test(c.not, st);
    if (c.flag) return !!st.vars[c.flag];
    if (c.done) return st.done[c.done] != null;
    if (c.started) return st.done[c.started] != null || st.pending.some(p => p.id === c.started);
    if (c.event) return st.fired[c.event] != null;
    if (c.day_gte != null) return days(st) >= c.day_gte;
    if (c.day_lte != null) return days(st) <= c.day_lte;
    if (c.done_by) { const d = st.done[c.done_by.action]; return d != null && d / H <= c.done_by.day_lte + 1e-9; }
    if (c.started_by) { const d = st.started[c.started_by.action]; return d != null && d / H <= c.started_by.day_lte + 1e-9; }
    if (c.done_before) { const [a, b] = c.done_before, da = st.done[a], db = st.done[b] ?? st.started[b]; return da != null && (db == null || da <= db); }
    if (c.within) { const f = st.vars['t:' + c.within.from_flag], d = st.done[c.within.action]; return f != null && d != null && (d - f) / H <= c.within.days + 1e-9; }
    if (c.stage) return (st.stage || null) === c.stage;
    if (c.attr) return cmp(attr(st, c.attr.role, c.attr.field), c);
    if (c.rel) return relHolds(st, c.rel);
    if (c.cast) return st.cast?.[c.cast] != null;
    if (c.det) { const k = c.det.role + '.' + c.det.field, d = st.det?.[k];
      if (c.is === 'unset') return !d; if (c.is === 'correct') return !!d && detOk(c.det.role, c.det.field, d.v); if (c.is === 'wrong') return !!d && !detOk(c.det.role, c.det.field, d.v);
      return cmp(d?.v, c); }
    if (c.revealed) return st.revealed?.[c.revealed.role + '.' + c.revealed.field] != null;
    if (c.picked) { const a = (CTX.def?.actions || []).find(x => x.id === c.picked.action), v = a ? st.vars[a.pick?.var || a.id] : undefined;
      if (v == null) return c.picked.ok === 'none'; if (c.picked.ok === 'none') return false; const ok = pickOk(st, a.pick, v); return c.picked.ok === false ? !ok : ok; }
    if (c.reviewed) { const L = Object.values(st.reviews || {}).filter(r => r.action === c.reviewed.action);
      if (c.reviewed.status === 'wait') return L.some(r => r.status === 'wait'); if (c.reviewed.status === 'none') return !L.length;
      return L.some(r => r.status === 'done' && (!c.reviewed.verdict || r.verdict === c.reviewed.verdict)); }
    if (c.text) { const v = String(st.vars[c.text.field] ?? '').toLowerCase(), has = k => v.includes(String(k).toLowerCase().trim());
      return (!(c.text.any || []).length || c.text.any.some(has)) && (c.text.all || []).every(has) && !(c.text.none || []).some(has) && (c.text.min_len == null || v.trim().length >= c.text.min_len); }
    if (c.var) return cmp(st.vars[c.var], c);
    return true;
  }
  function cmp(v, c) {
    {
      if ('eq' in c) return v === c.eq || (v != null && c.eq != null && typeof v !== typeof c.eq && String(v) === String(c.eq));
      if (c.in) return c.in.includes(v);
      if (c.has) return Array.isArray(v) && v.includes(c.has);
      if (c.has_all) return Array.isArray(v) && c.has_all.every(x => v.includes(x));
      if (c.has_any) return Array.isArray(v) && c.has_any.some(x => v.includes(x));
      if (c.contains_any) { const t = String(v || '').toLowerCase(); return c.contains_any.some(w => w && t.includes(String(w).toLowerCase())); }
      if ('gte' in c) return Number(v) >= c.gte;
      if ('lte' in c) return Number(v) <= c.lte;
      if (c.empty) return v == null || v === '' || v === false || (Array.isArray(v) && !v.length);
      return v != null && v !== false && v !== '';
    }
  }

  // ---------- svět (snímek katalogu) ----------
  // kontext: definice právě zpracovávaného scénáře (svět = def.world); nastavují ho veřejné funkce
  const CTX = { def: null, st: null };
  const W = () => CTX.def?.world || {};
  function ent(w, kind, id) { const L = { subject: w.subjects, product: w.products, model: w.models, unit: w.units }[kind] || []; return L.find(x => x.id === id) || null; }
  const sname = (w, id) => ent(w, 'subject', id)?.name;
  // sloučená data entity: kus = druh produktu + výrobek + kus; výrobek = druh + výrobek
  function merged(w, kind, id) {
    const e = ent(w, kind, id); if (!e) return null;
    if (kind === 'subject') return { ...(e.data || {}), name: e.name, typ: e.type, id };
    if (kind === 'product') return { ...(e.data || {}), name: e.name, id };
    const m = kind === 'unit' ? ent(w, 'model', e.model_id) : e, p = m ? ent(w, 'product', m.product_id) : null;
    const base = { ...(p?.data || {}), ...(m?.data || {}), produkt: p?.name, vyrobce: sname(w, m?.manufacturer_id), vyrobek: m?.name, name: m?.name,
      product_id: p?.id, model_id: m?.id, manufacturer_id: m?.manufacturer_id, id };
    return kind === 'unit' ? { ...base, ...(e.data || {}), drzitel: sname(w, e.holder_id), holder_id: e.holder_id, name: `${m?.name || '?'}${e.data?.sn ? ' (' + e.data.sn + ')' : ''}` } : base;
  }
  function roleDef(def, id) { return (def.roles || []).find(r => r.id === id); }
  function attr(st, role, field) {
    const cs = CTX.def ? caseOf(CTX.def, role) : null; if (cs) { const f = (cs.fields || []).find(x => x.id === field); return f ? caseTruth(st, f) : undefined; }
    const k = role + '.' + field; if (st.wset && k in st.wset) return st.wset[k];
    const r = CTX.def ? roleDef(CTX.def, role) : null; if (r?.set && field in r.set) return r.set[field];
    const id = st.cast?.[role]; if (id == null || !r) return undefined;
    const m = merged(W(), r.kind, id); return m ? m[field] : undefined;
  }
  // vztah mezi obsazenými rolemi: {kind, from: role(subjekt), to: role} – u výrobku/kusu i přes výrobce („všechny ZP výrobce“)
  function relHolds(st, q) {
    const w = W(), from = st.cast?.[q.from], r = CTX.def ? roleDef(CTX.def, q.to) : null, to = st.cast?.[q.to];
    if (from == null || to == null || !r) return false;
    let model = null; if (r.kind === 'unit') model = ent(w, 'model', ent(w, 'unit', to)?.model_id); else if (r.kind === 'model') model = ent(w, 'model', to);
    const kinds = w.config?.relation_kinds || [];
    return (w.relations || []).some(x => x.subject_id === from && (!q.kind || x.kind === q.kind) && (
      (x.target_kind === 'subject' && r.kind === 'subject' && x.target_id === to) ||
      (model && x.target_kind === 'model' && x.target_id === model.id) ||
      (model && x.target_kind === 'subject' && x.target_id === model.manufacturer_id && kinds.find(k => k.id === x.kind)?.covers_models && (!Array.isArray(x.data?.vyrobky) || x.data.vyrobky.includes(model.id)))));
  }
  // kandidáti pro roli
  function candidates(def, st, r) {
    const w = W(), L = { subject: w.subjects, product: w.products, model: w.models, unit: w.units }[r.kind] || [], f = r.filter || {};
    return L.filter(x => {
      if (r.kind === 'subject' && f.types?.length && !f.types.includes(x.type)) return false;
      if (f.of && st.cast?.[f.of] != null) {          // patří k jiné roli: kus u subjektu / výrobek výrobce / výrobek druhu / kus výrobku
        const o = roleDef(def, f.of), oid = st.cast[f.of];
        if (r.kind === 'unit' && o?.kind === 'subject' && x.holder_id !== oid) return false;
        if (r.kind === 'unit' && o?.kind === 'model' && x.model_id !== oid) return false;
        if (r.kind === 'model' && o?.kind === 'subject' && x.manufacturer_id !== oid) return false;
        if (r.kind === 'model' && o?.kind === 'product' && x.product_id !== oid) return false;
        if (r.kind === 'unit' && o?.kind === 'product' && ent(w, 'model', x.model_id)?.product_id !== oid) return false;
      }
      const d = merged(w, r.kind, x.id) || {};
      return (f.where || []).every(c => cmp(d[c.field], c));
    }).map(x => x.id);
  }
  function castRoles(def, st) {
    st.cast = st.cast || {};
    for (const r of def.roles || []) {
      if (st.cast[r.id] !== undefined) continue;
      if (r.fixed) { st.cast[r.id] = ent(W(), r.kind, r.fixed) ? r.fixed : null; continue; }
      if (r.from) {                                    // odvozená role: výrobek / druh / držitel / výrobce jiné role
        const src = roleDef(def, r.from.role), sid = st.cast[r.from.role], m = sid != null && src ? merged(W(), src.kind, sid) : null;
        st.cast[r.id] = m ? ({ model: m.model_id, product: m.product_id, holder: m.holder_id, manufacturer: m.manufacturer_id }[r.from.path] ?? null) : null; continue;
      }
      const c = candidates(def, st, r);
      st.cast[r.id] = c.length ? c[Math.floor(rnd(st, 'role:' + r.id) * c.length)] : null;
      if (!c.length) st.log.push({ t: st.t, kind: 'warn', text: `Role „${r.label || r.id}“ nemá v katalogu žádného kandidáta.` });
    }
  }
  // text se zástupnými značkami {role.pole} / {role}
  function fmtVal(st, role, field, v) {
    if (v === true) return 'ano'; if (v === false) return 'ne'; if (v == null || v === '') return '—';
    if (Array.isArray(v)) return v.map(x => typeof x === 'object' ? Object.values(x).join(' ') : x).join(', ');
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split('-'); return `${+d}. ${+m}. ${y}`; }
    if (typeof v === 'string' && /^s-/.test(v) && sname(W(), v)) return sname(W(), v);
    return String(v);
  }
  // ---------- co student vidí: spis (role a jejich údaje), určení a vyžádání ----------
  // def.ui.panels[{type:'spis', roles:[{role, fields:[{id, mode:'visible'|'request'|'student', days, label}]}]}]
  // případy (def.cases): údaje, které student určuje; pravda = field.correct (hodnota, seznam přípustných, nebo {event_day})
  const caseOf = (def, role) => role && role.startsWith('case:') ? (def.cases || []).find(c => c.id === role.slice(5)) : null;
  function caseTruth(st, f) {
    const c = f.correct; if (c && typeof c === 'object' && !Array.isArray(c)) {
      if (c.event_day) { const t = st.fired?.[c.event_day]; return t == null ? undefined : Math.floor(t / H + 1e-9); }
      if (c.action_day) { const t = st.done?.[c.action_day]; return t == null ? undefined : Math.floor(t / H + 1e-9); }
    }
    return c;
  }
  const caseOpen = (def, st, c) => !c.when || test(c.when, st);
  function spisFields(def) { const out = []; (def.cases || []).forEach(c => (c.fields || []).forEach(f => out.push({ role: 'case:' + c.id, id: f.id, mode: 'student', label: f.label, tol: f.tol }))); ((def.ui && def.ui.panels) || []).filter(p => p.type === 'spis').forEach(p => (p.roles || []).forEach(r => (r.fields || []).forEach(f => out.push({ role: r.role, ...f })))); return out; }
  function fieldDef(def, role, field) {
    const cs = caseOf(def, role); if (cs) { const f = (cs.fields || []).find(x => x.id === field); return f ? { id: f.id, label: f.label, type: f.type || 'text', options: f.options } : null; }
    const r = roleDef(def, role), c = def.world?.config || {}; if (!r) return null;
    const L = r.kind === 'subject' ? [...(c.common_subject_fields || []), ...(c.subject_types || []).flatMap(t => t.fields || [])]
      : [...(c.unit_fields || []), ...(c.model_fields || []), ...(c.product_fields || [])];
    return L.find(f => f.id === field) || null;
  }
  function detOk(role, field, v) {
    const truth = attr(CTX.st || {}, role, field), fd = CTX.def ? fieldDef(CTX.def, role, field) : null;
    if (Array.isArray(truth)) return truth.some(t => String(v ?? '').trim().toLowerCase() === String(t ?? '').trim().toLowerCase());
    if (fd?.type === 'bool' || typeof truth === 'boolean') return !!truth === (v === true || v === 'true');
    if (fd?.type === 'number' || typeof truth === 'number') { const tol = Number(CTX.def ? spisFields(CTX.def).find(f => f.role === role && f.id === field)?.tol : 0) || 0; return Math.abs(Number(v) - Number(truth)) <= tol + 1e-9; }
    return String(v ?? '').trim().toLowerCase() === String(truth ?? '').trim().toLowerCase();
  }
  // výběr subjektu (akce typu pick): správně, když vybraný je obsazen v roli / má vztah k roli / splní podmínky
  function pickOk(st, pick, id) {
    const c = pick?.correct || {}, w = W();
    if (c.role) return st.cast?.[c.role] === id;
    if (c.rel) { const tmp = { ...st, cast: { ...st.cast, __pick: id } }, sv = CTX.def; CTX.def = { ...sv, roles: [...(sv.roles || []), { id: '__pick', kind: 'subject' }] };
      try { return relHolds(tmp, { kind: c.rel.kind, from: '__pick', to: c.rel.to }); } finally { CTX.def = sv; } }
    if (c.where) { const d = merged(w, 'subject', id) || {}; return c.where.every(x => cmp(d[x.field], x)); }
    return false;
  }
  function pickCandidates(def, st, pick) { const w = def.world || {}; return (w.subjects || []).filter(x => !pick?.types?.length || pick.types.includes(x.type)).map(x => ({ id: x.id, name: x.name, type: x.type })); }
  function determine(def, st0, role, field, value) {
    CTX.def = def; const st = clone(st0), k = role + '.' + field, f = spisFields(def).find(x => x.role === role && x.id === field);
    if (!f || f.mode !== 'student') throw new Error('Tento údaj se neurčuje.');
    (st.det = st.det || {})[k] = { v: value, t: st.t };
    const fd = fieldDef(def, role, field); st.log.push({ t: st.t, kind: 'det', text: `Určeno: ${f.label || fd?.label || field} – ${fmtVal(st, role, field, value)}` });
    CTX.st = st; settle(def, st); return st;
  }
  function text(def, st, s) {
    if (s == null || !st || (!(def.roles || []).length && !(def.randoms || []).length)) return s;
    return String(s).replace(/\{([a-z0-9_]+)(?:\.([a-z0-9_]+))?\}/gi, (all, role, field) => {
      if (role === 'rnd') { const v = st.vars['rnd.' + field]; return v == null ? all : typeof v === 'number' ? v.toLocaleString('cs-CZ') : String(v); }
      if (!roleDef(def, role)) return all;
      return fmtVal(st, role, field || 'name', attr(st, role, field || 'name'));
    });
  }

  // ---------- kontrola definice ----------
  function validate(def) {
    const err = [];
    if (!def || typeof def !== 'object') return ['Scénář není objekt JSON.'];
    if (!def.title) err.push('Chybí název (title).');
    const msgs = def.messages || {}, acts = def.actions || [], ids = new Set(), evIds = new Set((def.events || []).map(e => e.id));
    if (!acts.length) err.push('Scénář nemá žádné akce (actions).');
    const tm = def.time || {};
    if (tm.mode && !['step', 'live'].includes(tm.mode)) err.push('time.mode musí být „step“ nebo „live“.');
    if (tm.mode === 'live' && !(tm.rate > 0)) err.push('Běžící čas potřebuje rychlost time.rate (simulovaných hodin za minutu) > 0.');
    const msgRef = (where, list) => (list || []).forEach(m => { if (!msgs[m]) err.push(`${where}: neznámá zpráva „${m}“.`); });
    msgRef('prep_messages', def.prep_messages); msgRef('start_messages', def.start_messages);
    acts.forEach((a, i) => {
      const w = `Akce ${a.id || '#' + (i + 1)}`;
      if (!a.id) err.push(`Akce #${i + 1} nemá id.`); else if (ids.has(a.id)) err.push(`${w}: id se opakuje.`); else ids.add(a.id);
      if (!a.label) err.push(`${w}: chybí popisek (label).`);
      msgRef(w, a.messages);
      if (a.choice && !(a.choice.options || []).length) err.push(`${w}: volba nemá možnosti.`);
      (a.form?.fields || []).forEach(f => { if (!f.id) err.push(`${w}: pole formuláře bez id.`); });
      (a.feedback || []).forEach((f, k) => { if (!f.text && !f.set && !f.add && !(f.messages || []).length && !f.goto && !f.end) err.push(`${w}: zpětná vazba #${k + 1} nemá text ani důsledek.`); msgRef(w + ' (zpětná vazba)', f.messages); });
      if (a.review) { const V = a.review.verdicts || [], vi = new Set();
        if (!V.length) err.push(`${w}: posouzení vyučujícím nemá žádné verdikty.`);
        V.forEach((v, k) => { if (!v.id) err.push(`${w}: verdikt #${k + 1} nemá id.`); else if (vi.has(v.id)) err.push(`${w}: verdikt „${v.id}“ se opakuje.`); else vi.add(v.id); if (!v.label) err.push(`${w}: verdikt ${v.id || '#' + (k + 1)} nemá popisek.`); msgRef(w + ' (verdikt)', v.messages); });
        if (a.review.timeout_days > 0 && !vi.has(a.review.timeout_verdict)) err.push(`${w}: u lhůty pro posouzení chybí verdikt, který platí, když vyučující nerozhodne.`);
        if (a.review.hold && a.review.timeout_days > 0) err.push(`${w}: když čas při posuzování stojí, nemůže běžet lhůta pro vyučujícího – vyberte jedno.`); }
    });
    (def.events || []).forEach((e, i) => {
      const w = `Událost ${e.id || '#' + (i + 1)}`;
      if (!e.id) err.push(`Událost #${i + 1} nemá id.`);
      if (!e.manual && !e.when && e.at_day == null && !e.window_days && !e.after) err.push(`${w}: chybí spouštěč (when, at_day, window_days nebo after).`);
      if (e.window_days && !(e.window_days.length === 2 && e.window_days[0] <= e.window_days[1])) err.push(`${w}: window_days musí být [od, do].`);
      if (e.after && !(e.after.action || e.after.event || e.after.flag)) err.push(`${w}: after potřebuje action, event nebo flag.`);
      if (e.after?.action && !ids.has(e.after.action)) err.push(`${w}: after odkazuje na neznámou akci „${e.after.action}“.`);
      if (e.after?.event && !evIds.has(e.after.event)) err.push(`${w}: after odkazuje na neznámou událost „${e.after.event}“.`);
      if (e.probability != null && !(e.probability >= 0 && e.probability <= 1)) err.push(`${w}: probability musí být 0–1.`);
      msgRef(w, e.messages); msgRef(w + ' (else)', e.else?.messages);
    });
    (def.rules || []).forEach((r, i) => { if (!r.label || !r.ok) err.push(`Pravidlo ${r.id || '#' + (i + 1)}: chybí popisek nebo podmínka.`); });
    (def.indicators || []).forEach((x, i) => { if (!x.var) err.push(`Ukazatel #${i + 1}: chybí název proměnné.`); });
    const ref = c => { if (!c || typeof c !== 'object') return; for (const [k, v] of Object.entries(c)) {
      if ((k === 'done' || k === 'started') && typeof v === 'string' && !ids.has(v)) err.push(`Podmínka odkazuje na neznámou akci „${v}“.`);
      if (k === 'event' && typeof v === 'string' && !evIds.has(v)) err.push(`Podmínka odkazuje na neznámou událost „${v}“.`);
      if (typeof v === 'object') ref(v); } };
    acts.forEach(a => ref(a.when)); (def.events || []).forEach(e => ref(e.when)); (def.rules || []).forEach(r => { ref(r.ok); ref(r.only_if); });
    // fáze
    const stIds = new Set();
    (def.stages || []).forEach((sg, i) => { if (!sg.id) err.push(`Fáze #${i + 1} nemá id.`); else if (stIds.has(sg.id)) err.push(`Fáze „${sg.id}“: id se opakuje.`); else stIds.add(sg.id); });
    const roles = new Map(); (def.roles || []).forEach((r, i) => {
      const w = `Role ${r.id || '#' + (i + 1)}`;
      if (!r.id || !/^[a-z0-9_]+$/i.test(r.id)) err.push(`${w}: id smí obsahovat jen písmena bez diakritiky, číslice a podtržítko.`);
      else if (roles.has(r.id)) err.push(`${w}: id se opakuje.`);
      if (!['subject', 'product', 'model', 'unit'].includes(r.kind)) err.push(`${w}: neznámý druh (subject / product / model / unit).`);
      if (r.from && !roles.has(r.from.role)) err.push(`${w}: odvozuje se z role „${r.from.role}“, která není definovaná před ní.`);
      if (r.filter?.of && !roles.has(r.filter.of)) err.push(`${w}: „patří k“ odkazuje na roli „${r.filter.of}“, která není definovaná před ní.`);
      if (r.fixed && def.world && !ent(def.world, r.kind, r.fixed)) err.push(`${w}: pevně zvolená položka „${r.fixed}“ v katalogu není (archivovaná nebo smazaná?).`);
      if (r.id) roles.set(r.id, r);
    });
    walk([acts, def.events, def.rules, def.end_when], o => {
      if (typeof o.goto === 'string' && !stIds.has(o.goto)) err.push(`Přepnutí do neznámé fáze „${o.goto}“.`);
      if (Array.isArray(o.stages)) o.stages.forEach(x => { if (!stIds.has(x)) err.push(`Odkaz na neznámou fázi „${x}“.`); });
      if (typeof o.stage === 'string' && !stIds.has(o.stage)) err.push(`Podmínka odkazuje na neznámou fázi „${o.stage}“.`);
      if (o.attr && !roles.has(o.attr.role)) err.push(`Podmínka odkazuje na neznámou roli „${o.attr.role}“.`);
      if (o.rel && 'from' in o.rel) [o.rel.from, o.rel.to].forEach(x => { if (!roles.has(x)) err.push(`Podmínka na vztah odkazuje na neznámou roli „${x}“.`); });
      if (o.wset) Object.keys(o.wset).forEach(k => { if (!roles.has(k.split('.')[0])) err.push(`Změna údaje „${k}“: neznámá role.`); });
    });
    ((def.ui && def.ui.panels) || []).forEach((p, i) => {
      const w = `Panel „${p.label || p.type}“`;
      if (!['mail', 'spis', 'evidence', 'directory', 'ind', 'log', 'text', 'dashboard', 'journal', 'sent', 'docs', 'cases', 'products', 'requests', 'staff', 'metrology', 'radiation'].includes(p.type)) err.push(`${w}: neznámý typ.`);
      (p.roles || []).forEach(r => { if (!roles.has(r.role)) err.push(`${w}: neznámá role „${r.role}“.`); (r.fields || []).forEach(f => { if (!['visible', 'request', 'student'].includes(f.mode)) err.push(`${w}: údaj ${r.role}.${f.id} má neznámý režim.`); }); });
      if (p.type === 'evidence' && p.role && !roles.has(p.role)) err.push(`${w}: neznámá role „${p.role}“.`);
    });
    acts.forEach(a => { if (a.pick?.correct?.role && !roles.has(a.pick.correct.role)) err.push(`Akce ${a.id}: správná odpověď odkazuje na neznámou roli „${a.pick.correct.role}“.`);
      if (a.pick?.correct?.rel && !roles.has(a.pick.correct.rel.to)) err.push(`Akce ${a.id}: vztah odkazuje na neznámou roli „${a.pick.correct.rel.to}“.`); });
    const cIds = new Set(); (def.cases || []).forEach((c, i) => { const w = `Případ ${c.id || '#' + (i + 1)}`;
      if (!c.id) err.push(`Případ #${i + 1} nemá id.`); else if (cIds.has(c.id)) err.push(`${w}: id se opakuje.`); else cIds.add(c.id);
      (c.fields || []).forEach(f => { if (!f.id) err.push(`${w}: údaj bez id.`); if (f.correct === undefined || f.correct === '') err.push(`${w}: údaj „${f.label || f.id}“ nemá správnou hodnotu.`);
        if (f.correct?.event_day && !evIds.has(f.correct.event_day)) err.push(`${w}: správná hodnota odkazuje na neznámou událost „${f.correct.event_day}“.`); });
      (c.messages || []).forEach(m => { if (!msgs[m]) err.push(`${w}: neznámá zpráva „${m}“.`); }); });
    ((def.ui && def.ui.panels) || []).concat(Object.values((def.ui && def.ui.cfg) || {})).forEach(p => { if (p && p.requires && !ids.has(p.requires)) err.push(`Záložka se odkrývá po neznámé akci „${p.requires}“.`); });
    const sfK = new Set(spisFields(def).map(f => f.role + '.' + f.id));
    walk([acts, def.events, def.rules, def.end_when], o => {
      if (o.det && !sfK.has(o.det.role + '.' + o.det.field)) err.push(`Podmínka na určení ${o.det.role}.${o.det.field}: tento údaj student v pohledu neurčuje.`);
      if (o.picked && !acts.some(a => a.id === o.picked.action && a.pick)) err.push(`Podmínka na výběr subjektu odkazuje na akci „${o.picked.action}“, která výběr nemá.`);
    });
    // zástupné značky {role.pole} v textech
    const strs = []; const sw = o => { if (typeof o === 'string') strs.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(sw); };
    sw([def.messages, acts, def.intro, def.role, def.rules, def.outcomes]);
    const rids = new Set((def.randoms || []).map(r => r.id));
    const bad = new Set(); strs.forEach(t => (t.match(/\{[a-z0-9_]+\.[a-z0-9_]+\}/gi) || []).forEach(m => { const [r, f] = m.slice(1, -1).split('.'); if (r === 'rnd' ? !rids.has(f) : !roles.has(r)) bad.add(m); }));
    bad.forEach(m => err.push(m.startsWith('{rnd.') ? `Text obsahuje značku ${m}, ale taková náhodná hodnota není.` : `Text obsahuje značku ${m}, ale taková role není.`));
    // náhodné hodnoty
    const rs = new Set();
    (def.randoms || []).forEach((r, i) => { const w = `Náhodná hodnota ${r.id || '#' + (i + 1)}`;
      if (!r.id || !/^[a-z0-9_]+$/i.test(r.id)) err.push(`${w}: id smí obsahovat jen písmena bez diakritiky, číslice a _.`); else if (rs.has(r.id)) err.push(`${w}: id se opakuje.`); else rs.add(r.id);
      if (r.type === 'range') { if (!(Number(r.max) >= Number(r.min))) err.push(`${w}: horní mez musí být aspoň dolní.`); if (r.step != null && !(Number(r.step) > 0)) err.push(`${w}: krok musí být kladný.`); }
      else if (!(r.options || []).filter(Boolean).length) err.push(`${w}: chybí možnosti, ze kterých se vybírá.`); });
    // zámky akcí a cykly v návaznostech událostí
    walk(def, o => { (o.lock || []).concat(o.unlock || []).forEach(id => { if (!acts.some(a => a.id === id)) err.push(`Efekt uzamčení odkazuje na neznámou akci „${id}“.`); }); });
    const evs = def.events || [], E = Object.fromEntries(evs.map(e => [e.id, e])), vis = {};
    const cyc = id => { if (vis[id] === 1) return true; if (vis[id] === 2) return false; vis[id] = 1; const n = E[id]?.after?.event; const r = n && E[n] ? cyc(n) : false; vis[id] = 2; return r; };
    const cy = evs.filter(e => e.after?.event && cyc(e.id)); if (cy.length) err.push(`Události se navzájem čekají jedna na druhou (cyklus v návaznostech): ${[...new Set(cy.map(e => e.id))].join(', ')} – žádná z nich nikdy nenastane.`);
    return err;
  }

  // ---------- pomocné ----------
  // zpráva bez definice ve scénáři (verdikt vyučujícího, poznámka k ručnímu zásahu): uloží se do st.xmsg
  function note(st, id, m) { (st.xmsg = st.xmsg || {})[id] = m; st.inbox.push({ id, t: st.t, read: false }); st.log.push({ t: st.t, kind: 'msg', ref: id, text: (m.from ? m.from + ': ' : '') + m.subject }); }
  function deliver(def, st, ids) { (ids || []).forEach(id => { const m = def.messages?.[id]; if (m) { st.inbox.push({ id, t: st.t, read: false }); st.log.push({ t: st.t, kind: 'msg', ref: id, text: (m.from ? m.from + ': ' : '') + m.subject }); } }); }
  function setVars(st, set) { Object.entries(set || {}).forEach(([k, v]) => { if (v && !st.vars[k]) st.vars['t:' + k] = st.t; st.vars[k] = v; }); }
  // změna číselných ukazatelů: {rozpocet: -50000, pacienti: 3}
  function addVars(st, add) { Object.entries(add || {}).forEach(([k, v]) => { st.vars[k] = Math.round(((Number(st.vars[k]) || 0) + Number(v || 0)) * 1000) / 1000; }); }
  function effects(def, st, b) {
    setVars(st, b.set); addVars(st, b.add);
    if (b.wset) Object.entries(b.wset).forEach(([k, v]) => { (st.wset = st.wset || {})[k] = v; });
    if (b.goto && b.goto !== st.stage) { st.stage = b.goto; const sg = (def.stages || []).find(x => x.id === b.goto); st.log.push({ t: st.t, kind: 'stage', text: 'Fáze: ' + (sg?.label || b.goto) }); }
    deliver(def, st, b.messages);
    if ((b.lock || []).length) { st.locked = [...new Set([...(st.locked || []), ...b.lock])]; }
    if ((b.unlock || []).length) st.locked = (st.locked || []).filter(x => !b.unlock.includes(x));
    if (b.end && !st.ended) { st.ended = true; st.phase = 'end'; st.log.push({ t: st.t, kind: 'end', text: b.end_text || 'Simulace skončila.' }); }
  }
  // zpětná vazba hned po akci: první položka a.feedback, jejíž podmínka platí (sankce = efekty)
  function feedback(def, st, a) {
    const f = (a.feedback || []).find(x => test(x.when, st)); if (!f) return;
    (st.fb = st.fb || []).push({ t: st.t, action: a.id, tone: f.tone || 'info', text: f.text || '', show: def.feedback_mode !== 'end' });
    if (def.feedback_mode !== 'end' && f.text) st.log.push({ t: st.t, kind: 'fb', tone: f.tone || 'info', text: f.text });
    effects(def, st, f);
  }
  // odeslání k posouzení vyučujícím (a.review): čeká na verdikt; hold = čas stojí a úkony jsou zamčené
  function submitReview(def, st, a, payload) {
    const r = a.review, key = a.id + '@' + Math.round(st.t * 100);
    (st.reviews = st.reviews || {})[key] = { action: a.id, t: st.t, status: 'wait', payload: payload || null, hold: !!r.hold, due: !r.hold && r.timeout_days > 0 ? st.t + r.timeout_days * H : null };
    st.log.push({ t: st.t, kind: 'review', text: 'Odesláno k posouzení: ' + (r.prompt || a.label) });
  }
  function verdictApply(def, st, key, vid, comment, by) {
    const r = st.reviews?.[key]; if (!r || r.status !== 'wait') return false;
    const a = (def.actions || []).find(x => x.id === r.action), v = (a?.review?.verdicts || []).find(x => x.id === vid); if (!v) return false;
    Object.assign(r, { status: 'done', verdict: v.id, comment: comment || '', by: by || 'teacher', at: st.t });
    st.log.push({ t: st.t, kind: 'verdict', text: `Posouzeno (${by === 'time' ? 'bez vyjádření včas' : 'vyučující'}): ${a.label} – ${v.label}` });
    const body = [v.text || '', comment ? 'Komentář: ' + comment : ''].filter(Boolean).join('\n\n');
    if (body || v.label) note(st, '_v:' + key, { from: a.review.from || 'Vyučující', kind: 'Posouzení', subject: `${a.label}: ${v.label}`, body });
    if (v.retry) delete st.done[r.action];          // vráceno k přepracování → úkon jde provést znovu
    effects(def, st, v);
    return true;
  }
  const holding = st => !!st.tpause || Object.values(st.reviews || {}).some(r => r.status === 'wait' && r.hold);
  const inStage = (x, st) => !x.stages?.length || x.stages.includes(st.stage);
  const live = def => (def.time?.mode || 'step') === 'live';
  // naplánuje události s pevným časem / oknem (při startu) a „after“ (jakmile nastane kotva)
  function schedule(def, st) {
    for (const e of def.events || []) {
      if (e.manual || st.sched[e.id] != null || st.fired[e.id] != null) continue;
      if (e.probability != null && rnd(st, 'p:' + e.id) >= e.probability) { st.sched[e.id] = -1; continue; }   // v tomto průchodu nenastane
      let at = null;
      if (e.at_day != null) at = e.at_day * H;
      else if (e.window_days) { const [a, b] = e.window_days; at = (a + (b - a) * rnd(st, 'w:' + e.id)) * H; }
      else if (e.after) {
        const k = e.after, anchor = k.action ? st.done[k.action] : k.event ? st.fired[k.event] : st.vars['t:' + k.flag];
        if (anchor == null) continue;
        const d = k.days_range ? k.days_range[0] + (k.days_range[1] - k.days_range[0]) * rnd(st, 'a:' + e.id) : (k.days || 0);
        at = anchor + d * H;
      }
      if (at != null) st.sched[e.id] = Math.round(at * 100) / 100;
    }
  }
  function fire(def, st, e, branch) {
    st.fired[e.id] = st.t;
    const b = branch || e;
    effects(def, st, b);
    if (b.end) { st.ended = true; st.phase = 'end'; st.log.push({ t: st.t, kind: 'end', text: 'Čas simulace vypršel.' }); }
  }
  // vyhodnotí vše, co má v čase st.t nastat (dokončené akce, události), dokud se něco děje
  function settle(def, st) { CTX.st = st;
    let again = true, guard = 0;
    while (again && !st.ended && guard++ < 200) {
      again = false;
      for (const p of st.pending.filter(p => p.due <= st.t + 1e-9)) { st.pending = st.pending.filter(x => x !== p); complete(def, st, p); again = true; if (st.ended) return; }
      for (const [k, r] of Object.entries(st.reviews || {})) if (r.status === 'wait' && r.due != null && r.due <= st.t + 1e-9) {
        const a = (def.actions || []).find(x => x.id === r.action); if (verdictApply(def, st, k, a?.review?.timeout_verdict, '', 'time')) again = true; else r.due = null; if (st.ended) return; }
      schedule(def, st);
      if (def.end_when && st.phase === 'run' && test(def.end_when, st)) { st.ended = true; st.phase = 'end'; st.log.push({ t: st.t, kind: 'end', text: def.end_text || 'Simulace skončila.' }); return; }
      for (const e of def.events || []) {
        if (e.manual || st.fired[e.id] != null || !inStage(e, st)) continue;
        const s = st.sched[e.id];
        if (s === -1) continue;
        if (s != null) {
          if (s > st.t + 1e-9) continue;
          if (test(e.when, st)) fire(def, st, e); else if (e.else) fire(def, st, e, e.else); else st.fired[e.id] = st.t;   // podmínka v okamžiku neplatí → nic
          again = true;
        } else if (e.when && e.at_day == null && !e.window_days && !e.after && test(e.when, st)) { fire(def, st, e); again = true; }
        if (st.ended) return;
      }
    }
  }
  function complete(def, st, p) { CTX.st = st;
    if (p.id.startsWith('req:')) { (st.revealed = st.revealed || {})[p.id.slice(4)] = st.t; st.log.push({ t: st.t, kind: 'act', text: (p.async ? 'Dokončeno: ' : '') + p.text }); return; }
    const a = (def.actions || []).find(x => x.id === p.id); if (!a) return;
    if (a.choice) { const o = a.choice.options.find(x => x.id === p.payload?.choice); if (o) effects(def, st, o); }
    if (!a.repeat || st.done[a.id] == null) st.done[a.id] = st.t;
    st.log.push({ t: st.t, kind: 'act', text: (p.async ? 'Dokončeno: ' : '') + p.text });
    effects(def, st, a);
    if (!st.ended) feedback(def, st, a);
    if (a.review && !st.ended) submitReview(def, st, a, p.payload);
    if (a.end || (a.choice && a.choice.options.find(x => x.id === p.payload?.choice)?.end)) { st.ended = true; st.phase = 'end'; st.log.push({ t: st.t, kind: 'end', text: 'Případ uzavřen.' }); }
  }

  // ---------- průběh ----------
  function start(def, seed) { CTX.def = def;
    const st = { v: 2, t: 0, phase: 'run', prep_ms: 0, seed: (seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0, sched: {}, pending: [], started: {},
      vars: {}, done: {}, fired: {}, inbox: [], log: [], ended: false, stage: def.stages?.[0]?.id || null, cast: {}, wset: {}, det: {}, revealed: {} };
    castRoles(def, st);
    (def.indicators || []).forEach(i => { if (i.var) st.vars[i.var] = Number(i.start) || 0; });
    rollRandoms(def, st);
    deliver(def, st, def.prep_messages);
    if (live(def) && def.time?.prep_minutes > 0) { st.phase = 'prep'; st.prep_ms = def.time.prep_minutes * 60000; return st; }
    return begin(def, st);
  }
  // náhodné hodnoty scénáře (def.randoms): každý průchod / varianta jiná data; v textech {rnd.id}, v podmínkách proměnná rnd.id
  function rollRandoms(def, st) {
    for (const r of def.randoms || []) {
      if (!r.id || st.vars['rnd.' + r.id] !== undefined) continue;
      const x = rnd(st, 'rnd:' + r.id);
      if (r.type === 'range') { const lo = Number(r.min) || 0, hi = Number(r.max ?? lo), stp = Number(r.step) || 1, n = Math.floor((hi - lo) / stp + 1e-9) + 1;
        st.vars['rnd.' + r.id] = +(lo + Math.min(n - 1, Math.floor(x * n)) * stp).toFixed(6); }
      else { const o = (r.options || []).filter(v => v !== '' && v != null); if (o.length) st.vars['rnd.' + r.id] = o[Math.floor(x * o.length)]; }
    }
  }
  // konec přípravy → začíná krize
  function begin(def, st0) { CTX.def = def; CTX.st = st0 || null;
    const st = st0.phase === 'prep' ? clone(st0) : st0;
    st.phase = 'run'; st.prep_ms = 0;
    deliver(def, st, def.start_messages); settle(def, st);
    return st;
  }
  // posune simulovaný čas o dt hodin (běžící hodiny, ladění)
  function advance(def, st0, dt) { CTX.def = def;
    const st = clone(st0); if (st.ended || st.phase !== 'run' || holding(st)) return st;
    const end = st.t + dt;
    const max = def.max_day != null ? def.max_day * H : Infinity;
    while (st.t < end - 1e-9 && !st.ended) {
      const next = Math.min(end, Math.floor(st.t + 1e-9) + 1, max);     // po hodinách
      st.t = next; settle(def, st); if (holding(st)) break;
      if (st.t >= max && !st.ended) { st.ended = true; st.phase = 'end'; st.log.push({ t: st.t, kind: 'end', text: 'Čas simulace vypršel.' }); }
    }
    return st;
  }
  function actions(def, st) { CTX.def = def; CTX.st = st;
    return (def.actions || []).filter(a => inStage(a, st)).filter(a => !(st.locked || []).includes(a.id)).filter(a => a.repeat || (st.done[a.id] == null && !st.pending.some(p => p.id === a.id)))
      .filter(a => !(live(def) && a.id === (def.time?.wait_action || 'a_wait')))
      .map(a => ({ a, ok: !st.ended && st.phase === 'run' && !holding(st) && test(a.when, st), need: st.phase === 'prep' ? 'Nejdřív se seznamte s podklady.' : holding(st) ? (st.tpause ? 'Vyučující simulaci pozastavil.' : 'Čekáte na vyjádření vyučujícího.') : (a.need || '') }));
  }
  // Provede akci; payload = {choice:id} nebo {form:{pole:hodnota}}. V běžícím čase akce s délkou běží souběžně.
  function act(def, st0, id, payload) { CTX.def = def;
    if (id.startsWith('req:')) return request(def, st0, id.slice(4));
    const a = (def.actions || []).find(x => x.id === id); if (!a) throw new Error('Neznámá akce ' + id);
    let st = clone(st0); if (st.ended) return st;
    if (st.phase !== 'run') throw new Error('Simulace ještě nezačala.');
    if (holding(st)) throw new Error(st.tpause ? 'Vyučující simulaci pozastavil.' : 'Čekáte na vyjádření vyučujícího.');
    if ((st.locked || []).includes(id)) throw new Error('Na tuto akci už je pozdě.');
    if (!inStage(a, st) || !test(a.when, st) || (!a.repeat && (st.done[a.id] != null || st.pending.some(p => p.id === a.id)))) throw new Error('Akce teď není dostupná.');
    let text = a.label;
    if (a.choice) {
      const o = (a.choice.options || []).find(x => x.id === payload?.choice); if (!o) throw new Error('Vyberte jednu z možností.');
      text += ': ' + o.label; st.vars[a.choice.var || a.id] = o.id;
    }
    if (a.form) (a.form.fields || []).forEach(f => { st.vars[`form.${a.id}.${f.id}`] = payload?.form?.[f.id] ?? (f.type === 'checks' ? [] : ''); });
    if (a.pick) { const v = payload?.pick; if (!v) throw new Error('Vyberte subjekt.'); st.vars[a.pick.var || a.id] = v; text += ': ' + (sname(W(), v) || v); }
    if (a.form || a.pick) (st.sent = st.sent || []).push({ id: a.id, t: st.t, payload: payload || null });   // odeslané dokumenty (záložka Odeslané)
    st.started[a.id] = st.started[a.id] ?? st.t;
    const dur = (a.days || 0) * H;
    if (live(def) && dur > 0) {
      st.pending.push({ id: a.id, due: st.t + dur, payload: payload || null, text, async: true });
      st.log.push({ t: st.t, kind: 'start', text: 'Zahájeno: ' + text });
      settle(def, st); return st;
    }
    if (dur > 0) st = advance(def, st, dur);
    if (st.ended) return st;
    complete(def, st, { id: a.id, payload, text });
    settle(def, st);
    return st;
  }
  // vyžádání skrytého údaje: trvá f.days dní (při běžícím čase souběžně), pak se údaj odkryje
  function request(def, st0, k) {
    let st = clone(st0); if (st.ended) return st; CTX.st = st;
    const [role, field] = k.split('.'), f = spisFields(def).find(x => x.role === role && x.id === field);
    if (!f || f.mode !== 'request') throw new Error('Tento údaj nelze vyžádat.');
    if (st.revealed?.[k] != null || st.pending.some(p => p.id === 'req:' + k)) throw new Error('Údaj už je vyžádaný.');
    const fd = fieldDef(def, role, field), lab = `Vyžádat: ${f.label || fd?.label || field}${f.from ? ' (' + f.from + ')' : ''}`, dur = (Number(f.days) || 0) * H;
    if (live(def) && dur > 0) { st.pending.push({ id: 'req:' + k, due: st.t + dur, text: lab, async: true }); st.log.push({ t: st.t, kind: 'start', text: 'Zahájeno: ' + lab }); settle(def, st); return st; }
    if (dur > 0) st = advance(def, st, dur);
    if (st.ended) return st;
    complete(def, st, { id: 'req:' + k, text: lab }); settle(def, st); return st;
  }
  // verdikt vyučujícího k odeslané položce (klíč z st.reviews)
  function verdict(def, st0, key, vid, comment) { CTX.def = def; const st = clone(st0); CTX.st = st;
    if (!verdictApply(def, st, key, vid, comment, 'teacher')) return st; settle(def, st); return st; }
  // ruční událost (pošle vyučující); note = volitelná poznámka studentovi
  // zvláštní zásahy z živého panelu: _msg (jen zpráva), _pause / _resume (vyučující pozastaví a pustí čas i úkony)
  function manual(def, st0, eid, msg) { CTX.def = def; const st = clone(st0); CTX.st = st; if (st.ended) return st;
    const stamp = '@' + Math.round(st.t * 100) + '-' + st.log.length;
    if (eid === '_msg') { if (msg) note(st, '_m:msg' + stamp, { from: 'Vyučující', kind: 'Vyučující', subject: 'Zpráva od vyučujícího', body: msg }); return st; }
    if (eid === '_pause' || eid === '_resume') { st.tpause = eid === '_pause'; st.log.push({ t: st.t, kind: 'teacher', text: st.tpause ? 'Vyučující simulaci pozastavil.' : 'Vyučující simulaci znovu spustil.' });
      if (msg) note(st, '_m:p' + stamp, { from: 'Vyučující', kind: 'Vyučující', subject: 'Zpráva od vyučujícího', body: msg }); return st; }
    const e = (def.events || []).find(x => x.id === eid && x.manual); if (!e) return st;
    st.log.push({ t: st.t, kind: 'teacher', text: 'Zásah vyučujícího: ' + (e.label || e.id) });
    if (msg) note(st, '_m:' + eid + '@' + Math.round(st.t * 100), { from: 'Vyučující', kind: 'Vyučující', subject: 'Zpráva od vyučujícího', body: msg });
    fire(def, st, e); settle(def, st); return st; }
  const waiting = st => Object.entries(st.reviews || {}).filter(([, r]) => r.status === 'wait').map(([key, r]) => ({ key, ...r }));
  function evaluate(def, st) { CTX.def = def; CTX.st = st;
    const items = (def.rules || []).filter(r => test(r.only_if, st)).map(r => ({ rule: r, ok: test(r.ok, st) }));
    const w = x => x.rule.weight == null ? 1 : Number(x.rule.weight) || 0, tot = items.reduce((a, x) => a + w(x), 0);
    const pct = tot ? Math.round(items.filter(x => x.ok).reduce((a, x) => a + w(x), 0) / tot * 100) : 0;
    const out = (def.outcomes || []).slice().sort((a, b) => b.min - a.min).find(o => pct >= o.min) || null;
    return { items, pct, outcome: out };
  }
  // „Den 3, 14:00“ – podle def.clock („Den {d}“), s hodinou u běžícího času
  // datum simulace (def.start_date = den 0) → 'YYYY-MM-DD'
  function today(def, t) { if (!def.start_date) return null; const x = new Date(def.start_date + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + Math.floor((t || 0) / H + 1e-9)); return x.toISOString().slice(0, 10); }
  function clock(def, t) {
    const d = Math.floor(t / H + 1e-9), h = Math.floor(t - d * H + 1e-9), m = Math.round((t - d * H - h) * 60);
    const dt = today(def, t), base = (def.clock || 'Den {d}').replace('{d}', d) + (dt ? ` · ${+dt.slice(8, 10)}. ${+dt.slice(5, 7)}. ${dt.slice(0, 4)}` : '');
    return live(def) ? `${base}, ${String(h).padStart(2, '0')}:${String(m === 60 ? 0 : m).padStart(2, '0')}` : base;
  }
  // převod stavu z verze 1 (dny) na verzi 2 (hodiny)
  function upgrade(st) {
    if (!st || st.v === 2) return st;
    const x = v => v == null ? v : v * H, o = clone(st);
    o.v = 2; o.t = x(st.day || 0); delete o.day; o.phase = st.ended ? 'end' : 'run'; o.prep_ms = 0; o.seed = o.seed || 1; o.sched = {}; o.pending = []; o.started = {};
    Object.keys(o.done).forEach(k => { o.done[k] = x(o.done[k]); o.started[k] = o.done[k]; });
    Object.keys(o.fired).forEach(k => { o.fired[k] = st.day != null ? x(st.day) : 0; });
    Object.keys(o.vars).filter(k => k.startsWith('day:')).forEach(k => { o.vars['t:' + k.slice(4)] = x(o.vars[k]); delete o.vars[k]; });
    o.inbox = o.inbox.map(m => ({ ...m, t: x(m.day) })); o.log = o.log.map(l => ({ ...l, t: x(l.day) }));
    return o;
  }
  // ---------- kontrola při tvorbě: upozornění (nejsou to chyby) ----------
  function walk(o, fn) { if (!o || typeof o !== 'object') return; fn(o); Object.values(o).forEach(v => walk(v, fn)); }
  function warnings(def) {
    CTX.def = def; const w = [], acts = def.actions || [], evs = def.events || [], stages = def.stages || [];
    const s = JSON.stringify([acts, evs, def.rules, def.end_when]);
    Object.keys(def.messages || {}).forEach(id => { if (!(def.prep_messages || []).includes(id) && !(def.start_messages || []).includes(id) && !s.includes(`"${id}"`)) w.push(`Zpráva „${def.messages[id].subject || id}“ se nikdy nepošle.`); });
    const setF = new Set(), testF = new Set();
    walk([acts, evs], o => { if (o.set && typeof o.set === 'object' && !Array.isArray(o.set)) Object.keys(o.set).forEach(k => setF.add(k)); });
    walk([acts, evs, def.rules, def.end_when, def.outcomes], o => { if (typeof o.flag === 'string') testF.add(o.flag); if (o.within?.from_flag) testF.add(o.within.from_flag); if (o.after?.flag) testF.add(o.after.flag); });
    testF.forEach(f => { if (f && !setF.has(f)) w.push(`Příznak „${f}“ se testuje, ale nic ho nenastavuje.`); });
    setF.forEach(f => { if (!testF.has(f) && !(def.indicators || []).some(i => i.var === f)) w.push(`Příznak „${f}“ se nastavuje, ale nikde se nepoužívá.`); });
    if (!(def.rules || []).length) w.push('Scénář nemá žádná pravidla hodnocení – rozbor bude prázdný.');
    const ends = x => x && (x.end || (x.choice?.options || []).some(o => o.end) || x.else?.end);
    if (!acts.some(ends) && def.max_day == null && !def.end_when && !evs.some(ends)) w.push('Simulace nemá konec (akce „ukončí“, konec v den ani podmínka).');
    if (!(def.start_messages || []).length && !(def.prep_messages || []).length) w.push('Student na začátku nedostane žádnou zprávu.');
    if (def.max_day != null) evs.forEach(e => { const d = e.at_day ?? e.window_days?.[0]; if (d != null && d >= def.max_day) w.push(`Událost „${e.label || e.id}“ je naplánovaná až po konci simulace (den ${d}).`); });
    // fáze: dosažitelnost a východy
    if (stages.length) {
      const gotos = new Set(); walk([acts, evs], o => { if (typeof o.goto === 'string') gotos.add(o.goto); });
      stages.forEach((sg, i) => {
        if (i > 0 && !gotos.has(sg.id)) w.push(`Fáze „${sg.label || sg.id}“ je nedosažitelná – nic do ní nepřepne.`);
        const here = [...acts, ...evs].filter(x => !x.stages?.length || x.stages.includes(sg.id));
        const exits = here.some(x => ends(x) || (x.goto && x.goto !== sg.id) || (x.choice?.options || []).some(o => o.goto && o.goto !== sg.id) || (x.else?.goto && x.else.goto !== sg.id));
        if (!exits && !def.end_when) w.push(`Fáze „${sg.label || sg.id}“ nemá východ (žádná akce ani událost z ní nepřepne ani neukončí)${def.max_day != null ? ' – skončí jen vypršením času' : ''}.`);
        if (!here.some(x => acts.includes(x))) w.push(`Ve fázi „${sg.label || sg.id}“ nemá student žádnou akci.`);
      });
    }
    // role: kandidáti ve snímku světa
    if ((def.roles || []).length && def.world) {
      const st = { seed: 1, cast: {}, log: [], t: 0 };
      (def.roles || []).forEach(r => { if (!r.fixed && !r.from) { castRoles(def, st); const n = candidates(def, st, r).length; if (!n) w.push(`Role „${r.label || r.id}“: v katalogu není žádný vyhovující záznam.`); else if (n === 1) w.push(`Role „${r.label || r.id}“: vyhovuje jen jeden záznam – žádná náhodnost.`); } });
    }
    return w;
  }

  // ---------- zkušební průchody naslepo ----------
  function simulate(def, n, opts = {}) {
    const res = { runs: n, ended: 0, how: { action: 0, event: 0, time: 0, cond: 0, stuck: 0 }, days: [], pct: [], events: {}, actions: {}, stages: {}, outcomes: {}, rules: {}, roles: {}, errors: [] };
    const maxT = (def.max_day ?? opts.max_day ?? 60) * H;
    for (let i = 0; i < n; i++) {
      let r = (i + 1) * 2654435761 >>> 0; const R = () => { r = (r + 0x6D2B79F5) >>> 0; let x = r; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
      try {
        let st = start(def, i + 1); if (st.phase === 'prep') st = begin(def, st);
        Object.entries(st.cast || {}).forEach(([k, v]) => { (res.roles[k] = res.roles[k] || {})[v ?? '—'] = (res.roles[k][v ?? '—'] || 0) + 1; });
        const seenSt = new Set([st.stage]);
        for (let step = 0; step < 300 && !st.ended && st.t < maxT; step++) {
          const wr = waiting(st); if (wr.length) { const r0 = wr[0], V = (def.actions || []).find(x => x.id === r0.action)?.review?.verdicts || [];
            if (V.length) { st = verdict(def, st, r0.key, V[Math.floor(R() * V.length)].id, ''); (res.verdicts = res.verdicts || {})[r0.action + ' → ' + st.reviews[r0.key].verdict] = ((res.verdicts || {})[r0.action + ' → ' + st.reviews[r0.key].verdict] || 0) + 1; continue; } }
          const av = actions(def, st).filter(x => x.ok && !(x.a.repeat && x.a.days > 0 && !x.a.choice && !x.a.form));
          const endA = av.filter(x => x.a.end), other = av.filter(x => !x.a.end);
          if (!av.length || R() < 0.35 || (!other.length && R() < 0.85)) { st = advance(def, st, live(def) ? 6 : 24); seenSt.add(st.stage); continue; }
          // občas vyžádá skrytý údaj nebo určí údaj sám
          const sf = spisFields(def), reqs = sf.filter(f => f.mode === 'request' && st.revealed?.[f.role + '.' + f.id] == null && !st.pending.some(p => p.id === `req:${f.role}.${f.id}`)), dets = sf.filter(f => f.mode === 'student' && !st.det?.[f.role + '.' + f.id]);
          if (reqs.length && R() < 0.15) { const f = reqs[Math.floor(R() * reqs.length)]; st = act(def, st, `req:${f.role}.${f.id}`); continue; }
          if (dets.length && R() < 0.2) { const f = dets[Math.floor(R() * dets.length)], fd = fieldDef(def, f.role, f.id), tr = attr(st, f.role, f.id);
            const v = fd?.type === 'bool' ? R() < 0.5 : fd?.options?.length ? fd.options[Math.floor(R() * fd.options.length)] : fd?.type === 'number' ? (R() < 0.5 ? tr : Number(tr || 0) + 1) : (R() < 0.5 ? tr : 'x');
            st = determine(def, st, f.role, f.id, v); continue; }
          const pick = other.length && (R() > 0.03 || !endA.length) ? other[Math.floor(R() * other.length)] : endA[Math.floor(R() * endA.length)];
          const a = pick.a, pl = {};
          if (a.choice) pl.choice = a.choice.options[Math.floor(R() * a.choice.options.length)]?.id;
          if (a.pick) { const cs = pickCandidates(def, st, a.pick); pl.pick = cs[Math.floor(R() * cs.length)]?.id; if (!pl.pick) continue; }
          if (a.form) { pl.form = {}; (a.form.fields || []).forEach(f => { const os = (f.options || []).map(o => o.id);
            pl.form[f.id] = f.type === 'checks' ? os.filter(() => R() < 0.5) : f.type === 'select' ? os[Math.floor(R() * os.length)] : (R() < 0.5 ? 'text' : ''); }); }
          st = act(def, st, a.id, pl); seenSt.add(st.stage);
          if (st.ended) { res.how[a.end || (a.choice?.options || []).some(o => o.end && o.id === pl.choice) ? 'action' : 'event']++; }
        }
        if (st.ended) { res.ended++; if (st.log.some(l => l.kind === 'end' && /vypršel/.test(l.text))) { res.how.time++; } else if (def.end_when && test(def.end_when, st)) res.how.cond++; }
        else res.how.stuck++;
        res.days.push(st.t / H);
        Object.keys(st.fired).forEach(k => { if (st.sched[k] !== -1) res.events[k] = (res.events[k] || 0) + 1; });
        Object.keys(st.done).forEach(k => { res.actions[k] = (res.actions[k] || 0) + 1; });
        seenSt.forEach(k => { if (k) res.stages[k] = (res.stages[k] || 0) + 1; });
        const ev = evaluate(def, st); res.pct.push(ev.pct); const ol = ev.outcome?.label || '—'; res.outcomes[ol] = (res.outcomes[ol] || 0) + 1;
        ev.items.forEach(x => { const k = x.rule.id || x.rule.label; res.rules[k] = res.rules[k] || { label: x.rule.label, ok: 0, n: 0 }; res.rules[k].n++; if (x.ok) res.rules[k].ok++; });
      } catch (e) { res.errors.push(String(e.message || e)); if (res.errors.length > 5) break; }
    }
    return res;
  }
  const ctxWrap = fn => (def, ...a) => { CTX.def = def; return fn(...a); };
  root.RQSim = { test: (c, st, def) => { if (def) CTX.def = def; CTX.st = st; return test(c, st); }, determine, spisFields, caseOpen: (def, st, c) => { CTX.def = def; CTX.st = st; return caseOpen(def, st, c); }, fieldDef: (def, r, f) => { CTX.def = def; return fieldDef(def, r, f); }, pickCandidates, pickOk: (def, st, pick, id) => { CTX.def = def; CTX.st = st; return pickOk(st, pick, id); }, detOk: (def, st, r, f, v) => { CTX.def = def; CTX.st = st; return detOk(r, f, v); }, validate, warnings, simulate, start, begin, advance, actions, act, evaluate, verdict, manual, waiting, holding: st => holding(st), clock, today, upgrade, live: def => live(def), H,
    text: (def, st, s) => { CTX.def = def; return text(def, st, s); }, attr: (def, st, role, field) => { CTX.def = def; return attr(st, role, field); },
    merged: (world, kind, id) => merged(world, kind, id), candidates: ctxWrap((st, r) => candidates(CTX.def, st, r)), cast: ctxWrap(st => { castRoles(CTX.def, st); return st.cast; }) };
})(typeof window !== 'undefined' ? window : globalThis);
