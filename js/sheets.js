// ---------- foi (bottom sheets) & formulare ----------
let SHEET_AFTER_CLOSE = null;
function openSheet(html, after) {
  $('#toast').hidden = true;
  $('#sheet').innerHTML = '<div class="grab"></div><button class="sheetX" data-action="close-sheet" aria-label="Închide">✕</button>' + html;
  $('#sheetWrap').hidden = false;
  if (after) after();
}
function closeSheet() { $('#sheetWrap').hidden = true; $('#sheet').innerHTML = ''; if (SHEET_AFTER_CLOSE) { const f = SHEET_AFTER_CLOSE; SHEET_AFTER_CLOSE = null; f(); } }
function addTx(t) { t.id = t.id || uid(); t.ts = t.ts || Date.now(); t.d = t.d || today(); t.a = r2(t.a); S.tx.push(t); save(); return t; }

function catOptions(sel) { return S.categories.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.emoji} ${esc(c.name)}</option>`).join(''); }
function subOptions(c, sel) { return c ? c.subs.map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('') : ''; }
function bindCatSub(catSel, subSel) { $(catSel).onchange = () => { $(subSel).innerHTML = subOptions(cat($(catSel).value)); }; }
const dateField = (id, v, label = 'Data') => `<label class="f"><span>${label}</span><input class="inp" type="date" id="${id}" value="${v || today()}"></label>`;
const amtField = (id, v, label = 'Sumă (lei)') => `<label class="f"><span>${label}</span><input class="inp" id="${id}" inputmode="decimal" placeholder="0,00" value="${v ? amtStr(v) : ''}"></label>`;
const val = id => $('#' + id) ? $('#' + id).value : '';

// =================== ADAUGĂ ===================
let ADD = null;
function newAdd(mode = 'exp') { return { mode, expr: '', cur: 'RON', rate: S.settings.eur, d: today(), m: 'avail', note: '', step: 1, cat: null, rates: 4, first: addDays(today(), 30), src: null, salaryOnly: false }; }
function openAdd(mode) { ADD = newAdd(mode); renderAdd(); }
function addAmount() { const v = evalExpr(ADD.expr); return ADD.cur === 'EUR' ? r2(v * ADD.rate) : v; }
function amtHtml() {
  const v = evalExpr(ADD.expr);
  const main = ADD.cur === 'EUR' ? fmtNum(v) + ' <small>€</small>' : fmtNum(v) + ' <small>lei</small>';
  const ex = /[+-]/.test(ADD.expr.slice(1)) ? esc(ADD.expr) + ' =' : (ADD.cur === 'EUR' ? '≈ ' + lei(addAmount()) + ' (curs ' + fmtNum(ADD.rate, 4) + ')' : '');
  return `<div class="expr">${ex || '&nbsp;'}</div><div class="val">${main}</div>`;
}
function keypad() {
  const K = [['7', '8', '9', '⌫'], ['4', '5', '6', '+'], ['1', '2', '3', '−'], [',', '0', '00', 'C']];
  return '<div class="keys">' + K.flat().map(k => `<button class="${/[⌫+−C]/.test(k) ? 'op' : ''}" data-action="key:${k}">${k}</button>`).join('') + '</div>';
}
function pressKey(k) {
  haptic(5);
  let e = ADD.expr;
  if (k === '⌫') e = e.slice(0, -1);
  else if (k === 'C') e = '';
  else if (k === '+' || k === '−') { if (e && !/[+−,]$/.test(e)) e += k; }
  else if (k === ',') { const last = e.split(/[+−]/).pop(); if (!last.includes(',')) e += (last === '' ? '0,' : ','); }
  else { const last = e.split(/[+−]/).pop(); const dec = last.split(',')[1]; if (dec && dec.length >= 2) return; if (last.replace(',', '').length > 8) return; e += k; }
  ADD.expr = e;
  const a = $('#amtv'); if (a) a.innerHTML = amtHtml();
  const c = $('#addNext'); if (c) c.disabled = !(addAmount() > 0);
  $$('[data-sugg]').forEach(b => b.disabled = !(addAmount() > 0));
}
function renderAdd() {
  const A = ADD; let h = '';
  if (!A.salaryOnly) h += `<div class="seg"><button class="${A.mode === 'exp' ? 'on' : ''}" data-action="add-mode:exp">Cheltuială</button><button class="${A.mode === 'inc' ? 'on' : ''}" data-action="add-mode:inc">Venit</button><button class="${A.mode === 'other' ? 'on' : ''}" data-action="add-mode:other">Altele</button></div>`;
  if (A.mode === 'other') { openSheet(h + otherMenu()); return; }
  if (A.step === 1) {
    if (A.mode === 'exp' && S.favorites.length) h += '<div class="chips">' + S.favorites.map(f => `<button class="chip" data-action="fav-use:${f.id}">${f.emoji} ${esc(f.label)} <b>${fmtNum(f.a, f.a % 1 ? 2 : 0)}</b></button>`).join('') + '</div>';
    h += `<div class="amtbox" id="amtv">${amtHtml()}</div>`;
    const dch = (d, l) => `<button class="chip ${A.d === d ? 'on' : ''}" data-action="add-date:${d}">${l}</button>`;
    h += `<div class="chips">${dch(today(), 'Azi')}${dch(addDays(today(), -1), 'Ieri')}<label class="chip datechip ${A.d < addDays(today(), -1) || A.d > today() ? 'on' : ''}">📅 ${A.d < addDays(today(), -1) || A.d > today() ? fmtD(A.d) : 'Altă zi'}<input type="date" id="addD" value="${A.d}"></label>
      <button class="chip ${A.cur === 'EUR' ? 'on' : ''}" data-action="add-cur">${A.cur === 'EUR' ? '€ EUR' : 'RON → €'}</button>
      <button class="chip ${A.note ? 'on' : ''}" data-action="add-note">📝 ${A.note ? esc(A.note.slice(0, 14)) : 'Notă'}</button></div>`;
    if (A.mode === 'exp') {
      const mch = (m, l) => `<button class="chip ${A.m === m ? 'on' : ''}" data-action="add-m:${m}">${l}</button>`;
      h += '<div class="chips">' + mch('avail', '💵 Disponibil') + cards().map(c => mch(c.id, '💳 ' + esc(c.name))).join('') + wallets().map(w => mch(w.id, w.emoji + ' ' + esc(w.name) + ' în rate')).join('') + '</div>';
      if (credit(A.m)?.kind === 'bnpl') h += `<div class="chips">${[1, 4, 6, 12, 24].map(n => `<button class="chip ${A.rates === n ? 'on' : ''}" data-action="add-rates:${n}">${n === 1 ? '30 zile' : n + ' rate'}</button>`).join('')}<label class="chip datechip">Prima rată: ${fmtD(A.first)}<input type="date" id="addFirst" value="${A.first}"></label></div>`;
      if (credit(A.m)?.kind === 'card') { const s = statementInfo(credit(A.m)); h += `<div class="tiny" style="padding:0 4px">Fără dobândă dacă plătești până pe ${fmtD(s.graceDue)}.</div>`; }
      const sg = suggestion();
      if (sg) h += '<div class="chips" style="margin-top:6px">' + sg.map(x => { const c = cat(x.cat); return `<button class="chip" data-sugg="1" ${addAmount() > 0 ? '' : 'disabled'} data-action="add-quick:${x.cat}:${x.sub}">⚡ ${c.emoji} ${esc(sub(c, x.sub).name)}</button>`; }).join('') + '</div>';
    }
    h += keypad() + `<div class="sp"></div><button class="btn" id="addNext" data-action="add-next" ${addAmount() > 0 ? '' : 'disabled'}>${A.mode === 'exp' ? 'Alege categoria →' : 'Alege sursa →'}</button>`;
  } else if (A.step === 2 && A.mode === 'exp') {
    h += `<div class="flex between"><button class="back" data-action="add-step:1">‹ ${lei(addAmount())}</button><span class="tiny">Alege categoria</span></div><div class="grid">` +
      sortedCats().map(c => `<button data-action="add-cat:${c.id}"><span class="e" style="background:${c.color}26">${c.emoji}</span>${esc(c.name)}</button>`).join('') + '</div>';
  } else if (A.step === 3 && A.mode === 'exp') {
    const c = cat(A.cat); const f = subFreq(c.id);
    const subs = c.subs.slice().sort((a, b) => (f[b.id] || 0) - (f[a.id] || 0));
    h += `<div class="flex between"><button class="back" data-action="add-step:2">‹ ${c.emoji} ${esc(c.name)}</button><span class="tiny">${lei(addAmount())}</span></div><div class="grid grid3">` +
      subs.map(s => `<button data-action="add-sub:${s.id}"><span class="e" style="background:${c.color}26">${c.emoji}</span>${esc(s.name)}</button>`).join('') + `<button data-action="add-newsub:${c.id}"><span class="e">＋</span>Nouă</button></div>`;
  } else if (A.step === 2 && A.mode === 'inc') {
    h += `<div class="flex between"><button class="back" data-action="add-step:1">‹ ${lei(addAmount())}</button><span class="tiny">De unde au venit banii?</span></div><div class="grid grid3">` +
      S.sources.map(s => `<button data-action="add-src:${s.id}"><span class="e" style="background:rgba(10,172,35,.15)">${s.emoji}</span>${esc(s.name)}</button>`).join('') + '<button data-action="go-sources"><span class="e">＋</span>Sursă nouă</button></div>';
  }
  openSheet(h, () => {
    const d = $('#addD'); if (d) d.onchange = () => { if (d.value) { ADD.d = d.value; renderAdd(); } };
    const f = $('#addFirst'); if (f) f.onchange = () => { if (f.value) { ADD.first = f.value; renderAdd(); } };
  });
}
function otherMenu() {
  const it = (e, l, s, a) => `<div class="row" data-action="${a}"><div class="em">${e}</div><div class="mid"><b>${l}</b><span>${s}</span></div><div class="chev">›</div></div>`;
  let h = '<div class="card" style="background:var(--card)">';
  for (const c of cards()) h += it('💳', 'Plătește ' + esc(c.name), 'Datorie ' + lei(cardDebt(c.id)), 'pay-card:' + c.id);
  for (const w of wallets()) { const n = upcomingInstallments().find(x => x.w === w); h += it(w.emoji, 'Plătește o rată ' + esc(w.name), n ? 'Următoarea: ' + lei(n.i.a) + ' pe ' + fmtD(n.i.d) : 'Nicio rată', n ? `pay-inst:${w.id}:${n.p.id}:${n.i.n}` : 'go-credit:' + w.id); }
  h += it('🐷', 'Pune deoparte', 'Într-un obiectiv de economisire', 'goal-pick:in') + it('↩️', 'Retrage din economii', 'Banii revin în disponibil', 'goal-pick:out') +
    it('🤝', 'Împrumut', 'Am dat / am luat bani', 'loan-pick') + it('↩️', 'Retur produs', 'Alege cheltuiala din Istoric → Retur', 'tab-hist-close') + it('⚖️', 'Corectează disponibilul', 'Dacă suma nu bate cu realitatea', 'adj-avail');
  return h + '</div>';
}

function finishExpense(catId, subId) {
  const a = addAmount(); if (!(a > 0)) return;
  const t = { t: 'exp', a, cat: catId, sub: subId, d: ADD.d, m: ADD.m, note: ADD.note.trim() || undefined };
  if (ADD.cur === 'EUR') t.eur = { amt: evalExpr(ADD.expr), rate: ADD.rate };
  const w = credit(ADD.m);
  if (w && w.kind === 'bnpl') {
    const n = ADD.rates; const each = r2(a / n); const inst = [];
    for (let i = 0; i < n; i++) inst.push({ n: i + 1, a: i === n - 1 ? r2(a - each * (n - 1)) : each, d: addMonthsKeepDay(ADD.first, i), paid: false });
    const p = { id: uid(), name: (t.note || sub(cat(catId), subId).name) + ' · ' + fmtD(ADD.d), count: n, inst };
    t.id = uid(); p.txId = t.id; t.plan = p.id; w.plans.push(p);
  }
  addTx(t);
  closeSheet(); haptic(15);
  const c = cat(catId); const b = budgetStatus().find(x => x.c.id === catId);
  const undo = () => { deleteTx(t.id, true); render(); };
  if (b && b.pct > 1) toast('⚠️ Ai depășit bugetul de ' + esc(c.name) + ' cu ' + lei(b.spent - c.budget), 'Anulează', undo, 6000);
  else toast('✅ ' + c.emoji + ' ' + esc(sub(c, subId).name) + ' −' + lei(a) + (b ? ' · rămas ' + lei(c.budget - b.spent) : ''), 'Anulează', undo, 5000);
  render();
}
function finishIncome(srcId) {
  const a = addAmount(); if (!(a > 0)) return;
  const s = src(srcId);
  const t = addTx({ t: 'inc', a, src: srcId, d: ADD.d, np: !!s.salary || undefined, note: ADD.note.trim() || undefined, eur: ADD.cur === 'EUR' ? { amt: evalExpr(ADD.expr), rate: ADD.rate } : undefined });
  closeSheet(); haptic(15);
  if (s.salary) { toast('💰 Salariu adăugat · perioadă nouă de buget'); proposeGoals(t); }
  else toast('✅ +' + lei(a) + ' · ' + esc(s.name), 'Anulează', () => { deleteTx(t.id, true); render(); }, 5000);
  render();
}
function proposeGoals(t) {
  const gs = S.goals.filter(g => g.pct > 0); if (!gs.length) return;
  let h = `<h2>🐷 Pui ceva deoparte?</h2><p class="muted" style="margin-top:-6px">Din salariul de ${lei(t.a)}</p><div class="card">`;
  for (const g of gs) h += `<div class="row"><div class="em">${g.emoji}</div><div class="mid"><b>${esc(g.name)}</b><span>${g.pct}% din salariu</span></div><input class="inp" style="width:110px;text-align:right" inputmode="decimal" data-gp="${g.id}" value="${amtStr(r2(t.a * g.pct / 100))}"></div>`;
  h += '</div><button class="btn" data-action="goals-confirm">Da, pune deoparte</button><div class="sp"></div><button class="btn ghost" data-action="close-sheet">Nu acum</button>';
  openSheet(h);
  ACT['goals-confirm'] = () => {
    let tot = 0; $$('[data-gp]').forEach(i => { const v = parseAmt(i.value); if (v > 0) { addTx({ t: 'gin', a: v, goal: i.dataset.gp, d: t.d }); tot += v; } });
    closeSheet(); if (tot) toast('🐷 ' + lei(tot) + ' puși deoparte'); render();
  };
}

// =================== EDITARE TRANZACȚIE ===================
function deleteTx(id, silent) {
  const t = S.tx.find(x => x.id === id); if (!t) return;
  if (t.plan && t.t === 'exp') { for (const w of wallets()) w.plans = w.plans.filter(p => p.id !== t.plan); }
  if (t.t === 'cpay' && t.plan) { const p = planOf(t.plan); const i = p && p.inst.find(i => i.n === t.n); if (i) i.paid = false; }
  if (t.t === 'loan' && !S.tx.some(x => x.loan === t.loan && x.id !== id)) S.loans = S.loans.filter(l => l.id !== t.loan);
  S.tx = S.tx.filter(x => x.id !== id); save();
  if (!silent) { haptic(20); const copy = JSON.parse(JSON.stringify(t)); const pl = t.plan && t.t === 'exp' ? null : null; toast('🗑️ Șters', 'Anulează', () => restoreTx(copy), 5000); }
}
let DELETED_PLAN = null;
function restoreTx(t) {
  S.tx.push(t);
  if (t.t === 'cpay' && t.plan) { const p = planOf(t.plan); const i = p && p.inst.find(i => i.n === t.n); if (i) i.paid = true; }
  if (t.plan && t.t === 'exp' && DELETED_PLAN && DELETED_PLAN.p.id === t.plan) { credit(DELETED_PLAN.w).plans.push(DELETED_PLAN.p); }
  save(); render();
}
function askDelete(id) {
  const t = S.tx.find(x => x.id === id); if (!t) return false;
  if (t.t === 'exp' && t.plan) {
    const p = planOf(t.plan); const w = wallets().find(w => w.plans.includes(p));
    if (p && p.inst.some(i => i.paid)) { alert('Comanda are deja rate plătite. Șterge întâi plățile ratelor sau editează comanda din Card & eMAG.'); return false; }
    DELETED_PLAN = p && w ? { w: w.id, p: JSON.parse(JSON.stringify(p)) } : null;
  }
  deleteTx(id); return true;
}
function openEditTx(id) {
  const t = S.tx.find(x => x.id === id); if (!t) return;
  const i = txInfo(t); const c = cat(t.cat);
  let h = `<h2>${i.em} ${esc(i.title)}</h2>${amtField('eA', t.a)}${dateField('eD', t.d)}`;
  if (t.t === 'exp' || t.t === 'ref') {
    h += `<div class="two"><label class="f"><span>Categorie</span><select class="inp" id="eC">${catOptions(t.cat)}</select></label><label class="f"><span>Subcategorie</span><select class="inp" id="eS">${subOptions(c, t.sub)}</select></label></div>`;
    if (!t.plan) h += `<label class="f"><span>Plătit din</span><select class="inp" id="eM"><option value="avail">💵 Disponibil</option>${cards().map(k => `<option value="${k.id}" ${t.m === k.id ? 'selected' : ''}>💳 ${esc(k.name)}</option>`).join('')}</select></label>`;
    else h += '<div class="tiny">Cumpărare în rate – ratele se editează din Card & eMAG.</div>';
  }
  if (t.t === 'inc') h += `<label class="f"><span>Sursă</span><select class="inp" id="eSrc">${S.sources.map(s => `<option value="${s.id}" ${s.id === t.src ? 'selected' : ''}>${s.emoji} ${esc(s.name)}</option>`).join('')}</select></label>
    <div class="flex between"><span>Pornește perioadă nouă de buget</span><button class="sw ${t.np ? 'on' : ''}" id="eNp" data-action="toggle-sw"></button></div>`;
  h += `<label class="f"><span>Notă</span><input class="inp" id="eN" value="${esc(t.note || '')}" placeholder="opțional"></label>
  <button class="btn" data-action="tx-save:${t.id}">Salvează</button><div class="sp"></div>`;
  if (t.t === 'exp') h += `<div class="two"><button class="btn sec" data-action="tx-refund:${t.id}">↩️ Retur</button><button class="btn sec" data-action="tx-fav:${t.id}">⭐ Favorit</button></div><div class="sp"></div>`;
  h += `<button class="btn danger" data-action="tx-del:${t.id}">Șterge tranzacția</button>`;
  openSheet(h, () => { if ($('#eC')) bindCatSub('#eC', '#eS'); });
}
function saveEditTx(id) {
  const t = S.tx.find(x => x.id === id); const a = parseAmt(val('eA')); if (!(a > 0)) return alert('Sumă invalidă');
  if (t.plan && t.t === 'exp' && a !== t.a) { alert('Suma unei cumpărări în rate se schimbă din ratele comenzii.'); return; }
  t.a = a; t.d = val('eD') || t.d; t.note = val('eN').trim() || undefined;
  if ($('#eC')) { t.cat = val('eC'); t.sub = val('eS'); }
  if ($('#eM')) t.m = val('eM');
  if ($('#eSrc')) { t.src = val('eSrc'); t.np = $('#eNp').classList.contains('on') || undefined; }
  if (t.t === 'cpay' && t.plan) { const p = planOf(t.plan); const i = p && p.inst.find(i => i.n === t.n); if (i) i.a = a; }
  save(); closeSheet(); render(); toast('Salvat ✅');
}
function openRefund(id) {
  const t = S.tx.find(x => x.id === id); const c = cat(t.cat);
  openSheet(`<h2>↩️ Retur · ${esc(sub(c, t.sub)?.name || '')}</h2><p class="muted">Scade cheltuiala din ${c.emoji} ${esc(c.name)}, iar bugetul își revine.</p>${amtField('rA', t.a, 'Sumă returnată')}${dateField('rD')}
  <label class="f"><span>Banii se întorc în</span><select class="inp" id="rM"><option value="avail">💵 Disponibil</option>${cards().map(k => `<option value="${k.id}" ${t.m === k.id ? 'selected' : ''}>💳 ${esc(k.name)} (scade datoria)</option>`).join('')}</select></label>
  <button class="btn" data-action="refund-save:${id}">Salvează returul</button>`);
}

// =================== SALARIU ===================
function openSalary() { ADD = newAdd('inc'); ADD.salaryOnly = true; ADD.src = 'salary'; renderSalary(); }
function renderSalary() {
  const h = `<h2>💰 A intrat salariul</h2><div class="amtbox" id="amtv">${amtHtml()}</div>
  <div class="chips"><button class="chip ${ADD.d === today() ? 'on' : ''}" data-action="sal-date:${today()}">Azi</button><button class="chip ${ADD.d === addDays(today(), -1) ? 'on' : ''}" data-action="sal-date:${addDays(today(), -1)}">Ieri</button><label class="chip datechip ${ADD.d < addDays(today(), -1) ? 'on' : ''}">📅 ${ADD.d < addDays(today(), -1) ? fmtD(ADD.d) : 'Altă zi'}<input type="date" id="salD" value="${ADD.d}"></label></div>
  ${keypad()}<div class="sp"></div><button class="btn" id="addNext" data-action="sal-save" ${addAmount() > 0 ? '' : 'disabled'}>Salvează · pornește perioadă nouă</button>
  <div class="tiny" style="text-align:center;margin-top:8px">Bugetele pe categorii repornesc de la zero. Soldul crește cu salariul.</div>`;
  openSheet(h, () => { const d = $('#salD'); d.onchange = () => { if (d.value) { ADD.d = d.value; renderSalary(); } }; });
}

// =================== CREDITE ===================
function openPayCard(id) {
  const c = credit(id); const s = statementInfo(c); const d = cardDebt(id);
  const q = (v, l) => v > 0 ? `<button class="chip" data-action="setv:pA:${v}">${l} ${lei(v)}</button>` : '';
  openSheet(`<h2>💳 Plată ${esc(c.name)}</h2><div class="chips wrap">${q(s.left, 'Extras (fără dobândă)')}${q(s.minLeft, 'Minim')}${q(d, 'Toată datoria')}</div>
  ${amtField('pA', s.left || d)}${dateField('pD')}
  <label class="f"><span>Plata s-a făcut din</span><select class="inp" id="pF"><option value="avail">💵 Disponibil (scade din sold)</option><option value="ext">Deja scăzut din sold (doar marchează plata)</option></select></label>
  <button class="btn" data-action="paycard-save:${id}">Înregistrează plata</button>`);
}
function openPayInst(wid, pid, n) {
  const w = credit(wid); const p = w.plans.find(p => p.id === pid); const i = p.inst.find(i => i.n === +n);
  openSheet(`<h2>${w.emoji} Rata ${i.n}/${p.count}</h2><p class="muted">${esc(p.name)} · scadentă ${fmtD(i.d)}</p>${amtField('iA', i.a)}${dateField('iD')}
  <label class="f"><span>Plătită din</span><select class="inp" id="iF"><option value="avail" ${w.payFrom === 'avail' ? 'selected' : ''}>💵 Disponibil</option>${cards().map(k => `<option value="${k.id}" ${w.payFrom === k.id ? 'selected' : ''}>💳 ${esc(k.name)} (crește datoria cardului)</option>`).join('')}<option value="ext">Deja scăzut din sold (doar marchează)</option></select></label>
  <button class="btn" data-action="payinst-save:${wid}:${pid}:${n}">Am plătit rata</button>`);
}
function openCardAdj(id) {
  const c = credit(id);
  openSheet(`<h2>Corectează datoria</h2><p class="muted">Scrie datoria totală reală de pe ${esc(c.name)} (din aplicația băncii). Diferența se înregistrează ca ajustare și nu afectează disponibilul.</p>${amtField('cA', cardDebt(id), 'Datoria reală acum')}<button class="btn" data-action="cardadj-save:${id}">Salvează</button>`);
}
function openAdjAvail() {
  openSheet(`<h2>⚖️ Corectează disponibilul</h2><p class="muted">Scrie câți bani ai de fapt acum (cash + cont curent, fără economii). Diferența se înregistrează ca „Corecție sold”.</p>${amtField('aA', available(), 'Disponibil real')}<button class="btn" data-action="adj-save">Salvează</button>`);
}
function openCreditEdit(id) {
  const c = credit(id); const card = c.kind === 'card';
  openSheet(`<h2>Setări ${esc(c.name)}</h2><div class="two" style="grid-template-columns:70px 1fr"><label class="f"><span>Emoji</span><input class="inp" id="kE" value="${esc(c.emoji)}" style="text-align:center"></label><label class="f"><span>Nume</span><input class="inp" id="kN" value="${esc(c.name)}"></label></div>
  ${amtField('kL', c.limit, 'Limită (lei)')}
  ${card ? `<div class="two"><label class="f"><span>Ziua extrasului (31 = ultima zi)</span><input class="inp" id="kS" inputmode="numeric" value="${c.stDay}"></label><label class="f"><span>Ziua scadenței</span><input class="inp" id="kD" inputmode="numeric" value="${c.dueDay}"></label></div>
  <label class="f"><span>Plată minimă / automată (%)</span><input class="inp" id="kP" inputmode="numeric" value="${c.autoPct}"></label>` : ''}
  <button class="btn" data-action="credit-save:${id}">Salvează</button><div class="sp"></div><button class="btn danger" data-action="credit-del:${id}">Șterge</button>`);
}
function openPlanEdit(wid, pid) {
  const w = credit(wid); const p = pid ? w.plans.find(p => p.id === pid) : null;
  if (!p) {
    openSheet(`<h2>Comandă nouă în rate</h2><label class="f"><span>Nume</span><input class="inp" id="plN" placeholder="ex. Comanda 51234"></label>
    <div class="two"><label class="f"><span>Număr total de rate</span><input class="inp" id="plC" inputmode="numeric" value="4"></label><label class="f"><span>Câte sunt deja plătite</span><input class="inp" id="plP" inputmode="numeric" value="0"></label></div>
    ${amtField('plA', 0, 'Valoarea unei rate')}${dateField('plD', addDays(today(), 30), 'Data primei rate NEPLĂTITE')}
    <div class="tiny">Cumpărătura în sine nu se mai trece ca cheltuială (e deja făcută). Pentru cumpărări noi folosește „+” → eMAG în rate.</div><div class="sp"></div>
    <button class="btn" data-action="plan-create:${wid}">Adaugă</button>`); return;
  }
  openSheet(`<h2>${esc(p.name)}</h2><label class="f"><span>Nume</span><input class="inp" id="plN" value="${esc(p.name)}"></label>
  ${p.inst.map(i => `<div class="row"><b style="width:26px">${i.n}</b><input class="inp" data-ia="${i.n}" inputmode="decimal" value="${i.a != null ? amtStr(i.a) : ''}" placeholder="—" style="flex:1"><input class="inp" type="date" data-id="${i.n}" value="${i.d}" style="flex:1.3"><button class="sw ${i.paid ? 'on' : ''}" data-ip="${i.n}" data-action="toggle-sw" title="plătită"></button></div>`).join('')}
  <div class="tiny">Comutatorul verde = rată plătită.</div><div class="sp"></div>
  <button class="btn" data-action="plan-save:${wid}:${pid}">Salvează</button><div class="sp"></div><button class="btn danger" data-action="plan-del:${wid}:${pid}">Șterge comanda</button>`);
}

// =================== OBIECTIVE ===================
function openGoalMove(id, dir) {
  const g = goal(id);
  openSheet(`<h2>${g.emoji} ${dir === 'in' ? 'Pune deoparte în' : 'Retrage din'} ${esc(g.name)}</h2><p class="muted">Pus deoparte acum: ${lei(goalSaved(id))}</p>${amtField('gA')}${dateField('gD')}<button class="btn" data-action="goalmove-save:${id}:${dir}">${dir === 'in' ? 'Pune deoparte' : 'Retrage'}</button>`);
}
function openGoalEdit(id) {
  const g = id ? goal(id) : { name: '', emoji: '🎯', color: PAL[1], pct: 5, target: null };
  openSheet(`<h2>${id ? 'Editează obiectivul' : 'Obiectiv nou'}</h2><div class="two" style="grid-template-columns:70px 1fr"><label class="f"><span>Emoji</span><input class="inp" id="gE" value="${esc(g.emoji)}" style="text-align:center"></label><label class="f"><span>Nume</span><input class="inp" id="gN" value="${esc(g.name)}" placeholder="ex. Vacanță"></label></div>
  <div class="two"><label class="f"><span>% din fiecare salariu</span><input class="inp" id="gP" inputmode="decimal" value="${g.pct || ''}"></label>${g.autoTarget ? '<label class="f"><span>Țintă</span><input class="inp" disabled value="3 luni cheltuieli"></label>' : amtField('gT', g.target, 'Țintă (opțional)')}</div>
  <label class="f"><span>Culoare</span><div class="chips wrap">${PAL.map(p => `<button class="chip ${g.color === p ? 'on' : ''}" data-action="pick-color:${p}"><i style="width:18px;height:18px;border-radius:6px;background:${p};display:inline-block"></i></button>`).join('')}</div></label><input type="hidden" id="gC" value="${g.color}">
  <button class="btn" data-action="goal-save:${id || ''}">Salvează</button>${id && id !== 'emergency' ? '<div class="sp"></div><button class="btn danger" data-action="goal-del:' + id + '">Șterge obiectivul</button>' : ''}`);
}

// =================== RECURENTE ===================
function openRecEdit(id, preset) {
  const r = id ? S.recurring.find(x => x.id === id) : Object.assign({ name: '', cat: S.categories[2].id, sub: S.categories[2].subs[0].id, amt: 0, variable: false, day: 15, m: 'avail' }, preset || {});
  const c = cat(r.cat);
  openSheet(`<h2>${id ? 'Editează' : 'Plată recurentă nouă'}</h2><label class="f"><span>Nume</span><input class="inp" id="rN" value="${esc(r.name)}" placeholder="ex. Netflix"></label>
  <div class="two"><label class="f"><span>Categorie</span><select class="inp" id="rC">${catOptions(r.cat)}</select></label><label class="f"><span>Subcategorie</span><select class="inp" id="rS">${subOptions(c, r.sub)}</select></label></div>
  <div class="two">${amtField('rA', r.amt, r.variable ? 'Sumă estimată' : 'Sumă')}<label class="f"><span>Ziua din lună</span><input class="inp" id="rD" inputmode="numeric" value="${r.day}"></label></div>
  <div class="flex between" style="margin:6px 0 10px"><span>Sumă variabilă (o confirmi la plată)</span><button class="sw ${r.variable ? 'on' : ''}" id="rV" data-action="toggle-sw"></button></div>
  <label class="f"><span>Se plătește din</span><select class="inp" id="rM"><option value="avail">💵 Disponibil</option>${cards().map(k => `<option value="${k.id}" ${r.m === k.id ? 'selected' : ''}>💳 ${esc(k.name)}</option>`).join('')}</select></label>
  ${dateField('rF', id ? recNext(r) : dateWithDay(new Date().getFullYear(), new Date().getMonth() + (new Date().getDate() > r.day ? 1 : 0), r.day), 'Următoarea scadență')}
  <button class="btn" data-action="rec-save:${id || ''}">Salvează</button>${id ? '<div class="sp"></div><button class="btn danger" data-action="rec-del:' + id + '">Șterge</button>' : ''}`, () => bindCatSub('#rC', '#rS'));
}
function openRecPay(id) {
  const r = S.recurring.find(x => x.id === id); const due = recNext(r);
  openSheet(`<h2>${cat(r.cat)?.emoji || '🔁'} ${esc(r.name)}</h2><p class="muted">Scadentă ${fmtD(due)}${r.variable ? ' · scrie suma reală de pe factură' : ''}</p>${amtField('rpA', r.amt, 'Sumă plătită')}${dateField('rpD')}<button class="btn" data-action="recpay-save:${id}">Plătit</button>`);
}

// =================== ÎMPRUMUTURI ===================
function openLoanNew(dir) {
  openSheet(`<h2>${dir === 'lent' ? '📤 Am dat bani' : '📥 Am luat bani'}</h2><label class="f"><span>${dir === 'lent' ? 'Cui?' : 'De la cine?'}</span><input class="inp" id="lP" placeholder="Nume"></label>${amtField('lA')}${dateField('lD')}<label class="f"><span>Notă</span><input class="inp" id="lN" placeholder="opțional"></label><button class="btn" data-action="loan-save:${dir}">Salvează</button>`);
}
function openLoanView(id) {
  const l = loanOf(id); const left = loanLeft(id);
  const hist = S.tx.filter(t => t.loan === id).sort((a, b) => a.d < b.d ? 1 : -1).map(t => `<div class="row"><div class="mid"><b>${t.t === 'loan' ? 'Împrumut' : 'Rambursare'}</b><span>${fmtD(t.d)}</span></div><div class="r">${lei(t.a)}</div></div>`).join('');
  openSheet(`<h2>🤝 ${esc(l.person)}</h2><p class="muted">${l.dir === 'lent' ? 'Îmi mai datorează' : 'Îi mai datorez'} <b>${lei(left)}</b></p>${left > 0 ? amtField('lrA', left, 'Sumă rambursată') + dateField('lrD') + `<button class="btn" data-action="lrep-save:${id}">${l.dir === 'lent' ? 'Mi-a dat înapoi' : 'I-am dat înapoi'}</button><div class="sp"></div><button class="btn sec" data-action="loan-more:${id}">+ Încă un împrumut aceleiași persoane</button>` : ''}<div class="card" style="background:var(--card)">${hist}</div>`);
}

// =================== FAVORITE / CATEGORII ===================
function openFavNew(pre) {
  const f = pre || { label: '', emoji: '⭐', a: 0, cat: S.categories[0].id, sub: S.categories[0].subs[0].id };
  openSheet(`<h2>⭐ Favorit</h2><div class="two" style="grid-template-columns:70px 1fr"><label class="f"><span>Emoji</span><input class="inp" id="fE" value="${esc(f.emoji)}" style="text-align:center"></label><label class="f"><span>Nume</span><input class="inp" id="fL" value="${esc(f.label)}" placeholder="ex. Cafea"></label></div>${amtField('fA', f.a)}
  <div class="two"><label class="f"><span>Categorie</span><select class="inp" id="fC">${catOptions(f.cat)}</select></label><label class="f"><span>Subcategorie</span><select class="inp" id="fS">${subOptions(cat(f.cat), f.sub)}</select></label></div>
  <button class="btn" data-action="fav-save">Salvează</button>`, () => bindCatSub('#fC', '#fS'));
}
function pickCatSheet(cb) {
  openSheet('<h2>Alege categoria</h2><div class="grid">' + S.categories.map(c => `<button data-action="pickcat:${c.id}"><span class="e" style="background:${c.color}26">${c.emoji}</span>${esc(c.name)}</button>`).join('') + '</div>');
  ACT.pickcat = id => { closeSheet(); cb(id); };
}

// =================== ONBOARDING ===================
const OB = { step: 0, d: {} };
function renderOnboarding() {
  $('#tabbar').hidden = true; $('#top').innerHTML = (window.TESTMODE ? '<div class="warnbar">MOD TEST în Safari – datele de aici NU apar în aplicația de pe ecran</div>' : '');
  const c = S.credits.find(x => x.kind === 'card'), w = S.credits.find(x => x.kind === 'bnpl');
  const D = OB.d; let h = '<div class="ob">';
  const nav = (next, label = 'Continuă →') => `<div class="sp"></div><button class="btn" data-action="ob-next:${next}">${label}</button>${OB.step > 0 ? '<div class="sp"></div><button class="btn ghost" data-action="ob-next:' + (OB.step - 1) + '">‹ Înapoi</button>' : ''}`;
  if (OB.step === 0) {
    h += `<div style="font-size:64px;margin-top:30px">👛</div><h1>Bun venit în Portofel</h1><p>Îți setăm aplicația în 5 pași scurți. Cardul de credit și eMAG Wallet sunt deja introduse din capturile tale – doar verifici.</p>
    <button class="btn" data-action="ob-next:1">Începe configurarea</button><div class="sp"></div>
    <div class="card"><b>Ai deja un backup?</b><p class="muted" style="font-size:14px">Dacă ai reinstalat aplicația sau ai schimbat telefonul:</p>
    <label class="btn sec" style="cursor:pointer">📂 Restaurează din fișier<input type="file" id="obImp" accept=".json,application/json" hidden></label><div class="sp"></div>
    <input class="inp" id="obTok" placeholder="Cod GitHub (github_pat_…) pentru cloud" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="sp"></div><button class="btn sec" data-action="ob-cloud">☁️ Restaurează din cloud</button></div>`;
  } else if (OB.step === 1) {
    h += `<div class="step">PASUL 1 DIN 5</div><h1>Câți bani ai acum?</h1><p>Tot ce ai disponibil: cash + contul curent / card de debit. <b>Fără</b> cardul de credit și fără economiile puse deoparte.</p>${amtField('obAv', D.av, 'Disponibil acum (lei)')}${amtField('obSav', D.sav, 'Ai deja economii puse deoparte? (opțional → Fond de urgență)')}` + nav(2);
  } else if (OB.step === 2) {
    h += `<div class="step">PASUL 2 DIN 5</div><h1>Când a intrat ultimul salariu?</h1><p>De la data asta pornește prima perioadă de buget. Data viitoare apeși „💰 A intrat salariul” pe ecranul principal.</p>${dateField('obPs', D.ps || addDays(today(), -14), 'Data ultimului salariu')}` + nav(3);
  } else if (OB.step === 3) {
    const s = statementInfo(c);
    h += `<div class="step">PASUL 3 DIN 5</div><h1>💳 Cardul de credit</h1><p>Completat din captura ta. Verifică și corectează dacă e nevoie.</p>
    <div class="card">${amtField('obCl', D.cl ?? c.limit, 'Limită de credit')}
    <div class="two"><label class="f"><span>Ziua extrasului</span><input class="inp" id="obCs" inputmode="numeric" value="${D.cs ?? c.stDay}"></label><label class="f"><span>Ziua scadenței</span><input class="inp" id="obCd" inputmode="numeric" value="${D.cd ?? c.dueDay}"></label></div>
    <div class="tiny">Depunerile se fac între 1 și 25 → extras la sfârșit de lună (31 = ultima zi), plata până pe 25.</div>
    <label class="f"><span>Plată automată (%)</span><input class="inp" id="obCp" inputmode="numeric" value="${D.cp ?? c.autoPct}"></label></div>
    <div class="card">${amtField('obCb', D.cb ?? 3129.97, 'Total de plată din ultimul extras (31 oct)')}
    ${amtField('obCpd', D.cpd ?? 0, 'Cât ai plătit deja din el (din 1 nov încoace)')}
    <div class="alert warn"><div class="ic">⚠️</div><div class="bd"><b>Atenție:</b>Captura arată 0,00 lei depuși și „Mandatory payment not done” pentru scadența din 25 noiembrie (minim 313 lei). Verifică în aplicația băncii dacă s-a tras plata automată de 10%. Dacă da, scrie 313 mai sus.</div></div>
    ${amtField('obCn', D.cn ?? 0, 'Cumpărături noi pe card după 31 oct (din extrasul curent)')}<div class="tiny">Le găsești în aplicația băncii la tranzacțiile din noiembrie. Dacă nu știi acum, lasă 0 și corectezi mai târziu din Card → Corectează datoria.</div></div>` + nav(4);
  } else if (OB.step === 4) {
    h += `<div class="step">PASUL 4 DIN 5</div><h1>🟦 eMAG Wallet</h1><p>Completat din capturile tale: limită ${lei(w.limit, 0)}, ${w.plans.length} comenzi în rate.</p>
    <div class="card">${w.plans.map(p => { const l = p.inst.filter(i => !i.paid); return `<div class="row"><div class="mid"><b>${esc(p.name)}</b><span>${p.count} rate · rămase ${l.length} · următoarea ${l[0] ? fmtD(l[0].d) : '-'}</span></div><div class="r">${lei(l.reduce((s, i) => s + (i.a || 0), 0))}</div></div>`; }).join('')}
    <div class="flex between" style="padding-top:10px"><b>Total rămas</b><b>${lei(walletDebt(w))}</b></div></div>
    <div class="alert info"><div class="ic">ℹ️</div><div class="bd"><b>A 5-a comandă</b>În prima captură se vede începutul încă unei comenzi („4 Rate”), tăiată jos. O adaugi oricând din Mai mult → Card & eMAG → „+ Adaugă comandă în rate”.</div></div>
    <label class="f"><span>Ratele eMAG se plătesc automat de pe cardul •••• 9048. Ce card e acela?</span><select class="inp" id="obWf"><option value="avail" ${D.wf !== 'card1' ? 'selected' : ''}>Card de debit / cont curent (scade din disponibil)</option><option value="card1" ${D.wf === 'card1' ? 'selected' : ''}>Cardul de credit (crește datoria cardului)</option></select></label>` + nav(5);
  } else if (OB.step === 5) {
    const main = S.categories.slice(0, 11);
    h += `<div class="step">PASUL 5 DIN 5</div><h1>Bugete pe perioadă</h1><p>Cât vrei să cheltui maxim între două salarii. Opțional – le poți seta și mai târziu.</p><div class="card">` +
      main.map(c => `<div class="row"><div class="em">${c.emoji}</div><div class="mid"><b>${esc(c.name)}</b></div><input class="inp" style="width:120px;text-align:right" inputmode="decimal" placeholder="—" data-obb="${c.id}" value="${c.budget ? amtStr(c.budget) : ''}"></div>`).join('') + '</div>' + nav('done', 'Gata, intră în aplicație ✅');
  }
  $('#main').innerHTML = h + '</div>'; scrollTo(0, 0);
  const imp = $('#obImp'); if (imp) imp.onchange = async e => { try { const d = parseBackup(await e.target.files[0].text()); await importData(d); toast('Backup restaurat ✅'); render(); } catch (err) { alert(err.message); } };
}
function obCollect() {
  const D = OB.d; const g = id => $('#' + id);
  if (g('obAv')) { D.av = parseAmt(g('obAv').value); D.sav = parseAmt(g('obSav').value); }
  if (g('obPs')) D.ps = g('obPs').value;
  if (g('obCl')) { D.cl = parseAmt(g('obCl').value); D.cs = +g('obCs').value || 31; D.cd = +g('obCd').value || 25; D.cp = +g('obCp').value || 10; D.cb = parseAmt(g('obCb').value); D.cpd = parseAmt(g('obCpd').value); D.cn = parseAmt(g('obCn').value); }
  if (g('obWf')) D.wf = g('obWf').value;
  $$('[data-obb]').forEach(i => { const v = parseAmt(i.value); cat(i.dataset.obb).budget = v > 0 ? v : null; });
}
function obFinish() {
  const D = OB.d; const t0 = today();
  S.settings.periodStart = D.ps || t0;
  const c = S.credits.find(x => x.kind === 'card'), w = S.credits.find(x => x.kind === 'bnpl');
  Object.assign(c, { limit: D.cl || c.limit, stDay: D.cs || 31, dueDay: D.cd || 25, autoPct: D.cp || 10 });
  w.payFrom = D.wf || 'avail';
  S.tx = [];
  const st = statementInfo(c).st;
  if (D.av) addTx({ t: 'adj', a: D.av + (D.sav || 0), d: S.settings.periodStart, note: 'Sold inițial' });
  if (D.sav) addTx({ t: 'gin', a: D.sav, goal: 'emergency', d: S.settings.periodStart, note: 'Economii existente' });
  if (D.cb) addTx({ t: 'cadj', a: D.cb, to: c.id, d: st, note: 'Datorie extras ' + fmtD(st) });
  if (D.cpd) addTx({ t: 'cpay', a: D.cpd, to: c.id, from: 'ext', d: t0, note: 'Plată deja făcută' });
  if (D.cn) addTx({ t: 'cadj', a: D.cn, to: c.id, d: t0, note: 'Cumpărături după extras' });
  S.settings.onboarded = true; S.settings.lastBackup = 0; save(true);
  NAV.tab = 'home'; NAV.stack = []; render(); takeSnap('configurare');
  toast('Gata! Următorul pas: activează backup-ul în cloud 💾', 'Acum', () => { NAV.tab = 'more'; NAV.stack = ['backup']; render(); }, 8000);
}
