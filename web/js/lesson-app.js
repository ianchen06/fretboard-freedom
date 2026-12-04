// The lesson player (lesson.html?id=F06): loads js/lessons/<id>.js, lists its steps with their progress,
// and runs one step at a time with its runner (js/steps/<type>.js). Around the runners:
// - the Hearing card (js/micpanel.js) and stand mode (js/stand.js), as on the practice pages;
// - a self-rating when there's no microphone: a gate passed that way counts, and the course map marks the
//   lesson self-rated;
// - feedback fading (LessonPlay.feedbackMode): a mark on every note while the lesson's skills are new, a
//   summary once they're solid (mastery ≥ 0.8 in the learner model, ff.learner), with a toggle to bring
//   the marks back (Salmoni, Schmidt & Walter 1984; Winstein & Schmidt 1990: feedback on every trial helps
//   while practising but leans the learner on it; fading it helps them keep what they learned);
// - a left-handed mirror of the neck and chord boxes.
// Progress goes to ff.course through Course.Progress.recordStep.
(function () {
  'use strict';
  const C = window.Course;
  const LP = window.LessonPlay;
  const LS = window.LessonSteps;
  const $ = (id) => document.getElementById(id);
  const esc = LP.esc;

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: nothing is remembered */ }
    },
  };
  const prefs = { mirror: false, along: false, marks: null, ...store.get('ff.lesson', {}) };
  const savePrefs = () => store.set('ff.lesson', prefs);
  let progress = new C.Progress(store.get(C.STORE_KEY, {}));
  const saveProgress = () => store.set(C.STORE_KEY, progress.toJSON());

  const id = new URLSearchParams(location.search).get('id') || '';
  let def = null;
  let index = 0;
  let runner = null;
  let running = false;
  let stepOffs = [];
  let stand = null;

  // ---------- audio ----------
  const engine = new window.AudioEngine();
  const sound = new LS.Sound(engine);
  let onsetsReady = false;
  async function ensureAudio() {
    await sound.ensure();
    if (!onsetsReady) {
      await engine.enableOnsets('js/onset.js?v=1');
      onsetsReady = true;
    }
    if (engine.tracker) engine.setOnsetParams({ gateDb: engine.onsetGateDb() });
  }
  const panel = window.MicPanel.setup(engine, {
    store,
    onInputChange: async (kind) => {
      if (kind) await ensureAudio().catch(() => {});
      renderRate();
    },
  });
  // The measured timing offset (the Rhythm page's), else the output latency and a little for the input.
  function latency() {
    const r = store.get('ff.rhythm', {});
    if (r.lat && Number.isFinite(r.lat.ms)) return r.lat.ms / 1000;
    const c = engine.ctx;
    return c ? (c.outputLatency || c.baseLatency || 0) + 0.015 : 0.03;
  }
  async function needMic() {
    await ensureAudio();
    if (!engine.micOn) await panel.enable();
    if (!engine.micOn) {
      renderRate();
      throw new Error('The microphone is off');
    }
    await ensureAudio();
  }

  // ---------- the learner model: how solid this lesson's skills already are ----------
  function mastery() {
    const L = window.SessionGen && window.SessionGen.Learner;
    const card = C.card(id) || def || {};
    const skills = card.skills || [];
    if (!L || !skills.length) return 0;
    const lm = new L(store.get('ff.learner', {}), { start: store.get('ff.session.settings', {}).start });
    return Math.min(...skills.map((s) => lm.mastery(s)));
  }
  const feedback = () => LP.feedbackMode(mastery(), prefs.marks);

  // ---------- status line ----------
  function say(kind, title, text = '') {
    const f = $('lsFeedback');
    f.dataset.kind = kind;
    $('lsSayTitle').textContent = title || '';
    $('lsSayText').textContent = text || '';
    if (stand && stand.on && (kind === 'ok' || kind === 'bad')) stand.pop(kind === 'ok' ? 'good' : 'bad', title);
  }

  // ---------- steps ----------
  const step = () => def.steps[index];
  const graded = (s) => C.STEP_TYPES[s.type] && C.STEP_TYPES[s.type].graded;
  const stepState = (i) => progress.stepState(id, i);

  function renderSteps() {
    const gates = C.gateSteps(def);
    $('lsSteps').innerHTML = def.steps.map((s, i) => {
      const st = stepState(i);
      const cls = [i === index ? 'now' : '', st && st.passed ? 'passed' : ''].join(' ');
      const mark = st && st.passed ? (st.selfRated ? '✓<small>self</small>' : '✓') : s.gate ? '◆' : '';
      return `<li class="${cls}"><button type="button" data-i="${i}"><span class="ls-n">${i + 1}</span><span class="ls-t">${esc(LP.stepTitle(s))}</span><span class="ls-m" title="${s.gate ? 'A gate: pass it to pass the lesson' : ''}">${mark}</span></button></li>`;
    }).join('');
    const passedGates = gates.filter((g) => (stepState(g) || {}).passed).length;
    $('lsBar').style.width = `${gates.length ? (100 * passedGates) / gates.length : 0}%`;
    const rec = progress.lessons[id];
    $('lsMeta').textContent = [`${def.minutes || (C.card(id) || {}).minutes || '?'} minutes`, `${passedGates} of ${gates.length} gate${gates.length === 1 ? '' : 's'} passed`, rec && rec.passed ? `Passed${rec.selfRated ? ' (self-rated)' : ''}` : ''].filter(Boolean).join(' · ');
  }

  function setRunning(on) {
    running = on;
    $('lsGo').textContent = on ? 'Stop' : (runner && runner.startLabel) || 'Start';
    $('lsGo').classList.toggle('on', on);
    if (!on && stand) stand.stopped();
  }

  function report(result) {
    const s = step();
    const r = progress.recordStep(def, index, { passed: !!result.passed, score: result.score, bpm: result.bpm, selfRated: !!result.selfRated });
    saveProgress();
    renderSteps();
    if (r.lessonPassed) lessonDone(r.unlocked);
    else if (result.passed && result.final !== false && graded(s)) $('lsNext').classList.add('ready');
  }

  function lessonDone(unlocked) {
    const titles = unlocked.map((u) => `<li><a href="lesson.html?id=${encodeURIComponent(u)}">${esc((C.card(u) || { title: u }).title)}</a>${C.isBuilt(u) ? '' : ' <small>(coming)</small>'}</li>`).join('');
    const rec = progress.lessons[id];
    $('lsDone').innerHTML = `<div class="card-kicker">Lesson passed</div><p>${esc(def.title)}${rec.selfRated ? ' (self-rated: play the rated gates with the mic some day to confirm them)' : ''}.</p>${titles ? `<p>Now open:</p><ul>${titles}</ul>` : ''}<a class="btn" href="course.html">Back to the course</a>`;
    $('lsDone').hidden = false;
    if (stand) stand.pop('good', 'Lesson passed');
  }

  // The runner's view of the page.
  function makeCtx(el) {
    const s = step();
    return {
      step: s, index, lesson: def, el, engine, sound,
      latency, needMic, feedback, mastery, say, report, setRunning,
      mirror: () => prefs.mirror,
      playAlong: () => prefs.along,
      window: () => s.window || C.defaultWindow(id),
      savedBpm: () => { const st = stepState(index); return st && st.bpm ? st.bpm : null; },
      on: (type, fn) => { const off = engine.on(type, fn); stepOffs.push(off); return off; },
    };
  }

  function unmount() {
    if (runner) {
      try { if (runner.destroy) runner.destroy(); else if (runner.stop) runner.stop(); } catch (e) { console.error(e); }
    }
    sound.stopAll();
    stepOffs.forEach((off) => off());
    stepOffs = [];
    runner = null;
    running = false;
  }

  function show(i) {
    unmount();
    index = Math.max(0, Math.min(def.steps.length - 1, i));
    const s = step();
    progress.start(id);
    saveProgress();
    $('lsKicker').textContent = `Step ${index + 1} of ${def.steps.length}${s.gate ? ' · gate' : ''}`;
    $('lsStepTitle').textContent = LP.stepTitle(s);
    $('lsText').innerHTML = LP.md(s.text || '');
    $('lsCue').hidden = !s.cue;
    $('lsCue').textContent = s.cue || '';
    if (s.bpm != null) {
      const a = C.startBpm(s);
      const b = C.gateBpm(s);
      $('lsTempo').textContent = a === b ? `${b} bpm` : `${a} → ${b} bpm`;
      $('lsTempo').hidden = false;
    } else $('lsTempo').hidden = true;
    const body = $('lsBody');
    body.innerHTML = '';
    say('info', '', '');
    $('lsNext').classList.remove('ready');
    const mount = LS.get(s.type);
    if (!mount) {
      body.innerHTML = `<p class="ls-later">This step (${esc(s.type)}) comes with a later part of the course engine.</p>`;
      runner = { graded: graded(s), selfOnly: true };
    } else {
      try { runner = mount(makeCtx(body)) || {}; } catch (e) {
        console.error(e);
        body.innerHTML = `<p class="ls-later">This step couldn’t be set up: ${esc(e.message)}</p>`;
        runner = { graded: graded(s), selfOnly: true };
      }
    }
    $('lsGo').hidden = !runner.start;
    $('lsGo').textContent = runner.startLabel || 'Start';
    $('lsGo').classList.remove('on');
    $('lsMarks').hidden = !(runner.practice || ['sequence', 'strum', 'piece', 'technique', 'callresponse', 'improv'].includes(s.type));
    renderMarks();
    $('lsPrev').disabled = index === 0;
    $('lsNext').textContent = index === def.steps.length - 1 ? 'Finish' : 'Next';
    renderSteps();
    renderRate();
    const st = stepState(index);
    if (st && st.passed) say('ok', 'Passed', st.selfRated ? 'You rated this one yourself.' : 'Play it again any time.');
    else if (!runner.graded) say('info', '', '');
    // An ungraded step is done once you've seen it (a listen step once you've heard it).
    if (s.type === 'explain') report({ passed: true, score: 1 });
  }

  // ---------- self-rating ----------
  function renderRate() {
    if (!def) return;
    const need = runner && runner.graded && !runner.noMic && (runner.selfOnly || !engine.micOn);
    $('lsRate').hidden = !need;
    if (!need) return;
    $('lsRateNote').textContent = runner.selfOnly
      ? 'Play it through, then say how it went.'
      : 'No microphone? Play it, then say how it went. A gate you rate yourself counts, and the course map marks the lesson self-rated.';
    $('lsRateBtns').innerHTML = LP.RATINGS.map((r) => `<button class="btn btn-ghost" type="button" data-r="${r.id}">${esc(r.label)}</button>`).join('');
  }
  $('lsRateBtns').addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]');
    if (!b) return;
    const r = LP.rate(b.dataset.r);
    const s = step();
    report({ ...r, bpm: s.bpm != null ? C.gateBpm(s) : undefined, final: true });
    say(r.passed ? 'ok' : 'warn', r.passed ? 'Marked as passed' : 'Keep at it', r.passed ? 'Self-rated.' : 'Slow it down and try again.');
  });

  // ---------- feedback toggle ----------
  function renderMarks() {
    const mode = feedback();
    $('lsMarks').textContent = mode === 'marks' ? 'Summary only' : 'Show marks';
    $('lsMarks').setAttribute('aria-pressed', String(mode === 'marks'));
  }
  $('lsMarks').addEventListener('click', () => {
    prefs.marks = feedback() === 'marks' ? 'summary' : 'marks';
    savePrefs();
    renderMarks();
  });

  // ---------- controls ----------
  async function go() {
    if (!runner || !runner.start) return;
    if (running) { runner.stop(); setRunning(false); return; }
    try {
      await ensureAudio();
      await runner.start();
    } catch (e) {
      setRunning(false);
      say('warn', e.message === 'The microphone is off' ? 'The microphone is off' : 'Couldn’t start', e.message === 'The microphone is off' ? 'Turn it on in the Hearing card, or rate it yourself below.' : e.message);
    }
  }
  $('lsGo').addEventListener('click', (e) => { e.currentTarget.blur(); go(); });
  $('lsPrev').addEventListener('click', () => show(index - 1));
  $('lsNext').addEventListener('click', () => {
    if (index === def.steps.length - 1) { location.href = 'course.html'; return; }
    show(index + 1);
  });
  $('lsSteps').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) show(Number(b.dataset.i)); });
  $('mirrorChk').checked = prefs.mirror;
  $('mirrorChk').addEventListener('change', (e) => { prefs.mirror = e.target.checked; savePrefs(); document.body.classList.toggle('lefty', prefs.mirror); if (def) show(index); });
  document.body.classList.toggle('lefty', prefs.mirror);
  $('alongChk').checked = prefs.along;
  $('alongChk').addEventListener('change', (e) => { prefs.along = e.target.checked; savePrefs(); });

  // ---------- stand mode ----------
  stand = window.Stand.setup({
    page: 'lesson', store,
    parts: {
      l: [['#lsBody', 2]],
      r: [['#lsKicker', 1], ['#lsStepTitle', 2], ['#lsCue', 3], ['#lsFeedback', 6], ['.ls-controls', 8]],
      b: ['.listen-card', '.stand-opts'],
    },
    onRight: () => go(),
    onLeft: () => { if (!running) show(index + 1); },
    onChange: () => {},
    startNote: () => {
      const perf = def && LP.expand(step());
      const e = perf && perf.events && perf.events.find((x) => x.kind === 'note');
      return e ? e.midi : null;
    },
    canPlayStart: () => !!(runner && runner.start && !running),
    start: () => go(),
  });
  engine.on('note', (ev) => { stand.heard(ev.midi); });

  // ---------- loading the lesson ----------
  function fail(text) {
    $('lsTitle').textContent = 'Lesson not found';
    $('lsMeta').textContent = '';
    $('lsStep').innerHTML = `<p>${text}</p><p><a class="btn" href="course.html">Back to the course</a></p>`;
    $('lsSteps').innerHTML = '';
  }
  function open(entry) {
    if (!entry.built) {
      fail(entry.def && entry.def.status === 'planned' ? `${esc((C.card(id) || { title: id }).title)} isn’t written yet.` : `This lesson has errors: ${esc(entry.errors.join('; '))}`);
      return;
    }
    def = entry.def;
    const card = C.card(id);
    if (card && progress.state(id) === 'locked') {
      const miss = progress.missing(id).map((m) => (C.card(m) || { title: m }).title);
      say('warn', 'Not open yet', `It needs ${miss.join(', ')} first. You can look around, but its steps won’t count until then.`);
    }
    document.title = `${def.title || card.title} · Fretboard Freedom`;
    $('lsTitle').textContent = def.title || card.title;
    // Start at the first step not yet passed.
    let first = def.steps.findIndex((s, i) => !(stepState(i) || {}).passed);
    if (first < 0) first = 0;
    show(first);
    stand.init();
  }
  if (!/^([FTBR]\d\d|_[a-z][\w-]*)$/.test(id)) { fail('No lesson was named. Pick one on the course map.'); return; }
  C.onLesson((entry) => { if (entry.id === id && !def) open(entry); });
  const s = document.createElement('script');
  s.src = `js/lessons/${id}.js?v=1`;
  s.onerror = () => fail('That lesson’s file couldn’t be loaded.');
  document.body.appendChild(s);
  window.addEventListener('beforeunload', unmount);
})();
