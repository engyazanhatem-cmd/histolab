(function () {
  HL.views.settings = (host) => {
    const s = HL.store.state.settings;
    const page = HL.h(`<div class="page">
      <div class="page-head"><div><h1>Settings and credits</h1></div></div>
      <div class="panel settings-list">
        <div class="setting"><div><h3>Appearance</h3><div class="desc">The microscope stage stays dark in every theme.</div></div>
          <div class="seg" data-theme>${['system', 'light', 'dark'].map((m) => `<button data-v="${m}" aria-pressed="${s.theme === m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div></div>
        <div class="setting"><div><h3>Time per slide in practical exam</h3><div class="desc">Most practical exams give 60 to 90 seconds per station.</div></div>
          <select class="input" data-secs>${[30, 45, 60, 75, 90, 120].map((v) => `<option value="${v}" ${s.examSeconds === v ? 'selected' : ''}>${v} seconds</option>`).join('')}</select></div>
        <div class="setting"><div><h3>Randomize slide orientation</h3><div class="desc">Rotates and flips quiz slides so you learn the tissue, not the picture.</div></div>
          <label class="toggle"><input type="checkbox" data-rot ${s.randomOrientation ? 'checked' : ''}></label></div>
        <div class="setting"><div><h3>Show the overview map in quizzes</h3><div class="desc">A small map of the whole slide in the corner while you zoom.</div></div>
          <label class="toggle"><input type="checkbox" data-nav ${s.showNavigator ? 'checked' : ''}></label></div>
        <div class="setting"><div><h3>Reset progress</h3><div class="desc">Clears all answers, sessions and streaks. Settings are kept.</div></div>
          <button class="btn danger" data-reset>Reset progress</button></div>
      </div>
      <div class="section-title"><h2>Image credits and license</h2></div>
      <div class="panel panel-pad credits">
        <p>${HL.esc(HL.data.license.text)}</p>
        <p>Source textbook: <a href="${HL.data.license.url}">OpenStax Anatomy &amp; Physiology 2e</a> and <a href="https://openstax.org/details/books/biology-2e">OpenStax Biology 2e</a>, licensed under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY‑NC‑SA 4.0</a>. HistoLab is free for non‑commercial study; any derivative must keep the same license and these credits.</p>
        <p class="faint" data-info></p>
      </div>
    </div>`);
    page.querySelectorAll('[data-theme] button').forEach((b) => (b.onclick = () => {
      HL.store.setting('theme', b.dataset.v);
      HL.applyTheme(b.dataset.v);
      page.querySelectorAll('[data-theme] button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
    page.querySelector('[data-secs]').onchange = (e) => HL.store.setting('examSeconds', +e.target.value);
    page.querySelector('[data-rot]').onchange = (e) => HL.store.setting('randomOrientation', e.target.checked);
    page.querySelector('[data-nav]').onchange = (e) => HL.store.setting('showNavigator', e.target.checked);
    page.querySelector('[data-reset]').onclick = async () => {
      if (await HL.confirm('Reset all progress?', 'This removes every recorded answer, session and streak. It cannot be undone.', 'Reset progress', true)) {
        HL.store.reset();
        HL.toast('Progress reset');
      }
    };
    window.histolab?.appInfo().then((i) => { page.querySelector('[data-info]').textContent = `HistoLab ${i.version}. ${i.dataPath === 'browser' ? 'Progress is saved in this browser on this device only.' : 'Progress is saved on this computer at ' + i.dataPath}`; });
    host.appendChild(page);
  };
})();
