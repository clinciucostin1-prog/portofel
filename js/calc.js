// ---------- calcule ----------
// tipuri tranzacții (t):
// exp  cheltuială  {a,cat,sub,m:'avail'|creditId}
// inc  venit       {a,src,np:true dacă pornește perioadă nouă}
// ref  retur       {a,cat,sub,m}
// cpay plată credit{a,to:creditId,from:'avail'|creditId,plan,n}
// gin / gout  pune deoparte / retrage   {a,goal}
// loan împrumut nou {a,loan}   lrep  rambursare {a,loan}
// adj  corecție sold disponibil (+/-)   cadj  corecție datorie card {a,to}
const cat = id => S.categories.find(c => c.id === id);
const sub = (c, id) => c && c.subs.find(s => s.id === id);
const src = id => S.sources.find(s => s.id === id);
const credit = id => S.credits.find(c => c.id === id);
const goal = id => S.goals.find(g => g.id === id);
const loanOf = id => S.loans.find(l => l.id === id);
const cards = () => S.credits.filter(c => c.kind === 'card');
const wallets = () => S.credits.filter(c => c.kind === 'bnpl');

function availDelta(t) {
  switch (t.t) {
    case 'exp': return t.m === 'avail' || !t.m ? -t.a : 0;
    case 'ref': return t.m === 'avail' || !t.m ? t.a : 0;
    case 'inc': return t.a;
    case 'cpay': return (t.from || 'avail') === 'avail' ? -t.a : 0;
    case 'gin': return -t.a;
    case 'gout': return t.a;
    case 'loan': { const l = loanOf(t.loan); return l && l.dir === 'borrowed' ? t.a : -t.a; }
    case 'lrep': { const l = loanOf(t.loan); return l && l.dir === 'borrowed' ? -t.a : t.a; }
    case 'adj': return t.a;
  }
  return 0;
}
function available(upTo) { let s = 0; for (const t of S.tx) if (!upTo || t.d <= upTo) s += availDelta(t); return r2(s); }

function cardDelta(t, id) {
  if (t.t === 'exp' && t.m === id) return t.a;
  if (t.t === 'ref' && t.m === id) return -t.a;
  if (t.t === 'cpay' && t.to === id) return -t.a;
  if (t.t === 'cpay' && t.from === id) return t.a;
  if (t.t === 'cadj' && t.to === id) return t.a;
  return 0;
}
function cardDebt(id, upTo) { let s = 0; for (const t of S.tx) if (!upTo || t.d <= upTo) s += cardDelta(t, id); return r2(s); }
function walletDebt(w) { let s = 0; for (const p of w.plans) for (const i of p.inst) if (!i.paid) s += i.a || 0; return r2(s); }
function creditDebt(c) { return c.kind === 'card' ? cardDebt(c.id) : walletDebt(c); }
function totalDebt() { return r2(S.credits.reduce((s, c) => s + creditDebt(c), 0)); }
function goalSaved(id) { let s = 0; for (const t of S.tx) if (t.goal === id) s += t.t === 'gin' ? t.a : t.t === 'gout' ? -t.a : 0; return r2(s); }
function totalSaved() { return r2(S.goals.reduce((s, g) => s + goalSaved(g.id), 0)); }
function loanLeft(id) { let s = 0; for (const t of S.tx) if (t.loan === id) s += t.t === 'loan' ? t.a : -t.a; return r2(s); }

// ---------- perioade (de la salariu la salariu) ----------
function periodStarts() {
  const set = new Set([S.settings.periodStart]);
  for (const t of S.tx) if (t.t === 'inc' && t.np) set.add(t.d);
  return [...set].sort();
}
function currentPeriod(ref = today()) {
  const st = periodStarts().filter(d => d <= ref);
  const start = st.length ? st[st.length - 1] : S.settings.periodStart;
  return { start, end: ref };
}
function avgInterval() {
  const st = periodStarts();
  if (st.length < 2) return 30;
  const ds = []; for (let i = 1; i < st.length; i++) { const d = diffDays(st[i - 1], st[i]); if (d >= 20) ds.push(d); }
  const last = ds.slice(-6);
  return last.length ? Math.round(last.reduce((a, b) => a + b, 0) / last.length) : 30;
}
function nextSalary() {
  const p = currentPeriod();
  const n = addDays(p.start, avgInterval());
  const left = diffDays(today(), n);
  return { date: n, left: Math.max(1, left), late: left <= 0 };
}
function periodsList(n = 6) { // ultimele n perioade complete + curenta
  const st = periodStarts(); const out = [];
  for (let i = 0; i < st.length; i++) out.push({ start: st[i], end: i + 1 < st.length ? addDays(st[i + 1], -1) : today() });
  return out.filter(p => p.start <= today()).slice(-n);
}

// cheltuieli pe categorii într-un interval
function spendByCat(from, to) {
  const m = {};
  for (const t of S.tx) {
    if (t.d < from || t.d > to) continue;
    if (t.t === 'exp') m[t.cat] = (m[t.cat] || 0) + t.a;
    else if (t.t === 'ref') m[t.cat] = (m[t.cat] || 0) - t.a;
  }
  return m;
}
function spendBySub(catId, from, to) {
  const m = {};
  for (const t of S.tx) {
    if (t.d < from || t.d > to || t.cat !== catId) continue;
    if (t.t === 'exp') m[t.sub] = (m[t.sub] || 0) + t.a; else if (t.t === 'ref') m[t.sub] = (m[t.sub] || 0) - t.a;
  }
  return m;
}
function sumType(type, from, to) { let s = 0; for (const t of S.tx) if (t.t === type && t.d >= from && t.d <= to) s += t.a; return r2(s); }
function expensesIn(from, to) { return r2(sumType('exp', from, to) - sumType('ref', from, to)); }

// ---------- card de credit: extras, scadență, grație ----------
function statementInfo(c, ref = today()) {
  const d = parseD(ref);
  let st = dateWithDay(d.getFullYear(), d.getMonth(), c.stDay);
  if (st > ref) st = dateWithDay(d.getFullYear(), d.getMonth() - 1, c.stDay);
  const stD = parseD(st);
  const due = dateWithDay(stD.getFullYear(), stD.getMonth() + 1, c.dueDay);
  const bal = Math.max(0, cardDebt(c.id, st));
  let paid = 0; for (const t of S.tx) if (t.t === 'cpay' && t.to === c.id && t.d > st) paid += t.a;
  const left = r2(Math.max(0, bal - paid));
  const min = r2(Math.min(left, bal * (c.autoPct || 10) / 100));
  const minLeft = r2(Math.max(0, bal * (c.autoPct || 10) / 100 - paid));
  // grație: ce cumperi azi intră în extrasul următor
  let nst = dateWithDay(d.getFullYear(), d.getMonth(), c.stDay); if (nst < ref) nst = dateWithDay(d.getFullYear(), d.getMonth() + 1, c.stDay);
  const nD = parseD(nst);
  const graceDue = dateWithDay(nD.getFullYear(), nD.getMonth() + 1, c.dueDay);
  return { st, due, bal: r2(bal), paid: r2(paid), left, min, minLeft, daysToDue: diffDays(ref, due), overdue: ref > due && left > 0.009, nextSt: nst, graceDue };
}
function upcomingInstallments(days = 9999) {
  const out = []; const lim = addDays(today(), days);
  for (const w of wallets()) for (const p of w.plans) for (const i of p.inst) if (!i.paid && i.d <= lim) out.push({ w, p, i });
  return out.sort((a, b) => a.i.d < b.i.d ? -1 : 1);
}

// ---------- recurente ----------
function recNext(r) {
  let d = r.start;
  if (r.last) d = addMonthsKeepDay(r.last, 1, r.day);
  return d;
}
function recPending(daysAhead = 3) {
  const t = today(), lim = addDays(t, daysAhead);
  return S.recurring.filter(r => { const n = recNext(r); return n <= lim && (!r.snooze || r.snooze <= t); })
    .map(r => ({ r, due: recNext(r) })).sort((a, b) => a.due < b.due ? -1 : 1);
}
function recDueUntil(date) { // sumă recurente neplătite până la data dată
  let s = 0;
  for (const r of S.recurring) { let d = recNext(r); let k = 0; while (d <= date && k < 12) { s += r.amt || 0; d = addMonthsKeepDay(d, 1, r.day); k++; } }
  return r2(s);
}

// ---------- cât poți cheltui pe zi ----------
function dailyInfo() {
  const ns = nextSalary();
  const av = available();
  const cardD = r2(cards().reduce((s, c) => s + Math.max(0, cardDebt(c.id)), 0));
  const inst = r2(upcomingInstallments(diffDays(today(), ns.date)).reduce((s, x) => s + (x.i.a || 0), 0));
  const rec = recDueUntil(ns.date);
  const free = r2(av - cardD - inst - rec);
  return { av, cardD, inst, rec, free, days: ns.left, perDay: r2(free / ns.left), next: ns };
}

// ---------- obiective ----------
function avgMonthlyExpense() {
  const ps = periodsList(4).filter(p => p.end < today() || diffDays(p.start, p.end) >= 10);
  let tot = 0, days = 0;
  for (const p of ps) { tot += expensesIn(p.start, p.end); days += diffDays(p.start, p.end) + 1; }
  return days >= 10 ? r2(tot / days * 30) : 0;
}
function goalTarget(g) { if (g.autoTarget) { const m = avgMonthlyExpense(); return m ? r2(m * 3) : null; } return g.target; }

// ---------- frecvență categorii / sugestie ----------
function catFreq() {
  const f = {}; const lim = addDays(today(), -90);
  for (const t of S.tx) if (t.t === 'exp' && t.d >= lim) f[t.cat] = (f[t.cat] || 0) + 1;
  return f;
}
function sortedCats() {
  const f = catFreq(); const order = S.categories.map((c, i) => [c, i]);
  return order.sort((a, b) => (f[b[0].id] || 0) - (f[a[0].id] || 0) || a[1] - b[1]).map(x => x[0]);
}
function subFreq(catId) { const f = {}; for (const t of S.tx) if (t.t === 'exp' && t.cat === catId) f[t.sub] = (f[t.sub] || 0) + 1; return f; }
function suggestion() {
  const ex = S.tx.filter(t => t.t === 'exp' && cat(t.cat)).sort((a, b) => b.ts - a.ts);
  if (!ex.length) return null;
  const last = ex[0];
  const f = {}; for (const t of ex.slice(0, 40)) { const k = t.cat + '|' + t.sub; f[k] = (f[k] || 0) + 1; }
  const top = Object.entries(f).sort((a, b) => b[1] - a[1])[0][0].split('|');
  const res = [{ cat: last.cat, sub: last.sub }];
  if (top[0] !== last.cat || top[1] !== last.sub) res.push({ cat: top[0], sub: top[1] });
  return res.filter(x => sub(cat(x.cat), x.sub));
}

// ---------- alerte urgente (Acasă) + sfaturi (secțiune) ----------
function budgetStatus() {
  const p = currentPeriod(); const sp = spendByCat(p.start, p.end);
  return S.categories.filter(c => c.budget > 0).map(c => ({ c, spent: r2(sp[c.id] || 0), pct: (sp[c.id] || 0) / c.budget }));
}
function urgentAlerts() {
  const out = [];
  for (const c of cards()) {
    const s = statementInfo(c);
    if (s.overdue) out.push({ lvl: 'crit', ic: '⛔', title: c.name + ': plata din ' + fmtD(s.due) + ' nu e înregistrată', text: 'De plătit ' + lei(s.left) + ' (minim ' + lei(s.minLeft) + '). Dacă ai plătit deja, înregistrează plata.', act: [['Înregistrează plata', 'pay-card:' + c.id]] });
    else if (s.left > 0 && s.daysToDue <= 7) out.push({ lvl: 'warn', ic: '💳', title: c.name + ': scadență ' + (s.daysToDue === 0 ? 'AZI' : 'în ' + s.daysToDue + ' zile') + ' (' + fmtD(s.due) + ')', text: 'Plătește integral ' + lei(s.left) + ' ca să nu plătești dobândă. Minim: ' + lei(s.minLeft) + '.', act: [['Plătește', 'pay-card:' + c.id]] });
  }
  for (const x of upcomingInstallments(3)) {
    const d = diffDays(today(), x.i.d);
    out.push({ lvl: d < 0 ? 'crit' : 'warn', ic: '🟦', title: x.w.name + ': rata ' + x.i.n + '/' + x.p.count + ' ' + (d < 0 ? 'restantă din ' + fmtD(x.i.d) : d === 0 ? 'azi' : 'pe ' + fmtD(x.i.d)), text: lei(x.i.a) + ' · ' + x.p.name, act: [['Am plătit', 'pay-inst:' + x.w.id + ':' + x.p.id + ':' + x.i.n]] });
  }
  for (const b of budgetStatus()) if (b.pct > 1) out.push({ lvl: 'crit', ic: b.c.emoji, title: 'Buget depășit: ' + b.c.name, text: 'Cu ' + lei(b.spent - b.c.budget) + ' peste ' + lei(b.c.budget) + '.' });
  return out;
}
function tips() {
  const out = []; const p = currentPeriod(); const ns = nextSalary(); const daysIn = diffDays(p.start, today()) + 1;
  const total = diffDays(p.start, ns.date) || 30;
  // bugete
  for (const b of budgetStatus()) {
    if (b.pct >= 1) out.push({ lvl: 'crit', ic: '🔴', title: 'Ai depășit bugetul de ' + b.c.name, text: 'Ai cheltuit ' + lei(b.spent) + ' din ' + lei(b.c.budget) + '. Mai sunt ~' + ns.left + ' zile până la salariu.' });
    else if (b.pct >= .8) out.push({ lvl: 'warn', ic: '🟠', title: 'Ai consumat ' + Math.round(b.pct * 100) + '% din bugetul de ' + b.c.name, text: 'Mai ai ' + lei(b.c.budget - b.spent) + ' pentru ~' + zile(ns.left) + ' (≈ ' + lei((b.c.budget - b.spent) / ns.left) + '/zi).' });
    else if (daysIn / total > .3 && b.pct > daysIn / total + .2) out.push({ lvl: 'info', ic: '📈', title: b.c.name + ': cheltui mai repede decât perioada', text: 'Ești la ' + Math.round(b.pct * 100) + '% din buget după ' + Math.round(daysIn / total * 100) + '% din perioadă.' });
  }
  // zi
  const di = dailyInfo();
  if (di.perDay < 0) out.push({ lvl: 'crit', ic: '⚠️', title: 'Banii reali sunt pe minus', text: 'Disponibilul (' + lei(di.av) + ') nu acoperă datoria pe card (' + lei(di.cardD) + '), ratele (' + lei(di.inst) + ') și facturile (' + lei(di.rec) + ') până la salariu. Prioritizează plata cardului și redu cheltuielile opționale.' });
  // card credit
  for (const c of cards()) {
    const d = Math.max(0, cardDebt(c.id)); const u = c.limit ? d / c.limit : 0;
    if (u >= .8) out.push({ lvl: 'warn', ic: '💳', title: 'Folosești ' + Math.round(u * 100) + '% din limita cardului', text: 'Peste 30% utilizare e considerată ridicată. Încearcă să reduci datoria sub ' + lei(c.limit * .3, 0) + '.' });
    const s = statementInfo(c);
    if (c.autoPct && c.autoPct < 100 && s.bal > 0) out.push({ lvl: 'info', ic: '💡', title: 'Plata automată de ' + c.autoPct + '% nu te scapă de dobândă', text: 'Dacă plătești doar minimul, banca aplică dobândă la tot restul. Plătește integral ' + lei(s.bal) + ' până pe ' + fmtD(s.due) + ' ca să folosești perioada de grație gratuit.' });
    out.push({ lvl: 'info', ic: '🗓️', title: 'Perioada de grație: ' + c.name, text: 'Ce cumperi azi pe card intră în extrasul din ' + fmtD(s.nextSt) + ' și poate fi plătit fără dobândă până pe ' + fmtD(s.graceDue) + '.' });
  }
  for (const w of wallets()) { const n = upcomingInstallments(30).filter(x => x.w === w); if (n.length) out.push({ lvl: 'info', ic: '🟦', title: w.name + ': ' + n.length + ' rate în următoarele 30 de zile', text: 'Total ' + lei(n.reduce((s, x) => s + (x.i.a || 0), 0)) + '. Datorie totală rămasă: ' + lei(walletDebt(w)) + '.' }); }
  // comparație cu perioada trecută (în același punct, pe zi)
  const ps = periodsList(2);
  if (ps.length === 2) {
    const prev = ps[0], cur = ps[1];
    const n = diffDays(cur.start, today());
    const pEnd = addDays(prev.start, Math.min(n, diffDays(prev.start, prev.end)));
    const a = spendByCat(cur.start, today()), b = spendByCat(prev.start, pEnd);
    for (const c of S.categories) {
      const x = a[c.id] || 0, y = b[c.id] || 0;
      if (y >= 50 && x > y * 1.3) out.push({ lvl: 'info', ic: '↗️', title: c.name + ': +' + Math.round((x / y - 1) * 100) + '% față de perioada trecută', text: lei(x) + ' acum vs ' + lei(y) + ' în același punct al perioadei trecute.' });
      else if (y >= 50 && x < y * .7 && n >= 7) out.push({ lvl: 'good', ic: '👏', title: c.name + ': −' + Math.round((1 - x / y) * 100) + '% față de perioada trecută', text: 'Bravo! ' + lei(x) + ' acum vs ' + lei(y) + '.' });
    }
    const tp = expensesIn(prev.start, prev.end) / (diffDays(prev.start, prev.end) + 1), tc = expensesIn(cur.start, today()) / (n + 1);
    if (tp > 0) out.push({ lvl: tc > tp * 1.15 ? 'warn' : 'info', ic: '📊', title: 'Media pe zi: ' + lei(tc) + ' (perioada trecută ' + lei(tp) + ')', text: tc > tp ? 'Cheltui mai mult pe zi decât perioada trecută.' : 'Cheltui mai puțin pe zi decât perioada trecută.' });
  }
  // 50/30/20
  const NEEDS = ['Mâncare', 'Facturi', 'Locuință', 'Transport', 'Sănătate', 'Bancă', 'Educație', 'Casă & întreținere'];
  const lastP = periodsList(2)[0];
  if (lastP) {
    const inc = sumType('inc', lastP.start, lastP.end);
    if (inc > 0) {
      const sp = spendByCat(lastP.start, lastP.end); let needs = 0, wants = 0;
      for (const c of S.categories) (NEEDS.includes(c.name) ? (needs += sp[c.id] || 0) : (wants += sp[c.id] || 0));
      const saved = sumType('gin', lastP.start, lastP.end) - sumType('gout', lastP.start, lastP.end);
      out.push({ lvl: 'info', ic: '⚖️', title: 'Regula 50/30/20 (perioada din ' + fmtD(lastP.start) + ')', text: 'Necesități ' + Math.round(needs / inc * 100) + '% (țintă ≤50%) · Dorințe ' + Math.round(wants / inc * 100) + '% (≤30%) · Economii ' + Math.round(saved / inc * 100) + '% (≥20%), din venit ' + lei(inc) + '.' });
    }
  }
  // fond urgență
  const eg = goal('emergency');
  if (eg) { const t = goalTarget(eg), s = goalSaved(eg.id); if (t) out.push({ lvl: s >= t ? 'good' : 'info', ic: '🛟', title: 'Fond de urgență: ' + Math.round(s / t * 100) + '%', text: 'Ai ' + lei(s) + ' din ' + lei(t) + ' (3 luni de cheltuieli). ' + (s < t ? 'Un fond de urgență te protejează să nu ajungi pe cardul de credit la o neprevăzută.' : 'Excelent, ești acoperit!') }); }
  out.push({ lvl: 'info', ic: '💡', title: 'Plătește-te pe tine primul', text: 'Pune deoparte procentul pentru economii imediat când intră salariul, nu ce rămâne la final de lună.' });
  if (S.recurring.length === 0) out.push({ lvl: 'info', ic: '🔁', title: 'Adaugă facturile și abonamentele recurente', text: 'Așa „Cât poți cheltui pe zi” ține cont de ele. Mai mult → Recurente.' });
  // backup
  if (!cloudOn() && Date.now() - (S.settings.lastBackup || 0) > 7 * 864e5) out.unshift({ lvl: 'warn', ic: '💾', title: 'Fă un backup', text: 'N-ai salvat un backup de peste 7 zile. Mai mult → Backup.' });
  if (cloudOn() && S.settings.cloudErr) out.unshift({ lvl: 'crit', ic: '☁️', title: 'Backup-ul în cloud nu merge', text: S.settings.cloudErr });
  const rank = { crit: 0, warn: 1, good: 2, info: 3 };
  return out.sort((a, b) => rank[a.lvl] - rank[b.lvl]);
}
function hasImportantTips() { return tips().some(t => t.lvl === 'crit' || t.lvl === 'warn'); }
