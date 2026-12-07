// The changes step: one-minute changes between two chords (F08–F10, R06). Strum once on one chord,
// change, strum once on the other, as many times as you can in a minute. Each strum is checked against
// both chords (js/chordcheck.js, ~0.34 s of it, so quick changes still get a verdict); a change counts
// when a clean strum of one follows a clean strum of the other (ChordCheck.ChangesCounter). The minute
// starts at the first strum. Passed with pass.perMinute changes (default 20, CURRICULUM.md R06's starting
// value; the cards set their own).
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const CS = root.ChordShapes;
  const CC = root.ChordCheck;
  const CB = root.ChordBox;

  LS.register('changes', (ctx) => {
    const step = ctx.step;
    const chords = step.chords.slice(0, 2);
    const shapes = chords.map((c) => CS.get(c));
    if (shapes.some((s) => !s)) throw new Error(`No shape for ${chords.join(' or ')}`);
    const seconds = step.seconds || 60;
    const need = (step.pass && step.pass.perMinute) || 20;
    const box = LS.h(`<div class="cg">
      <div class="cg-boxes"><div data-k="0"></div><div class="cg-count" aria-live="polite">0<small> changes</small></div><div data-k="1"></div></div>
      <div class="cg-time" aria-hidden="true"><span></span></div>
    </div>`);
    ctx.el.appendChild(box);
    const boxes = [...box.querySelectorAll('[data-k]')];
    const draw = (now) => boxes.forEach((el, k) => { CB.render(el, chords[k], { mirror: ctx.mirror(), notes: false }); el.classList.toggle('now', now === chords[k]); });
    draw(null);
    let counter = null;
    let checker = null;
    let reader = null;
    let running = false;
    let timer = null;
    let t0wall = null;

    function finish() {
      if (!running) return;
      const n = counter.changes;
      const per = counter.perMinute();
      const passed = per >= need;
      ctx.report({ passed, score: Math.min(1, per / need), final: true });
      ctx.say(passed ? 'ok' : 'warn', passed ? 'Step passed' : `${n} changes`, passed ? `${n} changes in ${seconds} s.` : `The goal is ${need}. Aim for the next chord’s sound on the strum, not speed: speed comes.`);
      stop();
    }

    function onStrum(x, sampleRate, attack) {
      if (!running) return;
      const res = shapes.map((sh) => checker.check(x, sh.frets));
      if (!res.some((r) => r.heard)) return;
      if (counter.t0 == null) { t0wall = performance.now(); ctx.say('info', 'The minute is on', 'Keep changing: one strum per chord.'); }
      const r = counter.push({ t: attack, clean: { [chords[0]]: res[0].clean, [chords[1]]: res[1].clean } });
      if (r.over) { finish(); return; }
      draw(r.chord);
      box.querySelector('.cg-count').innerHTML = `${counter.changes}<small> change${counter.changes === 1 ? '' : 's'}</small>`;
      if (!r.chord) ctx.say('warn', 'Not clean', `That wasn’t a clean ${counter.last ? chords.find((c) => c !== counter.last) : `${chords[0]} or ${chords[1]}`}.`);
    }

    async function start() {
      await ctx.needMic();
      checker = new CC.ChordChecker({ sampleRate: ctx.engine.ctx.sampleRate, a4: 440 });
      counter = new CC.ChangesCounter(chords, { seconds });
      t0wall = null;
      running = true;
      ctx.setRunning(true);
      draw(null);
      box.querySelector('.cg-count').innerHTML = '0<small> changes</small>';
      reader = new LS.StrumReader(ctx, { seconds: 0.34, delay: 0.05, onStrum });
      reader.start();
      timer = setInterval(() => {
        if (t0wall == null) return;
        const el = (performance.now() - t0wall) / 1000;
        box.querySelector('.cg-time span').style.width = `${Math.min(100, (100 * el) / seconds)}%`;
        if (el > seconds + 0.5) finish();
      }, 100);
      ctx.say('info', `Strum ${chords[0]}, then ${chords[1]}`, `One strum each. The minute starts with your first strum; ${need} changes pass.`);
    }
    function stop() {
      running = false;
      if (reader) reader.stop();
      clearInterval(timer);
      ctx.setRunning(false);
    }
    return { graded: true, start, stop, destroy: stop, startLabel: 'Start the minute', needsMic: true };
  });
})(window);
