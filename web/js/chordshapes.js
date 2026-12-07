// Every chord shape the beginner course names, with its frets, fingers and barre. No DOM.
//
// A shape: { id, name, frets, fingers, barre, root (pc), pcs, quality, kind, rootString, base }.
// frets and fingers run low E string first (index 0 = string 6 … index 5 = string 1, as in a chord box
// read left to right and in "x02210"); null = the string isn't played, 0 = open. barre: { fret, from, to }
// with from/to string numbers (6 … 1). kind: 'open', 'power', 'barre' or 'doubleStop'.
//
// Names. A plain chord name gives the shape the course teaches for it:
// - the open chords on the cards: Em Am E A D G C Dm, E7 A7 D7 B7 G7 C7, Am7 Dm7 Em7, Dsus2 Dsus4 Asus2
//   Asus4 Esus4 (F06–F10, B03, B11, R05);
// - power chords (F11, F13, R01): two notes, root and 5th, the root on the low E string up to the 5th
//   fret (E5 open, F5 … A5), else on the A string (B♭5 … D5 at the 5th fret, as F11 asks);
//   "A5:3" is the three-note shape with the octave on top (R01);
// - any other major, minor, 7 or m7 chord: the E-shape (root on the low E string) or A-shape (root on
//   the A string) barre, whichever sits lower on the neck (R06: F and Fm E-shape at the 1st fret, B♭
//   and Bm A-shape).
// "@6", "@5", "@4" pick the string the root is on: "A5@5" is the open A5 (x02), "A@6" the E-shape barre
// at the 5th fret, "D5@4" the open D5 (xx02).
// Double stops (B06): "ds:5" is the B and high e strings at the 5th fret, "ds:7-5" B at 7, high e at 5.
//
// Fingers: 1 index … 4 little finger, as in the decks and the style guide. The open-chord fingerings
// are the usual ones in beginner methods (the RSL Debut and Grade 1 shapes, CURRICULUM.md F06–F10);
// where methods differ (G: 2-1-3 or 3-2-4; Em7: 020000 or 022030) the card's spelling is used, or the
// one with fewer fingers. The tests (web/test/chordshapes.test.js) spell every shape with theory.js:
// every sounding note is a chord tone, every chord tone is there (a power chord: root and 5th), the
// root is the lowest note, and the hand can reach it (fretted notes within four frets, one finger per
// fret unless it's a barre, fingers in order across the frets).
(function (root) {
  'use strict';
  const T = root.Theory || (typeof require !== 'undefined' ? require('./theory.js') : null);
  const mod12 = (n) => ((n % 12) + 12) % 12;
  const STD = T.TUNINGS.standard.open;
  const OPEN_MIDI = [6, 5, 4, 3, 2, 1].map((s) => STD[s]); // low E first: 40 45 50 55 59 64

  // Chord qualities, as semitones over the root.
  const QUALITIES = {
    '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
    sus2: [0, 2, 7], sus4: [0, 5, 7], 5: [0, 7],
  };
  const QUALITY_NAME = { '': 'major', m: 'minor', 7: 'dominant 7', m7: 'minor 7', maj7: 'major 7', sus2: 'sus2', sus4: 'sus4', 5: 'power chord' };

  // Open shapes: frets (low E first), fingers, barre.
  const X = null;
  const OPEN = {
    Em: [[0, 2, 2, 0, 0, 0], [0, 2, 3, 0, 0, 0]],
    Am: [[X, 0, 2, 2, 1, 0], [X, 0, 2, 3, 1, 0]],
    E: [[0, 2, 2, 1, 0, 0], [0, 2, 3, 1, 0, 0]],
    A: [[X, 0, 2, 2, 2, 0], [X, 0, 1, 2, 3, 0]],
    D: [[X, X, 0, 2, 3, 2], [X, X, 0, 1, 3, 2]],
    G: [[3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3]],
    C: [[X, 3, 2, 0, 1, 0], [X, 3, 2, 0, 1, 0]],
    Dm: [[X, X, 0, 2, 3, 1], [X, X, 0, 2, 3, 1]],
    E7: [[0, 2, 0, 1, 0, 0], [0, 2, 0, 1, 0, 0]],
    A7: [[X, 0, 2, 0, 2, 0], [X, 0, 2, 0, 3, 0]],
    D7: [[X, X, 0, 2, 1, 2], [X, X, 0, 2, 1, 3]],
    B7: [[X, 2, 1, 2, 0, 2], [X, 2, 1, 3, 0, 4]],
    G7: [[3, 2, 0, 0, 0, 1], [3, 2, 0, 0, 0, 1]],
    C7: [[X, 3, 2, 3, 1, 0], [X, 3, 2, 4, 1, 0]],
    Am7: [[X, 0, 2, 0, 1, 0], [X, 0, 2, 0, 1, 0]],
    Dm7: [[X, X, 0, 2, 1, 1], [X, X, 0, 2, 1, 1], { fret: 1, from: 2, to: 1 }],
    Em7: [[0, 2, 0, 0, 0, 0], [0, 2, 0, 0, 0, 0]],
    Dsus2: [[X, X, 0, 2, 3, 0], [X, X, 0, 1, 3, 0]],
    Dsus4: [[X, X, 0, 2, 3, 3], [X, X, 0, 1, 3, 4]],
    Asus2: [[X, 0, 2, 2, 0, 0], [X, 0, 1, 2, 0, 0]],
    Asus4: [[X, 0, 2, 2, 3, 0], [X, 0, 1, 2, 3, 0]],
    Esus4: [[0, 2, 2, 2, 0, 0], [0, 2, 3, 4, 0, 0]],
  };

  // Moveable shapes, as fret offsets from the root's fret r on the root string (null: not played) and
  // fingers. E-shape: root on the low E string; A-shape: root on the A string. The barre covers the
  // strings from the root string up.
  const BARRE = {
    6: {
      '': [[0, 2, 2, 1, 0, 0], [1, 3, 4, 2, 1, 1]],
      m: [[0, 2, 2, 0, 0, 0], [1, 3, 4, 1, 1, 1]],
      7: [[0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1]],
      m7: [[0, 2, 0, 0, 0, 0], [1, 3, 1, 1, 1, 1]],
    },
    5: {
      '': [[X, 0, 2, 2, 2, 0], [X, 1, 2, 3, 4, 1]],
      m: [[X, 0, 2, 2, 1, 0], [X, 1, 3, 4, 2, 1]],
      7: [[X, 0, 2, 0, 2, 0], [X, 1, 3, 1, 4, 1]],
      m7: [[X, 0, 2, 0, 1, 0], [X, 1, 3, 1, 2, 1]],
    },
  };
  // Power chords from the root string: two notes (root, 5th) or three (with the octave).
  const POWER = { 2: [[0, 2], [1, 3]], 3: [[0, 2, 2], [1, 3, 4]] };

  const NAME_RE = /^([A-G])([#♯b♭]?)(maj7|m7|m|7|5|sus2|sus4)?(?:@([456]))?(?::(3))?$/;
  const DS_RE = /^ds:(\d{1,2})(?:-(\d{1,2}))?$/;
  const fix = (acc) => (acc === '#' ? '♯' : acc === 'b' ? '♭' : acc);

  const cache = new Map();

  function build(id) {
    const ds = DS_RE.exec(id);
    if (ds) {
      const fb = Number(ds[1]);
      const fe = ds[2] == null ? fb : Number(ds[2]);
      if (fb > 17 || fe > 17 || Math.abs(fb - fe) > 3) return null;
      const frets = [X, X, X, X, fb, fe];
      const lo = Math.min(fb, fe);
      const fingers = fb === fe ? [X, X, X, X, fb ? 1 : 0, fe ? 1 : 0] : [X, X, X, X, fb ? 1 + fb - lo : 0, fe ? 1 + fe - lo : 0];
      const barre = fb === fe && fb > 0 ? { fret: fb, from: 2, to: 1 } : null;
      const midis = [OPEN_MIDI[4] + fb, OPEN_MIDI[5] + fe];
      return finish({ id, name: `${T.midiLabel(midis[0]).replace(/\d+$/, '')}+${T.midiLabel(midis[1]).replace(/\d+$/, '')}`, frets, fingers, barre, root: mod12(midis[0]), quality: 'dyad', kind: 'doubleStop', rootString: 2, pcs: [...new Set(midis.map(mod12))] });
    }
    const m = NAME_RE.exec(id);
    if (!m) return null;
    const letter = m[1] + fix(m[2]);
    const q = m[3] || '';
    const want = m[4] ? Number(m[4]) : null;
    const notes = m[5] ? 3 : 2;
    if (m[5] && q !== '5') return null; // ":3" is for power chords
    const rootPc = T.pcOf(letter);
    const name = letter + q;
    const pcs = QUALITIES[q].map((x) => mod12(rootPc + x));

    // The open shape, if the course has one and it fits the root string asked for.
    const open = OPEN[name];
    if (open && !(want && rootStringOf(open[0]) !== want) && q !== '5') {
      return finish({ id, name, frets: open[0], fingers: open[1], barre: open[2] || null, root: rootPc, quality: q, kind: 'open', rootString: rootStringOf(open[0]), pcs });
    }
    if (q === '5') {
      // Root string: as asked; else the low E up to the 5th fret (open E5 included), else the A string.
      const fretOn = (s) => mod12(rootPc - STD[s]);
      let s = want;
      if (!s) s = fretOn(6) <= 5 ? 6 : 5;
      const r = fretOn(s);
      if (s === 4 && notes === 3) return null; // the octave would be on the B string, a fret further: another shape
      const [off, fing] = POWER[notes];
      const frets = [X, X, X, X, X, X];
      const fingers = [X, X, X, X, X, X];
      const i0 = 6 - s;
      // Fretted: fingers 1 and 3 (and 4 on the octave). Open root: fingers 1 and 2 on the fretted notes.
      off.forEach((o, k) => { frets[i0 + k] = r + o; fingers[i0 + k] = r === 0 ? k : fing[k]; });
      return finish({ id, name, frets, fingers, barre: null, root: rootPc, quality: q, kind: 'power', rootString: s, pcs, notes });
    }
    if (!BARRE[6][q]) return null; // sus and maj7 come only as the open shapes above
    // Barre: the root string as asked, else the lower of the E-shape and the A-shape (fret ≥ 1).
    const fretAt = (s) => { const f = mod12(rootPc - STD[s]); return f === 0 ? 12 : f; };
    const s = want === 6 || want === 5 ? want : want ? null : fretAt(6) <= fretAt(5) ? 6 : 5;
    if (!s) return null;
    const r = fretAt(s);
    const [off, fing] = BARRE[s][q];
    const frets = off.map((o) => (o == null ? X : r + o));
    return finish({ id, name, frets, fingers: fing.slice(), barre: { fret: r, from: s, to: 1 }, root: rootPc, quality: q, kind: 'barre', rootString: s, pcs });
  }

  function rootStringOf(frets) {
    for (let i = 0; i < 6; i++) if (frets[i] != null) return 6 - i;
    return null;
  }

  function finish(sh) {
    const played = sh.frets.map((f) => f != null);
    sh.strings = [6, 5, 4, 3, 2, 1].filter((s, i) => played[i]);
    sh.muted = [6, 5, 4, 3, 2, 1].filter((s, i) => !played[i]);
    const fretted = sh.frets.filter((f) => f != null && f > 0);
    sh.base = fretted.length ? Math.min(...fretted) : 0;
    sh.top = fretted.length ? Math.max(...fretted) : 0;
    sh.qualityName = QUALITY_NAME[sh.quality] || 'double stop';
    return Object.freeze(sh);
  }

  // The shape for a name, or null if the course has none.
  function get(id) {
    const key = String(id).trim();
    if (!cache.has(key)) cache.set(key, build(key));
    return cache.get(key);
  }
  const has = (id) => !!get(id);

  // MIDI per string, { s: midi } for the strings that sound (tuning: theory.js's, standard by default).
  function notes(id, tuning = T.TUNINGS.standard) {
    const sh = typeof id === 'string' ? get(id) : id;
    if (!sh) return null;
    const out = {};
    sh.frets.forEach((f, i) => { if (f != null) out[6 - i] = tuning.open[6 - i] + f; });
    return out;
  }
  // The sounding notes low to high, as MIDI.
  const midis = (id, tuning) => { const n = notes(id, tuning); return n ? Object.keys(n).map(Number).sort((a, b) => b - a).map((s) => n[s]) : null; };

  // The role of a sounding string's note in the chord, for the decks' colours: root, third, fifth,
  // seventh or other (a sus note, a 9th).
  function roleOf(sh, midi) {
    const iv = mod12(midi - sh.root);
    if (iv === 0) return 'root';
    if (iv === 3 || iv === 4) return 'third';
    if (iv === 7) return 'fifth';
    if (iv === 10 || iv === 11) return 'seventh';
    return 'other';
  }

  // The shapes the course names, for the tests and a chord list.
  const COURSE = [...Object.keys(OPEN), 'E5', 'F5', 'G5', 'A5', 'B♭5', 'B5', 'C5', 'D5', 'A5@5', 'D5@4', 'E5:3', 'G5:3', 'A5:3', 'C5:3', 'D5:3',
    'F', 'Fm', 'B♭', 'Bm', 'B', 'C♯m', 'F♯m', 'Gm', 'Cm', 'A@6', 'Am@6', 'G@6', 'D@5', 'ds:5', 'ds:8', 'ds:7-5', 'ds:10-8'];

  const api = { get, has, notes, midis, roleOf, QUALITIES, OPEN_MIDI, COURSE };
  root.ChordShapes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
