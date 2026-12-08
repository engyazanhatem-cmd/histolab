/* Progress: mastery by system and a sortable per‑slide table. */
(function () {
  let sortKey = 'acc', sortDir = 1;

  HL.views.progress = (host) => {
    const st = HL.store.state;
    const rows = HL.tissues.map((t) => {
      const r = st.tissues[t.id];
      return { t, seen: r?.seen || 0, correct: r?.correct || 0, acc: HL.recentAcc(t.id), last: r?.last || 0, m: HL.mastery(t.id) };
    });
    const anySeen = rows.some((r) => r.seen);
    const sessions = st.sessions.slice(-8).reverse();

    const sysRows = HL.systems.map((s) => {
      const list = rows.filter((r) => r.t.system === s);
      const c = (k) => list.filter((r) => r.m === k).length;
      return { s, n: list.length, hi: c('hi'), mid: c('mid'), lo: c('lo') };
    });

    const page = HL.h(`<div class="page">
      <div class="page-head"><div><h1>Progress</h1><p>Mastery uses your last eight answers per slide: 80% or better over at least three attempts counts as mastered.</p></div><button class="btn" data-settings>Settings and credits</button></div>
      <div class="panel">
        <div class="panel-head"><h3>By system</h3><div class="legend"><span style="--c:var(--ok)">Mastered</span><span style="--c:var(--warn)">Getting there</span><span style="--c:var(--bad)">Needs work</span><span style="--c:var(--line-2)">Not seen</span></div></div>
        <div class="sys-bars">${sysRows.map((r) => `<div class="sys-row"><div style="font-weight:500">${HL.esc(r.s)}</div>
          <div class="bar"><i class="b-ok" style="width:${(r.hi / r.n) * 100}%"></i><i class="b-mid" style="width:${(r.mid / r.n) * 100}%"></i><i class="b-lo" style="width:${(r.lo / r.n) * 100}%"></i></div>
          <div class="faint" style="font-size:13px;text-align:right">${r.hi} of ${r.n} mastered</div></div>`).join('')}</div>
      </div>
      <div class="section-title"><h2>Every slide</h2>${anySeen ? '' : '<span class="faint" style="font-size:13px">Take a quiz to fill this in</span>'}</div>
      <div class="panel" style="overflow:hidden"><table class="data-table"><thead><tr>
        <th data-k="name">Slide</th><th data-k="system">System</th><th data-k="seen" class="num">Answered</th><th data-k="acc" class="num">Recent accuracy</th><th data-k="last" class="num">Last seen</th></tr></thead><tbody data-body></tbody></table></div>
      ${sessions.length ? `<div class="section-title"><h2>Recent sessions</h2></div>
      <div class="panel" style="overflow:hidden"><table class="data-table"><thead><tr><th>Date</th><th>Run</th><th class="num">Score</th><th class="num">Time</th></tr></thead><tbody>
      ${sessions.map((s) => `<tr style="cursor:default"><td>${new Date(s.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td><td>${HL.esc(s.label)}</td><td class="num">${s.correct}/${s.total}</td><td class="num">${HL.fmtTime(s.durationSec)}</td></tr>`).join('')}
      </tbody></table></div>` : ''}
    </div>`);

    page.querySelector('[data-settings]').onclick = () => HL.go('#/settings');
    const body = page.querySelector('[data-body]');
    const render = () => {
      const val = (r) => ({ name: r.t.name, system: HL.systems.indexOf(r.t.system), seen: r.seen, acc: r.acc === null ? 2 : r.acc, last: r.last }[sortKey]);
      const sorted = rows.slice().sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sortDir);
      body.innerHTML = sorted.map((r) => `<tr data-id="${r.t.id}"><td><i class="mastery-dot ${r.m}"></i>${HL.esc(r.t.name)}</td><td class="faint">${HL.esc(r.t.system)}</td>
        <td class="num">${r.seen || '–'}</td><td class="num">${r.acc === null ? '–' : `<span class="pct ${r.m === 'hi' ? 'hi' : r.m}">${Math.round(r.acc * 100)}%</span>`}</td>
        <td class="num faint">${r.last ? relDays(r.last) : '–'}</td></tr>`).join('');
      body.querySelectorAll('tr').forEach((tr) => (tr.onclick = () => HL.go('#/tissue/' + tr.dataset.id)));
      page.querySelectorAll('[data-k]').forEach((th) => (th.textContent = th.textContent.replace(/ [↑↓]$/, '') + (th.dataset.k === sortKey ? (sortDir > 0 ? ' ↑' : ' ↓') : '')));
    };
    page.querySelectorAll('[data-k]').forEach((th) => (th.onclick = () => {
      if (sortKey === th.dataset.k) sortDir *= -1; else { sortKey = th.dataset.k; sortDir = 1; }
      render();
    }));
    render();
    host.appendChild(page);
  };

  function relDays(ts) {
    const d = Math.floor((Date.now() - ts) / 864e5);
    return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d + ' days ago';
  }
})();
