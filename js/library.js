/* Slide box: browse every tissue, and the single‑tissue study view. */
(function () {
  let lastQuery = '', lastSystem = 'All';

  HL.views.library = (host) => {
    const page = HL.h(`<div class="page">
      <div class="page-head"><div><h1>Slide box</h1><p>Every slide in HistoLab with the features that identify it. Use it to study before a quiz or to check a slide you missed.</p></div></div>
      <div class="lib-tools">
        <input class="search" type="search" placeholder="Search tissues, organs, cells" data-q aria-label="Search slides">
        <div class="chips" data-sys>${['All', ...HL.systems].map((s) => `<button class="chip" data-s="${HL.esc(s)}" aria-pressed="false">${HL.esc(s)}</button>`).join('')}</div>
      </div>
      <div data-results></div>
    </div>`);
    const results = page.querySelector('[data-results]');
    const q = page.querySelector('[data-q]');
    q.value = lastQuery;

    const render = () => {
      const term = q.value.trim().toLowerCase();
      lastQuery = q.value;
      page.querySelectorAll('[data-s]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === lastSystem)));
      const list = HL.tissues.filter((t) =>
        (lastSystem === 'All' || t.system === lastSystem) &&
        (!term || [t.name, t.aka, t.system, ...(t.locations || [])].join(' ').toLowerCase().includes(term))
      );
      results.innerHTML = list.length
        ? `<div class="tissue-grid">${list.map((t) => {
            const m = HL.mastery(t.id);
            return `<button class="panel tissue-card" data-id="${t.id}"><img src="${HL.thumb(t)}" alt="" loading="lazy"><div class="meta"><b>${HL.esc(t.name)}</b><span><i class="mastery-dot ${m}"></i>${HL.esc(t.system)}</span></div></button>`;
          }).join('')}</div>`
        : `<div class="empty">No slides match “${HL.esc(q.value)}”. Try an organ name like “trachea” or a cell like “neutrophil”.</div>`;
      results.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => HL.go('#/tissue/' + b.dataset.id)));
    };
    q.oninput = render;
    page.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { lastSystem = b.dataset.s; render(); }));
    render();
    host.appendChild(page);
    if (!lastQuery) setTimeout(() => q.focus(), 0);
  };

  HL.views.tissue = (host, [id]) => {
    const t = HL.byId[id];
    if (!t) { HL.go('#/library'); return; }
    const rec = HL.store.rec(t.id);
    const m = HL.mastery(t.id);
    const looks = [...new Set(t.compareSets.flatMap((sid) => HL.setById[sid].members))].filter((x) => x !== t.id).map((x) => HL.byId[x]);

    const root = HL.h(`<div class="detail">
      <section class="detail-stage">
        <div class="run-top"><button class="btn ghost small" data-back style="color:var(--stage-ink)">${HL.icon.arrowL} Back</button><span class="faint" style="color:#8f97ad">${HL.esc(t.system)}</span></div>
        <div class="viewer-wrap" data-viewer>
          ${t.slides.length > 1 ? `<div class="slide-dots">${t.slides.map((_, k) => `<button data-slide="${k}" aria-pressed="${k === 0}" title="Slide ${k + 1}">${k + 1}</button>`).join('')}</div>` : ''}
        </div>
      </section>
      <aside class="detail-panel">
        <div class="answer-name">${HL.esc(t.name)}</div>
        ${t.aka ? `<div class="answer-aka">${HL.esc(t.aka)}</div>` : ''}
        <p style="margin-top:14px;color:var(--ink-2)">${HL.esc(t.summary)}</p>
        <div class="mini-label">How to recognize it</div>
        <ul class="features">${t.features.map((f) => `<li>${HL.esc(f)}</li>`).join('')}</ul>
        <dl class="kv">
          <dt>Stain</dt><dd>${HL.esc(t.stain)}</dd>
          <dt>Magnification</dt><dd>${HL.esc(t.mag)}</dd>
          <dt>Found in</dt><dd>${HL.esc((t.locations || []).join(', '))}</dd>
          <dt>Function</dt><dd>${HL.esc(t.function || '')}</dd>
          <dt>Your record</dt><dd>${rec ? `${rec.correct} of ${rec.seen} correct, ${HL.masteryLabel[m].toLowerCase()}` : 'Not quizzed yet'}</dd>
        </dl>
        ${HL.topicsForTissue(t.id).length ? `<div class="mini-label">Read about it</div><div style="display:flex;gap:8px;flex-wrap:wrap">${HL.topicsForTissue(t.id).map((lt) => `<button class="btn small" data-topic="${lt.id}">${HL.esc(lt.title)}</button>`).join('')}</div>` : ''}
        <div style="display:flex;gap:8px;margin-top:18px;flex-wrap:wrap">
          <button class="btn" data-fig>${HL.icon.figure} Labeled figure</button>
          <button class="btn" data-quizone>Quiz me on this and its look‑alikes</button>
        </div>
        ${looks.length ? `<div class="mini-label">Often confused with</div><div class="lookalikes">${looks.map((l) => {
          const s = t.compareSets.map((sid) => HL.setById[sid]).find((x) => x.members.includes(l.id));
          return `<button class="lookalike" data-set="${s.id}"><img src="${HL.thumb(l)}" alt=""><span><b style="font-weight:500">${HL.esc(l.name)}</b><br><span class="faint" style="font-size:12px">Compare side by side</span></span></button>`;
        }).join('')}</div>` : ''}
        <div class="credit" data-credit></div>
      </aside>
    </div>`);
    host.appendChild(root);

    const viewer = new HL.Viewer(root.querySelector('[data-viewer]'), { navigator: true });
    let cur = 0;
    const show = (k) => {
      cur = k;
      viewer.open(HL.slideUrl(t.slides[k].file), { pins: t.slides[k].pins });
      if (t.slides[k].pins.length) viewer.toggleLabels(true);
      root.querySelector('[data-credit]').textContent = t.slides[k].credit + '. CC BY‑NC‑SA 4.0. Cropped, with annotation lines removed.';
      root.querySelectorAll('[data-slide]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.slide === k)));
    };
    root.querySelectorAll('[data-slide]').forEach((b) => (b.onclick = () => show(+b.dataset.slide)));
    show(0);
    root.querySelector('[data-back]').onclick = () => history.back();
    root.querySelector('[data-fig]').onclick = () => HL.showFigure(t, cur);
    root.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => HL.go('#/set/' + b.dataset.set)));
    root.querySelectorAll('[data-topic]').forEach((b) => (b.onclick = () => HL.go('#/learn/' + b.dataset.topic)));
    root.querySelector('[data-quizone]').onclick = () => {
      const ids = looks.length ? [t.id, ...looks.map((l) => l.id)] : [t.id, ...HL.tissues.filter((x) => x.system === t.system && x.id !== t.id && x.category === t.category).map((x) => x.id)];
      HL.startQuiz({ mode: 'practice', ids, count: Math.max(6, ids.length * 2), restrictOptions: ids.length >= 4 ? ids : undefined, label: t.name });
    };
    return { destroy() { viewer.destroy(); } };
  };
})();
