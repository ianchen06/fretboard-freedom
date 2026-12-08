// The end-to-end harness (BUILD-PLAN.md, E6): plays each graded step of a lesson in the real lesson player,
// in Chromium, with synthesized guitar audio as the microphone, and reads the result from the page. Each
// step must pass with the right performance and fail with each wrong one.
//
//   node web/test/e2e/run.js _chords _demo F06      (lesson ids; default: _demo _chords)
//   STEP=3 node web/test/e2e/run.js _demo           (one step, by its number in the lesson)
//
// The performance is derived from the step itself, as the lesson's listen step plays it: the notes or
// strums of LessonPlay.expand (rendered by test/lib/render.js: real recordings where we have them,
// synthetic plucks elsewhere), the step's chord (test/lib/strums.js: real notes mixed into a strum), the
// open strings a note step asks for, and so on. Wrong versions are a beginner's mistakes: a wrong note, a
// note or strum left out, 80 ms late, a string muted by a finger, a × string ringing, too little contrast.
// The audio goes in through browser.js's stand-in mic (the app's real input path: getUserMedia, the note
// tracker, the onset worklet), timed to the step's own count-in on the audio clock.
//
// Timed steps start at their gate tempo (the harness seeds the step's saved tempo), so a right run passes
// without climbing the ladder. Steps a learner answers by tapping (quiz, the choice ear tests) aren't
// audio and are listed as such; callresponse and improv aren't driven yet (their graders are tested on
// audio in test/steps.test.js).
'use strict';
const path = require('path');
global.window = global;
const C = require('../../js/course.js');
global.Course = C;
const LP = require('../../js/lessonplay.js');
const CS = require('../../js/chordshapes.js');
const { ChordChecker } = require('../../js/chordcheck.js');
const { render, pluck, SR } = require('../lib/render.js');
const { strum, note } = require('../lib/strums.js');
const { open } = require('./browser.js');

const WORD = LP.STRING_WORD; // { 6: 'low E', … }
const OPEN = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
const b64 = (x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength).toString('base64');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- page helpers ----------
async function show(page, i) {
  await page.click(`#lsSteps [data-i="${i}"]`);
  await page.waitForFunction((k) => document.querySelector('#lsKicker').textContent.startsWith(`Step ${k + 1} `), i);
}
const passed = (page, id, i) => page.evaluate(([l, k]) => {
  const d = JSON.parse(localStorage.getItem('ff.course') || '{}');
  const s = d.lessons && d.lessons[l] && d.lessons[l].steps && d.lessons[l].steps[k];
  return !!(s && s.passed);
}, [id, i]);
const said = (page) => page.evaluate(() => window.__e2e.said.slice());
const running = (page) => page.evaluate(() => document.querySelector('#lsGo').classList.contains('on'));
async function go(page) { await page.click('#lsGo'); }
async function stopIfRunning(page) { if (await running(page)) await go(page); await page.evaluate(() => window.__e2e.hush()); }
const play = (page, x, when = null) => page.evaluate(([b, sr, w]) => window.__e2e.play(b, sr, w), [b64(x), SR, when]);
const now = (page) => page.evaluate(() => window.__e2e.ctxs[0].currentTime);
// Wait until fn() is true or `ms` pass; returns fn()'s last value.
async function until(fn, ms, every = 150) {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v || Date.now() > end) return v; await sleep(every); }
}

// ---------- drivers: one per step type ----------
// Each: (page, ctx) → plays one version into the step; resolves once the step has had its chance.
// ctx: { id, i, step, version }.

// Timed (sequence, strum, piece, technique slide and bend): Start, then the performance from beat 1.
function timedVersions(step) {
  const perf = LP.expand(step);
  const n = perf.events.length;
  const k = Math.min(n - 1, Math.floor(n / 2));
  const real = step.type !== 'technique';
  const v = [{ name: 'right', want: true, mod: (e) => e }];
  if (perf.kind === 'strums') {
    v.push({ name: '80 ms late', want: false, mod: (e) => ({ ...e, shift: 0.08 }) });
    v.push({ name: 'strums left out', want: false, mod: (e) => (e.i % 4 === 1 || e.i === k ? null : e) });
  } else if (step.type === 'technique' && step.kind === 'bend') {
    v.push({ name: 'bent a half step', want: false, mod: (e) => (e.bend ? { ...e, bend: 1, midi: e.fretMidi + 1 } : e) });
    v.push({ name: 'not bent', want: false, mod: (e) => (e.bend ? { ...e, bend: 0, midi: e.fretMidi } : e) });
  } else {
    v.push({ name: 'a wrong note', want: false, mod: (e) => (e.i === k ? { ...e, midi: e.midi + 2, fretMidi: e.fretMidi + 2 } : e) });
    // Notes left out: enough to fall under the hit rate (Course.NOTES_PASS: one of 12 is still 92%).
    const drop = Math.floor(n * (1 - C.NOTES_PASS.hitRate) + 1e-9) + 1;
    v.push({ name: drop > 1 ? `${drop} notes left out` : 'a note left out', want: false, mod: (e) => (e.i >= k && e.i < k + drop ? null : e) });
    v.push({ name: '80 ms late', want: false, mod: (e) => ({ ...e, shift: 0.08 }) });
  }
  return v.map((x) => ({ ...x, perf, real }));
}
async function driveTimed(page, { id, i, step, version }) {
  const bpm = C.gateBpm(step);
  const piece = step.type === 'piece';
  const rule = LP.passRule ? LP.passRule(step) : { need: 2 };
  // A piece plays one pass a run: Start it again for each pass. Others loop: render the passes in one go.
  const runs = piece ? (rule.need || 2) + 1 : 1;
  const passes = piece ? 1 : Math.max(2, (step.pass && (step.pass.cleanInARow || step.pass.passes)) || 2) + 1;
  for (let r = 0; r < runs; r++) {
    const n0 = await page.evaluate(() => window.__e2e.runs.length);
    await go(page);
    await page.waitForFunction((k) => window.__e2e.runs.length > k, n0, { timeout: 15000 });
    const run = await page.evaluate(() => window.__e2e.runs[window.__e2e.runs.length - 1]);
    const lead = 0.5;
    const audio = render(version.perf, { bpm, lead, passes, mod: version.mod, real: version.real, seed: 100 + r });
    await play(page, audio.buf, run.t0 - lead);
    const dur = audio.buf.length / SR;
    const done = await until(() => passed(page, id, i), (run.t0 - run.now + dur) * 1000 + 2500);
    await stopIfRunning(page);
    if (done) return;
    if (!piece && !version.want) return;
    await sleep(300);
  }
}

// The chord step: strum; when it asks for a string on its own, pick it; strum again.
function chordVersions(step) {
  const sh = CS.get(step.chord);
  const cc = new ChordChecker({ sampleRate: SR });
  const judged = (m) => cc.check(strum(sh.frets, [], { how: 'acoustic', seed: 1 }).x, sh.frets).strings.find((st) => st.s === m && st.verdict !== 'unsure');
  const v = [{ name: 'right', want: true, mistakes: [] }];
  const dead = sh.strings.find((s) => judged(s));
  if (dead) v.push({ name: `the ${WORD[dead]} string muted by a finger`, want: false, mistakes: [{ s: dead, kind: 'dead' }] });
  const fret = sh.strings.slice().reverse().find((s) => judged(s) && sh.frets[6 - s] > 0);
  if (fret) v.push({ name: `the ${WORD[fret]} string a fret off`, want: false, mistakes: [{ s: fret, kind: 'fret', dfret: 1 }] });
  const ring = sh.muted.find((s) => judged(s) || true);
  if (ring && sh.muted.length) v.push({ name: `the ${WORD[ring]} string rings`, want: false, mistakes: [{ s: ring, kind: 'ring' }] });
  return v.map((x) => ({ ...x, shape: sh }));
}
async function driveChord(page, { id, i, step, version }) {
  const sh = version.shape;
  const need = (step.pass && step.pass.cleanInARow) || 3;
  await go(page);
  await sleep(600);
  let seed = 1;
  const tries = need + 4;
  for (let k = 0; k < tries * 3; k++) {
    const before = (await said(page)).length;
    const st = strum(sh.frets, version.mistakes, { how: 'acoustic', seed: seed++, n: Math.round(SR * 1.6) });
    await play(page, st.buf);
    // The verdict comes ~0.8 s after the attack; a pick prompt may follow.
    await until(async () => (await said(page)).length > before, 2500);
    await sleep(250);
    if (await passed(page, id, i)) break;
    // Pick the strings it asks for, one at a time.
    for (let p = 0; p < 6; p++) {
      const last = (await said(page)).slice(-1)[0] || '';
      const m = /the (low E|A|D|G|B|high e) string/i.exec(last);
      if (!/on its own|Pick each string/.test(last) || !m) break;
      const s = Number(Object.keys(WORD).find((x) => WORD[x] === m[1]));
      const midi = OPEN[s] + sh.frets[6 - s];
      const n0 = (await said(page)).length;
      await play(page, note(midi, { how: 'acoustic' }).buf);
      await until(async () => (await said(page)).length > n0, 2000);
      await sleep(400);
    }
    if (await passed(page, id, i)) break;
    if (k >= tries) break;
  }
  await stopIfRunning(page);
}

// One-minute changes: alternate strums of the two chords. The minute is cut to 12 s (seconds on the step),
// so a run takes 12 s; the pass mark scales with it.
function changesVersions(step) {
  const [a, b] = step.chords.map((c) => CS.get(c));
  const cc = new ChordChecker({ sampleRate: SR });
  const dead = a.strings.find((s) => cc.check(strum(a.frets, [], { how: 'acoustic', seed: 1 }).x, a.frets).strings.find((st) => st.s === s && st.verdict === 'ok'));
  return [
    { name: 'right', want: true, seq: [a, b], mistakes: [[], []], gap: 0.7 },
    { name: `${step.chords[0]} with the ${WORD[dead]} string muted`, want: false, seq: [a, b], mistakes: [[{ s: dead, kind: 'dead' }], []], gap: 0.7 },
    { name: `${step.chords[0]} every time (no changes)`, want: false, seq: [a, a], mistakes: [[], []], gap: 0.7 },
  ];
}
async function driveChanges(page, { id, i, version }) {
  const secs = 12;
  await page.evaluate(([l, k, s]) => { Course.get(l).def.steps[k].seconds = s; }, [id, i, secs]);
  await show(page, i);
  await go(page);
  // Strum once it's listening (the mic opens first).
  if (!(await until(() => running(page), 3000))) throw new Error('the step never started');
  await sleep(200);
  const n = Math.ceil((secs + 2) / version.gap);
  const x = new Float32Array(Math.ceil((n * version.gap + 1.5) * SR));
  for (let k = 0; k < n; k++) {
    const sh = version.seq[k % 2];
    const st = strum(sh.frets, version.mistakes[k % 2], { how: 'acoustic', seed: k + 1, n: Math.round(SR * 0.9) });
    const at = Math.round(k * version.gap * SR);
    const len = Math.min(st.buf.length, x.length - at, Math.round((version.gap + 0.02) * SR));
    for (let j = 0; j < len; j++) x[at + j] += st.buf[j] * Math.min(1, (len - j) / (0.01 * SR));
  }
  await play(page, x);
  await until(async () => !(await running(page)), (n * version.gap + 4) * 1000);
  await stopIfRunning(page);
}

// Any open string: pluck the ones asked for.
function noteVersions(step) {
  const n = (step.pass && (step.pass.of || step.pass.correct)) || 3;
  if (step.from === 'openStrings') {
    return [
      { name: 'right', want: true, midis: [40, 45, 55, 64, 50, 59].slice(0, n) },
      { name: 'the same string each time', want: false, midis: Array(n).fill(40) },
    ];
  }
  const prompts = LP.notePrompts(step);
  const want = prompts.map((p) => (p.s ? OPEN[p.s] + (p.f || 0) : p.midi));
  if (want.some((m) => m == null)) return [];
  return [{ name: 'right', want: true, midis: want }, { name: 'a fret off each time', want: false, midis: want.map((m) => m + 1) }];
}
async function driveNote(page, { id, i, version }) {
  await go(page);
  await sleep(600);
  for (const m of version.midis) {
    await play(page, note(m, { how: 'acoustic' }).buf);
    await sleep(1300);
  }
  await until(() => passed(page, id, i), 1500);
  await stopIfRunning(page);
}

// Soft, then hard.
function dynamicsVersions(step) {
  const db = (step.pass && step.pass.db) || 6;
  return [
    { name: 'right', want: true, soft: 0.05, hard: 0.05 * 10 ** ((db + 8) / 20) },
    { name: 'all the same', want: false, soft: 0.12, hard: 0.12 * 10 ** (1 / 20) },
  ];
}
async function driveDynamics(page, { id, i, step, version }) {
  const need = (step.pass && step.pass.of) || 4;
  await go(page);
  await sleep(600);
  const x = new Float32Array(SR * (2 * need + 1));
  for (let k = 0; k < 2 * need; k++) pluck(x, 0.3 + k, 57, { amp: k < need ? version.soft : version.hard, dur: 0.9 });
  await play(page, x);
  await until(() => passed(page, id, i), (2 * need + 2) * 1000);
  await stopIfRunning(page);
}

// Tuning: pluck each string the guide asks for, in tune (or one string 20 cents flat).
function tuneVersions(step) {
  return [
    { name: 'right', want: true, off: {} },
    { name: 'the G string 20 cents flat', want: false, off: { 3: -20 } },
  ];
}
async function driveTune(page, { id, i, version }) {
  await go(page);
  // The first prompt comes once the mic is open.
  await until(async () => /Pluck the/.test((await said(page)).slice(-1)[0] || ''), 3000);
  for (let k = 0; k < 9; k++) {
    const last = (await said(page)).slice(-1)[0] || '';
    const m = /(?:Pluck the|Now the) (low E|A|D|G|B|high e) string/.exec(last);
    if (!m) break;
    const s = Number(Object.keys(WORD).find((x) => WORD[x] === m[1]));
    const n0 = (await said(page)).length;
    await play(page, note(OPEN[s], { how: 'synth', cents: version.off[s] || 0, dur: 2.4 }).buf);
    await until(async () => (await said(page)).length > n0 && /in tune|All six/.test((await said(page)).slice(-1)[0]), 3200);
    if (await passed(page, id, i)) break;
  }
  await until(() => passed(page, id, i), 1000);
  await stopIfRunning(page);
}

const DRIVERS = {
  sequence: [timedVersions, driveTimed],
  strum: [timedVersions, driveTimed],
  piece: [timedVersions, driveTimed],
  technique: [(s) => (['bend', 'slide'].includes(s.kind) ? timedVersions(s) : []), driveTimed],
  chord: [chordVersions, driveChord],
  changes: [changesVersions, driveChanges],
  note: [noteVersions, driveNote],
  dynamics: [dynamicsVersions, driveDynamics],
  tune: [tuneVersions, driveTune],
};
const NOT_AUDIO = ['quiz', 'ear'];

// ---------- a lesson ----------
async function runLesson(id, only = null) {
  require(path.join(__dirname, '..', '..', 'js', 'lessons', `${id}.js`));
  const entry = C.get(id);
  if (!entry || !entry.built) throw new Error(`${id}: not a built lesson (${entry ? entry.errors.join('; ') || 'a planned stub, not written yet' : 'no file'})`);
  const steps = entry.def.steps;
  const out = [];
  console.log(`${id} · ${entry.def.title}`);
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (only != null && i + 1 !== only) continue;
    if (!C.STEP_TYPES[step.type].graded) continue;
    const title = `${i + 1}. ${LP.stepTitle(step)} (${step.type}${step.kind ? ` ${step.kind}` : ''})`;
    if (NOT_AUDIO.includes(step.type) && !(step.type === 'ear' && step.test === 'rhythmRecall')) { console.log(`  ${title}: answered by tapping, not audio`); continue; }
    const d = DRIVERS[step.type];
    const versions = d ? d[0](step) : [];
    if (!versions.length) { console.log(`  ${title}: not driven by the harness yet`); out.push({ title, skipped: true }); continue; }
    console.log(`  ${title}`);
    for (const version of versions) {
      // A fresh page each time: no state carried between versions.
      const gate = step.bpm != null ? C.gateBpm(step) : null;
      const seed = { course: { v: 1, lessons: { [id]: { steps: gate ? { [i]: { passed: false, best: 0, tries: 0, bpm: gate } } : {} } } } };
      const { browser, page, errors } = await open(id, { seed });
      let got = null;
      try {
        await show(page, i);
        await d[1](page, { id, i, step, version });
        got = await passed(page, id, i);
      } catch (e) {
        errors.push(e.message);
      }
      const ok = got === version.want;
      const last = (await said(page).catch(() => [])).filter((x) => x.trim() !== '|').slice(-3).join(' / ');
      console.log(`    ${ok ? '✓' : '✗'} ${version.name}: ${got ? 'passed' : 'not passed'}${ok ? '' : ` (wanted ${version.want ? 'pass' : 'fail'}) · last said: ${last}`}${errors.length ? ` · errors: ${errors.slice(0, 2).join(' / ')}` : ''}`);
      out.push({ title, version: version.name, want: version.want, got, ok: ok && !errors.length });
      await browser.close();
    }
  }
  return out;
}

(async () => {
  const ids = process.argv.slice(2);
  const only = process.env.STEP ? Number(process.env.STEP) : null;
  const all = [];
  for (const id of ids.length ? ids : ['_demo', '_chords']) all.push(...await runLesson(id, only));
  const ran = all.filter((r) => !r.skipped);
  const bad = ran.filter((r) => !r.ok);
  console.log(`\n${ran.length - bad.length} of ${ran.length} outcomes right${all.length - ran.length ? `, ${all.length - ran.length} step(s) not driven` : ''}.`);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
