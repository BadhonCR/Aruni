const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 1 });
const bn2 = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 2 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v4';
const DEFAULT_MEALS = 4;
let members = [], meals = [], BZ = [], DEP = [], built = '', MONTH = '', ALL = null, MSORT = { key: 'uid', dir: 1 };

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

// নির্বাচিত তারিখের মাসে যারা সক্রিয় (ছেড়ে যাওয়া/এখনো না-আসা সদস্য ফর্মে আসবে না)
const formMembers = () => { const M = ymOf($('meal-date').value); return members.filter(m => !M || activeIn(m, M)); };

function populate() {
  buildForm();
  const d = $('meal-date').value;
  const rec = meals.filter(r => r.d === d);
  const edit = rec.length > 0;
  $('edit-notice').hidden = !edit;
  $('submit-meals-btn').textContent = edit ? 'মিল আপডেট করুন' : 'মিল সেভ করুন';
  document.querySelectorAll('.minput').forEach(i => {
    const f = rec.find(r => (r.uid && r.uid === i.dataset.uid) || r.n === i.dataset.member);
    i.value = edit ? (f ? f.c : 0) : DEFAULT_MEALS;
  });
  sumToday();
}

function buildForm() {
  const fm = formMembers();
  const key = fm.map(m => m.uid + ':' + m.name).join('|');
  if (key === built) return false;
  built = key;
  $('meal-entry-list').innerHTML = fm.map(m => `
    <div class="mrow">
      <span class="who"><b>${m.uid ? `<span class="uid-tag">${esc(m.uid)}</span>` : ''}${esc(m.name)}</b>${m.room ? `<small>রুম ${bn(m.room)}</small>` : ''}</span>
      <span class="ctr">
        <button type="button" class="stepb" data-step="-1" aria-label="${esc(m.name)}-এর মিল কমান">−</button>
        <input type="number" class="minput" inputmode="numeric" min="0" step="1" value="${DEFAULT_MEALS}" data-uid="${esc(m.uid)}" data-member="${esc(m.name)}" aria-label="${esc(m.name)}-এর মিল">
        <button type="button" class="stepb" data-step="1" aria-label="${esc(m.name)}-এর মিল বাড়ান">+</button>
      </span>
    </div>`).join('');
  filterForm();
  return true;
}
function filterForm() {
  const q = ($('mfilter').value || '').trim().toLowerCase();
  document.querySelectorAll('#meal-entry-list .mrow').forEach(r => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); });
}

function renderSummary() {
  const vm = meals.filter(r => r.d.slice(0, 7) === MONTH);
  const totalMeals = vm.reduce((s, r) => s + r.c, 0);
  const bazaar = BZ.filter(r => ymOf(r.date) === MONTH).reduce((s, r) => s + r.amount, 0);
  const rate = totalMeals ? bazaar / totalMeals : 0;
  $('k-rate').textContent = rate ? '৳ ' + bn2(rate) : '—';
  const same = (r, m) => (r.uid && r.uid === m.uid) || (!r.uid && r.name === m.name);
  // শুধু ওই মাসে সক্রিয় বা মিল/জমা আছে এমন সদস্য
  const rows = members.map(m => {
    const t = vm.filter(r => (r.uid && r.uid === m.uid) || (!r.uid && r.n === m.name)).reduce((s, r) => s + r.c, 0);
    const dep = DEP.filter(r => ymOf(r.date) === MONTH && same(r, m)).reduce((s, r) => s + r.amount, 0);
    return { ...m, total: t, dep, cost: t * rate, bal: dep - t * rate };
  }).filter(m => m.total || m.dep || activeIn(m, MONTH));

  rows.sort((a, b) => {
    const { key, dir } = MSORT;
    if (key === 'total') return (a.total - b.total) * dir;
    return String(a[key] || '').localeCompare(String(b[key] || ''), 'bn', { numeric: true }) * dir;
  });

  let sbar = $('meal-sort-bar');
  if (!sbar) {
    sbar = document.createElement('div');
    sbar.id = 'meal-sort-bar';
    sbar.className = 'sort-bar';
    $('summary').before(sbar);
    sbar.addEventListener('click', e => {
      const b = e.target.closest('[data-msort]');
      if (!b) return;
      const k = b.dataset.msort;
      if (MSORT.key === k) MSORT.dir *= -1;
      else { MSORT.key = k; MSORT.dir = k === 'total' ? -1 : 1; }
      renderSummary();
    });
  }
  sbar.innerHTML = '<span>সাজান:</span>' + [['uid', 'UID'], ['name', 'নাম'], ['total', 'মিল সংখ্যা']].map(([k, h]) =>
    `<button type="button" class="sort-pill${MSORT.key === k ? ' on' : ''}" data-msort="${k}">${h}${MSORT.key === k ? (MSORT.dir === 1 ? ' ↑' : ' ↓') : ''}</button>`
  ).join('');

  $('summary').innerHTML = rows.length ? rows.map(m =>
    `<li><span class="who"><b>${m.uid ? `<span class="uid-tag">${esc(m.uid)}</span>` : ''}${esc(m.name)}</b><small>${m.room ? `রুম ${bn(m.room)} · ` : ''}খরচ ৳ ${bn(Math.round(m.cost))} · জমা ৳ ${bn(Math.round(m.dep))} · <b class="${m.bal < 0 ? 'neg' : 'pos'}">${m.bal < 0 ? 'বাকি' : 'উদ্বৃত্ত'} ৳ ${bn(Math.round(Math.abs(m.bal)))}</b></small></span><span class="cnt">${bn(m.total)}</span></li>`
  ).join('') : '<li class="empty">কোনো সদস্য নেই।</li>';
}

function apply(data) {
  ALL = data;
  const months = monthsOf(data);
  if (!MONTH || !months.includes(MONTH)) MONTH = months.includes(savedMonth()) ? savedMonth() : months.includes(thisMonth()) ? thisMonth() : months[0];
  $('month').innerHTML = months.map(m => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  $('month').value = MONTH;

  // data = normalizeData() এর ফল (data.js)। Meals শিটে UID ফাঁকা থাকলে নাম মিলিয়ে UID বসানো আছে।
  members = data.members.map(m => ({ uid: m.uid, name: m.name, room: m.room, join: m.join, leave: m.leave }));
  BZ = data.bazaar; DEP = data.mealDeposits;
  meals = data.meals.map(r => ({ d: r.date, uid: r.uid, n: r.name, c: Math.floor(r.count) }));

  const vm = meals.filter(r => r.d.slice(0, 7) === MONTH);
  const total = vm.reduce((s, r) => s + r.c, 0);
  const days = new Set(vm.map(r => r.d)).size;
  $('k-total').textContent = bn(total);
  $('k-days').textContent = bn(days) + ' দিন';
  $('k-avg').textContent = bn(days ? total / days : 0);
  $('grand-total-meals').textContent = bn(total);

  $('dupnote').hidden = !data.dupMeals;
  $('dupnote').textContent = data.dupMeals ? `ℹ️ Meals শিটে ${bn(data.dupMeals)}টি ডুপ্লিকেট সারি আছে (একই দিনে একই সদস্য দুবার)। হিসাবে একবারই গোনা হয়েছে। সেই তারিখের মিল একবার সেভ করলে শিটও পরিষ্কার হয়ে যাবে।` : '';
  renderSummary();
  renderMatrix();

  const sel = $('filter-meal-member'), cur = sel.value;
  sel.innerHTML = '<option value="ALL">সকল সদস্য</option>' + members.map(m => `<option value="${esc(m.uid || m.name)}">${m.uid ? esc(m.uid) + ' - ' : ''}${esc(m.name)}</option>`).join('');
  sel.value = members.some(m => (m.uid || m.name) === cur) ? cur : 'ALL';

  buildForm();
  populate();
  renderHistory();
  $('msg').hidden = true;
}

// =========================================================
//  দিনভিত্তিক ছক: সারিতে সদস্য, কলামে মাসের প্রতিটি দিন, ঘরে মিল সংখ্যা
// =========================================================
function matrixData() {
  const [y, m] = MONTH.split('-').map(Number), n = new Date(y, m, 0).getDate();
  const days = Array.from({ length: n }, (_, i) => MONTH + '-' + String(i + 1).padStart(2, '0'));
  const vm = meals.filter(r => r.d.slice(0, 7) === MONTH);
  const recorded = new Set(vm.map(r => r.d));
  const rows = members.map(m => {
    const cells = {};
    vm.filter(r => (r.uid && r.uid === m.uid) || (!r.uid && r.n === m.name)).forEach(r => { cells[r.d] = (cells[r.d] || 0) + r.c; });
    return { m, cells, total: Object.values(cells).reduce((a, b) => a + b, 0) };
  }).filter(x => x.total || activeIn(x.m, MONTH));
  // সদস্য তালিকায় যাদের মেলানো যায়নি (নাম/UID ভিন্ন) তাদের মিল আলাদা সারিতে, যাতে মোট মিলে যায়
  const other = {};
  vm.filter(r => !members.some(m => (r.uid && r.uid === m.uid) || (!r.uid && r.n === m.name))).forEach(r => { other[r.d] = (other[r.d] || 0) + r.c; });
  const ot = Object.values(other).reduce((a, b) => a + b, 0);
  if (ot) rows.push({ m: { uid: '?', name: 'অন্যান্য (তালিকায় নেই)' }, cells: other, total: ot });
  return { days, recorded, rows };
}

function renderMatrix() {
  const { days, recorded, rows } = matrixData();
  const wd = d => new Date(d + 'T00:00:00').toLocaleDateString('bn-BD', { weekday: 'short' });
  const head = days.map(d => `<th class="${recorded.has(d) ? '' : 'nod'}${new Date(d + 'T00:00:00').getDay() === 5 ? ' fri' : ''}" data-day="${d}" title="${fmtDate(d)}">${bn(+d.slice(8))}<small>${wd(d)}</small></th>`).join('');
  const colSum = d => rows.reduce((s, x) => s + (x.cells[d] || 0), 0);
  $('matrix').innerHTML = rows.length ? `<table class="mtx">
    <thead><tr><th class="sticky">সদস্য</th>${head}<th class="tot">মোট</th></tr></thead>
    <tbody>${rows.map(x => `<tr><th class="sticky"><span class="uid-tag">${esc(x.m.uid)}</span>${esc(x.m.name)}</th>${days.map(d =>
      !recorded.has(d) ? '<td class="nod">–</td>' : `<td class="${x.cells[d] ? 'v' : 'z'}">${x.cells[d] ? bn(x.cells[d]) : '০'}</td>`).join('')}<td class="tot">${bn(x.total)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th class="sticky">দিনের মোট</th>${days.map(d => `<td>${recorded.has(d) ? bn(colSum(d)) : '–'}</td>`).join('')}<td class="tot">${bn(rows.reduce((s, x) => s + x.total, 0))}</td></tr></tfoot>
  </table>` : '<p class="empty">এই মাসের কোনো তথ্য নেই।</p>';
}

function exportMatrixCsv() {
  const { days, recorded, rows } = matrixData();
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const out = [['UID', 'নাম', ...days.map(d => +d.slice(8)), 'মোট'], ...rows.map(x => [x.m.uid, x.m.name, ...days.map(d => recorded.has(d) ? (x.cells[d] || 0) : ''), x.total])];
  const blob = new Blob(['\ufeff' + out.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `aruni-meals-${MONTH}.csv`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function renderHistory() {
  const f = $('filter-meal-member').value;
  const by = {};
  meals.filter(r => r.d.slice(0, 7) === MONTH && (f === 'ALL' || (r.uid || r.n) === f)).forEach(r => {
    const o = by[r.d] = by[r.d] || { c: 0, who: 0, list: [] };
    o.c += r.c; if (r.c > 0) { o.who++; o.list.push(r); }
  });
  const dates = Object.keys(by).sort().reverse();
  $('history').innerHTML = dates.length ? dates.map(d => `
    <li><span class="who dtoggle" role="button" tabindex="0" title="বিস্তারিত দেখুন"><b>${fmtDate(d)} ▾</b>${f === 'ALL' ? `<small>${bn(by[d].who)} জনের মিল</small>` : ''}</span>
      <span class="hr"><span class="cnt">${bn(by[d].c)}</span>${isAdmin() ? `<button type="button" class="btn ghost sm" data-edit="${d}">সংশোধন</button>` : ''}</span>
      <div class="dchips" hidden>${by[d].list.sort((a, b) => b.c - a.c).map(r => `<span class="chip">${esc(r.n)} <b>${bn(r.c)}</b></span>`).join('') || '—'}</div></li>`).join('')
    : '<li class="empty">কোনো মিলের তথ্য পাওয়া যায়নি।</li>';
}

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !meals.length) { try { apply(normalizeData(JSON.parse(cached).data)); } catch (e) { } }
  if (!meals.length) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ মিলের হিসাব লোড হচ্ছে…'; }
  try {
    const raw = await (await fetch(CONFIG.SCRIPT_URL)).json();
    const data = normalizeData(raw);
    try { localStorage.setItem(CACHE, JSON.stringify({ data: raw, time: Date.now() })); } catch (e) { }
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
const shiftDay = n => { const d = new Date($('meal-date').value + 'T00:00:00'); d.setDate(d.getDate() + n); $('meal-date').value = ymd(d); populate(); };
$('d-prev').addEventListener('click', () => shiftDay(-1));
$('d-next').addEventListener('click', () => shiftDay(1));
$('d-today').addEventListener('click', () => { $('meal-date').value = ymd(new Date()); populate(); });
$('copy-prev').addEventListener('click', () => {
  const cur = $('meal-date').value, prev = [...new Set(meals.map(r => r.d))].filter(d => d < cur).sort().pop();
  if (!prev) return toast('আগের কোনো দিনের তথ্য নেই');
  const rec = meals.filter(r => r.d === prev);
  document.querySelectorAll('.minput').forEach(i => { const f = rec.find(r => (r.uid && r.uid === i.dataset.uid) || r.n === i.dataset.member); i.value = f ? f.c : 0; });
  sumToday(); toast(fmtDate(prev) + '-এর মিল বসানো হয়েছে, সেভ করুন');
});
$('mfilter').addEventListener('input', filterForm);
$('export-matrix').addEventListener('click', exportMatrixCsv);
// ছকের দিনের শিরোনামে চাপলে (Admin) ওই দিনের মিল ফর্মে খুলবে
$('matrix').addEventListener('click', e => {
  const th = e.target.closest('th[data-day]');
  if (!th || !isAdmin()) return;
  $('meal-date').value = th.dataset.day; populate();
  $('meal-form-card').scrollIntoView({ behavior: 'smooth' });
});
$('filter-meal-member').addEventListener('change', renderHistory);
$('refresh').addEventListener('click', load);
$('month').addEventListener('change', e => { MONTH = e.target.value; saveMonth(MONTH); if (ALL) apply(ALL); });

$('history').addEventListener('click', e => {
  const t = e.target.closest('.dtoggle');
  if (t) { const c = t.closest('li').querySelector('.dchips'); c.hidden = !c.hidden; return; }
  const b = e.target.closest('[data-edit]');
  if (!b) return;
  $('meal-date').value = b.dataset.edit;
  populate();
  $('meal-form-card').scrollIntoView({ behavior: 'smooth' });
});

const baseAdminUI = updateAdminUI;
updateAdminUI = function () { baseAdminUI(); if (meals.length) renderHistory(); };

$('meals-bulk-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('submit-meals-btn'), label = btn.textContent;
  const records = [...document.querySelectorAll('.minput')].map(i => ({
    uid: i.dataset.uid,
    member: i.dataset.member,
    count: parseInt(i.value, 10) || 0
  }));
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postMessData({ sheet: 'Meals', date: $('meal-date').value, records });
  btn.disabled = false; btn.textContent = label;
  if (result && result.status === 'success') { toast('✅ ' + fmtDate($('meal-date').value) + ' — মিল সেভ হয়েছে'); load(); }
  else toast('⚠ সেভ হয়নি' + (result && result.message ? ': ' + result.message : ' — আবার চেষ্টা করুন'));
});

document.addEventListener('DOMContentLoaded', () => { $('meal-date').value = ymd(new Date()); load(); });
