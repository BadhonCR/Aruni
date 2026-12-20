/* রিপোর্ট পাতা: ক–ঞ ১০ ধরনের রিপোর্ট (ক্রম report-spec.js-এর REPORTS-এ)। হিসাব calcMonth()/calcExtra() থেকে, তাই ড্যাশবোর্ডের সঙ্গে মিলবে */
let RT = 'daily', RM = '', PAGES = [], RUN = 0;
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const pause = () => new Promise(r => setTimeout(r, 0));

async function download(kind) {
  if (!PAGES.length) return toast('রিপোর্ট তৈরি হচ্ছে, একটু অপেক্ষা করুন');
  const base = `aruni-${RT}-${RM || 'all'}`;
  if (kind === 'pdf') return saveBlob(await makePdf(PAGES), base + '.pdf');
  const mime = MIME[kind];
  for (let i = 0; i < PAGES.length; i++) {
    const b = await toBlob(PAGES[i], mime);
    if (!b || b.type !== mime) return toast(`⚠️ এই ব্রাউজারে ${kind.toUpperCase()} হয় না। JPG বা PDF নিন।`);
    saveBlob(b, `${base}${PAGES.length > 1 ? '-' + (i + 1) : ''}.${kind}`);
    await new Promise(r => setTimeout(r, 400));
  }
}

// 'মাসের সকল রিপোর্ট': ক–ঝ সব রিপোর্ট পরপর এক ফাইলে (পাতার নম্বর সবমিলিয়ে ক্রমিক)।
// অনেক পাতা একসাথে মেমরিতে থাকে, তাই এখানে ছবির ঘনত্ব একটু কম (১.৫)।
async function buildAll(D, M, run) {
  const pages = [];
  for (const k of ALL_TYPES) {
    if (run !== RUN) return null;
    pages.push(...drawReport(buildSpec(D, k, M), { scale: 1.5, footer: false }));
    await pause();   // ফোন যেন আটকে না যায়
  }
  stampFooters(pages);
  return pages;
}

// আড়াআড়ি (landscape) পাতা ছোট পর্দায় ডানে-বামে সরিয়ে দেখা যায়
const wrapPages = pages => pages.map(c => { if (c.width <= c.height) return c; const w = document.createElement('div'); w.className = 'rpt-scroll'; w.style.marginBottom = '14px'; w.append(c); return w; });

start({ nav: 'more', back: true, title: 'রিপোর্ট', sub: 'রিপোর্ট বাছুন, দেখে ডাউনলোড করুন', render: async function render(D) {
  const months = [...new Set([...monthsOf(D), ...D.devFund.map(r => ymOf(r.date)).filter(Boolean)])].sort().reverse();
  if (RT !== 'dev' && !RM) RM = MONTH;
  if (RM && !months.includes(RM)) RM = MONTH;
  const run = ++RUN; PAGES = [];
  $('app').innerHTML = `<label for="rt">রিপোর্টের ধরন</label><select id="rt">${REPORTS.map(([k, l], i) => `<option value="${k}"${k === RT ? ' selected' : ''}>${'কখগঘঙচছজঝঞ'[i]}) ${l}</option>`).join('')}</select>
    <label for="rm">মাস</label><select id="rm">${RT === 'dev' ? '<option value="">সব সময়</option>' : ''}${months.map(m => `<option value="${m}"${m === RM ? ' selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>
    <div class="dl4" style="margin-top:12px"><button class="btn" data-k="pdf">PDF</button><button class="btn" data-k="jpg">JPG</button><button class="btn" data-k="png">PNG</button><button class="btn" data-k="webp">WebP</button></div>
    <div class="pages" id="pages"><div class="msg">⏳ রিপোর্ট তৈরি হচ্ছে…</div></div>`;
  $('rt').onchange = e => { RT = e.target.value; render(D); };
  $('rm').onchange = e => { RM = e.target.value; render(D); };
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = () => download(b.dataset.k));
  await loadFonts();
  if (run !== RUN) return;
  const pages = RT === 'all' ? await buildAll(D, RM, run) : drawReport(buildSpec(D, RT, RM));
  if (run !== RUN || !pages) return;
  PAGES = pages;
  $('pages').replaceChildren(...wrapPages(pages));
} });
