// Tests the chord checker (js/chordcheck.js) on strums of every chord shape the course names
// (ChordShapes.COURSE): played right, and with each mistake a beginner makes, one string at a time:
//   mute   a string that should ring doesn't (a finger touching it)
//   open   a fretted string rings open (its finger slipped off)
//   +1     a string sounds a fret too high
//   sharp  a string is 40 cents sharp (out of tune)
//   ring   a string marked × rings open
// on mixes of real recorded notes (test/lib/strums.js: an acoustic, an electric and a nylon-string guitar)
// and on synthetic stiff strings. It prints the measured accuracy (the README's table) and fails under
// the floors below. Strings whose every partial another string shares (an octave or a 12th above a
// lower string: the high e in Am) can't be heard on their own; the checker reports them as "shared"
// and doesn't grade them, so a mistake on one is missed: the "all mistakes" line counts those too.
// FULL=1 also runs the nylon guitar and the harder conditions (a detuned guitar, a phone mic, noise,
// fast and slow strums).
// Run: node web/test/chordcheck.test.js
'use strict';
globalThis.Theory = require('../js/theory.js');
globalThis.PolyTune = require('../js/polytune.js');
const CS = require('../js/chordshapes.js');
const CC = require('../js/chordcheck.js');
const { SR, real, synth } = require('./lib/strums.js');

let failures = 0;
let passes = 0;
const check = (ok, msg) => { if (ok) passes++; else { failures++; console.log('  FAIL', msg); } };
const FULL = !!process.env.FULL;
const OPENS = { standard: [40, 45, 50, 55, 59, 64], dropD: [38, 45, 50, 55, 59, 64] };
const pct = (a, b) => (b ? (100 * a) / b : 100).toFixed(1);

// ---------- the helpers the steps use ----------
console.log('strum windows');
{
  const w = new CC.StrumWindows();
  check(w.onset(1).length === 0 && w.tick(1.3).length === 0, 'nothing before 0.65 s');
  const r = w.tick(1.66);
  check(r.length === 1 && Math.abs(r[0].from - 1.05) < 1e-9 && Math.abs(r[0].to - 1.65) < 1e-9, `a strum alone: 0.05–0.65 s after it (${JSON.stringify(r)})`);
  check(w.tick(3).length === 0, 'once');
  w.onset(5);
  const f = w.onset(5.4);
  check(f.length === 1 && Math.abs(f[0].to - 5.39) < 1e-9, 'a fast change: cut just before the next strum');
  check(w.onset(5.5).length === 0, 'a strum cut under 0.2 s is skipped');
  const buf = { x: Float32Array.from({ length: 48000 }, (_, i) => i), sampleRate: 48000 };
  const c = CC.cut(buf, 10, 9.25, 9.75);
  check(c && c.length === 24000 && c[0] === 12000, 'cut: the window\'s samples from the engine\'s last second');
  check(CC.cut(buf, 10, 8.5, 9.1) === null, 'cut: a window that has left the buffer');
}

console.log('advice');
{
  const S = (v) => ({ strings: v.map((verdict, i) => ({ s: 6 - i, verdict, fret: 2, heardFret: 0, cents: 32 })) });
  check(CC.advice(S(['quiet', 'ok', 'ok', 'ok', 'ok', 'ok'])).kind === 'ok', 'clean');
  check(/low E rang/.test(CC.advice(S(['ringing', 'ok', 'missing', 'ok', 'ok', 'ok'])).title), 'a ringing string first');
  check(/D string sounded the open string/.test(CC.advice(S(['quiet', 'ok', 'wrong', 'ok', 'ok', 'ok'])).title), 'a wrong note');
  check(/G didn.t ring/.test(CC.advice(S(['quiet', 'ok', 'ok', 'missing', 'ok', 'ok'])).title), 'a missing string');
  check(/32 cents sharp/.test(CC.advice(S(['quiet', 'ok', 'ok', 'ok', 'tune', 'ok'])).text), 'out of tune');
}

// ---------- the cases ----------
// Every course shape, right and with each mistake, each mistake on each string it can happen to.
function cases(sh) {
  const OPEN = OPENS[sh.tuning || 'standard'];
  const base = sh.frets.map((f, i) => (f == null ? null : { midi: OPEN[i] + f }));
  const right = sh.frets.map((f) => (f == null ? 'quiet' : 'ok'));
  const out = [{ label: 'right', notes: base, want: right, at: null }];
  const one = (label, i, note, verdict) => { const n = base.slice(); n[i] = note; out.push({ label, notes: n, want: right.map((v, k) => (k === i ? verdict : v)), at: i }); };
  sh.frets.forEach((f, i) => {
    if (f == null) { one('ring', i, { midi: OPEN[i] }, 'ringing'); return; }
    one('mute', i, null, 'missing');
    if (f > 0) one('open', i, { midi: OPEN[i] }, 'wrong');
    one('+1', i, { midi: OPEN[i] + f + 1 }, 'wrong');
    one('sharp', i, { midi: OPEN[i] + f, cents: 40 }, 'tune');
  });
  return out;
}

// Runs every case through the checker. Per string: right if its verdict is the wanted one, or "shared"
// on a string that rang (not graded, so not a false alarm). Per strum: a right strum must be clean; a
// wrong one must not be, counted apart for mistakes on strings that can be heard on their own.
function measure(name, render, { shapes = CS.COURSE } = {}) {
  const cc = new CC.ChordChecker({ sampleRate: SR });
  const st = { strings: [0, 0], right: [0, 0], wrongAudible: [0, 0], wrongAll: [0, 0], falseAlarm: [0, 0], shared: [0, 0] };
  const byKind = {};
  let sd = 1;
  for (const [n, o] of shapes) {
    const sh = CS.get(n, o);
    for (const c of cases(sh)) {
      const r = cc.check(render(c.notes.filter(Boolean), sd++), sh);
      r.strings.forEach((s, k) => {
        const want = c.want[k];
        const ok = s.verdict === want || (want === 'ok' && s.verdict === 'shared');
        st.strings[1]++; if (ok) st.strings[0]++;
        if (want === 'ok' || want === 'quiet') { st.falseAlarm[1]++; if (!ok) st.falseAlarm[0]++; }
        if (s.want === 'sound') { st.shared[1]++; if (s.own === 0) st.shared[0]++; }
      });
      if (c.at == null) { st.right[1]++; if (r.clean) st.right[0]++; continue; }
      const k = c.label;
      byKind[k] = byKind[k] || [0, 0];
      byKind[k][1]++; if (!r.clean) byKind[k][0]++;
      st.wrongAll[1]++; if (!r.clean) st.wrongAll[0]++;
      const target = r.strings[c.at];
      if (sh.frets[c.at] == null || target.own > 0) { st.wrongAudible[1]++; if (!r.clean) st.wrongAudible[0]++; }
    }
  }
  const row = `${name.padEnd(28)} ${pct(...st.strings).padStart(5)}%   ${pct(...st.right).padStart(5)}%   ${pct(...st.wrongAudible).padStart(5)}%   ${pct(...st.wrongAll).padStart(5)}%   ${pct(...st.falseAlarm).padStart(4)}%   ${Object.entries(byKind).map(([k, v]) => `${k} ${pct(...v)}%`).join(', ')}`;
  console.log(row);
  return st;
}

console.log('\nevery course shape, right and with one mistake (per string; per strum: right ones clean, wrong ones caught)');
console.log(`${'strums'.padEnd(28)} string  right   caught  caught  false   caught by mistake`);
console.log(`${''.padEnd(28)}         clean   (heard) (all)   alarm`);
const runs = [
  ['real acoustic', (notes, sd) => real('acoustic', notes, { sd })],
  ['real electric', (notes, sd) => real('electric', notes, { sd })],
  ['synthetic stiff strings', (notes, sd) => synth(notes, { sd })],
];
if (FULL) {
  runs.push(
    ['real nylon', (notes, sd) => real('nylon', notes, { sd })],
    ['acoustic, detuned ±8¢', (notes, sd) => real('acoustic', notes, { sd, detune: 8 })],
    ['acoustic, phone mic (hp 250)', (notes, sd) => real('acoustic', notes, { sd, hp: 250 })],
    ['acoustic, room noise −34 dB', (notes, sd) => real('acoustic', notes, { sd, noise: 3e-3 })],
    ['acoustic, slow strum (25 ms)', (notes, sd) => real('acoustic', notes, { sd, gap: 0.025 })],
    ['acoustic, fast strum (3 ms)', (notes, sd) => real('acoustic', notes, { sd, gap: 0.003 })],
    ['acoustic, short (0.3 s)', (notes, sd) => real('acoustic', notes, { sd, dur: 0.3 }), { strings: 0.93, right: 0.92, caught: 0.93, alarm: 0.03 }],
  );
}
const results = runs.map(([name, render, floors]) => [name, measure(name, render), floors]);
const share = results[0][1].shared;
console.log(`(${pct(...share)}% of the strings that should ring share every partial with a lower string)`);
// The floors: measured values, rounded down a little, so a change that makes the checker worse fails. A
// 0.3 s strum (two strums a second, in fast changes) has its own: its spectrum is coarser.
for (const [name, st, fl = { strings: 0.94, right: 0.95, caught: 0.93, alarm: 0.02 }] of results) {
  const P = (x) => `${Math.round(x * 100)}%`;
  check(st.strings[0] / st.strings[1] >= fl.strings, `${name}: per-string accuracy ${pct(...st.strings)}% (floor ${P(fl.strings)})`);
  check(st.right[0] / st.right[1] >= fl.right, `${name}: right strums clean ${pct(...st.right)}% (floor ${P(fl.right)})`);
  check(st.wrongAudible[0] / st.wrongAudible[1] >= fl.caught, `${name}: mistakes on strings heard alone caught ${pct(...st.wrongAudible)}% (floor ${P(fl.caught)})`);
  check(st.falseAlarm[0] / st.falseAlarm[1] <= fl.alarm, `${name}: false alarms ${pct(...st.falseAlarm)}% (ceiling ${P(fl.alarm)})`);
}

// ---------- the changes counter ----------
console.log('\nchanges');
{
  const cc = new CC.ChordChecker({ sampleRate: SR });
  const am = CS.get('Am');
  const e = CS.get('E');
  const notes = (sh) => sh.midis.filter((m) => m != null).map((midi) => ({ midi }));
  const c = new CC.ChangesCounter({ shapes: [am, e], checker: cc });
  const seq = [am, e, e, am, e, am];
  const got = seq.map((sh, i) => c.push(real('acoustic', notes(sh), { sd: 100 + i, dur: 0.45 })));
  check(c.count === 5, `Am E E Am E Am: 5 counted (the repeated E isn't), got ${c.count}`);
  check(got[2].counted === false && got[2].chord === 1, 'the repeated E is heard as E but not counted');
  // A strum of E with the G string's G♯ muted (a string heard on its own) isn't counted.
  const d = new CC.ChangesCounter({ shapes: [am, e], checker: cc });
  d.push(real('acoustic', notes(am), { sd: 200 }));
  const bad = notes(e).filter((n) => n.midi !== 56);
  const r = d.push(real('acoustic', bad, { sd: 201 }));
  check(!r.counted && d.count === 1, 'an E with its G string muted isn\'t counted');
  const h = new CC.ChangesCounter({ shapes: [am, e], checker: cc, grade: 'heard' });
  h.push(real('acoustic', notes(am), { sd: 300 }));
  h.push(real('acoustic', notes(e), { sd: 301 }));
  check(h.count === 2, 'the "heard" grade counts heard chords');
}

// ---------- as the steps run it ----------
// A stream of strums through the app's onset detector (js/onset.js, in 128-sample blocks as the worklet
// runs it), the engine's last 32768 samples (AudioEngine.readStrum) read every 10 ms, StrumWindows and cut,
// as js/steps/chord.js and changes.js do.
console.log('\nthe steps\' audio path');
{
  const { OnsetDetector } = require('../js/onset.js');
  const notes = (n) => CS.get(n).midis.filter((m) => m != null).map((midi) => ({ midi }));
  // chords: [[name, at (s)]], each strum lasting until the next.
  function stream(chords, total) {
    const buf = new Float32Array(Math.round(total * SR));
    chords.forEach(([n, at], k) => {
      const len = (k + 1 < chords.length ? chords[k + 1][1] : total) - at;
      const x = real('acoustic', notes(n), { sd: 500 + k, after: 0, dur: len, gap: 0.008 });
      const n0 = Math.round(at * SR);
      for (let i = 0; i < x.length && n0 + i < buf.length; i++) buf[n0 + i] += 2 * x[i];
    });
    return buf;
  }
  function run(buf, onWindow) {
    const det = new OnsetDetector({ sampleRate: SR, gateDb: -50, refractory: 0.05 });
    const w = new CC.StrumWindows();
    const ring = { x: new Float32Array(32768), sampleRate: SR };
    let next = 0.01;
    for (let i = 0; i + 128 <= buf.length; i += 128) {
      const end = i + 128;
      const now = end / SR;
      const take = (list) => {
        if (!list.length) return;
        ring.x.set(buf.subarray(Math.max(0, end - 32768), end), Math.max(0, 32768 - end));
        for (const win of list) { const x = CC.cut(ring, now, win.from, win.to); if (x) onWindow(x, win); }
      };
      for (const o of det.process(buf.subarray(i, end), i)) take(w.onset(o.t));
      if (now >= next) { next += 0.01; take(w.tick(now)); }
    }
  }
  const cc = new CC.ChordChecker({ sampleRate: SR });
  const am = CS.get('Am');
  const strums = [];
  run(stream([0.5, 2, 3.5, 5, 6.5, 8].map((t) => ['Am', t]), 9.5), (x) => strums.push(cc.check(x, am)));
  check(strums.length === 6, `six strums, six windows (got ${strums.length})`);
  check(strums.filter((r) => r.clean).length === 6, `every Am strum clean (${strums.map((r) => r.clean).join(' ')})`);
  const bad = [];
  const amNoC = (k) => notes('Am').filter((n) => n.midi !== 60);
  {
    const buf = new Float32Array(Math.round(5 * SR));
    [0.5, 2.5].forEach((at, k) => { const x = real('acoustic', amNoC(k), { sd: 600 + k, after: 0, dur: 2, gap: 0.008 }); const n0 = Math.round(at * SR); for (let i = 0; i < x.length; i++) buf[n0 + i] += 2 * x[i]; });
    run(buf, (x) => bad.push(cc.check(x, am)));
  }
  check(bad.length === 2 && bad.every((r) => !r.clean && r.strings[4].verdict === 'missing'), 'Am with the B string muted: not clean, the B string missing');
  // One-minute changes, fast: a strum a second, Am and E in turn, for 20 s.
  const seq = [];
  for (let k = 0; k < 20; k++) seq.push([k % 2 ? 'E' : 'Am', 0.5 + k]);
  const counter = new CC.ChangesCounter({ shapes: [am, CS.get('E')], checker: cc });
  run(stream(seq, 21), (x) => counter.push(x));
  check(counter.strums === 20 && counter.count >= 19, `changes at a strum a second: ${counter.count} of ${counter.strums} counted (≥ 19)`);
  console.log(`  ${counter.count} of 20 changes counted at a strum a second`);
}

console.log(failures ? `\n${failures} FAILED (${passes} passed)` : `\nAll ${passes} checks passed.`);
process.exit(failures ? 1 : 0);
