const $ = id => document.getElementById(id);
const num = v => parseFloat(v) || 0;
const bn = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 0 });
const tk = n => '৳ ' + bn(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = 'aruni_dash_v3';
let members = [], FILTER = 'active', editing = null, photoData = '';

const first = n => { try { return [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(n)][0].segment; } catch (e) { return Array.from(n)[0] || '?'; } };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const day = s => { const d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? esc(s) : d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }); };
function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 3200);
}
const fbUrl = v => /^https?:\/\//i.test(v) ? v : 'https://facebook.com/' + encodeURIComponent(v.replace(/^@/, '').replace(/^(www\.)?(facebook|fb)\.com\//i, ''));
const fbText = v => v.replace(/^https?:\/\/(www\.|m\.)?(facebook|fb)\.com\//i, '').replace(/\/$/, '') || 'Facebook';
const photoOk = u => /^https:\/\/(drive|lh3)\.google(usercontent)?\.com\//.test(u);

$('prof-room').innerHTML += Object.keys(SEAT_RENT).map(r => `<option value="${r}">রুম ${bn(r)} (ভাড়া ${tk(SEAT_RENT[r])})</option>`).join('');

function apply(data) {
  // Members: [0:UID, 1:Name, 2:Deposit, 3:Phone, 4:Room, 5:Inst, 6:Addr, 7:FB, 8:Photo, 9:Status, 10:Join, 11:Leave]
  members = (data.members || []).filter(m => m[1]).map(m => ({
    uid: String(m[0] || '').trim(),
    name: String(m[1] || '').trim(),
    dep: num(m[2]),
    phone: m[3] ? String(m[3]).trim() : '',
    room: num(m[4]) || null,
    inst: m[5] || '',
    address: m[6] || '',
    fb: m[7] ? String(m[7]).trim() : '',
    photo: m[8] || '',
    status: m[9] === 'Left' ? 'Left' : 'Active',
    join: m[10] || '',
    leave: m[11] || ''
  }));
  const act = members.filter(m => m.status !== 'Left');
  $('k-count').textContent = bn(act.length) + ' জন';
  $('k-left').textContent = bn(members.length - act.length) + ' জন';
  $('k-rooms').textContent = bn(new Set(act.map(m => m.room).filter(Boolean)).size);
  render();
  $('msg').hidden = true;
}

function render() {
  const q = $('search-member-input').value.trim().toLowerCase();
  document.querySelectorAll('.seg [data-f]').forEach(b => {
    const n = members.filter(m => b.dataset.f === 'all' || (b.dataset.f === 'left') === (m.status === 'Left')).length;
    b.textContent = { active: 'সক্রিয়', left: 'প্রাক্তন', all: 'সকল' }[b.dataset.f] + ' (' + bn(n) + ')';
  });
  const list = members.map((m, i) => ({ m, i })).filter(({ m }) =>
    (FILTER === 'all' || (FILTER === 'left') === (m.status === 'Left')) &&
    (!q || [m.uid, m.name, m.inst, m.address].some(t => t.toLowerCase().includes(q)) || (m.room && (String(m.room) === q || ('রুম ' + bn(m.room)).includes(q)))));

  $('cards').innerHTML = list.length ? list.map(({ m, i }) => `
    <article class="pc${m.status === 'Left' ? ' is-left' : ''}">
      <div class="pc-top">
        <span class="av" aria-hidden="true">${photoOk(m.photo) ? `<img src="${esc(m.photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<i>${esc(first(m.name))}</i></span>
        <div><h3>${m.uid ? `<span class="uid-tag">${esc(m.uid)}</span>` : ''}${esc(m.name)}</h3>
          ${m.status === 'Left' ? `<span class="rchip left">প্রাক্তন${m.leave ? ', ' + day(m.leave) : ''}</span>` : `<span class="rchip">${m.room ? `রুম ${bn(m.room)}` : 'রুম নেই'}</span>`}</div>
      </div>
      <ul class="pc-meta">
        <li>${m.inst ? esc(m.inst) : '<i>প্রতিষ্ঠান উল্লেখ নেই</i>'}</li>
        <li>${m.phone ? `<a href="tel:${esc(m.phone.replace(/[^\d+]/g, ''))}" class="call">${esc(m.phone)}</a>` : '<i>নম্বর যুক্ত নেই</i>'}</li>
        <li>${m.address ? `<span class="lbl">স্থায়ী ঠিকানা</span> ${esc(m.address)}` : '<i>ঠিকানা যুক্ত নেই</i>'}</li>
        <li>${m.fb ? `<a class="call" href="${esc(fbUrl(m.fb))}" target="_blank" rel="noopener noreferrer">Facebook: ${esc(fbText(m.fb))}</a>` : '<i>Facebook যুক্ত নেই</i>'}</li>
        ${m.join ? `<li><span class="lbl">যোগদান</span> ${day(m.join)}</li>` : ''}
      </ul>
      <div class="pc-foot">
        <div><span>এ পর্যন্ত মোট জমা</span><b class="pos">${tk(m.dep)}</b></div>
        ${isAdmin() ? `<button type="button" class="btn ghost sm" data-edit="${i}">এডিট</button>` : ''}
      </div>
    </article>`).join('') : '<p class="empty-p">কোনো সদস্য পাওয়া যায়নি।</p>';
}

async function load() {
  const msg = $('msg');
  const cached = localStorage.getItem(CACHE);
  if (cached && !members.length) { try { apply(JSON.parse(cached).data); } catch (e) { } }
  if (!members.length) { msg.hidden = false; msg.className = 'msg'; msg.textContent = '⏳ সদস্যদের তথ্য লোড হচ্ছে…'; }
  try {
    const data = await (await fetch(CONFIG.SCRIPT_URL)).json();
    try { localStorage.setItem(CACHE, JSON.stringify({ data, time: Date.now() })); } catch (e) { }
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

function shrink(file, size = 320) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(img.width, img.height), c = document.createElement('canvas');
      c.width = c.height = size;
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => rej(new Error('ছবি পড়া যায়নি'));
    img.src = url;
  });
}

function resetForm() {
  editing = null; photoData = '';
  $('member-profile-form').reset();
  $('prof-join').value = today();
  $('pprev').hidden = true; $('status-box').hidden = true; $('reset-form').hidden = true;
  $('form-title').textContent = 'নতুন সদস্য যোগ করুন';
  $('form-sub').textContent = 'নতুন সদস্য যোগ হলে স্বয়ংক্রিয়ভাবে নতুন UID তৈরি হবে';
}

function startEdit(m) {
  editing = m; photoData = '';
  $('prof-name').value = m.name;
  $('prof-phone').value = m.phone; $('prof-room').value = m.room ? String(m.room) : '';
  $('prof-inst').value = m.inst; $('prof-address').value = m.address; $('prof-fb').value = m.fb; $('prof-join').value = m.join;
  $('pprev').hidden = !photoOk(m.photo); if (photoOk(m.photo)) $('pprev').src = m.photo;
  $('form-title').textContent = `${m.uid ? '[' + m.uid + '] ' : ''}${m.name}-এর তথ্য আপডেট`;
  $('form-sub').textContent = 'UID অপরিবর্তিত থাকবে, নামসহ অন্যান্য তথ্য সংশোধন করতে পারবেন';
  $('reset-form').hidden = false;
  const left = m.status === 'Left';
  $('status-box').hidden = false;
  $('status-title').textContent = left ? 'এই সদস্য মেস ছেড়েছেন' : 'মেসে সক্রিয় আছেন';
  $('status-note').textContent = left ? 'আবার সক্রিয় করলে তাঁর সব তথ্য ও জমা অক্ষত থাকবে' : 'ছাড়লে তাঁর তথ্য মুছবে না, পরের মাস থেকে ফিক্সড খরচ ও সিট ভাড়া ধরা হবে না';
  $('status-btn').textContent = left ? 'আবার সক্রিয় করুন' : 'মেস ছেড়েছেন';
  $('status-date').value = today(); $('status-date').hidden = left;
  $('member-info-form-card').scrollIntoView({ behavior: 'smooth' });
}

async function save(btn, payload, okText, after) {
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = 'সেভ হচ্ছে…';
  const result = await postMessData(payload);
  btn.disabled = false; btn.textContent = label;
  if (result && result.status === 'success') { toast(okText); after(); load(); }
  else toast('সেভ হয়নি' + (result && result.message ? ': ' + result.message : ''));
}

$('cards').addEventListener('click', e => { const b = e.target.closest('[data-edit]'); if (b) startEdit(members[b.dataset.edit]); });
$('cards').addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
$('search-member-input').addEventListener('input', render);
$('refresh').addEventListener('click', load);
$('reset-form').addEventListener('click', resetForm);
document.querySelectorAll('.seg [data-f]').forEach(b => b.addEventListener('click', () => {
  FILTER = b.dataset.f;
  document.querySelectorAll('.seg [data-f]').forEach(x => x.setAttribute('aria-selected', x === b));
  render();
}));

const baseAdminUI = updateAdminUI;
updateAdminUI = function () { baseAdminUI(); if (members.length) render(); };

$('prof-photo').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  if (!/^image\//.test(f.type)) { e.target.value = ''; return toast('শুধু ছবির ফাইল দিন'); }
  try { photoData = await shrink(f); $('pprev').src = photoData; $('pprev').hidden = false; }
  catch (err) { toast(err.message); }
});

$('member-profile-form').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('prof-name').value.trim();
  if (!editing && members.some(m => m.name.normalize('NFC') === name.normalize('NFC'))) return toast('এই নামে সদস্য আগে থেকেই আছেন, তালিকা থেকে “এডিট” করুন');
  const payload = {
    sheet: 'Members',
    uid: editing ? editing.uid : '',
    name,
    phone: $('prof-phone').value.trim(),
    room: $('prof-room').value,
    institution: $('prof-inst').value.trim(),
    address: $('prof-address').value.trim(),
    facebook: $('prof-fb').value.trim()
  };
  if ($('prof-join').value) payload.joinDate = $('prof-join').value;
  if (photoData) payload.photo = photoData;
  save($('save-prof-btn'), payload, name + (editing ? '-এর তথ্য সংরক্ষিত হয়েছে' : ' সদস্য হিসেবে যুক্ত হয়েছেন'), resetForm);
});

$('status-btn').addEventListener('click', () => {
  if (!editing) return;
  const left = editing.status === 'Left', name = editing.name;
  const payload = left
    ? { sheet: 'Members', uid: editing.uid, name, status: 'Active' }
    : { sheet: 'Members', uid: editing.uid, name, status: 'Left', leaveDate: $('status-date').value || today() };
  save($('status-btn'), payload, left ? name + ' আবার সক্রিয় হয়েছেন' : name + ' মেস ছেড়েছেন হিসেবে চিহ্নিত হয়েছে', resetForm);
});

document.addEventListener('DOMContentLoaded', () => { $('prof-join').value = today(); load(); });
