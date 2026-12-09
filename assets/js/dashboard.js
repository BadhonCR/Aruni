const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = (n, d = 0) => Number(n || 0).toLocaleString('bn-BD', { minimumFractionDigits: d, maximumFractionDigits: d });
const tk = (n, d = 0) => (n < 0 ? '−৳ ' + bn(-n, d) : '৳ ' + bn(n, d));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v2';
let DATA = null, TAB = 'meal';

function compute() {
  const d = DATA;
  const members = (d.members || []).filter(m => m[0]);
  const bazaar = d.bazaar || [], meals = d.meals || [];
  const sum = (rows, i) => rows.reduce((s, r) => s + num(r[i]), 0);

  const totalBazaar = sum(bazaar, 3);
  const totalMeals = sum(meals, 2);
  const rate = totalMeals > 0 ? totalBazaar / totalMeals : 0;

  // জ্বালানী ম্যানেজারের খাত: ফিক্সড খাবার / বাকি সব ফিক্সড খরচ। সিট ভাড়া রুম অনুযায়ী আলাদা হিসাব হয়।
  const fx = { cost: [], food: [] };
  (d.fixed || []).forEach(r => {
    if (!r[0]) return;
    (/খাবার/.test(r[0]) ? fx.food : fx.cost).push(r);
  });
  const n = members.length;
  const fsum = { cost: sum(fx.cost, 1), food: sum(fx.food, 1) };
  const per = t => (n ? t / n : 0);

  const mem = members.map(m => {
    const name = String(m[0]).trim();
    const dep = num(m[1]);
    const mm = meals.filter(r => String(r[1]).trim() === name).reduce((s, r) => s + num(r[2]), 0);
    const cost = mm * rate;
    const room = num(m[3]) || null;
    return { name, room, dep, meals: mm, cost, seat: SEAT_RENT[room] || 0, bal: Math.round(dep - cost) };
  });
  const totalDeposit = mem.reduce((s, m) => s + m.dep, 0);
  const totalSeat = mem.reduce((s, m) => s + m.seat, 0);
  const rooms = {};
  mem.forEach(m => { if (m.room) (rooms[m.room] = rooms[m.room] || { n: 0, rate: m.seat }).n++; });

  let last = null;
  [...bazaar, ...meals].forEach(r => { const t = new Date(r[0]); if (!isNaN(t) && (!last || t > last)) last = t; });

  return { mem, n, fx, fsum, per, totalBazaar, totalMeals, totalDeposit, totalSeat, rooms, rate, cash: totalDeposit - totalBazaar, last: last || new Date() };
}

function render() {
  const c = compute();
  $('month').textContent = c.last.toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' });
  $('rate').textContent = tk(c.rate, 2);
  $('meals-h').textContent = bn(c.totalMeals);
  $('count').textContent = bn(c.n) + ' জন';

  $('deposit').textContent = tk(c.totalDeposit);
  $('bazaar').textContent = tk(c.totalBazaar);
  $('m-cash').textContent = tk(c.cash);
  $('m-cash').className = c.cash < 0 ? 'neg' : 'pos';

  [['cost', 'f-cost'], ['food', 'f-food']].forEach(([k, id]) => {
    $(id).textContent = tk(c.fsum[k]);
    $(id + '-h').textContent = c.fx[k].length ? 'জনপ্রতি ' + tk(c.per(c.fsum[k])) : 'এখনো যোগ হয়নি';
  });
  const rates = Object.values(c.rooms).map(r => r.rate);
  $('f-seat').textContent = tk(c.totalSeat);
  $('f-seat-h').textContent = rates.length ? `রুম ভেদে ${tk(Math.min(...rates))} – ${tk(Math.max(...rates))}` : 'রুমের তথ্য নেই';
  const tag = { cost: 'ফিক্সড খরচ', food: 'ফিক্সড খাবার' };
  const li = [];
  Object.keys(c.fx).forEach(k => c.fx[k].forEach(r => li.push(`<li><span>${esc(r[0])}<small>${tag[k]}</small></span><b>${tk(num(r[1]))}</b></li>`)));
  Object.keys(c.rooms).sort((a, b) => a - b).forEach(k => {
    const r = c.rooms[k];
    li.push(`<li><span>রুম ${bn(k)}<small>সিট ভাড়া, ${bn(r.n)} জন × ${tk(r.rate)}</small></span><b>${tk(r.n * r.rate)}</b></li>`);
  });
  $('f-dues').textContent = tk(c.fsum.cost + c.fsum.food + c.totalSeat);
  $('f-list').innerHTML = li.join('');

  renderTable(c);
  $('msg').hidden = true;
}

function renderTable(c) {
  const q = $('q').value.trim();
  const meal = TAB === 'meal';
  $('led-note').textContent = meal
    ? 'জমা থেকে মিল খরচ বাদ দিয়ে ব্যালেন্স। ফিক্সড খরচ এখানে ধরা হয়নি।'
    : 'ফিক্সড খরচ ও ফিক্সড খাবার সবার সমান ভাগ। সিট ভাড়া রুম অনুযায়ী। এগুলো জ্বালানী ম্যানেজারকে দিতে হবে।';

  const heads = meal ? ['সদস্য', 'জমা', 'মিল', 'মিল খরচ', 'ব্যালেন্স'] : ['সদস্য', 'ফিক্সড খরচ', 'ফিক্সড খাবার', 'সিট ভাড়া', 'মোট দেয়'];
  $('tbl').tHead.innerHTML = '<tr>' + heads.map((h, i) => `<th${i ? ' class="r"' : ''}>${h}</th>`).join('') + '</tr>';

  const list = q ? c.mem.filter(m => m.name.includes(q)) : c.mem;
  const cell = (i, v, cls = '') => `<td data-label="${heads[i]}" class="r ${cls}">${v}</td>`;
  const who = m => `<td class="who" data-label="${heads[0]}"><b>${esc(m.name)}</b>${m.room ? `<small>রুম ${bn(m.room)}</small>` : ''}</td>`;
  const balTxt = b => (b >= 0 ? `+ ${tk(b)} পাবে` : `− ${tk(-b)} দেবে`);
  const fPer = k => c.per(c.fsum[k]);
  const fTot = m => fPer('cost') + fPer('food') + m.seat;

  let rows;
  if (!c.mem.length) rows = '<tr><td class="empty" colspan="5">কোনো সদস্যের তথ্য পাওয়া যায়নি।</td></tr>';
  else if (!list.length) rows = '<tr><td class="empty" colspan="5">এই নামে কেউ নেই।</td></tr>';
  else {
    rows = list.map(m => '<tr>' + who(m) + (meal
      ? cell(1, tk(m.dep)) + cell(2, bn(m.meals)) + cell(3, tk(m.cost)) + cell(4, balTxt(m.bal), m.bal >= 0 ? 'pos' : 'neg')
      : cell(1, tk(fPer('cost'))) + cell(2, tk(fPer('food'))) + cell(3, tk(m.seat)) + cell(4, tk(fTot(m)), 'strong')) + '</tr>').join('');
    if (!q) {
      rows += '<tr class="total"><td class="who" data-label="' + heads[0] + '"><b>মোট</b></td>' + (meal
        ? cell(1, tk(c.totalDeposit)) + cell(2, bn(c.totalMeals)) + cell(3, tk(c.totalBazaar)) + cell(4, balTxt(Math.round(c.cash)), c.cash >= 0 ? 'pos' : 'neg')
        : cell(1, tk(c.fsum.cost)) + cell(2, tk(c.fsum.food)) + cell(3, tk(c.totalSeat)) + cell(4, tk(c.fsum.cost + c.fsum.food + c.totalSeat), 'strong')) + '</tr>';
    }
  }
  $('tbl').tBodies[0].innerHTML = rows;
}

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !DATA) {
    try { DATA = JSON.parse(cached).data; render(); } catch (e) { /* ক্যাশ নষ্ট হলে উপেক্ষা */ }
  }
  if (!DATA) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ হিসাব লোড হচ্ছে…'; }
  $('sync').textContent = 'হালনাগাদ হচ্ছে…';
  try {
    const res = await fetch(CONFIG.SCRIPT_URL);
    DATA = await res.json();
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
  document.querySelector('.seg').dataset.on = TAB;
  if (DATA) renderTable(compute());
}));
$('q').addEventListener('input', () => DATA && renderTable(compute()));
$('refresh').addEventListener('click', load);
document.addEventListener('visibilitychange', () => { if (!document.hidden && DATA) load(); });
document.addEventListener('DOMContentLoaded', load);
