const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 0 });
const tk = n => '৳ ' + bn(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v2';
let FIXED_TYPE = 'cost', loaded = false;

function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 3000);
}

function apply(data) {
  const members = (data.members || []).filter(m => m[0]).map(m => ({ name: String(m[0]).trim(), dep: num(m[1]), room: num(m[3]) || null }));
  const fixed = (data.fixed || []).filter(f => f[0]);

  const totalDep = members.reduce((s, m) => s + m.dep, 0);
  const fixedTotal = fixed.reduce((s, f) => s + num(f[1]), 0);

  // সিট ভাড়া: রুম অনুযায়ী
  const rooms = {};
  members.forEach(m => { if (m.room) rooms[m.room] = (rooms[m.room] || 0) + 1; });
  const seatRows = Object.keys(rooms).sort((a, b) => a - b).map(k => ({ k, n: rooms[k], rate: SEAT_RENT[k] || 0 }));
  const seatTotal = seatRows.reduce((s, r) => s + r.n * r.rate, 0);

  $('k-count').textContent = bn(members.length) + ' জন';
  $('k-dep').textContent = tk(totalDep);
  $('k-dues').textContent = tk(fixedTotal + seatTotal);
  $('dep-total').textContent = tk(totalDep);
  $('fixed-total').textContent = tk(fixedTotal);
  $('seat-total').textContent = seatRows.length ? '· মোট ' + tk(seatTotal) : '';

  // ফর্মের ড্রপডাউন (লেখা অসমাপ্ত থাকলে নাম ধরে রাখা)
  const sel = $('existing-member-select'), cur = sel.value;
  sel.innerHTML = '<option value="">— নতুন সদস্য যোগ করুন —</option>' +
    members.map(m => `<option value="${esc(m.name)}">${esc(m.name)} (বর্তমান জমা: ${tk(m.dep)})</option>`).join('');
  sel.value = members.some(m => m.name === cur) ? cur : '';

  $('members-list').innerHTML = members.length
    ? members.map((m, i) => `<li><span class="who"><b>${bn(i + 1)}. ${esc(m.name)}</b>${m.room ? `<small>রুম ${bn(m.room)}</small>` : ''}</span><span class="cnt">${tk(m.dep)}</span></li>`).join('')
    : '<li class="empty">কোনো সদস্য যোগ করা হয়নি।</li>';

  $('fixed-list').innerHTML = fixed.length
    ? fixed.map(f => `<li><span>${esc(f[0])}<small>${/খাবার/.test(f[0]) ? 'ফিক্সড খাবার' : 'ফিক্সড খরচ'}</small></span><b>${tk(num(f[1]))}</b></li>`).join('')
    : '<li><span>কোনো ফিক্সড খরচ যোগ করা হয়নি।</span></li>';

  $('seat-list').innerHTML = seatRows.length
    ? seatRows.map(r => `<li><span>রুম ${bn(r.k)}<small>${bn(r.n)} জন × ${tk(r.rate)}${r.rate ? '' : ' (ভাড়া সেট করা নেই)'}</small></span><b>${tk(r.n * r.rate)}</b></li>`).join('')
    : '<li><span>সদস্যদের রুম নম্বর দিলে এখানে দেখাবে।</span></li>';

  loaded = true;
  $('msg').hidden = true;
}

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !loaded) { try { apply(JSON.parse(cached).data); } catch (e) { /* নষ্ট ক্যাশ উপেক্ষা */ } }
  if (!loaded) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ সদস্য ও খরচের তালিকা লোড হচ্ছে…'; }
  try {
    const data = await (await fetch(CONFIG.SCRIPT_URL)).json();
    try { localStorage.setItem(CACHE, JSON.stringify({ data, time: Date.now() })); } catch (e) { /* স্টোরেজ ভরা */ }
    apply(data);
    $('sync').textContent = 'সর্বশেষ হালনাগাদ: ' + new Date().toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
  } catch (err) {
    console.error(err);
    $('sync').textContent = loaded ? 'অফলাইন, আগের সংরক্ষিত হিসাব দেখানো হচ্ছে' : 'ডেটা আনা যায়নি';
    if (!loaded) {
      msg.hidden = false; msg.className = 'msg err';
      msg.innerHTML = 'ডেটা আনা যায়নি। ইন্টারনেট সংযোগ দেখে <button class="btn" type="button" id="retry">আবার চেষ্টা করুন</button>';
      $('retry').onclick = load;
    }
  }
}

// সদস্য বাছলে নাম বসে যায়
$('existing-member-select').addEventListener('change', e => {
  const n = $('member-name');
  n.value = e.target.value; n.readOnly = !!e.target.value;
});

// ফিক্সড খরচ / ফিক্সড খাবার টগল
document.querySelectorAll('#fixed-cost-form [data-type]').forEach(b => b.addEventListener('click', () => {
  FIXED_TYPE = b.dataset.type;
  document.querySelectorAll('#fixed-cost-form [data-type]').forEach(x => x.setAttribute('aria-selected', x === b));
  $('fixed-tags').hidden = FIXED_TYPE === 'food';
  $('fixed-title').placeholder = FIXED_TYPE === 'food' ? 'যেমন: তেল, লবণ, মসলা' : 'যেমন: বুয়া বিল';
  $('submit-fixed-btn').textContent = FIXED_TYPE === 'food' ? 'ফিক্সড খাবার সেভ করুন' : 'ফিক্সড খরচ সেভ করুন';
}));
$('fixed-tags').addEventListener('click', e => {
  if (!e.target.classList.contains('tag')) return;
  $('fixed-title').value = e.target.textContent;
  $('fixed-amount').focus();
});
$('refresh').addEventListener('click', load);

$('member-deposit-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('submit-member-btn'), name = $('member-name').value.trim(), deposit = parseFloat($('deposit-amount').value);
  if (!(deposit > 0)) return toast('জমা ০ টাকার বেশি হতে হবে');
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postMessData({ sheet: 'Members', name, deposit });
  btn.disabled = false; btn.textContent = 'জমা সেভ করুন';
  if (result && result.status === 'success') {
    toast(`${name}-এর ${tk(deposit)} জমা সেভ হয়েছে`);
    $('existing-member-select').value = ''; $('member-name').value = ''; $('member-name').readOnly = false; $('deposit-amount').value = '';
    load();
  }
});

$('fixed-cost-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('submit-fixed-btn'), label = btn.textContent, amount = parseFloat($('fixed-amount').value);
  let title = $('fixed-title').value.trim();
  if (!(amount > 0)) return toast('বিল ০ টাকার বেশি হতে হবে');
  // শিটে নামে “খাবার” থাকলে হিসাবে ফিক্সড খাবার ধরা হয়
  if (FIXED_TYPE === 'food' && !/খাবার/.test(title)) title += ' (ফিক্সড খাবার)';
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postMessData({ sheet: 'Fixed', title, amount });
  btn.disabled = false; btn.textContent = label;
  if (result && result.status === 'success') {
    toast(`${title} (${tk(amount)}) সেভ হয়েছে`);
    $('fixed-title').value = ''; $('fixed-amount').value = '';
    load();
  }
});

document.addEventListener('DOMContentLoaded', load);
