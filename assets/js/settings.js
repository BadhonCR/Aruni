const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 0 });
const tk = n => '৳ ' + bn(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v4';
let DATA = null, MONTH = '', MODE = 'deposit';

const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const fmtDay = s => { const d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? esc(s) : d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' }); };
function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 4200);
}

const monthRows = (rows, M) => (rows || []).filter(r => r && ymOf(r.date) === M).sort((a, b) => String(b.date).localeCompare(String(a.date)));
let EXP_SEL = null; // খরচ কাদের জন্য: null = সবাই (ApplicableMembers ফাঁকা), নইলে UID-র Set

function apply(data) {
  DATA = data;
  const months = monthsOf(data);
  if (!MONTH || !months.includes(MONTH)) MONTH = months.includes(savedMonth()) ? savedMonth() : months.includes(thisMonth()) ? thisMonth() : months[0];
  $('month').innerHTML = months.map(m => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  $('month').value = MONTH;
  render();
  $('msg').hidden = true;
}

function renderExpPicker(members) {
  const box = $('exp-members');
  const key = members.map(m => m.uid).join('|');
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    box.innerHTML = members.filter(m => m.uid).map(m =>
      `<label class="chk"><input type="checkbox" value="${esc(m.uid)}" checked> <span><span class="uid-tag">${esc(m.uid)}</span>${esc(m.name)}${m.status === 'Left' ? ' (ছেড়েছেন)' : ''}</span></label>`).join('');
  }
  const all = $('exp-all').checked;
  box.hidden = all;
}

function render() {
  const d = DATA, members = d.members;
  const active = members.filter(m => activeIn(m, MONTH));

  const opt = m => `<option value="${esc(m.uid)}" data-name="${esc(m.name)}">${m.uid ? esc(m.uid) + ' - ' : ''}${esc(m.name)}${m.status === 'Left' ? ' (ছেড়েছেন)' : ''}</option>`;
  const msel = $('existing-member-select'), fsel = $('fuel-member'), c1 = msel.value, c2 = fsel.value;
  msel.innerHTML = '<option value="">সদস্য নির্বাচন করুন</option>' + members.map(opt).join('');
  fsel.innerHTML = '<option value="">সদস্য নির্বাচন করুন</option>' + members.map(opt).join('');
  msel.value = members.some(m => m.uid === c1) ? c1 : '';
  fsel.value = members.some(m => m.uid === c2) ? c2 : '';
  renderExpPicker(members);

  const warn = [];
  const names = { mealDeposits: 'MealDeposits', fuelDeposits: 'FuelDeposits', fuelExpense: 'FuelExpense', bazaar: 'Bazaar', meals: 'Meals', members: 'Members' };
  (d.missing || []).forEach(k => warn.push(`সার্ভার থেকে <b>${names[k] || k}</b> ডেটা আসছে না। Apps Script (Code.gs) হালনাগাদ ও শিটের নাম ঠিক আছে কিনা দেখুন।`));
  $('diag').hidden = !warn.length;
  $('diag').innerHTML = warn.join('<br>');

  // ===== মিল ম্যানেজার: MealDeposits [Date, UID, MemberName, Amount] =====
  const deps = monthRows(d.mealDeposits, MONTH);
  const depTotal = deps.reduce((s, r) => s + r.amount, 0);
  $('dep-total').textContent = tk(depTotal);
  $('dep-list').innerHTML = deps.length
    ? deps.map(r => `<li><span class="who"><b>${r.uid ? `<span class="uid-tag">${esc(r.uid)}</span>` : ''}${esc(r.name)}</b><small>${fmtDay(r.date)}</small></span><span class="cnt">${tk(r.amount)}</span></li>`).join('')
    : '<li class="empty">এই মাসে MealDeposits শিটে কোনো জমা নেই।</li>';

  // ===== জ্বালানী ম্যানেজার: FuelExpense [Date, Title, Amount, ApplicableMembers] =====
  const exps = monthRows(d.fuelExpense, MONTH).map(r => ({ ...r, who: expenseWho(r, members, MONTH) }));
  const nameOf = Object.fromEntries(members.map(m => [m.uid, m.name]));
  const whoTxt = r => r.who.length === active.length && !r.applicable.length ? `সব সক্রিয় সদস্য (${bn(r.who.length)} জন)`
    : r.who.length <= 3 ? r.who.map(u => nameOf[u] || u).join(', ') : `${bn(r.who.length)} জন`;
  $('fixed-total').textContent = tk(exps.reduce((s, r) => s + r.amount, 0));
  $('fixed-list').innerHTML = exps.length
    ? exps.map(r => `<li><span>${esc(r.title)}<small>${fmtDay(r.date)}, ${esc(whoTxt(r))} · জনপ্রতি ${tk(r.who.length ? r.amount / r.who.length : 0)}</small></span><b>${tk(r.amount)}</b></li>`).join('')
    : '<li><span>এই মাসে কোনো খরচ যোগ হয়নি।</span></li>';

  // সিট ভাড়া
  const rooms = {};
  active.forEach(m => { if (m.room) rooms[m.room] = (rooms[m.room] || 0) + 1; });
  const seatRows = Object.keys(rooms).sort((a, b) => a - b).map(k => ({ k, n: rooms[k], rate: SEAT_RENT[k] || 0 }));
  const seatTotal = seatRows.reduce((s, r) => s + r.n * r.rate, 0);
  $('seat-total').textContent = seatRows.length ? '· মোট ' + tk(seatTotal) : '';
  $('seat-list').innerHTML = seatRows.length
    ? seatRows.map(r => `<li><span>রুম ${bn(r.k)}<small>${bn(r.n)} জন × ${tk(r.rate)}${r.rate ? '' : ' (ভাড়া সেট করা নেই)'}</small></span><b>${tk(r.n * r.rate)}</b></li>`).join('')
    : '<li><span>সদস্যদের রুম নম্বর দিলে এখানে দেখাবে।</span></li>';

  // FuelDeposits [Date, UID, MemberName, Amount, Note]
  const fuel = monthRows(d.fuelDeposits, MONTH);
  const fuelTotal = fuel.reduce((s, r) => s + r.amount, 0);
  $('fuel-total').textContent = tk(fuelTotal);
  $('fuel-list').innerHTML = fuel.length
    ? fuel.map(r => `<li><span>${r.uid ? `<span class="uid-tag">${esc(r.uid)}</span>` : ''}${esc(r.name)}<small>${fmtDay(r.date)}${r.note ? ', ' + esc(r.note) : ''}</small></span><b>${tk(r.amount)}</b></li>`).join('')
    : '<li><span>এই মাসে কোনো জমা নেই।</span></li>';

  $('k-count').textContent = bn(active.length) + ' জন';
  $('k-dep').textContent = tk(depTotal);
  $('k-fuel').textContent = tk(fuelTotal);
}

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !DATA) { try { apply(normalizeData(JSON.parse(cached).data)); } catch (e) { } }
  if (!DATA) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ তালিকা লোড হচ্ছে…'; }
  try {
    const raw = await (await fetch(CONFIG.SCRIPT_URL)).json();
    const data = normalizeData(raw);
    try { localStorage.setItem(CACHE, JSON.stringify({ data: raw, time: Date.now() })); } catch (e) { }
    apply(data);
    $('sync').textContent = 'সর্বশেষ হালনাগাদ: ' + new Date().toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
    return true;
  } catch (err) {
    console.error(err);
    $('sync').textContent = DATA ? 'অফলাইন, আগের সংরক্ষিত হিসাব দেখানো হচ্ছে' : 'ডেটা আনা যায়নি';
    if (!DATA) {
      msg.hidden = false; msg.className = 'msg err';
      msg.innerHTML = 'ডেটা আনা যায়নি। ইন্টারনেট সংযোগ দেখে <button class="btn" type="button" id="retry">আবার চেষ্টা করুন</button>';
      $('retry').onclick = load;
    }
    return false;
  }
}

// check = 'mealDeposits' | 'fuelDeposits' | 'fuelExpense': সেভের পর নতুন সারি সত্যিই শিটে এসেছে কিনা যাচাই
async function save(btn, payload, okText, after, check) {
  const label = btn.textContent, rowsOf = d => (d && d[check]) || [];
  const ym = ymOf(payload.date), before = DATA ? monthRows(rowsOf(DATA), ym).length : 0;
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postMessData(payload);
  btn.disabled = false; btn.textContent = label;
  if (!(result && result.status === 'success')) return toast('সেভ হয়নি' + (result && result.message ? ': ' + result.message : ''));
  after();
  const ok = await load();
  if (ok && DATA && monthRows(rowsOf(DATA), ym).length <= before)
    toast('⚠ সার্ভার "সফল" জানালেও শিটে নতুন সারি আসেনি। Apps Script-এর doPost দেখুন।');
  else toast(okText);
}

$('month').addEventListener('change', e => { MONTH = e.target.value; saveMonth(MONTH); if (DATA) render(); });
$('refresh').addEventListener('click', load);

document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
  MODE = b.dataset.mode;
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-selected', x === b));
  $('fuel-deposit-form').hidden = MODE !== 'deposit';
  $('fixed-cost-form').hidden = MODE !== 'expense';
}));
$('fixed-tags').addEventListener('click', e => {
  if (!e.target.classList.contains('tag')) return;
  $('fixed-title').value = e.target.textContent;
  $('fixed-amount').focus();
});
$('exp-all').addEventListener('change', () => DATA && renderExpPicker(DATA.members));

// মিল ম্যানেজারের জমা → MealDeposits শিট
$('member-deposit-form').addEventListener('submit', e => {
  e.preventDefault();
  const sel = $('existing-member-select'), uid = sel.value, name = sel.selectedOptions[0]?.dataset.name || '';
  const amount = parseFloat($('deposit-amount').value), date = $('deposit-date').value;
  if (!uid) return toast('সদস্য নির্বাচন করুন');
  if (!(amount > 0)) return toast('জমা ০ টাকার বেশি হতে হবে');
  save($('submit-member-btn'), { sheet: 'MealDeposits', uid, name, amount, date },
    `${name}-এর ${tk(amount)} জমা সেভ হয়েছে`, () => { sel.value = ''; $('deposit-amount').value = ''; }, 'mealDeposits');
});

// জ্বালানী ম্যানেজারের জমা → FuelDeposits শিট
$('fuel-deposit-form').addEventListener('submit', e => {
  e.preventDefault();
  const sel = $('fuel-member'), uid = sel.value, name = sel.selectedOptions[0]?.dataset.name || '';
  const amount = parseFloat($('fuel-amount').value), date = $('fuel-date').value, note = $('fuel-note').value.trim();
  if (!uid) return toast('সদস্য নির্বাচন করুন');
  if (!(amount > 0)) return toast('টাকা ০ এর বেশি হতে হবে');
  save($('submit-fuel-btn'), { sheet: 'FuelDeposits', uid, name, amount, date, note },
    `${name}-এর ${tk(amount)} জ্বালানী ম্যানেজারের কাছে জমা হয়েছে`, () => { $('fuel-amount').value = ''; $('fuel-note').value = ''; }, 'fuelDeposits');
});

// জ্বালানী ম্যানেজারের খরচ → FuelExpense শিট (ApplicableMembers: যাদের মধ্যে ভাগ হবে তাদের UID, ফাঁকা = সব সক্রিয় সদস্য)
$('fixed-cost-form').addEventListener('submit', e => {
  e.preventDefault();
  const title = $('fixed-title').value.trim(), amount = parseFloat($('fixed-amount').value), date = $('fixed-date').value;
  if (!(amount > 0)) return toast('খরচ ০ টাকার বেশি হতে হবে');
  let applicable = '';
  if (!$('exp-all').checked) {
    const uids = [...$('exp-members').querySelectorAll('input:checked')].map(i => i.value);
    if (!uids.length) return toast('অন্তত একজন সদস্য নির্বাচন করুন');
    applicable = uids.join(', ');
  }
  save($('submit-fixed-btn'), { sheet: 'FuelExpense', date, title, amount, applicableMembers: applicable },
    `${title} (${tk(amount)}) সেভ হয়েছে`, () => {
      $('fixed-title').value = ''; $('fixed-amount').value = '';
      $('exp-all').checked = true; $('exp-members').querySelectorAll('input').forEach(i => (i.checked = true));
      renderExpPicker(DATA.members);
    }, 'fuelExpense');
});

document.addEventListener('DOMContentLoaded', () => {
  ['deposit-date', 'fuel-date', 'fixed-date'].forEach(id => ($(id).value = today()));
  load();
});
