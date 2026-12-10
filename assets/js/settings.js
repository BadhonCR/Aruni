const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 0 });
const tk = n => '৳ ' + bn(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v2';
let DATA = null, MONTH = '', MODE = 'deposit';

function today() {
  const d = new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
const fmtDay = s => { const d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? esc(s) : d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' }); };
function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 3000);
}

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
  const members = (d.members || []).filter(m => m[0]).map(m => ({ name: String(m[0]).trim(), room: num(m[3]) || null, status: m[8] || 'Active', join: m[9] || '', leave: m[10] || '' }));
  const active = members.filter(m => activeIn(m, MONTH));

  // ফর্মের সদস্য তালিকা (রিফ্রেশে বাছাই করা নাম ধরে রাখা)
  const opt = m => `<option value="${esc(m.name)}">${esc(m.name)}${m.status === 'Left' ? ' (ছেড়েছেন)' : ''}</option>`;
  const sel = $('existing-member-select'), fsel = $('fuel-member'), c1 = sel.value, c2 = fsel.value;
  sel.innerHTML = '<option value="">— নতুন সদস্য যোগ করুন —</option>' + members.map(opt).join('');
  fsel.innerHTML = '<option value="">সদস্য নির্বাচন করুন</option>' + members.map(opt).join('');
  sel.value = members.some(m => m.name === c1) ? c1 : ''; fsel.value = members.some(m => m.name === c2) ? c2 : '';

  // মিল ম্যানেজারের জমা
  const deps = (d.deposits || []).filter(r => inM(r[0])).sort((a, b) => String(b[0]).localeCompare(String(a[0])));
  const depTotal = deps.reduce((s, r) => s + num(r[2]), 0);
  $('dep-total').textContent = tk(depTotal);
  $('dep-list').innerHTML = deps.length
    ? deps.map(r => `<li><span class="who"><b>${esc(r[1])}</b><small>${fmtDay(r[0])}</small></span><span class="cnt">${tk(num(r[2]))}</span></li>`).join('')
    : `<li class="empty">${d.version >= 2 ? 'এই মাসে কোনো জমা নেই।' : 'তারিখভিত্তিক জমা দেখতে Apps Script আপডেট করুন (ধাপ ২)।'}</li>`;

  // জ্বালানী ম্যানেজার
  const fixed = (d.fixed || []).filter(r => !r[2] || inM(r[2])).sort((a, b) => String(b[2]).localeCompare(String(a[2])));
  const isFood = r => r[3] === 'food' || (!r[3] && /খাবার/.test(r[0]));
  const fixedTotal = fixed.reduce((s, r) => s + num(r[1]), 0);
  $('fixed-total').textContent = tk(fixedTotal);
  $('fixed-list').innerHTML = fixed.length
    ? fixed.map(r => `<li><span>${esc(r[0])}<small>${isFood(r) ? 'ফিক্সড খাবার' : 'ফিক্সড খরচ'}${r[2] ? ', ' + fmtDay(r[2]) : ''}</small></span><b>${tk(num(r[1]))}</b></li>`).join('')
    : '<li><span>এই মাসে কোনো ফিক্সড খরচ যোগ হয়নি।</span></li>';

  const rooms = {};
  active.forEach(m => { if (m.room) rooms[m.room] = (rooms[m.room] || 0) + 1; });
  const seatRows = Object.keys(rooms).sort((a, b) => a - b).map(k => ({ k, n: rooms[k], rate: SEAT_RENT[k] || 0 }));
  const seatTotal = seatRows.reduce((s, r) => s + r.n * r.rate, 0);
  $('seat-total').textContent = seatRows.length ? '· মোট ' + tk(seatTotal) : '';
  $('seat-list').innerHTML = seatRows.length
    ? seatRows.map(r => `<li><span>রুম ${bn(r.k)}<small>${bn(r.n)} জন × ${tk(r.rate)}${r.rate ? '' : ' (ভাড়া সেট করা নেই)'}</small></span><b>${tk(r.n * r.rate)}</b></li>`).join('')
    : '<li><span>সদস্যদের রুম নম্বর দিলে এখানে দেখাবে।</span></li>';

  const fuel = (d.fuelDeposits || []).filter(r => inM(r[0])).sort((a, b) => String(b[0]).localeCompare(String(a[0])));
  const fuelTotal = fuel.reduce((s, r) => s + num(r[2]), 0);
  $('fuel-total').textContent = tk(fuelTotal);
  $('fuel-list').innerHTML = fuel.length
    ? fuel.map(r => `<li><span>${esc(r[1])}<small>${fmtDay(r[0])}${r[3] ? ', ' + esc(r[3]) : ''}</small></span><b>${tk(num(r[2]))}</b></li>`).join('')
    : `<li><span>${d.version >= 2 ? 'এই মাসে কোনো জমা নেই।' : 'জ্বালানী জমার জন্য Apps Script আপডেট করুন (ধাপ ২)।'}</span></li>`;

  $('k-count').textContent = bn(active.length) + ' জন';
  $('k-dep').textContent = tk(depTotal);
  $('k-fuel').textContent = tk(fuelTotal);
}

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !DATA) { try { apply(JSON.parse(cached).data); } catch (e) { /* নষ্ট ক্যাশ উপেক্ষা */ } }
  if (!DATA) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ তালিকা লোড হচ্ছে…'; }
  try {
    const data = await (await fetch(CONFIG.SCRIPT_URL)).json();
    try { localStorage.setItem(CACHE, JSON.stringify({ data, time: Date.now() })); } catch (e) { /* স্টোরেজ ভরা */ }
    apply(data);
    $('sync').textContent = 'সর্বশেষ হালনাগাদ: ' + new Date().toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
  } catch (err) {
    console.error(err);
    $('sync').textContent = DATA ? 'অফলাইন, আগের সংরক্ষিত হিসাব দেখানো হচ্ছে' : 'ডেটা আনা যায়নি';
    if (!DATA) {
      msg.hidden = false; msg.className = 'msg err';
      msg.innerHTML = 'ডেটা আনা যায়নি। ইন্টারনেট সংযোগ দেখে <button class="btn" type="button" id="retry">আবার চেষ্টা করুন</button>';
      $('retry').onclick = load;
    }
  }
}

async function save(btn, payload, okText, after) {
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postMessData(payload);
  btn.disabled = false; btn.textContent = label;
  if (result && result.status === 'success') { toast(okText); after(); load(); }
  else toast('সেভ হয়নি' + (result && result.message ? ': ' + result.message : ''));
}

$('month').addEventListener('change', e => { MONTH = e.target.value; saveMonth(MONTH); if (DATA) render(); });
$('refresh').addEventListener('click', load);
$('existing-member-select').addEventListener('change', e => {
  const n = $('member-name');
  n.value = e.target.value; n.readOnly = !!e.target.value;
});

// জ্বালানী ম্যানেজারের তিনটি মোড: জমা / ফিক্সড খরচ / ফিক্সড খাবার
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

// মিল ম্যানেজার: জমা (নতুন নাম হলে সদস্যও যুক্ত হয়)
$('member-deposit-form').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('member-name').value.trim(), amount = parseFloat($('deposit-amount').value);
  if (!(amount > 0)) return toast('জমা ০ টাকার বেশি হতে হবে');
  save($('submit-member-btn'), { sheet: 'Members', name, deposit: amount, date: $('deposit-date').value }, `${name}-এর ${tk(amount)} জমা সেভ হয়েছে`, () => {
    $('existing-member-select').value = ''; $('member-name').value = ''; $('member-name').readOnly = false; $('deposit-amount').value = '';
  });
});

// জ্বালানী ম্যানেজার: সদস্যের জমা
$('fuel-deposit-form').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('fuel-member').value, amount = parseFloat($('fuel-amount').value);
  if (!name) return toast('সদস্য নির্বাচন করুন');
  if (!(amount > 0)) return toast('টাকা ০ এর বেশি হতে হবে');
  save($('submit-fuel-btn'), { sheet: 'FuelDeposit', name, amount, date: $('fuel-date').value, note: $('fuel-note').value.trim() }, `${name}-এর ${tk(amount)} জ্বালানী ম্যানেজারের কাছে জমা হয়েছে`, () => {
    $('fuel-amount').value = ''; $('fuel-note').value = '';
  });
});

// জ্বালানী ম্যানেজার: ফিক্সড খরচ / খাবার (তারিখসহ)
$('fixed-cost-form').addEventListener('submit', e => {
  e.preventDefault();
  const title = $('fixed-title').value.trim(), amount = parseFloat($('fixed-amount').value);
  if (!(amount > 0)) return toast('বিল ০ টাকার বেশি হতে হবে');
  save($('submit-fixed-btn'), { sheet: 'Fixed', title, amount, type: MODE === 'food' ? 'food' : 'cost', date: $('fixed-date').value }, `${title} (${tk(amount)}) সেভ হয়েছে`, () => {
    $('fixed-title').value = ''; $('fixed-amount').value = '';
  });
});

document.addEventListener('DOMContentLoaded', () => {
  ['deposit-date', 'fuel-date', 'fixed-date'].forEach(id => ($(id).value = today()));
  load();
});
