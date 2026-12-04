// The listen step: hear it before you play it. Plays the step's part (notes with their bends and slides,
// or strums) with the band, while the tab and the neck follow along. Ungraded.
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  const C = root.Course;
  LS.register('listen', (ctx) => {
    const step = ctx.step;
    let perf = LP.expand(step);
    // A chord or chords to hear: one strum each, a bar apart.
    if ((!perf || perf.kind === 'none') && (step.chord || step.chords)) {
      const names = step.chords || [step.chord];
      perf = { kind: 'strums', events: names.map((c, i) => ({ kind: 'strum', t: i * 4, d: 0, dir: 'down', strumKind: 'strum', chord: c, i, timed: true })), meter: 4, beats: names.length * 4, bars: names.length, swing: 0.5, chords: names };
    }
    const bpm = step.bpm ? C.gateBpm(step) : 80;
    const fig = LS.figure(ctx.el, { figure: { neck: perf && perf.kind === 'notes' ? true : null, tab: true, ...(step.figure || {}) } }, perf, { mirror: ctx.mirror() });
    const tab = fig.tab;
    let run = null;
    let raf = 0;
    const band = !!(step.piece || step.backing);
    const draw = () => {
      if (!run) return;
      const c = ctx.sound.ctx;
      const b = (c.currentTime - (c.outputLatency || 0) - run.t0) / run.beat;
      if (tab) tab.playhead(b >= 0 ? b : null);
      if (fig.board && perf.kind === 'notes') {
        const cur = perf.events.filter((e) => e.t <= b + 1e-6).pop();
        fig.board.setDots(fig.dots.map((d) => (cur && d.s === cur.s && d.f === cur.f && b < perf.beats ? { ...d, kind: 'now' } : d)));
      }
      if (run.done || b > perf.beats + 0.5) { stop(); return; }
      raf = requestAnimationFrame(draw);
    };
    async function start() {
      await ctx.sound.ensure();
      stop();
      run = ctx.sound.play(perf, { bpm, part: true, band, click: !band, countIn: band ? perf.meter : 0, passes: 1, chords: perf.chords });
      ctx.setRunning(true);
      raf = requestAnimationFrame(draw);
      // Hearing it counts as done.
      ctx.report({ passed: true, score: 1, listened: true });
    }
    function stop() {
      cancelAnimationFrame(raf);
      if (run) run.stop();
      run = null;
      if (tab) tab.playhead(null);
      if (fig.board) fig.board.setDots(fig.dots);
      ctx.setRunning(false);
    }
    return { graded: false, start, stop, startLabel: 'Play it', destroy: stop };
  });
})(window);
