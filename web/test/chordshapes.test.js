// Tests js/chordshapes.js and js/chordbox.js: every chord the course names is spelled with js/theory.js
// (every sounding note a chord tone, every chord tone sounding, the root in the bass, notes spelled by
// letter), the fingers can reach it, the open shapes match the frets on the cards in
// curriculum/CURRICULUM.md and the lesson player's fallback voicings, and the boxes draw it.
// Run: node web/test/chordshapes.test.js
'use strict';
const fs = require('fs');
const path = require('path');
globalThis.Theory = require('../js/theory.js');
const T = globalThis.Theory;
const CS = require('../js/chordshapes.js');
const CB = require('../js/chordbox.js');

let failures = 0;
let passes = 0;
const check = (ok, msg) => { if (ok) passes++; else { failures++; console.log('  FAIL', msg); } };
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const mod12 = (n) => ((n % 12) + 12) % 12;
const tab = (sh) => sh.frets.map((f) => (f == null ? 'x' : f)).join('');

// ---------- every course shape against the theory ----------
console.log('the course shapes, spelled');
const shapes = CS.COURSE.map(([n, o]) => ({ n, o, sh: CS.get(n, o) }));
for (const { n, o, sh } of shapes) {
  const at = `${n}${o ? ` ${JSON.stringify(o)}` : ''}`;
  check(!!sh, `${at} has a shape`);
  if (!sh) continue;
  check(sh.frets.length === 6 && sh.fingers.length === 6, `${at}: six strings`);
  const sounding = sh.midis.filter((m) => m != null);
  check(sounding.length >= 2, `${at}: at least two strings sound`);
  if (sh.kind === 'doubleStop') continue;
  const Q = CS.QUALITIES[sh.quality];
  const pcs = Q.steps.map((x) => mod12(sh.pc + x));
  for (const m of sounding) check(pcs.includes(mod12(m)), `${at} (${tab(sh)}): ${T.midiLabel(m)} isn't a chord tone`);
  for (const pc of pcs) check(sounding.some((m) => mod12(m) === pc), `${at} (${tab(sh)}): ${T.noteName(pc)} is missing`);
  check(mod12(Math.min(...sounding)) === sh.pc, `${at} (${tab(sh)}): the root is in the bass`);
  // Spelling by letter: one letter per chord tone, the root's own (B♭ D F, not A♯ D F).
  const letters = new Set(sh.notes.filter(Boolean).map((x) => x[0]));
  check(letters.size === pcs.length, `${at}: ${sh.notes.filter(Boolean).join(' ')} uses one letter per chord tone`);
  check(sh.notes.filter(Boolean).every((x) => x[0] !== sh.root[0] || x === sh.root), `${at}: the root is spelled ${sh.root}`);
}
eq(CS.get('B♭').notes.filter(Boolean), ['B♭', 'F', 'B♭', 'D', 'F'], 'B♭ is spelled with flats');
eq(CS.get('D').notes.filter(Boolean), ['D', 'A', 'D', 'F♯'], 'D has F♯');
eq(CS.get('B7').degrees.filter(Boolean), ['R', '3', '♭7', 'R', '5'], 'B7 degrees');

// ---------- reach: what four fingers can hold ----------
console.log('the fingers reach');
for (const { n, o, sh } of shapes) {
  if (!sh) continue;
  const at = `${n} ${tab(sh)}`;
  const fretted = sh.frets.map((f, i) => ({ f, g: sh.fingers[i], s: 6 - i })).filter((x) => x.f != null && x.f > 0);
  // Every fretted note has a finger 1–4, every open string finger 0, every string not played none.
  sh.frets.forEach((f, i) => {
    if (f == null) check(sh.fingers[i] == null, `${at}: string ${6 - i} isn't played, so no finger`);
    else if (f === 0) check(sh.fingers[i] === 0, `${at}: string ${6 - i} is open`);
    else check([1, 2, 3, 4].includes(sh.fingers[i]), `${at}: string ${6 - i} has a finger`);
  });
  // One finger on two strings only as a barre (the same fret, inside the barre's strings).
  for (const g of [1, 2, 3, 4]) {
    const on = fretted.filter((x) => x.g === g);
    if (on.length < 2) continue;
    const b = sh.barre;
    check(b && on.every((x) => x.f === b.fret && x.s <= b.from && x.s >= b.to), `${at}: finger ${g} on ${on.length} strings needs a barre`);
  }
  // The fingers go up the neck in order (finger 1 lowest), and the span fits a hand: four frets.
  for (const a of fretted) for (const b of fretted) if (a.g < b.g) check(a.f <= b.f, `${at}: finger ${a.g} (fret ${a.f}) is above finger ${b.g} (fret ${b.f})`);
  if (fretted.length) check(Math.max(...fretted.map((x) => x.f)) - Math.min(...fretted.map((x) => x.f)) <= 3, `${at}: spans more than four frets`);
  // A barre lies at the lowest fretted fret, under finger 1, and every string it crosses is at or above it.
  if (sh.barre) {
    const b = sh.barre;
    check(b.fret === Math.min(...fretted.map((x) => x.f)), `${at}: the barre is at the lowest fret`);
    for (let s = b.to; s <= b.from; s++) { const f = sh.frets[6 - s]; check(f == null || f >= b.fret, `${at}: string ${s} under the barre`); }
  }
}

// ---------- the cards and the player's fallback voicings ----------
console.log('the shapes match the cards');
const cards = fs.readFileSync(path.join(__dirname, '..', '..', 'curriculum', 'CURRICULUM.md'), 'utf8');
// "Em (022000)", "Am7 x02010" …: a chord name followed by six frets.
const re = /\b([A-G][♯♭#b]?(?:maj7|m7|m|7|5|sus2|sus4)?)\s*\(?([x0-9]{6})\)?/g;
let m;
let n = 0;
while ((m = re.exec(cards))) {
  const sh = CS.get(m[1]);
  check(sh && tab(sh) === m[2], `${m[1]} is ${m[2]} on the cards (here ${sh && tab(sh)})`);
  n++;
}
check(n >= 12, `found ${n} chord frets on the cards`);
// The lesson player's built-in voicings (js/steps/common.js OPEN_VOICINGS), used until this file loads.
const common = fs.readFileSync(path.join(__dirname, '..', 'js', 'steps', 'common.js'), 'utf8');
const ov = /OPEN_VOICINGS = \{([\s\S]*?)\};/.exec(common)[1];
for (const mm of ov.matchAll(/(\w+): \[([^\]]+)\]/g)) {
  const frets = mm[2].split(',').map((x) => (x.trim() === 'null' ? 'x' : x.trim())).join('');
  check(tab(CS.get(mm[1])) === frets, `${mm[1]} matches the player's fallback voicing ${frets}`);
}

// ---------- names and options ----------
console.log('names and options');
eq(tab(CS.get('A5')), '57xxxx', 'A5: the 5th fret of the low E (F11)');
eq(tab(CS.get('D5')), 'x57xxx', 'D5: the 5th fret of the A string (F11)');
eq(tab(CS.get('E5')), '02xxxx', 'E5: open (F11)');
eq(tab(CS.get('G5')), '35xxxx', 'G5: the 3rd fret of the low E (F13)');
eq(tab(CS.get('C5')), 'x35xxx', 'C5: the 3rd fret of the A string (F13)');
eq(tab(CS.get('A5', { string: 5, notes: 3 })), 'x022xx', 'A5 open, three notes');
eq(tab(CS.get('A5', { string: 6, notes: 3 })), '577xxx', 'A5 three notes, root on the low E (R01)');
eq(tab(CS.get('E5', { notes: 3 })), '022xxx', 'E5 three notes');
eq(CS.get('F5', { tuning: 'dropD', notes: 3 }).midis.slice(0, 3), [41, 48, 53], 'F5 in drop D: one finger across the low three (R11)');
eq(tab(CS.get('F')), '133211', 'F: E-shape barre at the 1st fret (R06)');
eq(tab(CS.get('Bm')), 'x24432', 'Bm: A-shape barre at the 2nd fret (R06)');
eq(tab(CS.get('B♭')), 'x13331', 'B♭: A-shape barre at the 1st fret (R06)');
eq(tab(CS.get('Bb')), 'x13331', 'Bb is B♭');
eq(tab(CS.get('A♯')), 'x13331', 'A♯ (B♭ spelled the other way) gets the same shape');
eq(tab(CS.get('G', { form: 'E' })), '355433', 'G as an E-shape barre at the 3rd fret');
eq(CS.get('C', { form: 'E', fret: 8 }).frets, [8, 10, 10, 9, 8, 8], 'C as an E shape at the 8th fret');
check(CS.get('C', { form: 'E', fret: 7 }) === null, 'a barre at a fret where the root isn\'t is refused');
eq(tab(CS.get('ds-Be-5')), 'xxxx55', 'a double stop on the B and high e');
eq(CS.get('ds-GB-7-8').notes.filter(Boolean), ['D', 'G'], 'ds-GB-7-8 is D and G');
for (const bad of ['H', 'Cmaj9', 'ds-eB-5', 'ds-Be-30', '', null, 'Am7b5']) check(!CS.has(bad), `${bad} isn't a chord we have`);
for (const { n: name, o } of shapes) if (!o) check(CS.has(name), `${name} is valid for the lesson validator`);

// ---------- chord boxes ----------
console.log('chord boxes');
{
  const am = CB.svg('Am');
  check(/^<svg/.test(am) && am.endsWith('</svg>'), 'an SVG');
  check((am.match(/class="cb-open"/g) || []).length === 2 && (am.match(/>×</g) || []).length === 1, 'Am: two open strings, one ×');
  check((am.match(/class="cb-dot"/g) || []).length === 3 && (am.match(/class="cb-nut"/g) || []).length === 1, 'Am: three dots and the nut');
  check(/aria-label="A minor: low E string not played; A string open; D string 2nd fret, finger 2/.test(am), 'Am: words for a screen reader');
  check(am.includes('var(--root') && am.includes('var(--third') && am.includes('var(--fifth'), 'coloured by degree');
  const f = CB.svg('F');
  check(/class="cb-barre"/.test(f) && !/1fr/.test(f), 'F: a barre, from the nut');
  const a5 = CB.svg('A5', { shape: { string: 6, notes: 3 } });
  check(/5fr/.test(a5) && !/class="cb-nut"/.test(a5), 'A5 at the 5th fret: "5fr" and no nut');
  // The mirror swaps the strings' columns: the low E's × moves from the left to the right.
  const xs = (svg) => [...svg.matchAll(/<text x="([\d.]+)"[^>]*>×</g)].map((mm) => Number(mm[1]));
  check(xs(CB.svg('D'))[0] < xs(CB.svg('D', { mirror: true }))[0], 'the mirror puts the low E on the right');
  const v = CB.svg('Am', { verdicts: ['quiet', 'ok', 'ok', 'shared', 'missing', 'ok'] });
  check((v.match(/cb-verdict cb-ok/g) || []).length === 3 && /cb-missing/.test(v) && /cb-shared/.test(v), 'verdicts under the strings');
  check(CB.svg('Hm7') === '', 'no box for an unknown chord');
  for (const { n: name, o } of shapes) check(CB.svg(name, { shape: o }).length > 200, `${name} draws`);
}

console.log(failures ? `\n${failures} FAILED (${passes} passed)` : `\nAll ${passes} checks passed.`);
process.exit(failures ? 1 : 0);
