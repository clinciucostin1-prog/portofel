// ---------- acțiuni, pornire ----------
const APP_VERSION = '1.0.0';
function isStandalone() { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; }

const ACT = {
  'tab': n => { NAV.tab = n; NAV.stack = []; closeSheet(); render(); scrollTo(0, 0); },
  'go': s => go(s), 'back': () => back(),
  'open-add': () => openAdd('exp'), 'close-sheet': () => closeSheet(), 'open-salary': () => openSalary(),
  'key': k => pressKey(k),
  'add-mode': m => { ADD = newAdd(m); renderAdd(); },
  'add-date': d => { ADD.d = d; renderAdd(); },
  'add-cur': () => { if (ADD.cur === 'RON') { ADD.cur = 'EUR'; const r = prompt('Curs EUR → RON', amtStr(S.settings.eur)); const v = parseAmt(r); if (v > 0) { ADD.rate = v; S.settings.eur = v; save(); } } else ADD.cur = 'RON'; renderAdd(); },
  'add-note': () => { const n = prompt('Notă', ADD.note); if (n !== null) { ADD.note = n; renderAdd(); } },
  'add-m': m => { ADD.m = m; renderAdd(); },
  'add-rates': n => { ADD.rates = +n; if (+n === 1) ADD.first = addDays(ADD.d, 30); renderAdd(); },
  'add-next': () => { if (addAmount() > 0) { ADD.step = 2; renderAdd(); } },
  'add-step': n => { ADD.step = +n; renderAdd(); },
  'add-cat': id => { ADD.cat = id; ADD.step = 3; haptic(5); renderAdd(); },
  'add-sub': id => finishExpense(ADD.cat, id),
  'add-quick': (c, s) => finishExpense(c, s),
  'add-newsub': cid => { const n = prompt('Nume subcategorie nouă'); if (n && n.trim()) { const s = { id: uid(), name: n.trim() }; const c = cat(cid); c.subs.splice(Math.max(0, c.subs.length - 1), 0, s); save(); finishExpense(cid, s.id); } },
  'add-src': id => finishIncome(id),
  'fav-use': id => { const f = S.favorites.find(x => x.id === id); ADD.expr = amtStr(f.a); ADD.cur = 'RON'; finishExpense(f.cat, f.sub); },
  'go-sources': () => { closeSheet(); NAV.tab = 'more'; NAV.stack = ['sources']; render(); },
  'go-credit': id => { closeSheet(); NAV.tab = 'more'; NAV.stack = ['credits', 'credit:' + id]; render(); },
  'tab-hist-close': () => { closeSheet(); ACT.tab('history'); toast('Atinge cheltuiala → ↩️ Retur'); },
  'goal-pick': dir => { const h = '<h2>' + (dir === 'in' ? 'Pune deoparte în…' : 'Retrage din…') + '</h2><div class="card">' + S.goals.map(g => `<div class="row" data-action="goal-${dir}:${g.id}"><div class="em">${g.emoji}</div><div class="mid"><b>${esc(g.name)}</b><span>${lei(goalSaved(g.id))}</span></div><div class="chev">›</div></div>`).join('') + '</div>'; openSheet(h); },
  'loan-pick': () => openSheet('<h2>🤝 Împrumut</h2><div class="two"><button class="btn" data-action="loan-new:lent">📤 Am dat</button><button class="btn sec" data-action="loan-new:borrowed">📥 Am luat</button></div><div class="sp"></div>' + (S.loans.length ? '<div class="card">' + S.loans.filter(l => loanLeft(l.id) > 0).map(l => `<div class="row" data-action="loan-view:${l.id}"><div class="mid"><b>${esc(l.person)}</b><span>${l.dir === 'lent' ? 'îmi datorează' : 'îi datorez'}</span></div><div class="r">${lei(loanLeft(l.id))}</div></div>`).join('') + '</div>' : '')),
  'sal-date': d => { ADD.d = d; renderSalary(); },
  'sal-save': () => finishIncome('salary'),
  // istoric
  'hf': (k, v) => { HF[k] = v; render(); },
  'hf-cat': () => { if (HF.cat) { HF.cat = ''; render(); } else pickCatSheet(id => { HF.cat = id; render(); }); },
  'hist-cat': id => { HF.cat = id; HF.range = 'period'; HF.type = 'all'; NAV.tab = 'history'; NAV.stack = []; render(); scrollTo(0, 0); },
  // rapoarte
  'rp-mode': m => { RP.mode = m; RP.off = 0; RP.cat = ''; render(); },
  'rp-off': n => { const R = reportRange(); if (+n > 0 && !R.canNext) return; if (+n < 0 && RP.mode === 'period' && R.canPrev === false) return; RP.off += +n; RP.cat = ''; render(); },
  'donut-cat': id => { RP.cat = RP.cat === id ? '' : id; render(); },
  // tranzacții
  'edit-tx': id => { if (Date.now() - (window._swipeAt || 0) < 400) return; openEditTx(id); },
  'tx-save': id => saveEditTx(id),
  'tx-del': id => { closeSheet(); askDelete(id); render(); },
  'tx-refund': id => openRefund(id),
  'tx-fav': id => { const t = S.tx.find(x => x.id === id); const c = cat(t.cat); openFavNew({ label: sub(c, t.sub)?.name || '', emoji: c.emoji, a: t.a, cat: t.cat, sub: t.sub }); },
  'refund-save': id => { const t = S.tx.find(x => x.id === id); const a = parseAmt(val('rA')); if (!(a > 0)) return; addTx({ t: 'ref', a, cat: t.cat, sub: t.sub, m: val('rM'), d: val('rD'), note: t.note }); closeSheet(); render(); toast('↩️ Retur ' + lei(a) + ' înregistrat'); },
  'toggle-sw': (...a) => a[a.length - 1].classList.toggle('on'),
  'setv': (id, v) => { $('#' + id).value = amtStr(+v); },
  // credite
  'pay-card': id => openPayCard(id),
  'paycard-save': id => { const a = parseAmt(val('pA')); if (!(a > 0)) return alert('Sumă invalidă'); addTx({ t: 'cpay', a, to: id, from: val('pF'), d: val('pD') }); closeSheet(); render(); haptic(15); toast('💳 Plată ' + lei(a) + ' înregistrată'); },
  'pay-inst': (w, p, n) => openPayInst(w, p, n),
  'payinst-save': (wid, pid, n) => { const w = credit(wid); const p = w.plans.find(x => x.id === pid); const i = p.inst.find(x => x.n === +n); const a = parseAmt(val('iA')); if (!(a > 0)) return alert('Sumă invalidă'); i.a = a; i.paid = true; addTx({ t: 'cpay', a, to: wid, from: val('iF'), plan: pid, n: +n, d: val('iD') }); closeSheet(); render(); haptic(15); toast('✅ Rata ' + n + '/' + p.count + ' plătită'); },
  'card-adj': id => openCardAdj(id),
  'cardadj-save': id => { const v = parseAmt(val('cA')); const d = r2(v - cardDebt(id)); if (d) addTx({ t: 'cadj', a: d, to: id, note: 'Corecție datorie' }); closeSheet(); render(); toast('Datorie actualizată'); },
  'adj-avail': () => openAdjAvail(),
  'adj-save': () => { const v = parseAmt(val('aA')); const d = r2(v - available()); if (d) addTx({ t: 'adj', a: d, note: 'Corecție sold' }); closeSheet(); render(); toast('Disponibil actualizat'); },
  'credit-edit': id => openCreditEdit(id),
  'credit-save': id => { const c = credit(id); c.emoji = val('kE') || c.emoji; c.name = val('kN') || c.name; c.limit = parseAmt(val('kL')); if (c.kind === 'card') { c.stDay = Math.min(31, Math.max(1, +val('kS') || 31)); c.dueDay = Math.min(31, Math.max(1, +val('kD') || 25)); c.autoPct = +val('kP') || 10; } save(); closeSheet(); render(); },
  'credit-del': id => { if (S.tx.some(t => t.to === id || t.m === id || t.from === id)) return alert('Are tranzacții. Șterge-le întâi sau păstrează cardul.'); if (confirm('Ștergi?')) { S.credits = S.credits.filter(c => c.id !== id); save(); closeSheet(); NAV.stack = ['credits']; render(); } },
  'credit-new': () => openSheet('<h2>Adaugă</h2><button class="btn" data-action="credit-add:card">💳 Card de credit</button><div class="sp"></div><button class="btn sec" data-action="credit-add:bnpl">🛒 Wallet cu rate (eMAG, TBI etc.)</button>'),
  'credit-add': k => { const c = k === 'card' ? { id: uid(), kind: 'card', name: 'Card nou', emoji: '💳', limit: 0, stDay: 31, dueDay: 25, autoPct: 10 } : { id: uid(), kind: 'bnpl', name: 'Wallet nou', emoji: '🛒', limit: 0, payFrom: 'avail', plans: [] }; S.credits.push(c); save(); openCreditEdit(c.id); },
  'wallet-from': id => { const w = credit(id); openSheet(`<h2>Ratele se plătesc din</h2><select class="inp" id="wf"><option value="avail">💵 Disponibil</option>${cards().map(k => `<option value="${k.id}" ${w.payFrom === k.id ? 'selected' : ''}>💳 ${esc(k.name)}</option>`).join('')}</select><div class="sp"></div><button class="btn" data-action="wf-save:${id}">Salvează</button>`); },
  'wf-save': id => { credit(id).payFrom = val('wf'); save(); closeSheet(); render(); },
  'plan-new': w => openPlanEdit(w), 'plan-edit': (w, p) => openPlanEdit(w, p),
  'plan-create': wid => { const n = Math.max(1, +val('plC') || 1), paid = Math.max(0, +val('plP') || 0), a = parseAmt(val('plA')), d0 = val('plD'); if (!(a > 0)) return alert('Scrie valoarea ratei'); const inst = []; for (let i = 1; i <= n; i++) { const k = i - paid - 1; inst.push({ n: i, a: i <= paid ? null : a, d: addMonthsKeepDay(d0, k), paid: i <= paid, est: k !== 0 }); } credit(wid).plans.push({ id: uid(), name: val('plN') || 'Comandă', count: n, inst }); save(); closeSheet(); render(); },
  'plan-save': (wid, pid) => { const p = credit(wid).plans.find(x => x.id === pid); p.name = val('plN') || p.name; for (const i of p.inst) { const v = $(`[data-ia="${i.n}"]`).value; i.a = v === '' ? null : parseAmt(v); i.d = $(`[data-id="${i.n}"]`).value || i.d; i.paid = $(`[data-ip="${i.n}"]`).classList.contains('on'); i.est = false; } save(); closeSheet(); render(); },
  'plan-del': (wid, pid) => { if (!confirm('Ștergi comanda și ratele ei?')) return; const w = credit(wid); w.plans = w.plans.filter(p => p.id !== pid); S.tx.forEach(t => { if (t.plan === pid) delete t.plan; }); save(); closeSheet(); render(); },
  // obiective
  'goal-in': id => openGoalMove(id, 'in'), 'goal-out': id => openGoalMove(id, 'out'), 'goal-edit': id => openGoalEdit(id),
  'goalmove-save': (id, dir) => { const a = parseAmt(val('gA')); if (!(a > 0)) return; if (dir === 'out' && a > goalSaved(id) + .001) return alert('Ai doar ' + lei(goalSaved(id)) + ' în obiectiv.'); addTx({ t: dir === 'in' ? 'gin' : 'gout', a, goal: id, d: val('gD') }); closeSheet(); render(); toast(dir === 'in' ? '🐷 ' + lei(a) + ' puși deoparte' : lei(a) + ' retrași în disponibil'); },
  'pick-color': c => { $('#gC').value = c; $$('[data-action^="pick-color"]').forEach(b => b.classList.toggle('on', b.dataset.action === 'pick-color:' + c)); },
  'goal-save': id => { const g = id ? goal(id) : { id: uid() }; g.name = val('gN').trim() || 'Obiectiv'; g.emoji = val('gE') || '🎯'; g.pct = parseAmt(val('gP')); g.color = val('gC'); if ($('#gT')) g.target = parseAmt(val('gT')) || null; if (!id) S.goals.push(g); save(); closeSheet(); render(); },
  'goal-del': id => { if (goalSaved(id) > 0) return alert('Retrage întâi banii din obiectiv.'); if (confirm('Ștergi obiectivul?')) { S.goals = S.goals.filter(g => g.id !== id); save(); closeSheet(); render(); } },
  // recurente
  'rec-edit': id => openRecEdit(id),
  'rec-idea': s => { const [name, cn, sn, v] = s.split('|'); const c = S.categories.find(x => x.name === cn) || S.categories[0]; const su = c.subs.find(x => x.name === sn) || c.subs[0]; openRecEdit('', { name, cat: c.id, sub: su.id, variable: v === 'true' }); },
  'rec-save': id => { const r = id ? S.recurring.find(x => x.id === id) : { id: uid(), hist: [] }; r.name = val('rN').trim() || 'Plată'; r.cat = val('rC'); r.sub = val('rS'); r.amt = parseAmt(val('rA')); r.day = Math.min(31, Math.max(1, +val('rD') || 1)); r.variable = $('#rV').classList.contains('on'); r.m = val('rM'); const f = val('rF') || today(); r.start = f; r.last = null; r.snooze = null; if (!id) S.recurring.push(r); save(); closeSheet(); render(); },
  'rec-del': id => { if (confirm('Ștergi plata recurentă? (cheltuielile deja înregistrate rămân)')) { S.recurring = S.recurring.filter(r => r.id !== id); save(); closeSheet(); render(); } },
  'rec-pay': id => openRecPay(id),
  'recpay-save': id => { const r = S.recurring.find(x => x.id === id); const a = parseAmt(val('rpA')); if (!(a > 0)) return; const due = recNext(r); addTx({ t: 'exp', a, cat: r.cat, sub: r.sub, m: r.m, d: val('rpD'), note: r.name, rec: r.id }); r.last = due; r.snooze = null; r.hist = (r.hist || []).concat(a).slice(-3); if (r.variable) r.amt = r2(r.hist.reduce((x, y) => x + y, 0) / r.hist.length); save(); closeSheet(); render(); toast('✅ ' + esc(r.name) + ' plătit'); },
  'rec-snooze': id => { const r = S.recurring.find(x => x.id === id); r.snooze = addDays(today(), 1); save(); render(); toast('Îți reamintesc mâine'); },
  // împrumuturi
  'loan-new': dir => openLoanNew(dir),
  'loan-save': dir => { const p = val('lP').trim(), a = parseAmt(val('lA')); if (!p || !(a > 0)) return alert('Completează numele și suma'); const l = { id: uid(), person: p, dir, date: val('lD'), note: val('lN').trim() }; S.loans.push(l); addTx({ t: 'loan', a, loan: l.id, d: l.date, note: l.note || undefined }); closeSheet(); render(); },
  'loan-view': id => openLoanView(id),
  'lrep-save': id => { const a = parseAmt(val('lrA')); if (!(a > 0)) return; addTx({ t: 'lrep', a, loan: id, d: val('lrD') }); closeSheet(); render(); toast('🤝 Rambursare înregistrată'); },
  'loan-more': id => { const l = loanOf(id); openSheet(`<h2>Încă un împrumut · ${esc(l.person)}</h2>${amtField('lmA')}${dateField('lmD')}<button class="btn" data-action="loanmore-save:${id}">Salvează</button>`); },
  'loanmore-save': id => { const a = parseAmt(val('lmA')); if (!(a > 0)) return; addTx({ t: 'loan', a, loan: id, d: val('lmD') }); closeSheet(); render(); },
  // categorii
  'cat-new': () => { const n = prompt('Nume categorie nouă'); if (!n || !n.trim()) return; const c = { id: uid(), name: n.trim(), emoji: '🏷️', color: PAL[S.categories.length % 8], budget: null, subs: [{ id: uid(), name: 'General' }, { id: uid(), name: 'Altele' }] }; S.categories.push(c); save(); go('cat:' + c.id); },
  'cat-color': (id, c) => { cat(id).color = c; save(); render(); },
  'sub-add': id => { const n = $('#newsub').value.trim(); if (!n) return; cat(id).subs.push({ id: uid(), name: n }); save(); render(); },
  'sub-del': (cid, sid) => { const c = cat(cid); if (c.subs.length <= 1) return alert('O categorie trebuie să aibă măcar o subcategorie.'); const used = S.tx.filter(t => t.cat === cid && t.sub === sid).length; if (used && !confirm(used + ' tranzacții folosesc subcategoria. Le mut la prima subcategorie rămasă?')) return; c.subs = c.subs.filter(s => s.id !== sid); S.tx.forEach(t => { if (t.cat === cid && t.sub === sid) t.sub = c.subs[0].id; }); save(); render(); },
  'cat-del': id => { const used = S.tx.filter(t => t.cat === id).length; if (used) return alert('Categoria are ' + used + ' tranzacții. Redenumește-o sau mută-le întâi (din Istoric).'); if (confirm('Ștergi categoria?')) { S.categories = S.categories.filter(c => c.id !== id); save(); back(); } },
  'src-add': () => { const n = $('#nsn').value.trim(); if (!n) return; S.sources.push({ id: uid(), name: n, emoji: $('#nse').value || '💵' }); save(); render(); },
  'src-del': id => { if (S.tx.some(t => t.src === id)) return alert('Sursa are venituri înregistrate.'); S.sources = S.sources.filter(s => s.id !== id); save(); render(); },
  'fav-new': () => openFavNew(), 'fav-del': id => { S.favorites = S.favorites.filter(f => f.id !== id); save(); render(); },
  'fav-save': () => { const a = parseAmt(val('fA')); if (!(a > 0) || !val('fL').trim()) return alert('Completează numele și suma'); S.favorites.push({ id: uid(), label: val('fL').trim(), emoji: val('fE') || '⭐', a, cat: val('fC'), sub: val('fS') }); save(); closeSheet(); render(); toast('⭐ Favorit salvat – apare sus în ecranul +'); },
  // backup
  'export': async () => { const ok = await exportBackup(); if (ok) toast('💾 Backup salvat'); render(); },
  'cloud-on': async () => { const tk = val('tok').trim(); SECRET.owner = null; if (!/^(ghp_|github_pat_)/.test(tk)) return alert('Codul trebuie să înceapă cu github_pat_ (sau ghp_).'); SECRET.token = tk; SECRET.auto = true; saveSecret(); toast('Se conectează…'); await cloudPush(); if (S.settings.cloudErr) { alert('Nu a mers: ' + S.settings.cloudErr); SECRET.auto = false; saveSecret(); } else toast('☁️ Backup în cloud activ ✅'); render(); },
  'cloud-off': () => { if (confirm('Dezactivezi backup-ul automat?')) { SECRET.auto = false; saveSecret(); render(); } },
  'cloud-push': async () => { toast('Se sincronizează…'); await cloudPush(); toast(S.settings.cloudErr ? 'Eroare: ' + S.settings.cloudErr : '☁️ Sincronizat ✅'); render(); },
  'cloud-pull': async () => { const tk = SECRET.token || prompt('Codul GitHub (github_pat_…)'); if (!tk) return; SECRET.token = tk.trim(); saveSecret(); try { const r = await cloudPull(); if (confirm('Backup din ' + new Date(r.when).toLocaleString('ro-RO') + ' cu ' + r.data.tx.length + ' tranzacții. Îl restaurez? (datele actuale se păstrează într-un instantaneu)')) { await importData(r.data); SECRET.auto = true; saveSecret(); NAV.tab = 'home'; NAV.stack = []; render(); toast('Restaurat din cloud ✅'); } } catch (e) { alert(e.message); } },
  'snap': async ts => { if (confirm('Revii la această copie? Starea actuală se salvează și ea ca instantaneu.')) { await restoreSnap(+ts); render(); toast('Restaurat ✅'); } },
  'reset-all': async () => { if (!confirm('Sigur ștergi TOT? Fă întâi un backup.')) return; if (prompt('Scrie STERGE ca să confirmi') !== 'STERGE') return; await takeSnap('înainte de ștergere'); S = makeDefault(); save(true); OB.step = 0; OB.d = {}; NAV.tab = 'home'; NAV.stack = []; render(); },
  // onboarding
  'ob-next': n => { obCollect(); if (n === 'done') return obFinish(); OB.step = +n; renderOnboarding(); },
  'ob-cloud': async () => { const tk = val('obTok').trim(); if (!tk) return alert('Lipește codul GitHub'); SECRET.token = tk; SECRET.owner = null; saveSecret(); try { const r = await cloudPull(); await importData(r.data); SECRET.auto = true; saveSecret(); render(); toast('Restaurat din cloud ✅ (' + r.data.tx.length + ' tranzacții)'); } catch (e) { alert(e.message); } }
};

document.addEventListener('click', e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { ACT.tab(tab.dataset.tab); return; }
  const el = e.target.closest('[data-action]'); if (!el || el.disabled) return;
  const [name, ...args] = el.dataset.action.split(':');
  if (name === 'go') return go(args.join(':'));
  const f = ACT[name]; if (f) { args.push(el); f(...args); }
});

// glisare stânga pentru ștergere
function bindSwipes() {
  $$('.tx[data-swipe]').forEach(row => {
    let x0 = 0, y0 = 0, dx = 0, on = false, lock = null;
    row.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; on = true; lock = null; row.style.transition = 'none'; }, { passive: true });
    row.addEventListener('touchmove', e => {
      if (!on) return; const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (lock === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      if (lock !== 'x') return; dx = Math.min(0, mx); row.parentNode.classList.add('swiping'); row.style.transform = `translateX(${dx}px)`;
    }, { passive: true });
    row.addEventListener('touchend', () => {
      if (!on) return; on = false; row.style.transition = '';
      if (lock === 'x') window._swipeAt = Date.now();
      if (dx < -110) { row.style.transform = 'translateX(-100%)'; const id = row.dataset.swipe; setTimeout(() => { if (askDelete(id) === false) row.style.transform = ''; render(); }, 180); }
      else { row.style.transform = ''; setTimeout(() => row.parentNode.classList.remove('swiping'), 200); }
    });
  });
}

// ---------- ecran de protecție: doar din iconița de pe ecran ----------
function showGuard() {
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const file = location.protocol === 'file:';
  const g = $('#guard');
  g.innerHTML = `<div style="font-size:56px">👛</div><h1>Instalează Portofel pe ecran</h1>
  ${file ? '<div class="alert crit"><div class="ic">⛔</div><div class="bd"><b>Ai deschis fișierul direct.</b>Așa nu se salvează nimic. Deschide adresa ta de GitHub Pages în Safari.</div></div>' : ''}
  <p class="muted">Ca datele să nu se piardă niciodată, aplicația se folosește <b>doar din iconița de pe ecranul principal</b>. Safari și iconița au memorii separate.</p>
  <div class="card"><b>${iOS ? 'Pe iPhone (Safari):' : 'Pași:'}</b><ol>
  <li>Apasă butonul <b>Share</b> (pătratul cu săgeată în sus) din bara Safari.</li>
  <li>Derulează și alege <b>„Add to Home Screen”</b> / „Adaugă pe ecranul principal”.</li>
  <li>Lasă numele <b>Portofel</b> → <b>Add</b>.</li>
  <li>Închide Safari și deschide <b>Portofel</b> din iconiță.</li></ol></div>
  <p class="tiny">Ai deja aplicația instalată? Atunci închide Safari și deschide-o din iconiță – datele tale sunt acolo.</p>
  <div class="sp"></div><button class="btn ghost" id="guardTest">Continuă în Safari doar ca test (datele NU se păstrează în aplicație)</button>`;
  g.hidden = false;
  $('#guardTest').onclick = () => { if (confirm('Mod test: orice introduci aici NU va apărea în aplicația de pe ecran. Continui?')) { window.TESTMODE = true; g.hidden = true; render(); } };
}

// ---------- service worker (offline + actualizări sigure) ----------
function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const ask = w => { toast('🔄 Versiune nouă a aplicației', 'Actualizează', () => w.postMessage('skip'), 15000); };
    if (reg.waiting && navigator.serviceWorker.controller) ask(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); }); });
    setInterval(() => reg.update().catch(() => { }), 3600e3);
  }).catch(e => console.warn('SW', e));
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded) return; reloaded = true; save(true); setTimeout(() => location.reload(), 300); });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (S) { save(true); if (cloudOn()) cloudPush(); } }
  else if (S) render();
});
window.addEventListener('online', () => { if (cloudOn()) cloudPush(); });

(async function init() {
  await loadState();
  const dev = /[?&]dev\b/.test(location.search) || location.hostname === 'localhost';
  if (!isStandalone() && !dev) showGuard();
  else if (dev && !isStandalone()) window.TESTMODE = /[?&]dev=warn/.test(location.search);
  requestPersist();
  render();
  registerSW();
  takeSnap('open');
  if (cloudOn()) setTimeout(cloudPush, 3000);
})();
