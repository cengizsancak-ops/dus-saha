// DUS Saha çevrimdışı önbelleği (sürüm 1.11)
// Sayfa: internet varsa her açılışta sunucudan en yenisi alınır, yoksa kayıtlı kopya açılır.
// Diğer dosyalar (QR okuyucu, simgeler): kayıtlı kopya, arka planda yenilenir.
const CACHE = 'dus-saha-v1.11.1';
const FILES = ['./', './index.html', './jsQR.js', './qrcode.js', './xlsx.full.min.js', './manifest.webmanifest',
               './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  // cache:'reload' = tarayıcının eski kopyasını değil, sunucudakini al
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function fromNet(req, c) {
  return fetch(req, { cache: 'no-cache' }).then(r => {
    if (r && r.ok) c.put(req, r.clone());
    return r;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    if (req.mode === 'navigate') {
      // ağ önce, 4 saniyede yanıt yoksa kayıtlı kopya
      const net = fromNet(req, c).catch(() => null);
      const timeout = new Promise(r => setTimeout(() => r(null), 4000));
      const r = await Promise.race([net, timeout]);
      if (r && r.ok) return r;
      return (await c.match(req, { ignoreSearch: true })) || (await c.match('./index.html')) || (await net) || Response.error();
    }
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fromNet(req, c).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || Response.error();
  }));
});
