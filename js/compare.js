/* Compare: list of look‑alike sets and the side‑by‑side view. */
(function () {
  HL.views.compare = (host) => {
    const groups = [];
    HL.sets.forEach((s) => {
      let g = groups.find((x) => x.name === s.group);
      if (!g) groups.push((g = { name: s.group, sets: [] }));
      g.sets.push(s);
    });
    groups.sort((a, b) => HL.systems.indexOf(a.name) - HL.systems.indexOf(b.name));
    const page = HL.h(`<div class="page">
      <div class="page-head"><div><h1>Compare</h1><p>The slides students mix up most, side by side. Zoom in one and the others follow, so you look at the same detail in each.</p></div></div>
      <div class="set-groups">${groups.map((g) => `<section class="set-group"><h2>${HL.esc(g.name)}</h2><div class="set-grid">${g.sets.map((s) => `
        <button class="panel set-card" data-set="${s.id}">
          <div class="thumbs" style="grid-template-columns:repeat(${s.members.length},1fr)">${s.members.map((m) => `<img src="${HL.thumb(HL.byId[m])}" alt="">`).join('')}</div>
          <div class="meta"><b>${HL.esc(s.title)}</b><span>${s.members.length} slides, ${s.rows.length} differences</span></div>
        </button>`).join('')}</div></section>`).join('')}</div>
    </div>`);
    page.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => HL.go('#/set/' + b.dataset.set)));
    host.appendChild(page);
  };

  HL.views.set = (host, [id]) => {
    const set = HL.setById[id];
    if (!set) { HL.go('#/compare'); return; }
    const members = set.members.map((m) => HL.byId[m]);
    let linked = true, blind = false;
    const letters = 'ABCD';
    const nameOf = (i) => {
      if (!blind) return members[i].name;
      const order = [...root.querySelectorAll('.cmp-pane')].map((p) => +p.dataset.pane);
      return 'Slide ' + letters[order.indexOf(i)];
    };

    const root = HL.h(`<div class="cmp">
      <div class="cmp-head">
        <button class="btn ghost small" data-back>${HL.icon.arrowL} All sets</button>
        <h1>${HL.esc(set.title)}</h1>
        <label class="toggle" title="Zoom and pan all slides together"><input type="checkbox" data-link checked> Link viewers</label>
        <label class="toggle" title="Hide the names and test yourself"><input type="checkbox" data-blind> Hide names</label>
        <button class="btn small primary" data-quiz>Quiz me on this set</button>
      </div>
      <div class="cmp-stage" style="grid-template-columns:repeat(${members.length},1fr)">${members.map((m, i) => `
        <div class="cmp-pane" data-pane="${i}"><div class="pane-name" data-name="${i}"></div>
        ${m.slides.length > 1 ? `<div class="slide-dots">${m.slides.map((_, k) => `<button data-slide="${k}" aria-pressed="${k === 0}" title="Slide ${k + 1}">${k + 1}</button>`).join('')}</div>` : ''}</div>`).join('')}
      </div>
      <div class="cmp-body"><div class="cmp-body-inner">
        <div class="panel" style="overflow:hidden" data-table><table class="diff-table"><thead><tr><th></th>${members.map((_, i) => `<th data-th="${i}"></th>`).join('')}</tr></thead>
          <tbody>${set.rows.map((r) => `<tr><th>${HL.esc(r.feature)}</th>${r.values.map((v) => `<td>${HL.esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <div class="blind-note" data-blindnote hidden><h3>Names hidden</h3><p>Decide what each slide is from the images alone, then reveal the table and clues to check yourself.</p><button class="btn primary small" data-reveal style="margin-top:12px">Reveal answers</button></div>
        <div data-answers>
          <div class="clue"><h3>The fastest clue</h3><p>${HL.esc(set.keyClue)}</p></div>
          ${set.pitfall ? `<div class="pitfall"><h3>Common trap</h3><p>${HL.esc(set.pitfall)}</p></div>` : ''}
          <div class="mini-label">Study each slide</div>
          <div class="lookalikes">${members.map((m) => `<button class="lookalike" data-tissue="${m.id}"><img src="${HL.thumb(m)}" alt=""><span><b style="font-weight:500">${HL.esc(m.name)}</b><br><span class="faint" style="font-size:12px">${HL.masteryLabel[HL.mastery(m.id)]}</span></span></button>`).join('')}</div>
        </div>
      </div></div>
    </div>`);
    host.appendChild(root);

    const viewers = members.map((m, i) => {
      const v = new HL.Viewer(root.querySelector(`[data-pane="${i}"]`), { compact: true });
      v.open(HL.slideUrl(m.slides[0].file), { pins: m.slides[0].pins });
      return v;
    });
    HL.linkViewers(viewers, () => linked);

    const paintNames = () => {
      members.forEach((m, i) => {
        root.querySelector(`[data-name="${i}"]`).textContent = nameOf(i);
        root.querySelector(`[data-th="${i}"]`).textContent = nameOf(i);
      });
      viewers.forEach((v) => v.allowLabels(!blind));
      root.querySelector('[data-table]').hidden = blind;
      root.querySelector('[data-answers]').hidden = blind;
      root.querySelector('[data-blindnote]').hidden = !blind;
      root.querySelector('.cmp-body-inner').style.gridTemplateColumns = blind ? '1fr' : '';
    };
    root.querySelector('[data-reveal]').onclick = () => { blind = false; root.querySelector('[data-blind]').checked = false; paintNames(); };
    paintNames();

    root.querySelectorAll('.slide-dots').forEach((dots) => {
      const i = +dots.parentElement.dataset.pane;
      dots.querySelectorAll('[data-slide]').forEach((b) => (b.onclick = () => {
        dots.querySelectorAll('[data-slide]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        viewers[i].open(HL.slideUrl(members[i].slides[+b.dataset.slide].file), { pins: members[i].slides[+b.dataset.slide].pins });
      }));
    });
    root.querySelector('[data-link]').onchange = (e) => { linked = e.target.checked; };
    root.querySelector('[data-blind]').onchange = (e) => {
      blind = e.target.checked;
      // Shuffle the panes so the familiar left‑to‑right order gives nothing away.
      const stage = root.querySelector('.cmp-stage');
      const panes = [...stage.children];
      (blind ? HL.shuffle(panes) : panes.sort((a, b) => a.dataset.pane - b.dataset.pane)).forEach((p) => stage.appendChild(p));
      paintNames();
    };
    root.querySelector('[data-back]').onclick = () => HL.go('#/compare');
    root.querySelectorAll('[data-tissue]').forEach((b) => (b.onclick = () => HL.go('#/tissue/' + b.dataset.tissue)));
    root.querySelector('[data-quiz]').onclick = () =>
      HL.startQuiz({ mode: 'practice', ids: set.members, count: Math.max(6, set.members.length * 3), restrictOptions: set.members, label: set.title });

    return { destroy() { viewers.forEach((v) => v.destroy()); } };
  };
})();
