// The lesson player's engine (js/lessonplay.js) and the step graders end to end: each graded step of the
// demo lesson (js/lessons/_demo.js) gets the right performance, rendered to audio (test/lib/render.js:
// real recordings of the open strings where we have them, synthetic plucks elsewhere), and wrong ones;
// the audio goes through the app's own detectors (NoteTracker, OnsetDetector) and the graders the runners
// use, fed the way the browser feeds them. The right one must pass and each wrong one must fail.
// Run: node web/test/steps.test.js
'use strict';

globalThis.window = globalThis;
const C = require('../js/course.js');
globalThis.Course = C;
const LP = require('../js/lessonplay.js');
const R = require('../js/rhythm.js');
const LG = require('../js/lickgen.js');
const SG = require('../js/sessiongen.js');
const { render, listen, pluck, SR } = require('./lib/render.js');
require('../js/lessons/_demo.js');

let failures = 0;
let passes = 0;
const check = (ok, msg) => { if (ok) passes++; else { failures++; console.log('  FAIL', msg); } };
const near = (a, b, tol, msg) => check(Math.abs(a - b) <= tol, `${msg}: got ${a}, want ${b} ± ${tol}`);
const section = (s) => console.log(s);

const demo = C.get('_demo');
const steps = demo.def.steps;
const stepOf = (title) => steps.find((s) => s.title === title);

// ---------- the pure engine ----------
section('engine');
near(LP.swingBeat(0.5, LP.SWING), 2 / 3, 1e-9, 'a swung "&" falls at 2/3 of the beat');
near(LP.swingBeat(1.25, LP.SWING), 1 + 1 / 3, 1e-9, 'a swung 16th before the "&" stretches with it');
near(LP.swingBeat(2.5, 0.5), 2.5, 1e-9, 'straight 8ths stay put');
check(demo.built && !demo.errors.length, `_demo validates (${demo.errors.join('; ')})`);
const types = new Set(steps.map((s) => s.type));
for (const [t, T] of Object.entries(C.STEP_TYPES)) if (T.pkg === 'E2') check(types.has(t), `_demo uses the ${t} step`);
check(!C.card('_demo'), '_demo is not on the course map');
const riff = LP.expand(stepOf('The riff'));
check(riff.kind === 'notes' && riff.events.length === 6 && riff.beats === 4, 'the riff expands to 6 notes in a bar');
near(riff.events[1].t, 2 / 3, 1e-9, 'the riff\'s second note is swung');
const box = LP.expand(stepOf('The box, up'));
check(box.events.length === 12 && box.events[0].midi === 45 && box.events[11].midi === 72, 'the box goes up from A2 to C5 in 8ths');
const strum = LP.expand(stepOf('Quarter notes'));
check(strum.kind === 'strums' && strum.events.length === 8 && strum.events[4].chord === 'Am', 'quarter notes on Em then Am');
const piece = LP.expand(steps.find((s) => s.type === 'piece'));
check(piece.kind === 'strums' && piece.bars === 4 && piece.events.length === 16, 'the piece: 4 bars of quarters');
near(LP.refractory(strum, 70), 0.09, 1e-9, 'quarters at 70: the longest dead time');
near(LP.refractory(LP.expand({ pattern: 'eighths', bars: 1 }), 200), 0.0675, 1e-9, 'eighths at 200: 45% of the gap');
check(LP.expand({ type: 'explain', text: 'x' }) === null, 'an explain step has nothing to play');
const sl = LP.slice(riff, 1, 2);
check(sl.events.length === 2 && sl.events[0].src === 2 && sl.events[0].t === 0, 'a slice keeps the source index and starts at 0');

// Pass rules and the tempo ladder.
check(LP.passRule({ pass: { cleanInARow: 3 } }).need === 3 && LP.passRule({}).need === 2 && LP.passRule({ pass: { passes: 2 } }).kind === 'total', 'pass rules');
{
  const L = new LP.Ladder({ bpm: [60, 64], pass: { cleanInARow: 2 } });
  check(L.bpm === 60, 'the ladder starts at the start tempo');
  L.update({ clean: true }); const u = L.update({ clean: true });
  check(u.change > 0 && L.bpm > 60, 'two clean passes move the tempo up');
  while (L.bpm < 64) { L.update({ clean: true }); L.update({ clean: true }); }
  check(L.bpm === 64 && !L.passed, 'the ladder stops at the gate');
  L.update({ clean: true }); const p = L.update({ clean: true });
  check(p.passed && L.passed, 'two clean at the gate pass the step');
  const M = new LP.Ladder({ bpm: [60, 80] }, { bpm: 70 });
  M.update({ clean: false, rough: true }); const d = M.update({ clean: false, rough: true });
  check(d.change < 0, 'two rough passes move the tempo down');
  check(new LP.Ladder({ bpm: [60, 80] }, { bpm: 200 }).bpm === 80, 'a saved tempo is kept inside [start, gate]');
}

// The error loop (Duke, Simmons & Cash 2009).
{
  const marks = (bad) => Array.from({ length: 16 }, (_, i) => ({ t: i * 0.5, bad: bad.includes(i) }));
  const s1 = LP.errorSpot(marks([4, 5]), { meter: 4, beats: 8 });
  check(s1 && s1.from === 2 && s1.to === 4, `two misses in beats 3–4 loop that half bar (${JSON.stringify(s1)})`);
  const s2 = LP.errorSpot(marks([0, 3, 8, 9, 12, 13]), { meter: 4, beats: 8 });
  check(s2 && s2.from === 4 && s2.to === 8, `misses spread over bar 2 (no half bar holds half of them) loop the bar (${JSON.stringify(s2)})`);
  const marks4 = (bad) => Array.from({ length: 32 }, (_, i) => ({ t: i * 0.5, bad: bad.includes(i) }));
  check(LP.errorSpot(marks4([0, 9, 18, 27]), { meter: 4, beats: 16 }) === null, 'a miss in every bar: no loop (the ladder slows it down)');
  check(LP.errorSpot(marks([3]), { meter: 4, beats: 8 }) === null, 'one slip: no loop');
  const loop = new LP.ErrorLoop();
  const a = loop.start(s1, 80);
  check(a.bpm === 72, 'the loop is 10% slower');
  check(loop.update(true) === 'again' && loop.update(false) === 'again' && loop.update(true) === 'again' && loop.update(true) === 'done', 'clean twice in a row ends the loop');
  loop.start(s1, 80);
  let r;
  for (let k = 0; k < 8; k++) r = loop.update(false);
  check(r === 'giveup', 'eight tries without two clean: back to the whole thing');
}

// Feedback fading.
check(LP.feedbackMode(0.2) === 'marks' && LP.feedbackMode(0.85) === 'summary' && LP.feedbackMode(0.85, 'marks') === 'marks' && LP.feedbackMode(0.1, 'summary') === 'summary', 'feedback fades at mastery 0.8, and the toggle wins');

// Note and quiz items.
{
  const ps = LP.notePrompts(stepOf('Any open string'));
  check(ps.length === 3 && ps.every((p) => p.anyOpen), 'three "any open string" prompts');
  check(LP.noteMatches(ps[0], 45).ok && LP.noteMatches(ps[0], 45).s === 5 && !LP.noteMatches(ps[0], 46).ok, 'an open A counts, a fretted note doesn\'t');
  const st = stepOf('Any open string');
  check(LP.itemsPassed(st, [{ ok: true, s: 6 }, { ok: true, s: 5 }, { ok: true, s: 3 }]).passed, 'three different strings pass');
  check(!LP.itemsPassed(st, [{ ok: true, s: 6 }, { ok: true, s: 6 }, { ok: true, s: 5 }]).passed, 'the same string twice doesn\'t');
  const q = stepOf('Name the strings');
  check(LP.itemsPassed(q, [{ ok: true }, { ok: true }, { ok: true }, { ok: false }]).passed && !LP.itemsPassed(q, [{ ok: true }, { ok: true }, { ok: false }, { ok: false }]).passed, 'a quiz passes on 3 of 4');
  const items = LP.notePrompts({ items: [{ string: 6 }, { s: 3, f: 2 }, { note: 'A' }] });
  check(items[0].midi === 40 && items[1].midi === 57 && LP.noteMatches(items[2], 69).ok && LP.noteMatches(items[2], 57).ok, 'named strings, frets and notes');
}

// Self-rating and text.
check(LP.rate('clean').passed && LP.rate('clean').selfRated && !LP.rate('almost').passed, 'self-rating: only "clean" passes');
check(LP.md('**a** <script>x</script> [t](tonelab.html) [x](javascript:alert(1))') === '<p><b>a</b> &lt;script&gt;x&lt;/script&gt; <a href="tonelab.html">t</a> [x](javascript:alert(1))</p>', 'Markdown is escaped, links only to pages and https');
check(LP.md('- a\n- b') === '<ul><li>a</li><li>b</li></ul>', 'lists');

// Progress: a self-rated gate counts, and the lesson is marked self-rated.
{
  const P = new C.Progress({});
  const gates = C.gateSteps(demo.def);
  check(gates.length === 2, 'the demo has two gates');
  P.recordStep(demo.def, gates[0], { passed: true, score: 1, bpm: 80 });
  const r = P.recordStep(demo.def, gates[1], LP.rate('clean'));
  check(r.lessonPassed && P.lessons._demo.selfRated, 'a self-rated gate passes the lesson, marked self-rated');
}

// ---------- graded on audio ----------
// Feed a NoteGrader the way the practice loop does: frames, attacks and note events as they come, then
// flush once the pass is over.
function gradeNotes(perf, bpm, audio, opts = {}) {
  const { frames, events, onsets } = listen(audio.buf);
  const g = new LP.NoteGrader(perf, { t0: audio.t0, bpm, loop: false, ...opts });
  const all = [...frames.map((f) => ({ k: 'f', t: f.t, f })), ...onsets.map((o) => ({ k: 'o', t: o.t, o })), ...events.map((e) => ({ k: 'n', t: e.t, e }))].sort((a, b) => a.t - b.t);
  for (const x of all) {
    if (x.k === 'f') g.frame(x.f);
    else if (x.k === 'o') g.onset(x.o.t);
    else g.heard(x.e.midi, x.e.playedAt, x.e.t);
  }
  return g.flush(audio.buf.length / SR + 5)[0].result;
}
function gradeStrums(perf, bpm, audio, windowName, { piece = false } = {}) {
  const { onsets } = listen(audio.buf, { refractory: LP.refractory(perf, bpm) });
  const g = new R.Grader();
  g.addSteps(LP.strumSteps(perf, { t0: audio.t0, bpm, pass: 0 }));
  for (const o of onsets) g.onset({ t: o.t, db: o.db });
  g.flush(audio.buf.length / SR + 5);
  const st = R.summarize(g.passSteps(0), g.passExtras(0));
  return { st, ...LP.judgeStrums(st, windowName, { piece }) };
}
const shift = (k, s) => (e) => (e.i === k ? { ...e, shift: s } : e);
const drop = (k) => (e) => (e.i === k ? null : e);
const wrongNote = (k, d = 2) => (e) => (e.i === k ? { ...e, midi: e.midi + d, fretMidi: e.fretMidi + d } : e);
const desc = (r) => `acc ${r.acc.toFixed(2)}, timing ${r.timing == null ? '–' : Math.round(r.timing)} ms`;

section('sequence: the swung riff (real recordings)');
{
  const bpm = 80;
  const right = gradeNotes(riff, bpm, render(riff, { bpm }));
  check(right.clean, `played right, it's clean (${desc(right)})`);
  const straight = LP.expand({ ...stepOf('The riff'), swing: false });
  const r2 = gradeNotes(riff, bpm, render(straight, { bpm }));
  check(!r2.clean, `played straight instead of swung, it fails (${desc(r2)})`);
  const r3 = gradeNotes(riff, bpm, render(riff, { bpm, mod: wrongNote(2, 5) }));
  check(!r3.clean, `a wrong note fails (${desc(r3)})`);
  const r4 = gradeNotes(riff, bpm, render(riff, { bpm, mod: drop(4) }));
  check(!r4.clean, `a missing note fails (${desc(r4)})`);
  const r5 = gradeNotes(riff, bpm, render(riff, { bpm, mod: (e) => ({ ...e, shift: 0.08 }) }));
  check(!r5.clean && r5.timing > 60, `80 ms late throughout fails (${desc(r5)})`);
}

section('sequence: the box, up (synthetic)');
{
  const bpm = 70;
  const right = gradeNotes(box, bpm, render(box, { bpm }));
  check(right.clean, `played right, it's clean (${desc(right)})`);
  const r2 = gradeNotes(box, bpm, render(box, { bpm, mod: wrongNote(5, 1) }));
  check(!r2.clean, `a note a half step off fails (${desc(r2)})`);
  const r3 = gradeNotes(box, bpm, render(box, { bpm, mod: (e) => (e.i === 3 || e.i === 4 ? null : e) }));
  check(!r3.clean, `two notes left out fail (${desc(r3)})`);
}

section('error loop on audio');
{
  // Two wrong notes in beats 3–4 of the box: the loop finds them, then the slice played right twice ends it.
  const bpm = 70;
  const r = gradeNotes(box, bpm, render(box, { bpm, mod: (e) => (e.i === 5 || e.i === 6 ? { ...e, midi: e.midi + 1, fretMidi: e.fretMidi + 1 } : e) }));
  const marks = r.states.map((s, i) => ({ t: box.events[i].t, bad: s !== 'hit' }));
  const spot = LP.errorSpot(marks, { meter: 4, beats: box.beats });
  check(spot && spot.from <= 2.5 && spot.to >= 3.5 && spot.to - spot.from <= 4, `the loop goes to the wrong notes' beats (${JSON.stringify(spot)})`);
  if (spot) {
    const loop = new LP.ErrorLoop();
    const a = loop.start(spot, bpm);
    const part = LP.slice(box, spot.from, spot.to);
    let out = null;
    for (let k = 0; k < 2; k++) out = loop.update(gradeNotes(part, a.bpm, render(part, { bpm: a.bpm })).clean);
    check(out === 'done', 'the slice played right twice, at 10% slower, ends the loop');
  }
}

section('strum: quarter notes on Em and Am');
{
  const st = stepOf('Quarter notes');
  const bpm = C.gateBpm(st);
  const right = gradeStrums(strum, bpm, render(strum, { bpm }), 'beginner');
  check(right.clean, `played right, it passes the beginner window (hit ${right.st.hitRate}, bias ${Math.round(right.st.bias)} ms, ±${Math.round(right.st.spread)})`);
  const late = gradeStrums(strum, bpm, render(strum, { bpm, mod: (e) => ({ ...e, shift: 0.07 }) }), 'beginner');
  check(!late.clean, `70 ms behind fails (bias ${Math.round(late.st.bias)} ms)`);
  const gone = gradeStrums(strum, bpm, render(strum, { bpm, mod: drop(5) }), 'beginner');
  check(!gone.clean, `a missed strum fails (hit ${gone.st.hitRate})`);
  const ragged = gradeStrums(strum, bpm, render(strum, { bpm, mod: (e) => ({ ...e, shift: [0.05, -0.05, 0.06, -0.04, 0.05, -0.06, 0.04, -0.05][e.i] }) }), 'beginner');
  check(!ragged.clean, `ragged (±50 ms) fails (spread ${Math.round(ragged.st.spread)} ms)`);
}

section('piece: Demo drift');
{
  const st = steps.find((s) => s.type === 'piece');
  const bpm = C.gateBpm(st);
  const right = gradeStrums(piece, bpm, render(piece, { bpm }), 'beginner', { piece: true });
  check(right.clean, `played right, it passes (hit ${right.st.hitRate}, bias ${Math.round(right.st.bias)} ms)`);
  const one = gradeStrums(piece, bpm, render(piece, { bpm, mod: drop(9) }), 'beginner', { piece: true });
  check(one.clean, `one strum missed of 16 still passes a piece (90%: hit ${one.st.hitRate.toFixed(2)})`);
  const three = gradeStrums(piece, bpm, render(piece, { bpm, mod: (e) => ([3, 9, 14].includes(e.i) ? null : e) }), 'beginner', { piece: true });
  check(!three.clean, `three missed fail (hit ${three.st.hitRate.toFixed(2)})`);
}

// A looping step (the runners loop until Stop): each pass is graded on its own, with the next pass's first
// note and the last pass's held note in its window. Found by the end-to-end harness (test/e2e/run.js).
section('looping: passes graded one by one');
{
  const looped = (perf, bpm, opts, n = 3) => {
    const audio = render(perf, { bpm, passes: n, ...opts });
    const { frames, events, onsets } = listen(audio.buf);
    const g = new LP.NoteGrader(perf, { t0: audio.t0, bpm, loop: true, passes: n });
    const all = [...frames.map((f) => ({ k: 'f', t: f.t, f })), ...onsets.map((o) => ({ k: 'o', t: o.t, o })), ...events.map((e) => ({ k: 'n', t: e.t, e }))].sort((a, b) => a.t - b.t);
    for (const x of all) {
      if (x.k === 'f') g.frame(x.f);
      else if (x.k === 'o') g.onset(x.o.t);
      else g.heard(x.e.midi, x.e.playedAt, x.e.t);
    }
    return g.flush(audio.buf.length / SR + 5).map((r) => r.result);
  };
  const sp = LP.expand(stepOf('Slide up'));
  const slides = looped(sp, C.gateBpm(stepOf('Slide up')), { real: false });
  check(slides.length === 3 && slides.every((r) => r.clean && r.wrong === 0), `three slides in a loop, each pass clean (wrong ${slides.map((r) => r.wrong)})`);
  const riffs = looped(riff, 80, {});
  check(riffs.every((r) => r.clean && r.wrong === 0), `the riff three times round, each pass clean (wrong ${riffs.map((r) => r.wrong)})`);
  const bad = looped(riff, 80, { mod: (e) => (e.i === 2 ? { ...e, midi: e.midi + 5, fretMidi: e.fretMidi + 5 } : e) });
  check(bad.every((r) => !r.clean), 'a wrong note every pass still fails every pass');
  // A bend in a loop: the last pass's last note (the bend's target) rings into the bend's attack.
  const bst = stepOf('A whole-step bend');
  const bp = LP.expand(bst);
  const bendOk = (r) => r.clean && r.bends.length && r.bends.every((b) => b.cents != null && Math.abs(b.cents) <= bst.pass.cents);
  const bends = looped(bp, C.gateBpm(bst), { real: false });
  check(bends.every(bendOk), `three bends in a loop, each pass clean (bends ${bends.map((r) => r.bends.map((b) => (b.cents == null ? 'none' : Math.round(b.cents))))})`);
  const halves = looped(bp, C.gateBpm(bst), { real: false, mod: (e) => (e.bend ? { ...e, bend: 1, midi: e.fretMidi + 1 } : e) });
  check(halves.every((r) => !bendOk(r)), `bent a half step, every pass fails (bends ${halves.map((r) => r.bends.map((b) => (b.cents == null ? 'none' : Math.round(b.cents))))})`);
}

section('technique: bend and slide');
{
  const st = stepOf('A whole-step bend');
  const perf = LP.expand(st);
  const bpm = C.gateBpm(st);
  const tol = st.pass.cents;
  const bendOk = (r) => r.clean && r.bends.length && r.bends.every((b) => b.cents != null && Math.abs(b.cents) <= tol);
  const right = gradeNotes(perf, bpm, render(perf, { bpm, real: false }));
  check(bendOk(right), `bent to pitch, it passes (${desc(right)}, bend ${right.bends.map((b) => (b.cents == null ? 'none' : Math.round(b.cents)))})`);
  const half = gradeNotes(perf, bpm, render(perf, { bpm, real: false, mod: (e) => (e.bend ? { ...e, bend: 1, midi: e.fretMidi + 1 } : e) }));
  check(!bendOk(half), `bent only a half step, it fails (bend ${half.bends.map((b) => (b.cents == null ? 'none' : Math.round(b.cents)))})`);
  const none = gradeNotes(perf, bpm, render(perf, { bpm, real: false, mod: (e) => (e.bend ? { ...e, bend: 0, midi: e.fretMidi } : e) }));
  check(!bendOk(none), 'not bent at all, it fails');

  const ss = stepOf('Slide up');
  const sp = LP.expand(ss);
  const sb = C.gateBpm(ss);
  const sr = gradeNotes(sp, sb, render(sp, { bpm: sb, real: false }));
  check(sr.clean, `the slide, start and end notes, is clean (${desc(sr)})`);
  const s2 = gradeNotes(sp, sb, render(sp, { bpm: sb, real: false, mod: (e) => (e.tech === 's' ? { ...e, midi: e.midi - 1, fretMidi: e.fretMidi - 1 } : e) }));
  check(!s2.clean, `sliding to the wrong fret fails (${desc(s2)})`);
  const s3 = gradeNotes(sp, sb, render(sp, { bpm: sb, real: false, mod: (e) => (e.tech === 's' ? { ...e, shift: 0.25 } : e) }));
  check(!s3.clean, `arriving a quarter second late fails (${desc(s3)})`);
}

section('callresponse: answering a lick');
{
  const gen = new LG.LickGen(require('../js/licks-blues.js').blues);
  const phrase = gen.pick({ level: 1, ctx: LG.slotContext(LG.PROGRESSIONS.vamp.bars, 0), avoid: new Set() });
  const notes = LG.inKey(phrase, 9);
  const bpm = 80;
  const perf = { kind: 'notes', events: notes.map((n, i) => ({ kind: 'note', t: n.t / LP.TPB, d: n.d / LP.TPB, s: n.s, f: n.fret, midi: n.midi, fretMidi: n.fretMidi, bend: n.bend, tech: n.tech, vib: n.vib, i })), meter: 4, beats: 8, bars: 2, swing: 0.5 };
  const answer = (a) => {
    const { frames, events } = listen(a.buf, { onsets: false });
    const heard = LG.collectHeard(events.map((e) => ({ midi: e.midi, t: e.playedAt })), frames.map((f) => ({ t: f.t, midi: f.loud ? f.midi : null }))).map((h) => ({ midi: h.midi, t: h.t - a.t0 }));
    return LG.grade(LG.expectedFor(notes, 60 / bpm / LP.TPB), heard);
  };
  const right = answer(render(perf, { bpm, real: false }));
  check(right.pass, `played back right, it passes (${right.hits}/${right.required})`);
  const other = answer(render(perf, { bpm, real: false, mod: (e) => ({ ...e, midi: e.midi + 3, fretMidi: e.fretMidi + 3 }) }));
  check(!other.pass, `a different lick fails (${other.hits}/${other.required})`);
}

section('improv: the rule and the space metric (B07)');
{
  const st = stepOf('Question and answer');
  const bpm = C.gateBpm(st);
  const beat = 60 / bpm;
  const ex = { allowed: [9, 0, 2, 4, 7], allowMode: 'scale', land: 'qa', keyPc: 9, chords: null };
  // Eight bars of phrases from the box: [beat, midi] per bar. Two-bar shapes: a question ending on the
  // 5th (E) on beat 1 of bar 2, an answer ending on the root (A) on beat 1 of bar 4, a beat or more of rest.
  const phrase = (spaced, wrong) => {
    const out = [];
    for (let b = 0; b < 8; b++) {
      const base = b * 4;
      const notes = b % 2 === 0 ? [[0, 57], [1, 60], [2, 62]] : [[0, b % 4 === 1 ? 64 : 57]];
      if (!spaced) notes.push(...(b % 2 === 0 ? [[3, 60], [3.5, 62]] : [[1, 62], [2, 60], [3, 62]]));
      for (const [t, m] of notes) out.push({ t: base + t, midi: wrong ? m + 1 : m });
    }
    return out;
  };
  const play = (spaced, wrong) => {
    const lead = 1;
    const notes = phrase(spaced, wrong);
    const buf = new Float32Array(Math.ceil((lead + 34 * beat) * SR));
    notes.forEach((n, k) => { const nx = notes[k + 1]; pluck(buf, lead + n.t * beat, n.midi, { dur: Math.min(1.2, (nx ? nx.t - n.t : 1) * beat * 0.95), decay: 3 }); });
    const { frames, events } = listen(buf, { onsets: false });
    const g = new SG.FreeGrader(ex);
    for (const e of events) {
      const rel = (e.playedAt - lead) / beat;
      const bar = Math.floor(rel / 4);
      g.note(e.midi, { bar, beat: rel - bar * 4, chord: bar });
    }
    const sp = LP.space(frames.map((f) => ({ t: f.t, loud: f.loud })), { t0: lead, bpm, bars: 8 });
    return { g, sp, v: verdictOf(st, g, sp) };
  };
  // The runner's verdict (js/steps/improv.js), restated here without the DOM.
  function verdictOf(step, g, sp) {
    const p = step.pass;
    const inRule = g.total ? g.good / g.total : 0;
    return { inRule, passed: g.total >= 8 && inRule >= p.inRule && sp.share != null && sp.share >= p.space };
  }
  const good = play(true, false);
  check(good.v.passed, `in the rule with space, it passes (${Math.round(good.v.inRule * 100)}% in, space ${good.sp.spaced}/${good.sp.blocks}, landings ${good.g.landed}/${good.g.landTotal})`);
  check(good.g.landTotal >= 3 && good.g.landed / good.g.landTotal >= 0.75, 'questions land on the 5th and answers on the root');
  const busy = play(false, false);
  check(!busy.v.passed && busy.sp.share < 0.75, `no space, it fails (space ${busy.sp.spaced}/${busy.sp.blocks})`);
  const off = play(true, true);
  check(!off.v.passed && off.v.inRule < 0.5, `out of the scale, it fails (${Math.round(off.v.inRule * 100)}% in)`);
}

section('dynamics (B09)');
{
  const st = stepOf('Soft, then hard');
  const run = (soft, hard) => {
    const buf = new Float32Array(SR * 9);
    for (let k = 0; k < 8; k++) pluck(buf, 0.5 + k * 1, 57, { amp: k < 4 ? soft : hard, dur: 0.9 });
    const { onsets } = listen(buf);
    const d = new LP.Dynamics({ need: st.pass.of, db: st.pass.db });
    let r = null;
    for (const o of onsets) r = d.attack(o.db);
    return { r, n: onsets.length };
  };
  const good = run(0.05, 0.3);
  check(good.n === 8 && good.r.passed, `soft then hard (×6), it passes (${good.n} attacks, ${good.r.diff && good.r.diff.toFixed(1)} dB apart)`);
  const flat = run(0.15, 0.17);
  check(flat.n === 8 && !flat.r.passed, `all the same, it fails (${flat.r.diff && flat.r.diff.toFixed(1)} dB apart)`);
}

section('note: any open string (real recordings)');
{
  const st = stepOf('Any open string');
  const prompts = LP.notePrompts(st);
  const play = (midis) => {
    const perf = { kind: 'notes', events: midis.map((m, i) => ({ kind: 'note', t: i * 2, d: 2, s: 1, f: 0, midi: m, fretMidi: m, bend: 0, tech: 'pick', i })), meter: 4, beats: midis.length * 2, bars: 2, swing: 0.5 };
    const { events } = listen(render(perf, { bpm: 60 }).buf, { onsets: false });
    const answers = [];
    let k = 0;
    for (const e of events) { if (k >= prompts.length) break; const m = LP.noteMatches(prompts[k], e.midi); if (m.ok) { answers.push(m); k++; } }
    return LP.itemsPassed(st, answers);
  };
  check(play([40, 45, 55]).passed, 'low E, A and G: passes');
  check(!play([40, 40, 40]).passed, 'the low E three times: not three different strings');
}

console.log(failures ? `${failures} failure(s), ${passes} passed` : `all step tests passed (${passes} checks)`);
process.exit(failures ? 1 : 0);
