// The improv step: improvise over the band for a chorus under one rule, graded as the Daily session grades
// its improvising (SessionGen.FreeGrader: the share of notes inside the rule, and landings on the right
// notes on beat 1), plus the space metric (B07): in each two bars, at least one beat with nothing sounding
// (LessonPlay.space, from the level frames).
// step: { rule: 'scale' | 'three' | 'rhythm' | 'qa' | 'third' | 'chord', scale: { id, key, box },
//   three (degrees, for 'three'), chords (a chord a bar; else a drone on the key), bars (default 8), bpm,
//   pass: { inRule (default 0.8), landings, space } }.
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  const S = root.Scales;
  const C = root.Course;
  const mod12 = (n) => ((n % 12) + 12) % 12;
  const CHORD_ID = { '': 'maj', m: 'min', 7: 'dom7', m7: 'min7', maj7: 'maj7', dim: 'dim' };
  const RULE_TEXT = {
    scale: 'Anything in the scale.',
    three: 'Only these three notes, in any octave: make it interesting with rhythm.',
    rhythm: 'Only the root and the 5th: vary the rhythm.',
    qa: 'Two-bar phrases: a question ending on the 5th, an answer ending on the root.',
    third: 'On beat 1 of every bar, land on the 3rd of the chord that just arrived.',
    chord: 'Only the notes of the chord that’s playing.',
  };

  // The FreeGrader exercise for a step.
  function exercise(step) {
    const sc = step.scale || { id: 'minPent', key: 'A', box: 1 };
    const keyPc = LP.pcOf(sc.key || 'A');
    const steps = S.SCALES[sc.id || 'minPent'].steps;
    let allowed = steps.map((x) => mod12(keyPc + x));
    let allowMode = 'scale';
    let land = null;
    const chords = step.chords ? step.chords.map((n) => {
      const c = LS.chordInfo(n);
      return { name: n, root: c.root, pcs: c.pcs, chordId: CHORD_ID[c.quality] || 'maj' };
    }) : null;
    if (step.rule === 'three') allowed = (step.three || [0, 3, 7]).map((x) => mod12(keyPc + x));
    else if (step.rule === 'rhythm') allowed = [keyPc, mod12(keyPc + 7)];
    else if (step.rule === 'qa') land = 'qa';
    else if (step.rule === 'third') { allowMode = 'scale+chord'; land = 'third'; }
    else if (step.rule === 'chord') { allowMode = 'chord'; land = 'chord'; }
    return { allowed, allowMode, land, keyPc, chords, scale: sc };
  }

  // A chorus's verdict against the step's pass marks.
  function verdict(step, g, sp) {
    const p = step.pass || {};
    const inRule = g.total ? g.good / g.total : 0;
    const landings = g.landTotal ? g.landed / g.landTotal : null;
    const checks = [{ ok: g.total >= 8, text: `${g.total} notes${g.total < 8 ? ' (play a little more: 8 or more)' : ''}` }, { ok: inRule >= (p.inRule || 0.8), text: `${Math.round(inRule * 100)}% in the rule` }];
    if (p.landings != null) checks.push({ ok: landings != null && landings >= p.landings, text: `${landings == null ? 'no' : Math.round(landings * 100) + '%'} landings` });
    if (p.space != null) checks.push({ ok: sp.share != null && sp.share >= p.space, text: `space in ${sp.spaced} of ${sp.blocks} two-bar spans` });
    return { passed: checks.every((c) => c.ok), score: Math.min(1, inRule), inRule, landings, space: sp, text: checks.map((c) => c.text).join(' · ') };
  }

  LS.register('improv', (ctx) => {
    const step = ctx.step;
    const ex = exercise(step);
    const bars = step.bars || 8;
    const bpm = C.gateBpm(step);
    const head = LS.h(`<div class="ls-rule"><b>The rule</b> ${LS.esc(step.ruleText || RULE_TEXT[step.rule] || step.rule)}</div>`);
    ctx.el.appendChild(head);
    const pos = S.position(ex.keyPc, ex.scale.id || 'minPent', ex.scale.box || 1);
    const wrap = LS.h(`<div class="ls-neck${ctx.mirror() ? ' mirror' : ''}"><svg></svg></div>`);
    ctx.el.appendChild(wrap);
    const fs = pos.notes.map((n) => n.f);
    const board = new root.Fretboard(wrap.querySelector('svg'), { from: Math.max(0, Math.min(...fs) - 2), to: Math.max(...fs) + 2 });
    const base = pos.notes.map((n) => ({ s: n.s, f: n.f, kind: 'deg', tone: ex.allowed.includes(mod12(n.midi)) ? n.role : 'ghost', label: ex.allowed.includes(mod12(n.midi)) ? n.label : '' }));
    board.setDots(base);
    const meter = LS.h('<div class="ls-meter"><span>In the rule</span><div class="ls-bar"><i></i></div><b>–</b></div>');
    ctx.el.appendChild(meter);
    let run = null;
    let g = null;
    let frames = [];
    let offs = [];
    let timer = 0;
    const chordNames = step.chords || null;
    async function start() {
      await ctx.needMic();
      await ctx.sound.ensure();
      stop();
      g = new root.SessionGen.FreeGrader(ex);
      frames = [];
      run = ctx.sound.play(null, { bpm, part: false, band: true, chords: chordNames ? Array.from({ length: bars }, (_, i) => chordNames[i % chordNames.length]) : null, drone: chordNames ? null : ex.keyPc, countIn: 4, passes: 1, bars });
      const beat = run.beat;
      const lat = () => ctx.latency();
      const end = run.t0 + bars * 4 * beat;
      offs.push(ctx.on('note', (ev) => {
        const t = (ev.playedAt != null ? ev.playedAt : ev.t) - lat();
        if (!g || t < run.t0 - 0.1 || t > end) return;
        const rel = (t - run.t0) / beat;
        const bar = Math.floor(rel / 4);
        const r = g.note(ev.midi, { bar, beat: rel - bar * 4, chord: bar });
        if (ctx.feedback() === 'marks') {
          const at = pos.notes.filter((n) => n.midi === ev.midi);
          board.setDots([...base, ...at.map((n) => ({ s: n.s, f: n.f, kind: r.ok ? 'found' : 'wrong', label: '' }))]);
        }
        const ratio = g.total ? g.good / g.total : 0;
        meter.querySelector('i').style.width = `${Math.round(ratio * 100)}%`;
        meter.querySelector('b').textContent = `${Math.round(ratio * 100)}%`;
      }));
      offs.push(ctx.on('frame', (info) => { frames.push({ t: info.t - lat(), loud: !!info.loud }); }));
      ctx.setRunning(true);
      ctx.say('info', `${bars} bars at ${bpm} bpm`, 'Count in, then play. Leave some space.');
      timer = setTimeout(finish, Math.max(0, (end + 0.4 - ctx.sound.ctx.currentTime) * 1000));
    }
    function finish() {
      if (!g || !run) return;
      const sp = LP.space(frames, { t0: run.t0, bpm, bars });
      const v = verdict(step, g, sp);
      ctx.say(v.passed ? 'ok' : 'warn', v.passed ? 'Passed' : 'Not yet', v.text);
      ctx.report({ passed: v.passed, score: v.score, bpm, final: v.passed });
      stop();
    }
    function stop() {
      clearTimeout(timer);
      offs.forEach((o) => o());
      offs = [];
      if (run) run.stop();
      run = null;
      board.setDots(base);
      ctx.setRunning(false);
    }
    return { graded: true, needsMic: true, start, stop, destroy: stop, startLabel: 'Play a chorus' };
  });
  LS.improvExercise = exercise;
  LS.improvVerdict = verdict;
})(window);
