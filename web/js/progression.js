// Chords to follow on the Looper (no DOM): a progression you read off the screen while you record
// it, then solo over. Parsing (letter names "Am | F | C | G" or 簡譜 degrees "6m | 4 | 1 | 5"),
// where each chord falls in the bar, which chord is sounding at a beat, the key the chords are in,
// and what to aim for over each chord.
//
// Sources.
// - What to play over a chord: Impro-Visor (Keller et al., Harvey Mudd College; "Impro-Visor: An
//   Interactive Tool for Learning Improvisation through Composition", and its source at
//   github.com/Impro-Visor/Impro-Visor). We read its chord vocabulary, vocab/My.voc. For every chord it
//   lists the chord tones (spell), color tones, approach tones, a priority (for C7: B♭ E G C, the 7th and
//   3rd first) and scales, best first. Its advice sorts each note into chord, color, approach or other
//   tones. We take two ideas from it: chord tones first, with the 3rd and 7th (the guide tones) ahead
//   of the root and 5th; and the scale for a chord inside the key is that key's mode on the chord's
//   root. My.voc lists major and Lydian for a major triad, Dorian, Aeolian and Phrygian for a minor
//   one, Mixolydian for a 7th and Locrian for m7♭5: the seven modes of a major key, each over its own
//   diatonic chord. This is chord-scale theory (Nettles & Graf, "The Chord Scale Theory & Jazz Harmony",
//   Advance Music 1997; we went by the theory as Impro-Visor encodes it, not the book itself).
// - A chord from outside the key: the key's notes with the ones the chord changes (SongTheory.alterations,
//   the same rule the Song writing page's melodies use). Over E in A minor that gives G♯: E Phrygian
//   dominant, the 5th mode of A harmonic minor, which My.voc lists for E7 via "A harmonic minor". Over
//   Fm in C it gives A♭: C harmonic major from F, and My.voc lists "G harmonic major" for Cm, the same
//   relation.
// - The key of the chords: the Krumhansl–Schmuckler key finding the Looper already uses (js/looper.js),
//   fed a profile of the chords' notes weighted by how long each sounds, instead of the audio's.
//   Checked against the 691 POP909 songs in js/chorddata.js, which are labeled major or minor (see
//   test/progression.test.js for the score and the variants we compared).
// - Showing the changes: like a lead sheet (bars of chord symbols), with the chord now and the next one
//   with a countdown, the "show it before you hear it" idea of JamPilot (sourceforge.net/projects/jampilot).
(function (root) {
  'use strict';
  const ST = root.SongTheory || (typeof require !== 'undefined' ? require('./songtheory.js') : null);
  const LP = root.Looper || (typeof require !== 'undefined' ? require('./looper.js') : null);
  const mod12 = (n) => ((n % 12) + 12) % 12;

  // Progressions to start from: the Song writing page's, plus blues and rock staples.
  const EXTRA = [
    { id: 'blues12', name: '12-bar blues', bars: '17 | 17 | 17 | 17 | 47 | 47 | 17 | 17 | 57 | 47 | 17 | 57', key: 0,
      desc: 'Three dominant 7th chords, 12 bars. Try the minor pentatonic over all of it, then aim for each chord’s 3rd.' },
    { id: 'quickBlues', name: '12-bar blues, quick change', bars: '17 | 47 | 17 | 17 | 47 | 47 | 17 | 17 | 57 | 47 | 17 | 57', key: 0,
      desc: 'Bar 2 goes to the IV chord and back.' },
    { id: 'minorBlues', name: 'Minor blues', bars: '6m7 | 6m7 | 6m7 | 6m7 | 2m7 | 2m7 | 6m7 | 6m7 | 47 | 37 | 6m7 | 37', key: 0,
      desc: 'i, iv, then ♭VI7 to V7. The minor pentatonic works throughout; over the V7, its major 3rd is the note to land on.' },
    { id: 'twoFive', name: 'ii–V–I', bars: '2m7 | 57 | 1maj7 | 1maj7', key: 0,
      desc: 'The jazz cadence. Over each chord, aim for its 3rd and 7th: they move by a half step into the next chord.' },
    { id: 'andalusian', name: 'Andalusian cadence', bars: '6m | 5 | 4 | 3', key: 0,
      desc: 'Four chords walking down to a major chord on the 5th of the minor key: flamenco and surf rock.' },
    { id: 'rockFour', name: 'I–♭VII–IV rock', bars: '1 | ♭7 | 4 | 4', key: 0,
      desc: 'The ♭VII gives it a classic-rock swagger; Mixolydian fits.' },
  ];
  const PRESETS = [
    ...EXTRA.slice(0, 3),
    ...(ST ? ST.PROGRESSIONS.map((p) => ({ id: p.id, name: `${p.name} (${p.zh})`, bars: p.bars, key: 0, desc: p.desc })) : []),
    ...EXTRA.slice(3),
  ];
  const presetById = (id) => PRESETS.find((p) => p.id === id) || null;

  // ---------- parsing ----------
  // Letter-name chords, read in a key and turned into degrees: 'Am' in C → '6m', 'B♭' → '♭7', 'G/B' → '5/7'.
  const LETTER = /^([A-Ga-g])([#♯b♭]?)(maj7|M7|m7b5|m7♭5|ø|madd9|m\(add9\)|m7|min|m|7|sus4|sus2|sus|add9|5|dim|°|o)?(?:\/([A-Ga-g])([#♯b♭]?))?$/;
  const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const QMAP = { M7: 'maj7', 'm7♭5': 'm7b5', ø: 'm7b5', 'm(add9)': 'madd9', min: 'm', sus: 'sus4', '°': 'dim', o: 'dim' };
  // Semitones above the key's tonic → degree and accidental, as Mandopop and rock write them (♭3, ♭6, ♭7, ♯4).
  const SEMI_DEG = [[1, 0], [2, -1], [2, 0], [3, -1], [3, 0], [4, 0], [4, 1], [5, 0], [6, -1], [6, 0], [7, -1], [7, 0]];
  const acc = (a) => (a === '#' || a === '♯' ? 1 : a === 'b' || a === '♭' ? -1 : 0);
  const accStr = (a) => (a < 0 ? '♭' : a > 0 ? '♯' : '');
  function letterToDegree(tok, keyPc) {
    const m = tok.match(LETTER);
    if (!m) return null;
    const pc = mod12(LETTER_PC[m[1].toUpperCase()] + acc(m[2]));
    const [d, a] = SEMI_DEG[mod12(pc - keyPc)];
    const q = QMAP[m[3]] || m[3] || '';
    let bass = '';
    if (m[4]) {
      const [bd, ba] = SEMI_DEG[mod12(LETTER_PC[m[4].toUpperCase()] + acc(m[5]) - keyPc)];
      bass = `/${accStr(ba)}${bd}`;
    }
    return `${accStr(a)}${d}${q}${bass}`;
  }
  // One chord token: a degree ('6m', '♭7', '5/7') or a letter name; → a degree symbol, or null.
  function chordToken(tok, keyPc) {
    const t = tok.trim();
    if (/^[♭b♯#]?[1-7]/.test(t)) return ST.parseChord(t) ? ST.chordSym(ST.parseChord(t)) : null;
    const d = letterToDegree(t, keyPc);
    return d && ST.parseChord(d) ? ST.chordSym(ST.parseChord(d)) : null;
  }
  // Text → { bars: [['6m'], ['4', '5']], bad: ['Xq'], crowded: [bar numbers with 3+ chords] }.
  // Bars are split by '|'; with no '|', every chord is a bar of its own. A bar holds one or two chords.
  function parse(text, keyPc = 0) {
    const s = String(text || '').trim();
    const out = { bars: [], bad: [], crowded: [] };
    if (!s) return out;
    const raw = s.includes('|')
      ? s.split('|').map((b) => b.trim().split(/[\s,]+/).filter(Boolean)).filter((b) => b.length)
      : s.split(/[\s,]+/).filter(Boolean).map((c) => [c]);
    raw.forEach((b, i) => {
      if (b.length > 2) out.crowded.push(i + 1);
      const syms = b.slice(0, 2).map((c) => {
        const d = chordToken(c, keyPc);
        if (!d) out.bad.push(c);
        return d;
      }).filter(Boolean);
      if (syms.length) out.bars.push(syms);
    });
    return out;
  }
  // Bars → text in letter names (for the editable field): 'Am | F | C | G'.
  const toText = (bars, keyPc) => bars.map((b) => b.map((c) => ST.chordName(c, keyPc)).join(' ')).join(' | ');

  // ---------- time ----------
  // Where each chord falls: [{ bar, beat (its first beat in the bar), len (beats), sym, i }]. Two chords in
  // a bar split it in half; in an odd meter the first one is longer (3/4: 2 + 1, 5/4: 3 + 2).
  function slots(bars, beats = 4) {
    const out = [];
    bars.forEach((b, bar) => {
      if (b.length === 1) out.push({ bar, beat: 0, len: beats, sym: b[0] });
      else {
        const h = Math.ceil(beats / 2);
        out.push({ bar, beat: 0, len: h, sym: b[0] }, { bar, beat: h, len: beats - h, sym: b[1] });
      }
    });
    out.forEach((s, i) => { s.i = i; s.at = s.bar * beats + s.beat; });
    return out;
  }
  // The chord at beat k of the music (0 = the downbeat of bar 1; it wraps round the progression):
  // { slot, next (slot), change (the next slot with another chord, or null), toChange (beats until it,
  // counting this one), bar, beatInBar, beatsLeft (beats left in this slot), pass }.
  function at(bars, beats, k) {
    const sl = slots(bars, beats);
    if (!sl.length) return null;
    const total = bars.length * beats;
    const kk = ((Math.floor(k) % total) + total) % total;
    let i = sl.length - 1;
    while (i > 0 && sl[i].at > kk) i--;
    const slot = sl[i];
    const next = sl[(i + 1) % sl.length];
    // The next change of chord: a chord held over several bars (the minor blues' first four) counts down
    // to the chord after it.
    let change = next;
    let toChange = slot.at + slot.len - kk;
    for (let j = 1; j < sl.length && change.sym === slot.sym; j++) {
      toChange += change.len;
      change = sl[(i + 1 + j) % sl.length];
    }
    if (change.sym === slot.sym) { change = null; toChange = null; } // one chord all the way
    return { slot, next, change, toChange, bar: Math.floor(kk / beats), beatInBar: kk % beats, beatsLeft: slot.at + slot.len - kk, pass: Math.floor(Math.floor(k) / total) };
  }

  // ---------- the key ----------
  // A profile of the chords' notes: each chord tone counts for the beats it sounds, the bass (the root,
  // or a slash chord's bass) once more. keyPc is the major key the degrees are written in.
  function profile(bars, keyPc = 0, beats = 4) {
    const pcp = new Array(12).fill(0);
    for (const s of slots(bars, beats)) {
      const c = ST.chordInfo(s.sym, keyPc);
      if (!c) continue;
      for (const pc of new Set(c.pcs)) pcp[pc] += s.len;
      pcp[c.bassPc] += s.len;
    }
    const sum = pcp.reduce((a, b) => a + b, 0) || 1;
    return pcp.map((v) => v / sum);
  }
  // The key of a progression written in the major key keyPc: that key or its relative minor, best first
  // ([{ tonic, mode, r }], js/looper.js findKey over the chords' profile), with the first chord's bass as
  // the tie-break between them (a progression usually starts at home). Only those two: the degrees
  // already say which major key's notes they use. On the POP909 songs this is right 94.5% of the time
  // (a verse alone 91%, a chorus 82%), where the best of all 24 keys was right 88% (77%, 63%).
  function keyOf(bars, keyPc = 0, beats = 4) {
    if (!bars.length) return [];
    const first = ST.chordInfo(bars[0][0], keyPc);
    const rel = mod12(keyPc + 9);
    return LP.findKey(profile(bars, keyPc, beats), first ? first.bassPc : null)
      .filter((k) => (k.mode === 'major' && k.tonic === mod12(keyPc)) || (k.mode === 'minor' && k.tonic === rel));
  }
  // The major key to write letter-name chords in: the best of all 24 keys for their notes (its relative
  // major for a minor key). 'Am F C G' → 0 (C), 'Em C G D' → 7 (G), 'A D E' → 9 (A).
  function guessKey(text) {
    const { bars } = parse(text, 0);
    if (!bars.length) return null;
    const first = ST.chordInfo(bars[0][0], 0);
    const k = LP.findKey(profile(bars, 0), first ? first.bassPc : null)[0];
    return k.mode === 'major' ? k.tonic : mod12(k.tonic + 3);
  }
  // Does the text use letter names (so the key comes from the chords)?
  const usesLetters = (text) => /(^|[\s|,])[A-Ga-g]/.test(String(text || ''));

  // ---------- what to aim for over a chord ----------
  // The modes we can name, as steps above the chord's root.
  const MODES = [
    ['Ionian (major)', [0, 2, 4, 5, 7, 9, 11]], ['Dorian', [0, 2, 3, 5, 7, 9, 10]], ['Phrygian', [0, 1, 3, 5, 7, 8, 10]],
    ['Lydian', [0, 2, 4, 6, 7, 9, 11]], ['Mixolydian', [0, 2, 4, 5, 7, 9, 10]], ['Aeolian (natural minor)', [0, 2, 3, 5, 7, 8, 10]],
    ['Locrian', [0, 1, 3, 5, 6, 8, 10]], ['Harmonic minor', [0, 2, 3, 5, 7, 8, 11]], ['Phrygian dominant', [0, 1, 4, 5, 7, 8, 10]],
    ['Harmonic major', [0, 2, 4, 5, 7, 8, 11]], ['Lydian dominant', [0, 2, 4, 6, 7, 9, 10]], ['Mixolydian ♭6', [0, 2, 4, 5, 7, 8, 10]],
    ['Melodic minor', [0, 2, 3, 5, 7, 9, 11]], ['Dorian ♭2', [0, 1, 3, 5, 7, 9, 10]], ['Lydian ♯2', [0, 3, 4, 6, 7, 9, 11]],
  ];
  const MAJOR = [0, 2, 4, 5, 7, 9, 11];
  // A chord tone's name and role: R, 3, ♭3, 5, ♭5, 7, ♭7, 4 and 2 (sus), 9 (add9).
  const TONE = {
    0: ['R', 'root'], 3: ['♭3', 'third'], 4: ['3', 'third'], 6: ['♭5', 'fifth'], 7: ['5', 'fifth'],
    10: ['♭7', 'seventh'], 11: ['7', 'seventh'], 5: ['4', 'third'], 2: ['2', 'third'], 14: ['9', 'flavor'],
  };
  // Everything to play over one chord, in the key the degrees are written in (keyPc = the major tonic).
  // next: the chord after it, to tell a secondary dominant (one that resolves a 5th down) from a
  // dominant 7th that is simply the sound, as in a blues.
  // → { name, rootPc, tones: [{ pc, iv, label, role }], guideFirst (3rd and 7th first), scale: [pcs],
  //     scaleName, why, inKey }.
  // The scale, in order: a chord in the key takes the key's mode on its root. A chord outside it takes
  // the key's notes with the chord's own changes (SongTheory.alterations) when that is still a mode of a
  // major scale (♭VII in a major key: Mixolydian notes, B♭ Lydian), else: a dominant 7th that resolves a
  // 5th down keeps those changed notes (E7 → Am: E Phrygian dominant), one that doesn't takes
  // Mixolydian (Impro-Visor's first scale for a 7th chord); a chord the parallel minor key has is
  // borrowed from it and takes its mode (Fm in C: F Dorian, A♭: A♭ Lydian); anything else, the key's
  // notes with the chord's changes.
  function guide(sym, keyPc = 0, next = null) {
    const c = ST.chordInfo(sym, keyPc);
    if (!c) return null;
    const tones = c.intervals.map((iv) => {
      const t = iv === 14 ? TONE[14] : TONE[iv] || [String(iv), 'flavor'];
      return { pc: mod12(c.rootPc + iv), iv, label: t[0], role: t[1] };
    });
    const ORDER = { third: 0, seventh: 1, root: 2, fifth: 3, flavor: 4 };
    const guideFirst = tones.slice().sort((a, b) => ORDER[a.role] - ORDER[b.role]);
    const pcsOf = (steps, from) => steps.map((st) => mod12(from + st));
    const has = (set) => tones.every((t) => set.includes(t.pc));
    const keyName = ST.keyName(keyPc);
    const alt = ST.alterations(sym);
    const changed = pcsOf(MAJOR.map((st) => (alt[st] != null ? alt[st] : st)), keyPc);
    const church = (set) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].some((t) => pcsOf(MAJOR, t).every((pc) => set.includes(pc)));
    const parallel = pcsOf([0, 2, 3, 5, 7, 8, 10], keyPc);
    const n = next ? ST.chordInfo(next, keyPc) : null;
    let scale;
    let why;
    if (!Object.keys(alt).length && has(pcsOf(MAJOR, keyPc))) {
      scale = pcsOf(MAJOR, keyPc);
      why = `the key’s own notes`;
    } else if (has(changed) && church(changed)) {
      scale = changed;
      why = `the key’s notes with ${changedText(changed, keyPc)}`;
    } else if (c.q === '7' && !(n && n.rootPc === mod12(c.rootPc + 5)) ) {
      scale = pcsOf([0, 2, 4, 5, 7, 9, 10], c.rootPc);
      why = 'a dominant 7th as the sound itself, as in a blues';
    } else if (c.q !== '7' && has(parallel)) {
      scale = parallel;
      why = `borrowed from ${keyName} minor: its notes`;
    } else {
      scale = changed;
      why = `the key’s notes with ${changedText(changed, keyPc)}`;
      if (c.q === '7' && n) why += `, leading to ${ST.chordName(next, keyPc)}`;
    }
    for (const t of tones) if (!scale.includes(t.pc)) scale.push(t.pc); // never leave out a chord tone
    const steps = scale.map((pc) => mod12(pc - c.rootPc)).sort((a, b) => a - b);
    const named = MODES.find(([, m]) => m.length === steps.length && m.every((x, i) => x === steps[i]));
    const inKey = scale.every((pc) => pcsOf(MAJOR, keyPc).includes(pc));
    return {
      sym, name: ST.chordName(sym, keyPc), rootPc: c.rootPc, bassPc: c.bassPc, minor: c.minor,
      tones, guideFirst, scale, scaleName: named ? named[0] : null, why, inKey,
    };
  }
  // 'G♯', 'B♭ and E♭': the notes of a scale that aren't in the major key.
  function changedText(scale, keyPc) {
    const key = MAJOR.map((st) => mod12(keyPc + st));
    const flat = ST.FLAT_KEYS.includes(mod12(keyPc));
    const names = scale.filter((pc) => !key.includes(pc)).map((pc) => {
      // spell a changed note on the key's letter it replaces when it can (G♯ for G, B♭ for B)
      const below = mod12(pc - 1);
      const above = mod12(pc + 1);
      if (key.includes(below) && !scale.includes(below)) return noteOf(below, keyPc) + '♯';
      if (key.includes(above) && !scale.includes(above)) return noteOf(above, keyPc) + '♭';
      return (flat ? FLATN : SHARPN)[pc];
    });
    return names.join(' and ');
  }
  const SHARPN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const FLATN = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  // A note of the major key, by its own letter (the key's spelling).
  const noteOf = (pc, keyPc) => ST.degreeName(keyPc, MAJOR.indexOf(mod12(pc - keyPc)) + 1);

  // How the notes of a scale fit a chord (Impro-Visor's categories, without approach tones):
  // 'chord' for chord tones, 'scale' for the rest of the chord's scale, 'out' for anything else.
  function noteRole(pc, g) {
    if (g.tones.some((t) => t.pc === mod12(pc))) return 'chord';
    return g.scale.includes(mod12(pc)) ? 'scale' : 'out';
  }

  const api = { PRESETS, presetById, parse, toText, letterToDegree, chordToken, slots, at, profile, keyOf, guessKey, usesLetters, guide, noteRole, MODES };
  root.Progression = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
