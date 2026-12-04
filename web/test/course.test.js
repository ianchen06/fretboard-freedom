// The beginner course's core: the map against the cards in curriculum/CURRICULUM.md (ids, titles, Needs,
// Time, Skills, order), the prerequisite graph, every lesson file against the schema, the validator's
// errors, unlocking and progress, the grading windows, and the Course link on every page.
// Run: node web/test/course.test.js
'use strict';
const fs = require('fs');
const path = require('path');

const WEB = path.join(__dirname, '..');
const ROOT = path.join(WEB, '..');
const MAP = require('../js/course-map.js');
const C = require('../js/course.js');
const RH = require('../js/rhythm.js');
const LG = require('../js/lickgen.js');

let failures = 0;
let passes = 0;
const check = (ok, msg) => { if (ok) passes++; else { failures++; console.log('  FAIL', msg); } };
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const section = (s) => console.log(s);

// ---------- the map matches the cards ----------
section('map vs CURRICULUM.md');
const md = fs.readFileSync(path.join(ROOT, 'curriculum', 'CURRICULUM.md'), 'utf8');
const headers = [...md.matchAll(/^### ([A-Z]\d\d) · (.+)$/gm)];
const cards = [];
for (const h of headers) {
  const line = md.slice(h.index).split('\n')[1];
  const m = line.match(/^\*\*Needs\*\* (.+?) · \*\*Time\*\* (\d+) min[^·]*· \*\*Skills\*\* (.+)$/);
  check(!!m, `card ${h[1]} has a Needs · Time · Skills line (got "${line}")`);
  if (!m) continue;
  cards.push({
    id: h[1],
    title: h[2],
    needs: m[1] === 'none' ? [] : m[1].split(/,\s*/),
    minutes: +m[2],
    skills: [...m[3].matchAll(/`([^`]+)`/g)].map((x) => x[1]),
  });
}
check(cards.length === 41, `41 cards (found ${cards.length})`);
eq(MAP.LESSONS.map((l) => l.id), cards.map((c) => c.id), 'map ids, in card order');
for (const c of cards) {
  const l = MAP.LESSONS.find((x) => x.id === c.id);
  if (!l) { check(false, `${c.id} is on the map`); continue; }
  eq(l.title, c.title, `${c.id} title`);
  eq(l.needs, c.needs, `${c.id} needs`);
  eq(l.minutes, c.minutes, `${c.id} minutes`);
  eq(l.skills, c.skills, `${c.id} skills`);
  eq(l.optional, /\(optional\)/.test(c.title), `${c.id} optional`);
  eq(l.track, c.id[0], `${c.id} track`);
}
eq(MAP.TRACKS.map((t) => t.id), ['F', 'T', 'B', 'R'], 'tracks');
// STATUS.md lists the same lessons (the lead's board).
const status = fs.readFileSync(path.join(ROOT, 'curriculum', 'STATUS.md'), 'utf8');
for (const l of MAP.LESSONS) check(new RegExp(`^\\| ${l.id} \\| `, 'm').test(status), `${l.id} is on STATUS.md`);

// ---------- the graph ----------
section('prerequisite graph');
const g = C.checkMap();
eq(g.errors, [], 'the map has no errors');
for (const w of g.warnings) console.log('  note:', w);
check(g.order.length === 41 && g.order[0] === 'F01', 'topological order covers every lesson and starts at F01');
for (const l of MAP.LESSONS) for (const n of l.needs) check(g.order.indexOf(n) < g.order.indexOf(l.id), `${n} comes before ${l.id}`);
// Every lesson is reachable from F01: everything except F01 has F01 among its prerequisites.
for (const l of MAP.LESSONS.slice(1)) check(C.prerequisites(l.id).includes('F01'), `${l.id} is reachable from F01`);
eq(C.prerequisites('F06').sort(), ['F01', 'F02', 'F03', 'F04'], 'F06 depends on F01–F04');
check(C.prerequisites('B12').includes('T01') && C.prerequisites('R12').includes('R06'), 'capstones depend on their tracks');
// The checker catches broken maps.
const L = (id, needs = [], extra = {}) => Object.assign({ id, title: id, needs, minutes: 10, skills: [], track: id[0] }, extra);
check(C.checkMap([L('F01'), L('F02', ['F03']), L('F03', ['F02'])]).errors.some((e) => /cycle/.test(e)), 'a cycle is an error');
check(C.checkMap([L('F01'), L('F02', ['F09'])]).errors.some((e) => /isn't on the map/.test(e)), 'a missing need is an error');
check(C.checkMap([L('F01'), L('F02')]).errors.some((e) => /one first lesson/.test(e)), 'two starts is an error');
check(C.checkMap([L('F01'), L('F01')]).errors.some((e) => /twice/.test(e)), 'a duplicate id is an error');
check(C.checkMap([L('F01', [], { skills: ['bad skill'] })]).errors.some((e) => /skill/.test(e)), 'a bad skill id is an error');

// ---------- every lesson file ----------
section('lesson files');
// Hooks for what other modules own. Tab: lickgen's tokens, [[tick, token, duration], …], with `root` the
// key's root fret on the low E string (lickgen.parseNotes), checked over `bars` bars (default 2).
// Chords: chordshapes.js (E3) has every name a lesson uses.
globalThis.Theory = globalThis.Theory || require('../js/theory.js');
const CS = require('../js/chordshapes.js');
const hooks = {
  chord: (c) => CS.has(c),
  tab: (tab, step) => {
    if (!Array.isArray(tab)) return ['tab must be a list of [tick, token, duration]'];
    try { return LG.check(LG.parseNotes(tab, step.root == null ? 5 : step.root), (step.bars || 2) * LG.BAR); } catch (e) { return [e.message]; }
  },
};
C.setHooks(hooks);
globalThis.Course = C;
const files = fs.readdirSync(path.join(WEB, 'js', 'lessons')).filter((f) => f.endsWith('.js'));
for (const l of MAP.LESSONS) check(files.includes(`${l.id}.js`), `js/lessons/${l.id}.js exists`);
for (const f of files) check(/^_/.test(f) || MAP.LESSONS.some((l) => `${l.id}.js` === f), `js/lessons/${f} is on the map (or starts with _, off the map)`);
let built = 0;
for (const f of files) {
  const before = new Set([...MAP.LESSONS.map((l) => l.id)].filter((id) => C.get(id)));
  require(path.join(WEB, 'js', 'lessons', f));
  const id = f.replace(/\.js$/, '');
  const e = C.get(id);
  check(!!e && !before.has(id), `${f} registers lesson ${id} once`);
  if (!e) continue;
  eq(e.errors, [], `${id} validates`);
  for (const w of e.warnings) console.log(`  note: ${w}`);
  if (e.built) built++;
}
console.log(`  ${files.length} lesson files, ${built} built, ${files.length - built} planned`);

// ---------- the validator ----------
section('validator');
const errs = (def) => C.validate(def, hooks).errors;
const has = (def, re, msg) => { const e = errs(def); check(e.some((x) => re.test(x)), `${msg} (errors: ${JSON.stringify(e)})`); };
const ok = (def, msg) => eq(errs(def), [], msg);
// The draft lesson in BUILD-PLAN.md ("The lesson file") validates, apart from the chord names E3 checks.
const drift = { title: 'Two-chord drift', groove: 'rockSlow', bars: ['Em', 'Em', 'Am', 'Am', 'Em', 'Am', 'Em', 'Em'], part: { strum: 'quarters' } };
const draft = {
  id: 'F06', title: 'First chords: E minor and A minor', needs: ['F04'], minutes: 25, skills: ['chord:Em', 'chord:Am', 'strum:quarters'],
  steps: [
    { type: 'explain', title: 'Reading a chord box', figure: { chordbox: 'Em' }, text: 'Strings run up and down, low E on the left.' },
    { type: 'chord', chord: 'Em', pass: { cleanInARow: 3 }, gate: true, cue: 'Strum once and listen: every string should ring.' },
    { type: 'chord', chord: 'Am', pass: { cleanInARow: 3 }, gate: true },
    { type: 'listen', piece: drift, bpm: 60 },
    { type: 'strum', pattern: 'quarters', chords: drift.bars.slice(0, 4), bpm: [50, 60], window: 'beginner', pass: { passes: 2 } },
    { type: 'piece', piece: drift, bpm: [50, 60], window: 'beginner', gate: true },
  ],
};
ok(draft, 'the BUILD-PLAN draft of F06 validates');
const withStep = (step, extra = {}) => Object.assign({ id: 'F03', steps: [step, { type: 'tune', gate: true }] }, extra);
has(withStep({ type: 'dance' }), /unknown step type/, 'unknown step type');
has(withStep({ type: 'explain' }), /needs "text"/, 'explain needs text');
has(withStep({ type: 'listen' }), /needs one of/, 'listen needs something to play');
has(withStep({ type: 'strum', pattern: 'quarters' }), /needs bpm/, 'strum needs a tempo');
has(withStep({ type: 'strum', pattern: 'quarters', bpm: [70, 60] }), /starts above its gate/, 'start tempo above gate');
has(withStep({ type: 'strum', pattern: 'quarters', bpm: [20, 60] }), /outside/, 'tempo out of range');
has(withStep({ type: 'strum', pattern: 'quarters', bpm: [50, 60, 70] }), /\[start, gate\]/, 'three tempos');
has(withStep({ type: 'strum', pattern: 'nope', bpm: 60 }), /unknown rhythm pattern/, 'unknown rhythm pattern');
has(withStep({ type: 'strum', pattern: 'quarters', bpm: 60, window: 'loose' }), /unknown window/, 'unknown window');
has(withStep({ type: 'explain', text: 'x', gate: true }), /can't be a gate/, 'an explain step as a gate');
has(withStep({ type: 'ear', test: 'pitchPerfect' }), /unknown ear test/, 'unknown ear test');
has(withStep({ type: 'technique', kind: 'tapping' }), /unknown technique/, 'unknown technique');
has(withStep({ type: 'tune', tuning: 'openG' }), /unknown tuning/, 'unknown tuning');
has(withStep({ type: 'changes', chords: ['A', 'D', 'E'] }), /two chords/, 'changes between three chords');
has(withStep({ type: 'ear', test: 'higherLower', pass: { correct: 6, of: 5 } }), /more than pass.of/, 'correct > of');
has(withStep({ type: 'ear', test: 'higherLower', pass: { correct: 4 } }), /go together/, 'correct without of');
has(withStep({ type: 'improv', rule: 'pent', bpm: 70, pass: { inRule: 80 } }), /share/, 'a share given as a percentage');
has(withStep({ type: 'quiz', items: [], pass: { stars: 3 } }), /unknown pass mark/, 'unknown pass mark');
has({ id: 'F03', steps: [{ type: 'tune' }] }, /at least one gate/, 'no gate step');
has({ id: 'F03', steps: [] }, /needs steps/, 'no steps');
has({ id: 'F03', title: 'Tab', steps: [{ type: 'tune', gate: true }] }, /title/, 'a title that differs from the map');
has({ id: 'F03', needs: ['F01'], steps: [{ type: 'tune', gate: true }] }, /needs/, 'needs that differ from the map');
has({ id: 'F03', minutes: 5, steps: [{ type: 'tune', gate: true }] }, /minutes/, 'minutes that differ from the map');
has({ id: 'Z99', steps: [{ type: 'tune', gate: true }] }, /bad lesson id/, 'a bad id');
has({ id: 'F03', status: 'planned', steps: [] }, /stub/, 'a stub with steps');
has({ id: '_demo', steps: [{ type: 'tune', gate: true }] }, /needs a title/, 'an off-map lesson needs a title');
ok({ id: '_demo', title: 'Every step', steps: [{ type: 'tune', gate: true }] }, 'an off-map lesson with a title');
ok({ id: 'F02', status: 'planned' }, 'a stub');
// Tab is checked with lickgen.check: a box-1 phrase in A passes, a note off the scale fails.
const goodTab = [[0, 'G7', 12], [12, 'G5', 12], [24, 'D7', 24], [48, 'D5', 48]];
ok(withStep({ type: 'sequence', tab: goodTab, bpm: [60, 70] }), 'a pentatonic phrase in tab');
has(withStep({ type: 'sequence', tab: [[0, 'G6', 12], [12, 'G5', 84]], bpm: 60 }), /tab:/, 'a phrase off the scale');
// The chord hook (E3's chordshapes.js) checks every chord name, in the step and in a piece's bars.
const chordHooks = { chord: (c) => ['Em', 'Am'].includes(c) };
eq(C.validate(draft, chordHooks).errors, [], 'the draft with a chord list that has Em and Am');
check(C.validate(Object.assign({}, draft, { steps: [...draft.steps, { type: 'chord', chord: 'Cmaj13' }] }), chordHooks).errors.some((e) => /Cmaj13/.test(e)), 'an unknown chord name');
// Warnings, not errors.
const long = Array(130).fill('word').join(' ');
check(C.validate(withStep({ type: 'explain', text: long }), hooks).warnings.some((w) => /words/.test(w)), 'a long explain step warns');
check(C.validate(withStep({ type: 'explain', text: 'x' }), hooks).warnings.some((w) => /music/.test(w)), 'a lesson that ends on a drill warns');

// ---------- the registry ----------
section('registry');
const warn = console.warn; console.warn = () => {};
const twice = C.lesson({ id: 'F05', title: 'Other', steps: [] });
console.warn = warn;
check(twice.errors.some((e) => /twice/.test(e)), 'registering a lesson twice is an error');
check(C.get('F05').def.status === 'planned', 'the first registration stays');
check(!C.isBuilt('F06'), 'a stub is not built');
eq(C.full('F06').title, 'First chords: E minor and A minor', 'full() takes the title from the map');
eq(C.gateSteps(draft), [1, 2, 5], 'gate steps of the draft');
eq([C.startBpm(draft.steps[5]), C.gateBpm(draft.steps[5]), C.gateBpm(draft.steps[3])], [50, 60, 60], 'start and gate tempos');

// ---------- grading windows ----------
section('windows');
eq([C.WINDOWS.clean.hitRate, C.WINDOWS.clean.bias, C.WINDOWS.clean.spread], [RH.CLEAN.hitRate, RH.CLEAN.bias, RH.CLEAN.spread], 'clean is Rhythm.CLEAN');
const st = (hitRate, bias, spread, extras = 0, n = 16) => ({ n, hitRate, bias, spread, extras });
check(C.judgeRhythm(st(0.9, 30, 30, 1), 'beginner'), 'beginner passes 90% at ±30 ms with one extra');
check(!C.judgeRhythm(st(0.9, 30, 30, 1), 'steady'), 'steady fails 90%');
check(C.judgeRhythm(st(0.95, -28, 28, 1), 'steady'), 'steady passes 95% at −28 ms');
check(!C.judgeRhythm(st(0.95, 25, 25), 'clean'), 'clean fails ±25 ms');
check(C.judgeRhythm(st(1, 15, 18), 'clean'), 'clean passes ±15 ms');
check(!C.judgeRhythm(st(1, 0, 0, 2), 'beginner'), 'two extras fail');
check(!C.judgeRhythm(st(1, 0, 0, 1, 8), 'beginner'), 'a short run allows no extra (as Rhythm.judgePass)');
check(!C.judgeRhythm(st(0, 0, 0, 0, 0), 'beginner'), 'nothing heard fails');
// Every window is at least as loose as the next: what passes clean passes steady and beginner.
for (const s of [st(1, 15, 18), st(0.96, 25, 22), st(0.92, 33, 30, 1)]) {
  const r = ['clean', 'steady', 'beginner'].map((w) => C.judgeRhythm(s, w));
  check(!r[0] || r[1], `clean ⇒ steady for ${JSON.stringify(s)}`);
  check(!r[1] || r[2], `steady ⇒ beginner for ${JSON.stringify(s)}`);
}
eq([C.defaultWindow('F06'), C.defaultWindow('B03'), C.defaultWindow('T01')], ['beginner', 'steady', 'steady'], 'Foundations at beginner, tracks at steady');
let threw = false; try { C.judgeRhythm(st(1, 0, 0), 'nope'); } catch { threw = true; }
check(threw, 'an unknown window throws');

// ---------- progress: unlocking ----------
section('progress');
const D = '2026-12-04';
const one = (id) => ({ id, steps: [{ type: 'tune', gate: true }] });
const allBuilt = () => true;
let P = new C.Progress();
eq(P.state('F01'), 'open', 'F01 is open at the start');
eq(P.state('F02'), 'locked', 'F02 is locked at the start');
eq(P.fringe(), ['F01'], 'the fringe at the start');
eq(P.next(), null, 'no Continue while every lesson is a stub');
eq(P.next(allBuilt), 'F01', 'Continue goes to F01');
eq(P.missing('F06'), ['F04'], 'F06 is missing F04');

// A lesson passes when all its gate steps have passed, in any order and over any number of visits.
const f06 = Object.assign({}, draft);
P = new C.Progress();
for (const id of ['F01', 'F02', 'F03', 'F04']) eq(P.recordStep(one(id), 0, { passed: true, score: 1 }, D).lessonPassed, true, `${id} passes`);
eq(P.state('F05'), 'open', 'F05 open after F04');
eq(P.state('F06'), 'open', 'F06 open after F04');
P.start('F06', D);
eq(P.current, 'F06', 'starting F06 makes it current');
let r = P.recordStep(f06, 1, { passed: true, score: 1 }, D);
eq([r.stepPassed, r.lessonPassed], [true, false], 'one gate of three');
r = P.recordStep(f06, 4, { passed: true }, D);
eq(r.lessonPassed, false, 'a non-gate step doesn’t pass the lesson');
r = P.recordStep(f06, 5, { passed: false, score: 0.7 }, D);
eq(r.stepPassed, false, 'a failed piece');
r = P.recordStep(f06, 5, { passed: true, score: 0.93, bpm: 60 }, D);
r = P.recordStep(f06, 2, { passed: true, score: 1, selfRated: true }, '2026-12-05');
eq([r.lessonPassed, r.unlocked], [true, ['F07']], 'the last gate passes F06 and opens F07');
eq(P.lessons.F06.passed, '2026-12-05', 'passed on the day of the last gate');
eq(P.lessons.F06.selfRated, true, 'a self-rated gate marks the lesson self-rated');
eq(P.current, null, 'a passed lesson is no longer current');
eq(P.stepState('F06', 5).best, 0.93, 'best score kept');
eq(P.stepState('F06', 5).tries, 2, 'tries counted');
// Passed stays passed.
r = P.recordStep(f06, 5, { passed: false, score: 0.2 }, '2026-12-06');
eq([P.state('F06'), r.lessonPassed, P.stepState('F06', 5).passed], ['passed', false, true], 'a worse retry keeps the pass');
// F11 needs F05 and F08.
for (const id of ['F07', 'F08']) P.recordStep(one(id), 0, { passed: true }, D);
eq(P.state('F11'), 'locked', 'F11 still needs F05');
eq(P.recordStep(one('F05'), 0, { passed: true }, D).unlocked, ['F11'], 'F05 opens F11');

// The tracks and Continue.
P = new C.Progress();
for (const l of MAP.LESSONS.filter((x) => x.track === 'F')) P.recordStep(one(l.id), 0, { passed: true }, D);
eq(P.fringe(), ['T01', 'T02', 'B01', 'R01', 'R02'], 'after Foundations: both shared lessons and both tracks');
eq(P.next(allBuilt), 'T01', 'Continue with no track chosen: map order');
P.setTrack('R');
P.recordStep(one('T01'), 0, { passed: true }, D);
P.recordStep(one('T02'), 0, { passed: true }, D);
eq(P.next(allBuilt), 'R01', 'with the rock track chosen, Continue goes to R01 before B01');
eq(P.upcoming(), ['R01', 'R02', 'B01', 'B09'], 'upcoming: your track first, then the other');
P.setTrack('B');
eq(P.next(allBuilt), 'B01', 'with the blues track, B01');
P.start('R02', D);
eq(P.next(allBuilt), 'R02', 'Continue goes back to the lesson you were in');
eq(P.next((id) => id === 'B01'), 'B01', 'Continue skips lessons that aren’t built');
P.setTrack('X');
eq(P.track, null, 'an unknown track clears the choice');

// Skills of passed lessons only (for E5's course review).
const skillIds = P.skills().map((s) => s.id);
check(skillIds.includes('chord:Em') && skillIds.includes('tech:legato'), 'skills of passed lessons');
check(!skillIds.includes('rhythm:shuffle'), 'no skills of a lesson not passed');
check(P.skills().every((s) => s.passed === D), 'each skill carries its pass date');
const sum = P.summary();
eq([sum.passed, sum.total], [17, 41], 'summary counts');
eq(sum.requiredLeft, 23, 'required lessons left (R11 is optional)');
eq(sum.minutesLeft, MAP.LESSONS.filter((l) => !l.optional && !P.isPassed(l.id)).reduce((a, l) => a + l.minutes, 0), 'minutes left');

// Saved and read back; garbage is dropped.
const back = new C.Progress(JSON.parse(JSON.stringify(P.toJSON())));
eq(back.toJSON(), P.toJSON(), 'a round trip through JSON');
eq(back.state('B01'), 'open', 'state survives the round trip');
const junk = new C.Progress({ track: 'Z', current: 'F99', lessons: { F01: { passed: 'yesterday', steps: { x: {}, 0: { passed: 1, best: 7, tries: -2 } } }, F99: { passed: D }, F02: 'no' } });
eq(junk.toJSON(), { v: 1, track: null, current: null, lessons: { F01: { passed: null, selfRated: false, steps: { 0: { passed: true, best: 1, tries: 0, selfRated: false } } } } }, 'malformed progress is cleaned');
for (const bad of [null, 'x', 42, [], { lessons: [] }]) eq(new C.Progress(bad).state('F01'), 'open', `progress from ${JSON.stringify(bad)}`);
check(/^\d{4}-\d{2}-\d{2}$/.test(C.today()), 'today() is a date');

// ---------- pages ----------
section('pages');
const pages = fs.readdirSync(WEB).filter((f) => f.endsWith('.html'));
for (const p of pages) {
  const html = fs.readFileSync(path.join(WEB, p), 'utf8');
  if (!/<nav class="pages"/.test(html)) continue;
  check(/<a href="course\.html"( aria-current="page")?>Course<\/a>/.test(html), `${p} links to the Course in its nav`);
}
const course = fs.readFileSync(path.join(WEB, 'course.html'), 'utf8');
const order = ['js/course-map.js', 'js/course.js', 'js/course-app.js'].map((s) => course.indexOf(s));
check(order.every((i) => i > 0) && order[0] < order[1] && order[1] < order[2], 'course.html loads the map, the core and the page script, in that order');

console.log(failures ? `${failures} failure(s), ${passes} passed` : `all course tests passed (${passes} checks)`);
process.exit(failures ? 1 : 0);
