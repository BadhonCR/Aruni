/* অরুণি — সব পেজের সাধারণ কোড: সেশন, API, শেল (হেডার + নেভবার), ফর্ম/CRUD, হিসাব */
const $ = id => document.getElementById(id);
const bn = (n, d = 0) => Number(n || 0).toLocaleString('bn-BD', { minimumFractionDigits: d, maximumFractionDigits: d });
const tk = (n, d = 0) => (n < 0 ? '−৳ ' + bn(-n, d) : '৳ ' + bn(n, d));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayStr = () => ymdBD(new Date());
const SKEY = 'aruni_sess_v4', CACHE = 'aruni_raw_v4';

// ---------- সেশন ----------
const sess = () => { try { return JSON.parse(localStorage.getItem(SKEY)); } catch (e) { return null; } };
const me = () => (sess() || {}).me || {};
const can = k => { const m = me(); return !!(m.admin || (k !== 'admin' && m[k])); };   // k: meal | fuel | dev | admin
function logout() { localStorage.removeItem(SKEY); localStorage.removeItem(CACHE); location.href = 'login.html'; }
function toast(t) { let e = $('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.className = 'toast'; document.body.append(e); } e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 3500); }

// ---------- সার্ভার ----------
async function api(payload) {
  try {
    const r = await (await fetch(CONFIG.SCRIPT_URL, { method: 'POST', body: JSON.stringify({ ...payload, token: (sess() || {}).token }) })).json();
    if (r.status === 'auth') { logout(); return r; }
    return r;
  } catch (e) { return { status: 'error', message: 'ইন্টারনেট সংযোগ দেখুন' }; }
}
async function fetchRaw() {
  const r = await (await fetch(CONFIG.SCRIPT_URL + '?token=' + encodeURIComponent((sess() || {}).token))).json();
  if (r.status === 'auth') { logout(); throw new Error('auth'); }
  if (r.status === 'error') throw new Error(r.message);
  if (r.me) localStorage.setItem(SKEY, JSON.stringify({ ...sess(), me: r.me }));   // পারমিশন বদলালে সাথে সাথে হালনাগাদ
  return r;
}

// ---------- শেল ----------
const IC = {
  home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  meal: '<path d="M3 12h18a9 9 0 0 1-18 0zM8 8c0-1.5 1-1.5 1-3M12 8c0-1.5 1-1.5 1-3M16 8c0-1.5 1-1.5 1-3"/>',
  fuel: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'
};
const NAV = [['dash', 'index.html', 'ড্যাশবোর্ড', 'home'], ['meal', 'meals.html', 'মিল', 'meal'], ['fuel', 'fuel-deposit.html', 'জ্বালানী', 'fuel'], ['more', 'more.html', 'আরও', 'more'], ['about', 'about.html', 'পরিচিতি', 'about']];
const TABS = {
  meal: [['meals.html', 'মিল'], ['bazaar.html', 'বাজার'], ['meal-deposit.html', 'জমা'], ['cook.html', 'রাধুনি']],
  fuel: [['fuel-deposit.html', 'জমা'], ['fuel-expense.html', 'খরচ'], ['rent.html', 'সিট ভাড়া'], ['extra-cook.html', 'বাড়তি রান্না']]
};
let DATA = null, MONTH = '';
// স্থির ফাইল (পেজ, CSS, JS, ফন্ট) ফোনে জমা রাখে, তাই রিলোড দ্রুত হয়
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
// ---------- রিফ্রেস প্রগ্রেস (উপরের বারের রঙ) ----------
const prog = { t: null, p: 0, el: () => document.querySelector('.top'),
  set(v) { const e = prog.el(); if (e) e.style.setProperty('--p', (prog.p = v) + '%'); },
  start() { const e = prog.el(); if (!e) return; clearInterval(prog.t); e.classList.remove('fail'); e.classList.add('nt', 'loading'); prog.set(0); void e.offsetWidth; e.classList.remove('nt'); prog.set(10); prog.t = setInterval(() => prog.set(prog.p + (92 - prog.p) * 0.07), 200); },
  done(ok = true) { const e = prog.el(); if (!e) return; clearInterval(prog.t); if (!ok) e.classList.add('fail'); prog.set(100); setTimeout(() => { e.classList.remove('loading', 'fail'); }, 700); }
};
const file = () => location.pathname.split('/').pop() || 'index.html';

// start({ nav, title, sub, need, back, render }) — লগইন যাচাই, শেল বানানো, ডেটা লোড, render(D) ডাকা
async function start(o) {
  if (!sess() || !sess().token) { location.href = 'login.html'; return; }
  const g = o.nav, tabs = TABS[g] || null;
  document.body.insertAdjacentHTML('afterbegin', `
  <header class="top"><div class="wrap top-in">
    <a class="brand" href="index.html"><span class="logo" aria-hidden="true">অ</span><span class="bt"><b>অরুণি ছাত্রাবাস</b><small>${esc(CONFIG.LOCATION)}</small></span></a>
    <div class="who">
      <button type="button" class="tbtn" id="rf" aria-label="তথ্য রিফ্রেস করুন"><svg class="ico" viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/></svg></button>
      <button type="button" class="tbtn user" id="ub" aria-label="আমার অ্যাকাউন্ট" aria-expanded="false" aria-controls="um">${esc(Array.from(me().name || 'অ')[0])}</button>
    </div>
    <div class="um" id="um" hidden>
      <div class="um-h"><b>${esc(me().name || '')}</b><small>${esc([me().role, me().uid].filter(Boolean).join(', '))}</small></div>
      <a href="profile.html?uid=${encodeURIComponent(me().uid)}">আমার প্রোফাইল</a>
      <a href="settings.html">সেটিং ও পাসওয়ার্ড</a>
      <button type="button" id="lo">লগআউট</button>
    </div>
  </div></header>
  <nav class="nav" aria-label="প্রধান মেনু">${NAV.map(([k, h, l, i]) => `<a href="${h}"${k === g ? ' class="on" aria-current="page"' : ''}><svg class="ico" viewBox="0 0 24 24">${IC[i]}</svg><span>${l}</span></a>`).join('')}</nav>
  <main class="wrap">${o.back ? '<a class="back" href="more.html">← আরও</a>' : ''}<h1 class="pt">${o.title}</h1>${o.sub ? `<p class="sub">${o.sub}</p>` : ''}
    ${tabs ? `<div class="tabs">${tabs.map(([h, l]) => `<a href="${h}"${h === file() ? ' class="on"' : ''}>${l}</a>`).join('')}</div>` : ''}
    <div id="msg" class="msg">⏳ লোড হচ্ছে…</div><div id="app" hidden></div></main>`);
  $('lo').onclick = logout;
  const um = $('um'), ub = $('ub');
  const menu = open => { um.hidden = !open; ub.setAttribute('aria-expanded', String(open)); };
  ub.onclick = () => menu(um.hidden);
  document.addEventListener('click', e => { if (!um.contains(e.target) && !ub.contains(e.target)) menu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !um.hidden) { menu(false); ub.focus(); } });
  $('rf').onclick = () => window.refresh && window.refresh();
  if (o.need && !can(o.need)) { $('msg').className = 'msg err'; $('msg').textContent = '🔒 এই পেজ দেখার অনুমতি আপনার নেই।'; return; }
  const paint = raw => { DATA = normalizeData(raw); $('msg').hidden = true; $('app').hidden = false; showAvatar(DATA); pickMonth(); o.render(DATA); };
  // আগের আঁকা তথ্যের সাথে না মিললে তবেই আবার আঁকা হয় (LastSeen বদল শুধু প্রোফাইল পেজে গোনা হয়)
  const sig = raw => JSON.stringify(raw, (k, v) => k === 'LastSeen' && file() !== 'profile.html' ? undefined : v);
  let shown = '', seq = 0, last = 0;
  window.refresh = async () => {
    const n = ++seq; last = Date.now(); prog.start();
    try {
      const raw = await fetchRaw();
      if (n !== seq) return;   // এর পরে নতুন অনুরোধ গেছে, পুরনো উত্তর বাদ
      prog.set(95);
      try { localStorage.setItem(CACHE, JSON.stringify(raw)); } catch (e) { }
      const s = sig(raw); if (s !== shown) { paint(raw); shown = s; }
      prog.done();
    } catch (e) {
      if (n !== seq) return;
      prog.done(false);
      if (!DATA) { $('msg').hidden = false; $('msg').className = 'msg err'; $('msg').innerHTML = 'ডেটা আনা যায়নি। <button class="btn sm" onclick="refresh()">আবার চেষ্টা</button>'; }
      else toast('অফলাইন — আগের তথ্য দেখানো হচ্ছে');
    }
  };
  try { const c = localStorage.getItem(CACHE); if (c) { const raw = JSON.parse(c); paint(raw); shown = sig(raw); } } catch (e) { }
  refresh();
  // পাতা খোলা থাকলে ৪ মিনিট পরপর "অনলাইনে আছি" জানানো
  setInterval(() => { if (!document.hidden) api({ op: 'ping' }); }, 4 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && DATA && Date.now() - last > 30000) refresh(); });
}
// হেডারের বৃত্তে নিজের ছবি; ছবি না থাকলে বা লোড না হলে নামের প্রথম বর্ণ
function showAvatar(d) {
  const b = $('ub'), url = (d.members.find(m => m.uid === me().uid) || {}).photo || '';
  if (!b || b.dataset.photo === url) return;
  b.dataset.photo = url;
  const letter = Array.from(me().name || 'অ')[0];
  b.textContent = letter;
  if (!/^https:\/\/(drive|lh3)\.google(usercontent)?\.com\//.test(url)) return;
  const img = new Image();
  img.alt = ''; img.referrerPolicy = 'no-referrer';
  img.onload = () => { if (b.dataset.photo === url) b.replaceChildren(img); };
  img.src = url;
}
function pickMonth() {
  if (MONTH === '' && window.ALL_OK) return;
  const ms = monthsOf(DATA);
  if (!MONTH || !ms.includes(MONTH)) MONTH = ms.includes(savedMonth()) ? savedMonth() : ms.includes(thisMonth()) ? thisMonth() : ms[0];
}
const monthSelect = (extra = '') => `<select id="month" aria-label="মাস">${extra}${monthsOf(DATA).map(m => `<option value="${m}"${m === MONTH ? ' selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>`;
function bindMonth(rerender) { const s = $('month'); if (s) s.onchange = () => { MONTH = s.value; if (MONTH) saveMonth(MONTH); rerender(); }; }

// ---------- ফর্ম (নিচ থেকে উঠে আসা শিট) ----------
// fields: [{k,label,type:'date|number|text|select|member', opts:[..], req, nameKey}] ; vals: প্রাথমিক মান
function formSheet({ title, fields, vals = {}, onSave, saveLabel = 'সংরক্ষণ' }) {
  const mem = DATA.members.filter(m => m.uid && (m.status !== 'Left' || m.uid === vals.UID));
  const f = x => {
    const v = vals[x.k] ?? '', a = `id="f_${x.k}" ${x.req ? 'required' : ''}`;
    if (x.type === 'select') return `<select ${a}>${(String(v) && !x.opts.some(o => String(o) === String(v)) ? [...x.opts, v] : x.opts).map(o => `<option${String(o) === String(v) ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    if (x.type === 'member') return `<select ${a}><option value="">সদস্য নির্বাচন করুন</option>${(x.extra || []).map(([ev, el]) => `<option value="${esc(ev)}"${ev === v ? ' selected' : ''}>${esc(el)}</option>`).join('')}${mem.map(m => `<option value="${esc(m.uid)}"${m.uid === v ? ' selected' : ''}>${esc(m.name)} (${esc(m.uid)})</option>`).join('')}</select>`;
    return `<input ${a} type="${x.type || 'text'}" ${x.type === 'number' ? 'inputmode="decimal" step="any" min="0"' : ''} value="${esc(v)}">`;
  };
  const el = document.createElement('div'); el.className = 'sheet';
  el.innerHTML = `<form><h2>${title}</h2>${fields.map(x => `<label for="f_${x.k}">${x.label}</label>${f(x)}`).join('')}<div class="row2"><button type="button" class="btn ghost" id="fc">বাতিল</button><button class="btn" id="fs">${saveLabel}</button></div></form>`;
  document.body.append(el);
  const close = () => el.remove();
  el.onclick = e => { if (e.target === el) close(); };
  $('fc').onclick = close;
  el.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const out = {}; fields.forEach(x => out[x.k] = $('f_' + x.k).value.trim());
    $('fs').disabled = true; $('fs').textContent = 'সংরক্ষণ হচ্ছে…';
    const ok = await onSave(out);
    if (ok) close(); else { $('fs').disabled = false; $('fs').textContent = saveLabel; }
  };
}
const memName = uid => (DATA.members.find(m => m.uid === uid) || {}).name || '';
// ---------- সদস্যের ছবি / নামের প্রথম বর্ণ (.av বৃত্তের ভিতরে বসে) ----------
// ছবি না থাকলে বা লোড না হলে নামের প্রথম বর্ণই দেখা যায়; ছবি লোড হলে বর্ণের উপর বসে যায়
const firstCh = n => { try { return [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(String(n || '?'))][0].segment; } catch (e) { return Array.from(n || '?')[0] || '?'; } };
const photoOk = u => /^https:\/\/(drive|lh3)\.google(usercontent)?\.com\//.test(u || '');
function avHtml(uid, name) {
  const m = DATA.members.find(x => x.uid === uid), url = m && m.photo, n = name || (m && m.name) || uid || '?';
  return esc(firstCh(n)) + (m ? `<span data-pf="${esc(uid)}" style="position:absolute;inset:0;z-index:1;cursor:pointer"></span>` : '') + (photoOk(url) ? `<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '');
}
// ---------- তারিখ সহায়ক (সব তারিখ 'yyyy-MM-dd', বাংলাদেশ সময়; সপ্তাহের দিন UTC ধরে হিসাব, তাই ফোনের টাইমজোন বাধা নয়) ----------
const dUTC = s => new Date(s + 'T00:00:00Z');
const addDays = (s, n) => { const d = dUTC(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nextFriday = () => { const t = todayStr(); return addDays(t, (5 - dUTC(t).getUTCDay() + 7) % 7); };   // আজ শুক্রবার হলে আজই
const longDate = s => dUTC(s).toLocaleDateString('bn-BD', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
// যোগদান থেকে অতিবাহিত সময়: 'X বছর Y মাস Z দিন' (প্রাক্তন হলে ছাড়ার তারিখ পর্যন্ত); হিসাব করা না গেলে ''
function tenure(m) {
  const from = m.join, to = m.status === 'Left' ? m.leave : todayStr();
  if (!from || !to || from > to) return '';
  const a = dUTC(from), b = dUTC(to);
  // n মাস পরের তারিখ; সেই মাসে দিনটি না থাকলে মাসের শেষ দিন (যেমন ৩১ জানুয়ারি → ২৮ ফেব্রুয়ারি)
  const plus = n => { const y = a.getUTCFullYear(), mo = a.getUTCMonth() + n, last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, mo, Math.min(a.getUTCDate(), last))); };
  let n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (plus(n) > b) n--;
  const days = Math.round((b - plus(n)) / 864e5);
  return [[Math.floor(n / 12), 'বছর'], [n % 12, 'মাস'], [days, 'দিন']].filter(x => x[0]).map(x => bn(x[0]) + ' ' + x[1]).join(' ') || '০ দিন';
}
const tenureLabel = m => m.status === 'Left' ? 'মেসে ছিলেন' : 'যোগদানের পর';
async function send(p, okMsg = 'সংরক্ষণ হয়েছে ✓') {
  const r = await api(p);
  if (r.status === 'success') { toast(okMsg); await refresh(); return true; }
  toast('⚠️ ' + (r.message || 'সমস্যা হয়েছে')); return false;
}

// ---------- জেনারিক জমা/খরচের তালিকা (যোগ, সংশোধন, মোছা) ----------
// cfg: { sheet, perm, list:D=>rows, fields, line:r=>{t,s,amt,cls}, toRow:(v)=>fields, fromRow:r=>vals, summary:(rows)=>html, allMonths }
function crud(cfg) {
  const root = $('app'), editable = can(cfg.perm);
  let q = '';
  const draw = () => {
    const all = cfg.list(DATA).filter(r => cfg.allMonths && MONTH === '' ? true : ymOf(r.date) === MONTH).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b._r._row - a._r._row));
    const rows = q ? all.filter(r => JSON.stringify(cfg.line(r)).toLowerCase().includes(q)) : all;
    root.innerHTML = `<div class="bar">${monthSelect(cfg.allMonths ? '<option value="">সব সময়</option>' : '')}<input id="q" type="search" placeholder="🔎 খুঁজুন" value="${esc(q)}"></div>
      ${cfg.summary ? `<div class="card">${cfg.summary(all)}</div>` : ''}
      ${!editable ? '<div class="msg warn">👁️ আপনি শুধু দেখতে পারবেন। যোগ বা সংশোধনের অনুমতি Admin দেন।</div>' : ''}
      ${cfg.header ? cfg.header(all) : ''}
      <div class="card"${cfg.listTitle ? ' style="margin-bottom:70px"' : ''}>${cfg.listTitle ? `<h2>${cfg.listTitle}</h2>` : ''}<ul class="list">${rows.length ? rows.map((r, i) => { const l = cfg.line(r); return `<li class="item"><div class="m"><b>${l.t}</b><small>${l.s}</small></div><span class="amt ${l.cls || ''}">${l.amt}</span>${editable ? `<span class="act"><button class="btn ghost sm" data-e="${i}" aria-label="সংশোধন">✏️</button><button class="btn danger sm" data-d="${i}" aria-label="মুছুন">🗑️</button></span>` : ''}</li>`; }).join('') : '<li class="item mut">কোনো তথ্য নেই</li>'}</ul></div>
      ${editable ? '<button class="btn fab" id="add">＋ যোগ করুন</button>' : ''}`;
    if (cfg.footer) root.insertAdjacentHTML('beforeend', cfg.footer(all));
    bindMonth(draw); $('q').oninput = e => { q = e.target.value.trim().toLowerCase(); const p = e.target.selectionStart; draw(); $('q').focus(); $('q').setSelectionRange(p, p); };
    const match = r => { const { _row, ...vals } = r._r; return { row: _row, vals }; };
    const edit = r => formSheet({ title: 'সংশোধন', fields: cfg.fields, vals: cfg.fromRow(r), onSave: v => { const e = cfg.check && cfg.check(v); if (e) { toast('⚠️ ' + e); return false; } return send({ sheet: cfg.sheet, op: 'update', match: match(r), fields: cfg.toRow(v) }); } });
    root.querySelectorAll('[data-e]').forEach(b => b.onclick = () => edit(rows[b.dataset.e]));
    root.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const r = rows[b.dataset.d]; if (confirm('এই তথ্যটি মুছে ফেলবেন?\n' + cfg.line(r).t + ' — ' + cfg.line(r).amt)) send({ sheet: cfg.sheet, op: 'delete', match: match(r) }, 'মুছে ফেলা হয়েছে'); });
    if (editable) $('add').onclick = () => formSheet({ title: cfg.addTitle || 'নতুন যোগ', fields: cfg.fields, vals: { Date: todayStr(), ...(cfg.defaults || {}) }, onSave: v => { const e = cfg.check && cfg.check(v); if (e) { toast('⚠️ ' + e); return false; } return send({ sheet: cfg.sheet, op: 'add', fields: cfg.toRow(v) }); } });
  };
  draw();
}
const memFields = (nameKey) => v => ({ UID: v.UID, [nameKey]: memName(v.UID) });

// ---------- বাড়তি রান্নার হিসাব (মিলের বাইরে রাতের রান্না) ----------
// প্রতিটি খরচ = (যারা খেয়েছে + গেস্টের সংখ্যা) ভাগে সমান ভাগ; গেস্টের ভাগ যে সদস্যের গেস্ট, তার খরচে যুক্ত হয়।
function calcExtra(d, M) {
  const rows = (d.extra || []).filter(r => ymOf(r.date) === M).sort((a, b) => a.date.localeCompare(b.date) || (a._r._row || 0) - (b._r._row || 0));
  const byUid = {};
  const P = u => byUid[u] || (byUid[u] = { uid: u, name: memName(u) || u, ate: 0, guests: 0, units: 0, cost: 0, dep: 0 });
  const entries = rows.map(r => {
    const units = {};
    r.uids.forEach(u => { units[u] = (units[u] || 0) + 1; P(u).ate++; });
    Object.entries(r.guests).forEach(([u, n]) => { units[u] = (units[u] || 0) + n; P(u).guests += n; });
    const total = Object.values(units).reduce((a, b) => a + b, 0), unit = total ? r.amount / total : 0;
    const who = Object.entries(units).map(([u, n]) => { P(u).units += n; P(u).cost += n * unit; return { uid: u, name: P(u).name, ate: r.uids.includes(u), guests: r.guests[u] || 0, units: n, cost: n * unit }; })
      .sort((a, b) => a.uid.localeCompare(b.uid, 'en', { numeric: true }));
    const deps = Object.entries(r.deposits || {}).map(([u, a]) => { P(u).dep += a; return { uid: u, name: P(u).name, amount: a }; }).sort((a, b) => a.uid.localeCompare(b.uid, 'en', { numeric: true }));
    return { ...r, units: total, unit, who, deps, depTotal: deps.reduce((s, x) => s + x.amount, 0) };
  });
  const people = Object.values(byUid).sort((a, b) => a.uid.localeCompare(b.uid, 'en', { numeric: true }));
  people.forEach(p => p.bal = Math.round(p.dep - p.cost));   // + = বেশি জমা (ফেরত/অগ্রিম), − = বাকি
  return { entries, people, byUid, total: entries.reduce((s, e) => s + e.amount, 0), totalDep: entries.reduce((s, e) => s + e.depTotal, 0) };
}

// ---------- হিসাব (ড্যাশবোর্ড, তুলনা ইত্যাদির জন্য) ----------
function calcMonth(d, M) {
  const inM = s => ymOf(s) === M, key = r => r.uid || r.name;
  const sumBy = (rows, f) => rows.reduce((o, r) => (o[key(r)] = (o[key(r)] || 0) + f(r), o), {});
  const sum = (rows, f) => rows.reduce((s, r) => s + f(r), 0);
  const all = d.members;
  const bazaar = d.bazaar.filter(r => inM(r.date)), meals = d.meals.filter(r => inM(r.date));
  const mm = sumBy(meals, r => r.count), dep = sumBy(d.mealDeposits.filter(r => inM(r.date)), r => r.amount);
  const totalBazaar = sum(bazaar, r => r.amount), totalMeals = sum(meals, r => r.count), rate = totalMeals > 0 ? totalBazaar / totalMeals : 0;
  const totalDeposit = sum(Object.values(dep).map(v => ({ v })), x => x.v);
  const exps = d.fuelExpense.filter(r => inM(r.date)).map(r => ({ ...r, who: expenseWho(r, all, M) }));
  const share = {}; exps.forEach(r => r.who.forEach(u => share[u] = (share[u] || 0) + r.amount / r.who.length));
  const isRent = r => /সিট\s*ভাড়া/.test(r.note);                 // ভাড়ার জমা জ্বালানী ব্যালেন্সে ধরা হয় না — ভাড়ার জন্য আলাদা Paid/Due
  const fdep = sumBy(d.fuelDeposits.filter(r => inM(r.date) && !isRent(r)), r => r.amount);
  const rentPaid = Object.fromEntries(d.rent.filter(r => r.month === M).map(r => [r.uid, r.paid]));
  const people = all.filter(m => activeIn(m, M) || mm[key(m)] || dep[key(m)] || share[m.uid] || fdep[key(m)]).map(m => {
    const mc = mm[key(m)] || 0, dp = dep[key(m)] || 0, cost = mc * rate, fs = share[m.uid] || 0, fd = fdep[key(m)] || 0;
    return { ...m, meals: mc, mdep: dp, mcost: cost, mbal: Math.round(dp - cost), fshare: fs, fdep: fd, fbal: Math.round(fd - fs), rent: !!rentPaid[m.uid], rentAmt: SEAT_RENT[m.room] || 0, active: activeIn(m, M) };
  });
  return { rate, totalBazaar, totalMeals, totalDeposit, cash: totalDeposit - totalBazaar, fuelTotal: sum(exps, r => r.amount), fuelCollected: sum(Object.values(fdep).map(v => ({ v })), x => x.v), exps, people, nActive: all.filter(m => activeIn(m, M)).length };
}

// ---------- নাম বা ছবিতে ট্যাপ করলে সদস্যের প্রোফাইল ----------
document.addEventListener('click', e => {
  const t = e.target;
  if (!DATA || file() === 'profile.html' || t.closest('a,button,input,select,textarea,label,.um,.nav')) return;
  let uid = t.dataset.pf;
  if (!uid) { const hit = DATA.members.filter(m => m.name === t.textContent.trim()); if (hit.length === 1) uid = hit[0].uid; }
  if (uid) location.href = 'profile.html?uid=' + encodeURIComponent(uid);
});
