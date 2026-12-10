const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 1 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v2';
const DEFAULT_MEALS = 4;
let members = [], meals = [], built = '', MONTH = '', ALL = null;

// যেকোনো তারিখকে YYYY-MM-DD করা (স্থানীয় সময়ে)
function ymd(raw) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const d = new Date(raw);
  if (isNaN(d)) return String(raw).trim();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const fmtDate = s => {
  const d = new Date(s + 'T00:00:00');
  return isNaN(d) ? esc(s) : d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'short' });
};
function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 3000);
}

function sumToday() {
  $('today-meal-sum').textContent = bn([...document.querySelectorAll('.minput')].reduce((s, i) => s + (parseInt(i.value, 10) || 0), 0));
}

// নির্বাচিত তারিখের পুরনো মিল থাকলে ফর্মে তোলা, নাহলে ডিফল্ট ৪
function populate() {
  const d = $('meal-date').value;
  const rec = meals.filter(r => r.d === d);
  const edit = rec.length > 0;
  $('edit-notice').hidden = !edit;
  $('submit-meals-btn').textContent = edit ? 'মিল আপডেট করুন' : 'মিল সেভ করুন';
  document.querySelectorAll('.minput').forEach(i => {
    const f = rec.find(r => r.n === i.dataset.member);
    i.value = edit ? (f ? f.c : 0) : DEFAULT_MEALS;
  });
  sumToday();
}

function buildForm() {
  const key = members.map(m => m.name).join('|');
  if (key === built) return false; // সদস্য না বদলালে ফর্ম নতুন করে বানাবো না
  built = key;
  $('meal-entry-list').innerHTML = members.map(m => `
    <div class="mrow">
      <span class="who"><b>${esc(m.name)}</b>${m.room ? `<small>রুম ${bn(m.room)}</small>` : ''}</span>
      <span class="ctr">
        <button type="button" class="stepb" data-step="-1" aria-label="${esc(m.name)}-এর মিল কমান">−</button>
        <input type="number" class="minput" inputmode="numeric" min="0" step="1" value="${DEFAULT_MEALS}" data-member="${esc(m.name)}" aria-label="${esc(m.name)}-এর মিল">
        <button type="button" class="stepb" data-step="1" aria-label="${esc(m.name)}-এর মিল বাড়ান">+</button>
      </span>
    </div>`).join('');
  return true;
}

function apply(data) {
  ALL = data;
  const months = monthsOf(data);
  if (!MONTH || !months.includes(MONTH)) MONTH = months.includes(savedMonth()) ? savedMonth() : months.includes(thisMonth()) ? thisMonth() : months[0];
  $('month').innerHTML = months.map(m => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  $('month').value = MONTH;
  members = (data.members || []).map(m => ({ name: String(m[0] || '').trim(), room: num(m[3]) || null })).filter(m => m.name);
  meals = (data.meals || []).filter(r => r[0] && r[1]).map(r => ({ d: ymd(r[0]), n: String(r[1]).trim(), c: Math.floor(num(r[2])) }));

  const vm = meals.filter(r => r.d.slice(0, 7) === MONTH); // নির্বাচিত মাসের মিল (ফর্ম সব তারিখই ধরে)
  const total = vm.reduce((s, r) => s + r.c, 0);
  const days = new Set(vm.map(r => r.d)).size;
  $('k-total').textContent = bn(total);
  $('k-days').textContent = bn(days) + ' দিন';
  $('k-avg').textContent = bn(days ? total / days : 0);
  $('grand-total-meals').textContent = bn(total);

  $('summary').innerHTML = members.length ? members.map(m => {
    const t = vm.filter(r => r.n === m.name).reduce((s, r) => s + r.c, 0);
    return `<li><span class="who"><b>${esc(m.name)}</b>${m.room ? `<small>রুম ${bn(m.room)}</small>` : ''}</span><span class="cnt">${bn(t)}</span></li>`;
  }).join('') : '<li class="empty">কোনো সদস্য নেই।</li>';

  const sel = $('filter-meal-member'), cur = sel.value;
  sel.innerHTML = '<option value="ALL">সকল সদস্য</option>' + members.map(m => `<option>${esc(m.name)}</option>`).join('');
  sel.value = members.some(m => m.name === cur) ? cur : 'ALL';

  buildForm();
  populate();
  renderHistory();
  $('msg').hidden = true;
}

function renderHistory() {
  const f = $('filter-meal-member').value;
  const by = {};
  meals.filter(r => r.d.slice(0, 7) === MONTH && (f === 'ALL' || r.n === f)).forEach(r => {
    const o = by[r.d] = by[r.d] || { c: 0, who: 0 };
    o.c += r.c; if (r.c > 0) o.who++;
  });
  const dates = Object.keys(by).sort().reverse();
  $('history').innerHTML = dates.length ? dates.map(d => `
    <li><span class="who"><b>${fmtDate(d)}</b>${f === 'ALL' ? `<small>${bn(by[d].who)} জনের মিল</small>` : ''}</span>
      <span class="hr"><span class="cnt">${bn(by[d].c)}</span>${isAdmin() ? `<button type="button" class="btn ghost sm" data-edit="${d}">সংশোধন</button>` : ''}</span></li>`).join('')
    : '<li class="empty">কোনো মিলের তথ্য পাওয়া যায়নি।</li>';
}

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !meals.length) { try { apply(JSON.parse(cached).data); } catch (e) { /* নষ্ট ক্যাশ উপেক্ষা */ } }
  if (!meals.length) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ মিলের হিসাব লোড হচ্ছে…'; }
  try {
    const data = await (await fetch(CONFIG.SCRIPT_URL)).json();
    try { localStorage.setItem(CACHE, JSON.stringify({ data, time: Date.now() })); } catch (e) { /* স্টোরেজ ভরা */ }
    apply(data);
    $('sync').textContent = 'সর্বশেষ হালনাগাদ: ' + new Date().toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
  } catch (err) {
    console.error(err);
    $('sync').textContent = meals.length ? 'অফলাইন, আগের সংরক্ষিত হিসাব দেখানো হচ্ছে' : 'ডেটা আনা যায়নি';
    if (!meals.length) {
      msg.hidden = false; msg.className = 'msg err';
      msg.innerHTML = 'ডেটা আনা যায়নি। ইন্টারনেট সংযোগ দেখে <button class="btn" type="button" id="retry">আবার চেষ্টা করুন</button>';
      $('retry').onclick = load;
    }
  }
}

// + / − বাটন
$('meal-entry-list').addEventListener('click', e => {
  const b = e.target.closest('.stepb');
  if (!b) return;
  const i = b.parentElement.querySelector('.minput');
  i.value = Math.max(0, (parseInt(i.value, 10) || 0) + Number(b.dataset.step));
  sumToday();
});
$('meal-entry-list').addEventListener('input', e => {
  if (e.target.classList.contains('minput')) { e.target.value = e.target.value === '' ? '' : Math.max(0, Math.floor(e.target.value)); sumToday(); }
});
const setAll = v => { document.querySelectorAll('.minput').forEach(i => (i.value = v)); sumToday(); };
$('all4').addEventListener('click', () => setAll(DEFAULT_MEALS));
$('all0').addEventListener('click', () => setAll(0));
$('meal-date').addEventListener('change', populate);
$('filter-meal-member').addEventListener('change', renderHistory);
$('refresh').addEventListener('click', load);
$('month').addEventListener('change', e => { MONTH = e.target.value; saveMonth(MONTH); if (ALL) apply(ALL); });

// ইতিহাস থেকে "সংশোধন" চাপলে ওই তারিখ ফর্মে আসবে
$('history').addEventListener('click', e => {
  const b = e.target.closest('[data-edit]');
  if (!b) return;
  $('meal-date').value = b.dataset.edit;
  populate();
  $('meal-form-card').scrollIntoView({ behavior: 'smooth' });
});

// Admin লগইন/লগআউটের পর ইতিহাসের সংশোধন বাটন হালনাগাদ
const baseAdminUI = updateAdminUI;
updateAdminUI = function () { baseAdminUI(); if (meals.length) renderHistory(); };

$('meals-bulk-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('submit-meals-btn'), label = btn.textContent;
  const records = [...document.querySelectorAll('.minput')].map(i => ({ member: i.dataset.member, count: parseInt(i.value, 10) || 0 }));
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postMessData({ sheet: 'Meals', date: $('meal-date').value, records });
  btn.disabled = false; btn.textContent = label;
  if (result && result.status === 'success') { toast('মিল সেভ হয়েছে'); load(); }
});

document.addEventListener('DOMContentLoaded', () => { $('meal-date').value = ymd(new Date()); load(); });
