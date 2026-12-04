// The sequence step: play notes, a scale or a riff in time with the click, graded note by note.
// The expected performance comes from the step (LessonPlay.expand: tab tokens, or a scale box), swung 8ths
// included (step.swing); the grade is LessonPlay.NoteGrader's (a maximum matching of the notes heard to
// the notes written, each within its window, as mir_eval does it). Around it, the practice loop: the tempo
// ladder from start to gate, and the error loop on the beats where the mistakes cluster.
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;

  // Shared by sequence, piece (with a tab part) and the slide technique: tab + neck, and the practice loop.
  function timedNotes(ctx, { perf, passesPerRun = Infinity, band = false, chords = null, strictOctave = true, hitRate, post = null } = {}) {
    const step = ctx.step;
    const fig = LS.figure(ctx.el, { figure: { tab: true, neck: perf.kind === 'notes' ? (step.figure && step.figure.neck) || true : null } }, perf, { mirror: ctx.mirror() });
    const ladder = new LP.Ladder(step, { bpm: ctx.savedBpm() });
    const pr = new LS.Practice(ctx, {
      perf, ladder, tab: fig.tab, band, chords, passesPerRun,
      adapter: (p, o) => {
        const ad = perf.kind === 'strums'
          ? LS.strumAdapter(p, { ...o, windowName: ctx.window(), piece: step.type === 'piece' })
          : LS.noteAdapter(p, { ...o, strictOctave, hitRate });
        // post(res): a step's own check on top of the grade (a bend's pitch, say).
        if (post) { const f = ad.flush; const g = ad.final; ad.flush = (now) => f(now).map(post); ad.final = (now) => g(now).map(post); }
        return ad;
      },
      onState: () => ctx.setRunning(pr.running),
    });
    return {
      graded: true, needsMic: true, practice: pr, fig,
      start: () => ctx.needMic().then(() => pr.start()),
      stop: () => pr.stop(),
      destroy: () => pr.stop(),
      ladder: () => ladder.progress(),
    };
  }

  LS.register('sequence', (ctx) => {
    const perf = LP.expand(ctx.step);
    return timedNotes(ctx, { perf, band: !!ctx.step.backing, strictOctave: ctx.step.strictOctave !== false });
  });
  LS.timedNotes = timedNotes;
})(window);
