/* রিপোর্ট পাতা: ৭ ধরনের রিপোর্ট। হিসাব calcMonth() থেকে, তাই ড্যাশবোর্ডের সঙ্গে মিলবে */
let RT = 'daily', RM = '', PAGES = [], RUN = 0;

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
