// The technique step: bends, slides, vibrato, legato, palm mute, stops.
// - bend and slide: the notes in time, as a sequence (step.tab), with the note grader. A bend must also
//   reach its pitch: the held top within ±pass.cents (default 20) of the target, from the pitch frames
//   (the Daily session's bend check). A slide is graded on its start and end notes, the end within the
//   note's window (T02's card).
// - vibrato, legato, palm mute and stops: js/technique.js's graders, at a fixed tempo, as the Daily
//   session runs them: each repetition is judged, passed on pass.cleanInARow clean ones (default 3).
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  const C = root.Course;
  const TECH = { vibrato: 'vibrato', legato: 'legato', palmMute: 'palm', stops: 'stop' };
  const PALM = { gallop: ['P', 'P', 'P', 'P', 'P', 'P', 'O', 'O'], accents: ['P', 'P', 'O', 'P', 'P', 'O', 'P', 'O'] };

  LS.register('technique', (ctx) => {
    const step = ctx.step;
    const kind = step.kind;
    const perf = LP.expand(step);
    if (kind === 'bend' || kind === 'slide') {
      const tol = (step.pass && step.pass.cents) || 20;
      const post = kind !== 'bend' ? null : (res) => {
        const bends = res.raw.bends || [];
        const off = bends.filter((b) => b.cents == null || Math.abs(b.cents) > tol);
        if (!bends.length || !off.length) return { ...res, text: `${res.text}${bends.length ? ` · bends ${bends.map((b) => LS.fmtCents(b.cents)).join(' ')}` : ''}` };
        const marks = res.marks.map((m) => (off.some((b) => b.i === m.i) ? { ...m, state: 'wrong', bad: true } : m));
        const low = off.filter((b) => b.cents != null && b.cents < 0).length;
        return { ...res, clean: false, marks, text: `${res.text} · ${off.length} bend${off.length > 1 ? 's' : ''} ${low ? 'short of the pitch: push further' : off.some((b) => b.cents == null) ? 'didn’t reach the pitch' : 'too far'}` };
      };
      return LS.timedNotes(ctx, { perf, post });
    }
    const tk = TECH[kind];
    if (!tk) throw new Error(`no technique ${kind}`);
    const notes = perf ? perf.events.map((e) => ({ s: e.s, f: e.f, midi: e.midi })) : [];
    const ex = { notes, npb: step.npb || (tk === 'vibrato' ? 0.25 : tk === 'legato' ? 4 : 2), timing: false, tech: { kind: tk, width: step.width || 'narrow', pattern: tk === 'palm' ? PALM[step.palm || 'gallop'] || step.palm : null } };
    const fig = LS.figure(ctx.el, { figure: { tab: !!perf, neck: perf ? true : null } }, perf, { mirror: ctx.mirror() });
    const need = (step.pass && step.pass.cleanInARow) || 3;
    const bpm = step.bpm ? C.gateBpm(step) : tk === 'vibrato' ? 72 : 80;
    let g = null;
    let run = null;
    let offs = [];
    let streak = 0;
    let best = 0;
    const lat = () => ctx.latency();
    const handle = (events) => {
      for (const e of events) {
        if (fig.tab && ctx.feedback() === 'marks') {
          if (e.kind === 'hit') fig.tab.setState(e.i, 'hit');
          else if (e.kind === 'miss') fig.tab.setState(e.i, 'miss');
          else if (e.kind === 'pass') fig.tab.clearStates();
        }
        if (e.kind !== 'rep') continue;
        const r = e.result;
        streak = r.clean ? streak + 1 : 0;
        best = Math.max(best, r.score);
        const passed = streak >= need;
        ctx.report({ passed, score: r.score, bpm, final: passed });
        ctx.say(r.kind, r.clean ? `${r.tag} ${Math.min(streak, need)}/${need}` : r.tag, r.text);
        if (passed) ctx.say('ok', 'Step passed', `${need} clean in a row. ${r.text}`);
      }
    };
    async function start() {
      await ctx.needMic();
      await ctx.sound.ensure();
      stop();
      g = root.Technique.grader(ex, { SeqGrader: root.SessionGen.SeqGrader, strictOctave: true });
      streak = 0;
      run = ctx.sound.play(null, { bpm, part: false, click: true, countIn: 4, passes: Infinity, chords: null });
      const beat = 60 / bpm;
      offs.push(ctx.on('frame', (info) => { if (g) handle(g.frame({ ...info, t: info.t - lat() }, info.t - lat() - run.t0, beat)); }));
      offs.push(ctx.on('onset', (o) => { if (g && g.onset) handle(g.onset({ ...o, t: o.t - lat() }, o.t - lat() - run.t0, beat)); }));
      ctx.setRunning(true);
      ctx.say('info', `${bpm} bpm`, { vibrato: 'Pick the note and hold it for the bar with vibrato.', legato: 'Pick the first note; hammer on and pull off the rest.', palm: 'PM notes muted at the bridge, open notes ringing.', stop: 'Two beats of 8ths, then dead silence from beat 3.' }[tk]);
    }
    function stop() {
      offs.forEach((o) => o());
      offs = [];
      if (run) run.stop();
      run = null;
      g = null;
      ctx.setRunning(false);
    }
    return { graded: true, needsMic: true, start, stop, destroy: stop };
  });
})(window);
