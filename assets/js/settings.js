const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 0 });
const tk = n => '৳ ' + bn(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v3';
let DATA = null, MONTH = '', MODE = 'deposit';

const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const fmtDay = s => { const d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? esc(s) : d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' }); };
function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 4200);
}

// সার্ভার যে নামেই কী পাঠাক, অ্যারে খুঁজে নেয়। না পেলে null।
const pick = (d, ...keys) => { for (const k of keys) if (Array.isArray(d[k])) return d[k]; return null; };
const depRows = d => pick(d, 'deposits', 'Deposits');
const fuelRows = d => pick(d, 'fuelDeposits', 'FuelDeposits', 'fuel_deposits', 'fueldeposits');
const monthRows = (rows, M) => (rows || []).filter(r => r && ymOf(r[0]) === M).sort((a, b) => String(b[0]).localeCompare(String(a[0])));

function apply(data) {
  DATA = data;
  const months = monthsOf(data);
  if (!MONTH || !months.includes(MONTH)) MONTH = months.includes(savedMonth()) ? savedMonth() : months.includes(thisMonth()) ? thisMonth() : months[0];
  $('month').innerHTML = months.map(m => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  $('month').value = MONTH;
  render();
  $('msg').hidden = true;
}

function render() {
  const d = DATA, inM = s => ymOf(s) === MONTH;
  // Members: [0:UID, 1:Name, 2:Deposit(পুরনো মোট), 3:Phone, 4:Room, ..., 9:Status, 10:Join, 11:Leave]
  const members = (d.members || []).filter(m => m[1]).map(m => ({
    uid: String(m[0] || '').trim(), name: String(m[1] || '').trim(), legacy: num(m[2]),
    room: num(m[4]) || null, status: m[9] || 'Active', join: m[10] || '', leave: m[11] || ''
  }));
  const active = members.filter(m => activeIn(m, MONTH));

  const opt = m => `<option value="${esc(m.uid)}" data-name="${esc(m.name)}">${m.uid ? esc(m.uid) + ' - ' : ''}${esc(m.name)}${m.status === 'Left' ? ' (ছেড়েছেন)' : ''}</option>`;
  const sel = $('existing-member-select'), fsel = $('fuel-member'), c1 = sel.value, c2 = fsel.value;
  sel.innerHTML = '<option value="">— নতুন সদস্য যোগ করুন —</option>' + members.map(opt).join('');
  fsel.innerHTML = '<option value="">সদস্য নির্বাচন করুন</option>' + members.map(opt).join('');
  sel.value = members.some(m => m.uid === c1) ? c1 : '';
  fsel.value = members.some(m => m.uid === c2) ? c2 : '';

  // ডেটা ঠিকমতো আসছে কিনা পরীক্ষা
  const allDeps = depRows(d), allFuel = fuelRows(d), warn = [];
  if (allDeps === null) warn.push('সার্ভার থেকে <b>Deposits</b> ডেটা আসছে না। Apps Script-এর doGet-এ deposits পাঠানো হচ্ছে কিনা দেখুন।');
  if (allFuel === null) warn.push('সার্ভার থেকে <b>FuelDeposits</b> ডেটা আসছে না। Apps Script-এর doGet-এ fuelDeposits পাঠানো হচ্ছে কিনা দেখুন।');
  $('diag').hidden = !warn.length;
  $('diag').innerHTML = warn.join('<br>');

  // ===== মিল ম্যানেজার: Deposits [0:Date, 1:UID, 2:Name, 3:Amount] =====
  const deps = monthRows(allDeps, MONTH);
  const depTotal = deps.reduce((s, r) => s + num(r[3]), 0);
  $('dep-total').textContent = tk(depTotal);
  let depHtml = deps.map(r => `<li><span class="who"><b>${r[1] ? `<span class="uid-tag">${esc(r[1])}</span>` : ''}${esc(r[2])}</b><small>${fmtDay(r[0])}</small></span><span class="cnt">${tk(num(r[3]))}</span></li>`).join('');
  if (!deps.length) {
    const old = members.filter(m => m.legacy > 0);
    depHtml = '<li class="empty">এই মাসে Deposits শিটে কোনো জমা নেই।</li>' + (old.length
      ? '<li class="empty"><b>Members শিটে সংরক্ষিত পুরনো মোট জমা (মাসভিত্তিক নয়):</b></li>' +
        old.map(m => `<li><span class="who"><b>${m.uid ? `<span class="uid-tag">${esc(m.uid)}</span>` : ''}${esc(m.name)}</b></span><span class="cnt">${tk(m.legacy)}</span></li>`).join('')
      : '');
  }
  $('dep-list').innerHTML = depHtml;

  // ===== জ্বালানী ম্যানেজার: ফিক্সড =====
  const fixed = (d.fixed || []).filter(r => !r[2] || inM(r[2])).sort((a, b) => String(b[2]).localeCompare(String(a[2])));
  const isFood = r => r[3] === 'food' || (!r[3] && /খাবার/.test(r[0]));
  $('fixed-total').textContent = tk(fixed.reduce((s, r) => s + num(r[1]), 0));
  $('fixed-list').innerHTML = fixed.length
    ? fixed.map(r => `<li><span>${esc(r[0])}<small>${isFood(r) ? 'ফিক্সড খাবার' : 'ফিক্সড খরচ'}${r[2] ? ', ' + fmtDay(r[2]) : ''}</small></span><b>${tk(num(r[1]))}</b></li>`).join('')
    : '<li><span>এই মাসে কোনো ফিক্সড খরচ যোগ হয়নি।</span></li>';

  // সিট ভাড়া
  const rooms = {};
  active.forEach(m => { if (m.room) rooms[m.room] = (rooms[m.room] || 0) + 1; });
  const seatRows = Object.keys(rooms).sort((a, b) => a - b).map(k => ({ k, n: rooms[k], rate: SEAT_RENT[k] || 0 }));
  const seatTotal = seatRows.reduce((s, r) => s + r.n * r.rate, 0);
  $('seat-total').textContent = seatRows.length ? '· মোট ' + tk(seatTotal) : '';
  $('seat-list').innerHTML = seatRows.length
    ? seatRows.map(r => `<li><span>রুম ${bn(r.k)}<small>${bn(r.n)} জন × ${tk(r.rate)}${r.rate ? '' : ' (ভাড়া সেট করা নেই)'}</small></span><b>${tk(r.n * r.rate)}</b></li>`).join('')
    : '<li><span>সদস্যদের রুম নম্বর দিলে এখানে দেখাবে।</span></li>';

  // FuelDeposits: [0:Date, 1:UID, 2:Name, 3:Amount, 4:Note]
  const fuel = monthRows(allFuel, MONTH);
  const fuelTotal = fuel.reduce((s, r) => s + num(r[3]), 0);
  $('fuel-total').textContent = tk(fuelTotal);
  $('fuel-list').innerHTML = fuel.length
    ? fuel.map(r => `<li><span>${r[1] ? `<span class="uid-tag">${esc(r[1])}</span>` : ''}${esc(r[2])}<small>${fmtDay(r[0])}${r[4] ? ', ' + esc(r[4]) : ''}</small></span><b>${tk(num(r[3]))}</b></li>`).join('')
    : '<li><span>এই মাসে কোনো জমা নেই।</span></li>';

  $('k-count').textContent = bn(active.length) + ' জন';
  $('k-dep').textContent = tk(depTotal);
  $('k-fuel').textContent = tk(fuelTotal);
}

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !DATA) { try { apply(JSON.parse(cached).data); } catch (e) { } }
  if (!DATA) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ তালিকা লোড হচ্ছে…'; }
  try {
    const data = await (await fetch(CONFIG.SCRIPT_URL)).json();
    try { localStorage.setItem(CACHE, JSON.stringify({ data, time: Date.now() })); } catch (e) { }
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

// একাধিক payload পরপর চেষ্টা করে। সার্ভার message সহ ব্যর্থ হলে পরেরটা, নেটওয়ার্ক এরর হলে থামে।
async function postFirstOk(payloads) {
  let r;
  for (const p of payloads) {
    r = await postMessData(p);
    if (r && r.status === 'success') return r;
    if (!r || !r.message) break;
  }
  return r;
}

// check = 'dep' | 'fuel': সেভের পর নতুন সারি সত্যিই শিটে এসেছে কিনা যাচাই
async function save(btn, payloads, okText, after, check) {
  const label = btn.textContent, rowsOf = d => (check === 'dep' ? depRows(d) : fuelRows(d)) || [];
  const ym = ymOf(payloads[0].date), before = DATA ? monthRows(rowsOf(DATA), ym).length : 0;
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postFirstOk(payloads);
  btn.disabled = false; btn.textContent = label;
  if (!(result && result.status === 'success')) return toast('সেভ হয়নি' + (result && result.message ? ': ' + result.message : ''));
  after();
  const ok = await load();
  if (check && ok && DATA && monthRows(rowsOf(DATA), ym).length <= before)
    toast('⚠ সার্ভার "সফল" জানালেও শিটে নতুন সারি আসেনি। Apps Script-এর doPost দেখুন।');
  else toast(okText);
}

$('month').addEventListener('change', e => { MONTH = e.target.value; saveMonth(MONTH); if (DATA) render(); });
$('refresh').addEventListener('click', load);
$('existing-member-select').addEventListener('change', e => {
  const opt = e.target.selectedOptions[0], n = $('member-name');
  n.value = opt && e.target.value ? opt.dataset.name : '';
  n.readOnly = !!e.target.value;
});

document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
  MODE = b.dataset.mode;
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-selected', x === b));
  $('fuel-deposit-form').hidden = MODE !== 'deposit';
  $('fixed-cost-form').hidden = MODE === 'deposit';
  $('fixed-tags').hidden = MODE === 'food';
  $('fixed-title').placeholder = MODE === 'food' ? 'যেমন: তেল, লবণ, মসলা' : 'যেমন: বুয়া বিল';
  $('submit-fixed-btn').textContent = MODE === 'food' ? 'ফিক্সড খাবার সেভ করুন' : 'ফিক্সড খরচ সেভ করুন';
}));
$('fixed-tags').addEventListener('click', e => {
  if (!e.target.classList.contains('tag')) return;
  $('fixed-title').value = e.target.textContent;
  $('fixed-amount').focus();
});

// মিল ম্যানেজারের জমা: আগে Deposits শিট, না মিললে আগের পদ্ধতি (Members)
$('member-deposit-form').addEventListener('submit', e => {
  e.preventDefault();
  const uid = $('existing-member-select').value, name = $('member-name').value.trim();
  const amount = parseFloat($('deposit-amount').value), date = $('deposit-date').value;
  if (!(amount > 0)) return toast('জমা ০ টাকার বেশি হতে হবে');
  save($('submit-member-btn'), [
    { sheet: 'Deposits', uid, name, amount, deposit: amount, date },
    { sheet: 'Members', uid, name, deposit: amount, date }
  ], `${name}-এর ${tk(amount)} জমা সেভ হয়েছে`, () => {
    $('existing-member-select').value = ''; $('member-name').value = ''; $('member-name').readOnly = false; $('deposit-amount').value = '';
  }, 'dep');
});

// জ্বালানী ম্যানেজারের জমা: আগে FuelDeposits, না মিললে FuelDeposit
$('fuel-deposit-form').addEventListener('submit', e => {
  e.preventDefault();
  const sel = $('fuel-member'), uid = sel.value, name = sel.selectedOptions[0]?.dataset.name || '';
  const amount = parseFloat($('fuel-amount').value), date = $('fuel-date').value, note = $('fuel-note').value.trim();
  if (!uid) return toast('সদস্য নির্বাচন করুন');
  if (!(amount > 0)) return toast('টাকা ০ এর বেশি হতে হবে');
  save($('submit-fuel-btn'), [
    { sheet: 'FuelDeposits', uid, name, amount, date, note },
    { sheet: 'FuelDeposit', uid, name, amount, date, note }
  ], `${name}-এর ${tk(amount)} জ্বালানী ম্যানেজারের কাছে জমা হয়েছে`, () => {
    $('fuel-amount').value = ''; $('fuel-note').value = '';
  }, 'fuel');
});

$('fixed-cost-form').addEventListener('submit', e => {
  e.preventDefault();
  const title = $('fixed-title').value.trim(), amount = parseFloat($('fixed-amount').value);
  if (!(amount > 0)) return toast('বিল ০ টাকার বেশি হতে হবে');
  save($('submit-fixed-btn'), [{ sheet: 'Fixed', title, amount, type: MODE === 'food' ? 'food' : 'cost', date: $('fixed-date').value }],
    `${title} (${tk(amount)}) সেভ হয়েছে`, () => { $('fixed-title').value = ''; $('fixed-amount').value = ''; });
});

document.addEventListener('DOMContentLoaded', () => {
  ['deposit-date', 'fuel-date', 'fixed-date'].forEach(id => ($(id).value = today()));
  load();
});
