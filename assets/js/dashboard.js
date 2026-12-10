const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = (n, d = 0) => Number(n || 0).toLocaleString('bn-BD', { minimumFractionDigits: d, maximumFractionDigits: d });
const tk = (n, d = 0) => (n < 0 ? '−৳ ' + bn(-n, d) : '৳ ' + bn(n, d));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v3';
let DATA = null, TAB = 'meal', MONTH = '', SORT = { key: 'uid', dir: 1 };

function compute() {
  const d = DATA, v2 = d.version >= 2;
  // Members কলাম: [0:UID, 1:Name, 2:Phone, 3:Room, 4:Inst, 5:Addr, 6:FB, 7:Photo, 8:Status, 9:Join, 10:Leave]
  const all = (d.members || []).filter(m => m[1]).map(m => ({
    uid: String(m[0] || '').trim(),
    name: String(m[1]).trim(),
    phone: m[2] ? String(m[2]).trim() : '',
    room: num(m[3]) || null,
    inst: m[4] || '',
    address: m[5] || '',
    fb: m[6] ? String(m[6]).trim() : '',
    photo: m[7] || '',
    status: m[8] || 'Active',
    join: m[9] || '',
    leave: m[10] || ''
  }));

  const nameToUid = Object.fromEntries(all.map(m => [m.name, m.uid]));
  const keyOf = (uid, name) => String(uid || '').trim() || nameToUid[String(name || '').trim()] || String(name || '').trim();

  const inM = s => ymOf(s) === MONTH;
  const inMOrNoDate = s => !String(s || '').trim() || ymOf(s) === MONTH;
  const sumByKey = (rows, ui, ni, vi) => rows.reduce((o, r) => {
    const k = keyOf(r[ui], r[ni]);
    o[k] = (o[k] || 0) + num(r[vi]);
    return o;
  }, {});
  const sum = (rows, i) => rows.reduce((s, r) => s + num(r[i]), 0);

  // ===== মিল ম্যানেজার =====
  // Bazaar: [0:Date, 1:UID, 2:Shopper, 3:Items, 4:Amount] | Meals: [0:Date, 1:UID, 2:Name, 3:Count] | Deposits: [0:Date, 1:UID, 2:Name, 3:Amount]
  const bazaar = (d.bazaar || []).filter(r => inM(r[0]));
  const meals = (d.meals || []).filter(r => inM(r[0]));
  const mm = sumByKey(meals, 1, 2, 3);

  const rawDeposits = d.deposits || d.Deposits || [];
  const hasDatedDeposits = rawDeposits.some(r => String(r[0] || '').trim() !== '');
  const filteredDeposits = hasDatedDeposits ? rawDeposits.filter(r => inM(r[0])) : rawDeposits;
  const dep = sumByKey(filteredDeposits, 1, 2, 3);

  const totalBazaar = sum(bazaar, 4), totalMeals = sum(meals, 3);
  const rate = totalMeals > 0 ? totalBazaar / totalMeals : 0;
  const mealMem = all.filter(m => {
    const k = m.uid || m.name;
    return activeIn(m, MONTH) || mm[k] || dep[k];
  }).map(m => {
    const k = m.uid || m.name;
    const mc = mm[k] || 0, dp = dep[k] || 0, cost = mc * rate;
    return { ...m, dep: dp, meals: mc, cost, bal: Math.round(dp - cost) };
  });
  const totalDeposit = Object.values(dep).reduce((s, v) => s + v, 0);

  // ===== জ্বালানী ম্যানেজার =====
  const fixedRows = (d.fixed || []).filter(r => inMOrNoDate(r[2]));
  const isFood = r => r[3] === 'food' || (!r[3] && /খাবার/.test(r[0]));
  const fx = { cost: fixedRows.filter(r => !isFood(r)), food: fixedRows.filter(isFood) };
  const fsum = { cost: sum(fx.cost, 1), food: sum(fx.food, 1) };
  const fuelMembers = all.filter(m => activeIn(m, MONTH));
  const n = fuelMembers.length, per = t => (n ? t / n : 0);
  const rawFuelDeps = d.fuelDeposits || d.FuelDeposits || [];
  const paidBy = sumByKey(rawFuelDeps.filter(r => inM(r[0])), 1, 2, 3);

  const fuelMem = fuelMembers.map(m => {
    const k = m.uid || m.name;
    const fixed = per(fsum.cost) + per(fsum.food), seat = SEAT_RENT[m.room] || 0, due = fixed + seat, paid = paidBy[k] || 0;
    return { ...m, fixed, seat, due, paid, rest: Math.round(due - paid) };
  });
  const collected = Object.values(paidBy).reduce((s, v) => s + v, 0);
  const rooms = {};
  fuelMem.forEach(m => { if (m.room) (rooms[m.room] = rooms[m.room] || { n: 0, rate: m.seat }).n++; });
  const totalSeat = fuelMem.reduce((s, m) => s + m.seat, 0);
  const totalDues = fsum.cost + fsum.food + totalSeat;

  const normBazaar = bazaar.map(r => [r[0], r[2], r[3], r[4]]);

  return {
    bazaar: normBazaar.sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    mealMem, fuelMem, n, rate, totalBazaar, totalMeals, totalDeposit, cash: totalDeposit - totalBazaar,
    fx, fsum, per, rooms, totalSeat, totalDues, collected,
    owed: fuelMem.reduce((s, m) => s + Math.max(0, m.rest), 0),
    fuelCash: collected - fsum.cost - fsum.food
  };
}

  // report.js এর সামঞ্জস্যতার জন্য bazaar অ্যারে স্বাভাবিক রাখা
  const normBazaar = bazaar.map(r => [r[0], r[2], r[3], r[4]]);

  return {
    bazaar: normBazaar.sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    mealMem, fuelMem, n, rate, totalBazaar, totalMeals, totalDeposit, cash: totalDeposit - totalBazaar,
    fx, fsum, per, rooms, totalSeat, totalDues, collected,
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
    $(id + '-h').textContent = c.fx[k].length ? 'জনপ্রতি ' + tk(c.per(c.fsum[k])) : 'এই মাসে যোগ হয়নি';
  });
  const rates = Object.values(c.rooms).map(r => r.rate);
  $('f-seat').textContent = tk(c.totalSeat);
  $('f-seat-h').textContent = rates.length ? `রুম ভেদে ${tk(Math.min(...rates))} – ${tk(Math.max(...rates))}` : 'সদস্যের রুম নেই';

  const li = [];
  const dt = s => (s ? `, ${esc(s)}` : '');
  c.fx.cost.forEach(r => li.push(`<li><span>${esc(r[0])}<small>ফিক্সড খরচ${dt(r[2])}</small></span><b>${tk(num(r[1]))}</b></li>`));
  c.fx.food.forEach(r => li.push(`<li><span>${esc(r[0])}<small>ফিক্সড খাবার${dt(r[2])}</small></span><b>${tk(num(r[1]))}</b></li>`));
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
    ? 'মিল ম্যানেজারের হিসাব: কলামের নামে ক্লিক করে ছোট-বড় বা বর্ণক্রমে সাজান।'
    : 'জ্বালানী ম্যানেজারের হিসাব: কলামের নামে ক্লিক করে ছোট-বড় বা বর্ণক্রমে সাজান।';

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
  if (cached && !DATA) { try { DATA = JSON.parse(cached).data; render(); } catch (e) { } }
  if (!DATA) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ হিসাব লোড হচ্ছে…'; }
  $('sync').textContent = 'হালনাগাদ হচ্ছে…';
  try {
    DATA = await (await fetch(CONFIG.SCRIPT_URL)).json();
    try { localStorage.setItem(CACHE, JSON.stringify({ data: DATA, time: Date.now() })); } catch (e) { }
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
