/* Web build: stands in for the desktop app's preload bridge. Progress lives in this browser's localStorage. */
(function () {
  window.HISTOLAB_WEB = true;
  window.HISTOLAB_CONTENT_BASE = 'content/';
  const KEY = 'histolab-progress-v1';
  window.histolab = {
    loadStore: async () => {
      try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
    },
    saveStore: async (data) => {
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn('Progress not saved', e); }
      return true;
    },
    appInfo: async () => ({ version: '1.1.1 (web, offline)', dataPath: 'browser' }),
    setTheme: async () => undefined, // core.js falls back to prefers-color-scheme
  };
  // Touch devices: mark the root so hover-only hints can be hidden.
  if (matchMedia('(hover: none)').matches) document.documentElement.classList.add('touch');
})();
