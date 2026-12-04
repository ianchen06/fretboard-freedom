// Renders a lesson step's expected performance (LessonPlay.expand) to audio, and listens to audio with the
// app's own detectors, so a grader can be tested end to end in Node: the right performance must pass,
// wrong ones must fail. Shared by test/steps.test.js and, later, the end-to-end harness (BUILD-PLAN E6).
//
// - Real notes where we have them: the open low E, A, G and high e strings are real acoustic-guitar
//   recordings (test/data, see its README), trimmed to their attack. Other notes are synthetic plucked
//   strings (the onset and pitch tests' model: partials shaped by pick position, losses growing with
//   frequency).
// - Hammer-ons, pull-offs and slides change pitch without a new attack; bends glide up. Those are synthetic.
// - Strums: the strings of a chord a few ms apart, low to high (high to low for an up-strum), each from
//   the nearest real recording resampled to its pitch; with no chord, muted strings (a fast-decaying chug).
// - listen(): the NoteTracker at the app's 100 frames a second (js/audio.js runs it every 10 ms on 2048
//   samples) and the OnsetDetector in 128-sample blocks, as the AudioWorklet runs it.
'use strict';
const fs = require('fs');
const path = require('path');
const { NoteTracker } = require('../../js/pitch.js');
const { OnsetDetector } = require('../../js/onset.js');

const SR = 48000;
const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 777;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
const reseed = (s) => { seed = s; };

// ---------- real recordings ----------
const REAL = { 40: 'acoustic-E2', 45: 'acoustic-A2', 55: 'acoustic-G3', 64: 'acoustic-E4' };
const realCache = new Map();
function loadReal(midi) {
  if (!REAL[midi]) return null;
  if (realCache.has(midi)) return realCache.get(midi);
  const b = fs.readFileSync(path.join(__dirname, '..', 'data', `guitar-${REAL[midi]}.s16`));
  const x = new Float32Array(b.length / 2);
  for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(2 * i) / 32768;
  // 12 kHz → 48 kHz, windowed sinc (as test/realguitar.test.js).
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
  // Start 2 ms before the attack (the first sample over 10% of the peak).
  let peak = 0;
  for (const v of y) peak = Math.max(peak, Math.abs(v));
  let a = 0;
  while (a < y.length && Math.abs(y[a]) < 0.1 * peak) a++;
  const clip = y.subarray(Math.max(0, a - Math.round(0.002 * SR)));
  realCache.set(midi, clip);
  return clip;
}

// ---------- synthetic strings ----------
// A plucked string from `start` (s) for `dur`; `glide`: [{ t (s from start), midi }] pitch changes with no
// new attack (legato, slides: a step; bends: a ramp over `ramp` s).
function pluck(buf, start, midi, { amp = 0.25, dur = 1.2, decay = 1, glide = [], ramp = 0 } = {}) {
  const n0 = Math.round(start * SR);
  const len = Math.min(buf.length - n0, Math.floor(dur * SR));
  if (len <= 0) return;
  const f0 = midiToFreq(midi);
  // The pitch, as a ratio over f0, at time t.
  const ratioAt = (t) => {
    let m = midi;
    for (const g of glide) {
      if (t < g.t) break;
      const r = g.ramp || ramp;
      m = r && t < g.t + r ? m + (g.midi - m) * ((t - g.t) / r) : g.midi;
    }
    return 2 ** ((m - midi) / 12);
  };
  for (let n = 1; n * f0 < 7000 && n <= 30; n++) {
    const a = Math.abs(Math.sin(n * Math.PI * 0.18)) / n;
    const dk = (0.8 + 4 * ((n * f0) / 1000) ** 2) * decay;
    let ph = rand() * Math.PI;
    const fade = 0.02 * SR;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      ph += (2 * Math.PI * n * f0 * ratioAt(t)) / SR;
      buf[n0 + i] += amp * a * Math.min(1, t / 0.002, (len - i) / fade) * Math.exp(-dk * t) * Math.sin(ph);
    }
  }
}

function addReal(buf, start, midi, { amp = 1, dur = 1.6 } = {}) {
  const clip = loadReal(midi);
  const n0 = Math.round(start * SR);
  const len = Math.min(clip.length, buf.length - n0, Math.floor(dur * SR));
  const fade = Math.round(0.03 * SR);
  for (let i = 0; i < len; i++) buf[n0 + i] += amp * clip[i] * Math.min(1, (len - i) / fade);
}

// A chord's note from the nearest real recording, resampled to its pitch (as a sampler plays it; at most
// a few semitones). Synthetic chords are no good for strums: their exactly equal-tempered partials beat
// against each other (G3's 5th partial against E4's 3rd, 9 Hz), which the onset detector hears as extra
// attacks; strums built from the real recordings don't.
function addShifted(buf, start, midi, { amp = 0.6, dur = 1.6 } = {}) {
  const src = Object.keys(REAL).map(Number).sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi))[0];
  const clip = loadReal(src);
  const ratio = 2 ** ((midi - src) / 12);
  const n0 = Math.round(start * SR);
  const len = Math.min(Math.floor((clip.length - 2) / ratio), buf.length - n0, Math.floor(dur * SR));
  const fade = Math.round(0.004 * SR);
  for (let i = 0; i < len; i++) {
    const x = i * ratio;
    const k = Math.floor(x);
    buf[n0 + i] += amp * (clip[k] + (clip[k + 1] - clip[k]) * (x - k)) * Math.min(1, (len - i) / fade);
  }
}

// Open-position voicings for strummed chords (low E string first; null = not played), until E3's
// chordshapes.js exists.
const OPEN = [40, 45, 50, 55, 59, 64];
const VOICING = {
  Em: [0, 2, 2, 0, 0, 0], Am: [null, 0, 2, 2, 1, 0], E: [0, 2, 2, 1, 0, 0], A: [null, 0, 2, 2, 2, 0],
  D: [null, null, 0, 2, 3, 2], G: [3, 2, 0, 0, 0, 3], C: [null, 3, 2, 0, 1, 0],
};
const chordMidis = (name) => (VOICING[name] || [0, 0, 0, 0, 0, 0]).map((f, s) => (f == null ? null : OPEN[s] + f)).filter((m) => m != null);

// perf: from LessonPlay.expand; bpm; lead: seconds of silence before beat 1 (where t0 falls).
// mod(e) → null (leave it out), or { ...e, midi, shift (s) }: wrong versions. extra: [{ t (beats), midi }].
// Returns { buf, t0, beat }.
function render(perf, { bpm, lead = 1, passes = 1, mod = (e) => e, extra = [], real = true, amp = 0.25, tail = 1.5, seed: sd = 777 } = {}) {
  reseed(sd);
  const beat = 60 / bpm;
  const total = lead + passes * perf.beats * beat + tail;
  const buf = new Float32Array(Math.ceil(total * SR));
  const evs = [];
  for (let p = 0; p < passes; p++) for (const e of perf.events) evs.push({ ...e, t: p * perf.beats + e.t });
  const played = evs.map((e) => mod(e)).filter(Boolean);
  const timeOf = (e) => lead + e.t * beat + (e.shift || 0);
  if (perf.kind === 'strums') {
    // As test/onset.test.js strums: each string rings until the pick strikes it again (a strum chokes
    // the strings it passes), and each string's attack has a short burst of pick noise.
    played.forEach((e, k) => {
      const t = timeOf(e);
      const nx = played[k + 1];
      const muted = !e.chord || e.strumKind === 'chuck' || e.strumKind === 'pm';
      const ms = muted ? [40, 45, 50, 55] : chordMidis(e.chord);
      const order = e.dir === 'up' ? [...ms].reverse() : ms;
      const ring = nx ? timeOf(nx) - t + 0.004 : 1.2;
      order.forEach((m, j) => {
        const at = t + j * 0.006;
        if (real && !muted) { addShifted(buf, at, m, { dur: Math.min(1.6, ring) }); return; }
        pluck(buf, at, m, { amp: amp * 0.65, dur: muted ? Math.min(0.25, ring) : Math.min(1.6, ring), decay: muted ? 10 : 1 });
        const n0 = Math.round(at * SR);
        for (let i = 0; i < 0.006 * SR && n0 + i < buf.length; i++) buf[n0 + i] += amp * 0.06 * rand() * Math.exp(-i / (0.002 * SR));
      });
    });
  } else {
    // Notes: a picked note starts a string; a legato note (h, p, s) or a bend target continues the last
    // picked note's string with a new pitch and no attack.
    let i = 0;
    while (i < played.length) {
      const e = played[i];
      const t = timeOf(e);
      const glide = [];
      let j = i + 1;
      while (j < played.length && played[j].tech !== 'pick') {
        glide.push({ t: timeOf(played[j]) - t, midi: played[j].fretMidi + (played[j].bend || 0), ramp: played[j].tech === 's' ? 0.06 : 0 });
        j++;
      }
      if (e.bend) glide.unshift({ t: 0.05, midi: e.fretMidi + e.bend, ramp: 0.12 });
      const next = played[j];
      const dur = next ? Math.min(2, timeOf(next) - t + 0.02) : 1.6;
      if (real && !glide.length && loadReal(e.midi)) addReal(buf, t, e.midi, { dur });
      else pluck(buf, t, e.bend ? e.fretMidi : e.midi, { amp, dur, glide });
      i = j;
    }
  }
  for (const x of extra) pluck(buf, lead + x.t * beat, x.midi, { amp, dur: 0.5 });
  return { buf, t0: lead, beat };
}

// The app's detectors on a buffer: note events and frames (NoteTracker, 100 a second) and attacks
// (OnsetDetector; refractory: its dead time after an attack, which the pages set from the pattern, see
// LessonPlay.refractory). Times in s from the start of the buffer.
function listen(buf, { gateDb = -48, onsets = true, refractory = 0.05 } = {}) {
  const FRAME = 2048;
  const tr = new NoteTracker({ sampleRate: SR, frameSize: FRAME });
  tr.setGateDb(gateDb);
  const frames = [];
  const events = [];
  for (let t = FRAME / SR; t <= buf.length / SR; t += 0.01) {
    const end = Math.floor(t * SR);
    const info = tr.process(buf.subarray(end - FRAME, end), t);
    frames.push({ t: info.t != null ? info.t : t, midi: info.midi, cents: info.cents, loud: info.loud, rms: info.rms });
    if (info.event) events.push(info.event);
  }
  const hits = [];
  if (onsets) {
    const det = new OnsetDetector({ sampleRate: SR, gateDb: -50, refractory });
    for (let i = 0; i + 128 <= buf.length; i += 128) hits.push(...det.process(buf.subarray(i, i + 128), i));
  }
  return { frames, events, onsets: hits };
}

module.exports = { SR, render, listen, pluck, loadReal, chordMidis, VOICING };
