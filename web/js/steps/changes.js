// The changes step: one-minute changes between two chords (JustinGuitar's drill, as CURRICULUM.md's F08
// card asks). Strum one chord, change, strum the other, for a minute (step.seconds, default 60). Each
// strum is checked against the chord that should come next (js/chordcheck.js, ChangesCounter): a clean
// strum of it counts; the same chord again doesn't count and isn't a mistake. Passed at pass.perMinute
// counted strums a minute (the cards ask for 30; R06's barre changes 20).
//
// step: { chords: ['Am', 'E'], shapes: [opts, opts] (ChordShapes.get options, optional),
//         pass: { perMinute: 30 }, seconds: 60 }
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const CS = root.ChordShapes;
  const CC = root.ChordCheck;

  LS.register('changes', (ctx) => {
    const step = ctx.step;
    const shapes = step.chords.map((c, i) => CS.get(c, step.shapes && step.shapes[i]));
    if (shapes.some((s) => !s)) throw new Error(`No chord shape for ${step.chords.join(' or ')}`);
    const seconds = step.seconds || 60;
    const goal = Math.round(((step.pass && step.pass.perMinute) || 30) * (seconds / 60));
    const box = LS.h(`<div class="ls-changes">
      <div class="ls-changes-boxes"><div class="ls-chordbox" data-k="0"></div><div class="ls-changes-arrow">⇄</div><div class="ls-chordbox" data-k="1"></div></div>
      <div class="ls-changes-count"><b>0</b> <span>of ${goal}</span></div>
      <div class="ls-changes-clock">${seconds} s</div>
    </div>`);
    ctx.el.appendChild(box);
    const draw = (k = null, verdicts = null) => {
      box.querySelectorAll('.ls-chordbox').forEach((el) => {
        const i = Number(el.dataset.k);
        el.innerHTML = '';
        el.classList.toggle('now', k === i);
        root.ChordBox.render(el, shapes[i], { mirror: ctx.mirror(), verdicts: i === k ? verdicts : null });
      });
    };
    let running = false;
    let offs = [];
    let counter = null;
    let windows = null;
    let t0 = 0;

    function finish() {
      const n = counter ? counter.count : 0;
      const passed = n >= goal;
      ctx.report({ passed, score: Math.min(1, n / goal), final: true });
      ctx.say(passed ? 'ok' : 'warn', passed ? 'Passed' : 'Not yet', `${n} clean change${n === 1 ? '' : 's'} in ${seconds} seconds (the goal is ${goal}).${passed ? '' : ' Keep the changes slow and clean: speed comes from clean ones.'}`);
      stop();
    }

    async function start() {
      await ctx.needMic();
      const e = ctx.engine;
      e.setStrum(true);
      const checker = new CC.ChordChecker({ sampleRate: e.ctx.sampleRate, a4: 440 });
      counter = new CC.ChangesCounter({ shapes, checker, grade: step.grade || CC.GRADE });
      windows = new CC.StrumWindows();
      running = true;
      ctx.setRunning(true);
      t0 = e.ctx.currentTime;
      draw(0);
      box.querySelector('.ls-changes-count b').textContent = '0';
      ctx.say('info', `Strum ${step.chords[0]}, then ${step.chords[1]}, and keep changing`, step.cue || 'Aim for the next chord’s sound, not speed.');
      const take = (list) => {
        for (const w of list) {
          const buf = e.readStrum();
          const x = buf && CC.cut(buf, e.ctx.currentTime, w.from, w.to);
          if (!x) continue;
          const r = counter.push(x);
          box.querySelector('.ls-changes-count b').textContent = String(counter.count);
          const next = counter.last == null ? 0 : 1 - counter.last;
          if (r.counted) { draw(next); ctx.say('ok', `${step.chords[r.chord]}`, `Now ${step.chords[next]}.`); } else if (r.chord == null) {
            const a = CC.advice(r.result);
            draw(r.meant, r.result.strings);
            ctx.say('warn', a.kind === 'ok' ? 'Not counted' : a.title, a.kind === 'ok' ? `Strum ${step.chords[next]} next.` : a.text);
          }
        }
      };
      offs.push(ctx.on('onset', (o) => { if (running) take(windows.onset(o.t)); }));
      offs.push(ctx.on('frame', () => {
        if (!running) return;
        const now = e.ctx.currentTime;
        take(windows.tick(now));
        const left = Math.max(0, seconds - (now - t0));
        box.querySelector('.ls-changes-clock').textContent = `${Math.ceil(left)} s`;
        if (left <= 0) finish();
      }));
    }
    function stop() {
      running = false;
      offs.forEach((o) => o());
      offs = [];
      ctx.setRunning(false);
    }
    draw();
    return { graded: true, needsMic: true, start, stop, destroy: stop, startLabel: `Start the ${seconds} seconds` };
  });
})(window);
