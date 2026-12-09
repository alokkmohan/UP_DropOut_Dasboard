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
const RATE10 = ['ger', 'ger_sc', 'ner', 'aner', 'drop', 'promo', 'repet', 'trans', 'reten', 'ptr'];
function sourceLine(ind) {
  let t = `Source: ${esc(ind.source)}, ${esc(ind.table)}. Values as printed.`;
  if (ind.source.includes('NEP')) t += '<br><b>NEP 5+3+3+4 stages:</b> Foundational (pre-primary to Class 2), Preparatory (Classes 3–5), Middle (Classes 6–8), Secondary (Classes 9–12). The NEP Secondary stage (9–12) = 10+2 Secondary (9–10) + Higher Secondary (11–12); compare it only with other NEP-stage figures.';
  else if (RATE10.includes(ind.id)) t += '<br><b>10+2 levels:</b> Primary (Classes 1–5), Upper Primary (6–8), Secondary (9–10), Higher Secondary (11–12). For Classes 9–12 together, see the NEP-stage indicator.';
  return t;
}
function noteBox(ind) { return ind.note ? `<div class="note">${esc(ind.note)}</div>` : ''; }
function valueTable(ind, p, states) {
  return `<div class="tablewrap"><table class="grid"><tr><th>State</th>${YEARS.map(y => `<th>${y}</th>`).join('')}</tr>` +
    states.map(s => `<tr><td>${esc(sname(s))}</td>${YEARS.map(y => { const v = val(ind, s, y, p.l, p.g, p.m); return `<td class="${v === null ? 'na' : ''}">${fmt(ind, v)}</td>`; }).join('')}</tr>`).join('') + '</table></div>';
}
const titleSel = (ind, p) => `${ind.levels[p.l]}${p.g !== 'T' ? ' · ' + ind.genders[p.g] : ''}${p.m !== 'all' ? ' · ' + ind.mgmts[p.m] : ''}`;

// ================= HOME
const GLANCE = [
  ['ger', 'prim', 'GER, Primary (1–5)'], ['ger', 'upr', 'GER, Upper Primary (6–8)'], ['ger', 'sec', 'GER, Secondary (9–10)'], ['ger', 'hs', 'GER, Higher Secondary (11–12)'],
  ['ner', 'sec', 'NER, Secondary (9–10)'],
  ['drop', 'prim', 'Dropout, Primary (1–5)'], ['drop', 'upr', 'Dropout, Upper Primary (6–8)'], ['drop', 'sec', 'Dropout, Secondary (9–10)'],
  ['trans', 't56', 'Transition, Class 5 to 6'], ['trans', 't89', 'Transition, Class 8 to 9'], ['trans', 't1011', 'Transition, Class 10 to 11'],
  ['reten', 'r12', 'Retention up to Class 12'],
  ['ptr', 'prim', 'PTR, Primary'], ['ptr', 'sec', 'PTR, Secondary'],
  ['trained', 'sec', 'Trained teachers, Secondary (%)'],
  ['elec', 'all', 'Schools with electricity (%)'], ['girlt', 'all', "Schools with girls' toilet (%)"], ['computer', 'all', 'Schools with computers (%)'], ['internet', 'all', 'Schools with internet (%)']
];
function home(p) {
  if (!YEARS.includes(p.y)) p.y = YEARS[YEARS.length - 1];
  const y = p.y;
  const k = (id, l, g = 'T', m = 'all') => val(IND[id], null, y, l, g, m);
  const kpi = s => {
    const r = (id, l, lab) => `<div class="l">${lab}<b>${fmt(IND[id], val(IND[id], s, y, l, 'T', 'all'))}${IND[id].unit === '%' ? '%' : ''}</b></div>`;
    return `<div class="kpi${s === 'IN' ? ' india' : ''}" data-s="${s}"><div class="st">${esc(sname(s))}</div>` +
      r('enr', 'all', 'Enrolment') + r('ger', 'sec', 'GER Secondary') + r('drop', 'sec', 'Dropout Secondary') + r('trans', 't1011', 'Transition 10→11') + r('ptr', 'sec', 'PTR Secondary') + '</div>';
  };
  const rows = GLANCE.filter(([id, l]) => !p.gi || p.gi === id + '|' + l).map(([id, l, lab]) => {
    const ind = IND[id], iv = val(ind, 'IN', y, l, 'T', 'all');
    return `<tr><td>${esc(lab)}</td>` + ORDER.map(s => {
      const v = val(ind, s, y, l, 'T', 'all'), b = s === 'IN' ? null : better(ind, v, iv);
      return `<td class="click ${b === true ? 'good' : b === false ? 'bad' : v === null ? 'na' : ''}" data-i="${id}" data-l="${l}" data-s="${s}">${fmt(ind, v)}</td>`;
    }).join('') + '</tr>';
  }).join('');
  const pick = k => { const r = GLANCE.find(g => g[0] + '|' + g[1] === k); return r ? { id: r[0], l: r[1], lab: r[2] } : null; };
  const C1 = pick(p.gi) || { id: 'drop', l: 'sec', lab: 'Dropout rate, Secondary (9–10)' };
  const C2 = pick(p.gi) || { id: 'ger', l: 'sec', lab: 'GER, Secondary (9–10)' };
  $('#view').innerHTML = `
    <h1>Summary, ${y}</h1>
    <p class="lead">Click a state card or any number to drill down. Use <b>Compare</b> to put any states side by side.</p>
    <div class="controls" style="margin-bottom:14px">${selectHTML('h-y', 'Year', YEARS.map(v => [v, v]), y)}</div>
    <div class="kpis">${ORDER.map(kpi).join('')}</div>
    <div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:10px"><h2 style="margin:0">Indicators at a glance, ${y}</h2>
      ${selectHTML('g-ind', 'Indicator', [['', 'All indicators'], ...GLANCE.map(([id, l, lab]) => [id + '|' + l, lab])], p.gi || '')}</div>
      <div class="tablewrap"><table class="grid"><tr><th>Indicator</th>${ORDER.map(s => `<th>${esc(sname(s))}</th>`).join('')}</tr>${rows}</table></div>
      <div class="legend"><span class="g">Better than India</span><span class="b">Behind India</span><span>Colour compares the printed state value with the printed India value (for dropout and PTR, lower is better).</span></div>
    </div>
    <div class="row">
      <div class="card"><h3>${esc(C1.lab)}: four-year trend</h3><div class="chartbox"><canvas id="h1"></canvas></div><div class="hint">Click a state in the legend to hide or show it.</div></div>
      <div class="card"><h3>${esc(C2.lab)}, ${y}</h3><div class="chartbox"><canvas id="h2"></canvas></div><div class="hint">Click a bar to open that state.</div></div>
    </div>`;
  $('#h-y').onchange = e => go('home', { y: e.target.value, gi: p.gi });
  $('#g-ind').onchange = e => go('home', { y, gi: e.target.value });
  document.querySelectorAll('.kpi').forEach(el => el.onclick = () => go('explore', { i: 'ger', l: 'sec', s: el.dataset.s, y }));
  document.querySelectorAll('td.click').forEach(el => el.onclick = () => go('explore', { i: el.dataset.i, l: el.dataset.l, s: el.dataset.s === 'IN' ? 'UP' : el.dataset.s, y }));
  const dr = IND[C1.id], ge = IND[C2.id];
  const L1 = dr.unit === 'num' ? ORDER.filter(s => s !== 'IN') : ORDER, L2 = ge.unit === 'num' ? ORDER.filter(s => s !== 'IN') : ORDER;
  chart('h1', { type: 'line', data: { labels: YEARS, datasets: L1.map(s => Object.assign(lineDS(sname(s), YEARS.map(yy => val(dr, s, yy, C1.l, 'T', 'all')), SCOL[s]), s === 'IN' ? { borderDash: [6, 4] } : {})) },
    options: baseOpts(dr, { plugins: Object.assign(baseOpts(dr).plugins, { datalabels: { display: false } }) }) });
  chart('h2', { type: 'bar', data: { labels: L2.map(sname), datasets: [barDS(C2.lab, L2.map(s => val(ge, s, y, C2.l, 'T', 'all')), L2.map(s => SCOL[s]))] },
    options: baseOpts(ge, { plugins: Object.assign(baseOpts(ge).plugins, { legend: { display: false } }), onClick: (e, el) => { if (el.length) { const s = L2[el[0].index]; go('explore', { i: C2.id, l: C2.l, s: s === 'IN' ? 'UP' : s, y }); } } }) });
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


// ================= GIRLS' EDUCATION
// [indicator, level, label, gender key for girls, gender key for boys]
const GIRLS = [
  ['enr', 'prim', 'Enrolment, Primary (Classes 1–5)'], ['enr', 'upr', 'Enrolment, Upper Primary (Classes 6–8)'],
  ['enr', 'sec', 'Enrolment, Secondary (Classes 9–10)'], ['enr', 'hs', 'Enrolment, Higher Secondary (Classes 11–12)'],
  ['ger', 'prim', 'GER, Primary (Classes 1–5)'], ['ger', 'upr', 'GER, Upper Primary (Classes 6–8)'], ['ger', 'sec', 'GER, Secondary (Classes 9–10)'], ['ger', 'hs', 'GER, Higher Secondary (Classes 11–12)'],
  ['n_ger', 'nsec', 'GER, NEP Secondary stage (Classes 9–12)'],
  ['ner', 'sec', 'NER, Secondary (Classes 9–10)'], ['ner', 'hs', 'NER, Higher Secondary (Classes 11–12)'],
  ['drop', 'prim', 'Dropout, Primary (Classes 1–5)'], ['drop', 'upr', 'Dropout, Upper Primary (Classes 6–8)'], ['drop', 'sec', 'Dropout, Secondary (Classes 9–10)'],
  ['n_drop', 'nsec', 'Dropout, NEP Secondary stage (Classes 9–12)'],
  ['promo', 'sec', 'Promotion, Secondary (Classes 9–10)'],
  ['trans', 't56', 'Transition, Class 5 to 6'], ['trans', 't89', 'Transition, Class 8 to 9'], ['trans', 't1011', 'Transition, Class 10 to 11'],
  ['reten', 'r8', 'Retention, Classes 1 to 8'], ['reten', 'r10', 'Retention up to Class 10'], ['reten', 'r12', 'Retention up to Class 12'],
  ['ger_sc', 'sec', 'GER of SC students, Secondary (Classes 9–10)'],
  ['cwsn', 'all', 'CWSN enrolment, all levels'],
  ['tch', 'all', 'Teachers, all levels (Female vs Male)'],
  ['girlt', 'all', "Schools with functional girls' toilet (%)", 'T', null]
].map(([id, l, lab, g = 'G', b = 'B']) => ({ id, l, lab, g, b, k: id + '|' + l }));
function girls(p) {
  if (!STATES[p.s]) p.s = 'UP';
  if (!YEARS.includes(p.y)) p.y = YEARS[YEARS.length - 1];
  if (!GIRLS.some(r => r.k === p.k)) p.k = 'drop|sec';
  const s = p.s, y = p.y, Y0 = YEARS[0], R = GIRLS.find(r => r.k === p.k), ind = IND[R.id];
  const gv = (r, st, yy) => val(IND[r.id], st, yy, r.l, r.g, 'all');
  const bv = (r, st, yy) => r.b ? val(IND[r.id], st, yy, r.l, r.b, 'all') : null;
  const pct = r => IND[r.id].unit === '%' ? '%' : '';
  const cmpCls = (r, a, b) => { const x = better(IND[r.id], a, b); return x === true ? 'good' : x === false ? 'bad' : ''; };
  const trendCell = r => {
    const a = gv(r, s, Y0), b = gv(r, s, YEARS[YEARS.length - 1]);
    if (a === null || b === null) return '<td class="na">—</td>';
    const up = b > a, same = b === a, ind = IND[r.id];
    const arrow = same ? '→' : up ? '▲' : '▼';
    const cls = ind.lowerBetter === null || ind.lowerBetter === undefined || same ? '' : ((ind.lowerBetter ? !up : up) ? 'good' : 'bad');
    return `<td class="${cls}" style="text-align:center">${arrow} ${same ? 'Same' : up ? 'Rose' : 'Fell'}</td>`;
  };
  const rows = GIRLS.map(r => {
    const g = gv(r, s, y), b = bv(r, s, y), ig = gv(r, 'IN', y);
    return `<tr class="${r.k === p.k ? 'selrow' : ''}"><td class="rowlab" data-k="${r.k}">${r.k === p.k ? '▶ ' : ''}${esc(r.lab)}</td>` +
      YEARS.map(yy => `<td>${fmt(IND[r.id], gv(r, s, yy))}</td>`).join('') +
      `<td style="color:#555">${r.b ? fmt(IND[r.id], b) : '—'}</td>` +
      `<td class="${r.b ? cmpCls(r, g, b) : ''}" style="text-align:center">${r.b && g !== null && b !== null ? (better(IND[r.id], g, b) === null ? (g === b ? 'Equal' : (g > b ? (r.id === 'tch' ? 'More female' : 'More girls') : (r.id === 'tch' ? 'Fewer female' : 'Fewer girls'))) : better(IND[r.id], g, b) ? 'Girls better' : 'Girls behind') : '—'}</td>` +
      (s === 'IN' ? '' : `<td class="${cmpCls(r, g, ig)}">${fmt(IND[r.id], ig)}</td>`) + trendCell(r) + '</tr>';
  }).join('');
  const bl = (r) => r.id === 'tch' ? 'Male' : 'Boys';
  $('#view').innerHTML = `
    <h1>Girls' Education</h1>
    <p class="lead">Every girls' indicator printed in the UDISE+ reports, for one state at a time, with boys and India alongside. Click an indicator name to chart it.</p>
    <div class="card"><div class="controls">
      ${selectHTML('gs-s', 'State', ORDER.map(x => [x, sname(x)]), s)}
      ${selectHTML('gs-y', 'Year for comparison', YEARS.map(v => [v, v]), y)}
      ${selectHTML('gs-k', 'Indicator for charts', GIRLS.map(r => [r.k, r.lab]), p.k)}
    </div></div>
    <div class="card"><h2>${esc(sname(s))}: girls, ${Y0} to ${YEARS[YEARS.length - 1]}</h2>
      <div class="tablewrap"><table class="grid"><tr><th>Indicator (girls)</th>${YEARS.map(v => `<th>${v}</th>`).join('')}<th>Boys ${y}</th><th>Girls vs boys ${y}</th>${s === 'IN' ? '' : `<th>India girls ${y}</th>`}<th>${Y0} → ${YEARS[YEARS.length - 1]}</th></tr>${rows}</table></div>
      <div class="legend"><span class="g">Better</span><span class="b">Worse / behind</span><span>Colours compare printed values: girls with boys, the state with India, and the last year with the first. For dropout, lower is better; for enrolment and teacher numbers no colour is given. "Teachers" compares female with male teachers.</span></div>
    </div>
    <div class="row">
      <div class="card"><h3 id="gc1t"></h3><div class="chartbox"><canvas id="gc1"></canvas></div></div>
      <div class="card"><h3 id="gc2t"></h3><div class="chartbox"><canvas id="gc2"></canvas></div><div class="hint">Click a bar to switch to that state.</div></div>
    </div>
    <div class="card"><h3>${esc(sname(s))}: girls' enrolment by level (lakh)</h3><div class="chartbox"><canvas id="gc3"></canvas></div><div class="hint">Source: UDISE+ reports, 10+2 structure, Tables 5.x. Values as printed.</div></div>
    <div class="card"><div class="hint" style="margin:0">Source: UDISE+ reports 2022-23 to 2025-26 (10+2 and NEP 5+3+3+4 structures). Values as printed; "Rose/Fell" and the colours only compare printed values. Some values move sharply between years (for example Uttar Pradesh Primary dropout 19.0, 1.7, 0.0, 0.0 for girls); the reports give no reason.</div></div>`;
  const nav = q => go('girls', Object.assign({ s, y, k: p.k }, q));
  $('#gs-s').onchange = e => nav({ s: e.target.value });
  $('#gs-y').onchange = e => nav({ y: e.target.value });
  $('#gs-k').onchange = e => nav({ k: e.target.value });
  document.querySelectorAll('td.rowlab').forEach(el => el.onclick = () => nav({ k: el.dataset.k }));
  // chart 1: girls vs boys trend (and India girls)
  $('#gc1t').textContent = `${R.lab}: ${R.id === 'tch' ? 'female vs male' : 'girls' + (R.b ? ' vs boys' : '')}, ${sname(s)}`;
  const ds1 = [lineDS(R.id === 'tch' ? 'Female' : 'Girls', YEARS.map(yy => gv(R, s, yy)), GCOL.G)];
  if (R.b) ds1.push(lineDS(bl(R), YEARS.map(yy => bv(R, s, yy)), GCOL.B));
  if (s !== 'IN' && ind.unit !== 'num') ds1.push(Object.assign(lineDS('India girls', YEARS.map(yy => gv(R, 'IN', yy)), SCOL.IN), { borderDash: [6, 4] }));
  chart('gc1', { type: 'line', data: { labels: YEARS, datasets: ds1 }, options: baseOpts(ind, { scales: { x: { grid: { display: false } }, y: { grace: '15%', ticks: { callback: v => ind.unit === 'num' ? Number(v).toLocaleString('en-IN') : v } } } }) });
  // chart 2: all states, girls, year
  const st2 = ind.unit === 'num' ? ORDER.filter(x => x !== 'IN') : ORDER;
  $('#gc2t').textContent = `${R.lab}: ${R.id === 'tch' ? 'female teachers' : 'girls'} in all states, ${y}`;
  chart('gc2', { type: 'bar', data: { labels: st2.map(sname), datasets: [barDS('Girls', st2.map(x => gv(R, x, y)), st2.map(x => x === s ? SCOL[x] : x === 'IN' ? '#8A8A8A' : SCOL[x] + '66'))] },
    options: baseOpts(ind, { plugins: Object.assign(baseOpts(ind).plugins, { legend: { display: false } }), onClick: (e, el) => { if (el.length) nav({ s: st2[el[0].index] }); } }) });
  // chart 3: girls enrolment by level
  const E = IND.enr, lv = [['prim', '#B02A37'], ['upr', '#E07B00'], ['sec', '#1565C0'], ['hs', '#2E7D32']];
  chart('gc3', { type: 'line', data: { labels: YEARS, datasets: lv.map(([l, c]) => lineDS(E.levels[l], YEARS.map(yy => { const v = val(E, s, yy, l, 'G', 'all'); return v === null ? null : v / 1e5; }), c)) },
    options: baseOpts(E, { plugins: Object.assign(baseOpts(E).plugins, { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.raw.toFixed(2)} lakh` } }, datalabels: Object.assign({}, baseOpts(E).plugins.datalabels, { formatter: v => v === null ? '' : v.toFixed(2) }) }),
      scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grace: '10%', ticks: { callback: v => v } } } }) });
}

// ================= ABOUT
const SRC_FILES = [["2022-23", "reports/source/UDISE_2022-23_10plus2_structure.pdf", "12.2 MB", "reports/source/UDISE_2022-23_NEP_structure.pdf", "10.3 MB"], ["2023-24", "reports/source/UDISE_2023-24_10plus2_structure.pdf", "12.0 MB", "reports/source/UDISE_2023-24_NEP_structure.pdf", "11.3 MB"], ["2024-25", "reports/source/UDISE_2024-25_10plus2_structure.pdf", "11.2 MB", "reports/source/UDISE_2024-25_NEP_structure.pdf", "10.0 MB"], ["2025-26", "reports/source/UDISE_2025-26_10plus2_structure.pdf", "11.9 MB", "reports/source/UDISE_2025-26_NEP_structure.pdf", "10.7 MB"]];
const PPT_STATE_FILES = [["reports/ppt/UP_UDISE_2025-26_Full_Report.pptx", "Uttar Pradesh \u2013 Full report, 2025-26", "2.2 MB"], ["reports/ppt/MP_UDISE_2025-26_Full_Report.pptx", "Madhya Pradesh \u2013 Full report, 2025-26", "2.2 MB"], ["reports/ppt/BIHAR_UDISE_2025-26_Full_Report.pptx", "Bihar \u2013 Full report, 2025-26", "2.2 MB"], ["reports/ppt/JHARKHAND_UDISE_2025-26_Full_Report.pptx", "Jharkhand \u2013 Full report, 2025-26", "2.2 MB"], ["reports/ppt/CHHATTISGARH_UDISE_2025-26_Full_Report.pptx", "Chhattisgarh \u2013 Full report, 2025-26", "2.2 MB"], ["reports/ppt/RAJASTHAN_UDISE_2025-26_Full_Report.pptx", "Rajasthan \u2013 Full report, 2025-26", "2.2 MB"], ["reports/ppt/UDISE_2025-26_State_Comparison.pptx", "State comparison (UP, MP, Bihar, Jharkhand, Chhattisgarh, Rajasthan) \u2013 2025-26", "2.8 MB"]];
const PPT_FILES = [["reports/ppt/UP_Basic_Education_Trend_2022-26.pptx", "UP Basic Education (Classes 1\u20138) \u2013 Trend, 2022-23 to 2025-26", "2.6 MB"], ["reports/ppt/UP_Secondary_Education_Trend_2022-26.pptx", "UP Secondary Education (Classes 9\u201312) \u2013 Trend, 2022-23 to 2025-26", "2.4 MB"], ["reports/ppt/UP_Basic_Performance_2023-26.pptx", "UP Basic Education \u2013 Performance scorecard, 2023-24 to 2025-26", "1.6 MB"], ["reports/ppt/UP_Secondary_Performance_2023-26.pptx", "UP Secondary Education \u2013 Performance scorecard, 2023-24 to 2025-26", "1.5 MB"], ["reports/ppt/UP_Secondary_Indicators_2023-26.pptx", "UP Secondary \u2013 One indicator per slide, 2023-24 to 2025-26", "1.2 MB"], ["reports/ppt/UP_Class_9-12_Indicators_2023-26.pptx", "UP Classes 9\u201312 (NEP Secondary stage) \u2013 Indicators, 2023-24 to 2025-26", "1.3 MB"]];
function about() {
  const m = DATA.meta;
  const rows = DATA.indicators.map(d => {
    const dims = [Object.keys(d.levels).length > 1 ? 'level' : '', Object.keys(d.genders).length > 1 ? 'gender' : '', Object.keys(d.mgmts).length > 1 ? 'management' : ''].filter(Boolean).join(', ');
    return `<tr><td>${esc(d.name)}</td><td style="text-align:left">${esc(d.group)}</td><td style="text-align:left">${esc(dims || '—')}</td><td style="text-align:left">${esc(d.source.replace('UDISE+ report, ', ''))}, ${esc(d.table)}</td></tr>`;
  }).join('');
  $('#view').innerHTML = `<h1>About &amp; Sources</h1>
    <div class="card"><h2>Source</h2><p>${esc(m.source)}</p><ul>${m.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
      <p><a class="btn" style="text-decoration:none" href="data/udise_values.csv" download>Download all values (CSV)</a></p></div>
    <div class="card"><h2>Original source reports (UDISE+)</h2>
      <p class="lead">Full reports from which every value on this dashboard is taken. Two reports are published each year: the 10+2 structure (Primary, Upper Primary, Secondary, Higher Secondary) and the NEP 5+3+3+4 structure. Both are national reports with a table for each state.</p>
      <div class="tablewrap"><table class="grid"><tr><th>Year</th><th>10+2 structure report</th><th>NEP 5+3+3+4 structure report</th></tr>${SRC_FILES.map(r => `<tr><td>${r[0]}</td><td style="text-align:left"><a href="${r[1]}" download>Download PDF</a> (${r[2]})</td><td style="text-align:left"><a href="${r[3]}" download>Download PDF</a> (${r[4]})</td></tr>`).join('')}</table></div>
      <p class="lead">Source: Department of School Education and Literacy, Ministry of Education, Government of India (UDISE+). Files are unmodified copies of the published reports.</p></div>
    <div class="card"><h2>Presentations prepared from these reports</h2>
      <p class="lead">Decks built from the printed values above. First the state-wise reports for 2025-26, then the Uttar Pradesh trend and scorecard decks.</p>
      <div class="tablewrap"><table class="grid"><tr><th>Presentation</th><th>File</th></tr>${PPT_STATE_FILES.concat(PPT_FILES).map(r => `<tr><td style="text-align:left">${esc(r[1])}</td><td style="text-align:left"><a href="${r[0]}" download>Download PPTX</a> (${r[2]})</td></tr>`).join('')}</table></div></div>
    <div class="card"><h2>Indicators and available drill-downs</h2><p class="lead">Class-wise detail goes down to the level or NEP stage printed in the reports (for example Primary 1–5, Secondary 9–10, Middle 6–8). The reports do not print single-class values. Dropout, GER and other rates are not printed by school management.</p>
      <div class="tablewrap"><table class="grid"><tr><th>Indicator</th><th>Group</th><th>Drill-down</th><th>Report and table</th></tr>${rows}</table></div></div>`;
}

function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1600); }

function render() {
  const { page, p } = parse();
  Object.values(charts).forEach(c => c.destroy()); for (const k in charts) delete charts[k];
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === page));
  ({ home, explore, compare, girls, about }[page] || home)(p);
  window.scrollTo(0, 0);
}

fetch('data/udise.json?v=202612091115').then(r => r.json()).then(j => {
  DATA = j; YEARS = j.meta.years; STATES = j.meta.states;
  j.indicators.forEach(d => IND[d.id] = d);
  Chart.register(ChartDataLabels);
  Chart.defaults.font.family = 'Calibri, Carlito, "Segoe UI", Arial, sans-serif';
  $('#foot').textContent = 'Data: ' + j.meta.source + ' All values as printed.';
  render();
}).catch(e => { $('#view').innerHTML = '<div class="loading">Could not load data: ' + esc(e.message) + '</div>'; });
