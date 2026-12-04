// Every chord shape the beginner course names (curriculum/CURRICULUM.md), with frets, fingers and barres,
// and the notes each one sounds. No DOM: the lesson validator, the chord checker (js/chordcheck.js), the
// chord boxes (js/chordbox.js) and the step runners all read shapes from here, so no lesson types a fret.
//
// A shape is { id, name, kind, frets, fingers, barre, tuning, root, quality, midis, notes, degrees }:
// - frets and fingers run low E string first (index 0 = the 6th string), as js/steps/common.js voicing()
//   reads them. A fret of null is a string not played (×); 0 is open (○). Fingers are 1–4, index to little
//   finger; 0 for an open string; null for a string not played.
// - barre: { fret, from, to } (strings, 6 = low E … 1 = high e) where one finger lies across.
//
// What's here, and where each comes from:
// - Open chords: the frets the cards give (Em 022000, Am x02210, E 022100, G 320003, C x32010, A7 x02020,
//   D7 xx0212, E7 020100, B7 x21202, Am7 x02010, Dm7 xx0211, Em7 022030), and the standard open A, D,
//   Dm, sus2 and sus4 shapes. The chords are RSL Rockschool's technical work, Debut to Grade 3 (Guitar
//   Syllabus Guide 2012–2018, see curriculum/README.md). The fingerings are the common ones; where
//   teachers differ (G, A, Em7) the one here is our choice, and the lesson can say so.
// - Power chords: two notes (root and 5th, RSL Grade 1, F11) and three (root, 5th, octave, RSL Grade 2,
//   R01), with the root on the low E or the A string. "E5" is the open one; any other "X5" takes the root
//   on whichever of the two strings puts it lowest on the neck, so A5 sits at the 5th fret of the low E
//   and D5 at the 5th fret of the A string, as F11 and F13 ask. In drop D the three low strings are one
//   finger across (R11).
// - Barre chords: the E shape (root on the low E) and the A shape (root on the A string), major, minor, 7
//   and m7 (RSL Grade 3, R06), anywhere on the neck. A name with no open shape here (F, Fm, B♭, Bm …)
//   takes whichever of the two puts it lowest.
// - Double stops: two strings, named "ds-<strings>-<fret>[-<fret>]", e.g. "ds-Be-5" (the B and high e
//   strings at the 5th fret) or "ds-GB-7-8" (B06).
//
// Every shape is checked against js/theory.js in test/chordshapes.test.js: every sounding note is a
// chord tone, every chord tone sounds, the root is in the bass, the fingers can reach.
(function (root) {
  'use strict';
  const T = root.Theory || (typeof require !== 'undefined' ? require('./theory.js') : null);
  const mod12 = (n) => ((n % 12) + 12) % 12;
  const STRING_LETTERS = ['E', 'A', 'D', 'G', 'B', 'e']; // index 0 = 6th string

  // Chord qualities: semitones over the root, and their degree labels (for spelling and the boxes' colours).
  const QUALITIES = {
    '': { steps: [0, 4, 7], labels: ['R', '3', '5'], word: 'major' },
    m: { steps: [0, 3, 7], labels: ['R', '♭3', '5'], word: 'minor' },
    7: { steps: [0, 4, 7, 10], labels: ['R', '3', '5', '♭7'], word: 'dominant 7' },
    m7: { steps: [0, 3, 7, 10], labels: ['R', '♭3', '5', '♭7'], word: 'minor 7' },
    maj7: { steps: [0, 4, 7, 11], labels: ['R', '3', '5', '7'], word: 'major 7' },
    5: { steps: [0, 7], labels: ['R', '5'], word: 'power chord' },
    sus2: { steps: [0, 2, 7], labels: ['R', '2', '5'], word: 'sus2' },
    sus4: { steps: [0, 5, 7], labels: ['R', '4', '5'], word: 'sus4' },
  };

  // 'B♭m7' → { root: 'B♭', pc: 10, quality: 'm7' }, or null. Accepts # and b for ♯ and ♭.
  function parse(name) {
    const m = /^([A-G])([#♯b♭]?)(maj7|m7|m|7|5|sus2|sus4)?$/.exec(String(name));
    if (!m) return null;
    const acc = m[2] === '#' ? '♯' : m[2] === 'b' ? '♭' : m[2];
    const rootName = m[1] + acc;
    return { root: rootName, pc: T.pcOf(rootName), quality: m[3] || '' };
  }

  // ---------- the open shapes (low E first) ----------
  // [frets, fingers, barre?]
  const OPEN = {
    Em: [[0, 2, 2, 0, 0, 0], [0, 2, 3, 0, 0, 0]],
    Am: [[null, 0, 2, 2, 1, 0], [null, 0, 2, 3, 1, 0]],
    E: [[0, 2, 2, 1, 0, 0], [0, 2, 3, 1, 0, 0]],
    A: [[null, 0, 2, 2, 2, 0], [null, 0, 1, 2, 3, 0]],
    D: [[null, null, 0, 2, 3, 2], [null, null, 0, 1, 3, 2]],
    G: [[3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3]],
    C: [[null, 3, 2, 0, 1, 0], [null, 3, 2, 0, 1, 0]],
    Dm: [[null, null, 0, 2, 3, 1], [null, null, 0, 2, 3, 1]],
    A7: [[null, 0, 2, 0, 2, 0], [null, 0, 2, 0, 3, 0]],
    D7: [[null, null, 0, 2, 1, 2], [null, null, 0, 2, 1, 3]],
    E7: [[0, 2, 0, 1, 0, 0], [0, 2, 0, 1, 0, 0]],
    B7: [[null, 2, 1, 2, 0, 2], [null, 2, 1, 3, 0, 4]],
    Am7: [[null, 0, 2, 0, 1, 0], [null, 0, 2, 0, 1, 0]],
    Dm7: [[null, null, 0, 2, 1, 1], [null, null, 0, 2, 1, 1], { fret: 1, from: 2, to: 1 }],
    Em7: [[0, 2, 2, 0, 3, 0], [0, 1, 2, 0, 3, 0]],
    Dsus2: [[null, null, 0, 2, 3, 0], [null, null, 0, 1, 3, 0]],
    Dsus4: [[null, null, 0, 2, 3, 3], [null, null, 0, 1, 3, 4]],
    Asus2: [[null, 0, 2, 2, 0, 0], [null, 0, 1, 2, 0, 0]],
    Asus4: [[null, 0, 2, 2, 3, 0], [null, 0, 1, 2, 3, 0]],
  };

  // ---------- movable shapes: offsets from the root fret f ----------
  // [frets as offsets (null: not played), fingers, barre strings [from, to] or null]
  const MOVABLE = {
    E: {
      '': [[0, 2, 2, 1, 0, 0], [1, 3, 4, 2, 1, 1], [6, 1]],
      m: [[0, 2, 2, 0, 0, 0], [1, 3, 4, 1, 1, 1], [6, 1]],
      7: [[0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1], [6, 1]],
      m7: [[0, 2, 0, 0, 0, 0], [1, 3, 1, 1, 1, 1], [6, 1]],
    },
    A: {
      '': [[null, 0, 2, 2, 2, 0], [null, 1, 2, 3, 4, 1], [5, 1]],
      m: [[null, 0, 2, 2, 1, 0], [null, 1, 3, 4, 2, 1], [5, 1]],
      7: [[null, 0, 2, 0, 2, 0], [null, 1, 3, 1, 4, 1], [5, 1]],
      m7: [[null, 0, 2, 0, 1, 0], [null, 1, 3, 1, 2, 1], [5, 1]],
    },
  };
  // Power chords: two or three notes, root on the 6th or 5th string.
  const POWER = {
    6: { 2: [[0, 2, null, null, null, null], [1, 3, null, null, null, null]], 3: [[0, 2, 2, null, null, null], [1, 3, 4, null, null, null]] },
    5: { 2: [[null, 0, 2, null, null, null], [null, 1, 3, null, null, null]], 3: [[null, 0, 2, 2, null, null], [null, 1, 3, 4, null, null]] },
  };

  const TUNING = (id) => T.TUNINGS[id || 'standard'];

  // Fills in the notes a shape sounds: midis (low to high, null for a string not played), note names
  // spelled for the chord (B♭ D F, not A♯ D F), and each string's degree ('R', '3', '♭7' …).
  function finish(sh) {
    const tun = TUNING(sh.tuning);
    sh.midis = sh.frets.map((f, i) => (f == null ? null : tun.open[6 - i] + f));
    if (sh.quality != null && QUALITIES[sh.quality]) {
      const Q = QUALITIES[sh.quality];
      const sp = T.spellSet(sh.pc, Q.steps, Q.labels, false, sh.root);
      const labelOf = {};
      Q.steps.forEach((x, k) => { labelOf[mod12(sh.pc + x)] = Q.labels[k]; });
      sh.notes = sh.midis.map((m) => (m == null ? null : sp.byPc[mod12(m)] || T.noteName(m, sp.flat)));
      sh.degrees = sh.midis.map((m) => (m == null ? null : labelOf[mod12(m)] || null));
      sh.spelled = sp.names;
    } else {
      sh.notes = sh.midis.map((m) => (m == null ? null : T.noteName(m, false)));
      sh.degrees = sh.midis.map(() => null);
    }
    return sh;
  }

  function fromOpen(name) {
    const o = OPEN[name];
    if (!o) return null;
    const p = parse(name);
    return finish({
      id: name, name, kind: p.quality === '5' ? 'power' : 'open', frets: o[0].slice(), fingers: o[1].slice(), barre: o[2] ? { ...o[2] } : null,
      tuning: 'standard', root: p.root, pc: p.pc, quality: p.quality, form: 'open',
    });
  }

  // The fret of the root on a string (6 or 5) at or above `min`, in a tuning.
  const rootFret = (pc, s, tuning, min = 1) => { let f = mod12(pc - TUNING(tuning).open[s]); while (f < min) f += 12; return f; };

  // A barre chord: form 'E' (root on the low E) or 'A' (root on the A string), at the root's fret.
  function barre(name, form, { fret = null } = {}) {
    const p = parse(name);
    if (!p || !MOVABLE[form] || !MOVABLE[form][p.quality]) return null;
    const s = form === 'E' ? 6 : 5;
    const f = fret != null ? fret : rootFret(p.pc, s, 'standard');
    if (mod12(TUNING().open[s] + f - p.pc) !== 0) return null;
    const [off, fing, bar] = MOVABLE[form][p.quality];
    return finish({
      id: `${name}@${form}${f}`, name, kind: 'barre', form, tuning: 'standard', root: p.root, pc: p.pc, quality: p.quality,
      frets: off.map((o) => (o == null ? null : f + o)), fingers: fing.slice(), barre: { fret: f, from: bar[0], to: bar[1] },
    });
  }

  // A power chord: root on string 6 or 5, two or three notes; in drop D, one finger across the low three.
  function power(name, { string = null, notes = 2, tuning = 'standard' } = {}) {
    const p = parse(name);
    if (!p || p.quality !== '5') return null;
    if (tuning === 'dropD') {
      const f = mod12(p.pc - TUNING('dropD').open[6]);
      const frets = notes === 2 ? [f, f, null, null, null, null] : [f, f, f, null, null, null];
      const fingers = frets.map((x) => (x == null ? null : f === 0 ? 0 : 1));
      return finish({ id: `${name}@dropD${f}`, name, kind: 'power', form: 'dropD', tuning, root: p.root, pc: p.pc, quality: '5', frets, fingers, barre: f > 0 ? { fret: f, from: 6, to: notes === 2 ? 5 : 4 } : null });
    }
    // The string: as given, else the open E for E5, else whichever of the low E and A strings puts the
    // root lowest on the neck (above the nut).
    let s = string;
    if (s == null) s = p.pc === 4 ? 6 : rootFret(p.pc, 6, tuning) <= rootFret(p.pc, 5, tuning) ? 6 : 5;
    const f = string == null && p.pc === 4 ? 0 : string == null ? rootFret(p.pc, s, tuning) : mod12(p.pc - TUNING(tuning).open[s]);
    const [off, fing] = POWER[s][notes];
    const frets = off.map((o) => (o == null ? null : f + o));
    // Open: the root is the open string, the fretted notes take fingers 1 (and 2).
    const fingers = f === 0 ? off.map((o, i) => (o == null ? null : o === 0 ? 0 : fing[i] - 2)) : fing.slice();
    return finish({ id: `${name}@${s}:${f}${notes === 3 ? 'x3' : ''}`, name, kind: 'power', form: String(s), tuning, root: p.root, pc: p.pc, quality: '5', frets, fingers, barre: null });
  }

  // Double stops: 'ds-Be-5', 'ds-GB-7-8'.
  function doubleStop(name) {
    const m = /^ds-([EADGBe])([EADGBe])-(\d{1,2})(?:-(\d{1,2}))?$/.exec(String(name));
    if (!m) return null;
    const a = STRING_LETTERS.indexOf(m[1]);
    const b = STRING_LETTERS.indexOf(m[2]);
    if (a < 0 || b < 0 || b <= a) return null;
    const f1 = Number(m[3]);
    const f2 = m[4] != null ? Number(m[4]) : f1;
    if (f1 > 22 || f2 > 22) return null;
    const frets = [null, null, null, null, null, null];
    frets[a] = f1; frets[b] = f2;
    const fingers = frets.map(() => null);
    const lo = Math.min(f1, f2);
    if (f1 === f2) { fingers[a] = f1 ? 1 : 0; fingers[b] = f2 ? 1 : 0; } else { fingers[a] = f1 ? (f1 === lo ? 1 : 2) : 0; fingers[b] = f2 ? (f2 === lo ? 1 : 2) : 0; }
    const sh = { id: name, name, kind: 'doubleStop', form: 'ds', tuning: 'standard', root: null, pc: null, quality: null, frets, fingers, barre: f1 === f2 && f1 > 0 ? { fret: f1, from: 6 - a, to: 6 - b } : null };
    finish(sh);
    return sh;
  }

  // The shape for a name. opts: { form: 'E' | 'A' (barre), fret, string: 6 | 5 (power), notes: 2 | 3
  // (power), tuning: 'dropD' (power) }. Without opts: the open shape if there is one, else the default
  // power chord, else the barre that sits lowest. null if the name isn't a chord we have.
  function get(name, opts = {}) {
    if (typeof name !== 'string') return null;
    if (name.startsWith('ds-')) return doubleStop(name);
    const p = parse(name);
    if (!p) return null;
    const o = opts || {};
    if (p.quality === '5') {
      return power(name, { string: o.string || null, notes: o.notes || 2, tuning: o.tuning || 'standard' });
    }
    if (o.form) return barre(name, o.form, { fret: o.fret != null ? o.fret : null });
    if (OPEN[name]) return fromOpen(name);
    // Spelled the other way (A♯m → B♭m): look for the open one by pitch.
    if (!MOVABLE.E[p.quality]) return null;
    const e = barre(name, 'E');
    const a = barre(name, 'A');
    return a.barre.fret < e.barre.fret ? a : e;
  }
  const has = (name, opts) => !!get(name, opts);

  // The names a lesson can use without options, for the validator and the tests.
  const OPEN_NAMES = Object.keys(OPEN);

  // Every shape a card names (curriculum/CURRICULUM.md), with the options a lesson gives it.
  const COURSE = [
    ...['Em', 'Am', 'E', 'A', 'D', 'G', 'C', 'Dm'].map((n) => [n]),
    ...['A7', 'D7', 'E7', 'B7', 'Am7', 'Dm7', 'Em7'].map((n) => [n]),
    ...['Dsus2', 'Dsus4', 'Asus2', 'Asus4'].map((n) => [n]),
    ['E5'], ['A5'], ['D5'], ['G5'], ['C5'], ['E5', { notes: 3 }], ['A5', { string: 6, notes: 3 }], ['D5', { string: 5, notes: 3 }],
    ['G5', { notes: 3 }], ['C5', { notes: 3 }], ['D5', { tuning: 'dropD', notes: 3 }], ['F5', { tuning: 'dropD', notes: 3 }],
    ['F'], ['Fm'], ['B♭'], ['Bm'], ['A', { form: 'E' }], ['Am', { form: 'E' }], ['C', { form: 'A' }], ['Cm', { form: 'A' }],
    ['A7', { form: 'E' }], ['Am7', { form: 'E' }], ['D7', { form: 'A' }], ['Dm7', { form: 'A' }],
    ['ds-Be-5'], ['ds-Be-8'], ['ds-GB-5'], ['ds-GB-7-8'],
  ];

  // For the lesson validator (Course.setHooks): a chord name, or a step's shape options.
  const valid = (name, opts) => has(name, opts);

  const api = { QUALITIES, STRING_LETTERS, OPEN_NAMES, COURSE, parse, get, has, valid, barre, power, doubleStop };
  root.ChordShapes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
