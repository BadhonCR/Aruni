/* =========================================================
   ব্যবস্থাপনা পেজ — মিল ও জ্বালানী ম্যানেজারের জমা-খরচের পূর্ণ ব্যবস্থাপনা
   সংশোধন (✏️) এবং মুছে ফেলা (🗑️) সাপোর্টেড।
   তারিখ সর্বত্র YYYY-MM-DD (বছর-মাস-দিন) ফরম্যাটে দেখানো হয়।
   ========================================================= */
const $ = id => document.getElementById(id);
const bn = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 0 });
const tk = n => '৳ ' + bn(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v4';

// ---------- তারিখ ----------
const fmtDay = s => String(s || '').slice(0, 10) || '—';
const todayStr = () => {
  const d = new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
};

// ---------- স্টেট ----------
const state = {
  data: null,
  month: '',
  manager: 'meal',        // 'meal' | 'fuel'
  sub: { meal: 'dep', fuel: 'dep' },
  edit: null              // { sheet, original, _match }
};

const monthRows = (rows, M) => (rows || [])
  .filter(r => r && ymOf(r.date) === M)
  .sort((a, b) => String(b.date).localeCompare(String(a.date)));

function toast(text, action) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  if (action) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'toast-act'; b.textContent = action.label;
    b.onclick = () => { t.hidden = true; clearTimeout(toast._t); action.run(); };
    t.append(' ', b);
  }
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), action ? 10000 : 5000);
}

// ক্লায়েন্টের কী → শিটের আসল নাম (সার্ভার শিটের নাম ধরে খোঁজে)
const SHEET_NAME = { mealDeposits: 'MealDeposits', bazaar: 'Bazaar', fuelDeposits: 'FuelDeposits', fuelExpense: 'FuelExpense' };
// Apps Script-এর ন্যূনতম সংস্করণ (v3.2+ লাগবে: সারি-নম্বর সহ সংশোধন/মোছা)
const OK_VERSION = /^v(3\.([2-9]|\d{2,})|[4-9])/;
const needAdmin = () => isAdmin() ? false : (toast('🔒 এটি করতে আগে Admin হিসেবে লগইন করুন'), true);

// =========================================================
//  লোড
// =========================================================
async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !state.data) {
    try { apply(normalizeData(JSON.parse(cached).data)); } catch (e) {}
  }
  if (!state.data) {
    msg.hidden = false; msg.className = 'msg';
    msg.textContent = '⏳ তালিকা লোড হচ্ছে…';
  }
  try {
    const raw = await (await fetch(CONFIG.SCRIPT_URL)).json();
    const data = normalizeData(raw);
    try { localStorage.setItem(CACHE, JSON.stringify({ data: raw, time: Date.now() })); } catch (e) {}
    apply(data);
    $('sync').textContent = 'সর্বশেষ হালনাগাদ: ' +
      new Date().toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
    return true;
  } catch (err) {
    console.error('[load] error', err);
    $('sync').textContent = state.data ? 'অফলাইন — আগের সংরক্ষিত হিসাব' : 'ডেটা আনা যায়নি';
    if (!state.data) {
      msg.hidden = false; msg.className = 'msg err';
      msg.innerHTML = 'ডেটা আনা যায়নি। ইন্টারনেট দেখে <button class="btn" type="button" id="retry">আবার চেষ্টা করুন</button>';
      $('retry').onclick = load;
    }
    return false;
  }
}

function apply(data) {
  state.data = data;
  const months = monthsOf(data);
  if (!state.month || !months.includes(state.month))
    state.month = months.includes(savedMonth()) ? savedMonth()
                : months.includes(thisMonth()) ? thisMonth() : months[0];
  const sel = $('month');
  sel.innerHTML = months.map(m => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  sel.value = state.month;
  render();
  $('msg').hidden = true;
}

// =========================================================
//  রেন্ডার
// =========================================================
function fillMemberSelects() {
  const members = state.data.members;
  const opt = m => `<option value="${esc(m.uid)}" data-name="${esc(m.name)}">${m.uid ? esc(m.uid) + ' — ' : ''}${esc(m.name)}${m.status === 'Left' ? ' (ছেড়েছেন)' : ''}</option>`;
  ['meal-dep-member', 'meal-bz-shopper', 'fuel-dep-member'].forEach(id => {
    const sel = $(id), cur = sel.value;
    const label = id === 'meal-bz-shopper' ? 'বাজার কে করেছেন?' : 'সদস্য নির্বাচন করুন';
    sel.innerHTML = `<option value="">${label}</option>` + members.map(opt).join('');
    sel.value = members.some(m => m.uid === cur) ? cur : '';
  });
}

function renderExpPicker() {
  const box = $('fuel-exp-members');
  const members = state.data.members;
  const key = members.map(m => m.uid).join('|');
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    box.innerHTML = members.filter(m => m.uid).map(m =>
      `<label class="chk"><input type="checkbox" value="${esc(m.uid)}" checked> <span><span class="uid-tag">${esc(m.uid)}</span>${esc(m.name)}${m.status === 'Left' ? ' (ছেড়েছেন)' : ''}</span></label>`
    ).join('');
  }
  box.hidden = $('fuel-exp-all').checked;
}

function render() {
  fillMemberSelects();
  renderExpPicker();
  renderManagers();
  renderRecent();
  renderKpis();
  renderMealDep();
  renderMealBz();
  renderFuelDep();
  renderFuelExp();
  renderDiag();
  applyFilter();
  markEditing();
}

function renderManagers() {
  document.querySelectorAll('.mgr-tabs [data-mgr]').forEach(b =>
    b.setAttribute('aria-selected', b.dataset.mgr === state.manager));
  document.querySelectorAll('[data-panel]').forEach(p =>
    p.hidden = p.dataset.panel !== state.manager);

  ['meal', 'fuel'].forEach(mgr => {
    const sub = state.sub[mgr];
    document.querySelectorAll(`[data-${mgr === 'meal' ? 'msub' : 'fsub'}]`).forEach(b =>
      b.setAttribute('aria-selected', b.dataset[mgr === 'meal' ? 'msub' : 'fsub'] === sub));
    const depForm = $(`form-${mgr === 'meal' ? 'meal' : 'fuel'}-dep`);
    const otherForm = $(`form-${mgr === 'meal' ? 'meal-bz' : 'fuel-exp'}`);
    if (depForm) depForm.hidden = sub !== 'dep';
    if (otherForm) otherForm.hidden = sub !== (mgr === 'meal' ? 'bz' : 'exp');
  });
}

function renderKpis() {
  const d = state.data;
  const dep = monthRows(d.mealDeposits, state.month).reduce((s, r) => s + r.amount, 0);
  const bz = monthRows(d.bazaar, state.month).reduce((s, r) => s + r.amount, 0);
  const fuel = monthRows(d.fuelDeposits, state.month).reduce((s, r) => s + r.amount, 0);
  const exp = monthRows(d.fuelExpense, state.month).reduce((s, r) => s + r.amount, 0);
  $('k-dep').textContent = tk(dep);
  $('k-bazaar').textContent = tk(bz);
  $('k-fuel').textContent = tk(fuel);
  $('k-exp').textContent = tk(exp);
  const setBal = (id, v) => { const e = $(id); e.textContent = (v < 0 ? '− ' : '') + tk(Math.abs(v)); e.className = v < 0 ? 'neg' : ''; };
  setBal('k-mbal', dep - bz); setBal('k-fbal', fuel - exp);
}

function renderRecent() {
  const d = state.data, items = [];
  monthRows(d.mealDeposits, state.month).forEach(r => items.push({
    date: r.date, cat: 'মিল জমা', title: r.name, amount: r.amount, sign: '+', cls: 'dep'
  }));
  monthRows(d.bazaar, state.month).forEach(r => items.push({
    date: r.date, cat: 'বাজার', title: r.shopper || r.name || '—', amount: r.amount, sign: '−', cls: 'exp'
  }));
  monthRows(d.fuelDeposits, state.month).forEach(r => items.push({
    date: r.date, cat: 'জ্বালানী জমা', title: r.name, amount: r.amount, sign: '+', cls: 'dep'
  }));
  monthRows(d.fuelExpense, state.month).forEach(r => items.push({
    date: r.date, cat: r.title, title: 'ফিক্সড খরচ', amount: r.amount, sign: '−', cls: 'exp'
  }));
  items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const top = items.slice(0, 8);
  $('recent-list').innerHTML = top.length ? top.map(x => `
    <li>
      <span class="rec-main">
        <span class="rec-title">${esc(x.title)} <small>· ${esc(x.cat)}</small></span>
        <small class="rec-meta">${fmtDay(x.date)}</small>
      </span>
      <span class="rec-amt ${x.cls}">${x.sign} ${tk(x.amount)}</span>
    </li>`).join('')
    : '<li class="empty">এই মাসে এখনো কোনো কার্যক্রম নেই।</li>';
}

function renderMealDep() {
  const rows = monthRows(state.data.mealDeposits, state.month);
  $('meal-dep-total').innerHTML = tk(rows.reduce((s, r) => s + r.amount, 0)) + `<small class="dsum">${depSummary(rows)}</small>`;
  $('meal-dep-list').innerHTML = rows.length
    ? rows.map((r, i) => `
      <li>
        <span class="who">
          <b>${r.uid ? `<span class="uid-tag">${esc(r.uid)}</span>` : ''}${esc(r.name)}</b>
          <small>${fmtDay(r.date)}</small>
        </span>
        <span class="cnt">${tk(r.amount)}</span>
        <span class="rec-actions">
          <button type="button" class="rec-btn" title="সংশোধন" data-act="edit" data-sheet="mealDeposits" data-idx="${i}"><svg class="ico"><use href="#i-edit"/></svg></button>
          <button type="button" class="rec-btn del" title="মুছুন" data-act="del" data-sheet="mealDeposits" data-idx="${i}"><svg class="ico"><use href="#i-trash"/></svg></button>
        </span>
      </li>`).join('')
    : '<li class="empty">এই মাসে কোনো জমা নেই।</li>';
}

function renderMealBz() {
  const rows = monthRows(state.data.bazaar, state.month);
  $('meal-bz-total').textContent = tk(rows.reduce((s, r) => s + r.amount, 0));
  $('meal-bz-list').innerHTML = rows.length
    ? rows.map((r, i) => `
      <li>
        <span class="who">
          <b>${esc(r.shopper || r.name || '—')}</b>
          <small>${fmtDay(r.date)} · ${esc(r.items || 'সর্বমোট')}</small>
        </span>
        <span class="cnt">${tk(r.amount)}</span>
        <span class="rec-actions">
          <button type="button" class="rec-btn" title="সংশোধন" data-act="edit" data-sheet="bazaar" data-idx="${i}"><svg class="ico"><use href="#i-edit"/></svg></button>
          <button type="button" class="rec-btn del" title="মুছুন" data-act="del" data-sheet="bazaar" data-idx="${i}"><svg class="ico"><use href="#i-trash"/></svg></button>
        </span>
      </li>`).join('')
    : '<li class="empty">এই মাসে কোনো বাজার নেই।</li>';
}

function renderFuelDep() {
  const rows = monthRows(state.data.fuelDeposits, state.month);
  $('fuel-dep-total').innerHTML = tk(rows.reduce((s, r) => s + r.amount, 0)) + `<small class="dsum">${depSummary(rows)}</small>`;
  $('fuel-dep-list').innerHTML = rows.length
    ? rows.map((r, i) => `
      <li>
        <span class="who">
          <b>${r.uid ? `<span class="uid-tag">${esc(r.uid)}</span>` : ''}${esc(r.name)}</b>
          <small>${fmtDay(r.date)}${r.note ? ' · ' + esc(r.note) : ''}</small>
        </span>
        <span class="cnt">${tk(r.amount)}</span>
        <span class="rec-actions">
          <button type="button" class="rec-btn" title="সংশোধন" data-act="edit" data-sheet="fuelDeposits" data-idx="${i}"><svg class="ico"><use href="#i-edit"/></svg></button>
          <button type="button" class="rec-btn del" title="মুছুন" data-act="del" data-sheet="fuelDeposits" data-idx="${i}"><svg class="ico"><use href="#i-trash"/></svg></button>
        </span>
      </li>`).join('')
    : '<li class="empty">এই মাসে কোনো জমা নেই।</li>';
}

function renderFuelExp() {
  const rows = monthRows(state.data.fuelExpense, state.month);
  const members = state.data.members;
  const nameOf = Object.fromEntries(members.map(m => [m.uid, m.name]));
  $('fuel-exp-total').textContent = tk(rows.reduce((s, r) => s + r.amount, 0));
  $('fuel-exp-list').innerHTML = rows.length
    ? rows.map((r, i) => {
        const who = expenseWho(r, members, state.month);
        const whoTxt = who.length <= 3 ? who.map(u => nameOf[u] || u).join(', ') : `${bn(who.length)} জন`;
        return `
        <li>
          <span class="who">
            <b>${esc(r.title)}</b>
            <small>${fmtDay(r.date)} · ${esc(whoTxt)} · জনপ্রতি ${tk(who.length ? r.amount / who.length : 0)}</small>
          </span>
          <span class="cnt">${tk(r.amount)}</span>
          <span class="rec-actions">
            <button type="button" class="rec-btn" title="সংশোধন" data-act="edit" data-sheet="fuelExpense" data-idx="${i}"><svg class="ico"><use href="#i-edit"/></svg></button>
            <button type="button" class="rec-btn del" title="মুছুন" data-act="del" data-sheet="fuelExpense" data-idx="${i}"><svg class="ico"><use href="#i-trash"/></svg></button>
          </span>
        </li>`;
      }).join('')
    : '<li class="empty">এই মাসে কোনো খরচ নেই।</li>';
}

function renderDiag() {
  const warn = [];
  const names = { mealDeposits: 'MealDeposits', fuelDeposits: 'FuelDeposits', fuelExpense: 'FuelExpense', bazaar: 'Bazaar', meals: 'Meals', members: 'Members' };
  (state.data.missing || []).forEach(k => warn.push(`সার্ভার থেকে <b>${names[k] || k}</b> ডেটা আসছে না।`));
  if (!OK_VERSION.test(state.data.codeVersion || '')) warn.push('⚠ Google Apps Script পুরনো সংস্করণে চলছে (' + esc(state.data.codeVersion || 'অজানা') + ')। সংশোধন/মুছে ফেলা ঠিকমতো কাজ নাও করতে পারে। নতুন Code.js পেস্ট করে <b>Deploy → Manage deployments → Edit → New version</b> দিন।');
  $('diag').hidden = !warn.length;
  $('diag').innerHTML = warn.join('<br>');
}

// =========================================================
//  সার্ভারে সেভ (add / update / delete)
// =========================================================
async function save(btn, payload, okText, after, check, expected) {
  const label = btn.innerHTML;
  const listBefore = (state.data && state.data[check]) ? state.data[check].length : 0;

  btn.disabled = true;
  btn.textContent = 'সেভ হচ্ছে…';
  console.log('[save] Sending:', payload);

  const result = await postMessData(payload);

  btn.disabled = false;
  btn.innerHTML = label;
  console.log('[save] Response:', result);

  if (!(result && result.status === 'success'))
    return toast('সেভ হয়নি' + (result && result.message ? ': ' + result.message : ''));

  // সার্ভার নতুন কোডে চলছে কিনা যাচাই
  if (result.codeVersion && !OK_VERSION.test(result.codeVersion)) {
    toast('⚠ Apps Script পুরনো সংস্করণে চলছে — নতুন Code.js Deploy করুন।');
  }

  after && after();
  const ok = await load();
  if (!ok || !state.data) return toast(okText);

  const listAfter = (state.data[check] || []).length;
  const delta = listAfter - listBefore;

  if (expected === 'add' && delta < 1) {
    toast('⚠ সার্ভার "সফল" বলেছে কিন্তু নতুন সারি শিটে আসেনি।');
  } else if (expected === 'update' && delta !== 0) {
    toast('⚠ আপডেট হয়নি! পুরনো ডেটা অপরিবর্তিত, নতুন সারি যোগ হয়েছে। Code.gs নতুন version হিসেবে Deploy করুন।');
  } else if (expected === 'delete' && delta > -1) {
    toast('⚠ মুছে ফেলা হয়নি — Code.gs নতুন version হিসেবে Deploy করুন।');
  } else {
    toast(okText);
  }
}

// =========================================================
//  এডিট মোড
// =========================================================
function openEdit(sheet, idx) {
  if (needAdmin()) return;
  const rows = monthRows(state.data[sheet], state.month);
  const r = rows[idx];
  if (!r) return;

  // _match-এ রেকর্ড শনাক্ত করার সব তথ্য দিই
  const match = matchOf(r);
  state.edit = { sheet, idx, original: { ...r }, _match: match };

  if (sheet === 'mealDeposits') {
    showManager('meal'); showSub('meal', 'dep');
    $('meal-dep-member').value = r.uid || '';
    $('meal-dep-amount').value = r.amount;
    $('meal-dep-date').value = fmtDay(r.date);
    $('edit-banner-dep').hidden = false;
    $('edit-banner-dep-txt').textContent = `${r.name} · ${fmtDay(r.date)} · ${tk(r.amount)}`;
    $('meal-dep-title').textContent = 'মিল ম্যানেজার: জমা সংশোধন';
    $('meal-dep-submit').innerHTML = '<svg class="ico"><use href="#i-edit"/></svg> সংশোধন সেভ করুন';
  } else if (sheet === 'bazaar') {
    showManager('meal'); showSub('meal', 'bz');
    $('meal-bz-shopper').value = r.uid || (state.data.members.find(m => m.name === r.shopper) || {}).uid || '';
    $('meal-bz-items').value = r.items || 'সর্বমোট';
    $('meal-bz-amount').value = r.amount;
    $('meal-bz-date').value = fmtDay(r.date);
    $('edit-banner-bz').hidden = false;
    $('edit-banner-bz-txt').textContent = `${r.shopper || r.name} · ${fmtDay(r.date)} · ${tk(r.amount)}`;
    $('meal-bz-title').textContent = 'মিল ম্যানেজার: বাজার সংশোধন';
    $('meal-bz-submit').innerHTML = '<svg class="ico"><use href="#i-edit"/></svg> সংশোধন সেভ করুন';
  } else if (sheet === 'fuelDeposits') {
    showManager('fuel'); showSub('fuel', 'dep');
    $('fuel-dep-member').value = r.uid || '';
    $('fuel-dep-amount').value = r.amount;
    $('fuel-dep-date').value = fmtDay(r.date);
    $('fuel-dep-note').value = r.note || '';
    $('edit-banner-fueldep').hidden = false;
    $('edit-banner-fueldep-txt').textContent = `${r.name} · ${fmtDay(r.date)} · ${tk(r.amount)}`;
    $('fuel-dep-title').textContent = 'জ্বালানী ম্যানেজার: জমা সংশোধন';
    $('fuel-dep-submit').innerHTML = '<svg class="ico"><use href="#i-edit"/></svg> সংশোধন সেভ করুন';
  } else if (sheet === 'fuelExpense') {
    showManager('fuel'); showSub('fuel', 'exp');
    $('fuel-exp-title-in').value = r.title;
    $('fuel-exp-amount').value = r.amount;
    $('fuel-exp-date').value = fmtDay(r.date);
    const ap = (r.applicable || []).slice();
    if (ap.length) {
      $('fuel-exp-all').checked = false;
      renderExpPicker();
      $('fuel-exp-members').querySelectorAll('input').forEach(i => i.checked = ap.includes(i.value));
    } else {
      $('fuel-exp-all').checked = true;
      renderExpPicker();
    }
    $('edit-banner-fuelexp').hidden = false;
    $('edit-banner-fuelexp-txt').textContent = `${r.title} · ${fmtDay(r.date)} · ${tk(r.amount)}`;
    $('fuel-exp-title').textContent = 'জ্বালানী ম্যানেজার: খরচ সংশোধন';
    $('fuel-exp-submit').innerHTML = '<svg class="ico"><use href="#i-edit"/></svg> সংশোধন সেভ করুন';
  }

  markEditing();
  document.querySelector('main').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelEdit() {
  state.edit = null;
  $('edit-banner-dep').hidden = true;
  $('edit-banner-bz').hidden = true;
  $('edit-banner-fueldep').hidden = true;
  $('edit-banner-fuelexp').hidden = true;

  $('meal-dep-title').textContent = 'মিল ম্যানেজার: টাকা জমা';
  $('meal-bz-title').textContent = 'মিল ম্যানেজার: বাজার খরচ';
  $('fuel-dep-title').textContent = 'জ্বালানী ম্যানেজার: টাকা জমা';
  $('fuel-exp-title').textContent = 'জ্বালানী ম্যানেজার: খরচ যোগ';

  $('meal-dep-submit').innerHTML = '<svg class="ico"><use href="#i-plus"/></svg> জমা সেভ করুন';
  $('meal-bz-submit').innerHTML = '<svg class="ico"><use href="#i-plus"/></svg> বাজার সেভ করুন';
  $('fuel-dep-submit').innerHTML = '<svg class="ico"><use href="#i-plus"/></svg> জমা সেভ করুন';
  $('fuel-exp-submit').innerHTML = '<svg class="ico"><use href="#i-plus"/></svg> খরচ সেভ করুন';

  $('meal-dep-form').reset(); $('meal-dep-date').value = todayStr();
  $('meal-bz-form').reset(); $('meal-bz-date').value = todayStr();
  $('fuel-dep-form').reset(); $('fuel-dep-date').value = todayStr();
  $('fuel-exp-form').reset(); $('fuel-exp-date').value = todayStr();
  $('fuel-exp-all').checked = true;
  renderExpPicker();
  markEditing();
}

// =========================================================
//  ডিলিট
// =========================================================
async function deleteRecord(sheet, idx, btn) {
  if (needAdmin()) return;
  const rows = monthRows(state.data[sheet], state.month);
  const r = rows[idx];
  if (!r) return;

  const nameMap = { mealDeposits: 'মিল জমা', bazaar: 'বাজার', fuelDeposits: 'জ্বালানী জমা', fuelExpense: 'জ্বালানী খরচ' };
  if (!(await askConfirm(`আপনি কি নিশ্চিত — "${nameMap[sheet]}" রেকর্ডটি (${r.name || r.shopper || r.title} · ${tk(r.amount)} · ${fmtDay(r.date)}) মুছে ফেলতে চান?`))) return;

  const match = matchOf(r);
  // বাগ ফিক্স: সার্ভার শিটের আসল নাম (যেমন MealDeposits) চায়, ক্লায়েন্টের কী (mealDeposits) নয়
  const payload = { sheet: SHEET_NAME[sheet], op: 'delete', _op: 'delete', match, _match: match };

  if (btn) btn.disabled = true;
  const before = (state.data[sheet] || []).length;
  const result = await postMessData(payload);
  if (btn) btn.disabled = false;

  if (!(result && result.status === 'success'))
    return toast('মুছতে সমস্যা: ' + (result && result.message ? result.message : 'সার্ভারের সাথে যোগাযোগ হয়নি'));

  const ok = await load();
  if (ok && (state.data[sheet] || []).length >= before)
    return toast('⚠ সার্ভার "সফল" বলেছে কিন্তু সারি কমেনি — নতুন Code.js Deploy (New version) করুন।');
  // মুছে ফেলা রেকর্ড ১০ সেকেন্ডের মধ্যে ফিরিয়ে আনা যাবে
  toast('রেকর্ড মুছে ফেলা হয়েছে', { label: '↩️ ফিরিয়ে আনুন', run: () => restoreRecord(sheet, r, match) });
}

// মুছে ফেলা রেকর্ড আবার যোগ (শিটের শেষে যাবে)
async function restoreRecord(sheet, r, m) {
  const p = { sheet: SHEET_NAME[sheet], date: fmtDay(r.date), amount: r.amount };
  if (sheet === 'mealDeposits') Object.assign(p, { uid: m.uid, name: m.name || r.name });
  if (sheet === 'fuelDeposits') Object.assign(p, { uid: m.uid, name: m.name || r.name, note: r.note || '' });
  if (sheet === 'bazaar') Object.assign(p, { uid: m.uid, shopper: m.shopper || r.shopper, items: r.items || 'সর্বমোট' });
  if (sheet === 'fuelExpense') Object.assign(p, { title: r.title, applicableMembers: (r.applicable || []).join(', ') });
  const res = await postMessData(p);
  if (res && res.status === 'success') { await load(); toast('✅ রেকর্ডটি ফিরিয়ে আনা হয়েছে'); }
  else toast('ফিরিয়ে আনা যায়নি: ' + (res && res.message ? res.message : ''));
}

// =========================================================
//  ম্যানেজার/সাব-ট্যাব টগল
// =========================================================
function showManager(mgr) {
  state.manager = mgr;
  renderManagers();
}
function showSub(mgr, sub) {
  state.sub[mgr] = sub;
  renderManagers();
}

// =========================================================
//  ফর্ম সাবমিট — মিল জমা
// =========================================================
$('meal-dep-form').addEventListener('submit', e => {
  e.preventDefault();
  const sel = $('meal-dep-member');
  const uid = sel.value;
  const name = sel.selectedOptions[0]?.dataset.name || '';
  const amount = parseFloat($('meal-dep-amount').value);
  const date = $('meal-dep-date').value;

  if (!uid) return toast('সদস্য নির্বাচন করুন');
  if (!(amount > 0)) return toast('জমা ০ টাকার বেশি হতে হবে');
  if (!date) return toast('তারিখ দিন');

  const isEdit = state.edit && state.edit.sheet === 'mealDeposits';

  const payload = { sheet: 'MealDeposits', uid, name, amount, date };
  if (isEdit) {
    payload.op = 'update';
    payload._op = 'update';
    payload.match = state.edit._match;
    payload._match = state.edit._match;
  }

  save(
    $('meal-dep-submit'),
    payload,
    isEdit ? `${name} — সংশোধন সেভ হয়েছে` : `${name}-এর ${tk(amount)} জমা সেভ হয়েছে`,
    () => cancelEdit(),
    'mealDeposits',
    isEdit ? 'update' : 'add'
  );
});

// =========================================================
//  ফর্ম সাবমিট — বাজার
// =========================================================
$('meal-bz-form').addEventListener('submit', e => {
  e.preventDefault();
  const sel = $('meal-bz-shopper');
  const uid = sel.value;
  const shopper = sel.selectedOptions[0]?.dataset.name || '';
  const items = $('meal-bz-items').value.trim() || 'সর্বমোট';
  const amount = parseFloat($('meal-bz-amount').value);
  const date = $('meal-bz-date').value;

  if (!uid) return toast('সদস্য নির্বাচন করুন');
  if (!(amount > 0)) return toast('খরচ ০ টাকার বেশি হতে হবে');
  if (!date) return toast('তারিখ দিন');

  const isEdit = state.edit && state.edit.sheet === 'bazaar';

  const payload = { sheet: 'Bazaar', uid, shopper, name: shopper, items, amount, date };
  if (isEdit) {
    payload.op = 'update';
    payload._op = 'update';
    payload.match = state.edit._match;
    payload._match = state.edit._match;
  }

  save(
    $('meal-bz-submit'),
    payload,
    isEdit ? `${shopper} — বাজার সংশোধন সেভ হয়েছে` : `${shopper}-এর ${tk(amount)} বাজার সেভ হয়েছে`,
    () => cancelEdit(),
    'bazaar',
    isEdit ? 'update' : 'add'
  );
});

// =========================================================
//  ফর্ম সাবমিট — জ্বালানী জমা
// =========================================================
$('fuel-dep-form').addEventListener('submit', e => {
  e.preventDefault();
  const sel = $('fuel-dep-member');
  const uid = sel.value;
  const name = sel.selectedOptions[0]?.dataset.name || '';
  const amount = parseFloat($('fuel-dep-amount').value);
  const date = $('fuel-dep-date').value;
  const note = $('fuel-dep-note').value.trim();

  if (!uid) return toast('সদস্য নির্বাচন করুন');
  if (!(amount > 0)) return toast('টাকা ০ এর বেশি হতে হবে');
  if (!date) return toast('তারিখ দিন');

  const isEdit = state.edit && state.edit.sheet === 'fuelDeposits';

  const payload = { sheet: 'FuelDeposits', uid, name, amount, date, note };
  if (isEdit) {
    payload.op = 'update';
    payload._op = 'update';
    payload.match = state.edit._match;
    payload._match = state.edit._match;
  }

  save(
    $('fuel-dep-submit'),
    payload,
    isEdit ? `${name} — জমা সংশোধন সেভ হয়েছে` : `${name}-এর ${tk(amount)} জ্বালানী জমা সেভ হয়েছে`,
    () => cancelEdit(),
    'fuelDeposits',
    isEdit ? 'update' : 'add'
  );
});

// =========================================================
//  ফর্ম সাবমিট — জ্বালানী খরচ
// =========================================================
$('fuel-exp-form').addEventListener('submit', e => {
  e.preventDefault();
  const title = $('fuel-exp-title-in').value.trim();
  const amount = parseFloat($('fuel-exp-amount').value);
  const date = $('fuel-exp-date').value;

  if (!title) return toast('খরচের বিবরণ দিন');
  if (!(amount > 0)) return toast('খরচ ০ টাকার বেশি হতে হবে');
  if (!date) return toast('তারিখ দিন');

  let applicable = '';
  if (!$('fuel-exp-all').checked) {
    const uids = [...$('fuel-exp-members').querySelectorAll('input:checked')].map(i => i.value);
    if (!uids.length) return toast('অন্তত একজন সদস্য নির্বাচন করুন');
    applicable = uids.join(', ');
  }

  const isEdit = state.edit && state.edit.sheet === 'fuelExpense';

  const payload = { sheet: 'FuelExpense', date, title, amount, applicableMembers: applicable };
  if (isEdit) {
    payload.op = 'update';
    payload._op = 'update';
    payload.match = state.edit._match;
    payload._match = state.edit._match;
  }

  save(
    $('fuel-exp-submit'),
    payload,
    isEdit ? `${title} — খরচ সংশোধন সেভ হয়েছে` : `${title} (${tk(amount)}) সেভ হয়েছে`,
    () => cancelEdit(),
    'fuelExpense',
    isEdit ? 'update' : 'add'
  );
});

// =========================================================
//  ইভেন্ট বাইন্ডিং
// =========================================================
$('month').addEventListener('change', e => {
  state.month = e.target.value;
  saveMonth(state.month);
  if (state.data) render();
});

$('refresh').addEventListener('click', () => load());

document.querySelectorAll('.mgr-tabs [data-mgr]').forEach(b =>
  b.addEventListener('click', () => showManager(b.dataset.mgr)));

document.querySelectorAll('[data-msub]').forEach(b =>
  b.addEventListener('click', () => showSub('meal', b.dataset.msub)));

document.querySelectorAll('[data-fsub]').forEach(b =>
  b.addEventListener('click', () => showSub('fuel', b.dataset.fsub)));

$('fuel-exp-tags').addEventListener('click', e => {
  if (!e.target.classList.contains('tag')) return;
  $('fuel-exp-title-in').value = e.target.textContent;
  $('fuel-exp-amount').focus();
});
$('fuel-exp-all').addEventListener('change', renderExpPicker);

['meal-dep-list', 'meal-bz-list', 'fuel-dep-list', 'fuel-exp-list'].forEach(id => {
  $(id).addEventListener('click', e => {
    const btn = e.target.closest('.rec-btn');
    if (!btn) return;
    const sheet = btn.dataset.sheet, idx = Number(btn.dataset.idx);
    if (btn.dataset.act === 'edit') openEdit(sheet, idx);
    else if (btn.dataset.act === 'del') deleteRecord(sheet, idx, btn);
  });
});

['cancel-edit-dep', 'cancel-edit-bz', 'cancel-edit-fueldep', 'cancel-edit-fuelexp'].forEach(id =>
  $(id).addEventListener('click', cancelEdit));

// ---------- সহায়ক: রেকর্ড শনাক্তকরণ (শিটের কাঁচা মান দিয়ে, যাতে সার্ভারে হুবহু মিলে) ----------
function matchOf(r) {
  const w = r._r || {}, g = k => String(w[k] ?? '');
  return { row: Number(w._row) || 0, date: fmtDay(r.date), amount: Number(w.Amount) || r.amount, uid: g('UID'), name: g('MemberName'), shopper: g('Shopper'), title: g('Title') };
}
// ---------- মুছে ফেলার নিশ্চিতকরণ ডায়ালগ ----------
function askConfirm(text) {
  const d = $('dlg');
  if (!d || !d.showModal) return Promise.resolve(confirm(text));
  $('dlg-txt').textContent = text; d.returnValue = '';
  return new Promise(res => { d.onclose = () => res(d.returnValue === 'ok'); d.showModal(); });
}
// ---------- সার্চ ----------
function applyFilter() {
  const q = ($('q').value || '').trim().toLowerCase();
  document.querySelectorAll('.lst li:not(.empty)').forEach(li => { li.hidden = !!q && !li.textContent.toLowerCase().includes(q); });
}
$('q').addEventListener('input', applyFilter);
// ---------- সংশোধনাধীন সারি হাইলাইট ----------
function markEditing() {
  document.querySelectorAll('.lst li.editing').forEach(li => li.classList.remove('editing'));
  const e = state.edit; if (!e) return;
  const b = document.querySelector(`.rec-btn[data-act="edit"][data-sheet="${e.sheet}"][data-idx="${e.idx}"]`);
  if (b) b.closest('li').classList.add('editing');
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && state.edit) cancelEdit(); });
$('notice-login').addEventListener('click', () => $('admin-toggle-btn').click());

// অ্যাডমিন বাটন — লগইন হলে এডিট/ডিলিট বাটন দেখাবে
function syncAdmin() {
  const isAdmin = $('admin-toggle-btn')?.classList.contains('unlocked');
  document.body.classList.toggle('is-admin', !!isAdmin);
}
const adminBtn = $('admin-toggle-btn');
if (adminBtn) {
  syncAdmin();
  new MutationObserver(syncAdmin).observe(adminBtn, { attributes: true, attributeFilter: ['class'] });
}

// =========================================================
//  ইনিশিয়ালাইজ
// =========================================================
document.addEventListener('DOMContentLoaded', () => {
  ['meal-dep-date', 'meal-bz-date', 'fuel-dep-date', 'fuel-exp-date'].forEach(id => {
    $(id).value = todayStr();
  });
  load();
});

// =========================================================
//  নতুন ফিচার: এই মাসের তালিকা CSV (Excel-এ খোলে) হিসেবে ডাউনলোড
// =========================================================
function exportCsv() {
  if (!state.data) return toast('আগে ডেটা লোড হতে দিন');
  const d = state.data, M = state.month, out = [['ধরন', 'তারিখ', 'নাম/বিবরণ', 'বিস্তারিত', 'টাকা']];
  monthRows(d.mealDeposits, M).forEach(r => out.push(['মিল জমা', r.date, r.name, r.uid, r.amount]));
  monthRows(d.bazaar, M).forEach(r => out.push(['বাজার খরচ', r.date, r.shopper || r.name, r.items, r.amount]));
  monthRows(d.fuelDeposits, M).forEach(r => out.push(['জ্বালানী জমা', r.date, r.name, r.note || r.uid, r.amount]));
  monthRows(d.fuelExpense, M).forEach(r => out.push(['জ্বালানী খরচ', r.date, r.title, '', r.amount]));
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const blob = new Blob(['\ufeff' + out.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `aruni-${M}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$('export-csv').addEventListener('click', exportCsv);

// জমার তালিকায় সদস্যভিত্তিক সারাংশ (কতজন, কার সর্বোচ্চ) — হেডারের লাইনে
function depSummary(rows) {
  if (!rows.length) return '';
  const by = {};
  rows.forEach(r => { const k = r.name || r.uid; by[k] = (by[k] || 0) + r.amount; });
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  return ` · ${bn(Object.keys(by).length)} জন · সর্বোচ্চ ${esc(top[0])} ${tk(top[1])}`;
}
