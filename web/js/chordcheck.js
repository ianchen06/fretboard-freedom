// The chord checker: from one strum, a verdict for every string of a chord shape (js/chordshapes.js).
//
//   ok       it rang, at the right fret, in tune
//   missing  it should ring and didn't: a finger is touching it, or it wasn't pressed down
//   wrong    a different note rang on it: the next fret, or the open string (the finger slipped off)
//   tune     it rang near its note but more than the tolerance off: the string is out of tune
//   ringing  a string that should stay quiet (×) rang
//   quiet    a string that should stay quiet did
//   shared   it should ring, but every partial it has is a lower string's too (an octave or a 12th above
//            it: the high e in Am, the D string in Em), so it can't be heard on its own. Not graded: a
//            mistake on it goes unnoticed. About a third of the strings in the course's chords are like this.
//
// How. Like the "strum all six" tuner (js/polytune.js, whose spectrum and peak reading this reuses), the
// checker knows which notes to expect, so it doesn't have to pull an unknown chord apart. It asks, for each
// string, "is there energy at this note's own partials?" A partial is a string's own when no other note of
// the chord has one inside its search band (widened by the window's main lobe); a shared one can't tell
// two strings apart. This is the harmonic-sum idea of multiple-F0 estimation, restricted to the notes the
// shape allows: A. Klapuri, "Multiple fundamental frequency estimation by summing harmonic amplitudes",
// ISMIR 2006, and "Multiple fundamental frequency estimation based on harmonicity and spectral smoothness",
// IEEE Trans. Speech and Audio Processing 11(6), 2003 (both via search: the papers couldn't be reached from
// the session that wrote this).
//
// 1. Every note that might sound is a candidate: the shape's note on each played string; the notes a slip
//    gives instead (the open string, a fret or two either side); the open note of each × string.
// 2. A partial "counts" when it stands ≥ presentDb over the local floor (the median within ±15%, as the
//    tuner reads it) and within rangeDb of the strum's loudest partial. Partials are searched up to a
//    little sharp of h·f0 as h grows: stiff strings stretch them, f_h = h·f0·√(1 + B·h²) (H. Fletcher,
//    "Normal vibration frequencies of a stiff piano string", JASA 36, 1964; via search).
// 3. The candidates explain the spectrum greedily: the shape's own notes first (each needs a counted
//    partial among its first three own ones), then the slips and ringing strings, the one that explains
//    most first, each on the partials no one has claimed yet. A slip or a ringing string needs two counted
//    partials, and an odd one among them (heard only on even partials, it's the octave above: another
//    string's). Where the same pitch could be a slip on two strings, the string whose own note is known
//    to be missing wins, then the smaller slip.
// 4. A string whose own note isn't heard and no slip explains is searched wider (± wide cents) for an
//    out-of-tune string, and else is missing. A string with no partial of its own is credited when its
//    shared partials stand excessDb over what the strings sharing them would give alone, each predicted
//    from its neighbouring partials (Klapuri's spectral smoothness); else it's "shared". On real notes
//    that credit is rare: a guitar's partials vary too much from one to the next to predict them better.
// The thresholds come from measurements on mixes of real recorded notes (test/chordcheck.test.js; README,
// Chords in the course): for 99% of the strings that rang, the best own partial was within 23 dB of the
// loudest and ≥ 36 dB over the floor; for 99% of those that didn't, it was more than 29 dB under the loudest
// and under 26 dB over the floor. presentDb and rangeDb sit between.
(function (root) {
  'use strict';
  const PT = root.PolyTune || (typeof require !== 'undefined' ? require('./polytune.js') : null);
  const T = root.Theory || (typeof require !== 'undefined' ? require('./theory.js') : null);

  const DEFAULTS = {
    window: 0.6, // s of audio analysed, from just after the attack
    maxH: 10, // partials read per note
    maxF: 4500, // Hz: partials above this aren't read (phone mics, and the band above is noise)
    search: 22, // ± cents around a partial (plus the stretch)
    stretch: 0.25, // cents · h² of stretch allowed (stiff strings), capped at 25 cents
    presentDb: 28, // a partial counts when it's this far over the local floor…
    rangeDb: 27, // …and no more than this under the strum's loudest partial
    tolerance: 25, // ± cents: a string further off than this is out of tune
    excessDb: 6, // a string with only shared partials is credited when they stand this far over the others' share
    wide: 60, // ± cents searched for a string that's out of tune
  };

  const db = (x) => 20 * Math.log10(Math.max(x, 1e-12));
  const fOf = (m, a4) => a4 * 2 ** ((m - 69) / 12);

  class ChordChecker {
    constructor({ sampleRate, a4 = 440, ...opts } = {}) {
      this.sr = sampleRate;
      this.a4 = a4;
      this.o = { ...DEFAULTS, ...opts };
      this.an = new PT.StrumAnalyzer({ sampleRate, open: { 1: 64 }, a4, pad: 4 });
    }

    // The strongest peak near partial h of a note at f0 Hz: { freq, mag, db (over the floor) }.
    partial(spec, f0, h) {
      const f = h * f0;
      const st = Math.min(25, this.o.stretch * h * h);
      const lo = f * 2 ** (-this.o.search / 1200);
      const hi = f * 2 ** ((this.o.search + st) / 1200);
      const p = this.an.peak(spec, lo, hi);
      if (!p || p.edge) return null; // at the edge: the real peak is outside, someone else's
      const fl = this.an.floor(spec, f);
      return { freq: p.freq, mag: p.mag, over: db(p.mag / fl), cents: 1200 * Math.log2(p.freq / f) };
    }

    // Could partial h of one note (at f1 Hz) be read as another's at f2? Yes if f2 falls inside the band
    // it's searched in (± search, plus the stretch) widened by the window's main lobe.
    close(f1, f2, h = 1) {
      const lobe = 2 / (this.win || this.o.window);
      const c = Math.abs(1200 * Math.log2(f2 / f1));
      const band = this.o.search + (f2 > f1 ? Math.min(25, this.o.stretch * h * h) : 0);
      return c < band || Math.abs(f1 - f2) < lobe + f1 * (2 ** (band / 1200) - 1);
    }

    // The partials of a note at f0 (h = 1 … maxH under maxF), each marked own (no other note in `others`
    // has one close) or with the others it's shared with: [{ h, f, own, with: [{ i, h }] }].
    layout(f0, others) {
      const out = [];
      for (let h = 1; h <= this.o.maxH; h++) {
        const f = h * f0;
        if (f > this.o.maxF || f > this.sr / 2 - 200) break;
        const w = [];
        others.forEach((g, i) => {
          for (let k = 1; k * g <= f * 1.1 + 10; k++) if (this.close(f, k * g, h)) w.push({ i, h: k });
        });
        out.push({ h, f, own: !w.length, with: w });
      }
      return out;
    }

    // x: Float32Array of the strum from just after the attack (this.o.window s is enough). shape: from
    // ChordShapes.get. Returns { strings: [6 entries, low E first], clean, heard, rang, loud }.
    check(x, shape) {
      const o = this.o;
      const n = Math.min(x.length, Math.round(o.window * this.sr));
      this.win = n / this.sr; // a shorter strum (fast changes) has a wider main lobe
      const spec = this.an.spectrum(x.subarray ? x.subarray(0, n) : x.slice(0, n));
      const tun = T.TUNINGS[shape.tuning || 'standard'];
      const open = [6, 5, 4, 3, 2, 1].map((s) => tun.open[s]);
      // The chord's notes: what each played string should sound.
      const want = shape.frets.map((fr, i) => (fr == null ? null : open[i] + fr));
      const wantF = want.map((m) => (m == null ? null : fOf(m, this.a4)));
      const sounding = wantF.filter((f) => f != null);

      // The loudest partial of any wanted note: the reference for "loud enough to count".
      let loud = 0;
      for (const f of sounding) for (let h = 1; h <= 4; h++) { const p = this.partial(spec, f, h); if (p) loud = Math.max(loud, p.mag); }
      const counts = (p) => p && p.over >= o.presentDb && db(p.mag / loud) >= -o.rangeDb;

      // How strongly a candidate note sounds on its own partials, against a set of other notes.
      const evidence = (f0, others) => {
        const lay = this.layout(f0, others);
        const own = lay.filter((q) => q.own);
        let best = null;
        const reads = [];
        for (const q of own) {
          const p = this.partial(spec, f0, q.h);
          if (!p) continue;
          if (counts(p)) reads.push({ h: q.h, cents: p.cents, w: p.over, mag: p.mag });
          if (!best || p.over > best.over) best = { ...p, h: q.h };
        }
        return { own: own.length, reads, best, lay };
      };

      // A string's cents: the counted own partials that agree, weighted by how far over the floor they are.
      const centsOf = (reads) => {
        if (!reads.length) return null;
        reads.sort((a, b) => b.w - a.w);
        const ref = reads[0].cents;
        const use = reads.filter((r) => Math.abs(r.cents - ref) <= 6 + 0.5 * r.h);
        const W = use.reduce((a, r) => a + r.w, 0);
        return use.reduce((a, r) => a + r.w * r.cents, 0) / W;
      };

      // Shared partials: how far this note's first partials stand over what the notes sharing them would
      // give alone, each predicted from that note's neighbouring partials (h ± 1) that this note doesn't
      // share (spectral smoothness). The median over the partials, in dB; null if nothing to go by.
      const excess = (f0, others) => {
        const lay = this.layout(f0, others).slice(0, 4);
        const ex = [];
        for (const q of lay) {
          const p = this.partial(spec, f0, q.h);
          if (!p || !counts(p)) { ex.push(-30); continue; }
          let pred = 0;
          let known = true;
          for (const w of q.with) {
            const g = others[w.i];
            const nb = [];
            for (const k of [w.h - 1, w.h + 1]) {
              if (k < 1 || k * g > o.maxF) continue;
              const r = Math.round((k * g) / f0);
              if (r >= 1 && this.close(r * f0, k * g, r)) continue; // that one's ours too
              const pk = this.partial(spec, g, k);
              nb.push(pk ? pk.mag : 0);
            }
            if (!nb.length) { known = false; break; }
            pred += Math.sqrt(nb.reduce((a2, v) => a2 * Math.max(v, 1e-9), 1) ** (2 / nb.length));
          }
          if (known && pred > 0) ex.push(db(p.mag / pred));
        }
        if (!ex.length) return null;
        ex.sort((u, v) => u - v);
        return ex[Math.floor((ex.length - 1) / 2)];
      };

      // Out of tune: the note's own partials searched wider (± wide cents), with the overlap test widened to match.
      const offTune = (f0, others) => {
        const keep = this.o.search;
        this.o.search = o.wide;
        try {
          const ev = evidence(f0, others);
          return ev.reads.length ? centsOf(ev.reads) : null;
        } finally { this.o.search = keep; }
      };
      const brief = (ev) => ev.best && { over: ev.best.over, rel: db(ev.best.mag / loud), h: ev.best.h };

      // Every note that might be sounding, each with the partials it alone (among the chord's notes) would
      // explain and how many of them count:
      // - the shape's note on each played string (one counted partial is enough);
      // - a slip on each played string: the open string, or a fret or two either side;
      // - the open note of each string that should be quiet.
      // A slip or a ringing string needs two counted partials (one can be a body resonance or another
      // note's partial), or all it has if it has only one.
      const hyps = [];
      const expEv = [];
      shape.frets.forEach((fr, i) => {
        if (fr == null) {
          const f = fOf(open[i], this.a4);
          const ev = evidence(f, sounding);
          hyps.push({ i, kind: 'open', fret: 0, f, ev, need: Math.min(2, ev.own) });
          return;
        }
        const f = wantF[i];
        const others = wantF.filter((g, k) => g != null && k !== i);
        const ev = evidence(f, others);
        expEv[i] = { ev, others };
        hyps.push({ i, kind: 'exp', fret: fr, f, ev, need: 1 });
        for (const a of [0, fr - 1, fr + 1, fr - 2, fr + 2]) {
          if (a < 0 || a === fr || (a === 0 && fr === 0) || hyps.some((h) => h.i === i && h.fret === a)) continue;
          const fa = fOf(open[i] + a, this.a4);
          const ea = evidence(fa, others);
          hyps.push({ i, kind: 'slip', fret: a, f: fa, ev: ea, need: Math.min(2, ea.own) });
        }
      });
      // Greedy. The shape's own notes first: each that has a counted partial among its first three own
      // ones is heard, and claims all its partials. Then the slips and ringing strings, the one that
      // explains the most partials first (counting low partials more: Σ (1 + 1/h)), each on the partials
      // still unclaimed. One note per string.
      const claimed = [];
      const taken = {};
      const claim = (h) => { for (let k = 1; k <= o.maxH && k * h.f <= o.maxF; k++) claimed.push(k * h.f); };
      const unclaimed = (h) => h.ev.reads.filter((r) => !claimed.some((c) => this.close(c, r.h * h.f, r.h)));
      for (const h of hyps) {
        if (h.kind !== 'exp') continue;
        const first = h.ev.lay.filter((q) => q.own).slice(0, 3).map((q) => q.h);
        if (h.ev.reads.some((r) => first.includes(r.h))) { taken[h.i] = { ...h, left: h.ev.reads }; claim(h); }
      }
      const score = (rs) => rs.reduce((a, r) => a + 1 + 1 / r.h, 0);
      const rest = hyps.filter((h) => h.kind !== 'exp' && h.need > 0 && !taken[h.i]).map((h) => ({ ...h, sc: score(h.ev.reads) }));
      // The same pitch can be a slip on two strings (the high e open, or the B string two frets up): then
      // the string whose own note is known to be missing, and then the smaller slip (open, or one fret).
      const prior = (h) => (h.kind === 'open' ? 0 : (expEv[h.i].ev.own > 0 ? 2 : 0) + (h.fret === 0 || Math.abs(h.fret - shape.frets[h.i]) === 1 ? 1 : 0));
      rest.sort((p, q) => (Math.abs(q.sc - p.sc) > 1e-6 ? q.sc - p.sc : prior(q) - prior(p)));
      for (const h of rest) {
        if (taken[h.i]) continue;
        const left = unclaimed(h);
        if (left.length < h.need) continue;
        // Heard only on even partials, it's the note an octave up: someone else's.
        if (!left.some((r) => r.h % 2 === 1)) continue;
        taken[h.i] = { ...h, left };
        claim(h);
      }

      const strings = shape.frets.map((fr, i) => {
        const s = 6 - i;
        const t = taken[i];
        if (fr == null) {
          const h = hyps.find((x) => x.i === i);
          return { s, fret: null, want: 'quiet', verdict: t ? 'ringing' : 'quiet', heardFret: t ? 0 : null, own: h.ev.own, best: brief(h.ev) };
        }
        const { ev, others } = expEv[i];
        const res = { s, fret: fr, want: 'sound', midi: want[i], own: ev.own, best: brief(ev) };
        if (t && t.kind === 'exp') {
          res.cents = centsOf(t.left);
          res.verdict = Math.abs(res.cents) <= o.tolerance ? 'ok' : 'tune';
          return res;
        }
        if (t && t.kind === 'slip') { res.verdict = 'wrong'; res.heardFret = t.fret; return res; }
        if (ev.own === 0) {
          // Every partial shared: credit it by the excess, else say it can't be told apart.
          res.excess = excess(wantF[i], others);
          res.verdict = res.excess != null && res.excess >= o.excessDb ? 'ok' : 'shared';
          return res;
        }
        const c = offTune(wantF[i], others);
        if (c != null && Math.abs(c) > o.tolerance) { res.verdict = 'tune'; res.cents = c; return res; }
        res.verdict = 'missing';
        return res;
      });

      const played = strings.filter((r) => r.want === 'sound');
      const rang = played.filter((r) => r.verdict === 'ok').length;
      const bad = strings.filter((r) => ['missing', 'wrong', 'tune', 'ringing'].includes(r.verdict));
      return {
        strings,
        clean: bad.length === 0,
        // "The chord was heard": most of its strings rang and nothing wrong rang (the fallback grade).
        heard: played.length > 0 && rang + played.filter((r) => r.verdict === 'shared').length >= Math.ceil(0.6 * played.length) && !strings.some((r) => r.verdict === 'wrong' || r.verdict === 'ringing'),
        rang,
        loud: db(loud),
      };
    }
  }

  // ---------- what the steps need around the checker ----------

  // How the chord steps grade: 'strings' (every string that can be heard on its own must ring, in tune,
  // and every × string stay quiet) or 'heard' (the chord was heard, plus the learner's own check). The
  // build plan (curriculum/BUILD-PLAN.md, E3) asks for 'heard' if the per-string accuracy on real strums
  // is under 95%. Measured on mixes of real recorded notes it's over 95% (README, Chord checker); the
  // owner's real strums (H1) haven't been recorded yet, and decide it.
  const GRADE = 'strings';

  // A strum's audio between its attack and the next one. The engine keeps the last ~0.7 s of input
  // (AudioEngine.readStrum); the steps call onset(t) for each attack and tick(now) on every frame, and
  // get back { t, from, to } (seconds on the audio clock) once a strum's window is ready: from 50 ms after
  // the attack (past the pick's noise and the strum's spread) to 0.6 s later, or to just before the next
  // attack if that comes first (fast changes). A strum cut shorter than 0.2 s is skipped.
  class StrumWindows {
    constructor({ after = 0.05, length = 0.6, min = 0.2 } = {}) {
      this.after = after; this.length = length; this.min = min; this.pending = null;
    }
    onset(t) {
      const out = [];
      if (this.pending && t - 0.01 - (this.pending + this.after) >= this.min) out.push({ t: this.pending, from: this.pending + this.after, to: Math.min(t - 0.01, this.pending + this.after + this.length) });
      this.pending = t;
      return out;
    }
    tick(now) {
      if (this.pending == null || now < this.pending + this.after + this.length) return [];
      const t = this.pending;
      this.pending = null;
      return [{ t, from: t + this.after, to: t + this.after + this.length }];
    }
    reset() { this.pending = null; }
  }
  // The samples of a window from the engine's buffer: buf { x, sampleRate } read at audio time `now`
  // (its last sample). null if the window has already left the buffer.
  function cut(buf, now, from, to) {
    const sr = buf.sampleRate;
    const end = buf.x.length - Math.max(0, Math.round((now - to) * sr));
    const start = buf.x.length - Math.round((now - from) * sr);
    if (start < 0 || end - start < 0.15 * sr) return null;
    return buf.x.subarray(start, end);
  }

  // One-minute changes (JustinGuitar's drill; README): strums of the two chords in turn, each one counted
  // when it's clean (or heard, in the 'heard' grade) and isn't the chord just counted. A strum of the
  // same chord again isn't counted and doesn't break anything.
  class ChangesCounter {
    constructor({ shapes, checker, grade = GRADE }) {
      this.shapes = shapes; this.checker = checker; this.grade = grade;
      this.count = 0; this.last = null; this.strums = 0; this.misses = 0;
    }
    // x: one strum's samples. → { chord (0, 1 or null), counted, result (the check against the chord it
    // was meant to be) }
    push(x) {
      this.strums++;
      const ok = (r) => (this.grade === 'heard' ? r.heard : r.clean && r.rang > 0);
      const want = this.last == null ? null : 1 - this.last;
      const order = want == null ? [0, 1] : [want, this.last];
      let first = null;
      for (const k of order) {
        const r = this.checker.check(x, this.shapes[k]);
        if (!first) first = { k, r };
        if (ok(r)) {
          const counted = k !== this.last;
          if (counted) { this.count++; this.last = k; }
          return { chord: k, counted, result: r };
        }
      }
      this.misses++;
      return { chord: null, counted: false, result: first.r, meant: first.k };
    }
  }

  // The one thing to say about a strum, worst first: a string that rang when it should be quiet, a wrong
  // note, a string that didn't ring, a string out of tune. → { kind: 'ok' | 'warn', title, text }
  const WORD = { 6: 'low E', 5: 'A', 4: 'D', 3: 'G', 2: 'B', 1: 'high e' };
  const ord = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
  function advice(result) {
    const by = (v) => result.strings.filter((r) => r.verdict === v);
    const names = (list) => list.map((r) => `the ${WORD[r.s]}`).join(' and ');
    const ring = by('ringing');
    if (ring.length) return { kind: 'warn', title: `${cap(names(ring))} rang`, text: `Keep ${ring.length > 1 ? 'them' : 'it'} quiet: start the strum lower down, or rest a finger lightly on ${ring.length > 1 ? 'them' : 'it'}.` };
    const wrong = by('wrong');
    if (wrong.length) {
      const r = wrong[0];
      const heard = r.heardFret === 0 ? 'the open string' : `the ${ord(r.heardFret)} fret`;
      return { kind: 'warn', title: `The ${WORD[r.s]} string sounded ${heard}`, text: `It should be the ${ord(r.fret)} fret${r.heardFret === 0 ? ': press it all the way down' : ''}.` };
    }
    const miss = by('missing');
    if (miss.length) return { kind: 'warn', title: `${cap(names(miss))} didn't ring`, text: 'Something is touching it, or a fretted note isn’t pressed all the way down. Make it ring, then strum again.' };
    const tune = by('tune');
    if (tune.length) {
      const r = tune[0];
      return { kind: 'warn', title: `The ${WORD[r.s]} string is out of tune`, text: `${Math.abs(Math.round(r.cents))} cents ${r.cents > 0 ? 'sharp' : 'flat'}: tune it (or press more lightly), then strum again.` };
    }
    return { kind: 'ok', title: 'Clean', text: 'Every string rang.' };
  }
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  const api = { ChordChecker, DEFAULTS, GRADE, StrumWindows, cut, ChangesCounter, advice };
  root.ChordCheck = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
