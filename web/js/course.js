// The beginner course's core (no DOM; runs in Node for the tests): the lesson registry, the lesson schema
// and its validation, the prerequisite graph, unlock state, the next lesson to play, progress (kept in
// ff.course), the named grading windows, and the skills a passed lesson hands to the learner model.
// The course is planned in curriculum/: CURRICULUM.md (the cards), BUILD-PLAN.md (this package is E1).
//
// Sources.
// - Unlocking. A lesson is open when every lesson it needs has been passed. That is the "outer fringe"
//   of Knowledge Space Theory (Doignon & Falmagne, "Spaces for the assessment of knowledge",
//   Int. J. Man-Machine Studies 23, 1985; Falmagne & Doignon, "Learning Spaces", Springer 2011): the
//   items outside a learner's knowledge state that can be added to it and still give a feasible state,
//   read as what the learner is ready to learn next. We read the definition as the R package kst
//   implements it (Stahl, Meyer & Hockemeyer, CRAN kst 0.5-6, R/kfringe.R and R/kneighbourhood.R: the
//   fringe is the union of the differences between a state and the states one item away). Its wording
//   as "ready to learn" is from Falmagne & Doignon's chapter "Knowledge Spaces and Learning Spaces"
//   (arXiv:1511.06757) via search: arxiv.org is not reachable from the session that wrote this, so that
//   chapter wasn't read. With prerequisites given as a relation between lessons (the cards' Needs), the
//   feasible states are the sets of lessons closed under Needs, and a lesson is in the outer fringe of a
//   state exactly when all its Needs are in it. That is the rule below.
// - Gating. Open edX gates a subsection on a prerequisite "milestone" that is fulfilled when the
//   prerequisite's grade reaches a minimum score (and completion a minimum percentage): read in
//   openedx/core/lib/gating/api.py (update_milestone, compute_is_prereq_met) and
//   lms/djangoapps/gating/api.py (evaluate_prerequisite), github.com/openedx/edx-platform, master,
//   December 2026. We gate the same way, on the lesson's gate steps (the cards' "Gate"). One difference,
//   our choice: edX removes a fulfilled milestone when a later grade falls below the minimum, while here a
//   passed lesson stays passed. Retaking a lesson is practice; forgetting is handled by the Daily
//   session's spaced review of the lesson's skills (curriculum/README.md, the learning research).
// - Cycles and order: Kahn's topological sort (A. B. Kahn, "Topological sorting of large networks",
//   CACM 5(11), 1962).
// - The grading windows are CURRICULUM.md's "Pass marks" table: `clean` is the app's Rhythm.CLEAN
//   (js/rhythm.js); `beginner` and `steady` are the course's starting values, to tune with real
//   beginners (BUILD-PLAN.md, human task H2). The note pass (≥ 90% of notes within ±60 ms) is the Daily
//   session's sequence grading (web/README.md).
(function (root) {
  'use strict';
  const MAP = root.CourseMap || (typeof require !== 'undefined' ? require('./course-map.js') : null);
  const RH = root.Rhythm || (typeof require !== 'undefined' ? safeRequire('./rhythm.js') : null);
  function safeRequire(p) { try { return require(p); } catch { return null; } }

  const STORE_KEY = 'ff.course';

  // ---------- grading windows (the one place their numbers live) ----------
  // A rhythm pass: hits ≥ hitRate, |average offset| ≤ bias ms, spread (sd) ≤ spread ms, extras ≤ extras.
  // As in Rhythm.judgePass, a short run (under 12 hits) allows no extra stroke.
  const CLEAN = RH ? RH.CLEAN : { hitRate: 0.95, bias: 20, spread: 20 };
  const WINDOWS = {
    beginner: { hitRate: 0.90, bias: 35, spread: 35, extras: 1, source: 'our starting value (CURRICULUM.md)' },
    steady: { hitRate: 0.95, bias: 30, spread: 30, extras: 1, source: 'our starting value (CURRICULUM.md)' },
    clean: { hitRate: CLEAN.hitRate, bias: CLEAN.bias, spread: CLEAN.spread, extras: 1, source: 'Rhythm.CLEAN' },
  };
  // A clean pass of notes, and a piece pass (share of the graded events at the gate tempo).
  const NOTES_PASS = { hitRate: 0.9, timing: 60 };
  const PIECE_PASS = 0.9;
  // Foundations grade rhythm at `beginner`, the tracks at `steady` (CURRICULUM.md, Pass marks).
  const defaultWindow = (lessonId) => (/^F/.test(lessonId) ? 'beginner' : 'steady');

  // st: { n, hitRate, bias, spread, extras } as Rhythm.summarize gives it.
  function judgeRhythm(st, windowName) {
    const w = WINDOWS[windowName];
    if (!w) throw new Error(`unknown window ${windowName}`);
    const extrasOk = st.extras <= (st.n >= 12 ? w.extras : 0);
    return st.n > 0 && st.hitRate >= w.hitRate && extrasOk && Math.abs(st.bias) <= w.bias && st.spread <= w.spread;
  }

  // ---------- the lesson schema ----------
  // Each step type, the engine package that builds its runner, the fields it must have, and whether it
  // is graded (only graded steps can be gates). The runners' own options are checked by their packages.
  const STEP_TYPES = {
    explain: { pkg: 'E2', graded: false, needs: ['text'] },
    listen: { pkg: 'E2', graded: false, oneOf: ['piece', 'tab', 'chord', 'chords', 'pattern', 'notes'] },
    quiz: { pkg: 'E2', graded: true, oneOf: ['items', 'from'] },
    tune: { pkg: 'E2', graded: true },
    note: { pkg: 'E2', graded: true, oneOf: ['items', 'from'] },
    sequence: { pkg: 'E2', graded: true, oneOf: ['tab', 'notes', 'scale'], tempo: true },
    strum: { pkg: 'E2', graded: true, needs: ['pattern'], tempo: true },
    technique: { pkg: 'E2', graded: true, needs: ['kind'] },
    callresponse: { pkg: 'E2', graded: true, tempo: true },
    improv: { pkg: 'E2', graded: true, needs: ['rule'], tempo: true },
    piece: { pkg: 'E2', graded: true, needs: ['piece'], tempo: true },
    dynamics: { pkg: 'E2', graded: true },
    chord: { pkg: 'E3', graded: true, needs: ['chord'] },
    changes: { pkg: 'E3', graded: true, needs: ['chords'] },
    ear: { pkg: 'E4', graded: true, needs: ['test'] },
  };
  const TECHNIQUES = ['bend', 'vibrato', 'legato', 'slide', 'palmMute', 'stops'];
  const EAR_TESTS = ['higherLower', 'rhythmRecall', 'majorMinor', 'majorSeven', 'straightSwung', 'form'];
  const TUNINGS = ['standard', 'dropD'];
  // Pass marks a step may name: counts (whole numbers ≥ 1) and shares (0–1].
  const PASS_COUNTS = ['cleanInARow', 'passes', 'correct', 'of', 'perMinute', 'distinct'];
  const PASS_SHARES = ['score', 'landings', 'inRule', 'space'];
  const PASS_OTHER = ['cents', 'db']; // a ± tolerance in cents, a level difference in dB: > 0
  const BPM_MIN = 40;
  const BPM_MAX = 240;
  const WORDS_MAX = 100; // style guide: an explain step is up to about 100 words (a warning, not an error)
  const SKILL_RE = /^[a-z][\w-]*(?::[\w*-]+)*$/i;
  const ID_RE = /^([FTBR]\d\d|_[a-z][\w-]*)$/;

  const words = (s) => (String(s).match(/\S+/g) || []).length;
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

  // A tempo is a number, or [start, gate] with start ≤ gate.
  function tempoErrors(bpm, at) {
    const list = Array.isArray(bpm) ? bpm : [bpm];
    if (!list.length || list.length > 2 || !list.every((b) => Number.isFinite(b))) return [`${at}: bpm must be a number or [start, gate]`];
    const errs = [];
    for (const b of list) if (b < BPM_MIN || b > BPM_MAX) errs.push(`${at}: bpm ${b} is outside ${BPM_MIN}–${BPM_MAX}`);
    if (list.length === 2 && list[0] > list[1]) errs.push(`${at}: bpm [${list}] starts above its gate tempo`);
    return errs;
  }
  // The tempo a step is passed at, and the one it starts at.
  const gateBpm = (step) => (Array.isArray(step.bpm) ? step.bpm[step.bpm.length - 1] : step.bpm);
  const startBpm = (step) => (Array.isArray(step.bpm) ? step.bpm[0] : step.bpm);

  function passErrors(pass, at) {
    if (!isObj(pass)) return [`${at}: pass must be an object`];
    const errs = [];
    for (const [k, v] of Object.entries(pass)) {
      if (PASS_COUNTS.includes(k)) { if (!(Number.isInteger(v) && v >= 1)) errs.push(`${at}: pass.${k} must be a whole number ≥ 1`); }
      else if (PASS_SHARES.includes(k)) { if (!(v > 0 && v <= 1)) errs.push(`${at}: pass.${k} must be a share in (0, 1]`); }
      else if (PASS_OTHER.includes(k)) { if (!(v > 0)) errs.push(`${at}: pass.${k} must be > 0`); }
      else errs.push(`${at}: unknown pass mark "${k}"`);
    }
    if ('correct' in pass !== 'of' in pass) errs.push(`${at}: pass.correct and pass.of go together`);
    if (pass.correct > pass.of) errs.push(`${at}: pass.correct is more than pass.of`);
    return errs;
  }

  // Validates one lesson definition. hooks (all optional) let other packages check what they own:
  //   chord(name) → true if chordshapes.js has it (E3); tab(tab, step) → list of errors (lickgen.check);
  //   pattern(id) → true if it's a rhythm pattern (defaults to Rhythm.byId when rhythm.js is loaded).
  // Returns { errors, warnings }.
  function validate(def, hooks = {}, map = MAP) {
    const errors = [];
    const warnings = [];
    if (!isObj(def)) return { errors: ['a lesson must be an object'], warnings };
    const id = def.id;
    if (typeof id !== 'string' || !ID_RE.test(id)) return { errors: [`bad lesson id ${JSON.stringify(id)}`], warnings };
    const card = map && map.LESSONS.find((l) => l.id === id);
    if (!card && id[0] !== '_') errors.push(`${id} is not on the course map (js/course-map.js)`);

    // Fields the map owns: a lesson file may repeat them, but they must match.
    if (card) {
      if ('title' in def && def.title !== card.title) errors.push(`${id}: title "${def.title}" differs from the map's "${card.title}"`);
      for (const k of ['needs', 'skills']) {
        if (k in def && JSON.stringify(def[k]) !== JSON.stringify(card[k])) errors.push(`${id}: ${k} ${JSON.stringify(def[k])} differ from the map's ${JSON.stringify(card[k])}`);
      }
      if ('minutes' in def && def.minutes !== card.minutes) errors.push(`${id}: minutes ${def.minutes} differ from the map's ${card.minutes}`);
    }
    if (def.status === 'planned') {
      const extra = Object.keys(def).filter((k) => k !== 'id' && k !== 'status');
      if (extra.length) errors.push(`${id}: a planned stub has only id and status (found ${extra.join(', ')})`);
      return { errors, warnings };
    }
    if ('status' in def) errors.push(`${id}: status is only for stubs ("planned"); a built lesson has none`);
    if (!card && !def.title) errors.push(`${id}: a lesson that isn't on the map needs a title`);
    for (const s of def.skills || []) if (!SKILL_RE.test(s)) errors.push(`${id}: bad skill id "${s}"`);

    if (!Array.isArray(def.steps) || !def.steps.length) {
      errors.push(`${id}: a lesson needs steps`);
      return { errors, warnings };
    }
    const patternOk = hooks.pattern || (RH ? (p) => !!RH.byId(p) : null);
    def.steps.forEach((step, i) => {
      const at = `${id} step ${i + 1}`;
      if (!isObj(step)) { errors.push(`${at}: a step must be an object`); return; }
      const T = STEP_TYPES[step.type];
      if (!T) { errors.push(`${at}: unknown step type "${step.type}"`); return; }
      for (const f of T.needs || []) if (step[f] == null) errors.push(`${at} (${step.type}): needs "${f}"`);
      if (T.oneOf && !T.oneOf.some((f) => step[f] != null)) errors.push(`${at} (${step.type}): needs one of ${T.oneOf.join(', ')}`);
      if ('text' in step && typeof step.text !== 'string') errors.push(`${at}: text must be a string`);
      if (step.type === 'explain' && words(step.text || '') > WORDS_MAX) warnings.push(`${at}: ${words(step.text)} words (the style guide says about ${WORDS_MAX})`);
      if ('cue' in step && typeof step.cue !== 'string') errors.push(`${at}: cue must be a string`);
      if (step.bpm != null) errors.push(...tempoErrors(step.bpm, at));
      else if (T.tempo) errors.push(`${at} (${step.type}): needs bpm`);
      if ('window' in step && !WINDOWS[step.window]) errors.push(`${at}: unknown window "${step.window}" (${Object.keys(WINDOWS).join(', ')})`);
      if ('pass' in step) errors.push(...passErrors(step.pass, at));
      if ('gate' in step && typeof step.gate !== 'boolean') errors.push(`${at}: gate must be true or false`);
      if (step.gate && !T.graded) errors.push(`${at}: a ${step.type} step isn't graded, so it can't be a gate`);
      if (step.type === 'technique' && step.kind && !TECHNIQUES.includes(step.kind)) errors.push(`${at}: unknown technique "${step.kind}" (${TECHNIQUES.join(', ')})`);
      if (step.type === 'ear' && step.test && !EAR_TESTS.includes(step.test)) errors.push(`${at}: unknown ear test "${step.test}" (${EAR_TESTS.join(', ')})`);
      if (step.type === 'tune' && step.tuning && !TUNINGS.includes(step.tuning)) errors.push(`${at}: unknown tuning "${step.tuning}"`);
      if (step.type === 'changes' && !(Array.isArray(step.chords) && step.chords.length === 2)) errors.push(`${at}: changes are between two chords`);
      if (step.pattern != null && patternOk && !patternOk(step.pattern)) errors.push(`${at}: unknown rhythm pattern "${step.pattern}"`);
      if (hooks.chord) {
        const names = [step.chord, ...(Array.isArray(step.chords) ? step.chords : []), ...(step.piece && Array.isArray(step.piece.bars) ? step.piece.bars : [])];
        for (const c of names) if (typeof c === 'string' && c !== '%' && !hooks.chord(c)) errors.push(`${at}: chord "${c}" isn't in chordshapes.js`);
      }
      if (hooks.tab && step.tab != null) for (const e of hooks.tab(step.tab, step) || []) errors.push(`${at}: tab: ${e}`);
    });
    if (!def.steps.some((s) => s && s.gate)) errors.push(`${id}: a lesson needs at least one gate step`);
    // "No lesson ends on a drill" (CURRICULUM.md, Lesson flow). A warning: the setup lessons (F01, F02)
    // and the capstones' closing explain are on their cards as they are.
    const musical = def.steps.slice(-2).some((s) => s && (s.type === 'piece' || s.type === 'improv'));
    if (id[0] !== '_' && !musical) warnings.push(`${id}: the lesson doesn't end with music (a piece, or an improv)`);
    return { errors, warnings };
  }

  // ---------- the prerequisite graph ----------
  // Checks the map: unique ids, every need exists, no cycles, one start, every lesson reachable from it.
  // Returns { errors, warnings, order } (order: a topological order, Kahn 1962, ties in map order).
  function checkMap(lessons = MAP.LESSONS) {
    const errors = [];
    const warnings = [];
    const ids = lessons.map((l) => l.id);
    const byId = new Map();
    for (const l of lessons) {
      if (byId.has(l.id)) errors.push(`${l.id} is on the map twice`);
      byId.set(l.id, l);
      if (!ID_RE.test(l.id) || l.id[0] === '_') errors.push(`bad lesson id ${l.id}`);
      if (!(Number.isInteger(l.minutes) && l.minutes > 0)) errors.push(`${l.id}: minutes must be a whole number`);
      for (const s of l.skills) if (!SKILL_RE.test(s)) errors.push(`${l.id}: bad skill id "${s}"`);
      for (const n of l.needs) {
        if (!ids.includes(n)) errors.push(`${l.id} needs ${n}, which isn't on the map`);
        if (n === l.id) errors.push(`${l.id} needs itself`);
      }
    }
    // Kahn: repeatedly take a lesson whose needs are all taken.
    const order = [];
    const done = new Set();
    let progress = true;
    while (progress) {
      progress = false;
      for (const l of lessons) {
        if (!done.has(l.id) && l.needs.every((n) => done.has(n) || !byId.has(n))) { done.add(l.id); order.push(l.id); progress = true; break; }
      }
    }
    const stuck = ids.filter((id) => !done.has(id));
    if (stuck.length) errors.push(`the Needs form a cycle through ${stuck.join(', ')}`);
    const starts = lessons.filter((l) => !l.needs.length).map((l) => l.id);
    if (starts.length !== 1) errors.push(`the course should have one first lesson; these need nothing: ${starts.join(', ') || 'none'}`);
    // A need that another need already implies (F15 needs F09 and F10, and F10 needs F09) is harmless, but
    // worth knowing when a card changes.
    const ancestors = (id, seen = new Set()) => {
      for (const n of (byId.get(id) || { needs: [] }).needs) if (!seen.has(n)) { seen.add(n); ancestors(n, seen); }
      return seen;
    };
    if (!stuck.length) {
      for (const l of lessons) {
        for (const n of l.needs) if (l.needs.some((m) => m !== n && ancestors(m).has(n))) warnings.push(`${l.id} needs ${n}, which another of its needs already needs`);
      }
    }
    return { errors, warnings, order };
  }

  // Every lesson a lesson depends on, directly or not.
  function prerequisites(id, lessons = MAP.LESSONS) {
    const byId = new Map(lessons.map((l) => [l.id, l]));
    const out = new Set();
    const walk = (x) => { for (const n of (byId.get(x) || { needs: [] }).needs) if (!out.has(n)) { out.add(n); walk(n); } };
    walk(id);
    return [...out];
  }

  // ---------- the registry ----------
  // Lesson files call Course.lesson(def). A stub is { id, status: 'planned' }; a built lesson has steps.
  const registry = new Map();
  const listeners = [];
  let hooks = {};
  function lesson(def) {
    const { errors, warnings } = validate(def, hooks);
    const id = def && def.id;
    if (registry.has(id)) errors.push(`${id} was registered twice`);
    const entry = { id, def, built: !!def && def.status !== 'planned' && !errors.length, errors, warnings };
    if (typeof id === 'string' && !registry.has(id)) registry.set(id, entry); // the first one stays
    if (errors.length && typeof console !== 'undefined') console.warn(`Course: lesson ${id} has errors:\n  ${errors.join('\n  ')}`);
    for (const fn of listeners) fn(entry);
    return entry;
  }
  const get = (id) => registry.get(id) || null;
  const isBuilt = (id) => !!(registry.get(id) && registry.get(id).built);
  const onLesson = (fn) => { listeners.push(fn); };
  const setHooks = (h) => { hooks = Object.assign({}, h); };
  const clear = () => registry.clear(); // tests
  const card = (id) => MAP.LESSONS.find((l) => l.id === id) || null;
  // A lesson's full description: the map's fields plus the file's steps.
  function full(id) {
    const c = card(id);
    const e = registry.get(id);
    if (!c && !e) return null;
    return Object.assign({}, c || {}, e && e.built ? e.def : {}, c ? { title: c.title, needs: c.needs, minutes: c.minutes, skills: c.skills, track: c.track } : {});
  }
  const gateSteps = (def) => (def && Array.isArray(def.steps) ? def.steps.map((s, i) => (s && s.gate ? i : -1)).filter((i) => i >= 0) : []);

  // ---------- progress (ff.course) ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const today = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  // Stored shape (version 1):
  // { v: 1, track: 'B' | 'R' | null, current: 'F06' | null,
  //   lessons: { F06: { passed: '2026-12-04' | null, selfRated: false, started: '2026-12-01', last: '2026-12-04',
  //                     steps: { 3: { passed: true, best: 0.94, tries: 5, selfRated: false, bpm: 60 } } } } }
  // Anything malformed in what's read back is dropped, so a bad backup can't break the map.
  class Progress {
    constructor(data = {}, { lessons = MAP.LESSONS } = {}) {
      this.map = lessons;
      this.byId = new Map(lessons.map((l) => [l.id, l]));
      const d = isObj(data) ? data : {};
      this.track = d.track === 'B' || d.track === 'R' ? d.track : null;
      this.current = typeof d.current === 'string' && this.byId.has(d.current) ? d.current : null;
      this.lessons = {};
      for (const [id, rec] of Object.entries(isObj(d.lessons) ? d.lessons : {})) {
        if (!isObj(rec) || !(this.byId.has(id) || id[0] === '_')) continue;
        const r = { passed: DATE_RE.test(rec.passed) ? rec.passed : null, selfRated: !!rec.selfRated, steps: {} };
        if (DATE_RE.test(rec.started)) r.started = rec.started;
        if (DATE_RE.test(rec.last)) r.last = rec.last;
        for (const [k, s] of Object.entries(isObj(rec.steps) ? rec.steps : {})) {
          if (!/^\d+$/.test(k) || !isObj(s)) continue;
          r.steps[k] = { passed: !!s.passed, best: Number.isFinite(s.best) ? Math.max(0, Math.min(1, s.best)) : 0, tries: Number.isInteger(s.tries) && s.tries > 0 ? s.tries : 0, selfRated: !!s.selfRated };
          if (Number.isFinite(s.bpm)) r.steps[k].bpm = s.bpm;
        }
        this.lessons[id] = r;
      }
    }
    toJSON() { return { v: 1, track: this.track, current: this.current, lessons: this.lessons }; }

    isPassed(id) { return !!(this.lessons[id] && this.lessons[id].passed); }
    // 'passed', 'open' (every need passed: the outer fringe) or 'locked'.
    state(id) {
      if (this.isPassed(id)) return 'passed';
      const l = this.byId.get(id);
      if (!l) return id[0] === '_' ? 'open' : 'locked';
      return l.needs.every((n) => this.isPassed(n)) ? 'open' : 'locked';
    }
    // The needs still missing for a locked lesson.
    missing(id) { const l = this.byId.get(id); return l ? l.needs.filter((n) => !this.isPassed(n)) : []; }
    fringe() { return this.map.filter((l) => this.state(l.id) === 'open').map((l) => l.id); }
    passedIds() { return this.map.filter((l) => this.isPassed(l.id)).map((l) => l.id); }

    rec(id, date) {
      const r = this.lessons[id] || (this.lessons[id] = { passed: null, selfRated: false, steps: {} });
      if (date) { if (!r.started) r.started = date; r.last = date; }
      return r;
    }
    // Opening a lesson makes it the one Continue goes back to.
    start(id, date = today()) { this.rec(id, date); if (this.byId.has(id)) this.current = id; }

    // Record one attempt at step `index` of lesson `def`. result: { passed, score (0–1), selfRated, bpm }.
    // Returns { stepPassed, lessonPassed (this attempt passed the lesson), unlocked (lessons it opened) }.
    // A step, once passed, stays passed; so does the lesson. A self-rated gate marks the lesson self-rated.
    recordStep(def, index, result = {}, date = today()) {
      const id = def.id;
      const r = this.rec(id, date);
      const s = r.steps[index] || (r.steps[index] = { passed: false, best: 0, tries: 0, selfRated: false });
      s.tries += 1;
      if (Number.isFinite(result.score)) s.best = Math.max(s.best, Math.max(0, Math.min(1, result.score)));
      if (Number.isFinite(result.bpm)) s.bpm = Math.max(s.bpm || 0, result.bpm);
      if (result.passed && !s.passed) { s.passed = true; s.selfRated = !!result.selfRated; }
      const gates = gateSteps(def);
      const wasPassed = !!r.passed;
      let lessonPassed = false;
      let unlocked = [];
      if (!wasPassed && gates.length && gates.every((g) => r.steps[g] && r.steps[g].passed)) {
        const before = new Set(this.fringe());
        r.passed = date;
        r.selfRated = gates.some((g) => r.steps[g].selfRated);
        lessonPassed = true;
        unlocked = this.fringe().filter((x) => !before.has(x));
        if (this.current === id) this.current = null;
      }
      return { stepPassed: s.passed, lessonPassed, unlocked };
    }
    stepState(id, index) { const r = this.lessons[id]; return (r && r.steps[index]) || null; }

    // The lesson Continue opens: the one you were in, if it's still open and built; otherwise the first
    // open, built lesson. Foundations first, then the shared lessons and your track, then the other track.
    next(isBuiltFn = isBuilt) {
      if (this.current && this.state(this.current) === 'open' && isBuiltFn(this.current)) return this.current;
      return this.upcoming().find((id) => isBuiltFn(id)) || null;
    }
    // The open lessons, in the order Continue would take them (built or not).
    upcoming() {
      const rank = (l) => (l.track === 'F' ? 0 : l.track === 'T' || l.track === this.track || !this.track ? 1 : 2);
      return this.map.filter((l) => this.state(l.id) === 'open')
        .sort((a, b) => rank(a) - rank(b) || this.map.indexOf(a) - this.map.indexOf(b)).map((l) => l.id);
    }
    setTrack(t) { this.track = t === 'B' || t === 'R' ? t : null; }

    // The skills of passed lessons, for the learner model and the Daily session's course review (E5).
    skills() {
      const out = [];
      for (const l of this.map) if (this.isPassed(l.id)) for (const s of l.skills) out.push({ id: s, lesson: l.id, passed: this.lessons[l.id].passed });
      return out;
    }
    // Totals for the map's header.
    summary() {
      const passed = this.passedIds();
      const required = this.map.filter((l) => !l.optional);
      return {
        passed: passed.length,
        total: this.map.length,
        requiredLeft: required.filter((l) => !this.isPassed(l.id)).length,
        minutesLeft: required.filter((l) => !this.isPassed(l.id)).reduce((a, l) => a + l.minutes, 0),
        selfRated: passed.filter((id) => this.lessons[id].selfRated).length,
      };
    }
  }

  const api = {
    STORE_KEY, WINDOWS, NOTES_PASS, PIECE_PASS, STEP_TYPES, TECHNIQUES, EAR_TESTS, TUNINGS, BPM_MIN, BPM_MAX, WORDS_MAX,
    defaultWindow, judgeRhythm, validate, checkMap, prerequisites, gateBpm, startBpm, gateSteps,
    lesson, get, isBuilt, onLesson, setHooks, clear, card, full, Progress, today,
    get map() { return MAP; },
  };
  root.Course = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
