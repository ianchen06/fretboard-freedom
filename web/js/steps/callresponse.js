// The call-and-response step: the band plays a two-bar lick, you play it back in the next two bars, over
// and over with new licks. The licks come from js/lickgen.js (the Licks page's library, js/licks-blues.js:
// phrases written in box 1, moved to the step's key, re-ended to land on the chords); your answer is
// graded as the Licks page grades it (LickGen.grade: the notes in order, an unbent bend accepted, legato
// notes optional). step: { key, level (1–3), progression ('vamp' | 'twelve' | 'quick'), bpm,
// pass: { passes } } (answers that pass, default 3).
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  const LG = root.LickGen;
  const C = root.Course;
  const ROMAN = { I: 0, IV: 5, V: 7 };

  LS.register('callresponse', (ctx) => {
    const step = ctx.step;
    const keyPc = LP.pcOf(step.key || 'A');
    const keyName = step.key || 'A';
    const flatKey = /b|♭/.test(keyName);
    const names = root.Theory[flatKey ? 'FLAT' : 'SHARP'];
    const prog = LG.PROGRESSIONS[step.progression || 'vamp'];
    const level = step.level || 1;
    const need = (step.pass && step.pass.passes) || 3;
    const bpm = C.gateBpm(step);
    const gen = new LG.LickGen(root.LickLibrary.blues);
    const fig = LS.h('<div class="ls-cr"><div class="ls-cr-state"></div><div class="ls-tab"><svg></svg></div></div>');
    ctx.el.appendChild(fig);
    const tab = new LS.LessonTab(fig.querySelector('svg'));
    const state = fig.querySelector('.ls-cr-state');
    let slot = 0;
    let rounds = [];
    let passed = 0;
    let running = false;
    let offs = [];
    let timers = [];
    const recent = [];
    const chordName = (roman) => `${names[(keyPc + ROMAN[roman]) % 12]}7`;

    // One round: the lick (call) in bars 1–2, your answer in bars 3–4.
    function round(at) {
      const lc = LG.slotContext(prog.bars, slot);
      const phrase = gen.pick({ level, ctx: lc, avoid: new Set(recent.slice(-8)) });
      recent.push(phrase.retargetedFrom || phrase.id);
      const notes = LG.inKey(phrase, keyPc);
      const events = notes.map((n, i) => ({ kind: 'note', t: n.t / LP.TPB, d: n.d / LP.TPB, s: n.s, f: n.fret, midi: n.midi, fretMidi: n.fretMidi, bend: n.bend, tech: n.tech, vib: n.vib, timed: n.tech === 'pick', i }));
      const chords = [0, 1, 2, 3].map((k) => chordName(prog.bars[(slot * 4 + k) % prog.bars.length]));
      const perf = { kind: 'notes', events, meter: 4, beats: 16, bars: 4, swing: LP.SWING, chords };
      // The tab shows the lick in both halves: the call, then the answer you play.
      tab.render({ ...perf, events: [...events, ...events.map((e) => ({ ...e, t: e.t + 8, i: e.i + events.length }))] });
      const run = ctx.sound.play(perf, { bpm, part: true, band: true, click: false, countIn: at == null ? 4 : 0, passes: 1, chords, at });
      const beat = run.beat;
      const r = { slot, notes, run, respStart: run.t0 + 8 * beat, respEnd: run.t0 + 16 * beat, events: [], frames: [] };
      rounds.push(r);
      if (rounds.length > 3) rounds.shift();
      slot++;
      state.textContent = 'Listen…';
      timers.push(setTimeout(() => { if (running) state.textContent = 'Your turn: play it back'; }, Math.max(0, (r.respStart - ctx.sound.ctx.currentTime) * 1000)));
      // Grade after the answer's bars; queue the next round a moment before this one ends.
      timers.push(setTimeout(() => { if (running) grade(r); }, Math.max(0, (r.respEnd + 0.4 - ctx.sound.ctx.currentTime) * 1000)));
      timers.push(setTimeout(() => { if (running) round(r.respEnd); }, Math.max(0, (r.respEnd - 0.8 - ctx.sound.ctx.currentTime) * 1000)));
      return r;
    }
    function grade(r) {
      const heard = LG.collectHeard(r.events, r.frames).map((x) => ({ midi: x.midi, t: x.t - r.respStart }));
      const g = LG.grade(LG.expectedFor(r.notes, r.run.beat / LP.TPB), heard, { octave: step.strictOctave !== false });
      if (g.pass) passed++;
      const n = r.notes.length;
      if (ctx.feedback() === 'marks') g.results.forEach((x, i) => tab.setState(n + i, x.status === 'hit' || x.status === 'alt' ? 'hit' : x.status === 'soft' ? null : 'miss'));
      ctx.say(g.pass ? 'ok' : 'warn', g.pass ? `Got it (${passed}/${need})` : 'Not quite', `${g.hits} of ${g.required} notes${g.extras ? `, ${g.extras} extra` : ''}.`);
      ctx.report({ passed: passed >= need, score: g.score, bpm, final: passed === need });
    }
    async function start() {
      await ctx.needMic();
      await ctx.sound.ensure();
      running = true;
      ctx.setRunning(true);
      const lat = () => ctx.latency();
      const inAnswer = (t) => rounds.filter((r) => t >= r.respStart - 0.15 && t <= r.respEnd + 0.3);
      offs.push(ctx.on('note', (ev) => { const t = ev.t - lat(); for (const r of inAnswer(t)) r.events.push({ midi: ev.midi, t: (ev.playedAt != null ? ev.playedAt : ev.t) - lat() }); }));
      offs.push(ctx.on('frame', (info) => { const t = info.t - lat(); for (const r of inAnswer(t)) r.frames.push({ t, midi: info.loud === false ? null : info.midi }); }));
      round(null);
    }
    function stop() {
      running = false;
      timers.forEach(clearTimeout);
      timers = [];
      for (const r of rounds) r.run.stop();
      rounds = [];
      offs.forEach((o) => o());
      offs = [];
      state.textContent = '';
      ctx.setRunning(false);
    }
    return { graded: true, needsMic: true, start, stop, destroy: stop };
  });
})(window);
