/* ব্যবস্থাপনা পেজ — মিল ও জ্বালানী ম্যানেজারের জমা-খরচের পূর্ণ ব্যবস্থাপনা
   তারিখ সর্বত্র YYYY-MM-DD ফরম্যাটে দেখানো হয়।
   edit/delete-এর জন্য Apps Script-কে _op: 'update'|'delete' সাপোর্ট করতে হবে। */
const $ = id => document.getElementById(id);
const bn = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 0 });
const tk = n => '৳ ' + bn(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v4';

// ---------- তারিখ ফরম্যাট: YYYY-MM-DD ----------
const fmtDay = s => String(s || '').slice(0, 10) || '—';
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };

// ---------- স্টেট ----------
const state = {
  data: null,
  month: '',
  manager: 'meal',       // 'meal' | 'fuel'
  sub: { meal: 'dep', fuel: 'dep' }, // sub-tab per manager
  edit: null             // { sheet, original } current edit
};

// ---------- হেল্পার ----------
const monthRows = (rows, M) => (rows || [])
  .filter(r => r && ymOf(r.date) === M)
  .sort((a, b) => String(b.date).localeCompare(String(a.date)));

function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 4500);
}

// ---------- লোড + রেন্ডার ----------
async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !state.data) {
    try { apply(normalizeData(JSON.parse(cached).data)); } catch (e) {}
  }
  if (!state.data) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ তালিকা লোড হচ্ছে…'; }
  try {
    const raw = await (await fetch(CONFIG.SCRIPT_URL)).json();
    const data = normalizeData(raw);
    try { localStorage.setItem(CACHE, JSON.stringify({ data: raw, time: Date.now() })); } catch (e) {}
    apply(data);
    $('sync').textContent = 'সর্বশেষ হালনাগাদ: ' + new Date().toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
    return true;
  } catch (err) {
    console.error(err);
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

// ---------- সদস্য ড্রপডাউন ----------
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
      `<label class="chk"><input type="checkbox" value="${esc(m.uid)}" checked> <span><span class="uid-tag">${esc(m.uid)}</span>${esc(m.name)}${m.status === 'Left' ? ' (ছেড়েছেন)' : ''}</span></label>`).join('');
  }
  box.hidden = $('fuel-exp-all').checked;
}

// ---------- রেন্ডার ----------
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
  const ul = $('recent-list');
  ul.innerHTML = top.length ? top.map(x => `
    <li>
      <span class="rec-main">
        <span class="rec-title">${esc(x.title)} <small>· ${esc(x.cat)}</small></span>
        <small class="rec-meta">${fmtDay(x.date)}</small>
      </span>
      <span class="rec-amt ${x.cls}">${x.sign} ${tk(x.amount)}</span>
    </li>`).join('')
    : '<li class="empty">এই মাসে এখনো কোনো কার্যক্রম নেই।</li>';
}

// ---------- তালিকা: মিল জমা ----------
function renderMealDep() {
  const rows = monthRows(state.data.mealDeposits, state.month);
  $('meal-dep-total').textContent = tk(rows.reduce((s, r) => s + r.amount, 0));
  $('meal-dep-list').innerHTML = rows.length
    ? rows.map((r, i) => `
      <li>
        <span class="who">
          <b>${r.uid ? `<span class="uid-tag">${esc(r.uid)}</span>` : ''}${esc(r.name)}</b>
          <small>${fmtDay(r.date)}</small>
        </span>
        <span class="cnt">${tk(r.amount)}</span>
        <span class="rec-actions">
          <button type="button" class="rec-btn" title="সংশোধন" data-act="edit" data-sheet="mealDeposits" data-idx="${i}">
            <svg class="ico"><use href="#i-edit"/></svg></button>
          <button type="button" class="rec-btn del" title="মুছুন" data-act="del" data-sheet="mealDeposits" data-idx="${i}">
            <svg class="ico"><use href="#i-trash"/></svg></button>
        </span>
      </li>`).join('')
    : '<li class="empty">এই মাসে কোনো জমা নেই।</li>';
}

// ---------- তালিকা: বাজার ----------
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
          <button type="button" class="rec-btn" title="সংশোধন" data-act="edit" data-sheet="bazaar" data-idx="${i}">
            <svg class="ico"><use href="#i-edit"/></svg></button>
          <button type="button" class="rec-btn del" title="মুছুন" data-act="del" data-sheet="bazaar" data-idx="${i}">
            <svg class="ico"><use href="#i-trash"/></svg></button>
        </span>
      </li>`).join('')
    : '<li class="empty">এই মাসে কোনো বাজার নেই।</li>';
}

// ---------- তালিকা: জ্বালানী জমা ----------
function renderFuelDep() {
  const rows = monthRows(state.data.fuelDeposits, state.month);
  $('fuel-dep-total').textContent = tk(rows.reduce((s, r) => s + r.amount, 0));
  $('fuel-dep-list').innerHTML = rows.length
    ? rows.map((r, i) => `
      <li>
        <span class="who">
          <b>${r.uid ? `<span class="uid-tag">${esc(r.uid)}</span>` : ''}${esc(r.name)}</b>
          <small>${fmtDay(r.date)}${r.note ? ' · ' + esc(r.note) : ''}</small>
        </span>
        <span class="cnt">${tk(r.amount)}</span>
        <span class="rec-actions">
          <button type="button" class="rec-btn" title="সংশোধন" data-act="edit" data-sheet="fuelDeposits" data-idx="${i}">
            <svg class="ico"><use href="#i-edit"/></svg></button>
          <button type="button" class="rec-btn del" title="মুছুন" data-act="del" data-sheet="fuelDeposits" data-idx="${i}">
            <svg class="ico"><use href="#i-trash"/></svg></button>
        </span>
      </li>`).join('')
    : '<li class="empty">এই মাসে কোনো জমা নেই।</li>';
}

// ---------- তালিকা: জ্বালানী খরচ ----------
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
            <button type="button" class="rec-btn" title="সংশোধন" data-act="edit" data-sheet="fuelExpense" data-idx="${i}">
              <svg class="ico"><use href="#i-edit"/></svg></button>
            <button type="button" class="rec-btn del" title="মুছুন" data-act="del" data-sheet="fuelExpense" data-idx="${i}">
              <svg class="ico"><use href="#i-trash"/></svg></button>
          </span>
        </li>`;
      }).join('')
    : '<li class="empty">এই মাসে কোনো খরচ নেই।</li>';
}

function renderDiag() {
  const warn = [];
  const names = { mealDeposits: 'MealDeposits', fuelDeposits: 'FuelDeposits', fuelExpense: 'FuelExpense', bazaar: 'Bazaar', meals: 'Meals', members: 'Members' };
  (state.data.missing || []).forEach(k => warn.push(`সার্ভার থেকে <b>${names[k] || k}</b> ডেটা আসছে না।`));
  $('diag').hidden = !warn.length;
  $('diag').innerHTML = warn.join('<br>');
}

// ---------- সার্ভার সেভ ----------
async function save(btn, payload, okText, after, check, expected) {
  const label = btn.innerHTML;
  const rowsOf = d => (d && d[check]) || [];
  const ym = ymOf(payload.date || payload._match?.date);
  const before = state.data ? monthRows(rowsOf(state.data), ym).length : 0;
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postMessData(payload);
  btn.disabled = false; btn.innerHTML = label;
  if (!(result && result.status === 'success'))
    return toast('সেভ হয়নি' + (result && result.message ? ': ' + result.message : ''));
  after && after();
  const ok = await load();
  if (ok && state.data) {
    const afterN = monthRows(rowsOf(state.data), ym).length;
    if (expected === 'add' && afterN <= before)
      toast('⚠ সার্ভার "সফল" জানালেও শিটে নতুন সারি আসেনি। Apps Script-এর doPost দেখুন।');
    else if (expected === 'delete' && afterN >= before)
      toast('⚠ মুছে ফেলা হয়নি — Apps Script-এ _op: "delete" সাপোর্ট যোগ করুন।');
    else
      toast(okText);
  } else toast(okText);
}

// ---------- মোড টগল ----------
function showManager(mgr) {
  state.manager = mgr;
  renderManagers();
}
function showSub(mgr, sub) {
  state.sub[mgr] = sub;
  renderManagers();
}

// ---------- এডিট মোড ----------
function openEdit(sheet, idx) {
  const rows = monthRows(state.data[sheet], state.month);
  const r = rows[idx];
  if (!r) return;
  state.edit = { sheet, original: { ...r } };
  const match = { date: fmtDay(r.date), amount: r.amount, uid: r.uid || '' };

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
    $('meal-bz-shopper').value = r.uid || '';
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
    // প্রযোজ্য সদস্য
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
  state.edit._match = match;
  document.querySelector('main').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelEdit() {
  state.edit = null;
  ['meal-dep', 'meal-bz', 'fuel-dep', 'fuel-exp'].forEach(k => {
    const b = $('edit-banner-' + (k === 'fuel-exp' ? 'fueldep' : k === 'fuel-exp' ? '' : k));
  });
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
}

// ---------- ডিলিট ----------
async function deleteRecord(sheet, idx) {
  const rows = monthRows(state.data[sheet], state.month);
  const r = rows[idx];
  if (!r) return;
  const nameMap = { mealDeposits: 'মিল জমা', bazaar: 'বাজার', fuelDeposits: 'জ্বালানী জমা', fuelExpense: 'জ্বালানী খরচ' };
  if (!confirm(`আপনি কি নিশ্চিত — "${nameMap[sheet]}" রেকর্ডটি (${r.name || r.shopper || r.title} · ${tk(r.amount)} · ${fmtDay(r.date)}) মুছে ফেলতে চান?`)) return;

  const payload = {
    sheet,
    _op: 'delete',
    _match: {
      date: fmtDay(r.date),
      amount: r.amount,
      uid: r.uid || '',
      name: r.name || '',
      shopper: r.shopper || '',
      title: r.title || ''
    }
  };
  const btn = document.activeElement;
  if (btn) btn.disabled = true;
  const result = await postMessData(payload);
  if (btn) btn.disabled = false;
  if (result && result.status === 'success') {
    toast('রেকর্ড মুছে ফেলা হয়েছে');
    await load();
  } else {
    toast('মুছতে সমস্যা: ' + (result && result.message ? result.message : 'API সাপোর্ট নেই'));
  }
}

// =================== ফর্ম সাবমিট ===================

// মিল জমা
$('meal-dep-form').addEventListener('submit', e => {
  e.preventDefault();
  const sel = $('meal-dep-member'), uid = sel.value, name = sel.selectedOptions[0]?.dataset.name || '';
  const amount = parseFloat($('meal-dep-amount').value), date = $('meal-dep-date').value;
  if (!uid) return toast('সদস্য নির্বাচন করুন');
  if (!(amount > 0)) return toast('জমা ০ টাকার বেশি হতে হবে');
  if (!date) return toast('তারিখ দিন');

  const isEdit = state.edit && state.edit.sheet === 'mealDeposits';
  const payload = {
    sheet: 'MealDeposits',
    uid, name, amount, date
  };
  if (isEdit) {
    payload._op = 'update';
    payload._match = state.edit._match;
  }
  save($('meal-dep-submit'), payload,
    isEdit ? `${name} — সংশোধন সেভ হয়েছে` : `${name}-এর ${tk(amount)} জমা সেভ হয়েছে`,
    () => { cancelEdit(); }, 'mealDeposits', isEdit ? 'update' : 'add');
});

// বাজার
$('meal-bz-form').addEventListener('submit', e => {
  e.preventDefault();
  const sel = $('meal-bz-shopper'), uid = sel.value, shopper = sel.selectedOptions[0]?.dataset.name || '';
  const items = $('meal-bz-items').value.trim() || 'সর্বমোট';
  const amount = parseFloat($('meal-bz-amount').value), date = $('meal-bz-date').value;
  if (!uid) return toast('সদস্য নির্বাচন করুন');
  if (!(amount > 0)) return toast('খরচ ০ টাকার বেশি হতে হবে');
  if (!date) return toast('তারিখ দিন');

  const isEdit = state.edit && state.edit.sheet === 'bazaar';
  const payload = { sheet: 'Bazaar', uid, shopper, name: shopper, items, amount, date };
  if (isEdit) { payload._op = 'update'; payload._match = state.edit._match; }
  save($('meal-bz-submit'), payload,
    isEdit ? `${shopper} — বাজার সংশোধন সেভ হয়েছে` : `${shopper}-এর ${tk(amount)} বাজার সেভ হয়েছে`,
    () => { cancelEdit(); }, 'bazaar', isEdit ? 'update' : 'add');
});

// জ্বালানী জমা
$('fuel-dep-form').addEventListener('submit', e => {
  e.preventDefault();
  const sel = $('fuel-dep-member'), uid = sel.value, name = sel.selectedOptions[0]?.dataset.name || '';
  const amount = parseFloat($('fuel-dep-amount').value), date = $('fuel-dep-date').value;
  const note = $('fuel-dep-note').value.trim();
  if (!uid) return toast('সদস্য নির্বাচন করুন');
  if (!(amount > 0)) return toast('টাকা ০ এর বেশি হতে হবে');
  if (!date) return toast('তারিখ দিন');

  const isEdit = state.edit && state.edit.sheet === 'fuelDeposits';
  const payload = { sheet: 'FuelDeposits', uid, name, amount, date, note };
  if (isEdit) { payload._op = 'update'; payload._match = state.edit._match; }
  save($('fuel-dep-submit'), payload,
    isEdit ? `${name} — জমা সংশোধন সেভ হয়েছে` : `${name}-এর ${tk(amount)} জ্বালানী জমা সেভ হয়েছে`,
    () => { cancelEdit(); }, 'fuelDeposits', isEdit ? 'update' : 'add');
});

// জ্বালানী খরচ
$('fuel-exp-form').addEventListener('submit', e => {
  e.preventDefault();
  const title = $('fuel-exp-title-in').value.trim();
  const amount = parseFloat($('fuel-exp-amount').value), date = $('fuel-exp-date').value;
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
  if (isEdit) { payload._op = 'update'; payload._match = state.edit._match; }
  save($('fuel-exp-submit'), payload,
    isEdit ? `${title} — খরচ সংশোধন সেভ হয়েছে` : `${title} (${tk(amount)}) সেভ হয়েছে`,
    () => { cancelEdit(); }, 'fuelExpense', isEdit ? 'update' : 'add');
});

// =================== ইভেন্ট ===================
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

// edit/delete বাটন delegation
['meal-dep-list', 'meal-bz-list', 'fuel-dep-list', 'fuel-exp-list'].forEach(id => {
  $(id).addEventListener('click', e => {
    const btn = e.target.closest('.rec-btn');
    if (!btn) return;
    const sheet = btn.dataset.sheet, idx = Number(btn.dataset.idx);
    if (btn.dataset.act === 'edit') openEdit(sheet, idx);
    else if (btn.dataset.act === 'del') deleteRecord(sheet, idx);
  });
});

// cancel edit বাটনগুলো
['cancel-edit-dep', 'cancel-edit-bz', 'cancel-edit-fueldep', 'cancel-edit-fuelexp'].forEach(id =>
  $(id).addEventListener('click', cancelEdit));

// অ্যাডমিন স্টেট — রেকর্ড অ্যাকশন দেখানো/লুকানো
function syncAdmin() {
  const isAdmin = $('admin-toggle-btn')?.classList.contains('unlocked');
  document.body.classList.toggle('is-admin', !!isAdmin);
}
const adminBtn = $('admin-toggle-btn');
if (adminBtn) {
  syncAdmin();
  new MutationObserver(syncAdmin).observe(adminBtn, { attributes: true, attributeFilter: ['class'] });
}

// ইনিশিয়ালাইজ
document.addEventListener('DOMContentLoaded', () => {
  ['meal-dep-date', 'meal-bz-date', 'fuel-dep-date', 'fuel-exp-date'].forEach(id => $(id).value = todayStr());
  load();
});
