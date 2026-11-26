// ---------- utilitare ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = n => Math.round((+n + Number.EPSILON) * 100) / 100;

function fmtNum(n, dec = 2) {
  n = r2(n || 0);
  const neg = n < 0; n = Math.abs(n);
  let [i, d] = n.toFixed(dec).split('.');
  i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '−' : '') + i + (dec ? ',' + d : '');
}
const zile = n => n === 1 ? '1 zi' : n + ' zile';
const lei = (n, dec = 2) => fmtNum(n, dec) + ' lei';
const leiShort = n => Math.abs(n) >= 1000 ? fmtNum(n, 0) + ' lei' : lei(n);

// date locale ISO YYYY-MM-DD
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => iso(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return iso(d); };
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5); // b - a
const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate(); // m 0-based
function dateWithDay(y, m, day) { // m 0-based, poate depăși 11 / fi negativ
  const d = new Date(y, m, 1); const Y = d.getFullYear(), M = d.getMonth();
  return iso(new Date(Y, M, Math.min(day, daysInMonth(Y, M))));
}
function addMonthsKeepDay(s, n, day) { const d = parseD(s); return dateWithDay(d.getFullYear(), d.getMonth() + n, day ?? d.getDate()); }
const LUNI = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const LUNI_L = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
const fmtD = s => { const d = parseD(s); return d.getDate() + ' ' + LUNI[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
function dayLabel(s) {
  const t = today();
  if (s === t) return 'Azi';
  if (s === addDays(t, -1)) return 'Ieri';
  const d = parseD(s);
  return ZILE[d.getDay()][0].toUpperCase() + ZILE[d.getDay()].slice(1) + ', ' + fmtD(s);
}

// calculator: "45+23,5-12" -> număr (doar + și −)
function evalExpr(str) {
  if (!str) return 0;
  const s = str.replace(/\s/g, '').replace(/−/g, '-');
  const parts = s.match(/[+-]?[^+-]+/g) || [];
  let tot = 0;
  for (const p of parts) {
    const v = parseFloat(p.replace(',', '.'));
    if (!isNaN(v)) tot += v;
  }
  return r2(tot);
}
const parseAmt = v => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(/\./g, (m, i, s) => s.includes(',') ? '' : '.').replace(',', '.')); return isNaN(n) ? 0 : r2(n); };
const amtStr = n => n ? String(r2(n)).replace('.', ',') : '';

function haptic(ms = 10) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } }

let toastTimer = null;
function toast(msg, action, fn, ms = 3500) {
  const t = $('#toast');
  t.innerHTML = '<span>' + msg + '</span>' + (action ? '<button id="toastAct">' + esc(action) + '</button>' : '');
  t.hidden = false;
  t.style.animation = 'none'; t.offsetHeight; t.style.animation = '';
  clearTimeout(toastTimer);
  if (action) $('#toastAct').onclick = () => { t.hidden = true; fn && fn(); };
  toastTimer = setTimeout(() => t.hidden = true, ms);
}
