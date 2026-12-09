/* UDISE+ Dashboard — static, no build step. Data: data/udise.json (printed UDISE+ values only). */
'use strict';
let DATA, IND = {}, YEARS, STATES;
const ORDER = ['UP', 'MP', 'BR', 'JH', 'CG', 'RJ', 'IN'];
const SCOL = { UP: '#9B0A14', MP: '#1565C0', BR: '#E07B00', JH: '#2E7D32', CG: '#6A1B9A', RJ: '#00838F', IN: '#8A8A8A' };
const GCOL = { B: '#1F6FB2', G: '#D6336C', T: '#9B0A14' };
const MCOL = { all: '#9B0A14', govt: '#B02A37', aided: '#E07B00', pvt: '#1565C0', oth: '#8A8A8A' };
const charts = {};
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- data helpers
const val = (ind, s, y, l, g, m) => { const v = ind.values[s]?.[y]?.[`${l}|${g}|${m}`]; return v === undefined ? null : v; };
const has = (ind, l, g, m) => ORDER.some(s => YEARS.some(y => val(ind, s, y, l, g, m) !== null));
const levelsFor = (ind, g, m) => Object.keys(ind.levels).filter(l => has(ind, l, g, m));
const gendersFor = (ind, l, m) => Object.keys(ind.genders).filter(g => has(ind, l, g, m));
const mgmtsFor = (ind, l, g) => Object.keys(ind.mgmts).filter(m => has(ind, l, g, m));
function fmt(ind, v) {
  if (v === null || v === undefined) return '—';
  if (ind.unit === 'num') return Math.round(v).toLocaleString('en-IN');
  if (ind.unit === 'ratio') return String(Math.round(v));
  return v.toFixed(1);
}
const unitLabel = ind => ind.unit === '%' ? '%' : ind.unit === 'ratio' ? 'students per teacher' : 'number';
function normalize(p) {
  const ind = IND[p.i] || IND.drop; p.i = ind.id;
  if (!ind.genders[p.g]) p.g = 'T';
  if (!ind.mgmts[p.m]) p.m = 'all';
  if (!ind.levels[p.l] || !has(ind, p.l, p.g, p.m)) {
    if (!has(ind, p.l, p.g, p.m)) { if (has(ind, p.l, 'T', p.m)) p.g = 'T'; else if (has(ind, p.l, p.g, 'all')) p.m = 'all'; }
    if (!has(ind, p.l, p.g, p.m)) { p.g = 'T'; p.m = 'all'; }
    if (!has(ind, p.l, p.g, p.m)) p.l = levelsFor(ind, p.g, p.m)[0];
  }
  if (!YEARS.includes(p.y)) p.y = YEARS[YEARS.length - 1];
  return ind;
}
const sname = s => STATES[s];
const better = (ind, a, b) => ind.lowerBetter === null || ind.lowerBetter === undefined || a === null || b === null || a === b ? null : (ind.lowerBetter ? a < b : a > b);

// ---------- routing
function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  const [page, q] = h.split('?');
  const p = {}; new URLSearchParams(q || '').forEach((v, k) => p[k] = v);
  return { page: page || 'home', p };
}
function go(page, p) {
  const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined && v !== '')).toString();
  location.hash = '#/' + page + (q ? '?' + q : '');
}
window.addEventListener('hashchange', render);

// ---------- charts
function chart(id, cfg) {
  if (charts[id]) charts[id].destroy();
  const el = document.getElementById(id); if (!el) return;
  charts[id] = new Chart(el, cfg);
}
function baseOpts(ind, o = {}) {
  return Object.assign({
    responsive: true, maintainAspectRatio: false, animation: false,
    plugins: {
      legend: { position: 'bottom', labels: { font: { size: 13 }, boxWidth: 14 } },
      tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmt(ind, c.raw)}` } },
      datalabels: { anchor: 'end', align: 'end', offset: 1, font: { size: 11.5, weight: '600' }, color: '#333', formatter: v => v === null ? '' : fmt(ind, v), display: 'auto', clip: false }
    },
    layout: { padding: { top: 22, right: 12 } },
    scales: { x: { grid: { display: false }, ticks: { font: { size: 12.5 } } }, y: { beginAtZero: ind.unit !== '%' || true, grace: '12%', ticks: { callback: v => ind.unit === 'num' ? Number(v).toLocaleString('en-IN') : v } } }
  }, o);
}
const lineDS = (label, data, col) => ({ label, data, borderColor: col, backgroundColor: col, tension: 0, borderWidth: 3, pointRadius: 5, spanGaps: true });
const barDS = (label, data, col) => ({ label, data, backgroundColor: col, borderRadius: 3, maxBarThickness: 48 });

// ---------- shared UI pieces
function selectHTML(id, label, opts, cur) {
  return `<label class="ctl">${esc(label)}<select id="${id}">${opts.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
}
function indicatorOptions(cur) {
  const groups = {};
  DATA.indicators.forEach(d => (groups[d.group] = groups[d.group] || []).push(d));
  return `<label class="ctl">Indicator<select id="c-i">${Object.entries(groups).map(([g, a]) => `<optgroup label="${esc(g)}">${a.map(d => `<option value="${d.id}"${d.id === cur ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
}
function dimControls(ind, p) {
  const L = levelsFor(ind, p.g, p.m).map(l => [l, ind.levels[l]]);
  const G = gendersFor(ind, p.l, p.m).map(g => [g, ind.genders[g]]);
  const Mg = mgmtsFor(ind, p.l, p.g).map(m => [m, ind.mgmts[m]]);
  return selectHTML('c-l', 'Level / class group', L, p.l) +
    (G.length > 1 ? selectHTML('c-g', 'Gender', G, p.g) : '') +
    (Mg.length > 1 ? selectHTML('c-m', 'School management', Mg, p.m) : '') +
    selectHTML('c-y', 'Year', YEARS.map(y => [y, y]), p.y);
}
function bindControls(page, p) {
  ['i', 'l', 'g', 'm', 'y'].forEach(k => {
    const el = document.getElementById('c-' + k);
    if (el) el.onchange = () => { p[k] = el.value; go(page, p); };
  });
}
const sourceLine = ind => `Source: ${esc(ind.source)}, ${esc(ind.table)}. Values as printed.`;
function noteBox(ind) { return ind.note ? `<div class="note">${esc(ind.note)}</div>` : ''; }
function valueTable(ind, p, states) {
  return `<div class="tablewrap"><table class="grid"><tr><th>State</th>${YEARS.map(y => `<th>${y}</th>`).join('')}</tr>` +
    states.map(s => `<tr><td>${esc(sname(s))}</td>${YEARS.map(y => { const v = val(ind, s, y, p.l, p.g, p.m); return `<td class="${v === null ? 'na' : ''}">${fmt(ind, v)}</td>`; }).join('')}</tr>`).join('') + '</table></div>';
}
const titleSel = (ind, p) => `${ind.levels[p.l]}${p.g !== 'T' ? ' · ' + ind.genders[p.g] : ''}${p.m !== 'all' ? ' · ' + ind.mgmts[p.m] : ''}`;

// ================= HOME
// [indicator, level, label, stage tag]  — stage: P = Primary, U = Upper Primary, S = Secondary, H = Higher Secondary, X = all schools / mixed
const GLANCE = [
  ['ger', 'prim', 'GER, Primary (1–5)', 'P'], ['ger', 'upr', 'GER, Upper Primary (6–8)', 'U'], ['ger', 'sec', 'GER, Secondary (9–10)', 'S'], ['ger', 'hs', 'GER, Higher Secondary (11–12)', 'H'],
  ['ner', 'prim', 'NER, Primary (1–5)', 'P'], ['ner', 'upr', 'NER, Upper Primary (6–8)', 'U'], ['ner', 'sec', 'NER, Secondary (9–10)', 'S'], ['ner', 'hs', 'NER, Higher Secondary (11–12)', 'H'],
  ['aner', 'prim', 'ANER, Primary (1–5)', 'P'], ['aner', 'upr', 'ANER, Upper Primary (6–8)', 'U'], ['aner', 'sec', 'ANER, Secondary (9–10)', 'S'],
  ['drop', 'prim', 'Dropout, Primary (1–5)', 'P'], ['drop', 'upr', 'Dropout, Upper Primary (6–8)', 'U'], ['drop', 'sec', 'Dropout, Secondary (9–10)', 'S'],
  ['promo', 'prim', 'Promotion, Primary (1–5)', 'P'], ['promo', 'upr', 'Promotion, Upper Primary (6–8)', 'U'], ['promo', 'sec', 'Promotion, Secondary (9–10)', 'S'],
  ['repet', 'prim', 'Repetition, Primary (1–5)', 'P'], ['repet', 'upr', 'Repetition, Upper Primary (6–8)', 'U'], ['repet', 'sec', 'Repetition, Secondary (9–10)', 'S'],
  ['trans', 't56', 'Transition, Class 5 to 6', 'P'], ['trans', 't89', 'Transition, Class 8 to 9', 'U'], ['trans', 't1011', 'Transition, Class 10 to 11', 'S'],
  ['reten', 'r5', 'Retention, Primary (1 to 5)', 'P'], ['reten', 'r8', 'Retention, Elementary (1 to 8)', 'U'], ['reten', 'r10', 'Retention up to Class 10', 'S'], ['reten', 'r12', 'Retention up to Class 12', 'H'],
  ['ptr', 'prim', 'PTR, Primary', 'P'], ['ptr', 'upr', 'PTR, Upper Primary', 'U'], ['ptr', 'sec', 'PTR, Secondary', 'S'], ['ptr', 'hs', 'PTR, Higher Secondary', 'H'],
  ['trained', 'prim', 'Trained teachers, Primary (%)', 'P'], ['trained', 'upr', 'Trained teachers, Upper Primary (%)', 'U'], ['trained', 'sec', 'Trained teachers, Secondary (%)', 'S'], ['trained', 'hs', 'Trained teachers, Higher Secondary (%)', 'H'],
  ['elec', 'all', 'Schools with electricity (%)', 'X'], ['toilet', 'all', 'Schools with a functional toilet (%)', 'X'], ['girlt', 'all', "Schools with girls' toilet (%)", 'X'], ['boyt', 'all', "Schools with boys' toilet (%)", 'X'],
  ['cwsnt', 'all', 'Schools with CWSN-friendly toilet (%)', 'X'], ['computer', 'all', 'Schools with computers (%)', 'X'], ['pedcomp', 'all', 'Schools with functional computer for teaching (%)', 'X'],
  ['internet', 'all', 'Schools with internet (%)', 'X'], ['diglib', 'all', 'Schools with digital library (%)', 'X'], ['solar', 'all', 'Schools with solar panel (%)', 'X'],
  ['kgarden', 'all', 'Schools with kitchen garden (%)', 'X'], ['scilab', 'all', 'Schools (with Secondary sections) with science lab (%)', 'S'], ['tink', 'all', 'Secondary schools with tinkering lab (%)', 'S']
];
const STAGES = { P: 'Primary', U: 'Upper Primary', S: 'Secondary', H: 'Higher Secondary', X: 'All schools' };
const GF = { grp: '', stg: '', st: ORDER.filter(s => s !== 'IN'), q: '', show: 'all', sel: 'drop|sec' };
function home(p) {
  if (!YEARS.includes(p.y)) p.y = YEARS[YEARS.length - 1];
  const y = p.y;
  const kpi = s => {
    const r = (id, l, lab) => `<div class="l">${lab}<b>${fmt(IND[id], val(IND[id], s, y, l, 'T', 'all'))}${IND[id].unit === '%' ? '%' : ''}</b></div>`;
    return `<div class="kpi${s === 'IN' ? ' india' : ''}" data-s="${s}"><div class="st">${esc(sname(s))}</div>` +
      r('enr', 'all', 'Enrolment') + r('ger', 'sec', 'GER Secondary') + r('drop', 'sec', 'Dropout Secondary') + r('trans', 't1011', 'Transition 10→11') + r('ptr', 'sec', 'PTR Secondary') + '</div>';
  };
  $('#view').innerHTML = `
    <h1>Summary, ${y}</h1>
    <p class="lead">Click a state card or any number to drill down. Use <b>Compare</b> to put any states side by side.</p>
    <div class="controls" style="margin-bottom:14px">${selectHTML('h-y', 'Year', YEARS.map(v => [v, v]), y)}</div>
    <div class="kpis">${ORDER.map(kpi).join('')}</div>
    <div class="card"><h2>Indicators at a glance, ${y}</h2>
      <div class="controls" style="margin-bottom:10px">
        ${selectHTML('g-grp', 'Category', [['', 'All categories'], ...[...new Set(GLANCE.map(r => IND[r[0]].group))].map(g => [g, g])], GF.grp)}
        ${selectHTML('g-stg', 'Level', [['', 'All levels'], ...Object.entries(STAGES)], GF.stg)}
        ${selectHTML('g-show', 'Show rows', [['all', 'All rows'], ['behind', 'Any selected state behind India'], ['better', 'Any selected state better than India']], GF.show)}
        <label class="ctl">Search indicator<input id="g-q" type="search" placeholder="e.g. dropout, toilet" value="${esc(GF.q)}" style="font:inherit;font-size:15px;padding:6px 8px;border:1px solid #ccc;border-radius:6px;min-width:200px"></label>
        <button class="btn ghost" id="g-reset">Reset filters</button>
      </div>
      <div class="ctl" style="margin-bottom:10px">States (India is always shown)<div class="chips">${ORDER.filter(s => s !== 'IN').map(s => `<button class="chip g-chip${GF.st.includes(s) ? ' on' : ''}" data-s="${s}">${esc(sname(s))}</button>`).join('')}</div></div>
      <div class="tablewrap"><table class="grid" id="glance"></table></div>
      <div class="hint" id="g-count"></div>
      <div class="legend"><span class="g">Better than India</span><span class="b">Behind India</span><span>Colour compares the printed state value with the printed India value (for dropout, repetition and PTR, lower is better).</span></div>
    </div>
    <div class="row">
      <div class="card"><h3 id="h1t"></h3><div class="chartbox"><canvas id="h1"></canvas></div><div class="hint">Click a state in the legend to hide or show it.</div></div>
      <div class="card"><h3 id="h2t"></h3><div class="chartbox"><canvas id="h2"></canvas></div><div class="hint">Click a bar to open that state in Explore.</div></div>
    </div>`;
  $('#h-y').onchange = e => go('home', { y: e.target.value });
  document.querySelectorAll('.kpi').forEach(el => el.onclick = () => go('explore', { i: 'ger', l: 'sec', s: el.dataset.s, y }));
  const drawGlance = () => {
    const cols = ORDER.filter(s => s === 'IN' || GF.st.includes(s));
    const q = GF.q.trim().toLowerCase();
    const rows = GLANCE.filter(([id, l, lab, tag]) => {
      const ind = IND[id];
      if (GF.grp && ind.group !== GF.grp) return false;
      if (GF.stg && tag !== GF.stg) return false;
      if (q && !lab.toLowerCase().includes(q) && !ind.name.toLowerCase().includes(q)) return false;
      if (GF.show !== 'all') {
        const iv = val(ind, 'IN', y, l, 'T', 'all');
        const want = GF.show === 'better';
        if (!cols.some(s => s !== 'IN' && better(ind, val(ind, s, y, l, 'T', 'all'), iv) === want)) return false;
      }
      return true;
    });
    $('#glance').innerHTML = `<tr><th>Indicator</th>${cols.map(s => `<th>${esc(sname(s))}</th>`).join('')}</tr>` + (rows.length ? rows.map(([id, l, lab]) => {
      const ind = IND[id], iv = val(ind, 'IN', y, l, 'T', 'all');
      const on = GF.sel === id + '|' + l;
      return `<tr class="${on ? 'selrow' : ''}"><td class="rowlab" data-k="${id}|${l}" title="Show this indicator in the charts below">${on ? '▶ ' : ''}${esc(lab)}</td>` + cols.map(s => {
        const v = val(ind, s, y, l, 'T', 'all'), b = s === 'IN' ? null : better(ind, v, iv);
        return `<td class="click ${b === true ? 'good' : b === false ? 'bad' : v === null ? 'na' : ''}" data-i="${id}" data-l="${l}" data-s="${s}">${fmt(ind, v)}</td>`;
      }).join('') + '</tr>';
    }).join('') : `<tr><td colspan="${cols.length + 1}" style="text-align:center;color:#888">No indicator matches these filters.</td></tr>`);
    if (rows.length && !rows.some(r => r[0] + '|' + r[1] === GF.sel)) { GF.sel = rows[0][0] + '|' + rows[0][1]; return drawGlance(); }
    $('#g-count').textContent = `Showing ${rows.length} of ${GLANCE.length} indicators. Click an indicator name to show it in the charts below; click a number to open it in Explore.`;
    document.querySelectorAll('#glance td.rowlab').forEach(el => el.onclick = () => { GF.sel = el.dataset.k; drawGlance(); });
    drawHomeCharts(cols);
    document.querySelectorAll('#glance td.click').forEach(el => el.onclick = () => go('explore', { i: el.dataset.i, l: el.dataset.l, s: el.dataset.s === 'IN' ? 'UP' : el.dataset.s, y }));
  };
  $('#g-grp').onchange = e => { GF.grp = e.target.value; drawGlance(); };
  $('#g-stg').onchange = e => { GF.stg = e.target.value; drawGlance(); };
  $('#g-show').onchange = e => { GF.show = e.target.value; drawGlance(); };
  $('#g-q').oninput = e => { GF.q = e.target.value; drawGlance(); };
  document.querySelectorAll('.g-chip').forEach(el => el.onclick = () => {
    const s = el.dataset.s;
    if (GF.st.includes(s)) { if (GF.st.length === 1) return; GF.st = GF.st.filter(x => x !== s); } else GF.st = ORDER.filter(x => x === s || GF.st.includes(x));
    el.classList.toggle('on', GF.st.includes(s)); drawGlance();
  });
  $('#g-reset').onclick = () => { Object.assign(GF, { grp: '', stg: '', st: ORDER.filter(s => s !== 'IN'), q: '', show: 'all' }); home(p); };
  drawGlance();
  function drawHomeCharts(cols) {
    const [id, l] = GF.sel.split('|'), ind = IND[id];
    const row = GLANCE.find(r => r[0] === id && r[1] === l), lab = row ? row[2] : ind.name;
    const st = ind.unit === 'num' ? cols.filter(s => s !== 'IN') : cols;
    $('#h1t').textContent = `${lab}: four-year trend`;
    $('#h2t').textContent = `${lab}, ${y}`;
    chart('h1', { type: 'line', data: { labels: YEARS, datasets: st.map(s => Object.assign(lineDS(sname(s), YEARS.map(yy => val(ind, s, yy, l, 'T', 'all')), SCOL[s]), s === 'IN' ? { borderDash: [6, 4] } : {})) },
      options: baseOpts(ind, { plugins: Object.assign(baseOpts(ind).plugins, { datalabels: { display: false } }), scales: { x: { grid: { display: false } }, y: { grace: '12%', ticks: { callback: v => ind.unit === 'num' ? Number(v).toLocaleString('en-IN') : v } } } }) });
    chart('h2', { type: 'bar', data: { labels: st.map(sname), datasets: [barDS(lab, st.map(s => val(ind, s, y, l, 'T', 'all')), st.map(s => SCOL[s]))] },
      options: baseOpts(ind, { plugins: Object.assign(baseOpts(ind).plugins, { legend: { display: false } }), onClick: (e, el) => { if (el.length) { const s = st[el[0].index]; go('explore', { i: id, l, s: s === 'IN' ? 'UP' : s, y }); } } }) });
  }
}

// ================= EXPLORE
function explore(p) {
  const ind = normalize(p);
  if (!STATES[p.s] || p.s === 'IN') p.s = 'UP';
  const s = p.s, y = p.y;
  const groups = {};
  DATA.indicators.forEach(d => (groups[d.group] = groups[d.group] || []).push(d));
  const side = Object.entries(groups).map(([g, a]) => `<div class="grp">${esc(g)}</div>` + a.map(d => `<a href="#/explore?i=${d.id}&s=${s}&y=${y}" class="${d.id === ind.id ? 'on' : ''}">${esc(d.name)}</a>`).join('')).join('');
  const levels = levelsFor(ind, p.g, p.m);
  const gB = levels.filter(l => val(ind, s, y, l, 'B', p.m) !== null || val(ind, s, y, l, 'G', p.m) !== null);
  const mg = mgmtsFor(ind, p.l, p.g).filter(m => m !== 'all');
  $('#view').innerHTML = `<div class="layout"><aside class="side">${side}</aside><section>
    <div class="crumb"><b>${esc(ind.name)}</b> › ${esc(titleSel(ind, p))} › <b>${esc(sname(s))}</b> › ${y}</div>
    <div class="card"><div class="controls">${dimControls(ind, p)}${selectHTML('c-s', 'State', ORDER.filter(x => x !== 'IN').map(x => [x, sname(x)]), s)}
      <button class="btn ghost" id="to-compare">Compare states →</button></div></div>
    <div class="row">
      <div class="card"><h3>All states, ${y} — ${esc(titleSel(ind, p))}</h3><div class="chartbox"><canvas id="e1"></canvas></div><div class="hint">Click a bar to drill into that state. Unit: ${unitLabel(ind)}.${ind.unit === 'num' ? ' India is left out of number charts (its scale hides the states); India values are in the table below.' : ''}</div></div>
      <div class="card"><h3>${esc(sname(s))}${ind.unit === 'num' ? '' : ' vs India'}: four-year trend</h3><div class="chartbox"><canvas id="e2"></canvas></div></div>
    </div>
    <div class="row">
      ${levels.length > 1 ? `<div class="card"><h3>${esc(sname(s))} by level, ${y}${p.g !== 'T' ? ' · ' + esc(ind.genders[p.g]) : ''}${p.m !== 'all' ? ' · ' + esc(ind.mgmts[p.m]) : ''}</h3><div class="chartbox"><canvas id="e3"></canvas></div><div class="hint">Click a level to select it.</div></div>` : ''}
      ${gB.length ? `<div class="card"><h3>${esc(sname(s))}: ${esc(ind.genders.B)} vs ${esc(ind.genders.G)}, ${y}</h3><div class="chartbox"><canvas id="e4"></canvas></div></div>` : ''}
      ${mg.length ? `<div class="card"><h3>${esc(sname(s))} by school management, ${y} — ${esc(ind.levels[p.l])}</h3><div class="chartbox"><canvas id="e5"></canvas></div><div class="hint">Click a bar to filter by that management.</div></div>` : ''}
    </div>
    <div class="card"><h3>Values — ${esc(titleSel(ind, p))}</h3>${valueTable(ind, p, ORDER)}<div class="hint">${sourceLine(ind)}</div>${noteBox(ind)}</div>
  </section></div>`;
  bindControls('explore', p);
  $('#c-s').onchange = e => { p.s = e.target.value; go('explore', p); };
  $('#to-compare').onclick = () => go('compare', { i: p.i, l: p.l, g: p.g, m: p.m, y, s: [s, 'IN'].join(',') });
  // e1 all states
  const E1 = ind.unit === 'num' ? ORDER.filter(x => x !== 'IN') : ORDER;
  chart('e1', { type: 'bar', data: { labels: E1.map(sname), datasets: [barDS(ind.name, E1.map(x => val(ind, x, y, p.l, p.g, p.m)), E1.map(x => x === s ? SCOL[x] : (x === 'IN' ? '#8A8A8A' : SCOL[x] + '66')))] },
    options: baseOpts(ind, { plugins: Object.assign(baseOpts(ind).plugins, { legend: { display: false } }), onClick: (e, el) => { if (el.length && E1[el[0].index] !== 'IN') { p.s = E1[el[0].index]; go('explore', p); } } }) });
  // e2 trend
  const T2 = [lineDS(sname(s), YEARS.map(yy => val(ind, s, yy, p.l, p.g, p.m)), SCOL[s])];
  if (ind.unit !== 'num') T2.push(Object.assign(lineDS('India', YEARS.map(yy => val(ind, 'IN', yy, p.l, p.g, p.m)), SCOL.IN), { borderDash: [6, 4] }));
  chart('e2', { type: 'line', data: { labels: YEARS, datasets: T2 },
    options: baseOpts(ind, { scales: { x: { grid: { display: false } }, y: { grace: '15%', ticks: { callback: v => ind.unit === 'num' ? Number(v).toLocaleString('en-IN') : v } } } }) });
  // e3 by level
  const D3 = [barDS(sname(s), levels.map(l => val(ind, s, y, l, p.g, p.m)), SCOL[s])];
  if (ind.unit !== 'num') D3.push(barDS('India', levels.map(l => val(ind, 'IN', y, l, p.g, p.m)), SCOL.IN));
  if (levels.length > 1) chart('e3', { type: 'bar', data: { labels: levels.map(l => ind.levels[l]), datasets: D3 },
    options: baseOpts(ind, { onClick: (e, el) => { if (el.length) { p.l = levels[el[0].index]; go('explore', p); } } }) });
  if (gB.length) chart('e4', { type: 'bar', data: { labels: gB.map(l => ind.levels[l]), datasets: ['B', 'G'].map(g => barDS(ind.genders[g], gB.map(l => val(ind, s, y, l, g, p.m)), GCOL[g])) }, options: baseOpts(ind) });
  const D5 = [barDS(sname(s), mg.map(m => val(ind, s, y, p.l, p.g, m)), mg.map(m => MCOL[m]))];
  if (ind.unit !== 'num') D5.push(barDS('India', mg.map(m => val(ind, 'IN', y, p.l, p.g, m)), '#C8C8C8'));
  if (mg.length) chart('e5', { type: 'bar', data: { labels: mg.map(m => ind.mgmts[m]), datasets: D5 },
    options: baseOpts(ind, { onClick: (e, el) => { if (el.length) { p.m = mg[el[0].index]; go('explore', p); } } }) });
}

// ================= COMPARE
function compare(p) {
  const ind = normalize(p);
  let sel = (p.s || 'UP,MP,IN').split(',').filter(x => STATES[x]);
  if (!sel.length) sel = ['UP', 'IN'];
  sel = ORDER.filter(x => sel.includes(x));
  p.s = sel.join(',');
  const y = p.y;
  const levels = levelsFor(ind, p.g, p.m);
  const hasBG = ['B', 'G'].every(g => sel.some(s => val(ind, s, y, p.l, g, p.m) !== null));
  const mg = mgmtsFor(ind, p.l, p.g).filter(m => m !== 'all');
  $('#view').innerHTML = `
    <h1>Compare states</h1>
    <p class="lead">Pick two or more states, then an indicator. Go down by level, boys/girls and school management wherever the reports give that split.</p>
    <div class="card">
      <div class="ctl" style="margin-bottom:10px">States<div class="chips">${ORDER.map(s => `<button class="chip${s === 'IN' ? ' in' : ''}${sel.includes(s) ? ' on' : ''}" data-s="${s}">${esc(sname(s))}</button>`).join('')}</div></div>
      <div class="controls">${indicatorOptions(ind.id)}${dimControls(ind, p)}<button class="btn" id="copy">Copy link to this view</button></div>
    </div>
    <div class="crumb"><b>${esc(ind.name)}</b> › ${esc(titleSel(ind, p))} › ${sel.map(sname).map(esc).join(' vs ')}</div>
    <div class="row">
      <div class="card"><h3>Four-year trend</h3><div class="chartbox"><canvas id="k1"></canvas></div></div>
      <div class="card"><h3>${y}</h3><div class="chartbox"><canvas id="k2"></canvas></div></div>
    </div>
    <div class="row">
      ${levels.length > 1 ? `<div class="card"><h3>By level, ${y}</h3><div class="chartbox"><canvas id="k3"></canvas></div><div class="hint">Click a level to select it.</div></div>` : ''}
      ${hasBG ? `<div class="card"><h3>${esc(ind.genders.B)} vs ${esc(ind.genders.G)}, ${y} — ${esc(ind.levels[p.l])}</h3><div class="chartbox"><canvas id="k4"></canvas></div></div>` : ''}
      ${mg.length ? `<div class="card"><h3>By school management, ${y} — ${esc(ind.levels[p.l])}</h3><div class="chartbox"><canvas id="k5"></canvas></div><div class="hint">Click a bar to filter by that management.</div></div>` : ''}
    </div>
    <div class="card"><h3>Values — ${esc(titleSel(ind, p))}</h3>${valueTable(ind, p, sel)}<div class="hint">${sourceLine(ind)}</div>${noteBox(ind)}</div>`;
  bindControls('compare', p);
  document.querySelectorAll('.chip').forEach(el => el.onclick = () => {
    const s = el.dataset.s; const n = sel.includes(s) ? sel.filter(x => x !== s) : sel.concat(s);
    if (!n.length) return; p.s = n.join(','); go('compare', p);
  });
  $('#copy').onclick = () => { navigator.clipboard?.writeText(location.href); toast('Link copied'); };
  const ds = (s, data) => Object.assign(lineDS(sname(s), data, SCOL[s]), s === 'IN' ? { borderDash: [6, 4] } : {});
  chart('k1', { type: 'line', data: { labels: YEARS, datasets: sel.map(s => ds(s, YEARS.map(yy => val(ind, s, yy, p.l, p.g, p.m)))) },
    options: baseOpts(ind, { scales: { x: { grid: { display: false } }, y: { grace: '15%', ticks: { callback: v => ind.unit === 'num' ? Number(v).toLocaleString('en-IN') : v } } } }) });
  chart('k2', { type: 'bar', data: { labels: sel.map(sname), datasets: [barDS(ind.name, sel.map(s => val(ind, s, y, p.l, p.g, p.m)), sel.map(s => SCOL[s]))] },
    options: baseOpts(ind, { plugins: Object.assign(baseOpts(ind).plugins, { legend: { display: false } }) }) });
  if (levels.length > 1) chart('k3', { type: 'bar', data: { labels: levels.map(l => ind.levels[l]), datasets: sel.map(s => barDS(sname(s), levels.map(l => val(ind, s, y, l, p.g, p.m)), SCOL[s])) },
    options: baseOpts(ind, { onClick: (e, el) => { if (el.length) { p.l = levels[el[0].index]; go('compare', p); } } }) });
  if (hasBG) chart('k4', { type: 'bar', data: { labels: sel.map(sname), datasets: ['B', 'G'].map(g => barDS(ind.genders[g], sel.map(s => val(ind, s, y, p.l, g, p.m)), GCOL[g])) }, options: baseOpts(ind) });
  if (mg.length) chart('k5', { type: 'bar', data: { labels: mg.map(m => ind.mgmts[m]), datasets: sel.map(s => barDS(sname(s), mg.map(m => val(ind, s, y, p.l, p.g, m)), SCOL[s])) },
    options: baseOpts(ind, { onClick: (e, el) => { if (el.length) { p.m = mg[el[0].index]; go('compare', p); } } }) });
}

// ================= ABOUT
function about() {
  const m = DATA.meta;
  const rows = DATA.indicators.map(d => {
    const dims = [Object.keys(d.levels).length > 1 ? 'level' : '', Object.keys(d.genders).length > 1 ? 'gender' : '', Object.keys(d.mgmts).length > 1 ? 'management' : ''].filter(Boolean).join(', ');
    return `<tr><td>${esc(d.name)}</td><td style="text-align:left">${esc(d.group)}</td><td style="text-align:left">${esc(dims || '—')}</td><td style="text-align:left">${esc(d.source.replace('UDISE+ report, ', ''))}, ${esc(d.table)}</td></tr>`;
  }).join('');
  $('#view').innerHTML = `<h1>About &amp; Sources</h1>
    <div class="card"><h2>Source</h2><p>${esc(m.source)}</p><ul>${m.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
      <p><a class="btn" style="text-decoration:none" href="data/udise_values.csv" download>Download all values (CSV)</a></p></div>
    <div class="card"><h2>Indicators and available drill-downs</h2><p class="lead">Class-wise detail goes down to the level or NEP stage printed in the reports (for example Primary 1–5, Secondary 9–10, Middle 6–8). The reports do not print single-class values. Dropout, GER and other rates are not printed by school management.</p>
      <div class="tablewrap"><table class="grid"><tr><th>Indicator</th><th>Group</th><th>Drill-down</th><th>Report and table</th></tr>${rows}</table></div></div>`;
}

function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1600); }

function render() {
  const { page, p } = parse();
  Object.values(charts).forEach(c => c.destroy()); for (const k in charts) delete charts[k];
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === page));
  ({ home, explore, compare, about }[page] || home)(p);
  window.scrollTo(0, 0);
}

fetch('data/udise.json').then(r => r.json()).then(j => {
  DATA = j; YEARS = j.meta.years; STATES = j.meta.states;
  j.indicators.forEach(d => IND[d.id] = d);
  Chart.register(ChartDataLabels);
  Chart.defaults.font.family = 'Calibri, Carlito, "Segoe UI", Arial, sans-serif';
  $('#foot').textContent = 'Data: ' + j.meta.source + ' All values as printed.';
  render();
}).catch(e => { $('#view').innerHTML = '<div class="loading">Could not load data: ' + esc(e.message) + '</div>'; });
