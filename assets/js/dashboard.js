const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = (n, d = 0) => Number(n || 0).toLocaleString('bn-BD', { minimumFractionDigits: d, maximumFractionDigits: d });
const tk = (n, d = 0) => (n < 0 ? '−৳ ' + bn(-n, d) : '৳ ' + bn(n, d));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v4';
let DATA = null, TAB = 'meal', MONTH = '', SORT = { key: 'uid', dir: 1 };

function compute() {
  const d = DATA, all = d.members;
  const inM = s => ymOf(s) === MONTH;
  const key = r => r.uid || r.name;
  const sumBy = (rows, f) => rows.reduce((o, r) => { o[key(r)] = (o[key(r)] || 0) + f(r); return o; }, {});
  const sum = (rows, f) => rows.reduce((s, r) => s + f(r), 0);

  // ===== মিল ম্যানেজার: Bazaar, Meals, MealDeposits শিট =====
  const bazaar = d.bazaar.filter(r => inM(r.date));
  const meals = d.meals.filter(r => inM(r.date));
  const mm = sumBy(meals, r => r.count);
  const dep = sumBy(d.mealDeposits.filter(r => inM(r.date) && r.amount > 0), r => r.amount);

  const totalBazaar = sum(bazaar, r => r.amount);
  const totalMeals = sum(meals, r => r.count);
  const rate = totalMeals > 0 ? totalBazaar / totalMeals : 0;

  const mealMem = all.filter(m => activeIn(m, MONTH) || mm[key(m)] || dep[key(m)]).map(m => {
    const mc = mm[key(m)] || 0, dp = dep[key(m)] || 0, cost = mc * rate;
    return { ...m, dep: dp, meals: mc, cost, bal: Math.round(dp - cost) };
  });
  const totalDeposit = Object.values(dep).reduce((s, v) => s + v, 0);

  // ===== জ্বালানী ম্যানেজার: FuelExpense, FuelDeposits শিট ও সিট ভাড়া =====
  // প্রতিটি খরচ ApplicableMembers-এর সদস্যদের মধ্যে সমান ভাগ হয় (ফাঁকা হলে ওই মাসের সব সক্রিয় সদস্য)
  const isFood = r => /খাবার/.test(r.title);
  const exps = d.fuelExpense.filter(r => inM(r.date)).map(r => ({ ...r, who: expenseWho(r, all, MONTH) }));
  const share = {};
  exps.forEach(r => r.who.forEach(u => { share[u] = (share[u] || 0) + r.amount / r.who.length; }));
  const fx = { cost: exps.filter(r => !isFood(r)), food: exps.filter(isFood) };
  const fsum = { cost: sum(fx.cost, r => r.amount), food: sum(fx.food, r => r.amount) };

  const active = all.filter(m => activeIn(m, MONTH));
  const n = active.length;
  const hint = k => !fx[k].length ? 'এই মাসে যোগ হয়নি'
    : fx[k].every(r => r.who.length === n) ? 'জনপ্রতি ' + tk(n ? fsum[k] / n : 0)
    : bn(fx[k].length) + 'টি খাত, সদস্যভেদে ভিন্ন ভাগ';

  const paidBy = sumBy(d.fuelDeposits.filter(r => inM(r.date) && r.amount > 0), r => r.amount);

  // সক্রিয় সদস্য + যাদের নামে খরচ ভাগ হয়েছে বা যারা জমা দিয়েছেন
  const fuelMem = all.filter(m => activeIn(m, MONTH) || share[m.uid] || paidBy[key(m)]).map(m => {
    const isActive = activeIn(m, MONTH);
    const fixed = share[m.uid] || 0;
    const seat = isActive ? (SEAT_RENT[m.room] || 0) : 0; // সিট ভাড়া শুধু সক্রিয় সদস্যের
    const due = fixed + seat;
    const paid = paidBy[key(m)] || 0;
    return { ...m, isActive, fixed, seat, due, paid, rest: Math.round(due - paid) };
  });

  const collected = Object.values(paidBy).reduce((s, v) => s + v, 0);
  const rooms = {};
  fuelMem.filter(m => m.isActive).forEach(m => {
    if (m.room) (rooms[m.room] = rooms[m.room] || { n: 0, rate: m.seat }).n++;
  });
  const totalSeat = fuelMem.reduce((s, m) => s + m.seat, 0);
  const totalDues = fsum.cost + fsum.food + totalSeat;
  const normBazaar = bazaar.map(r => [r.date, r.shopper, r.items, r.amount]);

  return {
    bazaar: normBazaar.sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    mealMem, fuelMem, n, rate, totalBazaar, totalMeals, totalDeposit,
    cash: totalDeposit - totalBazaar,
    fx, fsum, hint, rooms, totalSeat, totalDues, collected,
    owed: fuelMem.reduce((s, m) => s + Math.max(0, m.rest), 0),
    fuelCash: collected - fsum.cost - fsum.food
  };
}

function render() {
  const months = monthsOf(DATA);
  if (!MONTH || !months.includes(MONTH)) MONTH = months.includes(savedMonth()) ? savedMonth() : (months.includes(thisMonth()) ? thisMonth() : months[0]);
  $('month').innerHTML = months.map(m => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  $('month').value = MONTH;

  const c = compute();
  $('rate').textContent = tk(c.rate, 2);
  $('meals-h').textContent = bn(c.totalMeals);
  $('count').textContent = bn(c.n) + ' জন';

  $('deposit').textContent = tk(c.totalDeposit);
  $('bazaar').textContent = tk(c.totalBazaar);
  $('m-cash').textContent = tk(c.cash);
  $('m-cash').className = c.cash < 0 ? 'neg' : 'pos';

  [['cost', 'f-cost'], ['food', 'f-food']].forEach(([k, id]) => {
    $(id).textContent = tk(c.fsum[k]);
    $(id + '-h').textContent = c.hint(k);
  });
  const rates = Object.values(c.rooms).map(r => r.rate);
  $('f-seat').textContent = tk(c.totalSeat);
  $('f-seat-h').textContent = rates.length ? `রুম ভেদে ${tk(Math.min(...rates))} – ${tk(Math.max(...rates))}` : 'সদস্যের রুম নেই';

  const li = [];
  const dt = s => (s ? `, ${esc(shortDate(s))}` : '');
  const shr = r => `, ${bn(r.who.length)} জনে ভাগ`;
  c.fx.cost.forEach(r => li.push(`<li><span>${esc(r.title)}<small>ফিক্সড খরচ${dt(r.date)}${shr(r)}</small></span><b>${tk(r.amount)}</b></li>`));
  c.fx.food.forEach(r => li.push(`<li><span>${esc(r.title)}<small>ফিক্সড খাবার${dt(r.date)}${shr(r)}</small></span><b>${tk(r.amount)}</b></li>`));
  Object.keys(c.rooms).sort((a, b) => a - b).forEach(k => {
    const r = c.rooms[k];
    li.push(`<li><span>রুম ${bn(k)}<small>সিট ভাড়া, ${bn(r.n)} জন × ${tk(r.rate)}</small></span><b>${tk(r.n * r.rate)}</b></li>`);
  });
  $('f-list').innerHTML = li.join('');
  $('f-dues').textContent = tk(c.totalDues);
  $('f-paid').textContent = tk(c.collected);
  $('f-owed').textContent = tk(c.owed);
  $('f-cash').textContent = tk(c.fuelCash);
  $('f-cash').className = c.fuelCash < 0 ? 'neg' : 'pos';

  renderTable(c);
  $('msg').hidden = true;
}

function sortRows(arr) {
  const { key, dir } = SORT;
  return [...arr].sort((a, b) => {
    const va = a[key] ?? '', vb = b[key] ?? '';
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    return String(va).localeCompare(String(vb), 'bn', { numeric: true }) * dir;
  });
}

function renderTable(c) {
  const q = $('q').value.trim().toLowerCase(), meal = TAB === 'meal';
  $('led-note').textContent = meal
    ? 'মিল ম্যানেজারের হিসাব (MealDeposits, Bazaar ও Meals শিট অনুযায়ী): কলামের নামে ক্লিক করে সাজান।'
    : 'জ্বালানী ম্যানেজারের হিসাব (FuelDeposits, FuelExpense ও সিট ভাড়া অনুযায়ী): কলামের নামে ক্লিক করে সাজান।';

  const cols = meal
    ? [['name', 'সদস্য'], ['dep', 'জমা'], ['meals', 'মিল'], ['cost', 'মিল খরচ'], ['bal', 'ব্যালেন্স']]
    : [['name', 'সদস্য'], ['fixed', 'ফিক্সড'], ['seat', 'সিট ভাড়া'], ['due', 'মোট দেয়'], ['paid', 'জমা দিয়েছেন'], ['rest', 'বকেয়া']];

  const arrow = k => SORT.key === k ? (SORT.dir === 1 ? ' ↑' : ' ↓') : ' ↕';
  $('tbl').tHead.innerHTML = '<tr>' + cols.map(([k, h], i) =>
    `<th data-sort="${k}" class="sortable${i ? ' r' : ''}">${h}${arrow(k)}</th>`
  ).join('') + '</tr>';

  // মোবাইল ভিউয়ের জন্য সর্টিং পিল বার
  let sbar = $('dash-sort-bar');
  if (!sbar) {
    sbar = document.createElement('div');
    sbar.id = 'dash-sort-bar';
    sbar.className = 'sort-bar';
    $('led-note').after(sbar);
    sbar.addEventListener('click', e => {
      const b = e.target.closest('[data-sort]');
      if (!b) return;
      toggleSort(b.dataset.sort);
    });
  }
  sbar.innerHTML = '<span>সাজান:</span>' + [['uid', 'UID'], ...cols].map(([k, h]) =>
    `<button type="button" class="sort-pill${SORT.key === k ? ' on' : ''}" data-sort="${k}">${h}${SORT.key === k ? (SORT.dir === 1 ? ' ↑' : ' ↓') : ''}</button>`
  ).join('');

  const src = meal ? c.mealMem : c.fuelMem;
  const filtered = q ? src.filter(m => m.name.toLowerCase().includes(q) || m.uid.toLowerCase().includes(q)) : src;
  const list = sortRows(filtered);

  const cell = (i, v, cls = '') => `<td data-label="${cols[i][1]}" class="r ${cls}">${v}</td>`;
  const who = m => `<td class="who" data-label="${cols[0][1]}"><b>${m.uid ? `<span class="uid-tag">${esc(m.uid)}</span>` : ''}${esc(m.name)}</b>${m.status === 'Left' ? '<small>মেস ছেড়েছেন</small>' : m.room ? `<small>রুম ${bn(m.room)}</small>` : ''}</td>`;
  const balTxt = b => (b >= 0 ? `+ ${tk(b)} পাবে` : `− ${tk(-b)} দেবে`);
  const restTxt = r => (r > 0 ? [tk(r) + ' বাকি', 'neg'] : r === 0 ? ['পরিশোধিত', 'pos'] : [tk(-r) + ' অগ্রিম', 'pos']);

  let rows;
  if (!src.length) rows = `<tr><td class="empty" colspan="${cols.length}">এই মাসে কোনো সদস্যের তথ্য নেই।</td></tr>`;
  else if (!list.length) rows = `<tr><td class="empty" colspan="${cols.length}">এই নামে বা UID-তে কেউ নেই।</td></tr>`;
  else {
    rows = list.map(m => '<tr>' + who(m) + (meal
      ? cell(1, tk(m.dep)) + cell(2, bn(m.meals)) + cell(3, tk(m.cost)) + cell(4, balTxt(m.bal), m.bal >= 0 ? 'pos' : 'neg')
      : cell(1, tk(m.fixed)) + cell(2, tk(m.seat)) + cell(3, tk(m.due), 'strong') + cell(4, tk(m.paid)) + cell(5, ...restTxt(m.rest))) + '</tr>').join('');
    if (!q) {
      const tot = k => src.reduce((s, m) => s + m[k], 0);
      rows += `<tr class="total"><td class="who" data-label="${cols[0][1]}"><b>মোট</b></td>` + (meal
        ? cell(1, tk(c.totalDeposit)) + cell(2, bn(c.totalMeals)) + cell(3, tk(c.totalBazaar)) + cell(4, balTxt(Math.round(c.cash)), c.cash >= 0 ? 'pos' : 'neg')
        : cell(1, tk(tot('fixed'))) + cell(2, tk(c.totalSeat)) + cell(3, tk(c.totalDues), 'strong') + cell(4, tk(c.collected)) + cell(5, tk(c.owed) + ' বাকি', 'neg')) + '</tr>';
    }
  }
  $('tbl').tBodies[0].innerHTML = rows;
}

function toggleSort(key) {
  if (SORT.key === key) SORT.dir *= -1;
  else { SORT.key = key; SORT.dir = (key === 'name' || key === 'uid') ? 1 : -1; }
  if (DATA) renderTable(compute());
}

$('tbl').tHead.addEventListener('click', e => {
  const th = e.target.closest('[data-sort]');
  if (th) toggleSort(th.dataset.sort);
});

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !DATA) { try { DATA = normalizeData(JSON.parse(cached).data); render(); } catch (e) { } }
  if (!DATA) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ হিসাব লোড হচ্ছে…'; }
  $('sync').textContent = 'হালনাগাদ হচ্ছে…';
  try {
    const raw = await (await fetch(CONFIG.SCRIPT_URL)).json();
    DATA = normalizeData(raw);
    try { localStorage.setItem(CACHE, JSON.stringify({ data: raw, time: Date.now() })); } catch (e) { }
    render();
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

document.querySelectorAll('.seg [role=tab]').forEach(b => b.addEventListener('click', () => {
  TAB = b.dataset.tab;
  document.querySelectorAll('.seg [role=tab]').forEach(x => x.setAttribute('aria-selected', x === b));
  if (DATA) renderTable(compute());
}));
$('month').addEventListener('change', e => { MONTH = e.target.value; saveMonth(MONTH); if (DATA) render(); });
$('q').addEventListener('input', () => DATA && renderTable(compute()));
$('refresh').addEventListener('click', load);
document.addEventListener('visibilitychange', () => { if (!document.hidden && DATA) load(); });
document.addEventListener('DOMContentLoaded', load);
