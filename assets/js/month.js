// মাসভিত্তিক হিসাবের সহায়ক (সব পেজে ব্যবহারযোগ্য)
// সব তারিখ বাংলাদেশের সময়ে (ফোনের টাইমজোন যা-ই হোক)
const TZ = 'Asia/Dhaka';
const ymdBD = d => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const pad2 = n => String(n).padStart(2, '0');
// 'yyyy-MM-dd' হলে সরাসরি মাস, নইলে (পুরনো ISO তারিখ) স্থানীয় সময়ে
function ymOf(s) {
  s = String(s || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.slice(0, 7);
  const d = new Date(s);
  return isNaN(d) ? '' : ymdBD(d).slice(0, 7);
}
const thisMonth = () => ymdBD(new Date()).slice(0, 7);
const monthLabel = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' }); };
// ডেটায় যত মাসের তথ্য আছে + চলতি মাস, নতুন মাস আগে
function monthsOf(d) {
  const set = new Set([thisMonth()]);
  // d = normalizeData() এর ফল (data.js)
  ['bazaar', 'meals', 'mealDeposits', 'fuelDeposits', 'fuelExpense', 'cook', 'extra'].forEach(k => (d[k] || []).forEach(r => { const m = ymOf(r.date); if (m) set.add(m); }));
  return [...set].sort().reverse();
}
const savedMonth = () => { try { return localStorage.getItem('aruni_month') || ''; } catch (e) { return ''; } };
const saveMonth = m => { try { localStorage.setItem('aruni_month', m); } catch (e) { /* উপেক্ষা */ } };
// সদস্য ওই মাসে সক্রিয় কিনা: জয়েনের মাস থেকে শুরু, ছাড়ার মাস পর্যন্ত (পরের মাস থেকে ফিক্সড ও সিট ভাড়া নেই)
const activeIn = (m, M) => (!m.join || ymOf(m.join) <= M) && (!m.leave || M <= ymOf(m.leave));
