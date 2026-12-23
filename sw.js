// স্থির ফাইল: আগে ফোনের কপি দেখায়, পেছনে নতুন কপি নামিয়ে রাখে। Apps Script-এর ডেটা এখানে রাখা হয় না।
const NAME = 'aruni-static-v1';
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('aruni-static-') && k !== NAME).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url), font = FONTS.includes(url.hostname);
  if (req.method !== 'GET' || (url.origin !== location.origin && !font)) return;
  const key = req.mode === 'navigate' ? url.origin + url.pathname : req;
  const cache = caches.open(NAME);
  const net = cache.then(c => fetch(req, font ? {} : { cache: 'no-cache' }).then(async r => {
    if (r.ok || (font && r.type === 'opaque')) await c.put(key, r.clone());
    return r;
  }));
  e.respondWith(cache.then(c => c.match(key)).then(hit => hit || net));
  e.waitUntil(net.catch(() => { }));
});
