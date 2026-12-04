// The note step: play a named string or note, one prompt at a time. items: [{ string: 6 } | { s, f } |
// { note: 'A' }], or from 'openStrings' (pluck any open string; pass.distinct different ones). The pitch
// comes from the note tracker (js/pitch.js); the neck shows where the note is until it's found.
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  LS.register('note', (ctx) => {
    const step = ctx.step;
    const prompts = LP.notePrompts(step);
    const box = LS.h('<div class="ls-notes"><div class="ls-prompt"></div><div class="ls-pills"></div></div>');
    ctx.el.appendChild(box);
    const wrap = LS.h(`<div class="ls-neck${ctx.mirror() ? ' mirror' : ''}"><svg></svg></div>`);
    ctx.el.appendChild(wrap);
    const board = new root.Fretboard(wrap.querySelector('svg'), { from: 0, to: 12 });
    let k = 0;
    let answers = [];
    let offs = [];
    let running = false;
    const pills = () => {
      box.querySelector('.ls-pills').innerHTML = prompts.map((p, i) => `<span class="ls-pill${i < answers.length ? (answers[i].ok ? ' ok' : ' bad') : i === k ? ' now' : ''}"></span>`).join('');
    };
    const show = () => {
      const p = prompts[k];
      box.querySelector('.ls-prompt').innerHTML = p ? `<b>${LS.esc(p.label)}</b>` : '';
      board.setDots(p && p.s ? [{ s: p.s, f: p.f, kind: 'now', label: '' }] : []);
      pills();
    };
    async function start() {
      await ctx.needMic();
      running = true;
      ctx.setRunning(true);
      k = 0; answers = [];
      show();
      let lastAt = 0;
      offs.push(ctx.on('note', (ev) => {
        if (!running || k >= prompts.length || ev.t - lastAt < 0.25) return;
        lastAt = ev.t;
        const m = LP.noteMatches(prompts[k], ev.midi);
        // For "any open string", a string already played doesn't count again until the others have.
        if (prompts[k].anyOpen && m.ok && step.pass && step.pass.distinct && answers.some((a) => a.s === m.s) && new Set(answers.map((a) => a.s)).size < 6) {
          ctx.say('info', 'That one again', 'Try a different string.');
          return;
        }
        // Wrong notes don't use up a prompt: say what was heard and wait (a try counts once it's right).
        if (!m.ok) { ctx.say('warn', `Heard ${root.Theory.midiLabel(ev.midi)}`, `Looking for: ${prompts[k].label}.`); board.flash && board.flash(); return; }
        answers.push(m);
        if (m.s) board.setDots([{ s: m.s, f: 0, kind: 'found', label: '' }]);
        ctx.say('ok', 'Yes', prompts[k].anyOpen ? `The ${LP.STRING_WORD[m.s]} string.` : prompts[k].label);
        k++;
        if (k >= prompts.length) {
          const v = LP.itemsPassed(step, answers);
          ctx.report({ passed: v.passed, score: v.correct / prompts.length, final: true });
          ctx.say(v.passed ? 'ok' : 'warn', v.passed ? 'Passed' : 'Not yet', v.distinct && step.pass && step.pass.distinct ? `${v.distinct} different strings.` : `${v.correct} of ${prompts.length}.`);
          pills();
          stop();
        } else setTimeout(show, 350);
      }));
    }
    function stop() { running = false; offs.forEach((o) => o()); offs = []; ctx.setRunning(false); }
    show();
    return { graded: true, start, stop, destroy: stop, startLabel: 'Start', needsMic: true };
  });
})(window);
