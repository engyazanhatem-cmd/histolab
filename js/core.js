/* HistoLab core: data access, persistent progress store, router, small UI helpers. */
(function () {
  const DATA = window.HISTOLAB_DATA;
  const HL = (window.HL = { views: {} });

  // ---------- Data ----------
  HL.data = DATA;
  HL.tissues = DATA.tissues;
  HL.byId = Object.fromEntries(DATA.tissues.map((t) => [t.id, t]));
  HL.sets = DATA.compareSets;
  HL.setById = Object.fromEntries(DATA.compareSets.map((s) => [s.id, s]));
  HL.systems = DATA.systems;
  HL.contentBase = window.HISTOLAB_CONTENT_BASE || '../content/';
  HL.slideUrl = (p) => HL.contentBase + p;
  HL.thumb = (t) => HL.slideUrl(t.slides[0].thumb || t.slides[0].file);
  HL.slideThumb = (s) => HL.slideUrl(s.thumb || s.file);

  // ---------- Utilities ----------
  HL.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  HL.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  HL.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  HL.h = (html) => {
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    return tpl.content.firstElementChild;
  };
  HL.fmtTime = (sec) => {
    sec = Math.max(0, Math.round(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  };
  HL.today = () => {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  HL.icon = {
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    cross: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    arrowL: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    figure: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7 15l3.5-4 3 3 2-2 2.5 3"/></svg>',
    compare: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="7.5" height="14" rx="1.5"/><rect x="13" y="5" width="7.5" height="14" rx="1.5"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z"/></svg>',
    bulb: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>',
  };

  // ---------- Store ----------
  const DEFAULT = () => ({
    version: 1,
    settings: { theme: 'system', examSeconds: 60, randomOrientation: true, showNavigator: true, defaultCount: 15 },
    tissues: {},
    sessions: [],
    days: [],
    lastSetup: null,
    learn: { read: {}, last: null, checks: {} },
  });
  let state = DEFAULT();
  let saveTimer = null;

  HL.store = {
    async load() {
      try {
        const loaded = await window.histolab?.loadStore();
        if (loaded && loaded.version === 1) {
          state = Object.assign(DEFAULT(), loaded);
          state.settings = Object.assign(DEFAULT().settings, loaded.settings || {});
        }
      } catch (e) {
        console.warn('Progress could not be loaded', e);
      }
      return state;
    },
    get state() { return state; },
    save(immediate) {
      clearTimeout(saveTimer);
      const run = () => window.histolab?.saveStore(state).catch((e) => console.warn('save failed', e));
      if (immediate) return run();
      saveTimer = setTimeout(run, 400);
    },
    setting(key, value) {
      if (value === undefined) return state.settings[key];
      state.settings[key] = value;
      this.save();
    },
    record(tissueId, isCorrect) {
      const rec = (state.tissues[tissueId] ||= { seen: 0, correct: 0, wrong: 0, last: 0, hist: [] });
      rec.seen++;
      isCorrect ? rec.correct++ : rec.wrong++;
      rec.last = Date.now();
      rec.hist.push(isCorrect ? 1 : 0);
      if (rec.hist.length > 8) rec.hist.shift();
      const d = HL.today();
      if (!state.days.includes(d)) state.days.push(d);
      this.save();
    },
    addSession(s) {
      state.sessions.push(s);
      if (state.sessions.length > 200) state.sessions.shift();
      this.save(true);
    },
    reset() {
      const keep = state.settings;
      state = DEFAULT();
      state.settings = keep;
      this.save(true);
    },
    rec(id) { return state.tissues[id]; },
  };

  // Recent accuracy (last ≤8 answers) for a tissue; null if never seen.
  HL.recentAcc = (id) => {
    const r = state.tissues[id];
    if (!r || !r.hist.length) return null;
    return r.hist.reduce((a, b) => a + b, 0) / r.hist.length;
  };
  HL.mastery = (id) => {
    const r = state.tissues[id];
    if (!r || !r.seen) return 'new';
    const acc = HL.recentAcc(id);
    if (acc >= 0.8 && r.seen >= 3) return 'hi';
    if (acc >= 0.5) return 'mid';
    return 'lo';
  };
  HL.masteryLabel = { new: 'Not seen yet', lo: 'Needs work', mid: 'Getting there', hi: 'Mastered' };
  // Higher weight = more likely to be asked in Weak spots mode.
  HL.weakWeight = (id) => {
    const r = state.tissues[id];
    if (!r || !r.seen) return 2.2;
    const acc = HL.recentAcc(id);
    const days = (Date.now() - r.last) / 864e5;
    return 0.4 + (1 - acc) * 4 + Math.min(days, 14) * 0.08 + (r.seen < 3 ? 0.8 : 0);
  };
  HL.weakest = (n) =>
    HL.tissues
      .filter((t) => state.tissues[t.id]?.seen)
      .map((t) => ({ t, acc: HL.recentAcc(t.id), seen: state.tissues[t.id].seen }))
      .filter((x) => x.acc < 0.8)
      .sort((a, b) => a.acc - b.acc || b.seen - a.seen)
      .slice(0, n);
  HL.streakDays = () => {
    const set = new Set(state.days);
    let n = 0;
    const d = new Date();
    if (!set.has(HL.today())) d.setDate(d.getDate() - 1); // streak still alive if you studied yesterday
    for (;;) {
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (!set.has(k)) break;
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  };

  // ---------- Theme ----------
  HL.applyTheme = async (mode) => {
    let dark;
    try { dark = await window.histolab?.setTheme(mode); } catch {}
    if (dark === undefined) dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (state.settings.theme === 'system') HL.applyTheme('system');
  });

  // ---------- Toast & overlays ----------
  let toastTimer;
  HL.toast = (msg) => {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  };
  HL.openOverlay = (node, onClose) => {
    const root = document.getElementById('overlay-root');
    const ov = HL.h('<div class="overlay" role="dialog" aria-modal="true"></div>');
    ov.appendChild(node);
    const close = () => {
      ov.remove();
      document.removeEventListener('keydown', onKey, true);
      onClose && onClose();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
    };
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
    document.addEventListener('keydown', onKey, true);
    root.appendChild(ov);
    (ov.querySelector('[data-autofocus]') || ov.querySelector('button'))?.focus();
    return close;
  };
  HL.overlayOpen = () => !!document.querySelector('#overlay-root .overlay');
  HL.showFigure = (tissue, slideIdx = 0) => {
    const s = tissue.slides[slideIdx] || tissue.slides[0];
    const card = HL.h(`<div class="overlay-card">
      <div class="overlay-head"><div><h3>${HL.esc(tissue.name)}</h3><div class="faint" style="font-size:12.5px">Original labeled figure from the textbook</div></div>
      <button class="btn small" data-close data-autofocus>Close <kbd>Esc</kbd></button></div>
      <div class="overlay-body"><img alt="Labeled figure: ${HL.esc(tissue.name)}" src="${HL.slideUrl(s.figure)}"></div>
      <div class="overlay-foot">${HL.esc(s.credit)}. CC BY‑NC‑SA 4.0.</div></div>`);
    const close = HL.openOverlay(card);
    card.querySelector('[data-close]').onclick = close;
  };
  HL.confirm = (title, text, okLabel, danger) =>
    new Promise((resolve) => {
      const d = HL.h(`<div class="dialog"><h2>${HL.esc(title)}</h2><p>${HL.esc(text)}</p>
        <div class="actions"><button class="btn" data-no data-autofocus>Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${HL.esc(okLabel)}</button></div></div>`);
      let result = false;
      const close = HL.openOverlay(d, () => resolve(result));
      d.querySelector('[data-no]').onclick = () => close();
      d.querySelector('[data-yes]').onclick = () => { result = true; close(); };
    });

  // ---------- Router ----------
  let current = null;
  HL.toHash = (hash) => {
    if (!window.HISTOLAB_WEB) return hash;
    // Web build: only plain '#name' hashes survive the artifact viewer, so '#/tissue/x' becomes '#tissue-x'.
    const m = hash.match(/^#\/([a-z]+)\/?(.*)$/);
    if (!m) return hash;
    const name = m[1] === 'settings' ? 'about' : m[1];
    return '#' + name + (m[2] ? '-' + m[2] : '');
  };
  HL.go = (hash) => { hash = HL.toHash(hash); if (location.hash === hash) HL.route(); else location.hash = hash; };
  HL.route = () => {
    const raw = location.hash.replace(/^#\/?/, '') || 'home';
    let name, params;
    if (raw.includes('/')) [name, ...params] = raw.split('/');
    else { const i = raw.indexOf('-'); name = i < 0 ? raw : raw.slice(0, i); params = i < 0 ? [] : [raw.slice(i + 1)]; }
    if (name === 'about') name = 'settings';
    const view = HL.views[name] || HL.views.home;
    if (current && current.destroy) current.destroy();
    document.getElementById('overlay-root').innerHTML = '';
    const host = document.getElementById('view');
    host.innerHTML = '';
    host.scrollTop = 0;
    current = view(host, params.map(decodeURIComponent)) || null;
    document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === name || (name === 'tissue' && a.dataset.nav === 'library') || (name === 'set' && a.dataset.nav === 'compare') || (name === 'run' && a.dataset.nav === 'quiz') || (name === 'learn' && a.dataset.nav === 'learn') || (name === 'results' && a.dataset.nav === 'quiz')));
    host.focus({ preventScroll: true });
  };
  window.addEventListener('hashchange', HL.route);
})();
