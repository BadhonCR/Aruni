/* রিপোর্ট পাতা: ৭ ধরনের রিপোর্ট। হিসাব calcMonth() থেকে, তাই ড্যাশবোর্ডের সঙ্গে মিলবে */
const REPORTS = [
  ['daily', 'তারিখ অনুযায়ী মাসিক মিল'], ['meal', 'মিল, জমা, খরচ ও ব্যালেন্স'], ['fuel', 'জ্বালানী জমা, খরচ ও ব্যালেন্স'],
  ['bazaar', 'বাজারের তথ্য'], ['dev', 'উন্নয়ন তহবিল'], ['mm', 'মিল ম্যানেজারের মাসিক রিপোর্ট'], ['fm', 'জ্বালানী ম্যানেজারের মাসিক রিপোর্ট']
];
let RT = 'daily', RM = '', PAGES = [], RUN = 0;

const n0 = v => (v < 0 ? '−' : '') + bn(Math.abs(v));
const n1 = v => Number(v || 0).toLocaleString('bn-BD', { maximumFractionDigits: 1 });
const money = v => Number(v || 0).toLocaleString('bn-BD', { maximumFractionDigits: 2 });
const balCell = v => ({ v: n0(v), c: v < 0 ? 'neg' : 'pos' });
const C = (t, w, a = 'right', wrap) => ({ t, w, a, wrap });
const total = (list, f) => list.reduce((s, r) => s + f(r), 0);
const byDate = (a, b) => (a.date || '').localeCompare(b.date || '');

// ম্যানেজার তালিকা (managers.html) থেকে ওই মাসের ম্যানেজারের নাম
function buildSpec(D, type, M) {
  const spec = baseSpec(D, type, M);
  if (type === 'dev') return spec;
  const fuel = type === 'fuel' || type === 'fm', role = fuel ? 'জ্বালানী ম্যানেজার' : 'মিল ম্যানেজার';
  const names = D.managers.filter(r => r.month === M && /fuel/i.test(r.type) === fuel).map(r => memName(r.uid) || r.name).join(', ');
  const line = `${role}: ${names || 'নির্ধারিত নেই'}`;
  if (type === 'mm' || type === 'fm') spec.note = line;
  else spec.note = spec.note ? line + '   |   ' + spec.note : line;
  if (type !== 'daily') spec.signs = [names ? `${names} (${role})` : role, 'এডমিন'];
  return spec;
}

function baseSpec(D, type, M) {
  const title = REPORTS.find(r => r[0] === type)[1];
  if (type === 'dev') {
    const all = [...D.devFund].sort(byDate), rows = M ? all.filter(r => ymOf(r.date) === M) : all;
    const open = M ? total(all.filter(r => ymOf(r.date) < M), r => r.deposit - r.expense) : 0;
    const dp = total(rows, r => r.deposit), ex = total(rows, r => r.expense); let run = open;
    return { title, period: M ? monthLabel(M) : 'শুরু থেকে আজ পর্যন্ত',
      stats: [...(M ? [['আগের ব্যালেন্স', tk(open)]] : []), ['মোট জমা', tk(dp), 'pos'], ['মোট খরচ', tk(ex), 'neg'], ['বর্তমান ব্যালেন্স', tk(open + dp - ex)]],
      sections: [{ cols: [C('তারিখ', 13, 'left'), C('সদস্য / উৎস', 22, 'left', 1), C('বিবরণ', 27, 'left', 1), C('জমা', 12), C('খরচ', 12), C('ব্যালেন্স', 14)],
        rows: rows.map(r => { run += r.deposit - r.expense; return [fullDate(r.date), r.name || '—', r.note || '—', r.deposit ? n0(r.deposit) : '', r.expense ? n0(r.expense) : '', balCell(run)]; }),
        total: ['মোট', '', '', n0(dp), n0(ex), balCell(open + dp - ex)] }] };
  }

  const c = calcMonth(D, M), period = monthLabel(M), ppl = c.people;
  const managers = t => D.managers.filter(r => r.month === M && /fuel/i.test(r.type) === (t === 'fuel')).map(r => r.name || memName(r.uid)).join(', ') || 'নির্ধারিত নেই';
  const bazaar = D.bazaar.filter(r => ymOf(r.date) === M).sort(byDate);
  const rateText = '৳ ' + bn(c.rate, 2);

  const mealTable = heading => ({ heading, cols: [C('সদস্য', 30, 'left'), C('মিল', 11), C('জমা', 15), C('খরচ', 15), C('ব্যালেন্স', 16)],
    rows: ppl.map(p => [p.name, n1(p.meals), n0(p.mdep), n0(p.mcost), balCell(p.mbal)]),
    total: ['মোট', n1(c.totalMeals), n0(c.totalDeposit), n0(total(ppl, p => p.mcost)), balCell(total(ppl, p => p.mbal))] });
  const fuelTable = (heading, rent) => ({ heading, cols: [C('সদস্য', 30, 'left'), C('জমা', 15), C('খরচ (শেয়ার)', 15), C('ব্যালেন্স', 16), ...(rent ? [C('সিট ভাড়া', 12, 'center')] : [])],
    rows: ppl.map(p => [p.name, n0(p.fdep), n0(p.fshare), balCell(p.fbal), ...(rent ? [!p.active ? '—' : p.rent ? { v: 'Paid', c: 'pos' } : { v: 'Due', c: 'neg' }] : [])]),
    total: ['মোট', n0(c.fuelCollected), n0(total(ppl, p => p.fshare)), balCell(total(ppl, p => p.fbal)), ...(rent ? [bn(ppl.filter(p => p.active && p.rent).length) + ' / ' + bn(ppl.filter(p => p.active).length)] : [])] });
  const bazaarTable = heading => ({ heading, cols: [C('তারিখ', 14, 'left'), C('বাজারকারী', 24, 'left', 1), C('বিবরণ', 46, 'left', 1), C('টাকা', 14)],
    rows: bazaar.map(r => [fullDate(r.date), r.shopper || '—', r.items || '—', n0(r.amount)]), total: ['মোট', '', bn(bazaar.length) + 'টি বাজার', n0(c.totalBazaar)] });
  const mealStats = [['মোট জমা', tk(c.totalDeposit), 'pos'], ['মোট বাজার', tk(c.totalBazaar), 'neg'], ['ক্যাশ', tk(c.cash), c.cash < 0 ? 'neg' : 'pos'], ['মোট মিল', n1(c.totalMeals)], ['মিল রেট', rateText], ['সদস্য', bn(ppl.length) + ' জন']];
  const cash = c.fuelCollected - c.fuelTotal;
  const fuelStats = [['মোট জমা', tk(c.fuelCollected), 'pos'], ['মোট খরচ', tk(c.fuelTotal), 'neg'], ['ক্যাশ', tk(cash), cash < 0 ? 'neg' : 'pos']];

  if (type === 'daily') {
    const [yy, mm] = M.split('-').map(Number), days = Array.from({ length: new Date(yy, mm, 0).getDate() }, (_, i) => M + '-' + pad2(i + 1));
    const cell = {}; D.meals.filter(r => ymOf(r.date) === M).forEach(r => cell[(r.uid || r.name) + '|' + r.date] = r.count);
    const dayTotal = d => total(ppl, p => cell[(p.uid || p.name) + '|' + d] || 0);
    const list = ppl.filter(p => p.active || p.meals);
    return { title, period, landscape: true, note: `মোট মিল: ${n1(c.totalMeals)}   |   সদস্য: ${bn(list.length)} জন`,
      sections: [{ size: 10.5, rowH: 23, cols: [C('সদস্য', 150, 'left'), ...days.map((d, i) => C(bn(i + 1), 27.5, 'center')), C('মোট', 42, 'center')],
        rows: list.map(p => [p.name, ...days.map(d => { const v = cell[(p.uid || p.name) + '|' + d]; return v ? n1(v) : { v: '·', bg: v === 0 ? '#fdecea' : '' }; }), { v: n1(p.meals), c: 'pos' }]),
        total: ['দিনের মোট', ...days.map(d => dayTotal(d) ? n1(dayTotal(d)) : '·'), n1(c.totalMeals)] }] };
  }
  if (type === 'meal') return { title, period, stats: mealStats, sections: [mealTable('সদস্যভিত্তিক হিসাব')], note: 'ব্যালেন্স ধনাত্মক হলে ফেরত পাবেন, ঋণাত্মক (−) হলে দিতে হবে। সব টাকা ৳ এ।' };
  if (type === 'fuel') return { title, period, stats: fuelStats, sections: [fuelTable('সদস্যভিত্তিক হিসাব')], note: 'ব্যালেন্স ঋণাত্মক (−) হলে বাকি আছে। সিট ভাড়ার জমা এখানে ধরা হয়নি।' };
  if (type === 'bazaar') return { title, period, stats: [['মোট বাজার', tk(c.totalBazaar)], ['বাজারের সংখ্যা', bn(bazaar.length) + 'টি'], ['মিল রেট', rateText]], sections: [bazaarTable()] };
  if (type === 'mm') return { title, period, note: 'মিল ম্যানেজার: ' + managers('meal'), stats: mealStats, sections: [mealTable('সদস্যভিত্তিক হিসাব'), bazaarTable('বাজারের বিবরণ')], signs: ['মিল ম্যানেজার', 'এডমিন'] };
  const exps = [...c.exps].sort(byDate);
  return { title, period, note: 'জ্বালানী ম্যানেজার: ' + managers('fuel'), stats: fuelStats,
    sections: [{ heading: 'খরচের বিবরণ', cols: [C('তারিখ', 14, 'left'), C('খাত', 24, 'left', 1), C('নোট', 34, 'left', 1), C('ভাগ (জন)', 12), C('টাকা', 14)],
      rows: exps.map(r => [fullDate(r.date), r.title || '—', r.note || '—', bn(r.who.length), n0(r.amount)]), total: ['মোট', '', '', '', n0(c.fuelTotal)] },
      fuelTable('সদস্যভিত্তিক হিসাব ও সিট ভাড়া', true)], signs: ['জ্বালানী ম্যানেজার', 'এডমিন'] };
}
function fullDate(s) { return s ? shortDate(s) : '—'; }

async function loadFonts() {
  if (!document.fonts) return;
  const all = Promise.all([400, 600, 700, 800].map(w => document.fonts.load(RF(14, w), 'অরুণি ০১২৩ ৳ Paid Due')));
  try { await Promise.race([all, new Promise(r => setTimeout(r, 3000))]); } catch (e) { /* সিস্টেম ফন্ট */ }
}

async function download(kind) {
  if (!PAGES.length) return toast('রিপোর্ট তৈরি হচ্ছে, একটু অপেক্ষা করুন');
  const base = `aruni-${RT}-${RM || 'all'}`;
  if (kind === 'pdf') return saveBlob(await makePdf(PAGES), base + '.pdf');
  const mime = kind === 'jpg' ? 'image/jpeg' : 'image/webp';
  for (let i = 0; i < PAGES.length; i++) {
    const b = await toBlob(PAGES[i], mime);
    if (!b || b.type !== mime) return toast('⚠️ এই ব্রাউজারে WebP হয় না। JPG বা PDF নিন।');
    saveBlob(b, `${base}${PAGES.length > 1 ? '-' + (i + 1) : ''}.${kind}`);
    await new Promise(r => setTimeout(r, 400));
  }
}

start({ nav: 'more', back: true, title: 'রিপোর্ট', sub: 'রিপোর্ট বাছুন, দেখে ডাউনলোড করুন', render: async function render(D) {
  const months = [...new Set([...monthsOf(D), ...D.devFund.map(r => ymOf(r.date)).filter(Boolean)])].sort().reverse();
  if (RT !== 'dev' && !RM) RM = MONTH;
  if (RM && !months.includes(RM)) RM = MONTH;
  const run = ++RUN; PAGES = [];
  $('app').innerHTML = `<label for="rt">রিপোর্টের ধরন</label><select id="rt">${REPORTS.map(([k, l]) => `<option value="${k}"${k === RT ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <label for="rm">মাস</label><select id="rm">${RT === 'dev' ? '<option value="">সব সময়</option>' : ''}${months.map(m => `<option value="${m}"${m === RM ? ' selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>
    <div class="dl" style="margin-top:12px"><button class="btn" data-k="pdf">PDF</button><button class="btn" data-k="jpg">JPG</button><button class="btn" data-k="webp">WebP</button></div>
    <div class="pages" id="pages"><div class="msg">⏳ রিপোর্ট তৈরি হচ্ছে…</div></div>`;
  $('rt').onchange = e => { RT = e.target.value; render(D); };
  $('rm').onchange = e => { RM = e.target.value; render(D); };
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = () => download(b.dataset.k));
  await loadFonts();
  if (run !== RUN) return;
  PAGES = drawReport(buildSpec(D, RT, RM));
  $('pages').replaceChildren(...PAGES);
} });
