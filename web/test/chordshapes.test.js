// Tests the course's chord shapes (js/chordshapes.js) against the theory engine (js/theory.js): every
// sounding note is a chord tone, every chord tone is there, the root is the lowest note, and the hand can
// reach the shape. Also: the shapes the cards spell out (CURRICULUM.md) are the ones the course gets.
// Run: node web/test/chordshapes.test.js
'use strict';
const T = require('../js/theory.js');
const CS = require('../js/chordshapes.js');

let failures = 0;
let passes = 0;
const check = (ok, msg) => { if (ok) passes++; else { failures++; console.log('  FAIL', msg); } };
const tab = (sh) => sh.frets.map((f) => (f == null ? 'x' : f > 9 ? `(${f})` : String(f))).join('');
const STD = T.TUNINGS.standard;

console.log('every shape the course names is a real chord, and playable');
for (const id of CS.COURSE) {
  const sh = CS.get(id);
  check(!!sh, `${id} has a shape`);
  if (!sh) continue;
  const n = CS.notes(sh);
  const sounding = Object.keys(n).map(Number).sort((a, b) => b - a).map((s) => ({ s, midi: n[s] }));
  const pcs = new Set(sounding.map((x) => T.mod12(x.midi)));
  // Every sounding note is a chord tone, and every chord tone sounds.
  for (const x of sounding) check(sh.pcs.includes(T.mod12(x.midi)), `${id} (${tab(sh)}): ${T.midiLabel(x.midi)} on string ${x.s} is a chord tone`);
  // (A 7th chord may leave out its 5th, as the open C7 does: the 5th adds the least to its sound.)
  for (const pc of sh.pcs) {
    const fifthOf7 = sh.pcs.length === 4 && T.mod12(pc - sh.root) === 7;
    check(pcs.has(pc) || fifthOf7, `${id} (${tab(sh)}): ${T.noteName(pc)} is in the shape`);
  }
  // The root is in the bass (a double stop has no root to speak of).
  if (sh.kind !== 'doubleStop') {
    const low = sounding[0];
    check(T.mod12(low.midi) === sh.root, `${id} (${tab(sh)}): the root is the lowest note`);
    check(low.s === sh.rootString, `${id}: root string ${sh.rootString}`);
    check(Math.min(...sounding.map((x) => x.midi)) === low.midi, `${id}: the lowest string has the lowest note`);
  }
  // The played strings are next to each other (no muted string in the middle of a strum).
  const idx = sh.frets.map((f, i) => (f != null ? i : -1)).filter((i) => i >= 0);
  check(idx[idx.length - 1] - idx[0] + 1 === idx.length, `${id} (${tab(sh)}): the strings are adjacent`);
  // Reach: fretted notes within four frets; every fretted string has a finger 1-4, open strings none.
  check(sh.top - sh.base <= 3, `${id} (${tab(sh)}): spans ${sh.top - sh.base + 1} frets`);
  const byFinger = new Map();
  sh.frets.forEach((f, i) => {
    const fg = sh.fingers[i];
    if (f == null) { check(fg == null, `${id}: no finger on a muted string`); return; }
    if (f === 0) { check(!fg, `${id}: no finger on an open string`); return; }
    check(fg >= 1 && fg <= 4, `${id}: string ${6 - i} has a finger (${fg})`);
    if (!byFinger.has(fg)) byFinger.set(fg, new Set());
    byFinger.get(fg).add(f);
  });
  // One finger, one fret (a barre is one finger on one fret across strings).
  for (const [fg, frets] of byFinger) check(frets.size === 1, `${id}: finger ${fg} is on one fret`);
  // A finger on several strings is a barre, and the barre is finger 1 (or the Dm7's small barre).
  for (const [fg] of byFinger) {
    const count = sh.fingers.filter((x) => x === fg).length;
    if (count > 1) check(!!sh.barre && sh.barre.fret === [...byFinger.get(fg)][0], `${id}: finger ${fg} on ${count} strings is marked as a barre`);
  }
  // Fingers in order across the frets: a higher finger never sits on a lower fret.
  const fs = [...byFinger.entries()].map(([fg, set]) => [fg, [...set][0]]).sort((a, b) => a[0] - b[0]);
  for (let k = 1; k < fs.length; k++) check(fs[k][1] >= fs[k - 1][1], `${id} (${tab(sh)}): finger ${fs[k][0]} is not behind finger ${fs[k - 1][0]}`);
  // The barre's strings are fretted at or above it.
  if (sh.barre) for (let s = sh.barre.from; s >= sh.barre.to; s--) {
    const f = sh.frets[6 - s];
    check(f == null || f >= sh.barre.fret, `${id}: string ${s} is at or above the barre`);
  }
}

console.log('the shapes the cards spell out');
const CARDS = {
  Em: '022000', Am: 'x02210', E: '022100', A7: 'x02020', D7: 'xx0212', E7: '020100', B7: 'x21202',
  A: 'x02220', D: 'xx0232', G: '320003', C: 'x32010',
};
for (const [id, want] of Object.entries(CARDS)) check(tab(CS.get(id)) === want, `${id} is ${want} (got ${tab(CS.get(id))})`);
// F11: E5 open, A5 at the 5th fret (low E string), D5 at the 5th fret (A string); fingers 1 and 3.
check(tab(CS.get('E5')) === '02xxxx', 'E5 is open');
check(tab(CS.get('A5')) === '57xxxx' && CS.get('A5').fingers.join() === '1,3,,,,', 'A5: 5th fret, low E string, fingers 1 and 3');
check(tab(CS.get('D5')) === 'x57xxx', 'D5: 5th fret, A string');
check(['G5', 'C5'].every((c) => CS.get(c).base <= 5), 'F13\'s G5 and C5 sit low on the neck');
check(tab(CS.get('A5:3')) === '577xxx' && CS.get('A5:3').fingers.slice(0, 3).join() === '1,3,4', 'R01: three-note A5 with fingers 1, 3, 4');
check(tab(CS.get('A5@5')) === 'x02xxx' && tab(CS.get('D5@4')) === 'xx02xx', 'open A5 and D5 on request');
// R06: F, Fm E-shape at the 1st fret; B♭ and Bm A-shape.
check(tab(CS.get('F')) === '133211' && CS.get('F').barre.fret === 1 && CS.get('F').barre.from === 6, 'F: E-shape barre at the 1st fret');
check(tab(CS.get('Fm')) === '133111', 'Fm: E-shape minor barre');
check(tab(CS.get('B♭')) === 'x13331' && CS.get('Bb') === CS.get('Bb') && tab(CS.get('Bb')) === 'x13331', 'B♭ (or Bb): A-shape barre at the 1st fret');
check(tab(CS.get('Bm')) === 'x24432', 'Bm: A-shape minor barre at the 2nd fret');
check(tab(CS.get('A@6')) === '577655', 'A@6: E-shape barre at the 5th fret');
// Double stops on the B and high e strings (B06).
check(tab(CS.get('ds:5')) === 'xxxx55' && CS.get('ds:5').barre, 'ds:5: B and high e at the 5th fret, one finger');
check(tab(CS.get('ds:7-5')) === 'xxxx75', 'ds:7-5');

console.log('names the course does not have');
for (const bad of ['H', 'Am9', 'Cadd9', 'Em:3', 'A5@3', 'Asus4@6', 'ds:5-12', '', 'Q7']) check(!CS.has(bad), `${JSON.stringify(bad)} has no shape`);
check(CS.get('C♯m').kind === 'barre' && CS.get('C#m') && tab(CS.get('C#m')) === tab(CS.get('C♯m')), 'C#m and C♯m are the same shape');

console.log('notes and roles');
check(JSON.stringify(CS.midis('Em')) === JSON.stringify([40, 47, 52, 55, 59, 64]), 'Em sounds E2 B2 E3 G3 B3 E4');
check(JSON.stringify(CS.midis('Am')) === JSON.stringify([45, 52, 57, 60, 64]), 'Am sounds A2 E3 A3 C4 E4');
const dropD = T.TUNINGS.dropD;
check(CS.notes('D5@4', dropD)[4] === 50 && CS.notes('E5', dropD)[6] === 38, 'notes follow the tuning');
const C7 = CS.get('C7');
check(['root', 'third', 'seventh'].every((r) => C7.frets.some((f, i) => f != null && CS.roleOf(C7, STD.open[6 - i] + f) === r)), 'C7 has a root, 3rd and 7th (no 5th)');
check(CS.roleOf(CS.get('Dsus4'), 67) === 'other', 'the sus note is "other"');

if (failures) { console.log(`\n${failures} failure(s), ${passes} passed`); process.exit(1); }
console.log(`\nAll ${passes} chord-shape checks passed.`);
