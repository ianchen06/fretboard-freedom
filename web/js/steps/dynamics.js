// The dynamics step (B09): play the note soft, then hard. Each attack's level comes from the onset detector
// (js/onset.js, the attack's dB); passed when the hard ones are, by median, at least pass.db (default 6 dB)
// louder than the soft ones, pass.of attacks of each (default 4). 6 dB is twice the amplitude: a clear
// step from soft to loud (our starting value; the curriculum's card sets the goal, not a source).
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  LS.register('dynamics', (ctx) => {
    const step = ctx.step;
    const need = (step.pass && step.pass.of) || 4;
    const db = (step.pass && step.pass.db) || 6;
    const box = LS.h(`<div class="ls-dyn">
      <div class="ls-dyn-row" data-k="soft"><span>Soft</span><div class="ls-dyn-dots"></div><b>–</b></div>
      <div class="ls-dyn-row" data-k="hard"><span>Hard</span><div class="ls-dyn-dots"></div><b>–</b></div>
      <div class="ls-dyn-diff"> </div></div>`);
    ctx.el.appendChild(box);
    let d = null;
    let offs = [];
    const fmt = (x) => (x == null ? '–' : `${Math.round(x)} dB`);
    const paint = (dyn) => {
      const r = dyn.result();
      for (const k of ['soft', 'hard']) {
        const row = box.querySelector(`[data-k="${k}"]`);
        row.classList.toggle('now', r.phase === k && !r.done);
        row.querySelector('.ls-dyn-dots').innerHTML = Array.from({ length: need }, (_, i) => `<i class="${i < dyn.levels[k].length ? 'on' : ''}"></i>`).join('');
        row.querySelector('b').textContent = fmt(r[k]);
      }
      box.querySelector('.ls-dyn-diff').textContent = r.diff == null ? ' ' : `Hard is ${r.diff >= 0 ? '' : '−'}${Math.abs(r.diff).toFixed(1)} dB ${r.diff >= 0 ? 'louder' : 'quieter'} (goal: ${db} dB)`;
    };
    async function start() {
      await ctx.needMic();
      d = new LP.Dynamics({ need, db });
      paint(d);
      ctx.setRunning(true);
      ctx.say('info', `Play ${need} soft notes`, 'Pick lightly, close to the strings.');
      offs.push(ctx.on('onset', (o) => {
        if (!d) return;
        const before = d.phase;
        const r = d.attack(o.db);
        paint(d);
        if (before === 'soft' && r.phase === 'hard') ctx.say('info', `Now ${need} hard ones`, 'Dig in: pick firmly, from further away.');
        if (r.done) {
          ctx.say(r.passed ? 'ok' : 'warn', r.passed ? 'Passed' : 'Not different enough yet', r.passed ? `Soft and hard are ${r.diff.toFixed(1)} dB apart.` : `Only ${r.diff.toFixed(1)} dB apart: play the soft ones softer and the hard ones harder.`);
          ctx.report({ passed: r.passed, score: Math.max(0, Math.min(1, r.diff / (2 * db))), final: true });
          stop();
        }
      }));
    }
    function stop() { offs.forEach((o) => o()); offs = []; d = null; ctx.setRunning(false); }
    paint(new LP.Dynamics({ need, db }));
    return { graded: true, needsMic: true, start, stop, destroy: stop };
  });
})(window);
