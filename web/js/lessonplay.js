// The lesson player's engine (no DOM; runs in Node for the tests). The page is js/lesson-app.js; each
// step type's screen is js/steps/<type>.js. This file holds everything those decide with:
// - expand(step): a step's *expected performance* (notes or strums, timed in beats) from its tab, notes,
//   scale, rhythm pattern or piece. The listen step plays it, the graders grade against it, and the
//   end-to-end harness (E6) renders it into a fake microphone, so a lesson needs no test data.
// - NoteGrader: notes graded by position, pass by pass: each expected note is matched to a played note of
//   the same pitch near its own time. Swung 8ths are just expected times on the swung grid.
// - Ladder: the tempo ladder between a step's start and gate tempos, and when a step counts as passed.
// - ErrorLoop: where mistakes cluster, a loop of just those beats 10% slower, until clean twice, then back
//   to the whole thing.
// - feedbackMode: note-by-note marks while a skill is new, a summary once it's solid.
// - The space metric (B07), the dynamics grader (B09), the note and quiz steps, self-rating, and the short
//   Markdown the lesson text is written in.
//
// Sources.
// - Matching played notes to the expected ones: mir_eval, the music-information-retrieval evaluation
//   library (github.com/mir-evaluation/mir_eval, mir_eval/transcription.py match_notes and util.py
//   _bipartite_match, read December 2026). It pairs reference and estimated notes whose onsets are within a
//   tolerance (50 ms by default) and pitches within 50 cents, and takes a maximum bipartite matching, so no
//   note is counted twice and an early note can't steal its neighbour's match. We do the same with a
//   learner's window instead of a transcriber's: a note counts within ±150 ms (narrower when the next note
//   is closer), the window the open-source rhythm game Performous uses for guitar notes
//   (game/guitarengine.hh, maxTolerance = 0.15 s, read) and the app's own Rhythm.MAX_WIN. Whether it was
//   *clean* is then the Daily session's rule, ≥ 90% of the notes and average timing within ±60 ms
//   (Course.NOTES_PASS), and also ≥ 90% of the notes each within ±60 ms: a riff played straight instead of
//   swung is far off on a few notes and close on the rest, and its average alone would pass it. The matching is Kuhn's augmenting-path algorithm (H. W. Kuhn, "The Hungarian
//   method for the assignment problem", Naval Research Logistics Quarterly 2, 1955), with each note's
//   candidates tried nearest first.
// - What was played (heardNotes): the pitch from the note tracker's frames, the time from the onset
//   detector, which is accurate to a millisecond. The tracker's own note time can land on the previous
//   attack when two notes on one string follow fast (measured: test/steps.test.js), and lessons grade
//   every note's time. Runs of a pitch with no attack are hammer-ons, pull-offs, slides and bend targets,
//   as LickGen.collectHeard finds them for Call & response. Their timing isn't graded, only that they
//   sound near their place; a slide's end must land in the window (T02's card: "start note + end note
//   in time").
// - The onset detector's dead time after an attack (refractory): as the Rhythm page sets it, 45% of the
//   pattern's shortest gap, 30–90 ms, so a strum's six strings are one attack.
// - Swing: swung 8ths fall at 2/3 of the beat, the triplet swing B01's card names and the app's
//   Rhythm patterns use. Real players' swing ratios vary with tempo and role (Friberg & Sundström, "Swing
//   ratios and ensemble timing in jazz performance", Music Perception 19(3), 2002, via search: the
//   authors' page at speech.kth.se wasn't reachable from this session). The ±150 ms window takes in that
//   range at beginner tempos.
// - The error loop: Duke, Simmons & Cash (2009), J. Research in Music Education 56(4) (abstract read; see
//   curriculum/README.md): the best pianists fixed errors at once, found the exact spot, rehearsed it and
//   put it back in context. "10% slower" and "clean twice" are BUILD-PLAN.md's (our choice).
// - Feedback fading: the guidance hypothesis (Salmoni, Schmidt & Walter 1984, Psychological Bulletin 95)
//   and Winstein & Schmidt (1990), J. Exp. Psych.: Learning, Memory, and Cognition 16(4), 677–691, where
//   learners given results on half the trials retained the skill better than those given them on every
//   trial (both via search). The 0.8 mastery threshold is BUILD-PLAN.md's (our choice).
// - The space metric, "at least one beat of silence every two bars", and the 6 dB dynamics mark are the
//   B07 and B09 cards' (our starting values).
(function (root) {
  'use strict';
  const req = (p) => (typeof require !== 'undefined' ? require(p) : null);
  const T = root.Theory || req('./theory.js');
  const R = root.Rhythm || req('./rhythm.js');
  const LG = root.LickGen || req('./lickgen.js');
  const S = root.Scales || (root.Theory = root.Theory || T, req('./scales.js'));
  const C = root.Course || req('./course.js');

  const TPB = 12; // ticks per beat, as lickgen's tab tokens
  const METER = 4;
  const OPEN = T.TUNINGS.standard.open; // { 6: 40, 5: 45, … 1: 64 }
  const SWING = 2 / 3;
  const WIN = 0.15; // s: the widest a note may be from its time and still count
  const LOOKBACK = 2; // s: how far before a pass the note grader reads, for a note held into it
  const WIN_MIN = 0.06;
  const mod12 = (n) => ((n % 12) + 12) % 12;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function pcOf(name) {
    const m = /^([A-G])([#♯b♭]?)/.exec(String(name));
    if (!m) throw new Error(`Bad note name ${name}`);
    return mod12(NAMES[m[1]] + (m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0));
  }

  // ---------- time ----------
  // A position in beats, with swung 8ths: the "&" of each beat moves from 1/2 to `swing`.
  function swingBeat(beats, swing = 0.5) {
    if (swing === 0.5) return beats;
    const b = Math.floor(beats + 1e-9);
    const x = beats - b;
    return b + (x <= 0.5 ? x * 2 * swing : swing + (x - 0.5) * 2 * (1 - swing));
  }
  const swingOf = (step, piece) => {
    const s = (step && step.swing) != null ? step.swing : piece && piece.swing;
    return s === true ? SWING : typeof s === 'number' ? s : 0.5;
  };

  // ---------- the expected performance ----------
  // Tab tokens [[tick, token, dur], …] → note events. Absolute frets: the tab is what you play.
  function tabEvents(list, { swing = 0.5, offset = 0 } = {}) {
    return list.map(([tick, tok, d]) => {
      const p = LG.parseToken(tok);
      const fretMidi = OPEN[p.s] + p.f;
      return {
        kind: 'note', t: swingBeat(offset + tick / TPB, swing), d: d / TPB, s: p.s, f: p.f,
        midi: fretMidi + p.bend, fretMidi, bend: p.bend, tech: p.tech, vib: p.vib,
        // The pick starts it (timed to ±60 ms), or the left hand does (it only has to sound near its place).
        // A slide's end must arrive in time (T02's card), within the window but not to ±60 ms: it comes
        // after the glide.
        timed: p.tech === 'pick', inWindow: p.tech === 's',
      };
    });
  }

  // A scale shape as notes: { id: 'minPent', key: 'A', box: 1, dir: 'upDown' }, npb notes per beat.
  function scaleEvents(sc, npb = 1, swing = 0.5) {
    const pos = S.position(pcOf(sc.key || 'A'), sc.id || 'minPent', sc.box || 1);
    if (!pos) throw new Error(`No ${sc.id} box ${sc.box} in ${sc.key}`);
    const up = [...pos.notes].sort((a, b) => a.midi - b.midi);
    const dir = sc.dir || 'upDown';
    const seq = dir === 'up' ? up : dir === 'down' ? [...up].reverse() : [...up, ...up.slice(0, -1).reverse()];
    return seq.map((n, i) => ({ kind: 'note', t: swingBeat(i / npb, swing), d: 1 / npb, s: n.s, f: n.f, midi: n.midi, fretMidi: n.midi, bend: 0, tech: 'pick', vib: false, timed: true, label: n.label, role: n.role }));
  }

  // A rhythm pattern over `bars` bars → strum events, with the chord of each bar if there are chords.
  function strumEvents(patternId, bars, chords = null) {
    const p = R.byId(patternId);
    if (!p) throw new Error(`Unknown rhythm pattern ${patternId}`);
    const out = [];
    for (let b = 0; b < bars; b++) {
      for (const s of R.barSteps(p, b)) {
        if (!s.hit) continue;
        out.push({ kind: 'strum', t: b * p.meter + s.pos, d: 0, sym: s.sym, dir: s.dir, strumKind: s.kind, count: s.count, acc: s.acc, grid: s.grid, sub: s.sub, bar: b, chord: chords ? chords[b % chords.length] : null, timed: true });
      }
    }
    return { events: out, meter: p.meter };
  }

  const barsOf = (events, meter = METER) => Math.max(1, Math.ceil((Math.max(0, ...events.map((e) => e.t + Math.max(e.d, 1e-6))) - 1e-6) / meter));

  // A step → { kind: 'notes' | 'strums', events, meter, beats (one pass), bars, swing, chords (per bar) }.
  // Returns null for a step with nothing to play (explain, quiz, tune …).
  function expand(step) {
    const piece = step.piece || null;
    const swing = swingOf(step, piece);
    let events = null;
    let meter = METER;
    let chords = null;
    let bars = step.bars || null;
    // The band's groove (band.js, E4): the piece's, or the step's backing.
    const groove = (piece && piece.groove) || step.groove || null;
    if (piece) {
      chords = piece.bars || null;
      bars = chords ? chords.length : bars;
      const part = piece.part || {};
      if (part.strum) {
        const r = strumEvents(part.strum, bars || 1, chords);
        events = r.events; meter = r.meter;
      } else if (part.tab || part.notes) {
        const one = tabEvents(part.tab || part.notes, { swing });
        const len = part.loopBars || barsOf(one);
        events = [];
        const total = bars || len;
        for (let k = 0; k * len < total; k++) events.push(...tabEvents(part.tab || part.notes, { swing, offset: k * len * METER }));
        events = events.filter((e) => e.t < total * METER - 1e-9);
        bars = total;
      } else return { kind: 'none', events: [], meter, beats: (bars || 0) * meter, bars: bars || 0, swing, chords, groove };
    } else if (step.tab || step.notes) events = tabEvents(step.tab || step.notes, { swing });
    else if (step.scale) events = scaleEvents(step.scale, step.npb || 1, swing);
    else if (step.pattern) {
      const r = strumEvents(step.pattern, step.bars || (step.chords ? step.chords.length : 2), step.chords || null);
      events = r.events; meter = r.meter; chords = step.chords || null;
    } else return null;
    events.sort((a, b) => a.t - b.t);
    events.forEach((e, i) => { e.i = i; });
    bars = bars || barsOf(events, meter);
    return { kind: events[0] && events[0].kind === 'strum' ? 'strums' : 'notes', events, meter, beats: bars * meter, bars, swing, chords, groove };
  }

  // The part of a performance between two beats, moved to start at 0 (the error loop plays it alone).
  function slice(perf, from, to) {
    const events = perf.events.filter((e) => e.t >= from - 1e-9 && e.t < to - 1e-9).map((e, i) => ({ ...e, t: e.t - from, i, src: e.i }));
    return { ...perf, events, beats: to - from, bars: (to - from) / perf.meter, from, to };
  }

  // ---------- matching (mir_eval style: a maximum bipartite matching, nearest candidates first) ----------
  // edges[i]: candidate js for expected i, nearest first. Returns match: expected i → heard j (or -1).
  function bipartite(nExp, nHeard, edges) {
    const matchH = new Array(nHeard).fill(-1);
    const matchE = new Array(nExp).fill(-1);
    const tryE = (i, seen) => {
      for (const j of edges[i]) {
        if (seen[j]) continue;
        seen[j] = true;
        if (matchH[j] === -1 || tryE(matchH[j], seen)) { matchH[j] = i; matchE[i] = j; return true; }
      }
      return false;
    };
    for (let i = 0; i < nExp; i++) tryE(i, new Array(nHeard).fill(false));
    return matchE;
  }

  // How far a note may be from its time and still count: ±150 ms, or half the gap to its nearest
  // neighbour of the same pitch if that's closer (never under 60 ms).
  function windows(times, pitches) {
    return times.map((t, i) => {
      let gap = Infinity;
      for (let k = 0; k < times.length; k++) if (k !== i && pitches[k] === pitches[i]) gap = Math.min(gap, Math.abs(times[k] - t));
      return clamp(gap / 2, WIN_MIN, WIN);
    });
  }

  // What was played, as notes { t, midi, glide }: the pitch from the tracker's frames (runs of a steady
  // pitch), the time from the onset detector's attacks (accurate to a millisecond; the tracker's own
  // playedAt can land on the previous attack when two notes on one string follow fast). A run with no
  // attack near its start is a hammer-on, pull-off, slide or bend target (glide). A re-picked note of the
  // same pitch splits a run at its attack. Tracker note events fill in what the frames missed.
  // frames: [{ t, midi | null }] (null when quiet); onsets: [t]; events: [{ t (playedAt), at (reported), midi }].
  function heardNotes(frames, onsets = [], events = [], { minHold = 0.05, before = 0.12, after = 0.03, gap = 0.025 } = {}) {
    // Runs of one pitch. A frame's pitch describes the ~40 ms of audio before it.
    let runs = [];
    let run = null;
    let lastLoud = -Infinity;
    for (const f of frames) {
      if (f.midi == null) { if (run && f.t - lastLoud > gap) { runs.push(run); run = null; } continue; }
      lastLoud = f.t;
      if (run && run.midi === f.midi) { run.end = f.t; continue; }
      if (run) runs.push(run);
      run = { midi: f.midi, t: f.t, end: f.t };
    }
    if (run) runs.push(run);
    const ons = [...onsets].sort((x, y) => x - y);
    // Attacks throw the pitch off for a frame or three (an octave, a fifth): drop runs shorter than
    // minHold, then join what they split, unless an attack falls between (the same note picked again).
    runs = runs.filter((r) => r.end - r.t + 0.01 >= minHold);
    const joined = [];
    for (const r of runs) {
      const last = joined[joined.length - 1];
      if (last && last.midi === r.midi && r.t - last.end <= 0.06 && !ons.some((t) => t > last.end - 0.02 && t < r.t)) last.end = r.end;
      else joined.push({ ...r });
    }
    const used = new Set();
    const out = [];
    for (const r of joined) {
      const k = ons.findIndex((t, i) => !used.has(i) && t >= r.t - before && t <= r.t + after);
      if (k >= 0) used.add(k);
      out.push({ t: k >= 0 ? ons[k] : r.t - 0.02, midi: r.midi, glide: k < 0 });
      // Attacks inside the run: the same pitch picked again.
      ons.forEach((t, i) => { if (!used.has(i) && t > r.t + after && t < r.end - minHold) { used.add(i); out.push({ t, midi: r.midi, glide: false }); } });
    }
    // Tracker events the frames missed (a very short note). An event already in the runs is one either near
    // its playedAt or started before the tracker reported it (`at`): a late report stamped with the attack
    // before it is still the same note.
    // So is one whose pitch the frames had sounding when it was stamped: a slide's or hammer-on's target
    // that the tracker reports only at the next pick attack.
    const known = (e) => out.some((n) => n.midi === e.midi && (Math.abs(n.t - e.t) <= 0.2 || (e.at != null && n.t <= e.at + 0.02 && n.t >= e.at - 0.6)))
      || joined.some((r) => r.midi === e.midi && r.t <= (e.at != null ? e.at : e.t) + 0.02 && r.end >= e.t - 0.2);
    for (const e of events) if (!known(e)) out.push({ t: e.t, midi: e.midi, glide: false });
    return out.sort((x, y) => x.t - y.t);
  }

  // Grades one pass. expected: [{ t (s), midi, alt?: [midi], timed }]; heard: [{ t (s), midi, glide? }].
  // context: the neighbouring passes' notes near this one (a looping performance): a heard note that is
  // one of them is matched to it, not called wrong, and they aren't graded here.
  // Returns { states, devs, hits, n, wrong, acc, timing (mean |dev| ms of timed hits), bias (ms), clean, matched }.
  function gradeNotes(scored, heard, { strictOctave = true, timingMs = C ? C.NOTES_PASS.timing : 60, hitRate = C ? C.NOTES_PASS.hitRate : 0.9, context = [] } = {}) {
    const expected = [...scored, ...context];
    const same = (a, b) => (strictOctave ? a === b : mod12(a) === mod12(b));
    const win = windows(expected.map((e) => e.t), expected.map((e) => e.midi));
    const edges = expected.map((e, i) => heard
      .map((h, j) => ({ j, d: Math.abs(h.t - e.t) }))
      // untimed (legato) notes only need to sound near their place: twice the window
      .filter(({ j, d }) => (same(heard[j].midi, e.midi) || (e.alt || []).some((a) => same(heard[j].midi, a))) && d <= (e.timed || e.inWindow ? win[i] : 2 * win[i]))
      .sort((a, b) => a.d - b.d).map((x) => x.j));
    const m = bipartite(expected.length, heard.length, edges);
    const states = scored.map((e, i) => {
      if (m[i] < 0) return 'miss';
      if (!e.timed) return 'hit'; // legato, or a slide's end: it counted, in its window
      const dev = heard[m[i]].t - e.t;
      return Math.abs(dev) * 1000 <= timingMs ? 'hit' : dev < 0 ? 'early' : 'late';
    });
    const devs = scored.map((e, i) => (m[i] >= 0 && e.timed ? heard[m[i]].t - e.t : null));
    const used = new Set(m.filter((j) => j >= 0));
    // Played notes that matched nothing: wrong notes. A bend's unbent start and a ringing bend target
    // near a bend aren't wrong, they're part of it.
    // Vibrato can tip the pitch into the next semitone for a moment: not wrong either.
    // A bend passes through every pitch from its fret to its target.
    const within = (h, e) => h.t >= e.t - WIN && h.t <= e.t + (e.d || 0.5) + WIN;
    // A slide passes through the frets between where it starts (`from`) and where it lands.
    const partOf = (h, e) => (e.bend && within(h, e) && (strictOctave ? h.midi >= e.fretMidi && h.midi <= e.midi : [e.fretMidi, e.midi].some((m) => same(h.midi, m))))
      || (e.vib && within(h, e) && Math.abs(h.midi - e.midi) <= 1)
      || (e.from != null && h.t >= e.t - WIN - 0.1 && h.t <= e.t + WIN && h.midi >= Math.min(e.from, e.midi) && h.midi <= Math.max(e.from, e.midi));
    const wrong = heard.filter((h, j) => !used.has(j) && !expected.some((e) => partOf(h, e))).length;
    const n = scored.length;
    const hits = states.filter((s) => s !== 'miss').length;
    const timedDevs = devs.filter((d) => d != null).map((d) => d * 1000);
    const timing = timedDevs.length ? mean(timedDevs.map(Math.abs)) : null;
    const bias = timedDevs.length ? mean(timedDevs) : null;
    const acc = n ? Math.min(1, hits / (n + 0.5 * wrong)) : 0;
    // Clean: the right notes (acc) and in time, both the average and nearly every note (a riff played
    // straight instead of swung is off by a lot on a few notes, not a little on all of them).
    const onTime = n ? states.filter((x) => x === 'hit').length / (n + 0.5 * wrong) : 0;
    const clean = n > 0 && acc >= hitRate && onTime >= hitRate && (timing == null || timing <= timingMs);
    return { states, devs, hits, n, wrong, acc, onTime, timing, bias, clean, matched: m.slice(0, n) };
  }

  // ---------- the note grader: a looping performance, played against the clock ----------
  // perf from expand(); t0: the time (s, latency taken off) of beat 1 of the first pass; bpm.
  // Feed it note events (heard), pitch frames (frame) and the time (flush). One pass = perf.beats.
  class NoteGrader {
    constructor(perf, { t0, bpm, loop = true, strictOctave = true, timingMs, hitRate, passes = Infinity } = {}) {
      Object.assign(this, { perf, t0, bpm, loop, strictOctave, timingMs, hitRate, maxPasses: loop ? passes : 1 });
      this.beat = 60 / bpm;
      this.notes = []; // { t, midi } note events
      this.frames = []; // { t, midi | null, cents, loud }
      this.onsets = []; // attack times (s), from the onset detector
      this.pass = 0; // the next pass to grade
      this.results = [];
      this.live = new Map(); // `${pass}:${i}` → state shown while playing
    }
    timeOf(pass, e) { return this.t0 + (pass * this.perf.beats + e.t) * this.beat; }
    passStart(p) { return this.t0 + p * this.perf.beats * this.beat; }
    passEnd(p) { return this.passStart(p + 1); }
    passOf(t) { return Math.floor((t - this.t0) / (this.perf.beats * this.beat)); }
    // A played note (t in s, latency already taken off). Returns live feedback for the marks:
    // { kind: 'hit' | 'wrong' | 'early' | 'late', i, pass, dev } or null (before the first beat).
    // t: the tracker's playedAt; at: when it reported the note. A recent attack, if there is one, gives
    // the live mark a better time (the pass grade does this for every note).
    heard(midi, t, at = t) {
      this.notes.push({ midi, t, at });
      const on = this.onsets.filter((x) => x >= at - 0.15 && x <= at + 0.01).pop();
      if (on != null) t = on;
      if (t < this.t0 - WIN) return null;
      const same = (a, b) => (this.strictOctave ? a === b : mod12(a) === mod12(b));
      // The nearest expected note of this pitch in this pass or the neighbouring ones, within its window.
      let best = null;
      const p0 = this.passOf(t);
      for (const p of [p0 - 1, p0, p0 + 1]) {
        if (p < 0 || p >= this.maxPasses) continue;
        for (const e of this.perf.events) {
          if (!(same(midi, e.midi) || same(midi, e.fretMidi))) continue;
          const dev = t - this.timeOf(p, e);
          const w = e.timed ? WIN : 2 * WIN;
          if (Math.abs(dev) <= w && (!best || Math.abs(dev) < Math.abs(best.dev)) && !this.live.has(`${p}:${e.i}`)) best = { i: e.i, pass: p, dev };
        }
      }
      if (!best) {
        // Wrong: what should have been played near now.
        const near = this.perf.events.map((e) => ({ e, d: Math.abs(t - this.timeOf(Math.max(0, p0), e)) })).sort((a, b) => a.d - b.d)[0];
        return { kind: 'wrong', i: near ? near.e.i : null, pass: p0, midi, want: near ? near.e.midi : null };
      }
      const e = this.perf.events[best.i];
      const kind = !e.timed || Math.abs(best.dev) * 1000 <= (this.timingMs || 60) ? 'hit' : best.dev < 0 ? 'early' : 'late';
      this.live.set(`${best.pass}:${best.i}`, kind);
      return { kind, ...best };
    }
    // An attack from the onset detector (t in s, latency taken off): the time a note is graded at.
    onset(t) { this.onsets.push(t); if (this.onsets.length > 4000) this.onsets.splice(0, 1000); }
    frame(info) {
      this.frames.push({ t: info.t, midi: info.loud === false ? null : info.midi != null ? info.midi : null, cents: info.cents || 0 });
      if (this.frames.length > 6000) this.frames.splice(0, 1000);
    }
    // Passes complete by `now` (s), graded. Returns [{ pass, result }].
    flush(now) {
      const out = [];
      while (this.pass < this.maxPasses && now >= this.passEnd(this.pass) + WIN + 0.1) {
        out.push({ pass: this.pass, result: this.grade(this.pass) });
        this.pass++;
      }
      return out;
    }
    // Grade pass p now, whatever the time (used by stop()).
    grade(p) {
      const a = this.passStart(p) - WIN * 2;
      const b = this.passEnd(p) + WIN;
      const frames = this.frames.filter((f) => f.t >= a && f.t <= b);
      // The notes are read from a little earlier (LOOKBACK) and kept from `a` on: a note held into the
      // window would otherwise start where the window cuts it, and read as a new note.
      const heard = heardNotes(this.frames.filter((f) => f.t >= a - LOOKBACK && f.t <= b), this.onsets.filter((t) => t >= a - LOOKBACK - 0.15 && t <= b),
        this.notes.filter((n) => n.t >= a - LOOKBACK && n.t <= b)).filter((h) => h.t >= a);
      this.lastHeard = heard;
      const pe = this.perf.events;
      const exp = (q) => pe.map((e, k) => ({ t: this.timeOf(q, e), midi: e.midi, alt: e.bend ? [e.fretMidi] : [], timed: e.timed, inWindow: e.inWindow, bend: e.bend, vib: e.vib, fretMidi: e.fretMidi, d: e.d * this.beat, from: e.tech === 's' && k > 0 ? pe[k - 1].midi : null }));
      const expected = exp(p);
      // Looping: the end of the pass before and the start of the next one fall in this window too.
      const context = [p - 1, p + 1].filter((q) => this.loop && q >= 0 && q < this.maxPasses).flatMap(exp).filter((e) => e.t >= a - WIN && e.t <= b + WIN);
      const r = gradeNotes(expected, heard, { strictOctave: this.strictOctave, timingMs: this.timingMs, hitRate: this.hitRate, context });
      // Bends: how far the held top of each bend was from its target (cents), from the frames.
      r.bends = pe.filter((e) => e.bend).map((e) => {
        const t = this.timeOf(p, e);
        // Up to the next note (or the bend's length): what follows the bend isn't part of it.
        const next = pe[e.i + 1];
        const end = Math.min(t + Math.max(0.3, e.d * this.beat), next ? this.timeOf(p, next) - 0.03 : Infinity);
        // From 60 ms after the attack: a frame describes the ~40 ms of audio before it, and just after the
        // pick that's still the note before (in a loop, the last pass's last note, often the bend's target).
        const top = frames.filter((f) => f.t > t + 0.06 && f.t < end && f.midi != null)
          .map((f) => (f.midi + f.cents / 100 - e.midi) * 100).filter((c) => Math.abs(c) <= 60);
        return { i: e.i, cents: median(top) };
      });
      r.pass = p;
      r.beats = this.perf.events.map((e) => e.t);
      this.results.push(r);
      return r;
    }
    stop(now) {
      // A pass cut short isn't graded: the notes you'd have played after Stop aren't misses.
      return this.flush(now);
    }
  }

  // ---------- strums: the rhythm grader on a lesson's strum events ----------
  // Rhythm steps for one pass of a strum performance, timed from t0 (s) at bpm, as Rhythm.Grader takes them.
  function strumSteps(perf, { t0, bpm, pass = 0 }) {
    const beat = 60 / bpm;
    return perf.events.map((e) => ({ t: t0 + (pass * perf.beats + e.t) * beat, hit: true, kind: e.strumKind, dir: e.dir, acc: e.acc, grid: e.grid, sub: e.sub, bar: e.bar + pass * perf.bars, pass, i: e.i, beat: e.t, bpm }));
  }
  // A pass of strums judged with a lesson window (Course.WINDOWS) and, for a piece, the piece mark.
  // A piece passes on 90% of its strums (Course.PIECE_PASS) with the window's timing; a step on the window.
  function judgeStrums(st, windowName, { piece = false } = {}) {
    const clean = piece
      ? C.judgeRhythm({ ...st, hitRate: st.hitRate >= C.PIECE_PASS ? 1 : 0 }, windowName)
      : C.judgeRhythm(st, windowName);
    return { clean, rough: st.hitRate < 0.8 || st.spread > 45 || Math.abs(st.bias) > 50 };
  }

  // The onset detector's dead time after an attack for a performance at bpm: as the Rhythm page sets it,
  // 45% of the shortest gap between strums, between 30 and 90 ms (one strum is one attack, however its
  // six strings spread).
  function refractory(perf, bpm) {
    const ts = perf.events.map((e) => e.t);
    let gap = 1;
    for (let k = 1; k < ts.length; k++) if (ts[k] - ts[k - 1] > 1e-6) gap = Math.min(gap, ts[k] - ts[k - 1]);
    return clamp(0.45 * gap * (60 / bpm), 0.03, 0.09);
  }

  // ---------- passing a step ----------
  // What a graded step needs: { kind: 'inARow' | 'total', need } passes at the gate tempo, or a score.
  function passRule(step) {
    const p = step.pass || {};
    if (p.cleanInARow) return { kind: 'inARow', need: p.cleanInARow };
    if (p.passes) return { kind: 'total', need: p.passes };
    return { kind: 'inARow', need: 2 }; // "clean ×2" (CURRICULUM.md, Pass marks)
  }

  // The tempo ladder between a step's [start, gate]: clean passes move it up (about 4%, as the Rhythm
  // page's ladder), two rough ones in a row move it down, never outside [start, gate]. The step is passed
  // once the pass rule is met at the gate tempo.
  class Ladder {
    constructor(step, { bpm } = {}) {
      this.start = C.startBpm(step);
      this.gate = C.gateBpm(step);
      this.bpm = clamp(bpm || this.start, this.start, this.gate);
      this.rule = passRule(step);
      this.streak = 0; // clean passes in a row at this tempo
      this.atGate = 0; // clean passes at the gate tempo (in a row or in all, per the rule)
      this.rough = 0;
      this.best = 0; // best clean tempo
      this.passed = false;
    }
    // After a pass: { clean, rough }. Returns { change (bpm), passed (this pass passed the step) }.
    update({ clean, rough = false }) {
      let change = 0;
      const wasPassed = this.passed;
      if (clean) {
        this.best = Math.max(this.best, this.bpm);
        this.rough = 0;
        this.streak++;
        if (this.bpm >= this.gate) this.atGate++;
        if (this.bpm < this.gate && this.streak >= 2) {
          change = Math.min(this.gate, this.bpm + R.ladderStep(this.bpm)) - this.bpm;
          this.streak = 0;
        }
      } else {
        this.streak = 0;
        if (this.rule.kind === 'inARow') this.atGate = 0;
        if (rough && ++this.rough >= 2 && this.bpm > this.start) {
          change = Math.max(this.start, this.bpm - R.ladderStep(this.bpm)) - this.bpm;
          this.rough = 0;
        }
      }
      this.bpm += change;
      if (change) this.streak = 0;
      if (this.atGate >= this.rule.need) this.passed = true;
      return { change, passed: this.passed && !wasPassed };
    }
    progress() { return { bpm: this.bpm, gate: this.gate, atGate: this.atGate, need: this.rule.need, passed: this.passed }; }
  }

  // ---------- the error loop ----------
  // marks: [{ t (beats in the pass), bad }]. The beats where mistakes cluster: the half bar with the most
  // errors if it holds at least half of them (and ≥ minErrors), else the bar with the most. Returns
  // { from, to, errors } in beats, or null when the pass was clean or the mistakes are spread out.
  function errorSpot(marks, { meter = METER, beats, minErrors = 2 } = {}) {
    const bad = marks.filter((m) => m.bad);
    if (bad.length < minErrors) return null;
    const total = beats || Math.ceil(Math.max(...marks.map((m) => m.t)) / meter + 1e-9) * meter;
    const count = (a, b) => bad.filter((m) => m.t >= a - 1e-9 && m.t < b - 1e-9).length;
    const best = (len) => {
      let top = null;
      for (let a = 0; a + len <= total + 1e-9; a += len) { const c = count(a, a + len); if (!top || c > top.errors) top = { from: a, to: a + len, errors: c }; }
      return top;
    };
    const half = best(meter / 2);
    if (half && half.errors >= minErrors && half.errors >= bad.length / 2) return half;
    const bar = best(meter);
    if (bar && bar.errors >= minErrors && bar.errors >= bad.length / 2 && bar.to - bar.from < total) return bar;
    return null; // all over the place: the whole thing, slower, is the better fix (the ladder does that)
  }

  // Loop the spot 10% slower until it's clean twice in a row (or 8 tries), then the whole thing again.
  class ErrorLoop {
    constructor({ slower = 0.9, need = 2, maxTries = 8 } = {}) { Object.assign(this, { slower, need, maxTries }); this.active = null; }
    start(spot, bpm) {
      this.active = { ...spot, bpm: Math.max(C.BPM_MIN, Math.round(bpm * this.slower)), clean: 0, tries: 0 };
      return this.active;
    }
    // After one time through the spot. Returns 'again' | 'done' (clean twice: back in context) | 'giveup'.
    update(clean) {
      const a = this.active;
      if (!a) return 'done';
      a.tries++;
      a.clean = clean ? a.clean + 1 : 0;
      if (a.clean >= this.need) { this.active = null; return 'done'; }
      if (a.tries >= this.maxTries) { this.active = null; return 'giveup'; }
      return 'again';
    }
  }

  // ---------- feedback fading ----------
  // Note-by-note marks while the step's skills are new; a summary only once they're solid (mastery ≥ 0.8
  // in the learner model). `override` ('marks' | 'summary') is the learner's own toggle.
  const FADE_AT = 0.8;
  function feedbackMode(mastery, override = null) {
    if (override === 'marks' || override === 'summary') return override;
    return mastery != null && mastery >= FADE_AT ? 'summary' : 'marks';
  }

  // ---------- the space metric (B07) ----------
  // frames: [{ t, loud }] (s). For each block of `blockBars` bars from t0, is there a stretch of at least
  // `minBeats` beats with nothing sounding? Returns { blocks, spaced, share }.
  function space(frames, { t0, bpm, bars, blockBars = 2, minBeats = 1, meter = METER }) {
    const beat = 60 / bpm;
    const nBlocks = Math.floor(bars / blockBars);
    let spaced = 0;
    for (let k = 0; k < nBlocks; k++) {
      const a = t0 + k * blockBars * meter * beat;
      const b = a + blockBars * meter * beat;
      const fs = frames.filter((f) => f.t >= a && f.t < b);
      let run = 0;
      let longest = 0;
      let last = a;
      for (const f of fs) {
        if (!f.loud) { run += f.t - last; longest = Math.max(longest, run); } else run = 0;
        last = f.t;
      }
      if (fs.length && !fs[fs.length - 1].loud) longest = Math.max(longest, run + (b - last));
      if (!fs.length) longest = b - a;
      if (longest >= minBeats * beat - 0.02) spaced++;
    }
    return { blocks: nBlocks, spaced, share: nBlocks ? spaced / nBlocks : null };
  }

  // ---------- dynamics (B09) ----------
  // Each attack's level (dB, from the onset detector) in two phases: soft, then hard.
  class Dynamics {
    constructor({ need = 4, db = 6 } = {}) { this.need = need; this.mark = db; this.levels = { soft: [], hard: [] }; this.phase = 'soft'; }
    attack(db) {
      this.levels[this.phase].push(db);
      if (this.phase === 'soft' && this.levels.soft.length >= this.need) this.phase = 'hard';
      return this.result();
    }
    result() {
      const s = median(this.levels.soft);
      const h = median(this.levels.hard);
      const done = this.levels.soft.length >= this.need && this.levels.hard.length >= this.need;
      const diff = s != null && h != null ? h - s : null;
      return { phase: this.phase, soft: s, hard: h, diff, done, passed: done && diff >= this.mark };
    }
  }

  // ---------- note and quiz steps ----------
  // A note step's prompts. items: [{ s, f } | { string: 6 } | { note: 'A' }]; from: 'openStrings' (any open
  // string, each pluck counts). Returns [{ midi | pc | anyOpen, label, s, f }].
  const STRING_WORD = { 6: 'low E', 5: 'A', 4: 'D', 3: 'G', 2: 'B', 1: 'high e' };
  function notePrompts(step) {
    if (step.from === 'openStrings') return Array.from({ length: (step.pass && step.pass.of) || (step.pass && step.pass.correct) || 4 }, () => ({ anyOpen: true, label: 'Any open string' }));
    return (step.items || []).map((it) => {
      if (it.string) return { s: it.string, f: 0, midi: OPEN[it.string], label: `The open ${STRING_WORD[it.string]} string` };
      if (it.s) return { s: it.s, f: it.f || 0, midi: OPEN[it.s] + (it.f || 0), label: `${STRING_WORD[it.s]} string, ${it.f ? `fret ${it.f}` : 'open'}` };
      if (it.note) return { pc: pcOf(it.note), label: `Any ${it.note}` };
      throw new Error('a note item needs string, s and f, or note');
    });
  }
  // Is a played note right for a prompt? Returns { ok, s (the open string heard, for anyOpen) }.
  function noteMatches(prompt, midi) {
    if (prompt.anyOpen) { const s = Object.keys(OPEN).find((k) => OPEN[k] === midi); return { ok: !!s, s: s ? Number(s) : null }; }
    if (prompt.pc != null) return { ok: mod12(midi) === prompt.pc };
    return { ok: midi === prompt.midi };
  }
  // A note or quiz step's verdict: correct answers against pass.correct / pass.of, and pass.distinct
  // (different open strings) for "pluck any open string".
  function itemsPassed(step, answers) {
    const p = step.pass || {};
    const correct = answers.filter((a) => a.ok).length;
    const need = p.correct || answers.length;
    const distinct = new Set(answers.filter((a) => a.ok && a.s != null).map((a) => a.s)).size;
    return { correct, need, of: p.of || answers.length, distinct, passed: correct >= need && (!p.distinct || distinct >= p.distinct) };
  }

  // ---------- self-rating (no mic) ----------
  const RATINGS = [
    { id: 'clean', label: 'Clean: every note, in time', score: 0.9, passed: true },
    { id: 'almost', label: 'Almost: a slip or two', score: 0.7, passed: false },
    { id: 'notyet', label: 'Not yet', score: 0.4, passed: false },
  ];
  const rate = (id) => { const r = RATINGS.find((x) => x.id === id); return r ? { passed: r.passed, score: r.score, selfRated: true } : null; };

  // ---------- text ----------
  // The lessons' short Markdown: paragraphs, **bold**, *italics*, `code`, lists ("- " or "1. "), and links
  // to the app's pages ([Tone lab](tonelab.html)) or https. Everything else is escaped.
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function inline(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
      .replace(/\[([^\]]+)\]\(((?:https:\/\/|[a-z0-9-]+\.html)[^)\s]*)\)/g, (m, t, u) => `<a href="${u}"${/^https:/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`);
  }
  function md(text) {
    const out = [];
    for (const block of String(text || '').trim().split(/\n\s*\n/)) {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length && lines.every((l) => /^- /.test(l))) out.push(`<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`);
      else if (lines.length && lines.every((l) => /^\d+\. /.test(l))) out.push(`<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`);
      else if (lines.length) out.push(`<p>${inline(lines.join(' '))}</p>`);
    }
    return out.join('');
  }

  // A step's title for the step list, when the lesson gives none.
  const TYPE_NAMES = {
    explain: 'Read', listen: 'Listen', quiz: 'Quiz', tune: 'Tune up', note: 'Play the note', sequence: 'Play it', strum: 'Strum',
    technique: 'Technique', callresponse: 'Call & response', improv: 'Improvise', piece: 'The piece', dynamics: 'Soft and hard',
    chord: 'Chord', changes: 'Changes', ear: 'Ear test',
  };
  const stepTitle = (step) => step.title || TYPE_NAMES[step.type] || step.type;

  const api = {
    TPB, METER, SWING, WIN, FADE_AT, RATINGS, TYPE_NAMES, OPEN, STRING_WORD,
    pcOf, swingBeat, heardNotes, tabEvents, scaleEvents, strumEvents, expand, slice, bipartite, windows, gradeNotes, NoteGrader,
    strumSteps, judgeStrums, refractory, passRule, Ladder, errorSpot, ErrorLoop, feedbackMode, space, Dynamics,
    notePrompts, noteMatches, itemsPassed, rate, md, esc, stepTitle,
  };
  root.LessonPlay = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
