// ---------- date, stocare, backup ----------
const SCHEMA = 1;
const PAL = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];

function C(name, emoji, ci, subs) {
  return { id: uid(), name, emoji, color: PAL[ci % 8], budget: null, subs: subs.concat('Altele').map(n => ({ id: uid(), name: n })) };
}
function defaultCategories() {
  return [
    C('Mâncare', '🛒', 5, ['Supermarket', 'Piață', 'Brutărie / patiserie', 'Cafea & snacks']),
    C('Restaurant & livrări', '🍔', 1, ['Restaurant', 'Livrări (Glovo, Tazz, Bolt Food)', 'Fast-food', 'Cafenea']),
    C('Facturi', '💡', 3, ['Curent', 'Întreținere (apă + căldură)', 'Internet / TV', 'Telefon']),
    C('Locuință', '🏠', 6, ['Reparații', 'Mobilă și obiecte', 'Renovări', 'Asigurare locuință']),
    C('Transport', '🚇', 0, ['Transport public', 'Taxi / Bolt / Uber', 'Trotinetă / bicicletă', 'Tren / autocar']),
    C('Cumpărături', '🛍️', 4, ['Online (eMAG etc.)', 'Cosmetice & igienă', 'Diverse']),
    C('Haine', '👕', 7, ['Haine', 'Încălțăminte', 'Accesorii']),
    C('Casă & întreținere', '🧽', 2, ['Curățenie & detergenți', 'Ustensile', 'Decor']),
    C('Electronice', '📱', 0, ['Telefon & accesorii', 'Calculator', 'Gadgeturi', 'Reparații']),
    C('Ieșiri & distracție', '🎉', 4, ['Ieșiri cu prietenii', 'Bar / club', 'Cinema / teatru', 'Concerte / evenimente', 'Călătorii']),
    C('Abonamente', '🔁', 6, ['Streaming video', 'Muzică', 'Sală / sport', 'Aplicații / cloud']),
    C('Hobby', '🎮', 1, ['Jocuri', 'Sport / echipament', 'Cărți']),
    C('Sănătate', '💊', 7, ['Farmacie', 'Medic / analize', 'Stomatolog', 'Optică']),
    C('Educație', '🎓', 2, ['Taxe facultate', 'Cărți & materiale', 'Cursuri', 'Printuri / copii']),
    C('Cadouri', '🎁', 3, ['Familie', 'Prieteni', 'Donații']),
    C('Bancă', '🏦', 0, ['Dobânzi', 'Comisioane', 'Taxe card']),
    C('Diverse', '📦', 5, ['Diverse'])
  ];
}
function defaultSources() {
  return [
    { id: 'salary', name: 'Salariu', emoji: '💼', salary: true },
    { id: uid(), name: 'Părinți', emoji: '👨‍👩‍👦' },
    { id: uid(), name: 'Bonusuri și prime', emoji: '🎯' },
    { id: uid(), name: 'Alte venituri', emoji: '➕' }
  ];
}

// --- date pre-încărcate din capturile tale (26 nov 2026) ---
function seedCreditCard() {
  return { id: 'card1', kind: 'card', name: 'Card de credit', emoji: '💳', limit: 4016, stDay: 31, dueDay: 25, autoPct: 10 };
}
function I(n, a, d, paid, est) { return { n, a, d, paid: !!paid, est: !!est }; }
function seedEmag() {
  return {
    id: 'emag', kind: 'bnpl', name: 'eMAG Wallet', emoji: '🟦', limit: 7000, payFrom: 'avail',
    plans: [
      { id: uid(), name: 'Comanda 506732267', count: 4, inst: [I(1, 32.22, '2026-09-04', 1), I(2, 30.98, '2026-10-04', 1), I(3, 30.98, '2026-11-03', 1), I(4, 30.97, '2026-12-03')] },
      { id: uid(), name: 'Comanda 534967927', count: 6, inst: [I(1, 136.37, '2026-10-08', 1), I(2, 132.49, '2026-11-07', 1), I(3, 132.49, '2026-12-07'), I(4, 132.49, '2027-01-06'), I(5, 132.49, '2027-02-05', 0, 1), I(6, 132.52, '2027-03-07', 0, 1)] },
      { id: uid(), name: 'Comanda 513469893', count: 12, inst: [I(1, 31.84, '2026-09-15', 1), I(2, 28.43, '2026-10-15', 1), I(3, 28.43, '2026-11-14', 1), I(4, 28.43, '2026-12-14'),
        I(5, 28.43, '2027-01-13', 0, 1), I(6, 28.43, '2027-02-12', 0, 1), I(7, 28.43, '2027-03-14', 0, 1), I(8, 28.43, '2027-04-13', 0, 1), I(9, 28.43, '2027-05-13', 0, 1), I(10, 28.43, '2027-06-12', 0, 1), I(11, 28.43, '2027-07-12', 0, 1), I(12, 28.47, '2027-08-11', 0, 1)] },
      { id: uid(), name: 'Comanda 517595460', count: 6, inst: [I(1, null, '2026-09-23', 1, 1), I(2, null, '2026-10-23', 1, 1), I(3, 27.59, '2026-11-22', 1), I(4, 27.57, '2026-12-21'), I(5, 27.56, '2027-01-20'), I(6, 27.58, '2027-02-19')] }
    ]
  };
}

function makeDefault() {
  return {
    v: SCHEMA, savedAt: 0,
    settings: { onboarded: false, eur: 4.97, periodStart: today(), lastBackup: 0, lastCloud: 0, created: Date.now() },
    categories: defaultCategories(),
    sources: defaultSources(),
    tx: [],
    credits: [seedCreditCard(), seedEmag()],
    goals: [{ id: 'emergency', name: 'Fond de urgență', emoji: '🛟', color: '#00a888', target: null, autoTarget: true, pct: 10 }],
    recurring: [],
    loans: [],
    favorites: []
  };
}

// migrări viitoare: fiecare versiune nouă își convertește datele, nu le aruncă
function migrate(s) {
  if (!s || typeof s !== 'object') return null;
  const d = makeDefault();
  for (const k of Object.keys(d)) if (s[k] === undefined) s[k] = d[k];
  s.settings = Object.assign({}, d.settings, s.settings);
  // if (s.v < 2) { ...conversie... ; s.v = 2 }
  s.v = SCHEMA;
  return s;
}

// ---------- IndexedDB + localStorage (salvare dublă) ----------
const DBN = 'portofel', LSK = 'portofel_state_v1', LSS = 'portofel_secret';
let _db = null;
function idb() {
  if (_db) return Promise.resolve(_db);
  return new Promise((res, rej) => {
    try {
      const r = indexedDB.open(DBN, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { _db = r.result; res(_db); };
      r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
}
async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function idbSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }

let S = null;          // starea aplicației
let SECRET = {};       // token cloud (nu intră în backup-uri)
let saveTimer = null;

async function loadState() {
  let a = null, b = null;
  try { a = await idbGet('state'); } catch (e) { console.warn('IDB', e); }
  try { b = JSON.parse(localStorage.getItem(LSK) || 'null'); } catch (e) { }
  let s = a && b ? (a.savedAt >= b.savedAt ? a : b) : (a || b);
  S = migrate(s) || makeDefault();
  try { SECRET = (await idbGet('secret')) || JSON.parse(localStorage.getItem(LSS) || '{}') || {}; } catch (e) { SECRET = {}; }
  return S;
}
function save(immediate) {
  S.savedAt = Date.now();
  clearTimeout(saveTimer);
  const go = () => {
    const json = JSON.stringify(S);
    try { localStorage.setItem(LSK, json); } catch (e) { console.warn('LS', e); }
    idbSet('state', JSON.parse(json)).catch(e => console.warn('IDB save', e));
    cloudSchedule();
  };
  immediate ? go() : (saveTimer = setTimeout(go, 150));
}
function saveSecret() {
  try { localStorage.setItem(LSS, JSON.stringify(SECRET)); } catch (e) { }
  idbSet('secret', SECRET).catch(() => { });
}
async function requestPersist() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) { }
  return false;
}

// ---------- instantanee interne (ultimele 10) ----------
async function getSnaps() { try { return (await idbGet('snaps')) || []; } catch (e) { return []; } }
async function takeSnap(reason) {
  if (!S || !S.settings.onboarded) return;
  const snaps = await getSnaps();
  const last = snaps[0];
  if (reason === 'open' && last && Date.now() - last.ts < 3600e3) return;
  snaps.unshift({ ts: Date.now(), reason, n: S.tx.length, json: JSON.stringify(S) });
  try { await idbSet('snaps', snaps.slice(0, 10)); } catch (e) { }
}
async function restoreSnap(ts) {
  const snaps = await getSnaps(); const s = snaps.find(x => x.ts === ts); if (!s) return false;
  await takeSnap('înainte de restaurare');
  S = migrate(JSON.parse(s.json)); save(true); return true;
}

// ---------- export / import fișier ----------
function backupJSON() { return JSON.stringify({ app: 'portofel', exportedAt: new Date().toISOString(), data: S }, null, 1); }
async function exportBackup() {
  const name = 'portofel-backup-' + today() + '.json';
  const blob = new Blob([backupJSON()], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  let ok = false;
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Backup Portofel' }); ok = true; }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  if (!ok) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); ok = true;
  }
  S.settings.lastBackup = Date.now(); save(true);
  return ok;
}
function parseBackup(text) {
  const o = JSON.parse(text);
  const d = o && o.app === 'portofel' ? o.data : o;
  if (!d || !Array.isArray(d.tx) || !Array.isArray(d.categories)) throw new Error('Fișierul nu e un backup Portofel valid.');
  return migrate(d);
}
async function importData(d) {
  await takeSnap('înainte de import');
  S = d; S.settings.onboarded = true; save(true);
}

// ---------- backup automat în cloud (depozit PRIVAT GitHub „portofel-date”) ----------
// Fiecare salvare devine un commit, deci ai și istoricul tuturor versiunilor.
const CLOUD_REPO = 'portofel-date', CLOUD_FILE = 'portofel-backup.json';
let cloudTimer = null, cloudBusy = false;
function cloudOn() { return !!(SECRET.token && SECRET.auto); }
function cloudSchedule() { if (!cloudOn()) return; clearTimeout(cloudTimer); cloudTimer = setTimeout(cloudPush, 20000); }
async function gh(path, opt = {}, raw) {
  const r = await fetch('https://api.github.com' + path, Object.assign({ cache: 'no-store' }, opt, {
    headers: Object.assign({ 'Authorization': 'Bearer ' + SECRET.token, 'Accept': raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' }, opt.headers || {})
  }));
  if (!r.ok) {
    const e = new Error(r.status === 401 ? 'Codul de acces GitHub e invalid sau a expirat. Generează altul (vezi Ghid).' : r.status === 404 ? 'Nu găsesc depozitul privat „' + CLOUD_REPO + '” sau codul nu are acces la el.' : r.status === 403 ? 'Codul nu are permisiunea Contents: Read and write pe „' + CLOUD_REPO + '”.' : 'GitHub a răspuns ' + r.status);
    e.status = r.status; throw e;
  }
  return r.status === 204 ? null : raw ? r.text() : r.json();
}
async function cloudPath() {
  if (!SECRET.owner) { SECRET.owner = (await gh('/user')).login; saveSecret(); }
  return '/repos/' + SECRET.owner + '/' + CLOUD_REPO + '/contents/' + CLOUD_FILE;
}
const b64 = str => { const bytes = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); };
async function cloudPush() {
  if (!SECRET.token || cloudBusy || !navigator.onLine) return;
  cloudBusy = true;
  try {
    const path = await cloudPath();
    let sha;
    try { sha = (await gh(path)).sha; } catch (e) { if (e.status !== 404) throw e; await gh('/repos/' + SECRET.owner + '/' + CLOUD_REPO); }
    await gh(path, { method: 'PUT', body: JSON.stringify({ message: 'Backup ' + new Date().toISOString(), content: b64(backupJSON()), sha }) });
    S.settings.lastCloud = Date.now(); S.settings.cloudErr = '';
  } catch (e) { S.settings.cloudErr = String(e.message || e); }
  try { localStorage.setItem(LSK, JSON.stringify(S)); idbSet('state', JSON.parse(JSON.stringify(S))).catch(() => { }); } catch (e) { }
  cloudBusy = false;
  if (typeof refreshIfOn === 'function') refreshIfOn('backup');
}
async function cloudPull() {
  const text = await gh(await cloudPath(), {}, true);
  const d = parseBackup(text); const o = JSON.parse(text);
  return { data: d, when: o.exportedAt || new Date().toISOString() };
}
