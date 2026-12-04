// The chord step: fret one chord, strum it once, and see each string's verdict on the chord box (✓ rang,
// ✗ didn't, ! a wrong note or out of tune, ~ rang when it should be quiet, ? can't be heard apart from
// the others). The checker is js/chordcheck.js, on the last ~0.7 s the engine keeps of the input
// (AudioEngine.readStrum, as the Tuner's "strum all six"). Passed on the step's pass rule, by default
// clean strums in a row (pass.cleanInARow; CURRICULUM.md asks for three).
//
// step: { chord: 'Am', shape: { form, fret, string, notes, tuning } (ChordShapes.get options, for a
// barre or power chord in a given place), pass: { cleanInARow: 3 }, pick: true (B03: after the strum,
// pick each string low to high, each heard by the note tracker) }
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  const CS = root.ChordShapes;
  const CC = root.ChordCheck;
  const WORD = LP.STRING_WORD;

  LS.register('chord', (ctx) => {
    const step = ctx.step;
    const shape = CS.get(step.chord, step.shape);
    if (!shape) throw new Error(`No chord shape for ${step.chord}`);
    const rule = LP.passRule(step);
    const need = (step.pass && step.pass.cleanInARow) || rule.need || 3;
    const grade = step.grade || CC.GRADE;
    const box = LS.h(`<div class="ls-chordstep">
      <div class="ls-chordbox ls-chordbox-big"></div>
      <div class="ls-chord-side"><div class="ls-pills"></div><div class="ls-chord-read"> </div>
      <div class="ls-chord-self" hidden><button type="button" class="btn btn-ghost" data-v="yes">Every string rang</button><button type="button" class="btn btn-ghost" data-v="no">Not quite</button></div></div>
    </div>`);
    ctx.el.appendChild(box);
    const boxEl = box.querySelector('.ls-chordbox');
    const read = box.querySelector('.ls-chord-read');
    const self = box.querySelector('.ls-chord-self');
    let marks = [];
    let streak = 0;
    let total = 0;
    let running = false;
    let offs = [];
    let windows = null;
    let checker = null;
    let picking = null; // B03: the strings still to pick, after a clean strum
    let waitSelf = false;

    const draw = (verdicts = null) => {
      boxEl.innerHTML = '';
      root.ChordBox.render(boxEl, shape, { mirror: ctx.mirror(), verdicts });
    };
    const pills = () => {
      box.querySelector('.ls-pills').innerHTML = Array.from({ length: need }, (_, i) => `<span class="ls-pill${i < streak ? ' ok' : i === streak && marks.length && !marks[marks.length - 1] ? ' bad' : ''}"></span>`).join('');
    };
    const played = shape.frets.map((f, i) => (f == null ? null : { s: 6 - i, midi: shape.midis[i] })).filter(Boolean);

    function counted(ok) {
      marks.push(ok);
      total++;
      streak = ok ? streak + 1 : 0;
      pills();
      const passed = rule.kind === 'total' ? marks.filter(Boolean).length >= need : streak >= need;
      ctx.report({ passed, score: Math.min(1, streak / need), final: passed });
      if (passed) {
        ctx.say('ok', 'Passed', `${need} clean strums${rule.kind === 'total' ? '' : ' in a row'}.`);
        stop();
      }
      return passed;
    }

    // One strum's verdict.
    function judge(x) {
      const r = checker.check(x, shape);
      draw(r.strings);
      const a = CC.advice(r);
      const shared = r.strings.filter((s) => s.verdict === 'shared').map((s) => WORD[s.s]);
      read.textContent = shared.length ? `The ${shared.join(' and ')} string${shared.length > 1 ? 's' : ''} share${shared.length > 1 ? '' : 's'} every note with lower strings, so ${shared.length > 1 ? 'they' : 'it'} can’t be heard apart: listen for ${shared.length > 1 ? 'them' : 'it'} yourself.` : ' ';
      if (grade === 'heard') {
        // The fallback grade: the chord was heard, and you say whether every string rang.
        if (!r.heard) { ctx.say('warn', 'That wasn’t the chord yet', a.kind === 'warn' ? a.title : 'Strum all the strings it uses.'); counted(false); return; }
        ctx.say('info', 'Heard it', 'Did every string ring?');
        self.hidden = false;
        waitSelf = true;
        return;
      }
      const ok = r.clean && r.rang > 0;
      if (ok && step.pick) {
        picking = played.slice();
        ctx.say('ok', 'Clean', `Now pick each string in turn, from the ${WORD[picking[0].s]} string.`);
        return;
      }
      ctx.say(a.kind, a.title, a.text);
      counted(ok);
    }

    self.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]');
      if (!b || !waitSelf) return;
      waitSelf = false;
      self.hidden = true;
      counted(b.dataset.v === 'yes');
    });

    async function start() {
      await ctx.needMic();
      const e = ctx.engine;
      e.setStrum(true);
      checker = new CC.ChordChecker({ sampleRate: e.ctx.sampleRate, a4: 440 });
      windows = new CC.StrumWindows();
      running = true;
      ctx.setRunning(true);
      streak = 0; marks = []; picking = null;
      pills();
      draw();
      ctx.say('info', `Fret ${shape.name || 'the double stop'} and strum it once`, step.cue || 'Let it ring.');
      const take = (list) => {
        for (const w of list) {
          const now = e.ctx.currentTime;
          const buf = e.readStrum();
          const x = buf && CC.cut(buf, now, w.from, w.to);
          if (x) judge(x);
        }
      };
      offs.push(ctx.on('onset', (o) => { if (running && !picking && !waitSelf) take(windows.onset(o.t)); }));
      offs.push(ctx.on('frame', (f) => { if (running && !picking && !waitSelf) take(windows.tick(e.ctx.currentTime)); }));
      // B03: pick each string in turn after a clean strum; a wrong note starts the strum again.
      offs.push(ctx.on('note', (ev) => {
        if (!running || !picking) return;
        const want = picking[0];
        if (Math.round(ev.midi) === want.midi) {
          picking.shift();
          if (!picking.length) { picking = null; windows.reset(); ctx.say('ok', 'Clean, strummed and picked', ''); counted(true); return; }
          ctx.say('ok', `The ${WORD[want.s]} string`, `Now the ${WORD[picking[0].s]} string.`);
        } else {
          picking = null;
          windows.reset();
          ctx.say('warn', `Heard ${root.Theory.midiLabel(ev.midi)}`, `The ${WORD[want.s]} string should be ${root.Theory.midiLabel(want.midi)}. Strum it again.`);
          counted(false);
        }
      }));
    }
    function stop() {
      running = false;
      offs.forEach((o) => o());
      offs = [];
      picking = null;
      ctx.setRunning(false);
    }
    draw();
    pills();
    return { graded: true, needsMic: true, start, stop, destroy: stop, startLabel: 'Start' };
  });
})(window);
