const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = (n, d = 0) => Number(n || 0).toLocaleString('bn-BD', { minimumFractionDigits: d, maximumFractionDigits: d });
const tk = (n, d = 0) => (n < 0 ? '−৳ ' + bn(-n, d) : '৳ ' + bn(n, d));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v2';
let DATA = null, TAB = 'meal', MONTH = '';

function compute() {
  const d = DATA, v2 = d.version >= 2;
  const all = (d.members || []).filter(m => m[0]).map(m => ({
    name: String(m[0]).trim(), legacyDep: num(m[1]), room: num(m[3]) || null, status: m[8] || 'Active', join: m[9] || '', leave: m[10] || ''
  }));
  const inM = s => ymOf(s) === MONTH;
  const sumBy = (rows, ki, vi) => rows.reduce((o, r) => ((o[r[ki]] = (o[r[ki]] || 0) + num(r[vi])), o), {});
  const sum = (rows, i) => rows.reduce((s, r) => s + num(r[i]), 0);

  // ===== মিল ম্যানেজার =====
  const bazaar = (d.bazaar || []).filter(r => inM(r[0])), meals = (d.meals || []).filter(r => inM(r[0]));
  const mm = sumBy(meals, 1, 2);
  const dep = v2 ? sumBy((d.deposits || []).filter(r => inM(r[0])), 1, 2) : Object.fromEntries(all.map(m => [m.name, m.legacyDep]));
  const totalBazaar = sum(bazaar, 3), totalMeals = sum(meals, 2);
  const rate = totalMeals > 0 ? totalBazaar / totalMeals : 0;
  const mealMem = all.filter(m => activeIn(m, MONTH) || mm[m.name] || dep[m.name]).map(m => {
    const meals = mm[m.name] || 0, dp = dep[m.name] || 0, cost = meals * rate;
    return { ...m, dep: dp, meals, cost, bal: Math.round(dp - cost) };
  });
  const totalDeposit = Object.values(dep).reduce((s, v) => s + v, 0);

  // ===== জ্বালানী ম্যানেজার =====
  const fixedRows = (d.fixed || []).filter(r => !r[2] || inM(r[2]));
  const isFood = r => r[3] === 'food' || (!r[3] && /খাবার/.test(r[0]));
  const fx = { cost: fixedRows.filter(r => !isFood(r)), food: fixedRows.filter(isFood) };
  const fsum = { cost: sum(fx.cost, 1), food: sum(fx.food, 1) };
  const fuelMembers = all.filter(m => activeIn(m, MONTH));
  const n = fuelMembers.length, per = t => (n ? t / n : 0);
  const paidBy = sumBy((d.fuelDeposits || []).filter(r => inM(r[0])), 1, 2);
  const fuelMem = fuelMembers.map(m => {
    const fixed = per(fsum.cost) + per(fsum.food), seat = SEAT_RENT[m.room] || 0, due = fixed + seat, paid = paidBy[m.name] || 0;
    return { ...m, fixed, seat, due, paid, rest: Math.round(due - paid) };
  });
  const collected = Object.values(paidBy).reduce((s, v) => s + v, 0);
  const rooms = {};
  fuelMem.forEach(m => { if (m.room) (rooms[m.room] = rooms[m.room] || { n: 0, rate: m.seat }).n++; });
  const totalSeat = fuelMem.reduce((s, m) => s + m.seat, 0);
  const totalDues = fsum.cost + fsum.food + totalSeat;

  return { bazaar: [...bazaar].sort((a, b) => String(a[0]).localeCompare(String(b[0]))), mealMem, fuelMem, n, rate, totalBazaar, totalMeals, totalDeposit, cash: totalDeposit - totalBazaar,
    fx, fsum, per, rooms, totalSeat, totalDues, collected, owed: fuelMem.reduce((s, m) => s + Math.max(0, m.rest), 0),
    fuelCash: collected - fsum.cost - fsum.food };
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

function renderTable(c) {
  const q = $('q').value.trim(), meal = TAB === 'meal';
  $('led-note').textContent = meal
    ? 'মিল ম্যানেজারের হিসাব: জমা থেকে মিল খরচ বাদ দিয়ে ব্যালেন্স।'
    : 'জ্বালানী ম্যানেজারের হিসাব: ফিক্সড খরচ, ফিক্সড খাবার ও রুম অনুযায়ী সিট ভাড়া, সদস্যের জমা বাদে বকেয়া।';
  const heads = meal ? ['সদস্য', 'জমা', 'মিল', 'মিল খরচ', 'ব্যালেন্স'] : ['সদস্য', 'ফিক্সড', 'সিট ভাড়া', 'মোট দেয়', 'জমা দিয়েছেন', 'বকেয়া'];
  $('tbl').tHead.innerHTML = '<tr>' + heads.map((h, i) => `<th${i ? ' class="r"' : ''}>${h}</th>`).join('') + '</tr>';

  const src = meal ? c.mealMem : c.fuelMem;
  const list = q ? src.filter(m => m.name.includes(q)) : src;
  const cell = (i, v, cls = '') => `<td data-label="${heads[i]}" class="r ${cls}">${v}</td>`;
  const who = m => `<td class="who" data-label="${heads[0]}"><b>${esc(m.name)}</b>${m.status === 'Left' ? '<small>মেস ছেড়েছেন</small>' : m.room ? `<small>রুম ${bn(m.room)}</small>` : ''}</td>`;
  const balTxt = b => (b >= 0 ? `+ ${tk(b)} পাবে` : `− ${tk(-b)} দেবে`);
  const restTxt = r => (r > 0 ? [tk(r) + ' বাকি', 'neg'] : r === 0 ? ['পরিশোধিত', 'pos'] : [tk(-r) + ' অগ্রিম', 'pos']);

  let rows;
  if (!src.length) rows = `<tr><td class="empty" colspan="${heads.length}">এই মাসে কোনো সদস্যের তথ্য নেই।</td></tr>`;
  else if (!list.length) rows = `<tr><td class="empty" colspan="${heads.length}">এই নামে কেউ নেই।</td></tr>`;
  else {
    rows = list.map(m => '<tr>' + who(m) + (meal
      ? cell(1, tk(m.dep)) + cell(2, bn(m.meals)) + cell(3, tk(m.cost)) + cell(4, balTxt(m.bal), m.bal >= 0 ? 'pos' : 'neg')
      : cell(1, tk(m.fixed)) + cell(2, tk(m.seat)) + cell(3, tk(m.due), 'strong') + cell(4, tk(m.paid)) + cell(5, ...restTxt(m.rest))) + '</tr>').join('');
    if (!q) {
      const tot = (k) => src.reduce((s, m) => s + m[k], 0);
      rows += `<tr class="total"><td class="who" data-label="${heads[0]}"><b>মোট</b></td>` + (meal
        ? cell(1, tk(c.totalDeposit)) + cell(2, bn(c.totalMeals)) + cell(3, tk(c.totalBazaar)) + cell(4, balTxt(Math.round(c.cash)), c.cash >= 0 ? 'pos' : 'neg')
        : cell(1, tk(tot('fixed'))) + cell(2, tk(c.totalSeat)) + cell(3, tk(c.totalDues), 'strong') + cell(4, tk(c.collected)) + cell(5, tk(c.owed) + ' বাকি', 'neg')) + '</tr>';
    }
  }
  $('tbl').tBodies[0].innerHTML = rows;
}

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !DATA) { try { DATA = JSON.parse(cached).data; render(); } catch (e) { /* ক্যাশ নষ্ট হলে উপেক্ষা */ } }
  if (!DATA) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ হিসাব লোড হচ্ছে…'; }
  $('sync').textContent = 'হালনাগাদ হচ্ছে…';
  try {
    DATA = await (await fetch(CONFIG.SCRIPT_URL)).json();
    try { localStorage.setItem(CACHE, JSON.stringify({ data: DATA, time: Date.now() })); } catch (e) { /* স্টোরেজ ভরা */ }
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
