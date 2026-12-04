// The explain step: one idea in a few lines, with a figure (the neck, a chord box, the step's notes as tab).
// The player renders the text; this draws the figure and lets the learner go on.
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  LS.register('explain', (ctx) => {
    const perf = LP.expand(ctx.step);
    LS.figure(ctx.el, ctx.step, perf, { mirror: ctx.mirror() });
    return { graded: false };
  });
})(window);
