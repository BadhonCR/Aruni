const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 0 });
const tk = n => '৳ ' + bn(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v2';
let members = [];

// নামের প্রথম অক্ষর (বাংলা যুক্তাক্ষর না ভেঙে)
const first = n => { try { return [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(n)][0].segment; } catch (e) { return Array.from(n)[0] || '?'; } };

function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 3000);
}

// রুমের তালিকা rates.js-এর SEAT_RENT থেকে আসে
$('prof-room').innerHTML += Object.keys(SEAT_RENT).map(r => `<option value="${r}">রুম ${bn(r)} (ভাড়া ${tk(SEAT_RENT[r])})</option>`).join('');

function apply(data) {
  members = (data.members || []).filter(m => m[0]).map(m => ({
    name: String(m[0]).trim(), dep: num(m[1]), phone: m[2] ? String(m[2]).trim() : '',
    room: num(m[3]) || null, inst: m[4] ? String(m[4]).trim() : ''
  }));
  $('k-count').textContent = bn(members.length) + ' জন';
  $('k-rooms').textContent = bn(new Set(members.map(m => m.room).filter(Boolean)).size);
  $('k-dep').textContent = tk(members.reduce((s, m) => s + m.dep, 0));
  render();
  $('msg').hidden = true;
}

function render() {
  const q = $('search-member-input').value.trim().toLowerCase();
  const list = members.map((m, i) => ({ m, i })).filter(({ m }) =>
    !q || m.name.toLowerCase().includes(q) || (m.room && ('রুম ' + bn(m.room)).includes(q)) || (m.room && String(m.room) === q) || m.inst.toLowerCase().includes(q));

  $('cards').innerHTML = list.length ? list.map(({ m, i }) => `
    <article class="pc">
      <div class="pc-top">
        <span class="av" aria-hidden="true">${esc(first(m.name))}</span>
        <div><h3>${esc(m.name)}</h3>
          <span class="rchip">${m.room ? `রুম ${bn(m.room)}` : 'রুম নেই'}</span></div>
      </div>
      <ul class="pc-meta">
        <li>${m.inst ? esc(m.inst) : '<i>প্রতিষ্ঠান উল্লেখ নেই</i>'}</li>
        <li>${m.phone ? `<a href="tel:${esc(m.phone.replace(/[^\d+]/g, ''))}" class="call">${esc(m.phone)}</a>` : '<i>নম্বর যুক্ত নেই</i>'}</li>
      </ul>
      <div class="pc-foot">
        <div><span>মোট জমা</span><b class="pos">${tk(m.dep)}</b></div>
        ${isAdmin() ? `<button type="button" class="btn ghost sm" data-edit="${i}">এডিট</button>` : ''}
      </div>
    </article>`).join('') : '<p class="empty-p">কোনো সদস্যের তথ্য পাওয়া যায়নি।</p>';
}

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !members.length) { try { apply(JSON.parse(cached).data); } catch (e) { /* নষ্ট ক্যাশ উপেক্ষা */ } }
  if (!members.length) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ সদস্যদের তথ্য লোড হচ্ছে…'; }
  try {
    const data = await (await fetch(CONFIG.SCRIPT_URL)).json();
    try { localStorage.setItem(CACHE, JSON.stringify({ data, time: Date.now() })); } catch (e) { /* স্টোরেজ ভরা */ }
    apply(data);
    $('sync').textContent = 'সর্বশেষ হালনাগাদ: ' + new Date().toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
  } catch (err) {
    console.error(err);
    $('sync').textContent = members.length ? 'অফলাইন, আগের সংরক্ষিত হিসাব দেখানো হচ্ছে' : 'ডেটা আনা যায়নি';
    if (!members.length) {
      msg.hidden = false; msg.className = 'msg err';
      msg.innerHTML = 'ডেটা আনা যায়নি। ইন্টারনেট সংযোগ দেখে <button class="btn" type="button" id="retry">আবার চেষ্টা করুন</button>';
      $('retry').onclick = load;
    }
  }
}

$('cards').addEventListener('click', e => {
  const b = e.target.closest('[data-edit]');
  if (!b) return;
  const m = members[b.dataset.edit];
  $('prof-name').value = m.name;
  $('prof-phone').value = m.phone;
  $('prof-room').value = m.room ? String(m.room) : '';
  $('prof-inst').value = m.inst;
  $('member-info-form-card').scrollIntoView({ behavior: 'smooth' });
});
$('search-member-input').addEventListener('input', render);
$('refresh').addEventListener('click', load);

// Admin লগইন/লগআউটের পর এডিট বাটন হালনাগাদ
const baseAdminUI = updateAdminUI;
updateAdminUI = function () { baseAdminUI(); if (members.length) render(); };

$('member-profile-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('save-prof-btn'), name = $('prof-name').value.trim();
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postMessData({
    sheet: 'Members', name, deposit: 0, // জমা অপরিবর্তিত থাকবে, শুধু প্রোফাইল বদলাবে
    phone: $('prof-phone').value.trim(), room: $('prof-room').value, institution: $('prof-inst').value.trim()
  });
  btn.disabled = false; btn.textContent = 'তথ্য সংরক্ষণ করুন';
  if (result && result.status === 'success') { toast(name + '-এর তথ্য সংরক্ষিত হয়েছে'); $('member-profile-form').reset(); load(); }
});

document.addEventListener('DOMContentLoaded', load);
