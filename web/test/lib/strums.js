// Strummed chords for the chord checker's tests (test/chordcheck.test.js), right and with a beginner's
// mistakes, two ways:
// - synthetic: stiff strings (the tuner tests' model: inharmonic partials, the wound strings stiffer),
//   each with its own pick position, level and losses, a weak fundamental on the low strings (as real
//   recordings have, 20–30 dB under the 2nd harmonic on the low E), a strum's stagger and room noise;
// - real: mixes of single notes recorded on real guitars (test/data/notes, tonejs-instruments, CC BY 3.0),
//   each resampled from the nearest recorded note to the pitch it's needed at (at most two semitones).
//   A stand-in for real strums (BUILD-PLAN E3): real strings' partials, decay and body, but no
//   sympathetic ringing between strings and no pick noise across them. The owner's real strums (H1) come
//   later.
// A mistake: { s, kind }: 'dead' (a finger touching the string: a short thud, then nothing), 'fret'
// (a fret off: dfret ±1), 'sharp' (pressed too hard or out of tune: cents), 'ring' (a string that
// shouldn't sound rings open).
'use strict';
const fs = require('fs');
const path = require('path');

const SR = 48000;
const hz = (m, a4 = 440) => a4 * 2 ** ((m - 69) / 12);
const OPEN = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- real notes ----------
const NOTE = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'];
const DIR = path.join(__dirname, '..', 'data', 'notes');
const avail = {};
for (const f of fs.readdirSync(DIR)) {
  const m = /^guitar-(\w+)-([A-G]s?)(\d)\.s16$/.exec(f);
  if (!m) continue;
  (avail[m[1]] = avail[m[1]] || []).push(12 * (Number(m[3]) + 1) + NOTE.indexOf(m[2]));
}
const clipCache = new Map();
// A clip at 48 kHz (×4 windowed sinc), from 2 ms before its attack.
function clip(kind, midi) {
  const key = `${kind}:${midi}`;
  if (clipCache.has(key)) return clipCache.get(key);
  const name = `${NOTE[midi % 12]}${Math.floor(midi / 12) - 1}`;
  const b = fs.readFileSync(path.join(DIR, `guitar-${kind}-${name}.s16`));
  const x = new Float32Array(b.length / 2);
  for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(2 * i) / 32768;
  const U = 4;
  const L = 12;
  const y = new Float32Array(x.length * U);
  for (let n = 0; n < y.length; n++) {
    let s = 0;
    const c = n / U;
    for (let m = Math.ceil(c - L); m <= Math.floor(c + L); m++) {
      if (m < 0 || m >= x.length) continue;
      const u = c - m;
      const sinc = u === 0 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u);
      s += x[m] * sinc * (0.42 + 0.5 * Math.cos((Math.PI * u) / L) + 0.08 * Math.cos((2 * Math.PI * u) / L));
    }
    y[n] = s;
  }
  let peak = 0;
  for (const v of y) peak = Math.max(peak, Math.abs(v));
  let a = 0;
  while (a < y.length && Math.abs(y[a]) < 0.1 * peak) a++;
  const out = { x: y.subarray(Math.max(0, a - Math.round(0.002 * SR))), peak };
  clipCache.set(key, out);
  return out;
}
const kinds = () => Object.keys(avail);
// The nearest recorded note to midi (ties: the one below, so it's resampled up).
const nearest = (kind, midi) => avail[kind].slice().sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi) || a - b)[0];

// Adds a real note at `at` s, pitch midi + cents/100, level amp (relative to the clip's peak), lasting dur.
function addReal(buf, kind, midi, at, { amp = 0.3, cents = 0, dur = 2, choke = null } = {}) {
  const src = nearest(kind, midi);
  const c = clip(kind, src);
  const ratio = 2 ** ((midi - src) / 12 + cents / 1200);
  const n0 = Math.round(at * SR);
  const len = Math.min(Math.floor((c.x.length - 2) / ratio), buf.length - n0, Math.floor(dur * SR));
  const g = amp / c.peak;
  for (let i = 0; i < len; i++) {
    const p = i * ratio;
    const k = Math.floor(p);
    let v = c.x[k] + (c.x[k + 1] - c.x[k]) * (p - k);
    if (choke != null) v *= Math.exp(-Math.max(0, i / SR - 0.004) * choke);
    buf[n0 + i] += g * v * Math.min(1, (len - i) / (0.01 * SR));
  }
}

// ---------- synthetic strings ----------
function addSynth(buf, midi, at, rand, { amp = 0.3, cents = 0, dur = 2, choke = null, s = 3 } = {}) {
  const f0 = hz(midi) * 2 ** (cents / 1200);
  const p = 0.08 + 0.2 * rand(); // pick position (share of the string)
  const B = s >= 4 ? 1.2e-4 : 5e-5;
  const n0 = Math.round(at * SR);
  const len = Math.min(buf.length - n0, Math.floor(dur * SR));
  const tilt = s >= 5 ? -8 - 12 * rand() : -2 * rand(); // dB on the fundamental: the low strings' is weak
  for (let h = 1; h <= 24 && h * f0 < 6000; h++) {
    const fh = h * f0 * Math.sqrt(1 + B * h * h);
    let a = (amp * Math.abs(Math.sin(h * Math.PI * p))) / h ** 0.9;
    if (h === 1) a *= 10 ** (tilt / 20);
    a *= 10 ** (((rand() * 2 - 1) * 4) / 20); // a few dB of body and pickup colour on each partial
    const dec = (0.7 + 0.35 * h * (1 + rand() * 0.5)) + (choke || 0);
    const w = (2 * Math.PI * fh) / SR;
    const ph = rand() * 6.28;
    for (let i = 0; i < len; i++) buf[n0 + i] += a * Math.exp(-dec * (i / SR)) * Math.sin(w * i + ph);
  }
}

// A strum of `frets` (low E first, null = not played) with mistakes, as { x (the analysis window: n
// samples from `from` s after the strum's first string), sounding: { s: midi } (what really rang) }.
// opts: { how: 'synth' | kind ('acoustic', 'electric'), seed, open (tuning), noise, stagger (s between
// strings), from, n, levels (dB spread between strings), dir ('down' | 'up') }.
function strum(frets, mistakes = [], opts = {}) {
  const { how = 'synth', seed = 1, open = OPEN, noise = 0.002, stagger = 0.012, from = 0.1, n = 32768, levels = 8, dir = 'down' } = opts;
  const rand = rng(seed * 7919 + 13);
  const total = from + n / SR + 0.1;
  const buf = new Float32Array(Math.ceil(total * SR));
  const plan = {};
  frets.forEach((f, i) => { if (f != null) plan[6 - i] = { midi: open[6 - i] + f }; });
  for (const m of mistakes) {
    if (m.kind === 'ring') plan[m.s] = { midi: open[m.s] };
    else if (!plan[m.s]) continue;
    else if (m.kind === 'dead') plan[m.s].choke = 60;
    else if (m.kind === 'fret') plan[m.s].midi += m.dfret || 1;
    else if (m.kind === 'sharp') plan[m.s].cents = m.cents || 30;
  }
  const order = Object.keys(plan).map(Number).sort((a, b) => (dir === 'down' ? b - a : a - b));
  const sounding = {};
  order.forEach((s, k) => {
    const p = plan[s];
    const at = 0.02 + k * stagger * (0.7 + 0.6 * rand());
    const amp = 0.25 * 10 ** (((rand() * 2 - 1) * levels) / 2 / 20) * (p.choke ? 0.5 : 1);
    const cents = (p.cents || 0) + (rand() * 2 - 1) * 4; // a string a few cents out, as tuned by ear or a strum
    if (how === 'synth') addSynth(buf, p.midi, at, rand, { amp, cents, choke: p.choke, s });
    else addReal(buf, how, p.midi, at, { amp, cents, choke: p.choke });
    if (!p.choke) sounding[s] = p.midi;
  });
  for (let i = 0; i < buf.length; i++) buf[i] += noise * (rand() * 2 - 1);
  const a = Math.round((0.02 + from) * SR);
  return { x: buf.subarray(a, a + n), buf, sounding, sampleRate: SR, attack: 0.02 };
}

// One picked note (real, from the nearest recording), as { buf } with its attack 20 ms in.
function note(midi, { how = 'acoustic', amp = 0.3, cents = 0, dur = 1.4 } = {}) {
  const buf = new Float32Array(Math.ceil((dur + 0.1) * SR));
  if (how === 'synth') addSynth(buf, midi, 0.02, rng(midi), { amp, cents, dur });
  else addReal(buf, how, midi, 0.02, { amp, cents, dur });
  return { buf, sampleRate: SR };
}

module.exports = { SR, strum, note, kinds, avail, OPEN, rng };
