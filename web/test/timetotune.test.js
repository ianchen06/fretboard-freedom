// How fast the Tuner page says a string is in tune (its ✓), and that it doesn't say so for a string
// that isn't: the pitch engine (js/tunerengine.js) and the page's guide (js/tuneguide.js) at their
// defaults, on real guitar recordings (test/data/, all six strings), through a line input, a phone's
// mic close and across the room, and at an unplugged electric's level (test/lib/realguitar.js).
//
// Each pluck is tuned "to" a target: its own pitch (in tune), half the tolerance off (in tune, as a
// string tuned by hand nearly always is), and 4-6 cents off (out of tune: no ✓ may come). What's
// timed is from the pick to the ✓. A real string's pitch wanders by a few cents for about its first
// second (the pick's pitch glide, its partials beating), so a ✓ held to ±1¢ often never comes and the
// string has to be plucked again; that is why ±2¢, held 0.5 s, is the default (README, Tuner).
// Run: node web/test/timetotune.test.js
'use strict';
const { TunerEngine } = require('../js/tunerengine.js');
const { TuneGuide } = require('../js/tuneguide.js');
const { SR, CLIPS, SCENES, load, reference, scene, setSeed } = require('./lib/realguitar.js');

let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.log('  FAIL', msg); } };
const STD = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
const STRING = { 40: 6, 45: 5, 50: 4, 55: 3, 59: 2, 64: 1 };
const median = (v) => { const s = v.slice().sort((a, b) => a - b); return s[s.length >> 1]; };

// The six long clips, and the D and B strings (1.6 s, from test/data/notes/).
const clips = [...CLIPS, ['acoustic', 'D3', 50], ['acoustic', 'B3', 59]];

// The engine's readings for every clip and scene, once (the guide is cheap to run again).
const runs = [];
for (const [kind, note, midi] of clips) {
  const clip = load(kind, note);
  const ref = reference(clip, midi);
  for (const [name, opts] of SCENES) {
    setSeed(5 + midi);
    const { x, onset } = scene(clip, opts);
    const e = new TunerEngine({ sampleRate: SR });
    e.setPrior({ strings: Object.values(STD), pinned: midi });
    const rs = [];
    for (let i = 1440; i <= x.length; i += 1440) {
      const r = e.process(x.subarray(Math.max(0, i - 32768), i), i / SR);
      if (r.freq != null) rs.push({ t: i / SR - onset, freq: r.freq, spread: r.spread });
    }
    runs.push({ kind, note, midi, ref, name, rs });
  }
}

// When the ✓ comes (s after the pick), with the string `off` cents from its target, or null.
function tick(run, off, opts = {}) {
  // The reference pitch that puts this string's target `off` cents under the clip's own pitch.
  const a4 = (440 * run.ref * 2 ** (-off / 1200)) / (440 * 2 ** ((run.midi - 69) / 12));
  const g = new TuneGuide({ open: STD, a4, ...opts });
  g.pin(STRING[run.midi]);
  for (const r of run.rs) if (g.push(r).justTuned) return r.t;
  return null;
}

function measure(opts = {}) {
  const tol = opts.tolerance || new TuneGuide({ open: STD }).tolerance;
  const byScene = {};
  let ticks = 0, tries = 0, falseTicks = 0, outTries = 0;
  const times = [];
  for (const run of runs) {
    for (const off of [0, tol / 2, -tol / 2]) {
      const t = tick(run, off, opts);
      tries++;
      if (t != null) { ticks++; times.push(t); }
      (byScene[run.name] = byScene[run.name] || []).push(t);
    }
    for (const off of [5, -5, 6, -6]) { outTries++; if (tick(run, off, opts) != null) falseTicks++; }
  }
  return { tol, byScene, ticks, tries, falseTicks, outTries, times };
}

console.log('the default (±2¢, held 0.5 s), against the default before (±1¢, held 0.6 s)');
const now = measure();
const before = measure({ tolerance: 1, holdTime: 0.6 });
for (const [label, m] of [['±2¢', now], ['±1¢', before]]) {
  console.log(`  ${label}: ✓ on ${m.ticks}/${m.tries} in-tune plucks, median ${median(m.times).toFixed(2)} s after the pick; ✓ on ${m.falseTicks}/${m.outTries} plucks 5-6¢ out`);
}
for (const [name, ts] of Object.entries(now.byScene)) {
  const ok = ts.filter((t) => t != null);
  console.log(`    ${name}: ${ok.length}/${ts.length}, median ${ok.length ? median(ok).toFixed(2) : '-'} s`);
}
check(now.tol === 2, `default tolerance ±${now.tol}¢`);
// ... and a string 4¢ out (2¢ outside it) all but never.
let near = 0;
for (const run of runs) for (const off of [4, -4]) if (tick(run, off) != null) near++;
console.log(`  ✓ on ${near}/${runs.length * 2} plucks 4¢ out`);
check(near <= 0.03 * runs.length * 2, `${near} ✓ for strings 4¢ out`);
// Nothing 5¢ or more out gets a ✓.
check(now.falseTicks === 0, `${now.falseTicks} ✓ for strings 5-6¢ out`);
// An in-tune string gets its ✓ from one pluck nearly always, and well within the time it rings.
for (const [name, ts] of Object.entries(now.byScene)) {
  const ok = ts.filter((t) => t != null);
  const quiet = name.startsWith('unplugged');
  check(ok.length >= (quiet ? 0.65 : 0.9) * ts.length, `${name}: ✓ on ${ok.length}/${ts.length} in-tune plucks`);
  check(ok.length && median(ok) < 1.5, `${name}: median ${ok.length ? median(ok).toFixed(2) : '-'} s to the ✓`);
}
// ... more often than at ±1¢, and sooner.
check(now.ticks > before.ticks, `✓ on ${now.ticks} plucks, ${before.ticks} at ±1¢`);
check(median(now.times) < median(before.times), `median ${median(now.times).toFixed(2)} s, ${median(before.times).toFixed(2)} s at ±1¢`);

if (failures) { console.log(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nAll time-to-tune tests passed.');
