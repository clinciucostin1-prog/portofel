// ---------- grafice SVG (cu tooltip la atingere) ----------
const SER = { inc: '#00a888', exp: '#e76624', line: '#338ced', other: '#5b6576' };
function tipAttr(t) { return ' data-tip="' + esc(t) + '"'; }

function donut(items, total) {
  // items: [{label,value,color,key}]
  const R = 80, r = 52, cx = 100, cy = 100; let a0 = -Math.PI / 2; let paths = '';
  const gap = items.length > 1 ? 0.025 : 0;
  for (const it of items) {
    const frac = it.value / total; if (frac <= 0) continue;
    const a1 = a0 + frac * Math.PI * 2;
    const s = a0 + gap / 2, e = Math.max(s + 0.001, a1 - gap / 2);
    const large = e - s > Math.PI ? 1 : 0;
    const p = (rad, ang) => [cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)].map(v => v.toFixed(2)).join(' ');
    const d = frac >= 0.9999 ? `M ${cx} ${cy - R} A ${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R} L ${cx - 0.01} ${cy - r} A ${r} ${r} 0 1 0 ${cx} ${cy - r} Z`
      : `M ${p(R, s)} A ${R} ${R} 0 ${large} 1 ${p(R, e)} L ${p(r, e)} A ${r} ${r} 0 ${large} 0 ${p(r, s)} Z`;
    paths += `<path d="${d}" fill="${it.color}" data-action="donut-cat:${it.key || ''}"${tipAttr(it.label + ': ' + lei(it.value) + ' (' + Math.round(frac * 100) + '%)')}/>`;
    a0 = a1;
  }
  return `<svg viewBox="0 0 200 200" style="max-width:230px;margin:0 auto">${paths}
    <text x="100" y="96" text-anchor="middle" fill="#9aa6b8" font-size="11">Total</text>
    <text x="100" y="116" text-anchor="middle" fill="#eef2f7" font-size="17" font-weight="700">${esc(fmtNum(total, 0))} lei</text></svg>`;
}

function niceMax(v) { if (v <= 0) return 100; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }
function axisTxt(v) { return v >= 1000 ? fmtNum(v / 1000, v % 1000 ? 1 : 0).replace(/,0$/, '') + 'k' : fmtNum(v, 0); }

function groupedBars(groups) { // [{label, inc, exp}]
  const W = 340, H = 190, L = 34, B = 24, T = 10; const max = niceMax(Math.max(1, ...groups.map(g => Math.max(g.inc, g.exp))));
  const gw = (W - L) / groups.length; const bw = Math.min(16, gw / 3.2);
  let s = '';
  for (let k = 0; k <= 4; k++) { const y = T + (H - T - B) * (1 - k / 4); s += `<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" stroke="#263040" stroke-width="1"/><text x="${L - 5}" y="${y + 4}" text-anchor="end" font-size="10" fill="#6b778a">${axisTxt(max * k / 4)}</text>`; }
  groups.forEach((g, i) => {
    const x0 = L + gw * i + gw / 2;
    [['inc', -1], ['exp', 1]].forEach(([k, side]) => {
      const v = g[k]; const h = (H - T - B) * v / max; const x = x0 + (side < 0 ? -bw - 1 : 1); const y = H - B - h;
      if (h > 0) s += `<path d="M${x} ${H - B} V${y + Math.min(4, h)} q0 -4 4 -4 h${bw - 8} q4 0 4 4 V${H - B} Z" fill="${SER[k]}"/>`;
      s += `<rect x="${x - 2}" y="${T}" width="${bw + 4}" height="${H - T - B}" fill="transparent"${tipAttr(g.label + ' · ' + (k === 'inc' ? 'Venituri ' : 'Cheltuieli ') + lei(v))}/>`;
    });
    s += `<text x="${x0}" y="${H - 7}" text-anchor="middle" font-size="10" fill="#9aa6b8">${esc(g.label)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}">${s}</svg><div class="legend"><span><i style="background:${SER.inc}"></i>Venituri</span><span><i style="background:${SER.exp}"></i>Cheltuieli</span></div>`;
}

function lineChart(points) { // [{d, v}]
  const W = 340, H = 170, L = 40, B = 22, T = 10;
  if (points.length < 2) return '<div class="empty">Nu sunt încă destule date.</div>';
  let mn = Math.min(...points.map(p => p.v)), mx = Math.max(...points.map(p => p.v));
  if (mn > 0) mn = 0; const top = niceMax(mx || 1); const bot = mn < 0 ? -niceMax(-mn) : 0; const rng = top - bot || 1;
  const X = i => L + (W - L - 4) * i / (points.length - 1), Y = v => T + (H - T - B) * (1 - (v - bot) / rng);
  let s = '';
  for (let k = 0; k <= 4; k++) { const v = bot + rng * k / 4, y = Y(v); s += `<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" stroke="#263040"/><text x="${L - 5}" y="${y + 4}" text-anchor="end" font-size="10" fill="#6b778a">${axisTxt(v)}</text>`; }
  const d = points.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
  s += `<path d="${d} L${X(points.length - 1)} ${Y(Math.max(0, bot))} L${L} ${Y(Math.max(0, bot))} Z" fill="rgba(51,140,237,.12)"/><path d="${d}" fill="none" stroke="${SER.line}" stroke-width="2" stroke-linejoin="round"/>`;
  const step = Math.max(1, Math.floor(points.length / 4));
  points.forEach((p, i) => {
    if ((i % step === 0 && points.length - 1 - i >= step * 0.6) || i === points.length - 1) s += `<text x="${X(i)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}" font-size="10" fill="#9aa6b8">${fmtD(p.d)}</text>`;
    const w = (W - L) / points.length;
    s += `<rect x="${X(i) - w / 2}" y="${T}" width="${w}" height="${H - T - B}" fill="transparent"${tipAttr(fmtD(p.d) + ': ' + lei(p.v))}/>`;
  });
  const lp = points[points.length - 1];
  s += `<circle cx="${X(points.length - 1)}" cy="${Y(lp.v)}" r="4.5" fill="${SER.line}" stroke="#141a24" stroke-width="2"/>`;
  return `<svg viewBox="0 0 ${W} ${H}">${s}</svg>`;
}

function calendarHeat(from, to) {
  const days = {}; for (const t of S.tx) { if (t.d < from || t.d > to) continue; if (t.t === 'exp') days[t.d] = (days[t.d] || 0) + t.a; if (t.t === 'ref') days[t.d] = (days[t.d] || 0) - t.a; }
  const max = Math.max(1, ...Object.values(days));
  const RAMP = ['#1b2330', '#0f4a96', '#1757ac', '#2370cd', '#338ced', '#6aabf1'];
  let s = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'].map(x => `<div class="wd">${x}</div>`).join('');
  const off = (parseD(from).getDay() + 6) % 7; for (let i = 0; i < off; i++) s += '<div class="wd"></div>';
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const v = days[d] || 0; const k = v <= 0 ? 0 : Math.min(5, 1 + Math.floor(v / max * 4.99));
    s += `<div class="${k ? 'h' : ''}" style="background:${RAMP[k]}"${tipAttr(fmtD(d) + ': ' + lei(v))}>${parseD(d).getDate()}</div>`;
  }
  return `<div class="cal">${s}</div><div class="legend"><span>Puțin</span>${RAMP.slice(1).map(c => `<i style="background:${c};margin:0"></i>`).join('')}<span>Mult</span></div>`;
}

// tooltip la atingere
document.addEventListener('click', e => {
  const el = e.target.closest('[data-tip]'); const tip = $('#tip');
  if (!el) { tip.hidden = true; return; }
  tip.textContent = el.getAttribute('data-tip'); tip.hidden = false;
  const r = el.getBoundingClientRect(); const tw = tip.offsetWidth;
  tip.style.left = Math.max(8, Math.min(innerWidth - tw - 8, r.left + r.width / 2 - tw / 2)) + 'px';
  tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
  clearTimeout(tip._t); tip._t = setTimeout(() => tip.hidden = true, 2500);
}, true);
