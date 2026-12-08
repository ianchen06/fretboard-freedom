// Tests the Tuner's pitch engine on real guitar recordings (test/data/), as the Tuner hears them:
// through a line input, a phone's mic (its roll-off takes ~10 dB more off the low E's already weak
// fundamental) in a room, and an unplugged electric's level, a few dB over the room's noise.
// Real strings are what the synthetic tests can't fully stand in for: their harmonics are stretched
// and each wanders by a few cents, the low E's fundamental is 20-30 dB under its 2nd harmonic,
// other strings ring in sympathy. A tuner that only passes synthetic tests can fail on these.
// Each clip's reference pitch is its own: the fundamental of a stiff-string fit to its first ten
// partials, read from one 2 s spectrum (as the engine defines a string's pitch).
// Run: node web/test/realguitar.test.js
'use strict';
const { TunerEngine } = require('../js/tunerengine.js');
const { SR, CLIPS, SCENES, load, reference, scene, cents, pct, setSeed } = require('./lib/realguitar.js');

let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.log('  FAIL', msg); } };

// The engine fed as the Tuner page feeds it: the latest 32768 samples every 30 ms.
function tuner(x) {
  const e = new TunerEngine({ sampleRate: SR });
  e.setPrior({ strings: [40, 45, 50, 55, 59, 64] });
  const out = [];
  for (let i = 1440; i <= x.length; i += 1440) {
    const r = e.process(x.subarray(Math.max(0, i - 32768), i), i / SR);
    if (r.freq != null) out.push({ t: i / SR, freq: r.freq });
  }
  return out;
}

for (const [kind, note, midi] of CLIPS) {
  const clip = load(kind, note);
  const ref = reference(clip, midi);
  console.log(`${kind} ${note}: reference ${ref.toFixed(3)} Hz (${cents(ref, 440 * 2 ** ((midi - 69) / 12)).toFixed(1)}¢ from ${note})`);
  for (const [name, opts] of SCENES) {
    setSeed(5 + midi);
    const { x, onset } = scene(clip, opts);
    const out = tuner(x);
    const quiet = name.startsWith('unplugged');
    const win = out.filter((o) => o.t >= onset + 0.4 && o.t <= onset + 2.2);
    const c = win.map((o) => cents(o.freq, ref));
    const wrong = c.filter((v) => Math.abs(v) > 40).length;
    const first = out.find((o) => o.t > onset && Math.abs(cents(o.freq, ref)) < 10);
    const cover = win.length / (1.8 / 0.03);
    const med = pct(c, 0.5);
    // The needle's jitter: each reading against the median of its ±150 ms neighbours.
    const dev = win.map((o) => { const nb = win.filter((q) => Math.abs(q.t - o.t) <= 0.15).map((q) => cents(q.freq, ref)); return Math.abs(cents(o.freq, ref) - pct(nb, 0.5)); });
    const jit = pct(dev, 0.9);
    console.log(`  ${name}: ${(cover * 100).toFixed(0)}% of the time, first after ${first ? (first.t - onset).toFixed(2) : '-'} s, median ${Number.isFinite(med) ? med.toFixed(2) : '-'}¢, jitter ${Number.isFinite(jit) ? jit.toFixed(2) : '-'}¢`);
    check(wrong === 0, `${kind} ${note}, ${name}: ${wrong} readings of the wrong note`);
    if (quiet) {
      // The hard case: it has to be heard, and right when it is.
      check(first && first.t - onset < 0.5, `${kind} ${note}, ${name}: first reading ${first ? (first.t - onset).toFixed(2) : 'never'}`);
      check(cover >= 0.25, `${kind} ${note}, ${name}: shown ${(cover * 100).toFixed(0)}% of the time`);
      check(Math.abs(med) < 3, `${kind} ${note}, ${name}: median ${med.toFixed(2)}¢ off`);
    } else {
      check(first && first.t - onset < 0.35, `${kind} ${note}, ${name}: first reading ${first ? (first.t - onset).toFixed(2) : 'never'}`);
      check(cover >= 0.8, `${kind} ${note}, ${name}: shown ${(cover * 100).toFixed(0)}% of the time`);
      check(Math.abs(med) < 2, `${kind} ${note}, ${name}: median ${med.toFixed(2)}¢ off`);
      check(jit < 0.6, `${kind} ${note}, ${name}: jitter ${jit.toFixed(2)}¢`);
    }
  }
}

if (failures) { console.log(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nAll real-guitar tests passed.');
