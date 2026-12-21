// ডেটা স্তর: Apps Script থেকে আসা কাঁচা JSON → সব পেজের জন্য একই ধরনের অবজেক্ট।
// শিটের কলাম নম্বর নয়, কলামের নাম (Date, UID, Amount…) ধরে পড়া হয়, তাই কলামের ক্রম বদলালে পেজ ভাঙবে না।
// কাঁচা ডেটা: { members, mealDeposits, bazaar, meals, fuelDeposits, fuelExpense } (প্রতিটি সারি { কলামের নাম: মান })
// শিট ↔ কী: Members, MealDeposits, Bazaar, Meals, FuelDeposits, FuelExpense

const NFC = s => String(s ?? '').normalize('NFC').trim();
// নামের তুলনার চাবি: বাংলা স্বরচিহ্ন ভুলে দুবার টাইপ হলে (যেমন 'সুুজন') একটি ধরা হয়
const nkey = s => NFC(s).replace(/([\u09BE-\u09CC])\1+/g, '$1');
const pad0 = n => String(n).padStart(2, '0');

// যেকোনো তারিখ (yyyy-MM-dd বা ISO) → 'yyyy-MM-dd', না বুঝলে ''
function toYmd(v) {
  if (v === null || v === undefined || v === '') return '';
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  return isNaN(d) ? '' : ymdBD(d);
}

// কলামের নাম ধরে মান আনে (বড়/ছোট হাত ও বাড়তি ফাঁকা উপেক্ষা করে)
function fld(r, key) {
  if (key in r) return r[key];
  const lk = key.toLowerCase();
  for (const k in r) if (k.trim().toLowerCase() === lk) return r[k];
  return '';
}

const SHEET_KEYS = ['members', 'mealDeposits', 'bazaar', 'meals', 'fuelDeposits', 'fuelExpense'];

function normalizeData(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('সার্ভার থেকে ডেটা আসেনি');
  const rows = k => (Array.isArray(raw[k]) ? raw[k] : []);
  const missing = SHEET_KEYS.filter(k => !Array.isArray(raw[k]));
  if (SHEET_KEYS.some(k => rows(k).some(r => Array.isArray(r))))
    throw new Error('Apps Script পুরনো ফরম্যাটে ডেটা পাঠাচ্ছে। নতুন Code.gs ডিপ্লয় করুন।');
  const n = v => parseFloat(v) || 0;

  const members = rows('members').filter(r => NFC(fld(r, 'Name'))).map(r => ({
    uid: NFC(fld(r, 'UID')),
    name: NFC(fld(r, 'Name')),
    phone: NFC(fld(r, 'Phone')),
    room: n(fld(r, 'Room')) || null,
    inst: NFC(fld(r, 'Profession') || fld(r, 'Institution')),
    lastSeen: NFC(fld(r, 'LastSeen')),
    address: NFC(fld(r, 'Address')),
    fb: NFC(fld(r, 'Facebook')),
    photo: NFC(fld(r, 'Photo')),
    status: /^left$/i.test(NFC(fld(r, 'Status'))) ? 'Left' : 'Active',
    join: toYmd(fld(r, 'JoinDate')),
    leave: toYmd(fld(r, 'LeaveDate')),
    admin: /^admin$/i.test(NFC(fld(r, 'Role'))),
    pMeal: /^yes$/i.test(NFC(fld(r, 'PermMeal'))),
    pFuel: /^yes$/i.test(NFC(fld(r, 'PermFuel'))),
    pDev: /^yes$/i.test(NFC(fld(r, 'PermDev'))),
    pRent: /^yes$/i.test(NFC(fld(r, 'PermRent'))), pExtra: /^yes$/i.test(NFC(fld(r, 'PermExtra')))
  }));

  // UID ফাঁকা থাকলে নাম মিলিয়ে UID বসানো (Bazaar ও Meals শিটে UID খালি থাকলেও হিসাব মিলবে)
  const byName = {};
  members.forEach(m => { if (m.uid) byName[nkey(m.name)] = m.uid; });
  const nameOfUid = Object.fromEntries(members.map(m => [m.uid, m.name]));
  const who = (r, nameKey) => {
    const name = NFC(fld(r, nameKey));
    const uid = NFC(fld(r, 'UID')) || byName[nkey(name)] || '';
    return { uid, name: name || nameOfUid[uid] || '' };
  };

  const mealDeposits = rows('mealDeposits').map(r => ({ date: toYmd(fld(r, 'Date')), ...who(r, 'MemberName'), amount: n(fld(r, 'Amount')), _r: r }))
    .filter(r => r.amount && (r.uid || r.name));

  const bazaar = rows('bazaar').map(r => {
    const w = who(r, 'Shopper');
    return { date: toYmd(fld(r, 'Date')), uid: w.uid, shopper: w.name, items: NFC(fld(r, 'Items')), amount: n(fld(r, 'Amount')), _r: r };
  }).filter(r => r.date || r.amount);

  // একই তারিখে একই সদস্যের একাধিক সারি থাকলে (UID ফাঁকা পুরনো সারি + UID সহ নতুন সারি) শেষেরটিই ধরা হয়,
  // কারণ মিল সেভ করলে সেই তারিখের সব সারি নতুন করে লেখা হয়। তাই দ্বিগুণ গোনা হয় না।
  const mealRows = rows('meals').map(r => ({ date: toYmd(fld(r, 'Date')), ...who(r, 'MemberName'), count: n(fld(r, 'MealCount')) }))
    .filter(r => r.date && (r.uid || r.name));
  const mealMap = new Map();
  mealRows.forEach(r => mealMap.set(r.date + '|' + (r.uid || nkey(r.name)), r));
  const meals = [...mealMap.values()];
  const dupMeals = mealRows.length - meals.length;

  const fuelDeposits = rows('fuelDeposits').map(r => ({ date: toYmd(fld(r, 'Date')), ...who(r, 'MemberName'), amount: n(fld(r, 'Amount')), note: NFC(fld(r, 'Note')), _r: r }))
    .filter(r => r.amount && (r.uid || r.name));

  // ApplicableMembers: কমা/স্পেস/সেমিকোলন/নতুন লাইন দিয়ে আলাদা করা UID তালিকা। ফাঁকা মানে ওই মাসের সব সক্রিয় সদস্য।
  const fuelExpense = rows('fuelExpense').map(r => ({
    date: toYmd(fld(r, 'Date')),
    title: NFC(fld(r, 'Title')),
    note: NFC(fld(r, 'Note')),
    amount: n(fld(r, 'Amount')),
    applicable: [...new Set(String(fld(r, 'ApplicableMembers') ?? '').split(/[\s,;|]+/).map(NFC).filter(Boolean))],
    _r: r
  })).filter(r => r.title || r.amount);

  // নতুন শিট (না থাকলে ফাঁকা তালিকা)
  const rent = rows('rent').map(r => ({ month: NFC(fld(r, 'Month')).slice(0, 7), ...who(r, 'MemberName'), paid: /^(yes|true|হ্যাঁ)$/i.test(NFC(fld(r, 'Paid'))) })).filter(r => r.uid);
  const devFund = rows('devFund').map(r => ({ date: toYmd(fld(r, 'Date')), ...who(r, 'MemberName'), deposit: n(fld(r, 'Deposit')), expense: n(fld(r, 'Expense')), note: NFC(fld(r, 'Note')), _r: r })).filter(r => r.deposit || r.expense);
  const managers = rows('managers').map(r => ({ month: NFC(fld(r, 'Month')).slice(0, 7), type: NFC(fld(r, 'Type')), ...who(r, 'MemberName'), _r: r })).filter(r => r.month);
  const audit = rows('audit').map(r => ({ date: toYmd(fld(r, 'Date')), time: NFC(fld(r, 'Time')), uid: NFC(fld(r, 'UID')), name: NFC(fld(r, 'Name')), work: NFC(fld(r, 'Work')), perm: NFC(fld(r, 'Permission')) }));
  // মেস পরিষ্কারের দায়িত্ব (CleaningDuty) — পুরনো Code.gs ডিপ্লয় থাকলে `cleaning` কী থাকে না (hasCleaning=false)
  const cleaning = rows('cleaning').map(r => ({
    id: NFC(fld(r, 'ID')), date: toYmd(fld(r, 'Date')),
    uid1: NFC(fld(r, 'UID1')), name1: NFC(fld(r, 'Member1')), uid2: NFC(fld(r, 'UID2')), name2: NFC(fld(r, 'Member2')),
    status: /^completed$/i.test(NFC(fld(r, 'Status'))) ? 'Completed' : 'Pending',
    note: NFC(fld(r, 'Note')), createdBy: NFC(fld(r, 'CreatedBy')), createdAt: NFC(fld(r, 'CreatedAt')), updatedAt: NFC(fld(r, 'UpdatedAt')), _r: r
  })).filter(r => r.id && r.date);
  // বাড়তি রান্না (ExtraCooking) — মিলের বাইরে রাতের রান্না। Members: যারা খেয়েছে (UID তালিকা), Guests: 'uid:সংখ্যা' তালিকা (যার গেস্ট তার UID)
  const extra = rows('extra').map(r => {
    const guests = {};
    String(fld(r, 'Guests') ?? '').split(/[\s,;|]+/).map(NFC).filter(Boolean).forEach(t => { const [u, n] = t.split(/[:=]/); const c = parseInt(n, 10); if (u && c > 0) guests[u] = (guests[u] || 0) + c; });
    const deposits = {};   // Deposits: 'uid:টাকা' তালিকা — সেদিন যে যে টাকা জমা দিয়েছে
    String(fld(r, 'Deposits') ?? '').split(/[\s,;|]+/).map(NFC).filter(Boolean).forEach(t => { const [u, a] = t.split(/[:=]/); const v = Number(a); if (u && v > 0) deposits[u] = (deposits[u] || 0) + v; });
    return { date: toYmd(fld(r, 'Date')), title: NFC(fld(r, 'Title')), amount: n(fld(r, 'Amount')), deposits, uids: [...new Set(String(fld(r, 'Members') ?? '').split(/[\s,;|]+/).map(NFC).filter(Boolean))], guests, note: NFC(fld(r, 'Note')), _r: r };
  }).filter(r => r.date && r.amount);
  // রাধুনি দিদির হাজিরা (CookRecords) — প্রতি তারিখে একটি সারি; Yes = সেই বেলা রান্না হয়েছে
  const yn = v => /^(yes|true|হ্যাঁ)$/i.test(NFC(v));
  const cookMap = new Map();
  rows('cook').map(r => ({ date: toYmd(fld(r, 'Date')), morning: yn(fld(r, 'Morning')), noon: yn(fld(r, 'Noon')), night: yn(fld(r, 'Night')), note: NFC(fld(r, 'Note')), _r: r }))
    .filter(r => r.date).forEach(r => cookMap.set(r.date, r));
  const cook = [...cookMap.values()];
  return { members, mealDeposits, bazaar, meals, dupMeals, cook, extra, hasExtra: Array.isArray(raw.extra), fuelDeposits, fuelExpense, rent, devFund, managers, audit, cleaning, hasCleaning: Array.isArray(raw.cleaning), missing, codeVersion: String(raw.codeVersion || '') };
}

// একটি খরচ কাদের মধ্যে ভাগ হবে (UID তালিকা)।
// ApplicableMembers-এ চেনা UID থাকলে শুধু তারাই; ফাঁকা বা কোনো UID না মিললে ওই মাসের সব সক্রিয় সদস্য।
function expenseWho(r, members, M) {
  const byLc = Object.fromEntries(members.filter(m => m.uid).map(m => [m.uid.toLowerCase(), m.uid]));
  const listed = [...new Set(r.applicable.map(u => byLc[u.toLowerCase()]).filter(Boolean))];
  if (r.applicable.length && listed.length < r.applicable.length)
    console.warn('অচেনা UID আছে (ApplicableMembers):', r.title, r.applicable.filter(u => !byLc[u.toLowerCase()]));
  return listed.length ? listed : members.filter(m => m.uid && activeIn(m, M)).map(m => m.uid);
}

// 'yyyy-MM-dd' → '৪ ডিসেম্বর'
function shortDate(s) {
  const d = new Date(String(s).slice(0, 10) + 'T00:00:00');
  return isNaN(d) ? String(s || '') : d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
}
