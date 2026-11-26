// ---------- ecrane ----------
const NAV = { tab: 'home', stack: [] };
const HF = { q: '', type: 'all', cat: '', range: 'period' }; // filtre istoric
const RP = { mode: 'period', off: 0, cat: '' };              // rapoarte

function screenKey() { return NAV.stack.length ? NAV.stack[NAV.stack.length - 1] : NAV.tab; }
function go(s) { NAV.stack.push(s); render(); scrollTo(0, 0); }
function back() { NAV.stack.pop(); render(); }
function refreshIfOn(k) { if (screenKey() === k) render(); }

function hdr(title, sub, right = '') {
  const b = NAV.stack.length ? '<button class="back" data-action="back">‹ Înapoi</button>' : '';
  return (b ? '<div>' + b + '</div>' : '') + `<div class="hdr"><div><h1>${title}</h1>${sub ? '<div class="sub">' + sub + '</div>' : ''}</div>${right}</div>`;
}

function render() {
  if (!S.settings.onboarded) { renderOnboarding(); return; }
  $('#tabbar').hidden = false;
  const k = screenKey();
  $$('#tabbar .tab[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === NAV.tab));
  $('#moreDot').hidden = !hasImportantTips();
  const [name, arg] = k.split(':');
  const fn = SCREENS[name] || SCREENS.home;
  const out = fn(arg);
  $('#top').innerHTML = (window.TESTMODE ? '<div class="warnbar">MOD TEST în Safari – datele de aici NU apar în aplicația de pe ecran</div>' : '') + out.top;
  $('#main').innerHTML = out.body;
  if (out.after) out.after();
  bindSwipes();
}

// ---------- rânduri tranzacții ----------
function txInfo(t) {
  const c = cat(t.cat), s = sub(c, t.sub);
  switch (t.t) {
    case 'exp': {
      const cr = t.m && t.m !== 'avail' ? credit(t.m) : null;
      return { em: c ? c.emoji : '❓', col: c ? c.color : '#555', title: s ? s.name : (c ? c.name : 'Cheltuială'), sub: [c && c.name, cr && (cr.emoji + ' ' + cr.name + (t.plan ? ' · ' + (planOf(t.plan)?.count || '') + ' rate' : '')), t.note].filter(Boolean).join(' · '), amt: -t.a };
    }
    case 'ref': return { em: '↩️', col: c ? c.color : '#555', title: 'Retur · ' + (s ? s.name : ''), sub: [c && c.name, t.note].filter(Boolean).join(' · '), amt: t.a };
    case 'inc': { const so = src(t.src); return { em: so ? so.emoji : '💰', col: '#0aac23', title: so ? so.name : 'Venit', sub: [t.np ? 'Perioadă nouă' : '', t.note].filter(Boolean).join(' · '), amt: t.a }; }
    case 'cpay': { const cr = credit(t.to); const ext = t.from === 'ext'; const fr = t.from && t.from !== 'avail' && !ext ? credit(t.from) : null; return { em: cr ? cr.emoji : '💳', col: '#338ced', title: 'Plată ' + (cr ? cr.name : 'credit') + (t.n ? ' · rata ' + t.n : ''), sub: [fr ? 'de pe ' + fr.name : '', ext ? 'deja scăzut din sold' : '', t.note].filter(Boolean).join(' · ') || 'Transfer, nu afectează bugetele', amt: fr || ext ? 0 : -t.a, neutral: !!fr || ext, raw: t.a }; }
    case 'gin': { const g = goal(t.goal); return { em: g ? g.emoji : '🎯', col: g ? g.color : '#00a888', title: 'Pus deoparte · ' + (g ? g.name : ''), sub: t.note || 'Economii', amt: -t.a }; }
    case 'gout': { const g = goal(t.goal); return { em: g ? g.emoji : '🎯', col: g ? g.color : '#00a888', title: 'Retras din ' + (g ? g.name : ''), sub: t.note || 'Economii', amt: t.a }; }
    case 'loan': { const l = loanOf(t.loan); const b = l && l.dir === 'borrowed'; return { em: '🤝', col: '#9887ef', title: (b ? 'Împrumut de la ' : 'Împrumut dat lui ') + (l ? l.person : ''), sub: t.note || '', amt: b ? t.a : -t.a }; }
    case 'lrep': { const l = loanOf(t.loan); const b = l && l.dir === 'borrowed'; return { em: '🤝', col: '#9887ef', title: (b ? 'I-am dat înapoi lui ' : 'Mi-a dat înapoi ') + (l ? l.person : ''), sub: t.note || '', amt: b ? -t.a : t.a }; }
    case 'adj': return { em: '⚖️', col: '#5b6576', title: t.note || 'Corecție sold', sub: 'Disponibil', amt: t.a };
    case 'cadj': { const cr = credit(t.to); return { em: cr ? cr.emoji : '💳', col: '#5b6576', title: t.note || 'Datorie card', sub: (cr ? cr.name : '') + ' · nu afectează disponibilul', amt: 0, neutral: true, raw: t.a }; }
  }
  return { em: '•', col: '#555', title: t.t, sub: '', amt: 0 };
}
function planOf(pid) { for (const w of wallets()) for (const p of w.plans) if (p.id === pid) return p; return null; }
function txRow(t) {
  const i = txInfo(t);
  const a = i.neutral ? `<span class="muted">${lei(i.raw)}</span>` : `<span class="${i.amt > 0 ? 'pos' : ''}">${i.amt > 0 ? '+' : i.amt < 0 ? '−' : ''}${lei(Math.abs(i.amt))}</span>`;
  const eur = t.eur ? `<small>${fmtNum(t.eur.amt)} € × ${fmtNum(t.eur.rate, 4)}</small>` : '';
  return `<div class="txw"><div class="del">Șterge</div><div class="tx" data-swipe="${t.id}" data-action="edit-tx:${t.id}">
    <div class="em" style="background:${i.col}26">${i.em}</div>
    <div class="mid"><b>${esc(i.title)}</b><span>${esc(i.sub || '')}</span></div>
    <div class="amt">${a}${eur}</div></div></div>`;
}
function txList(list, limit) {
  if (!list.length) return '<div class="empty">Nicio tranzacție încă.<br>Apasă <b>+</b> ca să adaugi prima.</div>';
  const sorted = list.slice().sort((a, b) => a.d === b.d ? b.ts - a.ts : (a.d < b.d ? 1 : -1)).slice(0, limit || 1e9);
  let h = '', cur = null;
  for (const t of sorted) {
    if (t.d !== cur) {
      cur = t.d; const dayTot = sorted.filter(x => x.d === cur).reduce((s, x) => s + txInfo(x).amt, 0);
      h += `<div class="day"><span>${dayLabel(cur)}</span><span>${dayTot ? (dayTot > 0 ? '+' : '−') + lei(Math.abs(dayTot)) : ''}</span></div>`;
    }
    h += txRow(t);
  }
  return h;
}

// ---------- bare buget ----------
function barColor(p) { return p >= 1 ? 'var(--crit)' : p >= .8 ? 'var(--warn)' : 'var(--good)'; }
function budgetRow(b) {
  const p = b.pct;
  return `<div class="bud" data-action="hist-cat:${b.c.id}"><div class="top"><span class="nm">${b.c.emoji} ${esc(b.c.name)}${p >= 1 ? ' <span class="pill red">depășit</span>' : ''}</span>
  <span class="${p >= 1 ? 'neg' : 'muted'}">${fmtNum(b.spent, 0)} / ${fmtNum(b.c.budget, 0)} lei</span></div>
  <div class="bar"><i style="width:${Math.min(100, p * 100)}%;background:${barColor(p)}"></i></div>
  <div class="tiny" style="margin-top:4px">${p >= 1 ? 'Depășit cu ' + lei(b.spent - b.c.budget) : 'Rămas ' + lei(b.c.budget - b.spent)}</div></div>`;
}

const SCREENS = {};

// ===== ACASĂ =====
SCREENS.home = () => {
  const av = available(), debt = totalDebt(), saved = totalSaved(), real = r2(av - debt);
  const di = dailyInfo(); const ns = di.next;
  const alerts = urgentAlerts(); const pend = recPending();
  const buds = budgetStatus().sort((a, b) => b.pct - a.pct);
  const p = currentPeriod(); const sp = spendByCat(p.start, p.end);
  const noBud = S.categories.filter(c => !(c.budget > 0) && sp[c.id] > 0);
  const noBudTot = noBud.reduce((s, c) => s + sp[c.id], 0);
  const d = new Date();
  let h = `<div class="hero pop" data-action="go:credits">
    <div class="lbl">Disponibil</div>
    <div class="big ${av < 0 ? 'neg' : ''}">${fmtNum(av)} <small>lei</small></div>
    <div class="row"><div><span>Pus deoparte</span><b>${fmtNum(saved, 0)} lei</b></div>
    <div><span>Datorii</span><b>${fmtNum(debt, 0)} lei</b></div>
    <div><span>Bani reali</span><b class="${real < 0 ? 'neg' : ''}">${fmtNum(real, 0)} lei</b></div></div></div>
  <button class="btn salary-btn" data-action="open-salary">💰 A intrat salariul</button>
  <div class="card" data-action="go:daily"><div class="daily"><div style="font-size:30px">📅</div><div>
    <div class="t">Poți cheltui pe zi</div><div class="num ${di.perDay < 0 ? 'neg' : ''}">${fmtNum(di.perDay)} lei</div>
    <div class="t">${ns.late ? 'Salariul era estimat pe ' + fmtD(ns.date) : zile(di.days) + ' până la salariu (≈ ' + fmtD(ns.date) + ')'}</div></div></div></div>`;
  if (pend.length || alerts.length) {
    h += '<div class="card"><h3>De rezolvat</h3>';
    for (const x of pend) {
      const dd = diffDays(today(), x.due);
      h += `<div class="alert ${dd <= 0 ? 'warn' : 'info'}"><div class="ic">${cat(x.r.cat)?.emoji || '🔁'}</div><div class="bd"><b>${esc(x.r.name)} · ${dd < 0 ? 'scadentă din ' + fmtD(x.due) : dd === 0 ? 'scadentă azi' : 'peste ' + dd + ' zile'}</b>${x.r.variable ? '~' : ''}${lei(x.r.amt)}
      <div class="acts"><button class="btn small" data-action="rec-pay:${x.r.id}">Plătit</button><button class="btn small sec" data-action="rec-snooze:${x.r.id}">Amână</button></div></div></div>`;
    }
    for (const a of alerts) h += `<div class="alert ${a.lvl}"><div class="ic">${a.ic}</div><div class="bd"><b>${esc(a.title)}</b>${esc(a.text)}${a.act ? '<div class="acts">' + a.act.map(x => `<button class="btn small" data-action="${x[1]}">${x[0]}</button>`).join('') + '</div>' : ''}</div></div>`;
    h += '</div>';
  }
  h += `<div class="card"><h3>Bugete · din ${fmtD(p.start)} <a data-action="go:budgets">Editează</a></h3>`;
  if (buds.length) h += buds.map(budgetRow).join('');
  else h += '<div class="muted" style="font-size:14px">Nu ai setat bugete. <a class="link" data-action="go:budgets">Setează acum</a></div>';
  if (noBudTot > 0) h += `<div class="tiny" style="margin-top:8px">Fără buget: ${lei(noBudTot)} (${noBud.map(c => c.emoji).join(' ')})</div>`;
  h += '</div>';
  h += `<div class="card" style="padding-bottom:8px"><h3>Ultimele tranzacții <a data-action="tab:history">Vezi tot</a></h3>${txList(S.tx, 8)}</div>`;
  return { top: hdr('Portofel', ZILE[d.getDay()] + ', ' + d.getDate() + ' ' + LUNI_L[d.getMonth()], '<button class="iconbtn" data-action="go:tips">💡</button>'), body: h };
};

SCREENS.daily = () => {
  const di = dailyInfo();
  const r = (l, v, cls = '') => `<div class="row"><div class="mid"><b>${l}</b></div><div class="r ${cls}">${v}</div></div>`;
  let h = `<div class="card">${r('Disponibil acum', lei(di.av))}${r('− Datorie card de credit', lei(di.cardD))}${r('− Rate eMAG până la salariu', lei(di.inst))}${r('− Facturi recurente până la salariu', lei(di.rec))}
  ${r('= Bani liberi', lei(di.free), di.free < 0 ? 'neg' : '')}${r('÷ Zile până la salariu', di.days + ' (≈ ' + fmtD(di.next.date) + ')')}${r('<span style="font-size:18px">= Pe zi</span>', '<b style="font-size:18px">' + lei(di.perDay) + '</b>', di.perDay < 0 ? 'neg' : '')}</div>
  <div class="tiny" style="padding:0 6px">Data salariului e estimată din media intervalelor dintre ultimele salarii (acum ${avgInterval()} zile). Banii puși deoparte nu intră în calcul.</div>`;
  return { top: hdr('Cât poți cheltui'), body: h };
};

// ===== ISTORIC =====
SCREENS.history = () => {
  const p = currentPeriod();
  let list = S.tx.slice();
  if (HF.range === 'period') list = list.filter(t => t.d >= p.start);
  else if (HF.range === 'month') { const m = today().slice(0, 7); list = list.filter(t => t.d.startsWith(m)); }
  else if (HF.range === '90') list = list.filter(t => t.d >= addDays(today(), -90));
  if (HF.type !== 'all') list = list.filter(t => HF.type === 'exp' ? (t.t === 'exp' || t.t === 'ref') : HF.type === 'inc' ? t.t === 'inc' : !['exp', 'ref', 'inc'].includes(t.t));
  if (HF.cat) list = list.filter(t => t.cat === HF.cat);
  if (HF.q) {
    const q = HF.q.toLowerCase().replace(',', '.');
    list = list.filter(t => { const i = txInfo(t); return (i.title + ' ' + i.sub + ' ' + (t.note || '') + ' ' + t.a).toLowerCase().includes(q) || String(t.a).includes(q); });
  }
  let inc = 0, exp = 0; for (const t of list) { const a = txInfo(t).amt; a > 0 ? inc += a : exp -= a; }
  const ch = (k, v, l) => `<button class="chip ${HF[k] === v ? 'on' : ''}" data-action="hf:${k}:${v}">${l}</button>`;
  const c = cat(HF.cat);
  let h = `<input class="inp" id="hq" placeholder="🔎 Caută notă, sumă, categorie…" value="${esc(HF.q)}" style="margin:4px 0 8px">
  <div class="chips">${ch('range', 'period', 'Perioada curentă')}${ch('range', 'month', 'Luna asta')}${ch('range', '90', '90 zile')}${ch('range', 'all', 'Tot')}</div>
  <div class="chips">${ch('type', 'all', 'Toate')}${ch('type', 'exp', 'Cheltuieli')}${ch('type', 'inc', 'Venituri')}${ch('type', 'other', 'Transferuri')}
  <button class="chip ${HF.cat ? 'on' : ''}" data-action="hf-cat">${c ? c.emoji + ' ' + esc(c.name) + ' ✕' : '🏷️ Categorie'}</button></div>
  <div class="tiny" style="padding:4px 4px 0">${list.length} tranzacții · intrări +${lei(inc)} · ieșiri −${lei(exp)} · glisează stânga ca să ștergi</div>
  ${txList(list)}`;
  return { top: hdr('Istoric'), body: h, after: () => { const q = $('#hq'); q.oninput = () => { HF.q = q.value; clearTimeout(q._t); q._t = setTimeout(() => { const pos = q.selectionStart; render(); const n = $('#hq'); n.focus(); n.setSelectionRange(pos, pos); }, 250); }; } };
};

// ===== RAPOARTE =====
function reportRange() {
  if (RP.mode === 'month') {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + RP.off);
    const from = iso(d), to = dateWithDay(d.getFullYear(), d.getMonth(), 31);
    return { from, to: to > today() ? today() : to, label: LUNI_L[d.getMonth()] + ' ' + d.getFullYear(), canNext: RP.off < 0 };
  }
  const ps = periodsList(100); const i = Math.max(0, ps.length - 1 + RP.off); const p = ps[i];
  return { from: p.start, to: p.end, label: fmtD(p.start) + ' – ' + fmtD(p.end) + (i === ps.length - 1 ? ' (curentă)' : ''), canNext: RP.off < 0, canPrev: i > 0 };
}
SCREENS.reports = () => {
  const R = reportRange();
  const inc = sumType('inc', R.from, R.to), exp = expensesIn(R.from, R.to);
  const sp = spendByCat(R.from, R.to);
  let items = S.categories.map(c => ({ key: c.id, label: c.emoji + ' ' + c.name, value: r2(sp[c.id] || 0), color: c.color })).filter(x => x.value > 0).sort((a, b) => b.value - a.value);
  const tot = items.reduce((s, x) => s + x.value, 0);
  let shown = items; if (items.length > 7) { const rest = items.slice(6); shown = items.slice(0, 6).concat({ key: '', label: '📦 Altele (' + rest.length + ')', value: r2(rest.reduce((s, x) => s + x.value, 0)), color: SER.other }); }
  let h = `<div class="seg"><button class="${RP.mode === 'period' ? 'on' : ''}" data-action="rp-mode:period">Perioadă salariu</button><button class="${RP.mode === 'month' ? 'on' : ''}" data-action="rp-mode:month">Lună</button></div>
  <div class="flex between" style="margin-bottom:6px"><button class="iconbtn" data-action="rp-off:-1">‹</button><b style="font-size:15px;text-align:center">${R.label}</b><button class="iconbtn" data-action="rp-off:1" ${R.canNext ? '' : 'style="opacity:.3" disabled'}>›</button></div>
  <div class="kpis"><div><span>Venituri</span><b class="pos">${fmtNum(inc, 0)} lei</b></div><div><span>Cheltuieli</span><b>${fmtNum(exp, 0)} lei</b></div><div><span>Diferență</span><b class="${inc - exp < 0 ? 'neg' : 'pos'}">${inc - exp >= 0 ? '+' : ''}${fmtNum(inc - exp, 0)} lei</b></div></div>
  <div class="card chart"><h3>Pe ce s-au dus banii</h3>`;
  if (tot > 0) {
    h += donut(shown, tot) + '<div style="margin-top:10px">' + shown.map(x => `<div class="row" data-action="donut-cat:${x.key}"><span style="width:12px;height:12px;border-radius:4px;background:${x.color};flex:0 0 12px"></span><div class="mid"><b>${esc(x.label)}</b></div><div class="r">${lei(x.value)} · ${Math.round(x.value / tot * 100)}%</div></div>`).join('') + '</div>';
    if (RP.cat) {
      const c = cat(RP.cat); const ss = spendBySub(RP.cat, R.from, R.to); const st = Object.values(ss).reduce((a, b) => a + b, 0);
      h += `<div class="card" style="background:var(--card2)"><h3>${c.emoji} ${esc(c.name)} pe subcategorii <a data-action="donut-cat:">✕</a></h3>` + Object.entries(ss).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bud"><div class="top"><span>${esc(sub(c, k)?.name || '?')}</span><span class="muted">${lei(v)}</span></div><div class="bar"><i style="width:${v / st * 100}%;background:${c.color}"></i></div></div>`).join('') + '</div>';
    }
  } else h += '<div class="empty">Nicio cheltuială în perioada asta.</div>';
  h += '</div>';
  // bare
  let groups;
  if (RP.mode === 'month') { groups = []; for (let k = 5; k >= 0; k--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); const f = iso(d), t = dateWithDay(d.getFullYear(), d.getMonth(), 31); groups.push({ label: LUNI[d.getMonth()], inc: sumType('inc', f, t), exp: expensesIn(f, t) }); } }
  else groups = periodsList(6).map(p => ({ label: fmtD(p.start).split(' ').slice(0, 2).join(' '), inc: sumType('inc', p.start, p.end), exp: expensesIn(p.start, p.end) }));
  h += `<div class="card chart"><h3>Venituri vs cheltuieli</h3>${groupedBars(groups)}</div>`;
  // linie sold
  const pts = []; const start = addDays(today(), -89); const first = S.tx.reduce((m, t) => t.d < m ? t.d : m, today());
  const from = first > start ? first : start;
  let bal = available(addDays(from, -1)); const byDay = {}; for (const t of S.tx) if (t.d >= from) byDay[t.d] = (byDay[t.d] || 0) + availDelta(t);
  for (let d = from; d <= today(); d = addDays(d, 1)) { bal += byDay[d] || 0; pts.push({ d, v: r2(bal) }); }
  h += `<div class="card chart"><h3>Evoluția disponibilului (90 zile)</h3>${lineChart(pts)}</div>`;
  h += `<div class="card chart"><h3>Calendar cheltuieli</h3>${calendarHeat(R.from, R.to)}</div>`;
  return { top: hdr('Rapoarte'), body: h };
};

// ===== MAI MULT =====
SCREENS.more = () => {
  const imp = tips().filter(t => t.lvl === 'crit' || t.lvl === 'warn').length;
  const it = (e, l, s, a, badge = '') => `<div class="row" data-action="${a}"><div class="em">${e}</div><div class="mid"><b>${l}${badge}</b><span>${s}</span></div><div class="chev">›</div></div>`;
  const nb = S.categories.filter(c => c.budget > 0).length;
  const cl = cloudOn() ? (S.settings.lastCloud ? 'Cloud: ' + agoStr(S.settings.lastCloud) : 'Cloud activ') : (S.settings.lastBackup ? 'Ultimul: ' + agoStr(S.settings.lastBackup) : 'Niciun backup încă!');
  let h = `<div class="card">${it('💡', 'Sfaturi', 'Alerte, comparații, recomandări', 'go:tips', imp ? ' <span class="pill red">' + imp + '</span>' : '')}
  ${it('🎯', 'Bugete', nb + ' categorii cu buget', 'go:budgets')}
  ${it('💳', 'Card de credit & eMAG', 'Datorii totale ' + lei(totalDebt()), 'go:credits')}
  ${it('🐷', 'Obiective de economisire', 'Pus deoparte ' + lei(totalSaved()), 'go:goals')}
  ${it('🔁', 'Plăți recurente', S.recurring.length + ' active', 'go:recurring')}
  ${it('🤝', 'Împrumuturi', S.loans.filter(l => loanLeft(l.id) > 0).length + ' deschise', 'go:loans')}</div>
  <div class="card">${it('🏷️', 'Categorii & subcategorii', S.categories.length + ' categorii', 'go:categories')}
  ${it('💼', 'Surse de venit', S.sources.length + ' surse', 'go:sources')}
  ${it('⭐', 'Favorite', S.favorites.length + ' sume rapide', 'go:favorites')}
  ${it('⚙️', 'Setări', 'Curs EUR, început perioadă', 'go:settings')}
  ${it('💾', 'Backup & siguranța datelor', cl, 'go:backup', (!cloudOn() && Date.now() - (S.settings.lastBackup || 0) > 7 * 864e5) ? ' <span class="pill red">!</span>' : '')}</div>`;
  return { top: hdr('Mai mult'), body: h };
};
function agoStr(ts) { const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? 'acum' : m < 60 ? 'acum ' + m + ' min' : m < 1440 ? 'acum ' + Math.round(m / 60) + ' h' : 'acum ' + Math.round(m / 1440) + ' zile'; }

SCREENS.tips = () => {
  const t = tips();
  return { top: hdr('Sfaturi', 'Actualizate la fiecare deschidere'), body: t.map(a => `<div class="alert ${a.lvl}"><div class="ic">${a.ic}</div><div class="bd"><b>${esc(a.title)}</b>${esc(a.text)}</div></div>`).join('') };
};

SCREENS.budgets = () => {
  const p = currentPeriod(); const sp = spendByCat(p.start, p.end);
  const totB = S.categories.reduce((s, c) => s + (c.budget || 0), 0);
  const ps = periodsList(2); const lastInc = ps.length ? sumType('inc', ps[ps.length - 1].start, ps[ps.length - 1].end) : 0;
  let h = `<div class="card"><div class="flex between"><span class="muted">Total bugetat</span><b>${lei(totB)}</b></div>
  ${lastInc ? `<div class="flex between" style="margin-top:6px"><span class="muted">Venit perioada curentă</span><b>${lei(lastInc)}</b></div><div class="flex between" style="margin-top:6px"><span class="muted">Nealocat</span><b class="${lastInc - totB < 0 ? 'neg' : 'pos'}">${lei(lastInc - totB)}</b></div>` : ''}
  <div class="tiny" style="margin-top:8px">Bugetele se resetează la fiecare salariu. Perioada curentă: din ${fmtD(p.start)}.</div></div><div class="card">`;
  for (const c of S.categories) {
    const s = sp[c.id] || 0;
    h += `<div class="row"><div class="em">${c.emoji}</div><div class="mid"><b>${esc(c.name)}</b><span>Cheltuit ${lei(s)}</span></div>
    <input class="inp" style="width:120px;text-align:right" inputmode="decimal" placeholder="fără buget" value="${c.budget ? amtStr(c.budget) : ''}" data-budget="${c.id}"></div>`;
  }
  h += '</div>';
  return { top: hdr('Bugete', 'Sume fixe pe categorie'), body: h, after: () => $$('[data-budget]').forEach(i => i.onchange = () => { const c = cat(i.dataset.budget); const v = parseAmt(i.value); c.budget = v > 0 ? v : null; save(); }) };
};

// ===== CREDITE =====
SCREENS.credits = () => {
  let h = '';
  for (const c of S.credits) {
    if (c.kind === 'card') {
      const d = cardDebt(c.id), s = statementInfo(c), u = c.limit ? d / c.limit : 0;
      h += `<div class="card" data-action="go:credit:${c.id}"><h3>${c.emoji} ${esc(c.name)} <span class="chev">›</span></h3>
      <div class="flex between"><span class="muted">Datorie totală</span><b style="font-size:20px">${lei(d)}</b></div>
      <div class="bar" style="margin:10px 0 4px"><i style="width:${Math.min(100, u * 100)}%;background:${u > .8 ? 'var(--crit)' : u > .5 ? 'var(--warn)' : 'var(--accent)'}"></i></div>
      <div class="tiny">${Math.round(u * 100)}% din limita de ${lei(c.limit, 0)} · disponibil pe card ${lei(c.limit - d)}</div>
      <div class="alert ${s.overdue ? 'crit' : s.left > 0 ? 'warn' : 'good'}" style="margin-top:10px"><div class="ic">${s.overdue ? '⛔' : s.left > 0 ? '🗓️' : '✅'}</div><div class="bd"><b>${s.overdue ? 'Restanță: ' + lei(s.left) : s.left > 0 ? 'De plătit ' + lei(s.left) + ' până pe ' + fmtD(s.due) : 'Extrasul din ' + fmtD(s.st) + ' e achitat'}</b>Extras ${fmtD(s.st)}: ${lei(s.bal)} · plătit ${lei(s.paid)} · minim ${c.autoPct}%</div></div></div>`;
    } else {
      const d = walletDebt(c); const nx = upcomingInstallments().filter(x => x.w === c)[0];
      h += `<div class="card" data-action="go:credit:${c.id}"><h3>${c.emoji} ${esc(c.name)} <span class="chev">›</span></h3>
      <div class="flex between"><span class="muted">Datorie rămasă (rate)</span><b style="font-size:20px">${lei(d)}</b></div>
      <div class="tiny" style="margin-top:4px">Limită ${lei(c.limit, 0)} · ${c.plans.filter(p => p.inst.some(i => !i.paid)).length} comenzi active</div>
      ${nx ? `<div class="alert info" style="margin-top:10px"><div class="ic">🗓️</div><div class="bd"><b>Următoarea rată: ${lei(nx.i.a)} pe ${fmtD(nx.i.d)}</b>${esc(nx.p.name)} · rata ${nx.i.n}/${nx.p.count}</div></div>` : ''}</div>`;
    }
  }
  h += '<button class="btn sec" data-action="credit-new">+ Adaugă card / wallet</button>';
  return { top: hdr('Card de credit & eMAG'), body: h };
};
SCREENS.credit = id => {
  const c = credit(id); if (!c) return SCREENS.credits();
  let h = '';
  if (c.kind === 'card') {
    const s = statementInfo(c);
    h += `<div class="card"><div class="flex between"><span class="muted">Datorie totală acum</span><b style="font-size:22px">${lei(cardDebt(c.id))}</b></div>
    <div class="sp"></div><div class="row"><div class="mid"><b>Ultimul extras (${fmtD(s.st)})</b><span>Total de plată</span></div><div class="r">${lei(s.bal)}</div></div>
    <div class="row"><div class="mid"><b>Plătit de atunci</b></div><div class="r">${lei(s.paid)}</div></div>
    <div class="row"><div class="mid"><b>Rămas de plătit până pe ${fmtD(s.due)}</b><span>${s.overdue ? 'Scadența a trecut!' : s.daysToDue + ' zile rămase'}</span></div><div class="r ${s.overdue ? 'neg' : ''}"><b>${lei(s.left)}</b></div></div>
    <div class="row"><div class="mid"><b>Plată minimă (${c.autoPct}%)</b><span>Mai ai de plătit ${lei(s.minLeft)}</span></div><div class="r">${lei(s.bal * c.autoPct / 100)}</div></div>
    <div class="row"><div class="mid"><b>Perioada de grație</b><span>Ce cumperi azi intră în extrasul din ${fmtD(s.nextSt)}</span></div><div class="r">fără dobândă<br>până pe ${fmtD(s.graceDue)}</div></div>
    <div class="sp"></div><div class="two"><button class="btn" data-action="pay-card:${c.id}">Plătește</button><button class="btn sec" data-action="card-adj:${c.id}">Corectează datoria</button></div></div>`;
  } else {
    h += `<div class="card"><div class="flex between"><span class="muted">Datorie rămasă</span><b style="font-size:22px">${lei(walletDebt(c))}</b></div>
    <div class="tiny" style="margin-top:6px">Ratele se plătesc din: <b>${c.payFrom === 'avail' ? 'Disponibil' : esc(credit(c.payFrom)?.name || '')}</b> · <a class="link" data-action="wallet-from:${c.id}">schimbă</a></div></div>`;
    for (const p of c.plans) {
      const left = p.inst.filter(i => !i.paid); const nx = left[0];
      h += `<div class="card"><h3>${esc(p.name)} <span>${p.count} rate${left.length ? '' : ' <span class="pill green">achitat</span>'}</span></h3><div class="inst">${p.inst.map(i => `<div class="${i.paid ? 'paid' : i === nx ? 'next' : ''}">${i.paid ? '✓ ' : ''}${i.n}<b>${i.a != null ? fmtNum(i.a) : '—'}</b>${fmtD(i.d)}${i.est ? '*' : ''}</div>`).join('')}</div>
      <div class="flex between"><span class="tiny">Rămas ${lei(left.reduce((s, i) => s + (i.a || 0), 0))}</span><span class="flex">${nx ? `<button class="btn small" data-action="pay-inst:${c.id}:${p.id}:${nx.n}">Plătește rata ${nx.n}</button>` : ''}<button class="btn small sec" data-action="plan-edit:${c.id}:${p.id}">Editează</button></span></div></div>`;
    }
    h += `<div class="tiny" style="padding:0 6px 8px">* dată estimată (lunar). O poți corecta din „Editează”.</div><button class="btn sec" data-action="plan-new:${c.id}">+ Adaugă comandă în rate</button>`;
  }
  h += `<div class="sp"></div><button class="btn ghost" data-action="credit-edit:${c.id}">Setări ${esc(c.name)}</button>`;
  return { top: hdr(c.emoji + ' ' + esc(c.name)), body: h };
};

// ===== OBIECTIVE =====
SCREENS.goals = () => {
  let h = '';
  for (const g of S.goals) {
    const s = goalSaved(g.id), t = goalTarget(g); const p = t ? s / t : 0;
    h += `<div class="card"><div class="flex between"><b style="font-size:17px">${g.emoji} ${esc(g.name)}</b><span class="pill blue">${g.pct || 0}% din salariu</span></div>
    <div class="flex between" style="margin:10px 0 6px"><b style="font-size:20px">${lei(s)}</b><span class="muted">${t ? 'din ' + lei(t) : g.autoTarget ? 'ținta = 3 luni de cheltuieli (se calculează)' : 'fără țintă'}</span></div>
    ${t ? `<div class="bar"><i style="width:${Math.min(100, p * 100)}%;background:${g.color}"></i></div>` : ''}
    <div class="sp"></div><div class="flex"><button class="btn small" data-action="goal-in:${g.id}">+ Pune deoparte</button><button class="btn small sec" data-action="goal-out:${g.id}">Retrage</button><button class="btn small ghost" data-action="goal-edit:${g.id}">Editează</button></div></div>`;
  }
  h += '<button class="btn sec" data-action="goal-edit:">+ Obiectiv nou</button>';
  return { top: hdr('Obiective', 'Banii puși deoparte ies din disponibil'), body: h };
};

// ===== RECURENTE =====
SCREENS.recurring = () => {
  let h = '<div class="card">';
  if (!S.recurring.length) h += '<div class="empty">Nicio plată recurentă.<br>Adaugă facturile și abonamentele ca să primești reminder și să fie scăzute din „pe zi”.</div>';
  for (const r of S.recurring) { const c = cat(r.cat); h += `<div class="row" data-action="rec-edit:${r.id}"><div class="em">${c?.emoji || '🔁'}</div><div class="mid"><b>${esc(r.name)}</b><span>Pe ${r.day} ale lunii · următoarea ${fmtD(recNext(r))}${r.m !== 'avail' ? ' · 💳' : ''}</span></div><div class="r">${r.variable ? '~' : ''}${lei(r.amt)}</div></div>`; }
  h += '</div><button class="btn" data-action="rec-edit:">+ Plată recurentă</button>';
  const ideas = [['Curent', 'Facturi', 'Curent', true], ['Întreținere', 'Facturi', 'Întreținere (apă + căldură)', true], ['Internet / TV', 'Facturi', 'Internet / TV', false], ['Telefon', 'Facturi', 'Telefon', false], ['Netflix', 'Abonamente', 'Streaming video', false], ['Spotify', 'Abonamente', 'Muzică', false], ['Sală', 'Abonamente', 'Sală / sport', false], ['iCloud', 'Abonamente', 'Aplicații / cloud', false]];
  h += '<div class="card"><h3>Adăugare rapidă</h3><div class="chips wrap">' + ideas.filter(i => !S.recurring.some(r => r.name === i[0])).map(i => `<button class="chip" data-action="rec-idea:${i.join('|')}">+ ${i[0]}</button>`).join('') + '</div></div>';
  return { top: hdr('Plăți recurente', 'Reminder cu 3 zile înainte și în ziua scadenței'), body: h };
};

// ===== ÎMPRUMUTURI =====
SCREENS.loans = () => {
  let lent = 0, bor = 0; for (const l of S.loans) { const x = loanLeft(l.id); l.dir === 'lent' ? lent += x : bor += x; }
  let h = `<div class="kpis" style="grid-template-columns:1fr 1fr"><div><span>Îmi datorează alții</span><b class="pos">${lei(lent)}</b></div><div><span>Datorez eu</span><b class="${bor > 0 ? 'neg' : ''}">${lei(bor)}</b></div></div><div class="card">`;
  if (!S.loans.length) h += '<div class="empty">Niciun împrumut.</div>';
  for (const l of S.loans.slice().sort((a, b) => loanLeft(b.id) - loanLeft(a.id))) {
    const x = loanLeft(l.id);
    h += `<div class="row" data-action="loan-view:${l.id}"><div class="em">${l.dir === 'lent' ? '📤' : '📥'}</div><div class="mid"><b>${esc(l.person)}</b><span>${l.dir === 'lent' ? 'Îmi datorează' : 'Îi datorez'} · din ${fmtD(l.date)}${l.note ? ' · ' + esc(l.note) : ''}</span></div><div class="r">${x > 0 ? lei(x) : '<span class="pill green">achitat</span>'}</div></div>`;
  }
  h += '</div><div class="two"><button class="btn" data-action="loan-new:lent">📤 Am dat</button><button class="btn sec" data-action="loan-new:borrowed">📥 Am luat</button></div><div class="tiny" style="padding:8px 6px">Împrumuturile modifică disponibilul, dar nu bugetele.</div>';
  return { top: hdr('Împrumuturi'), body: h };
};

// ===== CATEGORII =====
SCREENS.categories = () => {
  const h = '<div class="card">' + S.categories.map(c => `<div class="row" data-action="go:cat:${c.id}"><div class="em">${c.emoji}</div><div class="mid"><b>${esc(c.name)}</b><span>${c.subs.map(s => esc(s.name)).join(', ')}</span></div><div class="chev">›</div></div>`).join('') + '</div><button class="btn" data-action="cat-new">+ Categorie nouă</button>';
  return { top: hdr('Categorii'), body: h };
};
SCREENS.cat = id => {
  const c = cat(id); if (!c) { NAV.stack.pop(); return SCREENS.categories(); }
  let h = `<div class="card"><div class="two" style="grid-template-columns:80px 1fr"><label class="f"><span>Emoji</span><input class="inp" id="ce" value="${esc(c.emoji)}" style="text-align:center;font-size:22px"></label><label class="f"><span>Nume</span><input class="inp" id="cn" value="${esc(c.name)}"></label></div>
  <label class="f"><span>Culoare</span><div class="chips wrap">${PAL.map(p => `<button class="chip ${c.color === p ? 'on' : ''}" data-action="cat-color:${c.id}:${p}"><i style="width:18px;height:18px;border-radius:6px;background:${p};display:inline-block"></i></button>`).join('')}</div></label></div>
  <div class="card"><h3>Subcategorii</h3>${c.subs.map(s => `<div class="row"><input class="inp" data-subname="${s.id}" value="${esc(s.name)}"><button class="iconbtn" data-action="sub-del:${c.id}:${s.id}">🗑️</button></div>`).join('')}
  <div class="row"><input class="inp" id="newsub" placeholder="Subcategorie nouă"><button class="iconbtn" data-action="sub-add:${c.id}">＋</button></div></div>
  <button class="btn danger" data-action="cat-del:${c.id}">Șterge categoria</button>`;
  return {
    top: hdr(c.emoji + ' ' + esc(c.name)), body: h, after: () => {
      $('#ce').onchange = e => { c.emoji = e.target.value.trim() || '🏷️'; save(); };
      $('#cn').onchange = e => { c.name = e.target.value.trim() || c.name; save(); };
      $$('[data-subname]').forEach(i => i.onchange = () => { const s = sub(c, i.dataset.subname); s.name = i.value.trim() || s.name; save(); });
    }
  };
};
SCREENS.sources = () => {
  let h = '<div class="card">' + S.sources.map(s => `<div class="row"><input class="inp" style="width:64px;text-align:center;font-size:20px" data-srce="${s.id}" value="${esc(s.emoji)}"><input class="inp" data-srcn="${s.id}" value="${esc(s.name)}">${s.salary ? '<span class="pill green">salariu</span>' : `<button class="iconbtn" data-action="src-del:${s.id}">🗑️</button>`}</div>`).join('') + '</div>';
  h += '<div class="card"><div class="row"><input class="inp" style="width:64px;text-align:center" id="nse" value="💵"><input class="inp" id="nsn" placeholder="Sursă nouă (ex. Freelance)"><button class="iconbtn" data-action="src-add">＋</button></div></div><div class="tiny" style="padding:0 6px">„Salariu” e sursa specială care pornește o perioadă nouă de buget.</div>';
  return { top: hdr('Surse de venit'), body: h, after: () => { $$('[data-srce]').forEach(i => i.onchange = () => { src(i.dataset.srce).emoji = i.value.trim() || '💵'; save(); }); $$('[data-srcn]').forEach(i => i.onchange = () => { src(i.dataset.srcn).name = i.value.trim() || 'Venit'; save(); }); } };
};
SCREENS.favorites = () => {
  let h = '<div class="card">';
  if (!S.favorites.length) h += '<div class="empty">Nicio sumă rapidă.<br>Deschide orice cheltuială din istoric și apasă „⭐ Salvează ca favorit”, sau adaugă una mai jos.</div>';
  for (const f of S.favorites) { const c = cat(f.cat); h += `<div class="row"><div class="em">${f.emoji}</div><div class="mid"><b>${esc(f.label)}</b><span>${esc(c?.name || '')} › ${esc(sub(c, f.sub)?.name || '')}</span></div><div class="r">${lei(f.a)}</div><button class="iconbtn" data-action="fav-del:${f.id}">🗑️</button></div>`; }
  h += '</div><button class="btn" data-action="fav-new">+ Favorit nou</button>';
  return { top: hdr('Favorite', 'Apar sus în ecranul „+”, salvezi dintr-un tap'), body: h };
};

// ===== SETĂRI =====
SCREENS.settings = () => {
  const h = `<div class="card"><label class="f"><span>Curs EUR → RON (îl actualizezi tu)</span><input class="inp" id="seur" inputmode="decimal" value="${amtStr(S.settings.eur)}"></label>
  <label class="f"><span>Începutul primei perioade (dacă n-ai încă salariu înregistrat)</span><input class="inp" type="date" id="sps" value="${S.settings.periodStart}"></label>
  <div class="tiny">Interval mediu între salarii: ${avgInterval()} zile · perioada curentă din ${fmtD(currentPeriod().start)}</div></div>
  <div class="card"><div class="row" data-action="adj-avail"><div class="em">⚖️</div><div class="mid"><b>Corectează disponibilul</b><span>Dacă suma din aplicație nu bate cu realitatea</span></div><div class="chev">›</div></div>
  <div class="row" data-action="go:guide"><div class="em">📲</div><div class="mid"><b>Ghid instalare & siguranță</b><span>Cum să nu pierzi niciodată datele</span></div><div class="chev">›</div></div></div>
  <div class="card"><div class="row" data-action="reset-all"><div class="em">🧨</div><div class="mid"><b style="color:#ff6b6b">Șterge tot și ia-o de la capăt</b><span>Se salvează un instantaneu înainte</span></div></div></div>
  <div class="tiny" style="text-align:center">Portofel v${APP_VERSION} · datele stau doar pe acest telefon${cloudOn() ? ' + copie în contul tău GitHub' : ''}</div>`;
  return { top: hdr('Setări'), body: h, after: () => { $('#seur').onchange = e => { const v = parseAmt(e.target.value); if (v > 0) { S.settings.eur = v; save(); toast('Curs salvat: ' + fmtNum(v, 4)); } }; $('#sps').onchange = e => { if (e.target.value) { S.settings.periodStart = e.target.value; save(); } }; } };
};

SCREENS.backup = () => {
  const lb = S.settings.lastBackup;
  let h = `<div class="card"><h3>1. Backup în cloud (automat) ${cloudOn() ? '<span class="pill green">activ</span>' : '<span class="pill red">inactiv</span>'}</h3>
  <p class="muted" style="font-size:14px;margin-top:0">La fiecare modificare, o copie se salvează în depozitul tău <b>privat</b> GitHub „portofel-date” (doar tu ai acces). Dacă pierzi telefonul sau se șterge aplicația, reinstalezi și apeși „Restaurează din cloud”.</p>
  ${cloudOn() ? `<div class="tiny">Ultima sincronizare: ${S.settings.lastCloud ? agoStr(S.settings.lastCloud) : 'încă nu'}${S.settings.cloudErr ? '<br><span class="neg">Eroare: ' + esc(S.settings.cloudErr) + '</span>' : ''}</div><div class="sp"></div>
  <div class="two"><button class="btn small" data-action="cloud-push">Sincronizează acum</button><button class="btn small sec" data-action="cloud-off">Dezactivează</button></div>`
      : `<label class="f"><span>Codul de acces GitHub (începe cu github_pat_)</span><input class="inp" id="tok" placeholder="github_pat_…" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(SECRET.token || '')}"></label><button class="btn" data-action="cloud-on">Activează backup-ul în cloud</button><div class="tiny" style="margin-top:6px">Pașii sunt în Setări → Ghid. Codul NU intră în fișierele de backup.</div>`}
  <div class="sp"></div><button class="btn sec" data-action="cloud-pull">☁️ Restaurează din cloud</button></div>
  <div class="card"><h3>2. Fișier de backup (manual)</h3><p class="muted" style="font-size:14px;margin-top:0">Se deschide meniul Share. Alege „Salvează în Fișiere” → iCloud Drive.</p>
  <div class="tiny">Ultimul: ${lb ? agoStr(lb) + ' (' + new Date(lb).toLocaleDateString('ro-RO') + ')' : 'niciodată'}</div><div class="sp"></div>
  <button class="btn" data-action="export">💾 Salvează backup</button><div class="sp"></div>
  <label class="btn sec" style="cursor:pointer">📂 Restaurează din fișier<input type="file" id="impf" accept=".json,application/json" hidden></label></div>
  <div class="card"><h3>3. Instantanee automate</h3><p class="muted" style="font-size:14px;margin-top:0">Ultimele 10 copii interne, făcute la deschiderea aplicației și înainte de orice restaurare.</p><div id="snaps" class="tiny">Se încarcă…</div></div>
  <div class="card"><h3>Starea stocării</h3><div id="pers" class="tiny">…</div></div>`;
  return {
    top: hdr('Backup & siguranță'), body: h, after: async () => {
      $('#impf').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try { const d = parseBackup(await f.text()); if (confirm('Restaurez backup-ul cu ' + d.tx.length + ' tranzacții? Datele actuale se salvează într-un instantaneu.')) { await importData(d); toast('Backup restaurat ✅'); NAV.stack = []; NAV.tab = 'home'; render(); } }
        catch (err) { alert(err.message); }
      };
      const sn = await getSnaps();
      $('#snaps').innerHTML = sn.length ? sn.map(s => `<div class="row"><div class="mid"><b>${new Date(s.ts).toLocaleString('ro-RO')}</b><span>${s.n} tranzacții · ${esc(s.reason)}</span></div><button class="btn small sec" data-action="snap:${s.ts}">Revino</button></div>`).join('') : 'Niciun instantaneu încă.';
      let pers = false, est = null; try { pers = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false; est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (e) { }
      $('#pers').innerHTML = `Mod aplicație (iconiță): <b>${isStandalone() ? '✅ da' : '❌ nu'}</b><br>Stocare persistentă: <b>${pers ? '✅ da' : '⚠️ nu a fost acordată (normal pe unele versiuni iOS; backup-ul te protejează)'}</b>${est ? '<br>Spațiu folosit: ' + Math.round((est.usage || 0) / 1024) + ' KB' : ''}<br>Tranzacții: ${S.tx.length}`;
    }
  };
};

SCREENS.guide = () => ({
  top: hdr('Ghid & siguranță'), body: `<div class="card" style="font-size:15px;line-height:1.5">
  <b>Reguli ca să nu pierzi niciodată datele:</b><ol style="padding-left:20px">
  <li>Deschide Portofel <b>doar din iconița de pe ecran</b>. Safari are altă memorie.</li>
  <li><b>Nu șterge iconița</b> de pe ecran – asta șterge și datele ei.</li>
  <li>Nu folosi Setări → Safari → „Șterge istoricul și datele site-urilor”.</li>
  <li>Activează <b>backup-ul în cloud</b> (Mai mult → Backup). Păstrează codul GitHub în Notițe/Parole.</li>
  <li>Din când în când, salvează și un fișier de backup în iCloud Drive.</li></ol>
  <b>Backup în cloud (o singură dată):</b><ol style="padding-left:20px">
  <li>Pe github.com → <b>+</b> → New repository → nume <b>portofel-date</b> → <b>Private</b> → Create.</li>
  <li>Poza de profil → Settings → Developer settings → Personal access tokens → <b>Fine-grained tokens</b> → Generate new token.</li>
  <li>Nume „Portofel”, Expiration cât mai lung, Repository access: <b>Only select repositories → portofel-date</b>.</li>
  <li>Permissions → Repository permissions → <b>Contents: Read and write</b> → Generate token.</li>
  <li>Copiază codul (github_pat_…) → Mai mult → Backup → lipește → Activează. Păstrează-l și în Notițe/Parole.</li></ol>
  <b>Reinstalare pe telefon nou:</b> deschide adresa în Safari → Share → Add to Home Screen → deschide iconița → „Restaurează din cloud”.</div>` });
