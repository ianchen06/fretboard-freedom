// The tune step: tune all six strings (or drop D), low to high, with the Tuner page's engine (the precise
// tracker in js/tunerengine.js) and its guide (js/tuneguide.js): a string is ticked once it holds within
// the tolerance (pass.cents, default ±3 cents) for 0.6 s. Passed when every string is ticked.
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  const T = root.Theory;
  const LETTER = { 6: 'E', 5: 'A', 4: 'D', 3: 'G', 2: 'B', 1: 'e' };
  LS.register('tune', (ctx) => {
    const step = ctx.step;
    const tuning = T.TUNINGS[step.tuning || 'standard'];
    const tol = (step.pass && step.pass.cents) || 3;
    const guide = new root.TuneGuideLib.TuneGuide({ open: tuning.open, tolerance: tol });
    const box = LS.h(`<div class="ls-tune">
      <div class="ls-strings">${[6, 5, 4, 3, 2, 1].map((s) => `<div class="ls-string" data-s="${s}"><b>${s === 6 && tuning.open[6] === 38 ? 'D' : LETTER[s]}</b><small>${LP.STRING_WORD[s]}</small></div>`).join('')}</div>
      <div class="ls-gauge"><div class="ls-gauge-mid"></div><div class="ls-gauge-needle"></div></div>
      <div class="ls-tune-read"> </div>
    </div>`);
    ctx.el.appendChild(box);
    const needle = box.querySelector('.ls-gauge-needle');
    const read = box.querySelector('.ls-tune-read');
    let running = false;
    let offs = [];
    let last = 0;
    const paint = (g) => {
      box.querySelectorAll('.ls-string').forEach((el) => {
        const s = Number(el.dataset.s);
        el.classList.toggle('done', guide.done.has(s));
        el.classList.toggle('now', guide.pinned === s);
      });
      if (!g || g.string == null) { needle.style.left = '50%'; needle.className = 'ls-gauge-needle'; return; }
      const c = Math.max(-50, Math.min(50, g.cents));
      needle.style.left = `${50 + c}%`;
      needle.className = `ls-gauge-needle live ${g.action === 'ok' ? 'good' : Math.abs(g.cents) < 15 ? 'close' : 'off'}`;
    };
    async function start() {
      const e = ctx.engine;
      await ctx.needMic();
      e.setPrecise(true);
      e.setTuner({ strings: Object.values(tuning.open), pinned: null, a4: 440 });
      guide.guide();
      running = true;
      ctx.setRunning(true);
      paint(null);
      ctx.say('info', `Pluck the ${LP.STRING_WORD[guide.pinned]} string`, 'Let it ring, and turn its peg until the needle sits in the middle.');
      offs.push(ctx.on('tune', (r) => {
        if (!running || r.freq == null) return;
        last = performance.now();
        const g = guide.push({ freq: r.freq, spread: r.spread, t: r.t });
        paint(g);
        if (g.string != null) {
          const word = g.action === 'ok' ? 'In tune: hold it…' : g.action === 'up' ? 'Too low: tighten (tune up)' : 'Too high: loosen (tune down)';
          read.textContent = `${LP.STRING_WORD[g.string]} string · ${LS.fmtCents(g.cents)} · ${word}`;
        }
        if (g.justTuned) {
          ctx.say('ok', `${LP.STRING_WORD[g.justTuned]} string in tune`, guide.pinned ? `Now the ${LP.STRING_WORD[guide.pinned]} string.` : '');
          ctx.report({ passed: false, score: guide.done.size / 6 });
        }
        if (g.finished) {
          ctx.say('ok', 'All six in tune', 'Tuning the last strings pulls on the neck a little: check the low E once more.');
          ctx.report({ passed: true, score: 1, final: true });
          stop();
        }
      }));
      offs.push(ctx.on('frame', () => { if (running && last && performance.now() - last > 450) { last = 0; guide.silence(); paint(null); read.textContent = ' '; } }));
    }
    function stop() {
      running = false;
      offs.forEach((o) => o());
      offs = [];
      try { ctx.engine.setPrecise(false); } catch { /* not started */ }
      ctx.setRunning(false);
    }
    return { graded: true, start, stop, destroy: stop, startLabel: 'Start tuning', needsMic: true };
  });
})(window);
