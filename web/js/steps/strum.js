// The strum step: a rhythm pattern (js/rhythm.js's library) on muted strings, or on chords (step.chords,
// a chord a bar). Each attack comes from the onset detector (js/onset.js), matched to the pattern's strums
// by Rhythm.Grader, and a pass is judged with the step's window (Course.WINDOWS: beginner, steady, clean).
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  LS.register('strum', (ctx) => {
    const perf = LP.expand(ctx.step);
    return LS.timedNotes(ctx, { perf, band: !!ctx.step.backing, chords: ctx.step.chords || null });
  });
})(window);
