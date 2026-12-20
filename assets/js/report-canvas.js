/* রিপোর্ট ইঞ্জিন: A4 পাতা সরাসরি canvas-এ আঁকা (বাইরের লাইব্রেরি লাগে না), তারপর JPG / WebP / PDF */
const RC = { ink: '#0e2f2b', brand: '#0b6b5a', dawn: '#f2a33a', line: '#cfdcd8', zebra: '#f4f8f7', tx: '#12201e', mut: '#5d6e6a', pos: '#0e7a3e', neg: '#c0392b', tot: '#dcebe7' };
const RF = (size, weight = 400) => `${weight} ${size}px 'Anek Bangla','Noto Sans Bengali',system-ui,sans-serif`;

// spec: { title, period, landscape, note, stats:[[label,value,cls]], sections:[{heading, cols:[{t,w,a,wrap}], rows:[[cell]], total:[cell], rowH, size}], signs:[] }
// cell: লেখা অথবা { v, c:'pos'|'neg', bg }
function drawReport(spec, opt = {}) {   // opt: { scale: ছবির ঘনত্ব (ডিফল্ট ২), footer: false হলে পাতার নম্বর বসে না }
  const W = spec.landscape ? 1123 : 794, H = spec.landscape ? 794 : 1123, M = 32, CW = W - 2 * M, BOTTOM = H - 46, S = opt.scale || 2;
  const pages = []; let x, y;
  const text = (s, tx, ty, { size = 12, weight = 400, color = RC.tx, align = 'left', max } = {}) => {
    let z = size; x.font = RF(z, weight);
    while (max && z > 7 && x.measureText(s).width > max) x.font = RF(z -= 0.5, weight);
    x.fillStyle = color; x.textAlign = align; x.fillText(s, tx, ty, max);
  };
  const box = (bx, by, bw, bh, color) => { x.fillStyle = color; x.fillRect(bx, by, bw, bh); };
  const newPage = () => {
    const c = document.createElement('canvas'); c.width = W * S; c.height = H * S; pages.push(c);
    x = c.getContext('2d'); x.scale(S, S); x.textBaseline = 'middle'; box(0, 0, W, H, '#fff');
    const first = pages.length === 1, hh = first ? 92 : 46;
    box(0, 0, W, hh, RC.ink); box(0, hh, W, 4, RC.dawn);
    if (first) {
      x.beginPath(); x.arc(M + 26, 46, 26, 0, Math.PI * 2); x.fillStyle = RC.dawn; x.fill();
      text('অ', M + 26, 47, { size: 30, weight: 700, color: RC.ink, align: 'center' });
      text('অরুণি ছাত্রাবাস', M + 64, 34, { size: 24, weight: 800, color: '#fff' });
      text(CONFIG.LOCATION, M + 64, 63, { size: 13, color: '#a9c5bf' });
      text(spec.title, W - M, 35, { size: 19, weight: 700, color: '#fff', align: 'right', max: CW * 0.6 });
      text(spec.period, W - M, 63, { size: 14, weight: 600, color: RC.dawn, align: 'right' });
    } else text(`অরুণি ছাত্রাবাস — ${spec.title} (${spec.period})`, M, 23, { size: 14, weight: 700, color: '#fff', max: CW });
    y = hh + 18;
  };
  newPage();
  if (spec.note) { text(spec.note, M, y + 8, { size: 13, weight: 600, color: RC.brand, max: CW }); y += 24; }
  if (spec.stats) {
    const per = spec.landscape ? 6 : 3, gap = 8, bw = (CW - gap * (per - 1)) / per;
    spec.stats.forEach(([label, value, cls], i) => {
      const bx = M + (i % per) * (bw + gap), by = y + Math.floor(i / per) * 60;
      box(bx, by, bw, 52, RC.zebra); box(bx, by, 4, 52, RC.brand);
      text(label, bx + 14, by + 16, { size: 11.5, color: RC.mut, max: bw - 20 });
      text(value, bx + 14, by + 36, { size: 18, weight: 700, color: cls ? RC[cls] : RC.tx, max: bw - 20 });
    });
    y += Math.ceil(spec.stats.length / per) * 60 + 6;
  }
  (spec.sections || []).forEach(sec => {
    const size = sec.size || 12.5, rowH = sec.rowH || 25, sum = sec.cols.reduce((s, c) => s + c.w, 0), ws = sec.cols.map(c => c.w / sum * CW);
    const lines = (s, max) => {                       // লম্বা বিবরণ একাধিক লাইনে
      x.font = RF(size); const out = []; let cur = '';
      String(s).split(/\s+/).forEach(w => { const t = cur ? cur + ' ' + w : w; if (cur && x.measureText(t).width > max) { out.push(cur); cur = w; } else cur = t; });
      out.push(cur); return out;
    };
    const row = (cells, { head, total, zebra } = {}) => {
      const wrapped = cells.map((c, i) => !head && sec.cols[i].wrap ? lines(c?.v ?? c, ws[i] - 12) : null);
      const h = Math.max(rowH, ...wrapped.map(l => l ? l.length * (size + 4) + 8 : 0));
      let cx = M;
      box(M, y, CW, h, head ? RC.brand : total ? RC.tot : zebra ? RC.zebra : '#fff');
      cells.forEach((cell, i) => {
        const o = cell && typeof cell === 'object' ? cell : { v: cell }, col = sec.cols[i], w = ws[i], a = col.a || 'left';
        if (o.bg && !head) box(cx, y, w, h, o.bg);
        const pad = Math.min(6, w * 0.08), tx = a === 'right' ? cx + w - pad : a === 'center' ? cx + w / 2 : cx + pad;
        const st = { size: head ? size - 0.5 : size, weight: head || total ? 700 : 400, color: head ? '#fff' : o.c ? RC[o.c] : RC.tx, align: a, max: w - 2 * pad };
        if (wrapped[i]) wrapped[i].forEach((l, n) => text(l, tx, y + h / 2 + (n - (wrapped[i].length - 1) / 2) * (size + 4), st));
        else text(String(o.v ?? ''), tx, y + h / 2 + 1, st);
        box(cx, y, 0.5, h, RC.line); cx += w;
      });
      box(cx - 0.5, y, 0.5, h, RC.line); box(M, y + h - 0.5, CW, 0.5, RC.line); y += h;
    };
    const header = () => row(sec.cols.map(c => c.t), { head: true });
    if (y + 30 + rowH * 3 > BOTTOM) newPage();
    if (sec.heading) { box(M, y + 5, 4, 18, RC.dawn); text(sec.heading, M + 12, y + 15, { size: 15, weight: 700, color: RC.ink }); y += 30; }
    header();
    const rows = sec.rows.length ? sec.rows : [sec.cols.map((c, i) => i === (sec.cols.length > 1 ? 1 : 0) ? 'কোনো তথ্য নেই' : '')];
    rows.forEach((r, i) => {
      const need = Math.max(rowH, ...r.map((c, j) => sec.cols[j].wrap ? lines(c?.v ?? c, ws[j] - 12).length * (size + 4) + 8 : 0));
      if (y + need > BOTTOM) { newPage(); header(); }
      row(r, { zebra: i % 2 });
    });
    if (sec.total) { if (y + rowH > BOTTOM) { newPage(); header(); } row(sec.total, { total: true }); }
    y += 14;
  });
  if (spec.signs) {
    if (y + 70 > BOTTOM) newPage();
    const sy = Math.max(y + 52, BOTTOM - 28), sw = 190;
    spec.signs.forEach((s, i) => { const sx = i ? W - M - sw : M; box(sx, sy, sw, 1, RC.tx); text(s, sx + sw / 2, sy + 14, { align: 'center', color: RC.mut, max: sw + 40 }); });
  }
  if (opt.footer !== false) stampFooters(pages);
  return pages;
}

// প্রতিটি পাতার নিচে 'প্রস্তুতের তারিখ' ও 'পাতা x / y' (একাধিক রিপোর্ট জোড়া লাগালে একসাথে ক্রমিক নম্বর বসাতে আলাদা ফাংশন)
function stampFooters(pages) {
  const made = new Date().toLocaleDateString('bn-BD', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' });
  pages.forEach((c, i) => {
    const land = c.width > c.height, W = land ? 1123 : 794, H = land ? 794 : 1123, M = 32, S = c.width / W, x = c.getContext('2d');
    x.setTransform(S, 0, 0, S, 0, 0); x.textBaseline = 'middle'; x.fillStyle = RC.line; x.fillRect(M, H - 34, W - 2 * M, 1);
    x.font = RF(10.5); x.fillStyle = RC.mut; x.textAlign = 'left'; x.fillText('প্রস্তুতের তারিখ: ' + made, M, H - 20);
    x.textAlign = 'right'; x.fillText(`পাতা ${bn(i + 1)} / ${bn(pages.length)}`, W - M, H - 20);
  });
}
const toBlob = (c, type) => new Promise(res => c.toBlob(res, type, 0.93));
function saveBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// প্রতিটি পাতা একটি JPEG ছবি হিসেবে A4 PDF-এ বসানো
async function makePdf(pages) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const put = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
  const obj = (n, head, stream) => { offs[n] = len; put(`${n} 0 obj\n${head}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
  put('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((p, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  for (let i = 0; i < pages.length; i++) {
    const c = pages[i], n = 3 + i * 3, land = c.width > c.height, w = land ? 841.89 : 595.28, h = land ? 595.28 : 841.89;
    const img = new Uint8Array(await (await toBlob(c, 'image/jpeg')).arrayBuffer()), draw = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /I ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    obj(n + 1, `<< /Length ${draw.length} >>`, draw);
    obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>`, img);
  }
  const size = 3 + pages.length * 3, start = len;
  put(`xref\n0 ${size}\n0000000000 65535 f \n${offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
