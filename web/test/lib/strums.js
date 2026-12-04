// Strummed chords for testing the chord checker (js/chordcheck.js), two ways:
// - real(): a mix of real recorded notes (test/data/notes, see its README). Each string's note is the
//   guitar's own recording of that pitch where there is one (the acoustic set is chromatic from D2 to
//   D5), otherwise the nearest recording resampled (the electric and nylon sets are sparser: up to
//   1.5 semitones). A stand-in for a real strum: separately recorded notes, so no sympathetic
//   strings, no buzz, no fret noise, and each note from whichever string it was recorded on.
// - synth(): the stiff-string model of test/polytune.test.js: random pick positions and levels,
//   inharmonic partials (wound strings stiffer), the strings a few ms apart.
// Both return the window the checker reads (the step reads 50 ms after the attack): `dur` s starting
// `after` s after the last string's attack.
'use strict';
const fs = require('fs');
const path = require('path');

const SR = 48000;
const DIR = path.join(__dirname, '..', 'data', 'notes');
const NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'];
const midiOf = (n) => { const m = /^([A-G]s?)(\d)$/.exec(n); return NAMES.indexOf(m[1]) + 12 * (Number(m[2]) + 1); };
const nameOf = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const AVAIL = {};
for (const f of fs.readdirSync(DIR)) {
  const [kind, n] = f.replace('.s16', '').split('-');
  (AVAIL[kind] = AVAIL[kind] || []).push(midiOf(n));
}

let seed = 1;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

// 12 kHz → 48 kHz with a windowed sinc (as test/realguitar.test.js), from 2 ms before the attack (the
// first sample over 10% of the peak), normalised to a peak of 1.
const cache = new Map();
function load(kind, midi) {
  const key = `${kind}-${nameOf(midi)}`;
  if (cache.has(key)) return cache.get(key);
  const b = fs.readFileSync(path.join(DIR, `${key}.s16`));
  const x = new Float32Array(b.length / 2);
  for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(2 * i) / 32768;
  const U = 4;
  const L = 16;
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
  const clip = y.slice(Math.max(0, a - Math.round(0.002 * SR)));
  // The clips are cut at 1 s: fade the last 80 ms, or the cut is heard as an attack.
  const fade = Math.round(0.08 * SR);
  for (let i = 0; i < clip.length; i++) clip[i] *= Math.min(1, (clip.length - 1 - i) / fade) / peak;
  cache.set(key, clip);
  return clip;
}

// A phone mic's low end: two first-order high-passes (12 dB an octave) at fc Hz.
function highpass(x, fc) {
  for (let pass = 0; pass < 2; pass++) {
    const a = 1 / (1 + (2 * Math.PI * fc) / SR);
    let py = 0;
    let px = 0;
    for (let i = 0; i < x.length; i++) { const y = a * (py + x[i] - px); px = x[i]; py = y; x[i] = y; }
  }
}

// notes: [{ midi, cents }] in strum order (low to high). opts: gap (s between strings, ±30%), after, dur,
// noise (white, peak amplitude), detune (± cents at random per string), hp (Hz), sd (seed).
function real(kind, notes, { gap = 0.01, after = 0.03, dur = 0.6, noise = 1e-4, detune = 0, hp = 0, sd = 1 } = {}) {
  seed = sd;
  const buf = new Float32Array(Math.ceil((notes.length * gap * 1.3 + after + dur + 0.05) * SR));
  let t = 0;
  let last = 0;
  notes.forEach((nt, j) => {
    const src = AVAIL[kind].slice().sort((a, b) => Math.abs(a - nt.midi) - Math.abs(b - nt.midi))[0];
    const clip = load(kind, src);
    const ratio = 2 ** ((nt.midi - src) / 12 + ((nt.cents || 0) + detune * (rnd() * 2 - 1)) / 1200);
    const amp = 0.15 * 10 ** ((rnd() * 6 - 3) / 20);
    if (j) t += gap * (0.7 + 0.6 * rnd());
    last = t;
    const n0 = Math.round(t * SR);
    for (let i = 0; n0 + i < buf.length; i++) {
      const x = i * ratio;
      const k = Math.floor(x);
      if (k + 1 >= clip.length) break;
      buf[n0 + i] += amp * (clip[k] + (clip[k + 1] - clip[k]) * (x - k));
    }
  });
  for (let i = 0; i < buf.length; i++) buf[i] += noise * (rnd() * 2 - 1);
  if (hp) highpass(buf, hp);
  const s0 = Math.round((last + after) * SR);
  return buf.slice(s0, s0 + Math.round(dur * SR));
}

function synth(notes, { gap = 0.01, after = 0.03, dur = 0.6, noise = 1e-3, detune = 0, sd = 1 } = {}) {
  seed = sd;
  const N = Math.ceil((notes.length * gap + after + dur + 0.05) * SR);
  const buf = new Float32Array(N);
  notes.forEach((nt, j) => {
    const f0 = 440 * 2 ** ((nt.midi - 69) / 12 + ((nt.cents || 0) + detune * (rnd() * 2 - 1)) / 1200);
    const p = 0.1 + 0.15 * rnd();
    const amp = 0.08 * 10 ** ((rnd() * 12 - 6) / 20);
    const B = nt.midi < 52 ? 1.2e-4 : 5e-5;
    const n0 = Math.round(j * gap * SR);
    for (let h = 1; h <= 20 && h * f0 < 8000; h++) {
      const w = (2 * Math.PI * h * f0 * Math.sqrt(1 + B * h * h)) / SR;
      const a = (amp * Math.abs(Math.sin(h * Math.PI * p))) / h;
      const dec = 0.8 + 0.4 * h;
      const ph = rnd() * 6.28;
      for (let i = n0; i < N; i++) { const tt = (i - n0) / SR; buf[i] += a * Math.min(1, tt / 0.002) * Math.exp(-dec * tt) * Math.sin(w * (i - n0) + ph); }
    }
  });
  for (let i = 0; i < N; i++) buf[i] += noise * (rnd() * 2 - 1);
  const s0 = Math.round(((notes.length - 1) * gap + after) * SR);
  return buf.slice(s0, s0 + Math.round(dur * SR));
}

module.exports = { SR, AVAIL, real, synth };
