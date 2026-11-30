// Tests the chords to follow on the Looper (js/progression.js): parsing, where each chord falls,
// the chord at a beat, what to play over each chord, and the key, checked on real songs (the 691
// POP909 progressions in js/chorddata.js, each labeled major or minor).
// Run: node web/test/progression.test.js
'use strict';
const P = require('../js/progression.js');
const LP = require('../js/looper.js');
const ST = require('../js/songtheory.js');
const ChordGen = require('../js/chordgen.js');

let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.log('  FAIL', msg); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('parsing');
{
  check(eq(P.parse('Am | F | C G | E7', 0).bars, [['6m'], ['4'], ['1', '5'], ['37']]), 'letter names with bars');
  check(eq(P.parse('Am F C G', 0).bars, [['6m'], ['4'], ['1'], ['5']]), 'no bar lines: a bar per chord');
  check(eq(P.parse('6m | 4 | 1 | 5').bars, [['6m'], ['4'], ['1'], ['5']]), '簡譜 degrees');
  check(eq(P.parse('Em C G D', 7).bars, [['6m'], ['4'], ['1'], ['5']]), 'letter names read in G');
  check(eq(P.parse('Bb Fm Ab/C Bm7b5', 0).bars, [['♭7'], ['4m'], ['♭6/1'], ['7m7b5']]), 'flats, slash chords, m7♭5');
  check(eq(P.parse('Gmaj7 | F#m7♭5 B7', 7).bars, [['1maj7'], ['7m7b5', '37']]), 'sharps, maj7, two chords in a bar');
  const bad = P.parse('Am Xq H7 F', 0);
  check(eq(bad.bad, ['Xq', 'H7']) && bad.bars.length === 2, 'unknown chords are reported and skipped');
  check(eq(P.parse('Am F G | C', 0).crowded, [1]), 'a bar with three chords is reported');
  check(P.toText([['6m'], ['4', '5']], 0) === 'Am | F G', 'back to text');
  check(P.toText(P.parse('B♭ | E♭', 3).bars, 3) === 'B♭ | E♭', 'round trip in E♭');
  check(P.guessKey('Am F C G') === 0 && P.guessKey('Em C G D') === 7 && P.guessKey('A D E') === 9 && P.guessKey('Dm B♭ F C') === 5, 'the key of letter-name chords');
  check(P.usesLetters('Am F') && !P.usesLetters('6m | 4'), 'letters or degrees');
  for (const p of P.PRESETS) {
    const r = P.parse(p.bars, 0);
    check(!r.bad.length && !r.crowded.length && r.bars.length >= 4, `preset ${p.id} parses`);
  }
}

console.log('time');
{
  const bars = [['6m'], ['4', '5']];
  const s4 = P.slots(bars, 4);
  check(eq(s4.map((s) => [s.bar, s.beat, s.len, s.sym]), [[0, 0, 4, '6m'], [1, 0, 2, '4'], [1, 2, 2, '5']]), 'two chords split a 4/4 bar');
  const s3 = P.slots(bars, 3);
  check(eq(s3.map((s) => [s.beat, s.len]), [[0, 3], [0, 2], [2, 1]]), 'in 3/4 the first gets 2 beats');
  const s5 = P.slots(bars, 5);
  check(eq(s5.slice(1).map((s) => s.len), [3, 2]), 'in 5/4: 3 + 2');
  let a = P.at(bars, 4, 0);
  check(a.slot.sym === '6m' && a.next.sym === '4' && a.beatsLeft === 4 && a.bar === 0, 'the first beat');
  a = P.at(bars, 4, 3);
  check(a.slot.sym === '6m' && a.beatsLeft === 1, 'the last beat before the change');
  a = P.at(bars, 4, 6);
  check(a.slot.sym === '5' && a.next.sym === '6m' && a.beatsLeft === 2, 'the 2nd half of bar 2, then round again');
  a = P.at(bars, 4, 9);
  check(a.slot.sym === '6m' && a.pass === 1 && a.beatInBar === 1, 'it wraps round');
  check(P.at([], 4, 0) === null, 'no chords');
  const blues = [['6m7'], ['6m7'], ['2m7'], ['37']];
  a = P.at(blues, 4, 1);
  check(a.change.sym === '2m7' && a.toChange === 7, 'a held chord counts down to the next different one');
  a = P.at(blues, 4, 14);
  check(a.change.sym === '6m7' && a.toChange === 2, 'round the end');
  check(P.at([['1'], ['1']], 4, 3).change === null, 'one chord all the way: no change');
}

console.log('what to play over each chord');
{
  const g = (sym, next = null, key = 0) => P.guide(sym, key, next);
  // A chord in the key: the key's mode on its root (Impro-Visor's My.voc lists these for each chord).
  const diatonic = { 1: 'Ionian (major)', '2m7': 'Dorian', '3m': 'Phrygian', '4maj7': 'Lydian', 57: 'Mixolydian', '6m': 'Aeolian (natural minor)', '7m7b5': 'Locrian' };
  for (const [sym, mode] of Object.entries(diatonic)) {
    const r = g(sym);
    check(r.scaleName === mode && r.inKey, `${sym} in C: ${mode} (got ${r.scaleName})`);
  }
  check(eq(g('57').guideFirst.map((t) => t.label), ['3', '♭7', 'R', '5']), 'G7: the 3rd and 7th first');
  check(eq(g('2m7').tones.map((t) => t.pc), [2, 5, 9, 0]), 'Dm7: D F A C');
  check(g('1add9').tones.some((t) => t.label === '9' && t.role === 'flavor'), 'add9: the 9 is a color');
  // Outside the key.
  check(g('3', '6m').scaleName === 'Phrygian dominant' && !g('3').inKey, 'E in A minor: E Phrygian dominant');
  check(g('37', '6m7').scaleName === 'Phrygian dominant', 'E7 → Am7 (minor blues): Phrygian dominant');
  check(g('67', '2m').scaleName === 'Mixolydian ♭6', 'A7 → Dm (V7 of ii): Mixolydian ♭6 (♭13)');
  check(g('♭7').scaleName === 'Lydian' && g('♭7').why.includes('B♭'), 'B♭ in C: the key’s notes with B♭ (B♭ Lydian)');
  check(g('2').scaleName === 'Mixolydian', 'D in C: D Mixolydian (F♯)');
  check(g('4m').scaleName === 'Dorian' && g('4m').why.includes('C minor'), 'Fm in C: borrowed, F Dorian');
  check(g('♭6').scaleName === 'Lydian', 'A♭ in C: borrowed, A♭ Lydian');
  check(g('17', '47').scaleName === 'Mixolydian' && g('47', '17').scaleName === 'Mixolydian', 'blues I7 and IV7: Mixolydian');
  check(g('4m', null, 3).name === 'A♭m', 'spelled in the key (E♭)');
  // Every chord's scale holds all its tones, in every key, for every chord the presets use.
  let bad = 0;
  for (let key = 0; key < 12; key++) {
    for (const p of P.PRESETS) {
      const sl = P.slots(P.parse(p.bars, 0).bars, 4);
      sl.forEach((s, i) => {
        const r = P.guide(s.sym, key, sl[(i + 1) % sl.length].sym);
        if (!r.tones.every((t) => r.scale.includes(t.pc)) || r.scale.length < 7) bad++;
      });
    }
  }
  check(bad === 0, `every preset chord's scale holds its chord tones (${bad} bad)`);
  check(P.noteRole(4, g('1')) === 'chord' && P.noteRole(2, g('1')) === 'scale' && P.noteRole(1, g('1')) === 'out', 'note roles');
}

console.log('the key, on 691 real songs');
{
  const songs = ChordGen._corpus();
  const rel = (keys) => keys.filter((k) => (k.tonic === 0 && k.mode === 'major') || (k.tonic === 9 && k.mode === 'minor'));
  const ways = {
    'all 24 keys (Looper audio method)': (bars) => LP.findKey(P.profile(bars, 0), ST.chordInfo(bars[0][0], 0).bassPc)[0],
    'first chord is home': (bars) => (ST.chordInfo(bars[0][0], 0).rootPc === 9 ? { tonic: 9, mode: 'minor' } : { tonic: 0, mode: 'major' }),
    'C or A minor, no tie-break': (bars) => rel(LP.findKey(P.profile(bars, 0), null))[0],
    'keyOf: C or A minor, first bass breaks ties': (bars) => P.keyOf(bars, 0)[0],
  };
  const score = {};
  for (const scope of ['song', 'verse', 'chorus']) {
    for (const [name, f] of Object.entries(ways)) {
      let ok = 0;
      let n = 0;
      for (const s of songs) {
        const runs = scope === 'song' ? s.runs : s.runs.filter((r) => r.role === (scope === 'verse' ? 'V' : 'C')).slice(0, 1);
        if (!runs.length) continue;
        const bars = runs.flatMap((r) => r.bars.map((b) => b.split(',')));
        const k = f(bars);
        ok += s.minor ? k.tonic === 9 && k.mode === 'minor' : k.tonic === 0 && k.mode === 'major';
        n++;
      }
      (score[name] = score[name] || {})[scope] = ok / n;
    }
  }
  for (const [name, s] of Object.entries(score)) {
    console.log(`  ${name.padEnd(46)} song ${(100 * s.song).toFixed(1)}%  verse ${(100 * s.verse).toFixed(1)}%  chorus ${(100 * s.chorus).toFixed(1)}%`);
  }
  const k = score['keyOf: C or A minor, first bass breaks ties'];
  check(k.song > 0.93 && k.verse > 0.89 && k.chorus > 0.8, 'keyOf is right on most songs');
  for (const [name, s] of Object.entries(score)) {
    if (name.startsWith('keyOf')) continue;
    check(k.song >= s.song && k.verse >= s.verse, `keyOf beats "${name}"`);
  }
  check(P.keyOf(P.parse('6m | 5 | 4 | 3').bars, 0)[0].tonic === 9, 'the Andalusian cadence is in A minor');
  check(P.keyOf(P.parse(P.presetById('blues12').bars).bars, 0)[0].mode === 'major', 'a C blues is in C');
}

console.log(failures ? `${failures} failure(s)` : 'all progression tests passed');
process.exit(failures ? 1 : 0);
