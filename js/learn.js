/* Learn: topic-by-topic explanations (same order of topics as Pawlina's Histology: A Text and Atlas),
   an A–Z glossary, and short self-checks. */
(function () {
  const TOPICS = HL.data.learn;
  const byId = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
  HL.learnTopics = TOPICS;
  HL.learnById = byId;
  const PARTS = [...new Set(TOPICS.map((t) => t.part))];
  const learnState = () => (HL.store.state.learn ||= { read: {}, last: null, checks: {} });
  // Topics that cover a given tissue (for "Read about it" links elsewhere).
  HL.topicsForTissue = (tissueId) => TOPICS.filter((t) => t.slides.includes(tissueId));

  const icTip = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';

  function renderBlocks(blocks) {
    return blocks.map((b) => {
      if (typeof b === 'string') return `<p>${HL.esc(b)}</p>`;
      const [kind, a, c] = b;
      if (kind === 'ul') return `<ul>${a.map((x) => `<li>${HL.esc(x)}</li>`).join('')}</ul>`;
      if (kind === 'tip') return `<div class="callout">${icTip}<div><b>On the slide.</b> ${HL.esc(a)}</div></div>`;
      if (kind === 'key') return `<div class="keypoints"><h4>High-yield points</h4><ul>${a.map((x) => `<li>${HL.esc(x)}</li>`).join('')}</ul></div>`;
      if (kind === 'table') return `<table class="tbl"><thead><tr>${a.map((h) => `<th>${HL.esc(h)}</th>`).join('')}</tr></thead><tbody>${c.map((r) => `<tr>${r.map((v) => `<td>${HL.esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      return '';
    }).join('');
  }

  function navHtml(activeId) {
    const ls = learnState();
    const done = TOPICS.filter((t) => ls.read[t.id]).length;
    return `<div><h1>Learn</h1><div class="sub">Histology from methods to the ear, in textbook order</div></div>
      <div class="learn-meter"><div class="bar"><i class="b-ok" style="width:${(done / TOPICS.length) * 100}%"></i></div><div class="faint">${done} of ${TOPICS.length} topics read</div></div>
      <button class="learn-link learn-gloss-link ${activeId === 'glossary' ? 'active' : ''}" data-go="glossary"><span class="tick" style="border:0">${'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/></svg>'}</span><span>A–Z glossary</span></button>
      ${PARTS.map((p) => `<div class="learn-part">${HL.esc(p)}</div>${TOPICS.filter((t) => t.part === p).map((t) =>
        `<button class="learn-link ${t.id === activeId ? 'active' : ''}" data-go="${t.id}"><span class="tick ${ls.read[t.id] ? 'done' : ''}"></span><span>${HL.esc(t.title)}</span></button>`).join('')}`).join('')}`;
  }

  HL.views.learn = (host, [id]) => {
    const ls = learnState();
    if (!id) id = ls.last && byId[ls.last] ? ls.last : TOPICS[0].id;
    const root = HL.h(`<div class="learn"><nav class="learn-nav" data-nav-list></nav><section class="learn-main" data-main></section></div>`);
    host.appendChild(root);
    const nav = root.querySelector('[data-nav-list]');
    const main = root.querySelector('[data-main]');
    const paintNav = () => {
      nav.innerHTML = navHtml(id);
      nav.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => HL.go('#/learn/' + b.dataset.go)));
      nav.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
    };
    paintNav();
    if (id === 'glossary') renderGlossary(main);
    else renderTopic(main, byId[id] || TOPICS[0], paintNav);
  };

  function renderTopic(main, t, paintNav) {
    const ls = learnState();
    ls.last = t.id;
    HL.store.save();
    const idx = TOPICS.indexOf(t);
    const prev = TOPICS[idx - 1], next = TOPICS[idx + 1];
    const slides = t.slides.map((s) => HL.byId[s]).filter(Boolean);
    const sets = t.sets.map((s) => HL.setById[s]).filter(Boolean);
    const checks = ls.checks[t.id] || {};
    const art = HL.h(`<article class="article">
      <div class="crumb"><button class="btn small topics-btn" data-topics>All topics</button>${HL.esc(t.part)} · Topic ${idx + 1} of ${TOPICS.length}</div>
      <h1>${HL.esc(t.title)}</h1>
      <p class="lede">${HL.esc(t.summary)}</p>
      ${t.sections.map((s) => `<h2>${HL.esc(s.h)}</h2>${renderBlocks(s.blocks)}`).join('')}
      ${slides.length ? `<h2>See it on real slides</h2><div class="slide-strip">${slides.map((s) => `<button class="panel" data-tissue="${s.id}"><img src="${HL.thumb(s)}" alt="" loading="lazy"><span>${HL.esc(s.name)}</span></button>`).join('')}</div>` : ''}
      ${sets.length ? `<h2>Look-alikes to compare</h2><div class="lookalikes">${sets.map((s) => `<button class="lookalike" data-set="${s.id}"><img src="${HL.thumb(HL.byId[s.members[0]])}" alt=""><span><b style="font-weight:500">${HL.esc(s.title)}</b><br><span class="faint" style="font-size:12px">${HL.esc(s.keyClue)}</span></span></button>`).join('')}</div>` : ''}
      ${t.check.length ? `<h2>Check yourself</h2>${t.check.map((c, qi) => `<div class="panel check-q" data-q="${qi}"><div class="q">${qi + 1}. ${HL.esc(c.q)}</div>
          <div class="options">${c.options.map((o, oi) => `<button class="opt" data-o="${oi}"><span class="k">${'ABCD'[oi]}</span><span>${HL.esc(o)}</span><span class="mark"></span></button>`).join('')}</div><div class="why" hidden></div></div>`).join('')}` : ''}
      <div class="article-foot">
        ${prev ? `<button class="btn" data-go="${prev.id}">${HL.icon.arrowL} ${HL.esc(prev.title)}</button>` : '<span></span>'}
        <button class="btn ${ls.read[t.id] ? '' : 'primary'}" data-read>${ls.read[t.id] ? 'Marked as read' : 'Mark as read'}</button>
        ${next ? `<button class="btn" data-go="${next.id}">${HL.esc(next.title)} <svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>` : '<span></span>'}
      </div>
      <p class="credit">Written for HistoLab as a study companion. Topics follow the order of Pawlina, <i>Histology: A Text and Atlas</i> (9th ed.); use the textbook for full detail.</p>
    </article>`);
    main.innerHTML = '';
    main.appendChild(art);
    main.scrollTop = 0;

    art.querySelector('[data-topics]').onclick = () => main.closest('.learn').classList.toggle('nav-open');
    art.querySelectorAll('[data-tissue]').forEach((b) => (b.onclick = () => HL.go('#/tissue/' + b.dataset.tissue)));
    art.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => HL.go('#/set/' + b.dataset.set)));
    art.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => HL.go('#/learn/' + b.dataset.go)));
    art.querySelector('[data-read]').onclick = (e) => {
      ls.read[t.id] = !ls.read[t.id];
      HL.store.save();
      e.currentTarget.textContent = ls.read[t.id] ? 'Marked as read' : 'Mark as read';
      e.currentTarget.classList.toggle('primary', !ls.read[t.id]);
      paintNav();
      if (ls.read[t.id] && next) HL.toast('Marked as read. Next: ' + next.title);
    };
    // Self-check questions
    art.querySelectorAll('.check-q').forEach((box) => {
      const qi = +box.dataset.q, c = t.check[qi];
      const reveal = (chosen) => {
        box.querySelectorAll('.opt').forEach((b) => {
          b.disabled = true;
          const oi = +b.dataset.o;
          if (oi === c.answer) b.classList.add('correct');
          else if (oi === chosen) b.classList.add('wrong');
          else b.classList.add('dim');
        });
        const why = box.querySelector('.why');
        why.hidden = false;
        why.innerHTML = `<b style="color:${chosen === c.answer ? 'var(--ok)' : 'var(--bad)'}">${chosen === c.answer ? 'Correct.' : 'Not quite.'}</b> ${HL.esc(c.why)}`;
      };
      if (checks[qi] !== undefined) reveal(checks[qi]);
      box.querySelectorAll('.opt').forEach((b) => (b.onclick = () => {
        const chosen = +b.dataset.o;
        (ls.checks[t.id] ||= {})[qi] = chosen;
        HL.store.save();
        reveal(chosen);
      }));
    });
  }

  function renderGlossary(main) {
    const G = HL.data.glossary;
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const art = HL.h(`<article class="article">
      <div class="crumb"><button class="btn small topics-btn" data-topics>All topics</button>Reference</div>
      <h1>A–Z glossary</h1>
      <p class="lede">${G.length} terms you will meet in lectures and practicals, each linked to the topic that explains it.</p>
      <input class="search" type="search" placeholder="Search terms or definitions" data-q aria-label="Search glossary" style="width:100%;margin-top:18px">
      <div class="gloss-letters" data-letters></div>
      <div data-list></div>
    </article>`);
    main.innerHTML = '';
    main.appendChild(art);
    const list = art.querySelector('[data-list]');
    art.querySelector('[data-topics]').onclick = () => main.closest('.learn').classList.toggle('nav-open');
    const q = art.querySelector('[data-q]');
    const hl = (text, term) => {
      const e = HL.esc(text);
      if (!term) return e;
      const re = new RegExp('(' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      return e.replace(re, '<mark>$1</mark>');
    };
    const render = () => {
      const term = q.value.trim();
      const lc = term.toLowerCase();
      const items = G.filter((g) => !lc || g.term.toLowerCase().includes(lc) || g.def_.toLowerCase().includes(lc));
      const groups = {};
      items.forEach((g) => (groups[g.term[0].toUpperCase()] ||= []).push(g));
      art.querySelector('[data-letters]').innerHTML = letters.map((l) => `<button data-l="${l}" ${groups[l] ? '' : 'disabled'}>${l}</button>`).join('');
      art.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => art.querySelector('#gl-' + b.dataset.l)?.scrollIntoView({ behavior: 'smooth', block: 'start' })));
      list.innerHTML = items.length
        ? Object.keys(groups).sort().map((l) => `<section class="gloss-group" id="gl-${l}"><h3>${l}</h3>${groups[l].map((g) => `<div class="gloss-item"><div><b>${hl(g.term, term)}</b><br><button class="link-btn" data-topic="${g.topic}">${HL.esc(byId[g.topic]?.title || '')}</button></div><p>${hl(g.def_, term)}</p></div>`).join('')}</section>`).join('')
        : `<div class="empty">No terms match “${HL.esc(term)}”.</div>`;
      list.querySelectorAll('[data-topic]').forEach((b) => (b.onclick = () => HL.go('#/learn/' + b.dataset.topic)));
    };
    q.oninput = render;
    render();
    setTimeout(() => q.focus(), 0);
  }
})();
