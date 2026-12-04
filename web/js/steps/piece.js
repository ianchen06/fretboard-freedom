// The piece step: an original piece with the band, start to finish. One pass a run, graded at the step's
// tempo: strums with the window, notes with the note grader, passed on 90% of the graded events
// (Course.PIECE_PASS) at the gate tempo. Mistakes that cluster get the error loop, then the piece again.
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  const C = root.Course;
  LS.register('piece', (ctx) => {
    const step = ctx.step;
    const perf = LP.expand(step);
    const head = LS.h(`<div class="ls-piece-head"><b>${LS.esc(step.piece.title || 'The piece')}</b>${step.piece.bars ? `<span>${step.piece.bars.map(LS.esc).join(' · ')}</span>` : ''}</div>`);
    ctx.el.appendChild(head);
    if (!perf || perf.kind === 'none') {
      // A piece with no graded part (play along, record it in the Looper): self-rated.
      return { graded: true, selfOnly: true };
    }
    // A piece passes on 90% of its notes or strums (judgeStrums does the strums).
    const r = LS.timedNotes(ctx, { perf, passesPerRun: 1, band: true, chords: perf.chords, hitRate: C.PIECE_PASS });
    return r;
  });
})(window);
