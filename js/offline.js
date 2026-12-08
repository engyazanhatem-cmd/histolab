/* Registers the service worker and saves every slide on the device, showing progress. */
(function () {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const VERSION = '1.1.1';
  const CACHE = 'histolab-' + VERSION;
  const DONE_KEY = 'histolab-offline-' + VERSION;
  let pill;
  const show = (text, done) => {
    if (!pill) {
      pill = document.createElement('div');
      pill.className = 'offline-pill';
      pill.setAttribute('role', 'status');
      document.body.appendChild(pill);
    }
    pill.textContent = text;
    pill.classList.toggle('done', !!done);
    if (done) setTimeout(() => pill && pill.remove(), 3500);
  };
  const isDone = () => { try { return localStorage.getItem(DONE_KEY) === '1'; } catch { return false; } };

  async function saveAll() {
    const files = await (await fetch('offline-files.json', { cache: 'no-cache' })).json();
    const cache = await caches.open(CACHE);
    let n = 0;
    for (const f of files) {
      if (!(await cache.match(f, { ignoreSearch: true }))) {
        try {
          const r = await fetch(f, { cache: 'no-cache' });
          if (!r.ok) throw new Error(r.status);
          await cache.put(f, r);
        } catch (e) {
          show('Offline copy paused. It continues next time you are online.');
          return;
        }
      }
      n++;
      if (n % 4 === 0 || n === files.length) show(`Saving for offline use: ${Math.round((n / files.length) * 100)}%`);
    }
    try { localStorage.setItem(DONE_KEY, '1'); } catch {}
    show('HistoLab now works without internet', true);
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
      if (!isDone() && navigator.onLine) saveAll().catch(() => {});
    }).catch((e) => console.warn('Offline mode unavailable', e));
  });
})();
