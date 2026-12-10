const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = (n, d = 0) => Number(n || 0).toLocaleString('bn-BD', { minimumFractionDigits: d, maximumFractionDigits: d });
const tk = n => '৳ ' + bn(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v2'; // ড্যাশবোর্ডের সাথে একই ক্যাশ, তাই পেজ খুলতেই ডেটা পাওয়া যায়
let rows = [], members = [], MONTH = '', ALL = null;

// আজকের তারিখ (বাংলাদেশের স্থানীয় সময় অনুযায়ী, UTC নয়)
function today() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const fmtDate = raw => {
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw + 'T00:00:00' : raw);
  return isNaN(d) ? esc(raw) : d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
};
function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 3000);
}

function apply(data) {
  ALL = data;
  const months = monthsOf(data);
  if (!MONTH || !months.includes(MONTH)) MONTH = months.includes(savedMonth()) ? savedMonth() : months.includes(thisMonth()) ? thisMonth() : months[0];
  $('month').innerHTML = months.map(m => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  $('month').value = MONTH;
  members = (data.members || []).map(m => String(m[0] || '').trim()).filter(Boolean);
  rows = (data.bazaar || []).filter(r => (r[0] || r[3]) && ymOf(r[0]) === MONTH); // শুধু নির্বাচিত মাসের
  const names = [...new Set([...members, ...rows.map(r => String(r[1] || '').trim()).filter(Boolean)])];

  const cur = $('bazaar-shopper').value, flt = $('filter-shopper').value;
  $('bazaar-shopper').innerHTML = '<option value="">বাজারকারী নির্বাচন করুন</option>' + members.map(n => `<option>${esc(n)}</option>`).join('');
  $('filter-shopper').innerHTML = '<option value="ALL">সকল বাজারকারী</option>' + names.map(n => `<option>${esc(n)}</option>`).join('');
  $('bazaar-shopper').value = cur;
  $('filter-shopper').value = names.includes(flt) ? flt : 'ALL';

  const total = rows.reduce((s, r) => s + num(r[3]), 0);
  const days = new Set(rows.map(r => r[0])).size;
  $('k-total').textContent = tk(total);
  $('k-days').textContent = bn(days) + ' দিন';
  $('k-avg').textContent = tk(days ? total / days : 0);

  renderTable();
  $('msg').hidden = true;
}

function renderTable() {
  const f = $('filter-shopper').value;
  const list = rows
    .filter(r => f === 'ALL' || String(r[1]).trim() === f)
    .sort((a, b) => new Date(b[0]) - new Date(a[0]));
  $('filtered-total').textContent = tk(list.reduce((s, r) => s + num(r[3]), 0));
  $('bazaar-tbody').innerHTML = list.length
    ? list.map(r => `<tr>
        <td class="who" data-label="বাজারকারী"><b>${esc(r[1] || '-')}</b><small>${fmtDate(r[0])}</small></td>
        <td data-label="পণ্য">${esc(r[2] || '-')}</td>
        <td data-label="খরচ" class="r amt">${tk(num(r[3]))}</td></tr>`).join('')
    : '<tr><td class="empty" colspan="3">কোনো বাজারের তথ্য পাওয়া যায়নি।</td></tr>';
}

async function loadBazaarData() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !ALL) { try { apply(JSON.parse(cached).data); } catch (e) { /* নষ্ট ক্যাশ উপেক্ষা */ } }
  if (!ALL) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ বাজারের তালিকা লোড হচ্ছে…'; }
  try {
    const data = await (await fetch(CONFIG.SCRIPT_URL)).json();
    try { localStorage.setItem(CACHE, JSON.stringify({ data, time: Date.now() })); } catch (e) { /* স্টোরেজ ভরা */ }
    apply(data);
    $('sync').textContent = 'সর্বশেষ হালনাগাদ: ' + new Date().toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
  } catch (err) {
    console.error(err);
    $('sync').textContent = ALL ? 'অফলাইন, আগের সংরক্ষিত হিসাব দেখানো হচ্ছে' : 'ডেটা আনা যায়নি';
    if (!ALL) {
      msg.hidden = false; msg.className = 'msg err';
      msg.innerHTML = 'ডেটা আনা যায়নি। ইন্টারনেট সংযোগ দেখে <button class="btn" type="button" id="retry">আবার চেষ্টা করুন</button>';
      $('retry').onclick = loadBazaarData;
    }
  }
}

$('tags').addEventListener('click', e => {
  if (!e.target.classList.contains('tag')) return;
  const i = $('bazaar-items'), v = i.value.trim();
  i.value = v ? v + ', ' + e.target.textContent : e.target.textContent;
  i.focus();
});
$('filter-shopper').addEventListener('change', renderTable);
$('refresh').addEventListener('click', loadBazaarData);

$('bazaar-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('submit-bazaar-btn');
  const amount = parseFloat($('bazaar-amount').value);
  if (!(amount > 0)) return toast('খরচ ০ টাকার বেশি হতে হবে');
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postMessData({
    sheet: 'Bazaar',
    date: $('bazaar-date').value,
    shopper: $('bazaar-shopper').value,
    items: $('bazaar-items').value.trim(),
    amount
  });
  btn.disabled = false; btn.textContent = 'বাজার সেভ করুন';
  if (result && result.status === 'success') {
    toast('বাজার সেভ হয়েছে');
    $('bazaar-items').value = ''; $('bazaar-amount').value = '';
    loadBazaarData();
  }
});

$('month').addEventListener('change', e => { MONTH = e.target.value; saveMonth(MONTH); if (ALL) apply(ALL); });

document.addEventListener('DOMContentLoaded', () => { $('bazaar-date').value = today(); loadBazaarData(); });
