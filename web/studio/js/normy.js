'use strict';
/* RegulaQuest Studio – technické normy jako vlastní výtah (ne text normy).
   V dialogu „Údaje dokumentu“ u dokumentu druhu „Technická norma“: údaje o normě (označení, ČSN, stav, harmonizace
   k předpisům, kde ji najít), vlastní shrnutí, co v ní najdete, praxe a na co si dát pozor; a rychlé založení osnovy
   kapitol (čísla a krátké názvy). Kapitoly pak obsahují vlastní shrnutí; s předpisy se propojují vazbami
   „Předpoklad shody“ (zpracování přílohy Z normy vlastními slovy). */
window.RQNorms = (function () {
  const H = s => esc(s == null ? '' : String(s));
  const ST = { valid: 'Platná', replaced: 'Nahrazená (přechodné období)', withdrawn: 'Zrušená', draft: 'Návrh / připravovaná' };
  const lines = h => (h || []).map(x => [x.act, x.ref, x.since, x.note].map(v => v || '').join(' | ')).join('\n');
  const parseH = t => String(t || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [act, ref, since, note] = l.split('|').map(x => (x || '').trim()); return { act, ref, since, note }; });

  function metaSection(d) {
    if ((d.document_type || '') !== 'standard') return '';
    const m = d.meta || {}, n = (db.units || []).filter(u => u.document_id === d.id && !u.editor_archived).length;
    const ta = (k, label, ph, rows = 3) => `<label class="form-field"><span>${label}</span><textarea class="textarea" data-nm="${k}" rows="${rows}" placeholder="${H(ph)}">${H(m[k] || '')}</textarea></label>`;
    return `<div class="area-box norm-box" id="docNorm"><strong>Údaje o normě (výtah)</strong>
      <p class="fine">Do aplikace patří jen to, že norma existuje, kde ji najít, a <b>vaše vlastní</b> shrnutí a výklad – ne text normy, tabulky ani obrázky. Krátké citace jen tam, kde záleží na přesném znění, s uvedením zdroje. Ukládá se spolu s tlačítkem „Uložit metadata“.</p>
      <div class="rq-meta-grid"><label class="form-field"><span>Označení</span><input class="input" data-nm="designation" value="${H(m.designation)}" placeholder="EN ISO 14971:2019+A11:2021"></label>
        <label class="form-field"><span>České vydání</span><input class="input" data-nm="csn" value="${H(m.csn)}" placeholder="ČSN EN ISO 14971 ed. 2 (2020)"></label></div>
      <div class="rq-meta-grid"><label class="form-field"><span>Stav</span><select class="select" data-nm="status">${Object.entries(ST).map(([k, l]) => `<option value="${k}"${(m.status || 'valid') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="form-field"><span>Nahrazuje / nahrazena čím</span><input class="input" data-nm="replaced_by" value="${H(m.replaced_by)}"></label></div>
      <label class="form-field"><span>Harmonizace k předpisům – řádek: předpis | prováděcí rozhodnutí v Úř. věstníku | od kdy | poznámka</span><textarea class="textarea" data-nm="harmonised" rows="2" placeholder="MDR | (EU) 2022/757 | 2022-05-11 | s A11:2021">${H(lines(m.harmonised))}</textarea></label>
      <label class="form-field"><span>Kde ji najít (licencovaný přístup)</span><input class="input" data-nm="where" value="${H(m.where)}" placeholder="ČSN online (knihovna ČVUT), iso.org – náhled"></label>
      ${ta('scope', 'O čem norma je – vlastními slovy', 'Proces řízení rizik po celý životní cyklus prostředku…')}
      ${ta('contents', 'Co v ní najdete', 'Plán řízení rizik, analýza, hodnocení, opatření, zbytkové riziko, zpráva…')}
      ${ta('practice', 'Praxe – jak zkoušet / co dělat / jak prokázat', 'Jaké dokumenty vznikají, kdo je dělá, jak to ověřuje NB…', 4)}
      ${ta('pitfalls', 'Na co si dát pozor (typické chyby)', '', 2)}
      <details class="norm-outline"><summary>Rychle založit osnovu kapitol ${n ? `<span class="fine">(dokument už má ${n} částí)</span>` : ''}</summary>
        <p class="fine">Řádek = číslo a <b>krátký</b> název kapitoly (např. „4.1 Proces řízení rizik“). Vnoření se pozná z čísla (4.1 patří pod 4). Text kapitoly (vaše shrnutí) doplníte potom u každé části.</p>
        <textarea class="textarea" id="normOutline" rows="6" placeholder="4 Obecné požadavky&#10;4.1 Proces řízení rizik&#10;4.2 Odpovědnost vedení&#10;5 Analýza rizik"></textarea>
        <button type="button" class="btn tiny accent" id="normOutlineGo">Založit kapitoly</button></details></div>`;
  }
  function collect(box) {
    const m = {}; box.querySelectorAll('[data-nm]').forEach(el => { const k = el.dataset.nm, v = el.value.trim(); if (k === 'harmonised') { const h = parseH(v); if (h.length) m.harmonised = h; } else if (v) m[k] = v; });
    return m;
  }
  function bindMeta(d) {
    const box = document.getElementById('docNorm'); if (!box) return;
    const form = document.getElementById('modalContent');
    form.addEventListener('submit', () => { rpc('rq_update_document', { p_id: d.id, p: { meta: collect(box) } }).catch(e => toast('Údaje o normě se neuložily: ' + e.message, true)); });
    box.querySelector('#normOutlineGo').onclick = async () => {
      const rows = box.querySelector('#normOutline').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^((?:\d+|[A-Z])(?:\.\d+)*)\.?\s+(.+)$/); return m ? { num: m[1], heading: m[2].slice(0, 300) } : null; });
      if (!rows.length || rows.some(r => !r)) { toast('Každý řádek musí začínat číslem kapitoly (např. 4.1 nebo A.2).', true); return; }
      const ids = {}; (db.units || []).filter(u => u.document_id === d.id && !u.editor_archived).forEach(u => { ids[u.label] = u.id; });
      let n = 0;
      for (const r of rows) {
        if (ids[r.num]) continue;
        const par = r.num.includes('.') ? ids[r.num.split('.').slice(0, -1).join('.')] || '' : '';
        try { ids[r.num] = await rpc('rq_new_unit', { p: { document_id: d.id, parent_id: par, kind: /^[A-Z]/.test(r.num) && !r.num.includes('.') ? 'annex' : 'section', label: r.num, heading: r.heading, locator: (/^[A-Z]/.test(r.num) ? 'Příloha ' : 'Kapitola ') + r.num } }); n++; }
        catch (e) { toast(`${r.num}: ${e.message}`, true); break; }
      }
      toast(`Založeno ${n} kapitol.`); await refresh();
    };
  }
  return { metaSection, bindMeta, ST };
})();
