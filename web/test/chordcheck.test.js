// Tests the chord checker (js/chordcheck.js) and measures it: strums of the course's chords, right and
// with a beginner's mistakes on each string (a finger touching it, a fret off, pressed sharp, a string
// that should be quiet ringing), synthetic and mixed from real recorded notes (test/lib/strums.js). It
// prints the accuracy table that web/README.md (The chord checker) quotes, and fails if it drops.
// Run: node web/test/chordcheck.test.js   (FULL=1 for more strums per chord)
'use strict';
const CS = require('../js/chordshapes.js');
const { ChordChecker, ChangesCounter } = require('../js/chordcheck.js');
const { strum, SR } = require('./lib/strums.js');

let failures = 0;
let passes = 0;
const check = (ok, msg) => { if (ok) passes++; else { failures++; console.log('  FAIL', msg); } };
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : '–');

const cc = new ChordChecker({ sampleRate: SR });
// The chords of F06–F11, B03, R05–R06.
const CHORDS = ['Em', 'Am', 'E', 'A', 'D', 'G', 'C', 'Dm', 'E7', 'A7', 'D7', 'B7', 'Am7', 'Dsus4', 'Asus2', 'E5', 'A5', 'D5', 'A5:3', 'F', 'Fm', 'B♭', 'Bm'];
const SOURCES = ['synth', 'acoustic', 'electric'];
const SEEDS = process.env.FULL ? 6 : 2;
const BAD = ['missing', 'wrong', 'out', 'rings'];

console.log('verdicts on right strums and on each mistake');
const T = {};
const tally = (src, key, ok) => { const r = (T[src] = T[src] || {}); r[key] = r[key] || [0, 0]; r[key][0] += ok ? 1 : 0; r[key][1]++; };
for (const how of SOURCES) {
  for (const name of CHORDS) {
    const sh = CS.get(name);
    for (let seed = 1; seed <= SEEDS; seed++) {
      const r = cc.check(strum(sh.frets, [], { how, seed }).x, sh.frets);
      tally(how, 'right: clean strum', r.clean);
      for (const st of r.strings) {
        if (st.want != null) {
          tally(how, 'right: string judged', st.verdict !== 'unsure');
          if (st.verdict !== 'unsure') tally(how, 'right: judged string ok', st.verdict === 'ok');
        } else if (st.verdict !== 'unsure') tally(how, 'right: muted string quiet', st.verdict === 'quiet');
      }
      for (const s of sh.strings) {
        const f = sh.frets[6 - s];
        const ms = [
          ['dead', { s, kind: 'dead' }, ['missing']],
          ['fret', { s, kind: 'fret', dfret: f === 0 || seed % 2 ? 1 : -1 }, ['wrong', 'missing']],
          ['sharp', { s, kind: 'sharp', cents: seed % 2 ? 40 : -40 }, ['out']],
        ];
        for (const [k, m, want] of ms) {
          const rr = cc.check(strum(sh.frets, [m], { how, seed }).x, sh.frets);
          const st = rr.strings.find((q) => q.s === s);
          if (st.verdict === 'unsure') { tally(how, `${k}: unsure`, true); continue; }
          tally(how, `${k}: caught (judged)`, want.includes(st.verdict));
          // The other strings don't get blamed for it.
          for (const o of rr.strings) if (o.s !== s && o.verdict !== 'unsure') tally(how, `${k}: other strings fine`, !BAD.includes(o.verdict));
        }
      }
      for (const s of sh.muted) {
        const rr = cc.check(strum(sh.frets, [{ s, kind: 'ring' }], { how, seed }).x, sh.frets);
        const st = rr.strings.find((q) => q.s === s);
        if (st.verdict === 'unsure') tally(how, 'ring: unsure', true);
        else tally(how, 'ring: caught (judged)', st.verdict === 'rings');
      }
    }
  }
}
const keys = [...new Set(Object.values(T).flatMap((r) => Object.keys(r)))].sort();
console.log(`  ${''.padEnd(28)}${SOURCES.map((s) => s.padStart(18)).join('')}`);
for (const k of keys) console.log(`  ${k.padEnd(28)}${SOURCES.map((s) => { const v = T[s][k]; return (v ? `${pct(v[0], v[1])} (${v[0]}/${v[1]})` : '–').padStart(18); }).join('')}`);
for (const how of SOURCES) {
  const r = T[how];
  const share = (k) => (r[k] ? r[k][0] / r[k][1] : 1);
  check(share('right: judged string ok') >= 0.98, `${how}: judged strings of right strums ok ≥ 98% (${pct(...r['right: judged string ok'])})`);
  check(share('right: clean strum') >= 0.95, `${how}: right strums clean ≥ 95% (${pct(...r['right: clean strum'])})`);
  check(share('right: muted string quiet') >= 0.98, `${how}: muted strings quiet ≥ 98%`);
  for (const k of ['dead', 'fret', 'sharp']) check(share(`${k}: caught (judged)`) >= 0.9, `${how}: ${k} caught ≥ 90% where judged (${pct(...r[`${k}: caught (judged)`])})`);
  for (const k of ['dead', 'fret', 'sharp']) check(share(`${k}: other strings fine`) >= 0.97, `${how}: ${k}: other strings not blamed ≥ 97% (${pct(...r[`${k}: other strings fine`])})`);
  check(share('ring: caught (judged)') >= 0.85, `${how}: a ringing muted string caught ≥ 85% where judged (${pct(...r['ring: caught (judged)'])})`);
  check(share('right: string judged') >= 0.55, `${how}: at least 55% of the played strings judged (${pct(...r['right: string judged'])})`);
}

console.log('the strings it can and can\'t judge');
{
  // Em: E3, B3 and E4 are octaves of E2 and B2: every partial they have, a lower string has too.
  const sh = CS.get('Em');
  const r = cc.check(strum(sh.frets, [], { how: 'synth', seed: 3 }).x, sh.frets);
  const v = Object.fromEntries(r.strings.map((q) => [q.s, q.verdict]));
  check(v[6] === 'ok' && v[5] === 'ok' && v[3] === 'ok', `Em: E2, B2 and G3 judged ok (${JSON.stringify(v)})`);
  check(v[4] === 'unsure' && v[2] === 'unsure' && v[1] === 'unsure', 'Em: the octave strings are unsure');
  // C: every string has a partial of its own (C3 E3 G3 C4 E4: E4 is E3's octave, C4 C3's).
  const c = CS.get('C');
  const rc = cc.check(strum(c.frets, [{ s: 3, kind: 'dead' }], { how: 'acoustic', seed: 2 }).x, c.frets);
  check(rc.strings.find((q) => q.s === 3).verdict === 'missing' && !rc.clean, 'C with the open G muted by a finger: the G string is missing');
}

console.log('cents, and a string a little out is still in');
{
  const sh = CS.get('A5');
  for (const cents of [-15, 10]) {
    const r = cc.check(strum(sh.frets, [{ s: 6, kind: 'sharp', cents }], { how: 'synth', seed: 4 }).x, sh.frets);
    const st = r.strings.find((q) => q.s === 6);
    check(st.verdict === 'ok' && Math.abs(st.cents - cents) < 8, `A5 low string ${cents}¢: ok, read ${st.cents && st.cents.toFixed(1)}¢`);
  }
}

console.log('the wrong chord, and short windows (changes)');
{
  const pairs = [['Em', 'Am'], ['Am', 'E'], ['A', 'D'], ['D', 'E'], ['G', 'C'], ['C', 'D'], ['G', 'D'], ['F', 'C'], ['Bm', 'G'], ['E5', 'A5']];
  const n = 2 ** Math.round(Math.log2(0.34 * SR)); // ~0.34 s, as the changes step reads it
  let right = 0;
  let wrong = 0;
  let tot = 0;
  for (const how of SOURCES) for (const [a, b] of pairs) for (const [x, y] of [[a, b], [b, a]]) {
    const sx = CS.get(x);
    const sy = CS.get(y);
    const st = strum(sx.frets, [], { how, seed: 7, n, from: 0.05 });
    tot++;
    if (cc.check(st.x, sx.frets).clean) right++;
    if (!cc.check(st.x, sy.frets).clean) wrong++;
    const full = strum(sx.frets, [], { how, seed: 8 });
    check(!cc.check(full.x, sy.frets).clean, `${how}: ${x} strummed is not a clean ${y}`);
  }
  console.log(`  0.34 s windows: the chord played clean ${pct(right, tot)} (${right}/${tot}), the other chord rejected ${pct(wrong, tot)} (${wrong}/${tot})`);
  check(right / tot >= 0.9, 'short windows: the right chord clean ≥ 90%');
  check(wrong === tot, 'short windows: never the other chord');
}

console.log('silence and noise');
{
  const sh = CS.get('Em');
  const x = new Float32Array(32768);
  let seed = 3;
  for (let i = 0; i < x.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; x[i] = 0.01 * (seed / 0x7fffffff - 0.5); }
  const r = cc.check(x, sh.frets);
  check(!r.heard && !r.clean, 'noise alone: nothing heard, not clean');
}

console.log('one-minute changes');
{
  const c = new ChangesCounter(['Em', 'Am']);
  const seq = [[0, 'Em'], [2, 'Am'], [3, 'Am'], [4, null], [5, 'Em'], [7, 'Em'], [9, 'Am'], [61, 'Em']];
  const out = seq.map(([t, ch]) => c.push({ t, clean: { Em: ch === 'Em', Am: ch === 'Am' } }));
  check(c.changes === 3, `3 changes counted (got ${c.changes})`);
  check(out[2].counted === false && out[3].chord === null, 'the same chord again, or an unclean strum, doesn\'t count');
  check(out[7].over && !out[7].counted, 'a strum after the minute doesn\'t count');
  check(c.perMinute() === 3, 'per minute');
  const both = new ChangesCounter(['Em', 'Am']);
  both.push({ t: 0, clean: { Em: true, Am: true } });
  check(both.last === null, 'a strum clean against both chords is neither');
}

if (failures) { console.log(`\n${failures} failure(s), ${passes} passed`); process.exit(1); }
console.log(`\nAll ${passes} chord-checker checks passed.`);
