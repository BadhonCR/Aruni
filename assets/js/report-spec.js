/* রিপোর্টের কাঠামো (spec) তৈরি: reports.html ও ড্যাশবোর্ড দুই জায়গাতেই ব্যবহৃত। হিসাব calcMonth()/calcExtra() থেকে, তাই ড্যাশবোর্ডের সঙ্গে মিলবে */
// রিপোর্টের ক্রম: ক–ঞ (reports.html-এর ড্রপডাউনেও এই ক্রমেই দেখায়)
const REPORTS = [
  ['daily', 'তারিখ অনুযায়ী মাসিক মিল'],                      // ক
  ['meal', 'মিল, জমা, খরচ ও ব্যালেন্স'],                      // খ
  ['bazaar', 'বাজারের তথ্য'],                                  // গ
  ['cook', 'রান্নার সারাংশ'],                                  // ঘ
  ['fuel', 'জ্বালানী জমা, খরচ, ব্যালেন্স ও সিট ভাড়া'],        // ঙ
  ['fexp', 'জ্বালানী খরচের বিবরণ'],                            // চ
  ['extraM', 'বাড়তি রান্নার সদস্যভিত্তিক হিসাব'],               // ছ
  ['extraD', 'বাড়তি রান্নার বিবরণ'],                           // জ
  ['dev', 'উন্নয়ন তহবিল'],                                    // ঝ
  ['all', 'মাসের সকল রিপোর্ট']                                 // ঞ (ক–ঝ একসাথে, এক ফাইলে)
];
// 'মাসের সকল রিপোর্ট'-এ যে রিপোর্টগুলো পরপর বসে
const ALL_TYPES = REPORTS.map(r => r[0]).filter(k => k !== 'all');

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
  const fuel = type === 'fuel' || type === 'fexp', role = fuel ? 'জ্বালানী ম্যানেজার' : 'মিল ম্যানেজার';
  const names = D.managers.filter(r => r.month === M && /fuel/i.test(r.type) === fuel).map(r => memName(r.uid) || r.name).join(', ');
  const line = `${role}: ${names || 'নির্ধারিত নেই'}`;
  spec.note = spec.note ? line + '   |   ' + spec.note : line;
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
  if (type === 'fuel') {   // জ্বালানী জমা, খরচ, ব্যালেন্স ও সিট ভাড়া
    const act = ppl.filter(p => p.active), rentAll = total(act, p => p.rentAmt), rentPaid = total(act.filter(p => p.rent), p => p.rentAmt);
    return { title, period, stats: [...fuelStats, ['সিট ভাড়া (মোট)', tk(rentAll)], ['ভাড়া আদায়', tk(rentPaid), 'pos'], ['ভাড়া বাকি', tk(rentAll - rentPaid), rentAll - rentPaid ? 'neg' : '']],
      sections: [fuelTable('সদস্যভিত্তিক হিসাব ও সিট ভাড়া', true)], note: 'ব্যালেন্স ঋণাত্মক (−) হলে বাকি আছে। সিট ভাড়ার জমা জ্বালানী ব্যালেন্সে ধরা হয়নি, ভাড়ার অবস্থা আলাদা (Paid/Due)।' };
  }
  if (type === 'bazaar') return { title, period, stats: [['মোট বাজার', tk(c.totalBazaar)], ['বাজারের সংখ্যা', bn(bazaar.length) + 'টি'], ['মিল রেট', rateText]], sections: [bazaarTable()] };
  if (type === 'cook') {   // রাধুনি দিদির রান্নার সারাংশ (CookRecords)
    const rows = D.cook.filter(r => ymOf(r.date) === M).sort(byDate);
    const SL = [['morning', 'সকাল'], ['noon', 'দুপুর'], ['night', 'রাত']];
    const done = k => rows.filter(r => r[k]).length, cooked = total(SL, ([k]) => done(k)), slots = rows.length * 3, missed = slots - cooked;
    const wd = d => new Date(d + 'T00:00:00Z').toLocaleDateString('bn-BD', { timeZone: 'UTC', weekday: 'long' });
    const mk = v => v ? { v: 'হয়েছে', c: 'pos' } : { v: 'হয়নি', c: 'neg' };
    return { title, period, note: 'রান্না হয়েছে = সেই বেলা রাধুনি দিদি রান্না করেছেন; হয়নি = রান্না হয়নি',
      stats: [['তথ্য সংরক্ষিত দিন', bn(rows.length) + ' দিন'], ['রান্না হয়েছে', bn(cooked) + ' বেলা', 'pos'], ['রান্না হয়নি', bn(missed) + ' বেলা', missed ? 'neg' : '']],
      sections: [
        { heading: 'বেলাভিত্তিক সারাংশ', cols: [C('বেলা', 28, 'left'), C('রান্না হয়েছে', 22), C('রান্না হয়নি', 22), C('মোট দিন', 18)],
          rows: SL.map(([k, l]) => [l, { v: bn(done(k)) + ' বেলা', c: 'pos' }, { v: bn(rows.length - done(k)) + ' বেলা', c: rows.length - done(k) ? 'neg' : '' }, bn(rows.length) + ' দিন']),
          total: ['মোট', bn(cooked) + ' বেলা', bn(missed) + ' বেলা', bn(rows.length) + ' দিন'] },
        { heading: 'দিনভিত্তিক তালিকা', cols: [C('তারিখ', 15, 'left'), C('বার', 16, 'left'), C('সকাল', 13, 'center'), C('দুপুর', 13, 'center'), C('রাত', 13, 'center'), C('মন্তব্য', 30, 'left', 1)],
          rows: rows.map(r => [fullDate(r.date), wd(r.date), mk(r.morning), mk(r.noon), mk(r.night), r.note || '']) }] };
  }
  if (type === 'extraM' || type === 'extraD') {   // বাড়তি রান্না (মিলের বাইরে রাতের রান্না)
    const x = calcExtra(D, M), ppl = x.people, cnt = x.entries.length, hd = x.totalDep > 0;   // hd: এই মাসে কোনো জমা থাকলে জমা/ব্যালেন্স কলাম আসে
    const whoText = e => e.who.map(w => w.name + (w.guests ? ` (+${bn(w.guests)} গেস্ট)` : '') + (w.ate ? '' : ' (শুধু গেস্ট)')).join(', ');
    const depText = e => e.deps.length ? e.deps.map(d => `${d.name} ${n0(d.amount)}`).join(', ') : '—';
    const note = 'মিলের বাইরে রান্নার খরচ, যারা খেয়েছেন তাদের মধ্যে সমান ভাগে। গেস্টের ভাগ যার গেস্ট তার হিসাবে যুক্ত।';
    const stats = [['মোট খরচ', tk(x.total), 'neg'], ...(hd ? [['মোট জমা', tk(x.totalDep), 'pos']] : []), ['রান্নার সংখ্যা', bn(cnt) + ' বার'], ['অংশগ্রহণকারী', bn(ppl.length) + ' জন']];
    if (type === 'extraM') return { title, period, note, stats,
      sections: [hd ? { heading: 'সদস্যভিত্তিক হিসাব', cols: [C('সদস্য', 26, 'left'), C('খেয়েছেন (বার)', 13), C('গেস্ট মিল', 11), C('মোট ভাগ', 10), C('খরচ (৳)', 14), C('জমা (৳)', 12), C('ব্যালেন্স (৳)', 14)],
          rows: ppl.map(p => [p.name, bn(p.ate), bn(p.guests), bn(p.units), n0(Math.round(p.cost)), n0(Math.round(p.dep)), balCell(p.bal)]),
          total: ['মোট', bn(total(ppl, p => p.ate)), bn(total(ppl, p => p.guests)), bn(total(ppl, p => p.units)), n0(Math.round(x.total)), n0(Math.round(x.totalDep)), n0(Math.round(x.totalDep - x.total))] }
        : { heading: 'সদস্যভিত্তিক হিসাব', cols: [C('সদস্য', 34, 'left'), C('খেয়েছেন (বার)', 17), C('গেস্ট মিল', 15), C('মোট ভাগ', 14), C('খরচ (৳)', 20)],
          rows: ppl.map(p => [p.name, bn(p.ate), bn(p.guests), bn(p.units), n0(Math.round(p.cost))]),
          total: ['মোট', bn(total(ppl, p => p.ate)), bn(total(ppl, p => p.guests)), bn(total(ppl, p => p.units)), n0(Math.round(x.total))] }] };
    return { title, period, note, stats,
      sections: [hd ? { heading: 'রান্নার বিবরণ', cols: [C('তারিখ', 12, 'left'), C('কী রান্না', 15, 'left', 1), C('মোট খরচ', 11), C('ভাগ', 7), C('জনপ্রতি', 10), C('কারা খেয়েছেন', 25, 'left', 1), C('কে কত জমা দিয়েছেন', 20, 'left', 1)],
          rows: x.entries.map(e => [fullDate(e.date), e.title || '—', n0(e.amount), bn(e.units), money(e.unit), whoText(e), depText(e)]),
          total: ['মোট', '', n0(x.total), '', '', '', n0(x.totalDep)] }
        : { heading: 'রান্নার বিবরণ', cols: [C('তারিখ', 13, 'left'), C('কী রান্না', 18, 'left', 1), C('মোট খরচ', 13), C('ভাগ', 8), C('জনপ্রতি', 12), C('কারা খেয়েছেন', 36, 'left', 1)],
          rows: x.entries.map(e => [fullDate(e.date), e.title || '—', n0(e.amount), bn(e.units), money(e.unit), whoText(e)]),
          total: ['মোট', '', n0(x.total), '', '', ''] }] };
  }
  // fexp: জ্বালানী খরচের বিবরণ (ম্যানেজারের নাম ও সই buildSpec যোগ করে)
  const exps = [...c.exps].sort(byDate);
  return { title, period, stats: [...fuelStats, ['খরচের সংখ্যা', bn(exps.length) + 'টি']],
    sections: [{ heading: 'খরচের বিবরণ', cols: [C('তারিখ', 14, 'left'), C('খাত', 24, 'left', 1), C('নোট', 34, 'left', 1), C('ভাগ (জন)', 12), C('টাকা', 14)],
      rows: exps.map(r => [fullDate(r.date), r.title || '—', r.note || '—', bn(r.who.length), n0(r.amount)]), total: ['মোট', '', '', '', n0(c.fuelTotal)] }] };
}
function fullDate(s) { return s ? shortDate(s) : '—'; }

async function loadFonts() {
  if (!document.fonts) return;
  const all = Promise.all([400, 600, 700, 800].map(w => document.fonts.load(RF(14, w), 'অরুণি ০১২৩ ৳ Paid Due')));
  try { await Promise.race([all, new Promise(r => setTimeout(r, 3000))]); } catch (e) { /* সিস্টেম ফন্ট */ }
}
