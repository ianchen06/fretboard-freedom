// What every step runner shares (js/steps/<type>.js): the registry the lesson player looks runners up
// in, chord names → notes, the sound (the part played back, the band, the click and the count-in, all
// scheduled on the audio clock), and the lesson tab (notes or strums placed by time, two bars a line, with
// the count under them and a mark per note).
//
// The band: a step that names a groove (`piece.groove` or `groove`: rockSlow, strum, slowBlues, shuffle) gets
// band.js's beginner groove (BandLib.grooveBar, E4), bar by bar. One that names none gets the plain band:
// drums (kick on 1 and 3, snare on 2 and 4, hi-hat 8ths, swung when the step swings) and a bass root on 1
// and 3. Either way the chord is held softly on the pad (pad.js).
(function (root) {
  'use strict';
  const LP = root.LessonPlay;
  const T = root.Theory;
  const mod12 = (n) => ((n % 12) + 12) % 12;
  const NS = 'http://www.w3.org/2000/svg';
  const esc = LP.esc;

  // ---------- registry ----------
  const runners = {};
  const register = (type, mount) => { runners[type] = mount; };
  const get = (type) => runners[type] || null;

  // ---------- chords ----------
  // 'Am', 'E7', 'C#m7', 'B♭', 'A5', 'Dsus4' → { name, root (pc), pcs, quality }.
  const QUAL = {
    '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 5: [0, 7],
    sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 2],
  };
  function chordInfo(name) {
    const m = /^([A-G])([#♯b♭]?)(maj7|m7|m6|m|7|5|sus2|sus4|dim|6|9)?$/.exec(String(name));
    if (!m) return null;
    const rootPc = LP.pcOf(m[1] + m[2]);
    const q = m[3] || '';
    return { name, root: rootPc, quality: q, pcs: QUAL[q].map((x) => mod12(rootPc + x)) };
  }
  // Voicings to strum, low E string first (null = not played). chordshapes.js (E3) replaces these when
  // it's loaded; until then the open chords of the Foundations cards and power chords on the low strings.
  const OPEN_VOICINGS = {
    Em: [0, 2, 2, 0, 0, 0], Am: [null, 0, 2, 2, 1, 0], E: [0, 2, 2, 1, 0, 0], A: [null, 0, 2, 2, 2, 0],
    D: [null, null, 0, 2, 3, 2], G: [3, 2, 0, 0, 0, 3], C: [null, 3, 2, 0, 1, 0], Dm: [null, null, 0, 2, 3, 1],
    E7: [0, 2, 0, 1, 0, 0], A7: [null, 0, 2, 0, 2, 0], D7: [null, null, 0, 2, 1, 2], B7: [null, 2, 1, 2, 0, 2],
  };
  const OPEN_MIDI = [40, 45, 50, 55, 59, 64];
  function voicing(name) {
    if (root.ChordShapes && root.ChordShapes.get) {
      const sh = root.ChordShapes.get(name);
      if (sh && sh.frets) return sh.frets.map((f, s) => (f == null ? null : OPEN_MIDI[s] + f)).filter((x) => x != null);
    }
    if (OPEN_VOICINGS[name]) return OPEN_VOICINGS[name].map((f, s) => (f == null ? null : OPEN_MIDI[s] + f)).filter((x) => x != null);
    const c = chordInfo(name);
    if (!c) return [40, 45, 50];
    // A power chord or a close voicing on the low strings, from the root on the low E or A string.
    const r6 = mod12(c.root - 4);
    const base = r6 <= 7 ? 40 + r6 : 45 + mod12(c.root - 9);
    return c.quality === '5' ? [base, base + 7, base + 12] : [base, base + 7, base + 12, base + 12 + mod12(c.pcs[1] - c.root)];
  }

  // ---------- sound ----------
  // Band.stop() only acts on a running 12-bar shuffle (Band.start); the lessons schedule its voices
  // themselves, so silence what it has queued the same way.
  function hush(band, now) {
    for (const it of band.live) {
      it.gain.gain.cancelScheduledValues(now);
      it.gain.gain.setTargetAtTime(0, now, 0.015);
      try { it.src.stop(now + 0.1); } catch { /* not started yet */ }
      if (it.lfo) try { it.lfo.stop(now + 0.1); } catch { /* ignore */ }
    }
    band.live.clear();
    band.lead = null;
  }
  // One per page. ensure() needs a user gesture (Web Audio). Every scheduled source goes through `out`,
  // so stop() silences what's already queued.
  class Sound {
    constructor(engine) { this.engine = engine; this.band = null; this.pad = null; this.jobs = new Set(); }
    async ensure() {
      await this.engine.init();
      const ctx = this.engine.ctx;
      if (!this.band) { this.band = new root.Band(ctx); this.band.init(); }
      if (!this.pad) { this.pad = new root.Pad(ctx, this.engine.out); this.pad.setVolume(0.5); }
      return ctx;
    }
    get ctx() { return this.engine.ctx; }
    heardNow() { const c = this.ctx; return c.currentTime - (c.outputLatency || c.baseLatency || 0); }

    // Plays a performance from expand() and/or its backing, looping `passes` times (Infinity: until stop).
    // opts: { bpm, part (play the notes or strums), band (drums, bass, pad), click, countIn (beats),
    //         passes, chords (a chord a bar), drone (a pitch class), at (when beat 1 falls), bars (with no performance:
    //         how long a pass is), onBeat(beat, time), groove (a band.js groove id; default: the performance's) }.
    // Returns { t0 (audio time of beat 1, as played), beat (s), stop() }.
    play(perf, { bpm, part = true, band = false, click = false, countIn = 4, passes = 1, chords = null, drone = null, onBeat = null, at = null, bars = null, groove = perf ? perf.groove : null } = {}) {
      const ctx = this.ctx;
      const beat = 60 / bpm;
      const out = ctx.createGain();
      out.connect(this.engine.out);
      // at: when beat 1 falls (to follow on from a run already playing); else as soon as possible.
      const startAt = at != null ? at - countIn * beat : ctx.currentTime + 0.15;
      const t0 = startAt + countIn * beat;
      const meter = perf ? perf.meter : 4;
      const beats = perf ? perf.beats : (bars || (chords ? chords.length : 4)) * meter;
      const total = passes === Infinity ? Infinity : passes * beats;
      const swing = perf ? perf.swing : 0.5;
      const chordAt = (bar) => { const cs = chords || (perf && perf.chords); return cs ? cs[bar % cs.length] : null; };
      const band0 = this.band;
      const items = [];
      // Count-in clicks.
      for (let b = 0; b < countIn; b++) this.engine.click(startAt + b * beat, b % meter === 0, out);
      let nextBeat = 0;
      const job = { stopped: false };
      const schedule = () => {
        if (job.stopped) return;
        while (nextBeat < total && t0 + nextBeat * beat < ctx.currentTime + 0.35) {
          const b = nextBeat++;
          const t = t0 + b * beat;
          const inPass = b % beats;
          if (onBeat) { const d = Math.max(0, (t - ctx.currentTime) * 1000); setTimeout(() => { if (!job.stopped) onBeat(b, t); }, d); }
          if (click) this.engine.click(t, inPass % meter === 0, out);
          if (band || drone != null) {
            const bar = Math.floor(inPass / meter);
            const beatInBar = inPass % meter;
            const grooveOk = band && groove && root.BandLib && root.BandLib.GROOVES && root.BandLib.GROOVES[groove];
            if (grooveOk && beatInBar === 0) {
              const cn = chordAt(bar);
              const ci = chordInfo(cn) || (drone != null ? { root: drone, pcs: [drone, mod12(drone + 7)] } : { root: 4, pcs: [4, 11] });
              let run = 0;
              const cs = chords || (perf && perf.chords);
              if (cs) for (let k = bar - 1; k >= 0 && cs[k % cs.length] === cn; k--) run++;
              items.push(...band0.groove(groove, t, beat, { bar, bars: Math.round(beats / meter), root: ci.root, pcs: ci.pcs, notes: cn ? voicing(cn) : null, swing, run }));
            } else if (band && !grooveOk) {
              const d = band0.drums;
              const hit = (buf, when, vol) => items.push(band0.play(buf, band0.drumBus, when, { vol }));
              if (beatInBar % 2 === 0) hit(d.kick, t, beatInBar === 0 ? 1 : 0.8);
              else hit(d.snare, t, 0.8);
              hit(d.hat, t, 0.55);
              hit(d.hat, t + swing * beat, 0.3);
            }
            const ch = chordInfo(chordAt(bar)) || (drone != null ? { root: drone, pcs: [drone, mod12(drone + 7)] } : null);
            if (ch && (beatInBar === 0 || beatInBar === 2) && band && !grooveOk) {
              const bassMidi = 28 + mod12(ch.root - 4);
              items.push(band0.play(band0.buffer('bass', bassMidi), band0.bassBus, t, { vol: 0.9, stopAt: t + beat * 1.8 }));
            }
            if (ch && beatInBar === 0 && this.pad) {
              if (drone != null && !chordAt(bar)) this.pad.drone(ch.root, t, meter * beat);
              else this.pad.chord(ch.root, ch.pcs, t, meter * beat - 0.05);
            }
          }
          if (part && perf) {
            for (const e of perf.events) {
              if (e.t < inPass || e.t >= inPass + 1) continue;
              const when = t + (e.t - inPass) * beat;
              if (e.kind === 'note') this.note(e, when, Math.max(0.12, e.d * beat), perf.events[e.i + 1]);
              else this.strum(e, when, out, beat);
            }
          }
        }
        if (nextBeat >= total && ctx.currentTime > t0 + total * beat + 0.5) { stop(); return; }
      };
      const timer = setInterval(schedule, 25);
      schedule();
      const stop = () => {
        if (job.stopped) return;
        job.stopped = true;
        clearInterval(timer);
        const now = ctx.currentTime;
        out.gain.setTargetAtTime(0, now, 0.01);
        setTimeout(() => out.disconnect(), 300);
        for (const it of items) { try { it.gain.gain.setTargetAtTime(0, now, 0.01); it.src.stop(now + 0.1); } catch { /* not started */ } }
        if (band0) hush(band0, now);
        if (this.pad) this.pad.stop();
        this.jobs.delete(job);
      };
      job.stop = stop;
      this.jobs.add(job);
      return { t0, beat, stop, startAt, get done() { return job.stopped; } };
    }
    // A lead note with its bend, slide, hammer or vibrato (band.js's lead voice).
    note(e, when, dur) {
      this.band.leadNote({ fretMidi: e.fretMidi, bend: e.bend || 0, tech: e.tech, vib: e.vib }, when, dur);
    }
    // A strum: the chord's strings 7 ms apart, low to high (high to low for an up-strum), or muted strings.
    strum(e, when, out, beat) {
      const muted = !e.chord || e.strumKind === 'chuck' || e.strumKind === 'pm';
      const notes = muted ? [40, 45, 50, 55] : voicing(e.chord);
      const order = e.dir === 'up' ? [...notes].reverse() : notes;
      order.forEach((m, k) => {
        const buf = this.band.buffer(muted ? 'mute' : 'lead', m);
        this.band.play(buf, this.band.rhythmBus, when + k * 0.007, { vol: muted ? 0.8 : 0.5, stopAt: when + (muted ? 0.15 : 0.95 * beat * 2) });
      });
    }
    stopAll() { for (const j of [...this.jobs]) j.stop(); }
  }

  // ---------- the lesson tab ----------
  // Notes (frets on six lines, high e on top) or strums (↓ ↑ arrows, the chord over each bar), placed by
  // time, two bars a line (one, for a one-bar part). setState(i, 'hit' | 'miss' | 'early' | 'late' | 'wrong' | 'now' | null),
  // playhead(beat), and a loop region (the error loop's beats).
  const W = 860;
  const LEFT = 34;
  const RIGHT = 12;
  const SP = 20;
  const LINE_H = 6 * SP + 70;
  const BARS_PER_LINE = 2;
  const LETTERS = { 1: 'e', 2: 'B', 3: 'G', 4: 'D', 5: 'A', 6: 'E' };
  const svgEl = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };
  class LessonTab {
    constructor(svg) { this.svg = svg; this.els = []; this.perf = null; this.bpl = BARS_PER_LINE; }
    x(beat) {
      const perLine = this.perf.meter * this.bpl;
      const inLine = beat - Math.floor(beat / perLine + 1e-9) * perLine;
      return LEFT + 18 + (inLine / perLine) * (W - LEFT - RIGHT - 30);
    }
    lineOf(beat) { return Math.floor(beat / (this.perf.meter * this.bpl) + 1e-9); }
    y0(line) { return line * LINE_H + 34; }
    render(perf, { chords = null, hidden = false } = {}) {
      const svg = this.svg;
      svg.innerHTML = '';
      this.perf = perf;
      this.els = [];
      this.bpl = perf ? Math.max(1, Math.min(BARS_PER_LINE, perf.bars)) : BARS_PER_LINE;
      if (!perf || !perf.events.length) { svg.setAttribute('viewBox', `0 0 ${W} 40`); return; }
      const strums = perf.kind === 'strums';
      const meter = perf.meter;
      const lines = Math.ceil(perf.bars / this.bpl);
      svg.setAttribute('viewBox', `0 0 ${W} ${lines * LINE_H + 10}`);
      const cs = chords || perf.chords;
      for (let L = 0; L < lines; L++) {
        const y0 = this.y0(L);
        const g = svgEl('g', {}, svg);
        const barsHere = Math.min(this.bpl, perf.bars - L * this.bpl);
        const xEnd = LEFT + 18 + (barsHere / this.bpl) * (W - LEFT - RIGHT - 30);
        if (strums) svgEl('line', { x1: LEFT, x2: xEnd, y1: y0 + 2.5 * SP, y2: y0 + 2.5 * SP, class: 'lt-line' }, g);
        else for (let s = 1; s <= 6; s++) {
          svgEl('line', { x1: LEFT, x2: xEnd, y1: y0 + (s - 1) * SP, y2: y0 + (s - 1) * SP, class: 'lt-line' }, g);
          svgEl('text', { x: 10, y: y0 + (s - 1) * SP + 4, class: 'lt-letter' }, g).textContent = LETTERS[s];
        }
        for (let b = 0; b <= barsHere; b++) {
          const bx = b === barsHere ? xEnd : LEFT + 18 + (b / this.bpl) * (W - LEFT - RIGHT - 30) - 10;
          svgEl('line', { x1: bx, x2: bx, y1: y0 - 4, y2: y0 + 5 * SP + 4, class: 'lt-bar' }, g);
          const bar = L * this.bpl + b;
          if (b < barsHere && cs && cs[bar % cs.length] && (bar === 0 || cs[bar % cs.length] !== cs[(bar - 1) % cs.length])) {
            svgEl('text', { x: bx + 14, y: y0 - 12, class: 'lt-chord' }, g).textContent = cs[bar % cs.length];
          }
        }
        // The count: beats, and the "&" where the 8ths fall (later when swung).
        for (let k = 0; k < barsHere * meter; k++) {
          const beat = L * this.bpl * meter + k;
          svgEl('text', { x: this.x(beat), y: y0 + 5 * SP + 26, class: 'lt-count', 'text-anchor': 'middle' }, g).textContent = String((k % meter) + 1);
          svgEl('text', { x: this.x(beat + perf.swing), y: y0 + 5 * SP + 26, class: 'lt-count and', 'text-anchor': 'middle' }, g).textContent = '&';
        }
      }
      this.loopEl = svgEl('g', { class: 'lt-loop' }, svg);
      const layer = svgEl('g', {}, svg);
      for (const e of perf.events) {
        const x = this.x(e.t);
        const y0 = this.y0(this.lineOf(e.t));
        const g = svgEl('g', { class: 'lt-note' }, layer);
        if (e.kind === 'strum') {
          const up = e.dir === 'up';
          svgEl('rect', { x: x - 10, y: y0 + 0.5 * SP, width: 20, height: 4 * SP, rx: 6, class: 'lt-note-bg' }, g);
          svgEl('text', { x, y: y0 + 3 * SP + 4, 'text-anchor': 'middle', class: `lt-arrow${e.strumKind === 'pm' || e.strumKind === 'chuck' ? ' muted' : ''}` }, g).textContent = up ? '↑' : '↓';
          if (e.strumKind === 'chuck') svgEl('text', { x, y: y0 + 1.2 * SP, 'text-anchor': 'middle', class: 'lt-tech' }, g).textContent = '×';
          if (e.strumKind === 'pm') svgEl('text', { x, y: y0 + 1.2 * SP, 'text-anchor': 'middle', class: 'lt-tech' }, g).textContent = 'PM';
        } else {
          const y = y0 + (e.s - 1) * SP;
          const label = hidden ? '?' : String(e.f);
          const w = Math.max(16, label.length * 8 + 6);
          svgEl('rect', { x: x - w / 2, y: y - 9, width: w, height: 18, rx: 5, class: 'lt-note-bg' }, g);
          svgEl('text', { x, y: y + 4.5, 'text-anchor': 'middle', class: 'lt-fret' }, g).textContent = label;
          const mark = e.bend ? (e.bend === 2 ? 'full' : e.bend === 1 ? '½' : `${e.bend}`) : e.tech === 'h' || e.tech === 'p' || e.tech === 's' ? e.tech : e.tech === 'rel' ? 'r' : e.vib ? '~~' : '';
          if (mark && !hidden) svgEl('text', { x, y: y - 13, 'text-anchor': 'middle', class: 'lt-tech' }, g).textContent = mark;
        }
        this.els.push(g);
      }
      this.head = svgEl('line', { class: 'lt-playhead', visibility: 'hidden', x1: 0, x2: 0, y1: 0, y2: 0 }, svg);
    }
    setState(i, state) {
      const g = this.els[i];
      if (!g) return;
      g.classList.remove('now', 'hit', 'miss', 'early', 'late', 'wrong');
      if (state) g.classList.add(state);
    }
    clearStates() { this.els.forEach((_, i) => this.setState(i, null)); }
    playhead(beat) {
      if (!this.head || !this.perf) return;
      if (beat == null || beat < 0 || beat >= this.perf.beats) { this.head.setAttribute('visibility', 'hidden'); return; }
      const x = this.x(beat);
      const y0 = this.y0(this.lineOf(beat));
      for (const [k, v] of Object.entries({ x1: x, x2: x, y1: y0 - 10, y2: y0 + 5 * SP + 8, visibility: 'visible' })) this.head.setAttribute(k, v);
    }
    // Shade the beats [from, to) (the error loop), or clear it with null.
    loop(from, to) {
      if (!this.loopEl) return;
      this.loopEl.innerHTML = '';
      if (from == null) return;
      for (let b = from; b < to; b = Math.floor(b / (this.perf.meter * this.bpl) + 1e-9) * this.perf.meter * this.bpl + this.perf.meter * this.bpl) {
        const end = Math.min(to, (this.lineOf(b) + 1) * this.perf.meter * this.bpl);
        const y0 = this.y0(this.lineOf(b));
        const xa = this.x(b) - 12;
        const xb = end >= (this.lineOf(b) + 1) * this.perf.meter * this.bpl ? W - RIGHT : this.x(end) - 12;
        svgEl('rect', { x: xa, y: y0 - 8, width: Math.max(10, xb - xa), height: 5 * SP + 16, rx: 8 }, this.loopEl);
      }
    }
  }

  // ---------- the neck ----------
  // A Fretboard with the performance's notes (or a scale) as dots in the deck's colours.
  function neckDots(events) {
    const seen = new Map();
    for (const e of events) if (e.kind === 'note') seen.set(`${e.s}:${e.f}`, { s: e.s, f: e.f, kind: 'deg', tone: e.role || null, label: e.label || String(e.f) });
    return [...seen.values()];
  }

  // ---------- graders for a timed run ----------
  // An adapter turns the input (engine note, frame and onset events, latency already taken off) into
  // graded passes: flush(now) → [{ pass, clean, rough, score, marks: [{ i, t, state, bad }], text, raw }].
  // live(...) results: { i, state } for the note-by-note marks.

  // Notes (sequence, technique slides and bends, piece with a tab part): LessonPlay.NoteGrader.
  function noteAdapter(perf, { t0, bpm, passes = Infinity, strictOctave = true, timingMs, hitRate } = {}) {
    const g = new LP.NoteGrader(perf, { t0, bpm, loop: passes > 1, passes, strictOctave, timingMs, hitRate });
    const toPass = (r) => {
      const marks = r.states.map((st, i) => ({ i, t: perf.events[i].t, state: st, bad: st !== 'hit' }));
      const parts = [`${r.hits}/${r.n} notes`];
      if (r.timing != null) parts.push(`${Math.round(r.timing)} ms off the beat on average`);
      if (r.wrong) parts.push(`${r.wrong} wrong`);
      if (r.bias != null && Math.abs(r.bias) >= 25) parts.push(r.bias > 0 ? 'a little behind' : 'a little ahead');
      return { pass: r.pass, clean: r.clean, rough: r.acc < 0.75, score: Math.max(0, Math.min(1, r.acc)), marks, text: parts.join(' · '), raw: r };
    };
    return {
      grader: g,
      note(midi, t, at) { const l = g.heard(midi, t, at); return l && l.i != null ? { i: l.i, state: l.kind, pass: l.pass } : null; },
      frame(info) { g.frame(info); },
      onset(o) { g.onset(o.t); },
      flush(now) { return g.flush(now).map((x) => toPass(x.result)); },
      final(now) { return g.flush(now + 10).map((x) => toPass(x.result)); },
    };
  }

  // Strums: Rhythm.Grader on the lesson's strum events, judged with the step's window.
  function strumAdapter(perf, { t0, bpm, passes = Infinity, windowName = 'beginner', piece = false } = {}) {
    const R = root.Rhythm;
    const C = root.Course;
    const g = new R.Grader();
    const beat = 60 / bpm;
    let added = 0;
    let next = 0;
    const passLen = perf.beats * beat;
    const addThrough = (now) => {
      while (added < passes && t0 + added * passLen < now + 2 * beat + 0.5) g.addSteps(LP.strumSteps(perf, { t0, bpm, pass: added++ }));
    };
    addThrough(t0);
    const w = C.WINDOWS[windowName];
    const toPass = (p) => {
      const steps = g.passSteps(p);
      const st = R.summarize(steps, g.passExtras(p));
      const j = LP.judgeStrums(st, windowName, { piece });
      const marks = steps.map((s) => {
        const off = s.played ? s.played.off * 1000 : null;
        const state = off == null ? 'miss' : Math.abs(off) <= w.bias ? 'hit' : off < 0 ? 'early' : 'late';
        return { i: s.i, t: s.beat, state, bad: state !== 'hit' };
      });
      const text = `${Math.round(st.hitRate * 100)}% of the strums · ${st.bias >= 0 ? '+' : '−'}${Math.abs(Math.round(st.bias))} ms on average, ±${Math.round(st.spread)} ms${st.extras ? ` · ${st.extras} extra` : ''}`;
      return { pass: p, clean: j.clean, rough: j.rough, score: Math.max(0, Math.min(1, st.score != null ? st.score : st.hitRate)), marks, text, raw: st };
    };
    return {
      grader: g,
      note() { return null; },
      frame() {},
      onset(o) {
        const r = g.onset({ t: o.t, db: o.db });
        if (r.kind !== 'hit') return r.kind === 'extra' && r.step ? { i: null, state: 'extra' } : null;
        const off = r.off * 1000;
        return { i: r.step.i, pass: r.step.pass, state: Math.abs(off) <= w.bias ? 'hit' : off < 0 ? 'early' : 'late' };
      },
      flush(now) {
        addThrough(now);
        const { passes: done } = g.flush(now);
        // The last pass of a finite run has no later pass to close it: close it once its window is over.
        if (passes !== Infinity && next < passes && now > t0 + passes * passLen + 0.25 && !done.includes(passes - 1)) { g.flush(now); done.push(passes - 1); }
        const out = done.filter((p) => p >= next).map(toPass);
        if (done.length) next = Math.max(next, ...done) + 1;
        return out;
      },
      final(now) { return this.flush(now + 10); },
    };
  }

  // ---------- the practice loop ----------
  // A graded, timed step: count in, play along with the click (and the band), grade each pass, move the
  // tempo ladder, and after a pass with mistakes that cluster, loop just those beats 10% slower until
  // they're clean twice, then play the whole thing again (Duke, Simmons & Cash 2009: the best pianists
  // found their errors, slowed down, and fixed them in context).
  //
  // opts: { perf, adapter(perf, { t0, bpm, passes }), tab (LessonTab), ladder (LessonPlay.Ladder),
  //   band, click, chords, drone, passesPerRun (1 for a piece), errorLoop (default true),
  //   onPass(res, info), onState(text) }
  class Practice {
    constructor(ctx, opts) {
      this.ctx = ctx;
      Object.assign(this, { band: false, click: true, chords: null, drone: null, passesPerRun: Infinity, errorLoop: true }, opts);
      this.loop = new LP.ErrorLoop();
      this.running = false;
      this.offs = [];
      this.history = [];
    }
    get sound() { return this.ctx.sound; }
    async start() {
      if (this.running) return;
      await this.sound.ensure();
      this.running = true;
      const lat = () => this.ctx.latency();
      this.offs.push(this.ctx.on('note', (ev) => {
        if (!this.ad) return;
        const live = this.ad.note(ev.midi, (ev.playedAt != null ? ev.playedAt : ev.t) - lat(), ev.t - lat());
        this.showLive(live);
      }));
      this.offs.push(this.ctx.on('frame', (info) => { if (this.ad) this.ad.frame({ ...info, t: info.t - lat() }); }));
      this.offs.push(this.ctx.on('onset', (o) => { if (this.ad) this.showLive(this.ad.onset({ ...o, t: o.t - lat() })); }));
      this.begin(this.perf, this.ladder.bpm, null);
      this.timer = setInterval(() => this.tick(), 50);
      const frame = () => { if (!this.running) return; this.drawHead(); this.raf = requestAnimationFrame(frame); };
      this.raf = requestAnimationFrame(frame);
    }
    // Start a run: the whole performance, or (spot) the beats of an error loop.
    begin(perf, bpm, spot) {
      if (this.run) this.run.stop();
      this.cur = { perf, bpm, spot };
      const passes = spot ? Infinity : this.passesPerRun;
      this.run = this.sound.play(perf, { bpm, part: !!this.ctx.playAlong(), band: this.band, click: this.click, chords: spot ? null : this.chords, drone: this.drone, countIn: perf.meter, passes });
      this.ad = this.adapter(perf, { t0: this.run.t0, bpm, passes });
      // One strum, one attack: the onset detector's dead time from the pattern's fastest strums.
      if (perf.kind === 'strums' && this.ctx.engine.setOnsetParams) this.ctx.engine.setOnsetParams({ refractory: LP.refractory(perf, bpm) });
      if (this.tab) {
        this.tab.clearStates();
        if (spot) this.tab.loop(spot.from, spot.to); else this.tab.loop(null);
      }
      const what = spot ? `Looping beats ${spot.from + 1}–${spot.to} at ${bpm} bpm: clean twice, then the whole thing again.` : `${bpm} bpm${bpm < this.ladder.gate ? ` (the goal is ${this.ladder.gate})` : ''}. Count in, then play.`;
      this.ctx.say('info', spot ? 'Fixing the rough spot' : 'Playing', what);
      if (this.onState) this.onState();
    }
    // Map a slice's event to the full performance's (the tab shows the whole thing).
    full(i) { const p = this.cur.perf; return p.events[i] && p.events[i].src != null ? p.events[i].src : i; }
    showLive(live) {
      if (!live || live.i == null || !this.tab) return;
      if (this.ctx.feedback() !== 'marks') return;
      this.tab.setState(this.full(live.i), live.state === 'extra' ? null : live.state);
    }
    drawHead() {
      if (!this.tab || !this.run) return;
      const c = this.sound.ctx;
      const heard = c.currentTime - (c.outputLatency || c.baseLatency || 0);
      const b = (heard - this.run.t0) / this.run.beat;
      const p = this.cur.perf;
      if (b < 0) { this.tab.playhead(null); return; }
      const inPass = b % p.beats;
      this.tab.playhead((p.from || 0) + inPass);
      // Fresh marks each time through.
      if (this.lastPass != null && Math.floor(b / p.beats) !== this.lastPass && this.ctx.feedback() === 'marks') {
        for (const e of p.events) this.tab.setState(this.full(e.i), null);
      }
      this.lastPass = Math.floor(b / p.beats);
    }
    tick() {
      if (!this.running || !this.ad) return;
      const c = this.sound.ctx;
      const now = c.currentTime - this.ctx.latency();
      for (const res of this.ad.flush(now)) { this.onGraded(res); if (!this.running) return; }
      // A finite run (a piece) is over once its last pass is graded.
      if (this.passesPerRun !== Infinity && !this.cur.spot && this.run.done && now > this.run.t0 + this.passesPerRun * this.cur.perf.beats * this.run.beat + 1) {
        for (const res of this.ad.final(now)) this.onGraded(res);
        if (this.running && !this.cur.spot) this.stop();
      }
    }
    onGraded(res) {
      const spot = this.cur.spot;
      const marks = res.marks.map((m) => ({ ...m, i: this.full(m.i), t: m.t + (this.cur.perf.from || 0) }));
      if (this.tab) {
        if (this.ctx.feedback() === 'marks') marks.forEach((m) => this.tab.setState(m.i, m.state));
      }
      if (spot) {
        const r = this.loop.update(res.clean);
        this.ctx.say(res.clean ? 'ok' : 'warn', res.clean ? `Clean ${this.loop.active ? this.loop.active.clean : 2}/2` : 'Again', res.text);
        if (r !== 'again') {
          this.ctx.say(r === 'done' ? 'ok' : 'info', r === 'done' ? 'Fixed. Now in context' : 'Back to the whole thing', r === 'done' ? 'The whole thing again, at your tempo.' : 'That spot needs a slower tempo: the ladder will get you there.');
          this.begin(this.perf, this.ladder.bpm, null);
        }
        return;
      }
      const bpm = this.cur.bpm;
      const up = this.ladder.update({ clean: res.clean, rough: res.rough });
      this.history.push({ ...res, bpm });
      const info = { bpm, change: up.change, passed: up.passed, ladder: this.ladder.progress() };
      if (this.onPass) this.onPass(res, info);
      this.ctx.report({ passed: this.ladder.passed, score: res.score, bpm, final: up.passed });
      const head = res.clean ? `Clean at ${bpm} bpm` : 'Not clean yet';
      this.ctx.say(res.clean ? 'ok' : res.rough ? 'bad' : 'warn', head, `${res.text}${up.change > 0 ? ` · up to ${this.ladder.bpm} bpm` : up.change < 0 ? ` · down to ${this.ladder.bpm} bpm` : ''}`);
      if (up.passed) { this.ctx.say('ok', 'Step passed', `${res.text}. ${this.ladder.rule.need} clean at ${this.ladder.gate} bpm.`); }
      // The error loop: where did the mistakes cluster?
      if (!res.clean && this.errorLoop) {
        const spotNew = LP.errorSpot(marks, { meter: this.perf.meter, beats: this.perf.beats });
        if (spotNew && spotNew.to - spotNew.from < this.perf.beats) {
          const a = this.loop.start(spotNew, bpm);
          this.begin(LP.slice(this.perf, spotNew.from, spotNew.to), a.bpm, spotNew);
          return;
        }
      }
      // A new tempo starts a new run; a piece (one pass a run) waits for Start at the new tempo.
      if (up.change && this.passesPerRun === Infinity) this.begin(this.perf, this.ladder.bpm, null);
    }
    stop() {
      if (!this.running) return;
      this.running = false;
      clearInterval(this.timer);
      cancelAnimationFrame(this.raf);
      if (this.run) this.run.stop();
      this.offs.forEach((off) => off());
      this.offs = [];
      this.ad = null;
      if (this.tab) { this.tab.playhead(null); this.tab.loop(null); }
      if (this.onState) this.onState();
    }
  }

  // ---------- figures ----------
  // A step's figure, into `el`: { neck: { scale: { id, key, box } } | true (the step's notes) },
  // { tab: true } (the step's notes as tab), { chordbox: 'Em' }. Returns { board, tab } for the runner.
  function figure(el, step, perf, { mirror = false } = {}) {
    const f = step.figure || {};
    const out = {};
    if (f.neck) {
      let dots = [];
      let lo = 0;
      let hi = 12;
      if (f.neck.scale) {
        const sc = f.neck.scale;
        const pos = root.Scales.position(LP.pcOf(sc.key || 'A'), sc.id || 'minPent', sc.box || 1);
        dots = pos.notes.map((n) => ({ s: n.s, f: n.f, kind: 'deg', tone: n.role, label: n.label }));
      } else if (perf && perf.kind === 'notes') dots = neckDots(perf.events);
      else if (f.neck.dots) dots = f.neck.dots.map((d) => ({ kind: 'deg', tone: d.role || null, label: d.label || '', ...d }));
      if (dots.length) {
        const fs = dots.map((d) => d.f);
        lo = Math.max(0, Math.min(...fs) - 2);
        hi = Math.max(lo + 5, Math.max(...fs) + 2);
        if (lo <= 2) lo = 0;
      }
      const wrap = h(`<div class="ls-neck${mirror ? ' mirror' : ''}"><svg></svg></div>`);
      el.appendChild(wrap);
      out.board = new root.Fretboard(wrap.querySelector('svg'), { from: lo, to: Math.min(22, hi) });
      out.board.setDots(dots);
      out.dots = dots;
    }
    if (f.chordbox) el.appendChild(chordBox(f.chordbox, { mirror }));
    if (f.tab && perf) {
      const wrap = h('<div class="ls-tab"><svg></svg></div>');
      el.appendChild(wrap);
      out.tab = new LessonTab(wrap.querySelector('svg'));
      out.tab.render(perf);
    }
    return out;
  }
  // A chord box (chordbox.js, E3, draws the real ones; until it's loaded, a plain one from the open
  // voicings above): strings low E on the left, ○ open, × not played.
  function chordBox(name, { mirror = false } = {}) {
    if (root.ChordBox && root.ChordBox.render) { const d = document.createElement('div'); d.className = 'ls-chordbox'; root.ChordBox.render(d, name, { mirror }); return d; }
    const v = OPEN_VOICINGS[name];
    const wrap = h(`<div class="ls-chordbox${mirror ? ' mirror' : ''}"><div class="ls-chordname">${esc(name)}</div><svg viewBox="0 0 120 140"></svg></div>`);
    const svg = wrap.querySelector('svg');
    const x = (s) => 15 + (6 - s) * 18; // s: 6 (low E) … 1
    for (let s = 1; s <= 6; s++) svgEl('line', { x1: x(s), x2: x(s), y1: 25, y2: 125, class: 'cb-string' }, svg);
    for (let k = 0; k <= 5; k++) svgEl('line', { x1: x(6), x2: x(1), y1: 25 + k * 20, y2: 25 + k * 20, class: k ? 'cb-fret' : 'cb-nut' }, svg);
    if (v) v.forEach((f, i) => {
      const s = 6 - i;
      if (f == null) svgEl('text', { x: x(s), y: 18, 'text-anchor': 'middle', class: 'cb-mark' }, svg).textContent = '×';
      else if (f === 0) svgEl('circle', { cx: x(s), cy: 13, r: 4.5, class: 'cb-open' }, svg);
      else svgEl('circle', { cx: x(s), cy: 25 + (f - 0.5) * 20, r: 7, class: 'cb-dot' }, svg);
    });
    else svgEl('text', { x: 60, y: 80, 'text-anchor': 'middle', class: 'cb-mark' }, svg).textContent = '?';
    return wrap;
  }

  // ---------- small DOM helpers ----------
  function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  const fmtCents = (c) => `${c > 0 ? '+' : c < 0 ? '−' : '±'}${Math.abs(Math.round(c))}¢`;
  const fmtMs = (ms) => `${ms > 0 ? '+' : ms < 0 ? '−' : '±'}${Math.abs(Math.round(ms))} ms`;

  root.LessonSteps = { register, get, chordInfo, voicing, Sound, LessonTab, neckDots, noteAdapter, strumAdapter, Practice, figure, chordBox, h, esc, fmtCents, fmtMs, OPEN_VOICINGS };
})(window);
