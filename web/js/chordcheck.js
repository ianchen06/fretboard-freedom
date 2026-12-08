// The chord checker: from one strum, which strings rang, in tune, and which stayed quiet.
//
// It knows the chord the learner is fretting (js/chordshapes.js), so it doesn't have to transcribe an
// unknown chord: for each string it asks whether *that* note is there. That's score-informed analysis,
// as in polytune.js's "Strum all six" (which this starts from: one spectrum of ~0.7 s after the attack,
// Hann window, zero-padded 4×, partials read near where they should be).
//
// The hard part is that a chord's strings share partials. Em sounds E2, E3 and E4: every partial of E4
// is also one of E2's. Each string's note is judged on its partials that no other string of the chord
// has within the window's resolution ("own" partials). Where a note has none (an octave over a lower
// string), the lower string's partials around the shared one say how loud it should be there by
// itself, and what's left over belongs to the upper string: the spectral smoothness principle
// (Klapuri 2003). Where that can't be read either, the string is marked unsure and not held against the
// learner.
//
// Per string (6 … 1):
//   ok      the note is there (and in tune within TOL cents, where an own partial can be read)
//   out     the note is there but out of tune: pressed too hard, or the string needs tuning
//   wrong   not this note, but one a fret or two away: the finger is on the wrong fret
//   missing the note isn't there: a finger touching the string, or not pressed down
//   rings   a string that should stay quiet is ringing (open)
//   quiet   a string that should stay quiet did
//   unsure  can't tell from this strum (counted as fine)
// A clean strum: no missing, wrong, out or ringing string.
//
// Sources: A. Klapuri, "Multiple fundamental frequency estimation based on harmonicity and spectral
// smoothness", IEEE Trans. Speech and Audio Processing 11(6), 2003 (a partial shared with a lower note:
// its level by the lower note's spectral envelope, the rest to the upper note). A. M. Barbancho,
// A. Klapuri, L. J. Tardón, I. Barbancho, "Automatic transcription of guitar chords and fingering from
// audio", IEEE TASLP 20(3), 2012 (guitar chords judged against a known set of fingerings, by the
// strings' partials). The thresholds are ours, set on the test strums (web/test/chordcheck.test.js;
// accuracy in web/README.md, The chord checker).
(function (root) {
  'use strict';
  const PT = root.PolyTune || (typeof require !== 'undefined' ? require('./polytune.js') : null);
  const STD = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };

  const OWN_H = 5; // a note is judged on its first OWN_H partials
  const SEARCH = 60; // ± cents searched around a partial (as polytune.js)
  const TOL = 25; // ± cents: in tune enough for a chord (our choice: see README)
  const PRESENT_SNR = 14; // dB over the noise floor: a partial that's really there (our choice, measured)
  const PRESENT_REL = -30; // dB under the strum's loudest partial: still part of the chord (a finger-touched string's rest is under -33)
  const RING_REL = -30; // a muted string must be this far under the chord's loudest partial to count as quiet
  const STIFF = { 6: 1.2e-4, 5: 1e-4, 4: 8e-5, 3: 5e-5, 2: 4e-5, 1: 3e-5 }; // inharmonicity per string (typical)

  class ChordChecker {
    // open: { string: MIDI } (the tuning), a4: reference pitch.
    constructor({ sampleRate, open = STD, a4 = 440, pad = 4 } = {}) {
      this.sr = sampleRate;
      this.open = { ...open };
      this.a4 = a4;
      this.an = new PT.StrumAnalyzer({ sampleRate, open, a4, pad });
    }

    hz(m) { return this.a4 * 2 ** ((m - 69) / 12); }
    partial(note, h) { return h * this.hz(note.midi) * Math.sqrt(1 + (STIFF[note.s] || 5e-5) * h * h); }

    // x: the strum, starting just after its attack (~0.7 s is best; shorter windows hear less of the low
    // strings). frets: low E first, null = not played (a ChordShapes shape's frets).
    // Returns { strings: [{ s, want, verdict, cents, db, judged }], clean, heard, score, level }.
    check(x, frets) {
      const spec = this.an.spectrum(x);
      const T = spec.L / this.sr;
      const res = 2.2 / T; // Hz: closer than this, two partials can't be told apart (Hann main lobe)
      const db = (v) => 20 * Math.log10(v + 1e-12);
      const want = [];
      const muted = [];
      frets.forEach((f, i) => {
        const s = 6 - i;
        if (f == null) muted.push({ s, midi: this.open[s] });
        else want.push({ s, midi: this.open[s] + f });
      });

      const floors = new Map();
      // A partial's level: the peak within ±SEARCH cents, kept off any other listed frequency.
      const read = (f, avoid) => {
        let lo = f * 2 ** (-SEARCH / 1200);
        let hi = f * 2 ** (SEARCH / 1200);
        for (const g of avoid) {
          if (Math.abs(g - f) < res) continue;
          if (g > f && g < hi + res) hi = Math.min(hi, (f + g) / 2);
          if (g < f && g > lo - res) lo = Math.max(lo, (f + g) / 2);
        }
        const p = this.an.peak(spec, lo, hi);
        if (!p) return null;
        const fk = Math.round(Math.log(f) * 100); // the floor in 1% steps
        if (!floors.has(fk)) floors.set(fk, db(this.an.floor(spec, f)));
        // A peak at the edge of the range is the skirt of one outside it (a note a fret away): not this one.
        return { freq: p.freq, db: db(p.mag), snr: db(p.mag) - floors.get(fk), edge: p.edge };
      };
      // Every partial of a set of notes, by note.
      // (Up to 5 kHz: a high note's partials meet a low note's 20th.)
      const partialsOf = (notes) => notes.flatMap((n) => {
        const out = [];
        for (let h = 1; h <= 40; h++) { const f = this.partial(n, h); if (f > 5000) break; out.push({ n, h, f }); }
        return out;
      });
      const allWant = partialsOf(want);
      // Shared: within the window's resolution, or 20 cents (strings' stiffness differs, so a high partial
      // can't be told from another string's by where it should be).
      const near = (f, list, except) => list.filter((p) => p.n !== except && Math.abs(p.f - f) < res + f * 0.012);

      // The strum's level: its loudest partial among the chord's first three of each string.
      let ref = -Infinity;
      let heard = false;
      for (const p of allWant) {
        if (p.h > 3) continue;
        const r = read(p.f, []);
        if (r) { ref = Math.max(ref, r.db); heard = heard || r.snr >= PRESENT_SNR; }
      }

      // How a note fares against the others: its own partials (shared with none of `others`) and which of
      // them are there.
      const judge = (note, others) => {
        const op = partialsOf(others);
        const freqs = op.map((p) => p.f);
        const own = [];
        for (let h = 1; h <= OWN_H; h++) {
          const f = this.partial(note, h);
          if (f > this.sr / 2 - 200) break;
          const hits = near(f, op, note);
          if (!hits.length) own.push({ h, f, r: read(f, freqs) });
        }
        const present = own.filter((o) => o.r && !o.r.edge && o.r.snr >= PRESENT_SNR && o.r.db >= ref + PRESENT_REL);
        return { own, present };
      };

      // Cents from the note's own, present partials (weighted by level).
      const centsOf = (j) => {
        const use = j.present.filter((o) => o.h <= 4);
        if (!use.length) return null;
        let w = 0;
        let c = 0;
        for (const o of use) { const ww = Math.max(1, o.r.snr); w += ww; c += ww * 1200 * Math.log2(o.r.freq / o.f); }
        return c / w;
      };

      const strings = [];
      for (const note of want) {
        const others = want.filter((n) => n !== note);
        const j = judge(note, others);
        const out = { s: note.s, want: note.midi, verdict: 'unsure', cents: null, judged: false, db: null };
        if (j.present.length) {
          out.judged = true;
          out.cents = centsOf(j);
          out.db = Math.max(...j.present.map((o) => o.r.db)) - ref;
          out.verdict = out.cents != null && Math.abs(out.cents) > TOL ? 'out' : 'ok';
        } else if (j.own.length) {
          out.judged = true;
          // Not there: is it a fret or two off?
          let wrong = null;
          for (const d of [1, -1, 2, -2]) {
            const alt = { s: note.s, midi: note.midi + d };
            if (want.some((n) => n.midi === alt.midi)) continue;
            const ja = judge(alt, others);
            if (ja.present.length && ja.present.length >= Math.min(2, ja.own.length)) { wrong = d; break; }
          }
          out.verdict = wrong ? 'wrong' : 'missing';
          if (wrong) out.off = wrong;
        }
        strings.push(out);
      }
      for (const note of muted) {
        const j = judge(note, want);
        const out = { s: note.s, want: null, verdict: 'quiet', judged: !!j.own.length, db: null };
        const loud = j.present.filter((o) => o.r.db >= ref + RING_REL);
        // Two of its own partials (one, if it has fewer than three): a mistake elsewhere in the chord (a
        // note a fret off) can land one partial on a muted string's.
        if (loud.length >= (j.own.length >= 3 ? 2 : 1)) { out.verdict = 'rings'; out.db = Math.max(...loud.map((o) => o.r.db)) - ref; }
        else if (!j.own.length) out.verdict = 'unsure';
        strings.push(out);
      }
      strings.sort((a, b) => b.s - a.s);
      const bad = strings.filter((r) => ['missing', 'wrong', 'out', 'rings'].includes(r.verdict));
      const played = strings.filter((r) => r.want != null);
      const score = played.length ? played.filter((r) => r.verdict === 'ok' || r.verdict === 'unsure').length / played.length : 0;
      return { strings, clean: heard && !bad.length, heard, score, level: ref };
    }
  }

  // One-minute changes (F08–F10, R06): strum once on each chord, as many changes as you can in a minute.
  // A change counts when a clean strum of one chord follows a clean strum of the other; strums of the
  // same chord again, or that aren't clean, don't count and don't break the count. The method is
  // Justin Sandercoe's "One Minute Changes" (justinguitar.com, via search); the counting rule is ours.
  // push({ t, clean: { [chord]: bool } }) with each strum's checks against both chords.
  class ChangesCounter {
    constructor(chords, { seconds = 60 } = {}) {
      this.chords = chords.slice(0, 2);
      this.seconds = seconds;
      this.reset();
    }
    reset() { this.t0 = null; this.last = null; this.changes = 0; this.strums = 0; this.cleanStrums = 0; this.log = []; }
    // The chord a strum was: the one it's clean against (if it's clean against both, which can only be a
    // very sparse strum, neither). Returns { chord, counted } for the strum.
    push({ t, clean }) {
      if (this.t0 == null) this.t0 = t;
      if (this.over(t)) return { chord: null, counted: false, over: true };
      this.strums++;
      const ok = this.chords.filter((c) => clean[c]);
      const chord = ok.length === 1 ? ok[0] : null;
      let counted = false;
      if (chord) {
        this.cleanStrums++;
        if (this.last && chord !== this.last) { this.changes++; counted = true; }
        this.last = chord;
      }
      this.log.push({ t, chord, counted });
      return { chord, counted, over: false };
    }
    over(t) { return this.t0 != null && t - this.t0 > this.seconds; }
    // Changes a minute: the count, scaled if the run is shorter or longer than a minute.
    perMinute() { return (this.changes * 60) / this.seconds; }
  }

  const VERDICTS = {
    ok: 'rang', out: 'out of tune', wrong: 'wrong fret', missing: 'not heard', rings: 'should be quiet', quiet: 'quiet', unsure: 'can’t tell',
  };
  // How the chord step grades: 'strings' (each string's verdict) or 'heard' (a chord was heard, and the
  // learner says whether every string rang). BUILD-PLAN E3: 'heard' if real strums (H1) measure under 95%.
  const MODE = 'strings';
  const api = { ChordChecker, ChangesCounter, VERDICTS, TOL, MODE };
  root.ChordCheck = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
