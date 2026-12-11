// মাসিক রিপোর্ট: দুই ম্যানেজারের হিসাব আলাদা পাতায়, PNG ও PDF ডাউনলোড
// dashboard.js এর compute(), DATA, MONTH ইত্যাদি ব্যবহার করে (dashboard.js এর পরে লোড হবে)
(function () {
  const LIBS = {
    h2c: 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
    pdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
  };
  const PW = 794, PH = 1123, LIMIT = 41; // A4 (96dpi), এক পাতায় সর্বোচ্চ ৪১ সারি-একক (প্রতি একক ২৪px)
  const dn = s => { const d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? esc(s || '') : d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' }); };
  const sg = n => (n >= 0 ? '+ ' : '− ') + tk(Math.abs(n));

  function buildPages(c, month) {
    const pages = []; let cur = null;
    const newPage = () => { cur = { html: '', used: 0 }; pages.push(cur); };
    const add = (html, cost) => { if (!cur || cur.used + cost > LIMIT) newPage(); cur.html += html; cur.used += cost; };

    function table(title, heads, w, from, rows, total) { // from: কত নম্বর কলাম থেকে ডানে সারিবদ্ধ (সংখ্যার কলাম)
      const colg = '<colgroup>' + w.map(x => `<col style="width:${x}%">`).join('') + '</colgroup>';
      const thead = '<tr>' + heads.map((h, i) => `<th class="${i >= from ? 'r' : ''}">${h}</th>`).join('') + '</tr>';
      if (!rows.length) return add(`<h3>${title}</h3><p class="rp-empty">এই মাসে কোনো তথ্য নেই।</p>`, 3);
      const open = cont => {
        if (!cur || cur.used + 3 + Math.min(rows.length + 1, 3) > LIMIT) newPage(); // শিরোনামের পরে অন্তত ৩ সারি না ধরলে নতুন পাতায়
        cur.html += `<h3>${title}${cont ? ' (চলমান)' : ''}</h3><table>${colg}<thead>${thead}</thead><tbody>`; cur.used += 3;
      };
      open(false);
      [...rows, total].forEach(r => {
        if (cur.used + 1 > LIMIT) { cur.html += '</tbody></table>'; newPage(); open(true); }
        cur.html += r; cur.used += 1;
      });
      cur.html += '</tbody></table>'; cur.used += 1;
    }

    // ----- পাতা ১: শিরোনাম ও দুই ম্যানেজারের সারাংশ -----
    const box = (cls, title, sub, items) => `<div class="rp-box ${cls}"><h3>${title}</h3><small>${sub}</small>${items.map(([k, v, x]) => `<div><span>${k}</span><b class="${x || ''}">${v}</b></div>`).join('')}</div>`;
    add(`<div class="rp-head"><span class="rp-logo">অ</span><div><b>অরুণি ছাত্রাবাস</b><small>গোমস্তাপাড়া, রংপুর</small></div>
        <div class="rp-m"><small>মাসিক হিসাব রিপোর্ট</small><b>${monthLabel(month)}</b></div></div>
      <div class="rp-boxes">
        ${box('meal', 'মিল ম্যানেজার', 'বাজার ও মিলের হিসাব', [
          ['মোট জমা', tk(c.totalDeposit)], ['বাজার খরচ', tk(c.totalBazaar)], ['মোট মিল', bn(c.totalMeals)],
          ['মিল রেট', tk(c.rate, 2)], ['হাতে ক্যাশ', tk(c.cash), c.cash < 0 ? 'neg' : 'pos']])}
        ${box('fuel', 'জ্বালানী ম্যানেজার', 'ফিক্সড খরচ, ফিক্সড খাবার ও সিট ভাড়া', [
          ['ফিক্সড খরচ', tk(c.fsum.cost)], ['ফিক্সড খাবার', tk(c.fsum.food)], ['সিট ভাড়া', tk(c.totalSeat)],
          ['মোট আদায়যোগ্য', tk(c.totalDues)], ['আদায় হয়েছে', tk(c.collected)], ['পাওনা (বকেয়া)', tk(c.owed), 'neg'],
          ['হাতে ক্যাশ', tk(c.fuelCash), c.fuelCash < 0 ? 'neg' : 'pos']])}
      </div>`, 15);

    // ----- মিল ম্যানেজার -----
    const mealRows = c.mealMem.map(m => `<tr><td>${esc(m.name)}${m.status === 'Left' ? ' <em>(প্রাক্তন)</em>' : ''}</td><td class="r">${tk(m.dep)}</td><td class="r">${bn(m.meals)}</td><td class="r">${tk(m.cost)}</td><td class="r ${m.bal >= 0 ? 'pos' : 'neg'}">${sg(m.bal)}</td></tr>`);
    table('মিল ম্যানেজার: সদস্যভিত্তিক হিসাব', ['সদস্য', 'জমা', 'মিল', 'মিল খরচ', 'ব্যালেন্স'], [32, 17, 11, 17, 23], 1, mealRows,
      `<tr class="tot"><td>মোট</td><td class="r">${tk(c.totalDeposit)}</td><td class="r">${bn(c.totalMeals)}</td><td class="r">${tk(c.totalBazaar)}</td><td class="r">${sg(Math.round(c.cash))}</td></tr>`);

    const bz = c.bazaar || [];
    table('মিল ম্যানেজার: বাজারের তালিকা', ['তারিখ', 'বাজারকারী', 'পণ্য', 'খরচ'], [13, 24, 45, 18], 3,
      bz.map(r => `<tr><td>${dn(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td class="r">${tk(num(r[3]))}</td></tr>`),
      `<tr class="tot"><td colspan="3">মোট বাজার খরচ</td><td class="r">${tk(c.totalBazaar)}</td></tr>`);

    // ----- জ্বালানী ম্যানেজার -----
    const fuelRows = c.fuelMem.map(m => `<tr><td>${esc(m.name)}</td><td class="r">${tk(m.fixed)}</td><td class="r">${tk(m.seat)}</td><td class="r">${tk(m.due)}</td><td class="r">${tk(m.paid)}</td><td class="r ${m.rest > 0 ? 'neg' : 'pos'}">${m.rest > 0 ? tk(m.rest) + ' বাকি' : m.rest === 0 ? 'পরিশোধিত' : tk(-m.rest) + ' অগ্রিম'}</td></tr>`);
    table('জ্বালানী ম্যানেজার: সদস্যভিত্তিক হিসাব', ['সদস্য', 'ফিক্সড', 'সিট ভাড়া', 'মোট দেয়', 'জমা', 'বকেয়া'], [26, 14, 14, 14, 14, 18], 1, fuelRows,
      `<tr class="tot"><td>মোট</td><td class="r">${tk(c.fuelMem.reduce((s, m) => s + m.fixed, 0))}</td><td class="r">${tk(c.totalSeat)}</td><td class="r">${tk(c.totalDues)}</td><td class="r">${tk(c.collected)}</td><td class="r">${tk(c.owed)} বাকি</td></tr>`);

    const fx = [...c.fx.cost.map(r => ({ ...r, kind: 'ফিক্সড খরচ' })), ...c.fx.food.map(r => ({ ...r, kind: 'ফিক্সড খাবার' }))];
    table('জ্বালানী ম্যানেজার: ফিক্সড খরচ ও খাবার', ['খাত', 'ধরন ও ভাগ', 'তারিখ', 'টাকা'], [34, 32, 14, 20], 3,
      fx.map(r => `<tr><td>${esc(r.title)}</td><td>${r.kind} · ${bn(r.who.length)} জনে</td><td>${r.date ? dn(r.date) : ''}</td><td class="r">${tk(r.amount)}</td></tr>`),
      `<tr class="tot"><td colspan="3">মোট</td><td class="r">${tk(c.fsum.cost + c.fsum.food)}</td></tr>`);

    const rk = Object.keys(c.rooms).sort((a, b) => a - b);
    table('জ্বালানী ম্যানেজার: সিট ভাড়া (রুম অনুযায়ী)', ['রুম', 'সদস্য', 'জনপ্রতি ভাড়া', 'মোট'], [25, 20, 30, 25], 3,
      rk.map(k => `<tr><td>রুম ${bn(k)}</td><td>${bn(c.rooms[k].n)} জন</td><td>${tk(c.rooms[k].rate)}</td><td class="r">${tk(c.rooms[k].n * c.rooms[k].rate)}</td></tr>`),
      `<tr class="tot"><td colspan="3">মোট সিট ভাড়া</td><td class="r">${tk(c.totalSeat)}</td></tr>`);

    return pages;
  }

  function mount(pages, month) {
    const stage = document.createElement('div');
    stage.className = 'rp-stage';
    stage.innerHTML = pages.map((p, i) => `<section class="rp">${p.html}<footer class="rp-foot"><span>অরুণি ছাত্রাবাস, গোমস্তাপাড়া, রংপুর</span><span>${monthLabel(month)} · পাতা ${bn(i + 1)}/${bn(pages.length)}</span></footer></section>`).join('');
    document.body.appendChild(stage);
    return stage;
  }

  const loadScript = src => new Promise((res, rej) => {
    if (document.querySelector(`script[data-lib="${src}"]`)) return res();
    const s = document.createElement('script');
    s.src = src; s.dataset.lib = src; s.onload = res;
    s.onerror = () => rej(new Error('রিপোর্ট তৈরির লাইব্রেরি লোড হয়নি, ইন্টারনেট সংযোগ দেখুন'));
    document.head.appendChild(s);
  });
  function save(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  async function make(kind) {
    const status = $('rp-status'), btns = document.querySelectorAll('[data-report]');
    if (!DATA) { status.textContent = 'আগে হিসাব লোড হতে দিন'; return; }
    btns.forEach(b => (b.disabled = true)); status.textContent = 'রিপোর্ট তৈরি হচ্ছে…';
    let stage;
    try {
      await Promise.all([loadScript(LIBS.h2c), kind === 'pdf' ? loadScript(LIBS.pdf) : null]);
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const month = MONTH, pages = buildPages(compute(), month);
      stage = mount(pages, month);
      // বড় ছবি মোবাইলে মেমোরি ফুরিয়ে দিতে পারে, তাই মোট পিক্সেল সীমিত রাখা
      const scale = Math.min(2, Math.sqrt(12e6 / (PW * PH * pages.length)));
      const cvs = [];
      for (const el of stage.querySelectorAll('.rp')) cvs.push(await window.html2canvas(el, { scale, backgroundColor: '#ffffff', width: PW, height: PH, windowWidth: PW }));
      const name = 'Aruni-Report-' + month;
      if (kind === 'png') {
        const big = document.createElement('canvas');
        big.width = cvs[0].width; big.height = cvs.reduce((s, c) => s + c.height, 0);
        const g = big.getContext('2d'); let y = 0;
        cvs.forEach(c => { g.drawImage(c, 0, y); y += c.height; });
        await new Promise(r => big.toBlob(b => { save(b, name + '.png'); r(); }, 'image/png'));
      } else {
        const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
        cvs.forEach((c, i) => { if (i) pdf.addPage(); pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297); });
        pdf.save(name + '.pdf');
      }
      status.textContent = monthLabel(month) + '-এর রিপোর্ট ডাউনলোড হয়েছে';
    } catch (err) {
      console.error(err);
      status.textContent = 'রিপোর্ট তৈরি হয়নি: ' + (err.message || err);
    } finally {
      if (stage) stage.remove();
      btns.forEach(b => (b.disabled = false));
    }
  }

  window.AruniReport = { buildPages, mount };
  document.querySelectorAll('[data-report]').forEach(b => b.addEventListener('click', () => make(b.dataset.report)));
})();
