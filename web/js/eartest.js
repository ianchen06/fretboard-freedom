// The beginner course's ear tests (no DOM; runs in Node for the tests). It makes each test's items, says
// what to play for each one (a score, which js/steps/ear.js turns into sound), and grades the answers.
// The course is planned in curriculum/: CURRICULUM.md (the cards), BUILD-PLAN.md (this package is E4).
//
//   higherLower    two half notes at 85 bpm, heard twice: is the second higher or lower?     (F02)
//   rhythmRecall   hear one bar on the low E string (quarters and halves), play it back       (F03)
//   majorMinor     an open chord, strummed and then picked: major or minor?                   (F08)
//   majorSeven     an open chord: major, or dominant 7?                                       (B03)
//   straightSwung  a phrase of 8ths: straight or swung?                                       (B01)
//   form           the band plays a 12-bar; tap when the IV and the V arrive, or every change (F09, B04)
//
// Sources.
// - The first two are RSL Rockschool's Debut ear tests, as curriculum/README.md quotes the Guitar Syllabus
//   Guide 2012–2018: Melodic Recall plays "two half notes one after the other" at 85 bpm and the candidate
//   says whether the second is higher or lower; Rhythmic Recall plays "a two-bar rhythm … on the
//   lowest-sounding E string" at 80 bpm to play back. The guide itself (cloud.rslawards.com) could not be
//   reached from the session that wrote this module, so these were not re-read here. We keep the 85 bpm
//   half notes; "heard twice" and the one-bar recall at 70 → 80 bpm are the course's cards (F02, F03),
//   not RSL's.
// - Major or minor (F08) and major or 7 (B03) are the cards' own tests. The card for F08 says RSL Grade 1
//   asks for major or minor; that is unconfirmed (the guide wasn't reachable here) and the app doesn't say it.
// - Swing: a swung pair of 8ths is the triplet long-short, the "&" at 2/3 of the beat (2:1). That is the
//   app's definition (js/rhythm.js's shuffle, js/lessonplay.js's SWING), and the contrast this test asks
//   about. Measured swing in jazz varies with tempo (Friberg & Sundström, "Swing ratios and ensemble timing
//   in jazz performance", Music Perception 19(3), 2002), but that paper could not be reached from here, so
//   the test plays the textbook 2:1 at 90 bpm, where the difference is plain (our choice), and cites no
//   figure from it.
// - Tapping the form: a tap counts for a chord change from one beat before the bar to two beats after it.
//   Counting bars lets you tap on time or a little ahead; hearing the change and reacting comes a little
//   after. Both are fine for a beginner (our choice, to tune with real beginners: BUILD-PLAN.md, H2).
// - The answers are balanced (as many of each, in a shuffled order with no long runs), so guessing or
//   always pressing one button can't pass: with two choices, 4 of 5 by guessing happens 19% of the time,
//   6 of 8 14%, 5 of 6 11% (binomial). Each retry draws new items. Feedback comes right after each answer,
//   as in the quiz step (Salmoni, Schmidt & Walter 1984: knowledge of results helps most early on).
(function (root) {
  'use strict';
  const req = (p) => { try { return typeof require !== 'undefined' ? require(p) : null; } catch { return null; } };
  const R = root.Rhythm || req('./rhythm.js');
  const C = root.Course || req('./course.js');
  const mod12 = (n) => ((n % 12) + 12) % 12;
  const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const CHORD_ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']; // as chord names are written in data
  const noteName = (m) => `${NAMES[mod12(m)]}${Math.floor(m / 12) - 1}`;
  const SWING = 2 / 3;

  // ---------- the tests ----------
  // options: the buttons, in order. n: items when the step's pass mark doesn't say.
  const TESTS = {
    higherLower: { name: 'Higher or lower?', options: ['Higher', 'Lower'], keys: ['higher', 'lower'], n: 5, bpm: 85 },
    rhythmRecall: { name: 'Rhythm recall', n: 4, bpm: [70, 80], mic: true },
    majorMinor: { name: 'Major or minor?', options: ['Major', 'Minor'], keys: ['major', 'minor'], n: 8, bpm: 80 },
    majorSeven: { name: 'Major or 7?', options: ['Major', '7'], keys: ['major', 'seven'], n: 6, bpm: 80 },
    straightSwung: { name: 'Straight or swung?', options: ['Straight', 'Swung'], keys: ['straight', 'swung'], n: 6, bpm: 90 },
    form: { name: 'Where are we?', n: 3, bpm: 80 },
  };
  const itemsWanted = (step) => (step.pass && step.pass.of) || step.items || TESTS[step.test].n;

  // ---------- randomness ----------
  // A small seeded generator (xorshift), so a test can be replayed in the tests; the runner seeds it from the clock.
  function rng(seed) { let x = (seed >>> 0) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
  function shuffle(a, r) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  const runLength = (a) => { let best = 0; let cur = 0; a.forEach((x, i) => { cur = i && x === a[i - 1] ? cur + 1 : 1; best = Math.max(best, cur); }); return best; };
  // n answers from `keys`, as even as n allows (an odd one out drawn at random), shuffled until no answer
  // comes more than maxRun times in a row.
  function balanced(keys, n, r, maxRun = 3) {
    const list = [];
    for (let i = 0; i < n; i++) list.push(keys[i % keys.length]);
    if (n % keys.length) { const odd = shuffle(keys, r).slice(0, n % keys.length); list.splice(n - odd.length, odd.length, ...odd); }
    let out = shuffle(list, r);
    for (let tries = 0; runLength(out) > maxRun && tries < 200; tries++) out = shuffle(list, r);
    return out;
  }

  // ---------- scores ----------
  // A score is what to play: { bpm, beats, events: [{ t (beats), kind, ... }] } with kind
  //   note   { midi, d (beats) }                 a plucked note, clean
  //   strum  { chord, dir, d }                   a chord strummed (the runner voices it)
  //   arp    { chord, d }                        the chord's strings picked one by one, an 8th apart
  //   hat    { vol }                             a closed hi-hat
  //   click  { accent }                          the metronome
  // and the answer window for a recall test (answerAt, in beats).

  // Higher or lower: the first note a natural note from E3 to A4; the step from big (a 5th) to small (a
  // whole step) through the test, so it starts with the easy ones (our choice).
  const NATURALS = [52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69];
  const STEPS = [7, 5, 4, 3, 2];
  function higherLower(n, r, bpm) {
    const answers = balanced(['higher', 'lower'], n, r);
    return answers.map((answer, k) => {
      const size = STEPS[Math.min(STEPS.length - 1, Math.floor((k * STEPS.length) / n))];
      const a = NATURALS[Math.floor(r() * NATURALS.length)];
      const b = answer === 'higher' ? a + size : a - size;
      // Two half notes, then the same two again a bar later: heard twice.
      const events = [0, 8].flatMap((at) => [{ t: at, kind: 'note', midi: a, d: 2 }, { t: at + 2, kind: 'note', midi: b, d: 2 }]);
      return {
        test: 'higherLower', answer, notes: [a, b], size,
        score: { bpm, beats: 12, events },
        why: `The second note, ${noteName(b)}, is ${size} frets ${answer} than the first, ${noteName(a)}.`,
      };
    });
  }

  // Rhythm recall: one bar of quarters and halves, played on the open low E (E2), then your turn after a bar
  // of clicks. Four clicks count you in, then the bar; four more, then you play it back with the click.
  const BARS = [[1, 1, 1, 1], [2, 1, 1], [1, 1, 2], [1, 2, 1], [2, 2]];
  function rhythmRecall(n, r, bpms) {
    const [lo, hi] = Array.isArray(bpms) ? bpms : [bpms, bpms];
    // No bar twice in a row, and the plain four quarters only once.
    const order = [];
    let pool = shuffle(BARS.slice(1), r);
    for (let k = 0; k < n; k++) {
      if (!pool.length) pool = shuffle(BARS, r);
      let next = pool.shift();
      if (order.length && order[order.length - 1] === next && pool.length) { pool.push(next); next = pool.shift(); }
      order.push(next);
    }
    return order.map((bar, k) => {
      const bpm = Math.round(n > 1 ? lo + ((hi - lo) * k) / (n - 1) : hi);
      const starts = bar.reduce((acc, d, i) => (acc.push(i ? acc[i - 1] + bar[i - 1] : 0), acc), []);
      const events = [];
      for (let b = 0; b < 4; b++) events.push({ t: b, kind: 'click', accent: b === 0 });
      bar.forEach((d, i) => events.push({ t: 4 + starts[i], kind: 'note', midi: 40, d }));
      for (let b = 8; b < 16; b++) events.push({ t: b, kind: 'click', accent: b % 4 === 0 });
      return {
        test: 'rhythmRecall', bar, starts, bpm,
        score: { bpm, beats: 16, events, answerAt: 12 },
        why: `It was ${bar.map((d) => (d === 2 ? 'a half note' : 'a quarter')).join(', ')}: ${countOf(bar)}.`,
      };
    });
  }
  // "1 2 3 4" with the held beats in brackets: [2, 1, 1] → "1 (2) 3 4".
  function countOf(bar) {
    let b = 1;
    const out = [];
    for (const d of bar) { out.push(String(b)); for (let k = 1; k < d; k++) out.push(`(${b + k})`); b += d; }
    return out.join(' ');
  }

  // The expected attacks of a recall, as Rhythm.Grader steps from t0 (the answer bar's beat 1, in s):
  // a hit on each note, and a tie on each beat a half note holds (an attack there is an extra).
  function recallSteps(item, t0) {
    const beat = 60 / item.bpm;
    const steps = [];
    item.bar.forEach((d, i) => {
      const at = item.starts[i];
      steps.push({ t: t0 + at * beat, hit: true, kind: 'note', grid: 1, sub: 0, bar: 0, pass: 0, i, beat: at, bpm: item.bpm });
      for (let k = 1; k < d; k++) steps.push({ t: t0 + (at + k) * beat, hit: false, kind: 'tie', grid: 1, sub: 0, bar: 0, pass: 0, i: null, beat: at + k, bpm: item.bpm });
    });
    return steps;
  }
  // Grades a recall: onsets ([{ t (s), db }], latency already taken off) against the item, with a course
  // window (Course.WINDOWS; default beginner). Returns { ok, st, marks: [{ i, state }], text }.
  function gradeRecall(item, onsets, t0, windowName = 'beginner') {
    const g = new R.Grader();
    g.addSteps(recallSteps(item, t0));
    const beat = 60 / item.bpm;
    // Attacks from the answer bar only (half a beat either side): the count-in and the example aren't yours.
    for (const o of onsets) if (o.t >= t0 - beat / 2 && o.t < t0 + 4 * beat - beat / 4) g.onset({ t: o.t, db: o.db || 0 });
    g.flush(t0 + 4 * beat + 10);
    const steps = g.passSteps(0);
    const st = R.summarize(steps, g.extras);
    const ok = C.judgeRhythm(st, windowName);
    const w = C.WINDOWS[windowName];
    const marks = steps.filter((s) => s.hit).map((s) => {
      const off = s.played ? s.played.off * 1000 : null;
      return { i: s.i, off, state: off == null ? 'miss' : Math.abs(off) <= w.bias ? 'hit' : off < 0 ? 'early' : 'late' };
    });
    const hits = marks.filter((m) => m.off != null).length;
    const parts = [`${hits} of ${marks.length} notes`];
    if (hits) parts.push(`${st.bias >= 0 ? '+' : '−'}${Math.abs(Math.round(st.bias))} ms on average`);
    if (st.extras) parts.push(`${st.extras} extra (${extraWhy(g.extras)})`);
    return { ok, st, marks, text: parts.join(' · ') };
  }
  const extraWhy = (extras) => (extras.some((e) => e.kind === 'tie') ? 'a half note is one note held for two beats' : 'a note where there wasn’t one');

  // Major or minor: open chords. Each minor chord the learner knows (Em, Am, Dm) and the majors (E, A, D,
  // C, G); a strum, then the strings picked low to high in 8ths: the chord heard twice, two ways.
  const MAJORS = ['E', 'A', 'D', 'C', 'G'];
  const MINORS = ['Em', 'Am', 'Dm'];
  const SEVENS = ['E7', 'A7', 'D7'];
  const SEVEN_MAJORS = ['E', 'A', 'D'];
  function chordScore(chord, bpm) {
    return { bpm, beats: 8, events: [{ t: 0, kind: 'strum', chord, dir: 'down', d: 2 }, { t: 2, kind: 'arp', chord, d: 4 }] };
  }
  function chordItems(test, n, r, bpm) {
    const keys = TESTS[test].keys;
    const answers = balanced(keys, n, r);
    const pools = test === 'majorMinor' ? { major: shuffle(MAJORS, r), minor: shuffle(MINORS, r) } : { major: shuffle(SEVEN_MAJORS, r), seven: shuffle(SEVENS, r) };
    const used = { major: 0, minor: 0, seven: 0 };
    let prev = null;
    return answers.map((answer) => {
      const pool = pools[answer];
      let chord = pool[used[answer]++ % pool.length];
      if (chord === prev) chord = pool[used[answer]++ % pool.length];
      prev = chord;
      const partner = partnerOf(chord, test);
      const why = test === 'majorMinor'
        ? (answer === 'major' ? `${chord} major: bright and settled.` : `${chord}: minor, darker. Its 3rd is a fret lower than in ${partner}.`)
        : (answer === 'major' ? `Plain ${chord} major: it sounds finished, at rest.` : `${chord}: the 7th adds a note that wants to move on. That restless sound is the blues.`);
      return { test, answer, chord, partner, score: chordScore(chord, bpm), why };
    });
  }
  // The same root with the other answer: E ↔ Em in majorMinor, A ↔ A7 in majorSeven (the runner plays both
  // after a wrong answer, so the difference is heard side by side).
  function partnerOf(chord, test = 'majorMinor') {
    const m = /^([A-G][#b♯♭]?)(m|7)?$/.exec(chord);
    if (!m) return null;
    if (m[2]) return m[1];
    return test === 'majorSeven' ? `${m[1]}7` : `${m[1]}m`;
  }

  // Straight or swung: one of three short phrases in A minor pentatonic (original, written for this test),
  // 8ths for two bars, with the hi-hat on the same 8ths.
  const PHRASES = [
    [57, 60, 62, 64, 62, 60, 57, 55],
    [52, 55, 57, 55, 57, 60, 57, 55],
    [64, 62, 60, 57, 60, 57, 55, 57],
  ];
  // The phrase twice through, 8ths straight (swing 0.5) or swung (2/3), after four clicks.
  function swingScore(phrase, swing, bpm) {
    const at = (i) => Math.floor(i / 2) + (i % 2 ? swing : 0);
    const events = [];
    for (let b = 0; b < 4; b++) events.push({ t: b, kind: 'click', accent: b === 0 });
    const notes = [...PHRASES[phrase], ...PHRASES[phrase].slice(0, 7)];
    notes.forEach((m, i) => events.push({ t: 4 + at(i), kind: 'note', midi: m, d: 0.5 }));
    events.push({ t: 4 + at(15), kind: 'note', midi: 57, d: 1 });
    for (let i = 0; i < 16; i++) events.push({ t: 4 + at(i), kind: 'hat', vol: i % 2 ? 0.25 : 0.4 });
    events.sort((a, b) => a.t - b.t);
    return { bpm, beats: 13, events };
  }
  function straightSwung(n, r, bpm) {
    const answers = balanced(['straight', 'swung'], n, r);
    let last = -1;
    return answers.map((answer) => {
      let p = Math.floor(r() * PHRASES.length);
      if (p === last) p = (p + 1) % PHRASES.length;
      last = p;
      const swing = answer === 'swung' ? SWING : 0.5;
      return {
        test: 'straightSwung', answer, phrase: p, swing,
        score: swingScore(p, swing, bpm),
        other: { answer: answer === 'swung' ? 'straight' : 'swung', score: swingScore(p, answer === 'swung' ? 0.5 : SWING, bpm) },
        why: answer === 'swung' ? 'Swung: long-short, long-short. Each "&" comes late, on the "let" of 1-trip-let.' : 'Straight: every 8th the same length, the "&" exactly halfway.',
      };
    });
  }

  // ---------- the form ----------
  // Bars of a 12-bar as degrees. step: { key ('A'), progression ('blues12' | 'quick12'), rounds (3),
  // taps ('IV-V': the first IV and the first V of each round; 'changes': every new chord), sevenths }.
  const FORMS = {
    blues12: ['I', 'I', 'I', 'I', 'IV', 'IV', 'I', 'I', 'V', 'IV', 'I', 'V'],
    quick12: ['I', 'IV', 'I', 'I', 'IV', 'IV', 'I', 'I', 'V', 'IV', 'I', 'V'],
  };
  const DEGREE = { I: 0, IV: 5, V: 7 };
  const TAP_EARLY = 1; // beats before the bar
  const TAP_LATE = 2; // beats after it
  function pcOf(name) {
    const m = /^([A-G])([#♯b♭]?)/.exec(String(name || 'A'));
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
    return mod12(base + (m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0));
  }
  function form(step = {}) {
    const prog = step.progression || 'blues12';
    const degrees = FORMS[prog];
    if (!degrees) throw new Error(`Unknown 12-bar form ${prog}`);
    const keyPc = pcOf(step.key || 'A');
    const rounds = step.rounds || (step.pass && step.pass.of) || TESTS.form.n;
    const name = (deg) => `${CHORD_ROOTS[mod12(keyPc + DEGREE[deg])]}${step.sevenths ? '7' : ''}`;
    const bars = [];
    const targets = [];
    for (let r = 0; r < rounds; r++) {
      const seen = new Set();
      degrees.forEach((deg, b) => {
        const bar = r * 12 + b;
        const prev = bar > 0 ? (bars[bar - 1] || {}).degree : null;
        bars.push({ bar, round: r, degree: deg, chord: name(deg) });
        const isNew = prev != null && prev !== deg;
        const want = (step.taps || 'IV-V') === 'changes' ? isNew : (deg === 'IV' || deg === 'V') && isNew && !seen.has(deg);
        if (want) targets.push({ bar, round: r, degree: deg, chord: name(deg), beat: bar * 4 });
        if (isNew) seen.add(deg);
      });
    }
    return { progression: prog, keyPc, rounds, bars, chords: bars.map((b) => b.chord), targets, meter: 4 };
  }
  // taps: beats from beat 1 of the first bar (the runner converts the tap times). Each target takes the
  // first unused tap from TAP_EARLY beats before its bar to TAP_LATE after; other taps are extras.
  // Returns { hits, extras, score (hits / (targets + extras)), rounds: [{ ok, hits, need, extras }], marks }.
  function gradeTaps(f, taps) {
    const used = new Set();
    const sorted = [...taps].sort((a, b) => a - b);
    const marks = f.targets.map((tg) => {
      const k = sorted.findIndex((x, i) => !used.has(i) && x >= tg.beat - TAP_EARLY && x <= tg.beat + TAP_LATE);
      if (k >= 0) used.add(k);
      return { ...tg, hit: k >= 0, off: k >= 0 ? sorted[k] - tg.beat : null };
    });
    const extras = sorted.filter((_, i) => !used.has(i));
    const roundOf = (beat) => Math.max(0, Math.min(f.rounds - 1, Math.floor((beat + TAP_EARLY) / 48)));
    const rounds = Array.from({ length: f.rounds }, (_, r) => {
      const mine = marks.filter((m) => m.round === r);
      const hits = mine.filter((m) => m.hit).length;
      const ex = extras.filter((x) => roundOf(x) === r).length;
      // A round is right with every change tapped and at most one stray tap (our choice).
      return { ok: hits === mine.length && ex <= 1, hits, need: mine.length, extras: ex };
    });
    const hits = marks.filter((m) => m.hit).length;
    return { hits, extras: extras.length, score: f.targets.length ? hits / (f.targets.length + extras.length) : 1, rounds, marks };
  }

  // ---------- items, answers, the verdict ----------
  // The items for a step: { test, answer?, score, why, … }. seed: a number (the runner uses the clock).
  function items(step, seed = 1) {
    const T = TESTS[step.test];
    if (!T) throw new Error(`Unknown ear test ${step.test}`);
    const r = rng(seed);
    const n = itemsWanted(step);
    const bpm = step.bpm != null ? step.bpm : T.bpm;
    if (step.test === 'higherLower') return higherLower(n, r, Array.isArray(bpm) ? bpm[bpm.length - 1] : bpm);
    if (step.test === 'rhythmRecall') return rhythmRecall(n, r, bpm);
    if (step.test === 'majorMinor' || step.test === 'majorSeven') return chordItems(step.test, n, r, Array.isArray(bpm) ? bpm[0] : bpm);
    if (step.test === 'straightSwung') return straightSwung(n, r, Array.isArray(bpm) ? bpm[0] : bpm);
    return [{ test: 'form', form: form(step), bpm: Array.isArray(bpm) ? bpm[bpm.length - 1] : bpm }];
  }
  // A choice answer (an index into TESTS[test].options) → right or wrong.
  const check = (item, choice) => TESTS[item.test].keys[choice] === item.answer;

  // The step's verdict from its answers ([{ ok }]) or, for the form, its tap grade: pass.score (a share)
  // if the step names one, else pass.correct of pass.of (default: all but one when there are four or more
  // items, our choice when a card gives no mark).
  function verdict(step, answers, tapGrade = null) {
    const p = step.pass || {};
    const n = answers.length;
    const correct = answers.filter((a) => a.ok).length;
    const score = tapGrade ? tapGrade.score : n ? correct / n : 0;
    if (p.score != null) return { passed: score >= p.score, correct, n, need: null, score };
    const need = p.correct || (n >= 4 ? n - 1 : n);
    return { passed: correct >= need, correct, n, need, score };
  }

  const api = { TESTS, SWING, PHRASES, swingScore, FORMS, TAP_EARLY, TAP_LATE, rng, balanced, runLength, items, check, verdict, recallSteps, gradeRecall, form, gradeTaps, partnerOf, noteName, countOf, itemsWanted };
  root.EarTest = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
