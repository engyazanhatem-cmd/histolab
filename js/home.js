(function () {
  HL.views.home = (host) => {
    const st = HL.store.state;
    const seenIds = Object.keys(st.tissues).filter((id) => st.tissues[id].seen && HL.byId[id]);
    const mastered = HL.tissues.filter((t) => HL.mastery(t.id) === 'hi').length;
    const totalAns = seenIds.reduce((a, id) => a + st.tissues[id].seen, 0);
    const totalOk = seenIds.reduce((a, id) => a + st.tissues[id].correct, 0);
    const acc = totalAns ? Math.round((totalOk / totalAns) * 100) : null;
    const streak = HL.streakDays();
    const weak = HL.weakest(5);
    const lastSession = st.sessions[st.sessions.length - 1];

    const heroQuiz = HL.byId['pseudostratified'];
    const cmpA = HL.byId['dense-regular'], cmpB = HL.byId['smooth-muscle'];

    const greeting = !totalAns
      ? 'Start with a short practice quiz. HistoLab tracks every slide you answer and brings the hard ones back.'
      : lastSession
      ? `Last session: ${lastSession.correct}/${lastSession.total} correct in ${lastSession.modeLabel.toLowerCase()} mode.`
      : '';

    const page = HL.h(`<div class="page">
      <div class="page-head"><div><h1>What are we looking at today?</h1><p>${HL.esc(greeting)}</p></div></div>
      <div class="home-hero">
        <a class="mode-card" href="#quiz">
          <img class="mc-img" src="${HL.thumb(heroQuiz)}" alt="">
          <div class="mc-shade"></div>
          <div class="mc-body"><div><h2>Quiz</h2><p>Identify ${HL.tissues.length} tissues and cells from real micrographs, in practice or timed practical‑exam mode.</p></div>
          <span class="btn">Set up quiz</span></div>
        </a>
        <a class="mode-card compare-card" href="#compare">
          <div class="mc-split"><img src="${HL.thumb(cmpA)}" alt=""><img src="${HL.thumb(cmpB)}" alt=""></div>
          <div class="mc-shade"></div>
          <div class="mc-body"><div><h2>Compare</h2><p>${HL.sets.length} sets of look‑alikes side by side, with linked zoom and the one clue that tells them apart.</p></div>
          <span class="btn">Open</span></div>
        </a>
      </div>
      <div class="panel learn-strip" style="margin-top:18px;padding:16px 20px;display:flex;align-items:center;gap:18px">
        <div style="flex:1"><div style="font-weight:600">${HL.store.state.learn && HL.store.state.learn.last && HL.learnById[HL.store.state.learn.last] ? 'Continue reading: ' + HL.esc(HL.learnById[HL.store.state.learn.last].title) : 'Learn histology topic by topic'}</div>
        <div class="faint" style="font-size:13px">${HL.learnTopics.length} topics from methods to the ear, an A–Z glossary of ${HL.data.glossary.length} terms, and a short self-check after each topic.</div></div>
        <button class="btn" data-gloss>Glossary</button><button class="btn primary" data-learn>Open Learn</button>
      </div>
      <div class="home-grid">
        <div class="panel">
          <div class="panel-head"><h3>Slides that need another look</h3>${weak.length ? '<button class="btn small" data-weak>Quiz these</button>' : ''}</div>
          ${weak.length
            ? `<ul class="weak-list">${weak.map((w) => `<li data-id="${w.t.id}" style="cursor:pointer"><img src="${HL.thumb(w.t)}" alt=""><div><div class="n">${HL.esc(w.t.name)}</div><div class="s">${HL.esc(w.t.system)}, answered ${w.seen} time${w.seen === 1 ? '' : 's'}</div></div><span class="pct ${w.acc < 0.5 ? 'lo' : 'mid'}">${Math.round(w.acc * 100)}%</span></li>`).join('')}</ul>`
            : `<div style="padding:0 20px 20px"><div class="empty">${totalAns ? 'Nothing below 80% right now. Nice work.' : 'Your weakest slides will appear here after your first quiz.'}</div></div>`}
        </div>
        <div class="panel" style="align-self:start">
          <div class="stat-row">
            <div class="stat"><div class="v">${acc === null ? '–' : acc + '%'}</div><div class="l">Overall accuracy</div></div>
            <div class="stat"><div class="v">${mastered}<span class="faint" style="font-size:15px">/${HL.tissues.length}</span></div><div class="l">Slides mastered</div></div>
            <div class="stat"><div class="v">${streak}</div><div class="l">Day streak</div></div>
          </div>
          <div style="border-top:1px solid var(--line);padding:16px 20px" class="row-between">
            <div><div style="font-weight:500">Practical exam coming up?</div><div class="faint" style="font-size:13px">Timed slides, no hints, results at the end.</div></div>
            <button class="btn primary" data-exam>Start exam run</button>
          </div>
        </div>
      </div>
    </div>`);

    page.querySelectorAll('.weak-list li').forEach((li) => (li.onclick = () => HL.go('#/tissue/' + li.dataset.id)));
    page.querySelector('[data-weak]')?.addEventListener('click', () => {
      HL.startQuiz({ mode: 'practice', ids: weak.map((w) => w.t.id), count: Math.max(weak.length * 2, 6), label: 'Weak slides' });
    });
    page.querySelector('[data-learn]').onclick = () => HL.go('#/learn');
    page.querySelector('[data-gloss]').onclick = () => HL.go('#/learn/glossary');
    page.querySelector('[data-exam]').onclick = () =>
      HL.startQuiz({ mode: 'exam', ids: HL.tissues.map((t) => t.id), count: 20, label: 'Practical exam' });
    host.appendChild(page);
  };
})();
