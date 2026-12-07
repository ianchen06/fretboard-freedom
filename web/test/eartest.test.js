// The ear tests (js/eartest.js) and the beginner grooves (band.js's grooveBar): the items each test makes,
// that guessing can't pass, rhythm recall graded on audio through the app's own onset detector (the real
// recording of the open low E string, test/data, and synthetic plucks), the form taps, and what each groove
// plays in a bar. Run: node web/test/eartest.test.js
'use strict';

globalThis.window = globalThis;
const C = require('../js/course.js');
globalThis.Course = C;
const R = require('../js/rhythm.js');
globalThis.Rhythm = R;
require('../js/theory.js');
const LP = require('../js/lessonplay.js');
globalThis.LessonPlay = LP;
require('../js/steps/common.js');
const LS = globalThis.LessonSteps;
const E = require('../js/eartest.js');
const { BandLib } = require('../js/band.js');
const { render, SR } = require('./lib/render.js');
const { OnsetDetector } = require('../js/onset.js');
// The onset detector alone, in 128-sample blocks as the AudioWorklet runs it (test/lib/render.js's listen()
// also runs the pitch tracker, which these tests don't need).
function listen(buf, { refractory = 0.05 } = {}) {
  const det = new OnsetDetector({ sampleRate: SR, gateDb: -50, refractory });
  const onsets = [];
  for (let i = 0; i + 128 <= buf.length; i += 128) onsets.push(...det.process(buf.subarray(i, i + 128), i));
  return { onsets };
}

let failures = 0;
let passes = 0;
const check = (ok, msg) => { if (ok) passes++; else { failures++; console.log('  FAIL', msg); } };
const near = (a, b, tol, msg) => check(Math.abs(a - b) <= tol, `${msg}: got ${a}, want ${b} ± ${tol}`);
const section = (s) => console.log(s);
const mod12 = (n) => ((n % 12) + 12) % 12;
const count = (a, x) => a.filter((y) => y === x).length;

// ---------- items ----------
section('items: balanced, no long runs, new ones each try');
for (const [test, T] of Object.entries(E.TESTS)) {
  if (!T.options) continue;
  for (let seed = 1; seed <= 200; seed++) {
    const it = E.items({ test }, seed);
    const ans = it.map((x) => x.answer);
    if (it.length !== T.n) { check(false, `${test}: ${it.length} items, want ${T.n}`); break; }
    const [a, b] = T.keys;
    if (Math.abs(count(ans, a) - count(ans, b)) > 1) { check(false, `${test} seed ${seed}: unbalanced ${ans}`); break; }
    if (E.runLength(ans) > 3) { check(false, `${test} seed ${seed}: a run of ${E.runLength(ans)} (${ans})`); break; }
  }
  check(true, `${test}: 200 draws balanced`);
  const one = JSON.stringify(E.items({ test }, 5));
  check(one === JSON.stringify(E.items({ test }, 5)), `${test}: the same seed gives the same items`);
  check(one !== JSON.stringify(E.items({ test }, 6)), `${test}: another seed gives other items`);
}
check(E.items({ test: 'majorMinor', pass: { correct: 5, of: 6 } }).length === 6, 'pass.of sets how many items');
check(E.items({ test: 'higherLower' }).length === 5 && E.items({ test: 'majorMinor' }).length === 8 && E.items({ test: 'majorSeven' }).length === 6 && E.items({ test: 'straightSwung' }).length === 6 && E.items({ test: 'rhythmRecall' }).length === 4, 'item counts as on the cards (F02 5, F08 8, B03 6, B01 6, F03 4)');

// Guessing: with two choices, the chance of passing by luck (the module's comment quotes these).
const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
const luck = (n, need) => { let p = 0; for (let k = need; k <= n; k++) p += choose(n, k) / 2 ** n; return p; };
near(luck(5, 4), 0.19, 0.005, 'F02: 4 of 5 by guessing');
near(luck(8, 6), 0.14, 0.005, 'F08: 6 of 8 by guessing');
near(luck(6, 5), 0.11, 0.005, 'B01/B03: 5 of 6 by guessing');
// Always pressing the same button can't pass any of them: half the answers (rounded up) at most.
for (const [test, need] of [['higherLower', 4], ['majorMinor', 6], ['majorSeven', 5], ['straightSwung', 5]]) {
  const it = E.items({ test }, 9);
  for (let c = 0; c < 2; c++) check(it.filter((x) => E.check(x, c)).length < need, `${test}: always "${E.TESTS[test].options[c]}" fails`);
}

section('higher or lower');
for (let seed = 1; seed <= 50; seed++) {
  for (const it of E.items({ test: 'higherLower' }, seed)) {
    const [a, b] = it.notes;
    if ((b > a) !== (it.answer === 'higher') || a === b) check(false, `seed ${seed}: ${a} → ${b} is not ${it.answer}`);
    const notes = it.score.events.filter((e) => e.kind === 'note');
    if (notes.length !== 4 || notes.some((e) => e.d !== 2) || notes[2].midi !== a || notes[3].midi !== b) check(false, `seed ${seed}: not two half notes heard twice`);
    if (b < 40 || b > 76) check(false, `seed ${seed}: ${b} is off the guitar's open-position range`);
  }
}
check(E.items({ test: 'higherLower' }, 1)[0].score.bpm === 85, 'at 85 bpm (RSL Debut melodic recall)');
{
  const sizes = E.items({ test: 'higherLower' }, 3).map((x) => x.size);
  check(sizes[0] === 7 && sizes[sizes.length - 1] === 2 && sizes.every((s, i) => !i || s <= sizes[i - 1]), `the steps get smaller: ${sizes}`);
}

section('major or minor, major or 7: each chord is what the answer says');
const pcsOf = (name) => new Set(LS.voicing(name).map(mod12));
const rootOf = (name) => LP.pcOf(name.replace(/m|7/g, ''));
for (let seed = 1; seed <= 40; seed++) {
  for (const test of ['majorMinor', 'majorSeven']) {
    for (const it of E.items({ test }, seed)) {
      const r = rootOf(it.chord);
      const p = pcsOf(it.chord);
      const minor = p.has(mod12(r + 3)) && !p.has(mod12(r + 4));
      const major = p.has(mod12(r + 4)) && !p.has(mod12(r + 3));
      const seven = p.has(mod12(r + 10));
      const ok = it.answer === 'minor' ? minor : it.answer === 'seven' ? major && seven : major && !seven;
      if (!ok || !p.has(r) || !p.has(mod12(r + 7))) check(false, `${test} seed ${seed}: ${it.chord} (${[...p]}) isn't ${it.answer}`);
      if (rootOf(it.partner) !== r || it.partner === it.chord) check(false, `${it.chord}'s partner ${it.partner}`);
      if (LS.voicing(it.chord).length < 4) check(false, `${it.chord} is strummed on ${LS.voicing(it.chord).length} strings`);
    }
  }
}
check(true, 'every chord in 40 draws of each');
check(E.partnerOf('Am') === 'A' && E.partnerOf('E') === 'Em' && E.partnerOf('E', 'majorSeven') === 'E7' && E.partnerOf('D7') === 'D', 'partners');

section('straight or swung');
{
  const it = E.items({ test: 'straightSwung' }, 4);
  for (const x of it) {
    const notes = x.score.events.filter((e) => e.kind === 'note');
    const and = notes[1].t - notes[0].t;
    near(and, x.answer === 'swung' ? 2 / 3 : 0.5, 1e-9, `${x.answer}: the "&" falls at`);
    check(x.other.answer !== x.answer && JSON.stringify(x.other.score.events.filter((e) => e.kind === 'note').map((e) => e.midi)) === JSON.stringify(notes.map((e) => e.midi)), 'the comparison is the same phrase, the other feel');
  }
  // The difference is in the sound: the onset detector hears the long-short in a rendered swung phrase.
  const sw = it.find((x) => x.answer === 'swung');
  const bpm = sw.score.bpm;
  const beat = 60 / bpm;
  const ev = sw.score.events.filter((e) => e.kind === 'note').map((e, i) => ({ kind: 'note', t: e.t - 4, d: e.d, midi: e.midi, fretMidi: e.midi, tech: 'pick', bend: 0, i }));
  const perf = { kind: 'notes', events: ev, meter: 4, beats: 9, bars: 3, swing: 2 / 3 };
  const audio = render(perf, { bpm, real: false });
  const { onsets } = listen(audio.buf, { refractory: 0.08 });
  const rel = onsets.map((o) => (o.t - audio.t0) / beat).filter((b) => b > -0.2 && b < 7.8);
  const longs = [];
  const shorts = [];
  for (let k = 0; k + 2 < rel.length; k += 2) { longs.push(rel[k + 1] - rel[k]); shorts.push(rel[k + 2] - rel[k + 1]); }
  const ratio = longs.reduce((a, b) => a + b, 0) / shorts.reduce((a, b) => a + b, 0);
  check(rel.length >= 14, `the onset detector hears the phrase's notes (${rel.length})`);
  near(ratio, 2, 0.25, 'heard long:short ratio of the swung phrase');
  console.log(`    the swung phrase, as the onset detector heard it: long:short ${ratio.toFixed(2)} over ${longs.length} pairs`);
}

// ---------- rhythm recall on audio ----------
section('rhythm recall: the right performance passes, wrong ones fail (real low E recording)');
function recallAudio(item, { mod = (e) => e, real = true, bleed = true } = {}) {
  const beat = 60 / item.bpm;
  const ev = [];
  // The example bar from the speakers (8 beats before your bar) can bleed into the mic: it mustn't count.
  if (bleed) item.bar.forEach((d, i) => ev.push({ kind: 'note', t: item.starts[i], d, midi: 40, fretMidi: 40, tech: 'pick', bend: 0, i: 100 + i }));
  item.bar.forEach((d, i) => ev.push({ kind: 'note', t: 8 + item.starts[i], d, midi: 40, fretMidi: 40, tech: 'pick', bend: 0, i }));
  const played = ev.map((e) => (e.i >= 100 ? e : mod(e))).flat().filter(Boolean).sort((a, b) => a.t - b.t);
  const perf = { kind: 'notes', events: played, meter: 4, beats: 12, bars: 3, swing: 0.5 };
  const audio = render(perf, { bpm: item.bpm, real, mod: (e) => e });
  const { onsets } = listen(audio.buf, { refractory: 0.08 });
  return E.gradeRecall(item, onsets, audio.t0 + 8 * beat, 'beginner');
}
{
  let right = 0;
  let total = 0;
  const wrong = { late: 0, missing: 0, split: 0, other: 0 };
  const tries = { late: 0, missing: 0, split: 0, other: 0 };
  for (let seed = 1; seed <= 3; seed++) {
    for (const item of E.items({ test: 'rhythmRecall' }, seed)) {
      // The right one, with the example bar bleeding in from the speaker: real recording and synthetic.
      for (const real of [true, false]) {
        total++;
        const g = recallAudio(item, { real });
        if (g.ok) right++; else console.log(`    right one failed: ${item.bar} at ${item.bpm} (${real ? 'real' : 'synthetic'}): ${g.text}`);
      }
      const opt = { real: true, bleed: false };
      // One note 80 ms late (outside the beginner window's ±35 ms average with so few notes).
      tries.late++; if (!recallAudio(item, { ...opt, mod: (e) => (e.i === item.bar.length - 1 ? { ...e, t: e.t + 0.08 / (60 / item.bpm) } : e) }).ok) wrong.late++;
      // A note left out.
      tries.missing++; if (!recallAudio(item, { ...opt, mod: (e) => (e.i === 0 ? null : e) }).ok) wrong.missing++;
      // A half note played as two quarters (the commonest mistake).
      const h = item.bar.indexOf(2);
      if (h >= 0) { tries.split++; if (!recallAudio(item, { ...opt, mod: (e) => (e.i === h ? [e, { ...e, t: e.t + 1, i: 50 }] : e) }).ok) wrong.split++; }
      // A different bar: four quarters for one with a half note, or two halves for four quarters.
      tries.other++;
      const other = item.bar.length === 4 ? { bar: [2, 2], starts: [0, 2] } : { bar: [1, 1, 1, 1], starts: [0, 1, 2, 3] };
      const evs = other.bar.map((d, i) => ({ kind: 'note', t: other.starts[i], d, midi: 40, fretMidi: 40, tech: 'pick', bend: 0, i }));
      const audio = render({ kind: 'notes', events: evs, meter: 4, beats: 4, bars: 1, swing: 0.5 }, { bpm: item.bpm, real: true });
      if (!E.gradeRecall(item, listen(audio.buf, { refractory: 0.08 }).onsets, audio.t0, 'beginner').ok) wrong.other++;
    }
  }
  check(right === total, `the right performance passes: ${right}/${total}`);
  for (const k of ['late', 'missing', 'split', 'other']) check(wrong[k] === tries[k], `${k}: fails ${wrong[k]}/${tries[k]}`);
  console.log(`    right ${right}/${total}; wrong ones caught: late ${wrong.late}/${tries.late}, missing ${wrong.missing}/${tries.missing}, half note split ${wrong.split}/${tries.split}, another bar ${wrong.other}/${tries.other}`);
}
{
  const it = E.items({ test: 'rhythmRecall' }, 2);
  check(it[0].bpm === 70 && it[it.length - 1].bpm === 80, `tempo climbs 70 → 80 (F03): ${it.map((x) => x.bpm)}`);
  check(it.every((x, i) => !i || JSON.stringify(x.bar) !== JSON.stringify(it[i - 1].bar)), 'no bar twice in a row');
  check(it.every((x) => x.bar.reduce((a, b) => a + b, 0) === 4 && x.bar.every((d) => d === 1 || d === 2)), 'one bar of quarters and halves');
  check(E.countOf([2, 1, 1]) === '1 (2) 3 4' && E.countOf([2, 2]) === '1 (2) 3 (4)', 'the count with held beats');
  const steps = E.recallSteps({ bpm: 60, bar: [2, 1, 1], starts: [0, 2, 3] }, 10);
  check(steps.length === 4 && steps[1].hit === false && steps[1].t === 11, 'a half note holds a tie on its second beat');
}

// ---------- the form ----------
section('the form: tap when the IV and the V arrive');
{
  const f = E.form({});
  check(f.chords.length === 36 && f.chords.slice(0, 12).join(' ') === 'A A A A D D A A E D A E', `three rounds of the 12-bar in A: ${f.chords.slice(0, 12).join(' ')}`);
  check(f.targets.map((t) => t.bar).join() === '4,8,16,20,28,32', `IV in bar 5, V in bar 9, each round: ${f.targets.map((t) => t.bar + 1)}`);
  const q = E.form({ progression: 'quick12', taps: 'changes', rounds: 2, sevenths: true, key: 'E' });
  check(q.chords.slice(0, 3).join(' ') === 'E7 A7 E7', 'quick change in E with sevenths');
  check(q.targets.filter((t) => t.round === 0).map((t) => t.bar + 1).join() === '2,3,5,7,9,10,11,12' && q.targets.some((t) => t.bar === 12), `every change, and round 2 starts with one: ${q.targets.map((t) => t.bar + 1)}`);
  const at = (offs) => f.targets.map((t, i) => t.beat + (Array.isArray(offs) ? offs[i] : offs));
  const g1 = E.gradeTaps(f, at(0));
  check(g1.hits === 6 && !g1.extras && g1.rounds.every((r) => r.ok) && g1.score === 1, 'taps on the downbeat: all right');
  check(E.gradeTaps(f, at(1.5)).rounds.every((r) => r.ok), 'taps a beat and a half late (hearing it, then tapping): right');
  check(E.gradeTaps(f, at(-0.8)).rounds.every((r) => r.ok), 'taps just ahead (counting): right');
  check(E.gradeTaps(f, at(3)).hits === 0, 'taps three beats late: missed');
  const every = Array.from({ length: 36 }, (_, b) => b * 4);
  const g2 = E.gradeTaps(f, every);
  check(g2.hits === 6 && g2.extras === 30 && g2.rounds.every((r) => !r.ok) && g2.score < 0.2, `tapping every bar doesn't pass (score ${g2.score.toFixed(2)})`);
  const g3 = E.gradeTaps(f, at([0, 0, 0, 0, 3, 3]));
  check(g3.rounds.map((r) => r.ok).join() === 'true,true,false', 'a round with misses is wrong');
  check(E.verdict({ pass: { correct: 2, of: 3 } }, g3.rounds).passed && !E.verdict({ pass: { correct: 3, of: 3 } }, g3.rounds).passed, 'rounds against pass.correct');
  check(E.verdict({ pass: { score: 0.8 } }, [], g1).passed && !E.verdict({ pass: { score: 0.8 } }, [], g2).passed, 'a share against pass.score (B04: 80%)');
}

section('verdict');
check(E.verdict({ pass: { correct: 4, of: 5 } }, [1, 1, 1, 1, 0].map((x) => ({ ok: !!x }))).passed, '4 of 5 passes F02');
check(!E.verdict({ pass: { correct: 4, of: 5 } }, [1, 1, 1, 0, 0].map((x) => ({ ok: !!x }))).passed, '3 of 5 fails it');
check(E.verdict({}, [1, 1, 1, 0].map((x) => ({ ok: !!x }))).passed && !E.verdict({}, [1, 1, 0, 0].map((x) => ({ ok: !!x }))).passed, 'no pass mark: all but one of four');

// ---------- the ear steps validate in a lesson ----------
section('the schema');
for (const test of C.EAR_TESTS) check(E.TESTS[test], `EarTest has the schema's ${test}`);
require('../js/lessons/_ear.js');
const ear = C.get('_ear');
check(ear && ear.built && !ear.errors.length, `_ear validates (${ear && ear.errors.join('; ')})`);
check(new Set(ear.def.steps.filter((s) => s.type === 'ear').map((s) => s.test)).size === C.EAR_TESTS.length, '_ear uses every ear test');
for (const s of ear.def.steps.filter((x) => x.type === 'ear')) check(E.items(s, 1).length >= 1, `${s.test}: items for _ear's step`);
const grooved = ear.def.steps.filter((s) => s.piece && s.piece.groove).map((s) => s.piece.groove);
check(Object.keys(BandLib.GROOVES).every((g) => grooved.includes(g)), `_ear has a listen step for every groove (${grooved})`);
check(grooved.every((g) => LP.expand(ear.def.steps.find((s) => s.piece && s.piece.groove === g)).groove === g), 'LessonPlay.expand carries the groove to the band');

// ---------- the grooves ----------
section('the grooves');
const A = { root: 9, pcs: [9, 1, 4] };
for (const id of Object.keys(BandLib.GROOVES)) {
  const bar = BandLib.grooveBar(id, { ...A, bar: 1, bars: 4 });
  const ev = bar.events;
  check(ev.every((e) => e.at >= 0 && e.at < 4), `${id}: everything inside the bar`);
  check(ev.some((e) => e.part === 'kick' && e.at === 0), `${id}: kick on 1`);
  check([1, 3].every((b) => ev.some((e) => (e.part === 'snare' || e.part === 'stick') && Math.abs(e.at - b) < 1e-9)), `${id}: backbeat on 2 and 4`);
  const bass = ev.filter((e) => e.part === 'bass');
  check(bass.length && bass[0].at === 0 && mod12(bass[0].midi) === 9 && bass.every((e) => e.midi >= 28 && e.midi <= 28 + 11 + 12), `${id}: the bass starts on the root, in the bass's range`);
  check(bass.every((e) => e.len > 0 && e.len <= 4), `${id}: bass lengths in beats`);
  const fill = BandLib.grooveBar(id, { ...A, bar: 3, bars: 4 }).events.filter((e) => e.part === 'snare').length;
  check(fill > ev.filter((e) => e.part === 'snare').length, `${id}: the last bar of the run fills`);
}
{
  const sb = BandLib.grooveBar('slowBlues', { ...A, bar: 1, bars: 12 }).events;
  const hats = sb.filter((e) => e.part === 'hat').map((e) => e.at);
  check(hats.length === 12 && hats.every((t, i) => Math.abs(t - i / 3) < 1e-9), '12/8: the hi-hat on every triplet 8th');
  const bassOn = sb.filter((e) => e.part === 'bass' && Number.isInteger(e.at)).map((e) => mod12(e.midi - 9));
  check(bassOn.join() === '0,4,7,9', `slow blues bass walks R 3 5 6 on the beats (${bassOn})`);
  near(4 * 60 / 45, 5.333, 0.001, 'at 45 bpm a 12/8 bar lasts');
  const sh = BandLib.grooveBar('shuffle', { ...A, bar: 1, bars: 12 });
  near(sh.swing, 2 / 3, 1e-9, 'the shuffle swings its hats');
  check(sh.events.filter((e) => e.part === 'hat').some((e) => Math.abs(e.at - (2 / 3)) < 1e-9), 'shuffle hat on the swung "&"');
  const rk = BandLib.grooveBar('rockSlow', { ...A, bar: 1, bars: 4 });
  check(rk.events.filter((e) => e.part === 'hat').length === 8 && rk.events.filter((e) => e.part === 'bass').length === 4, 'rock: 8 hats and the root each beat');
  const st = BandLib.grooveBar('strum', { ...A, bar: 1, bars: 4, notes: LS.voicing('A') });
  const strums = st.events.filter((e) => e.part === 'strum');
  check(strums.map((e) => (e.dir === 'down' ? 'D' : 'U')).join('') === 'DDUUDU', `strum: D D U U D U (${strums.map((e) => e.dir[0]).join('')})`);
  check(JSON.stringify(strums[0].notes) === JSON.stringify(LS.voicing('A')) && strums[2].notes.length === 4, 'strum: the given open shape down, its top four strings up');
  check(strums.every((e, i) => Math.abs(e.at + e.len - (strums[i + 1] ? strums[i + 1].at : 4)) < 1e-9), 'strum: each rings until the next');
  const v = BandLib.chordVoicing(9, [9, 0, 4]);
  check(v[0] === 45 && v.map(mod12).includes(0) && !v.map(mod12).includes(1), `a voicing from pitch classes (Am: ${v})`);
  let threw = false;
  try { BandLib.grooveBar('nope', A); } catch { threw = true; }
  check(threw, 'an unknown groove throws');
}

console.log(failures ? `${failures} FAILED, ${passes} passed` : `all ear tests passed (${passes} checks)`);
process.exit(failures ? 1 : 0);
