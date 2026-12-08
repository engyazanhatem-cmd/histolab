/* Quiz: setup, run, results. */
(function () {
  const MODES = {
    practice: { label: 'Practice', desc: 'Hints and instant feedback after every slide, with the features that identify it.' },
    exam: { label: 'Practical exam', desc: 'A timer on every slide, no hints. You see your results at the end, like the real practical.' },
    weak: { label: 'Weak spots', desc: 'Picks the slides you get wrong most and the ones you have not seen yet. Instant feedback.' },
  };
  HL.MODES = MODES;

  // ---------- Question building ----------
  function sharedSets(a, b) {
    return HL.sets.filter((s) => s.members.includes(a) && s.members.includes(b));
  }

  function distractors(correctId, n = 3, restrictTo) {
    const c = HL.byId[correctId];
    let pool = HL.tissues.filter((t) => t.id !== correctId && t.category === c.category);
    if (restrictTo && restrictTo.length) {
      const inSet = pool.filter((t) => restrictTo.includes(t.id));
      if (inSet.length >= n) pool = inSet;
    }
    // Tiered: true look‑alikes first (shared compare sets), then same system, then anything of the same kind.
    const tier1 = HL.shuffle(pool.filter((t) => sharedSets(correctId, t.id).length).map((t) => t.id));
    const tier2 = HL.shuffle(pool.filter((t) => !tier1.includes(t.id) && t.system === c.system).map((t) => t.id));
    const tier3 = HL.shuffle(pool.filter((t) => !tier1.includes(t.id) && !tier2.includes(t.id)).map((t) => t.id));
    const out = tier1.slice(0, 2);
    for (const id of [...tier2, ...tier1.slice(2), ...tier3]) { if (out.length >= n) break; if (!out.includes(id)) out.push(id); }
    return out;
  }

  function weightedSample(ids, n) {
    const items = ids.map((id) => ({ id, w: HL.weakWeight(id) }));
    const out = [];
    while (out.length < n && items.length) {
      const total = items.reduce((a, b) => a + b.w, 0);
      let r = Math.random() * total;
      let i = 0;
      for (; i < items.length - 1; i++) { r -= items[i].w; if (r <= 0) break; }
      out.push(items[i].id);
      items.splice(i, 1);
    }
    return out;
  }

  function buildQuestions({ ids, count, mode, restrictOptions }) {
    const st = HL.store.state.settings;
    let order = [];
    if (mode === 'weak') order = weightedSample(ids, Math.min(count, ids.length));
    else order = HL.shuffle(ids).slice(0, Math.min(count, ids.length));
    // If more questions than tissues were requested, top up with repeats (different slide where possible).
    while (order.length < count) {
      const extra = mode === 'weak' ? weightedSample(ids, Math.min(count - order.length, ids.length)) : HL.shuffle(ids).slice(0, count - order.length);
      order = order.concat(extra);
    }
    // Avoid the same tissue back‑to‑back.
    for (let i = 1; i < order.length; i++) {
      if (order[i] === order[i - 1]) {
        const j = order.findIndex((x, k) => k > i && x !== order[i - 1]);
        if (j > -1) [order[i], order[j]] = [order[j], order[i]];
      }
    }
    const usedSlide = {};
    return order.map((id) => {
      const t = HL.byId[id];
      const used = (usedSlide[id] ||= []);
      let choices = t.slides.map((_, i) => i).filter((i) => !used.includes(i));
      if (!choices.length) { usedSlide[id] = []; choices = t.slides.map((_, i) => i); }
      const slideIdx = HL.pick(choices);
      usedSlide[id].push(slideIdx);
      const rot = st.randomOrientation ? HL.pick([0, 0, 90, 180, 270]) : 0;
      const flip = st.randomOrientation ? Math.random() < 0.3 : false;
      return { tissueId: id, slideIdx, rotation: rot, flip, options: HL.shuffle([id, ...distractors(id, 3, restrictOptions)]), answer: null, correct: false, hintUsed: false, ms: 0 };
    });
  }

  HL.startQuiz = (cfg) => {
    const mode = cfg.mode || 'practice';
    const ids = (cfg.ids || HL.tissues.map((t) => t.id)).filter((id) => HL.byId[id]);
    if (!ids.length) return HL.toast('Pick at least one system first');
    HL.session = {
      mode,
      label: cfg.label || MODES[mode].label,
      modeLabel: MODES[mode].label,
      questions: buildQuestions({ ids, count: cfg.count || 15, mode, restrictOptions: cfg.restrictOptions }),
      idx: 0,
      startedAt: Date.now(),
      examSeconds: HL.store.setting('examSeconds'),
      finished: false,
    };
    HL.go('#/run');
  };

  // ---------- Setup view ----------
  HL.views.quiz = (host) => {
    const st = HL.store.state;
    const last = st.lastSetup || {};
    let systems = new Set(last.systems && last.systems.length ? last.systems.filter((s) => HL.systems.includes(s)) : HL.systems);
    let mode = last.mode || 'practice';
    let count = last.count || st.settings.defaultCount;
    const counts = [10, 15, 20, 30];

    const page = HL.h(`<div class="page">
      <div class="page-head"><div><h1>Quiz</h1><p>Every slide is a real micrograph. Zoom with the objective buttons, then pick the tissue or cell.</p></div></div>
      <div class="setup">
        <div class="panel">
          <div class="block"><h3>Mode</h3><div class="desc">You can switch modes any time; progress is saved either way.</div>
            <div class="mode-options">${Object.entries(MODES).map(([k, m]) => `<button class="mode-opt" data-mode="${k}" aria-pressed="false"><span class="radio"></span><span><strong>${m.label}</strong><span>${m.desc}</span></span></button>`).join('')}</div>
          </div>
          <div class="block"><div class="row-between"><h3>Systems</h3><span><button class="link-btn" data-all>Select all</button><span class="faint"> &nbsp;/&nbsp; </span><button class="link-btn" data-none>Clear</button></span></div>
            <div class="desc">Only slides from the selected systems are asked.</div>
            <div class="chips" data-systems>${HL.systems.map((s) => `<button class="chip" data-sys="${HL.esc(s)}" aria-pressed="false">${HL.esc(s)}<span class="count">${HL.tissues.filter((t) => t.system === s).length}</span></button>`).join('')}</div>
          </div>
          <div class="block"><h3>Number of slides</h3><div class="desc">Longer runs repeat tissues with a different slide or orientation.</div>
            <div class="seg" data-count>${counts.map((c) => `<button data-c="${c}" aria-pressed="false">${c}</button>`).join('')}</div>
          </div>
        </div>
        <div class="panel panel-pad summary-card">
          <h3 style="margin-bottom:14px">This run</h3>
          <dl>
            <dt>Mode</dt><dd data-s-mode></dd>
            <dt>Slides</dt><dd data-s-count></dd>
            <dt>Tissues in pool</dt><dd data-s-pool></dd>
            <dt>Time limit</dt><dd data-s-time></dd>
          </dl>
          <button class="btn primary large" style="width:100%;margin-top:20px" data-start>Start quiz</button>
          <div class="faint" style="font-size:12.5px;margin-top:14px;line-height:1.6">Keys: <kbd>1</kbd>–<kbd>4</kbd> answer, <kbd>H</kbd> hint, <kbd>Enter</kbd> next, <kbd>Q</kbd>–<kbd>R</kbd> objectives, <kbd>L</kbd> labels after answering, <kbd>F</kbd> labeled figure</div>
        </div>
      </div>
    </div>`);

    const pool = () => HL.tissues.filter((t) => systems.has(t.system)).map((t) => t.id);
    const refresh = () => {
      page.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
      page.querySelectorAll('[data-sys]').forEach((b) => b.setAttribute('aria-pressed', String(systems.has(b.dataset.sys))));
      page.querySelectorAll('[data-c]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.c === count)));
      page.querySelector('[data-s-mode]').textContent = MODES[mode].label;
      page.querySelector('[data-s-count]').textContent = count;
      const p = pool().length;
      page.querySelector('[data-s-pool]').textContent = p;
      page.querySelector('[data-s-time]').textContent = mode === 'exam' ? st.settings.examSeconds + ' s per slide' : 'None';
      page.querySelector('[data-start]').disabled = !p;
    };
    page.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { mode = b.dataset.mode; refresh(); }));
    page.querySelectorAll('[data-sys]').forEach((b) => (b.onclick = () => { systems.has(b.dataset.sys) ? systems.delete(b.dataset.sys) : systems.add(b.dataset.sys); refresh(); }));
    page.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { count = +b.dataset.c; refresh(); }));
    page.querySelector('[data-all]').onclick = () => { systems = new Set(HL.systems); refresh(); };
    page.querySelector('[data-none]').onclick = () => { systems = new Set(); refresh(); };
    page.querySelector('[data-start]').onclick = () => {
      st.lastSetup = { mode, systems: [...systems], count };
      HL.store.save();
      HL.startQuiz({ mode, ids: pool(), count });
    };
    refresh();
    host.appendChild(page);
  };

  // ---------- Run view ----------
  HL.views.run = (host) => {
    const S = HL.session;
    if (!S || S.finished) { HL.go('#/quiz'); return; }
    const instant = S.mode !== 'exam';

    const root = HL.h(`<div class="run">
      <section class="run-stage">
        <div class="run-top">
          <button class="btn ghost small" data-quit style="color:var(--stage-ink)">${HL.icon.arrowL} End</button>
          <span class="qnum" data-qnum></span>
          <div class="progress-track" data-track>${S.questions.map(() => '<i></i>').join('')}</div>
          <span class="timer" data-timer></span>
        </div>
        <div class="viewer-wrap" data-viewer><div class="slide-label" data-label></div></div>
      </section>
      <aside class="run-panel">
        <div class="run-panel-scroll" data-panel></div>
        <div class="run-panel-foot" data-foot></div>
      </aside>
    </div>`);
    host.appendChild(root);

    const viewer = new HL.Viewer(root.querySelector('[data-viewer]'), { navigator: HL.store.setting('showNavigator') });
    const panel = root.querySelector('[data-panel]');
    const foot = root.querySelector('[data-foot]');
    let state = 'answering'; // answering | revealed
    let qStart = 0, timerId = null, selected = null;

    const q = () => S.questions[S.idx];
    const tissue = () => HL.byId[q().tissueId];

    function paintTrack() {
      root.querySelectorAll('[data-track] i').forEach((el, i) => {
        const qq = S.questions[i];
        el.className = i === S.idx && !qq.answer ? 'cur' : !qq.answer ? '' : qq.answer === '__skip' ? 'done-skip' : instant ? (qq.correct ? 'done-ok' : 'done-bad') : 'done-ans';
      });
      root.querySelector('[data-qnum]').textContent = `Slide ${S.idx + 1} of ${S.questions.length}`;
    }

    function load() {
      state = 'answering';
      selected = null;
      const qq = q(), t = tissue();
      viewer.allowLabels(false);
      viewer.open(HL.slideUrl(t.slides[qq.slideIdx].file), { rotation: qq.rotation, flip: qq.flip, pins: t.slides[qq.slideIdx].pins });
      root.querySelector('[data-label]').textContent = `Slide ${S.idx + 1}${qq.rotation || qq.flip ? ', orientation randomized' : ''}`;
      paintTrack();
      renderQuestion();
      qStart = Date.now();
      if (!instant) startTimer();
    }

    function startTimer() {
      clearInterval(timerId);
      const el = root.querySelector('[data-timer]');
      const limit = S.examSeconds * 1000;
      const tick = () => {
        const left = limit - (Date.now() - qStart);
        el.textContent = HL.fmtTime(left / 1000);
        el.classList.toggle('low', left < 10000);
        if (left <= 0) { clearInterval(timerId); finalize(selected || '__skip'); }
      };
      tick();
      timerId = setInterval(tick, 250);
    }

    function renderQuestion() {
      const qq = q(), t = tissue();
      const what = t.category === 'cell' ? 'Identify the white blood cell in the center of the field' : 'Identify the tissue or organ';
      panel.innerHTML = `<div class="prompt">${t.category === 'cell' ? 'Which cell is this?' : 'What is this slide?'}</div>
        <div class="prompt-sub">${what}${t.category === 'cell' ? '' : '. Start at low power, then zoom in.'}</div>
        <div class="options">${qq.options.map((id, i) => `<button class="opt" data-opt="${id}"><span class="k">${i + 1}</span><span>${HL.esc(HL.byId[id].name)}</span><span class="mark"></span></button>`).join('')}</div>
        <div data-hint></div>`;
      panel.querySelectorAll('[data-opt]').forEach((b) => (b.onclick = () => choose(b.dataset.opt)));
      foot.innerHTML = instant
        ? `<button class="btn ghost" data-hintbtn>${HL.icon.bulb} Hint <kbd>H</kbd></button><button class="btn" data-skip>Show answer</button>`
        : `<span class="faint" style="font-size:13px">Pick an answer, then continue</span><button class="btn primary" data-next disabled>Next <kbd>Enter</kbd></button>`;
      foot.querySelector('[data-hintbtn]')?.addEventListener('click', showHint);
      foot.querySelector('[data-skip]')?.addEventListener('click', () => finalize('__skip'));
      foot.querySelector('[data-next]')?.addEventListener('click', () => selected && finalize(selected));
    }

    function showHint() {
      if (state !== 'answering' || !instant) return;
      q().hintUsed = true;
      panel.querySelector('[data-hint]').innerHTML = `<div class="hint-box"><b>Hint.</b> ${HL.esc(tissue().hint)}</div>`;
    }

    function choose(id) {
      if (state !== 'answering') return;
      if (instant) return finalize(id);
      selected = id;
      panel.querySelectorAll('[data-opt]').forEach((b) => b.classList.toggle('selected', b.dataset.opt === id));
      foot.querySelector('[data-next]').disabled = false;
    }

    function finalize(answer) {
      if (state !== 'answering') return;
      clearInterval(timerId);
      const qq = q();
      qq.answer = answer;
      qq.correct = answer === qq.tissueId;
      qq.ms = Date.now() - qStart;
      HL.store.record(qq.tissueId, qq.correct);
      if (instant) { state = 'revealed'; reveal(); paintTrack(); }
      else next();
    }

    function reveal() {
      const qq = q(), t = tissue();
      panel.querySelectorAll('[data-opt]').forEach((b) => {
        b.disabled = true;
        const id = b.dataset.opt;
        if (id === qq.tissueId) { b.classList.add('correct'); b.querySelector('.mark').outerHTML = `<span class="mark" style="color:var(--ok)">${HL.icon.check.replace('<svg', '<svg style="width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4"')}</span>`; }
        else if (id === qq.answer) b.classList.add('wrong');
        else b.classList.add('dim');
      });
      const chosen = qq.answer !== '__skip' ? HL.byId[qq.answer] : null;
      let tell = '';
      if (!qq.correct && chosen) {
        const set = sharedSets(t.id, chosen.id)[0];
        tell = `<div class="tell-apart"><h4>${HL.esc(chosen.name)} vs ${HL.esc(t.name)}</h4>
          <p>${HL.esc(set ? set.keyClue : 'What ' + chosen.name.toLowerCase() + ' looks like: ' + chosen.summary)}</p>
          <div class="row-between"><button class="link-btn" data-peek>See ${HL.esc(chosen.name.toLowerCase())}</button>${set ? `<span class="faint" style="font-size:12px">From compare set: ${HL.esc(set.title)}</span>` : ''}</div></div>`;
      }
      const verdict = qq.correct
        ? `<div class="verdict ok">${HL.icon.check}<div><div class="vt">Correct${qq.hintUsed ? ', with a hint' : ''}</div><div class="vs">${Math.round(qq.ms / 1000)} s on this slide</div></div></div>`
        : `<div class="verdict bad">${HL.icon.cross}<div><div class="vt">${chosen ? 'Not quite' : 'Answer revealed'}</div><div class="vs">${chosen ? 'You chose ' + HL.esc(chosen.name) : 'Counted as a miss so it comes back in Weak spots'}</div></div></div>`;
      const after = panel.querySelector('.options');
      const fb = HL.h(`<div>
        ${verdict}
        <div class="answer-name">${HL.esc(t.name)}</div>
        ${t.aka ? `<div class="answer-aka">${HL.esc(t.aka)}</div>` : ''}
        <div class="mini-label">How to recognize it</div>
        <ul class="features">${t.features.map((f) => `<li>${HL.esc(f)}</li>`).join('')}</ul>
        ${tell}
      </div>`);
      panel.querySelector('.prompt').remove();
      panel.querySelector('.prompt-sub').remove();
      panel.querySelector('[data-hint]').remove();
      panel.prepend(fb);
      after.style.marginTop = '18px';
      panel.scrollTop = 0;
      fb.querySelector('[data-peek]')?.addEventListener('click', () => peek(chosen));
      const last = S.idx === S.questions.length - 1;
      viewer.allowLabels(true);
      if (viewer.hasPins()) viewer.toggleLabels(true);
      foot.innerHTML = `<button class="btn ghost" data-fig>${HL.icon.figure} Labeled figure <kbd>F</kbd></button><button class="btn primary" data-next>${last ? 'See results' : 'Next slide'} <kbd>Enter</kbd></button>`;
      foot.querySelector('[data-fig]').onclick = () => HL.showFigure(t, qq.slideIdx);
      foot.querySelector('[data-next]').onclick = next;
      foot.querySelector('[data-next]').focus();
    }

    function peek(t) {
      const card = HL.h(`<div class="overlay-card" style="width:min(900px,100%)">
        <div class="overlay-head"><div><h3>${HL.esc(t.name)}</h3><div class="faint" style="font-size:12.5px">${HL.esc(t.summary)}</div></div><button class="btn small" data-close data-autofocus>Close <kbd>Esc</kbd></button></div>
        <div class="overlay-body" style="background:var(--stage)"><img src="${HL.thumb(t)}" alt="${HL.esc(t.name)}" style="max-height:60vh"></div>
        <div class="overlay-foot">${HL.esc(t.slides[0].credit)}</div></div>`);
      const close = HL.openOverlay(card);
      card.querySelector('[data-close]').onclick = close;
    }

    function next() {
      if (S.idx < S.questions.length - 1) { S.idx++; load(); }
      else finish();
    }

    function finish() {
      S.finished = true;
      S.endedAt = Date.now();
      const answered = S.questions.filter((x) => x.answer);
      HL.store.addSession({
        date: new Date().toISOString(), mode: S.mode, modeLabel: S.modeLabel, label: S.label,
        total: S.questions.length, correct: answered.filter((x) => x.correct).length,
        durationSec: Math.round((S.endedAt - S.startedAt) / 1000),
      });
      HL.go('#/results');
    }

    async function quit() {
      const done = S.questions.filter((x) => x.answer).length;
      if (!done) { HL.session = null; HL.go('#/quiz'); return; }
      const ok = await HL.confirm('End this quiz?', `You answered ${done} of ${S.questions.length} slides. Your answers so far are saved and you will see the results for them.`, 'End and see results');
      if (ok) {
        S.questions = S.questions.filter((x) => x.answer);
        finish();
      }
    }
    root.querySelector('[data-quit]').onclick = quit;

    function onKey(e) {
      if (HL.overlayOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest && e.target.closest('button:not(.opt)') && (e.key === 'Enter' || e.key === ' ')) return; // let focused buttons act normally
      const k = e.key.toLowerCase();
      let handled = true;
      if (state === 'answering' && /^[1-4]$/.test(k)) { const id = q().options[+k - 1]; if (id) choose(id); }
      else if (k === 'h') showHint();
      else if (k === 'enter' || (k === ' ' && state === 'revealed')) {
        if (state === 'revealed') next();
        else if (!instant && selected) finalize(selected);
      } else if (k === 'f') { if (state === 'revealed') HL.showFigure(tissue(), q().slideIdx); }
      else if ('qwer'.includes(k) && k.length === 1) viewer.objective('qwer'.indexOf(k));
      else if (k === 'l') viewer.toggleLabels();
      else if (k === 'escape') quit();
      else handled = false;
      if (handled) { e.preventDefault(); e.stopPropagation(); }
    }
    // Capture phase so OpenSeadragon's own key handling (w = pan up, etc.) does not fire for our shortcuts.
    document.addEventListener('keydown', onKey, true);

    load();
    return {
      destroy() {
        clearInterval(timerId);
        document.removeEventListener('keydown', onKey, true);
        viewer.destroy();
      },
    };
  };

  // ---------- Results view ----------
  HL.views.results = (host) => {
    const S = HL.session;
    if (!S || !S.finished) { HL.go('#/quiz'); return; }
    const qs = S.questions;
    const correct = qs.filter((x) => x.correct).length;
    const pct = qs.length ? Math.round((correct / qs.length) * 100) : 0;
    const dur = Math.round((S.endedAt - S.startedAt) / 1000);
    const avg = qs.length ? Math.round(qs.reduce((a, b) => a + b.ms, 0) / qs.length / 1000) : 0;
    const wrongIds = [...new Set(qs.filter((x) => !x.correct).map((x) => x.tissueId))];
    const C = 2 * Math.PI * 52;
    const verdict = pct >= 85 ? 'Exam‑ready on this set.' : pct >= 65 ? 'Solid. A few look‑alikes to tidy up.' : 'Worth another round on the misses.';

    const page = HL.h(`<div class="page">
      <div class="page-head"><div><h1>${HL.esc(S.label)} results</h1><p>${verdict}</p></div></div>
      <div class="panel result-hero">
        <div class="ring"><svg viewBox="0 0 120 120"><circle class="bgc" cx="60" cy="60" r="52"/><circle class="fgc" cx="60" cy="60" r="52" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}"/></svg>
          <div class="val"><div><b>${pct}%</b><span>${correct} of ${qs.length}</span></div></div></div>
        <div>
          <h2>${correct === qs.length ? 'Every slide correct' : `${qs.length - correct} slide${qs.length - correct === 1 ? '' : 's'} to review`}</h2>
          <div class="result-meta"><div><b>${HL.fmtTime(dur)}</b>Total time</div><div><b>${avg} s</b>Average per slide</div><div><b>${qs.filter((x) => x.hintUsed).length}</b>Hints used</div></div>
        </div>
        <div style="display:grid;gap:8px">
          ${wrongIds.length ? '<button class="btn primary" data-retry>Retry the misses</button>' : ''}
          <button class="btn" data-again>New quiz</button>
        </div>
      </div>
      <div class="section-title"><h2>Slide by slide</h2><span class="faint" style="font-size:13px">Select a slide to study it in the slide box</span></div>
      <div class="review-list">${qs.map((x, i) => {
        const t = HL.byId[x.tissueId];
        const tag = x.answer === '__skip' ? '<span class="tag skip">Skipped</span>' : x.correct ? '<span class="tag ok">Correct</span>' : '<span class="tag bad">Missed</span>';
        const yours = x.answer && x.answer !== '__skip' && !x.correct ? `Your answer: ${HL.esc(HL.byId[x.answer].name)}` : x.correct ? `${Math.round(x.ms / 1000)} s${x.hintUsed ? ', hint used' : ''}` : 'No answer given';
        return `<button class="panel review-item" data-id="${t.id}" style="cursor:pointer;text-align:left;font:inherit;color:inherit"><img src="${HL.slideThumb(t.slides[x.slideIdx])}" alt=""><div><div class="faint" style="font-size:12px">Slide ${i + 1}</div><div class="n">${HL.esc(t.name)}</div><div class="s">${yours}</div></div>${tag}</button>`;
      }).join('')}</div>
    </div>`);
    page.querySelectorAll('.review-item').forEach((b) => (b.onclick = () => HL.go('#/tissue/' + b.dataset.id)));
    page.querySelector('[data-retry]')?.addEventListener('click', () => HL.startQuiz({ mode: 'practice', ids: wrongIds, count: Math.max(wrongIds.length, Math.min(wrongIds.length * 2, 15)), label: 'Retry' }));
    page.querySelector('[data-again]').onclick = () => HL.go('#/quiz');
    host.appendChild(page);
  };
})();
