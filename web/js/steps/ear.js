// The ear step: answer by ear, or play back what you heard (js/eartest.js makes the items and grades them).
//   higherLower, majorMinor, majorSeven, straightSwung   play it, tap the answer; feedback with the why, and
//       after a wrong answer, both versions side by side (the same chord as major and minor, say)
//   rhythmRecall   hear one bar on the low E string, then play it back with the click: graded by the rhythm
//       grader (Rhythm.Grader, judged with the step's window), so it needs the microphone
//   form   the band plays a 12-bar; tap when the IV and the V arrive (or every change). No microphone.
// Passed on pass.correct of pass.of (or pass.score, a share, for the form). Each try draws new items.
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  const E = root.EarTest;
  const esc = LS.esc;

  // ---------- sound ----------
  // Plays an EarTest score on the lesson's band (clean plucked strings, its drums, the engine's click).
  // Returns { t0 (audio time of beat 0), beat, stop(), end (audio time it's over) }.
  function playScore(ctx, score, { at = null } = {}) {
    const sound = ctx.sound;
    const ac = sound.ctx;
    const band = sound.band;
    const beat = 60 / score.bpm;
    const t0 = at != null ? at : ac.currentTime + 0.15;
    const out = ac.createGain();
    out.gain.value = 0.9;
    out.connect(band.bandBus);
    const items = [];
    const pluck = (midi, when, dur, vol = 0.8) => items.push(band.play(band.buffer('strum', midi), out, when, { vol, stopAt: when + dur }));
    for (const e of score.events) {
      const when = t0 + e.t * beat;
      if (e.kind === 'note') pluck(e.midi, when, Math.max(0.2, e.d * beat * 0.97), 0.9);
      else if (e.kind === 'strum') {
        const notes = LS.voicing(e.chord);
        const order = e.dir === 'up' ? [...notes].reverse() : notes;
        order.forEach((m, j) => pluck(m, when + j * 0.012, e.d * beat, j === 0 ? 0.8 : 0.7));
      } else if (e.kind === 'arp') {
        LS.voicing(e.chord).forEach((m, j) => pluck(m, when + j * beat * 0.5, Math.max(0.3, e.d * beat - j * beat * 0.5), 0.75));
      } else if (e.kind === 'hat') items.push(band.play(band.drums.hat, band.drumBus, when, { vol: e.vol }));
      else if (e.kind === 'click') sound.engine.click(when, !!e.accent, out);
    }
    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      const now = ac.currentTime;
      for (const it of items) { try { it.gain.gain.setTargetAtTime(0, now, 0.01); it.src.stop(now + 0.1); } catch { /* not started */ } band.live.delete(it); }
      out.gain.setTargetAtTime(0, now, 0.01);
      setTimeout(() => out.disconnect(), 300);
    };
    return { t0, beat, stop, end: t0 + score.beats * beat };
  }

  // ---------- the choice tests ----------
  function choiceTest(ctx) {
    const step = ctx.step;
    const T = E.TESTS[step.test];
    const box = LS.h('<div class="ls-quiz ls-ear"><div class="ls-qcount"></div><div class="ls-q"></div><div class="ls-choices"></div><div class="ls-why" hidden></div><div class="ls-ear-after" hidden><button class="btn btn-ghost ls-ear-compare" type="button"></button> <button class="btn btn-ghost ls-qnext" type="button">Next</button></div></div>');
    ctx.el.appendChild(box);
    let items = [];
    let k = 0;
    let answers = [];
    let heard = false;
    let run = null;
    let timer = 0;
    const $ = (sel) => box.querySelector(sel);
    const stopSound = () => { clearTimeout(timer); if (run) run.stop(); run = null; ctx.setRunning(false); };
    const deal = () => { items = E.items(step, (Date.now() ^ (Math.random() * 1e9)) >>> 0); k = 0; answers = []; show(); };
    function show() {
      stopSound();
      heard = false;
      $('.ls-qcount').textContent = `Question ${k + 1} of ${items.length}`;
      $('.ls-q').textContent = `${T.name} Press Play it to hear it.`;
      $('.ls-choices').innerHTML = T.options.map((o, i) => `<button class="ls-opt" data-i="${i}" disabled>${esc(o)}</button>`).join('');
      $('.ls-why').hidden = true;
      $('.ls-ear-after').hidden = true;
    }
    async function playNow(score) {
      await ctx.sound.ensure();
      stopSound();
      run = playScore(ctx, score);
      ctx.setRunning(true);
      timer = setTimeout(() => { run = null; ctx.setRunning(false); }, (run.end - ctx.sound.ctx.currentTime) * 1000 + 300);
    }
    async function start() {
      if (k >= items.length) deal();
      await playNow(items[k].score);
      if (!heard) {
        heard = true;
        $('.ls-q').textContent = `${T.name} Play it again as often as you like.`;
        if (answers.length <= k) box.querySelectorAll('.ls-opt').forEach((b) => { b.disabled = false; });
      }
    }
    // After a wrong answer: both versions, a beat apart.
    function compareScore(it) {
      if (it.test === 'majorMinor' || it.test === 'majorSeven') {
        const a = { bpm: it.score.bpm, beats: 6, events: [{ t: 0, kind: 'strum', chord: it.chord, dir: 'down', d: 2.5 }, { t: 3, kind: 'strum', chord: it.partner, dir: 'down', d: 3 }] };
        return { score: a, label: `Hear ${it.chord}, then ${it.partner}` };
      }
      if (it.test === 'straightSwung') {
        return { score: it.other.score, label: `Hear the same phrase ${it.other.answer}` };
      }
      return { score: it.score, label: 'Hear it again' };
    }
    box.querySelector('.ls-choices').addEventListener('click', (e) => {
      const b = e.target.closest('.ls-opt');
      if (!b || b.disabled || answers.length > k) return;
      const it = items[k];
      const i = Number(b.dataset.i);
      const ok = E.check(it, i);
      answers.push({ ok });
      const right = T.keys.indexOf(it.answer);
      box.querySelectorAll('.ls-opt').forEach((x, j) => { x.disabled = true; if (j === right) x.classList.add('right'); else if (j === i) x.classList.add('wrong'); });
      $('.ls-why').innerHTML = `<b>${ok ? 'Right.' : 'Not quite.'}</b> ${esc(it.why)}`;
      $('.ls-why').hidden = false;
      const cmp = compareScore(it);
      const cb = $('.ls-ear-compare');
      cb.hidden = ok;
      cb.textContent = cmp.label;
      cb.onclick = () => playNow(cmp.score);
      $('.ls-qnext').textContent = k + 1 < items.length ? 'Next question' : 'See the result';
      $('.ls-ear-after').hidden = false;
      $('.ls-qnext').focus();
    });
    $('.ls-qnext').addEventListener('click', () => {
      if (k + 1 < items.length) { k++; show(); return; }
      stopSound();
      const v = E.verdict(step, answers);
      ctx.say(v.passed ? 'ok' : 'warn', v.passed ? 'Passed' : 'Not yet', `${v.correct} of ${v.n} right${v.passed ? '' : ` (${v.need} to pass). Try again: new ones each time.`}`);
      ctx.report({ passed: v.passed, score: v.score, final: true });
      k = items.length;
      $('.ls-ear-after').hidden = true;
      $('.ls-q').textContent = 'Press Play it to start again with new ones.';
      $('.ls-qcount').textContent = `${v.correct} of ${v.n} right`;
    });
    deal();
    return { graded: true, noMic: true, start, stop: stopSound, destroy: stopSound, startLabel: 'Play it' };
  }

  // ---------- rhythm recall ----------
  function rhythmRecall(ctx) {
    const step = ctx.step;
    const box = LS.h('<div class="ls-ear ls-recall"><div class="ls-qcount"></div><div class="ls-q"></div><div class="ls-recall-bar" aria-live="polite"></div><div class="ls-why" hidden></div><button class="btn btn-ghost ls-qnext" type="button" hidden>Next</button></div>');
    ctx.el.appendChild(box);
    const $ = (sel) => box.querySelector(sel);
    let items = [];
    let k = 0;
    let answers = [];
    let run = null;
    let timer = 0;
    let off = null;
    let onsets = [];
    const deal = () => { items = E.items(step, (Date.now() ^ (Math.random() * 1e9)) >>> 0); k = 0; answers = []; show(); };
    // The bar as boxes, one per beat: hidden (?) until you've played it, then the notes and their marks.
    function drawBar(it, marks = null) {
      const cells = [];
      it.bar.forEach((d, i) => {
        const m = marks && marks.find((x) => x.i === i);
        cells.push(`<span class="ls-rb${d === 2 ? ' half' : ''}${m ? ` ${m.state}` : ''}" style="grid-column: span ${d}">${marks ? (d === 2 ? '𝅗𝅥' : '♩') : '?'}<small>${marks ? it.starts[i] + 1 : ''}</small></span>`);
      });
      $('.ls-recall-bar').innerHTML = cells.join('');
    }
    function show() {
      const it = items[k];
      $('.ls-qcount').textContent = `Rhythm ${k + 1} of ${items.length} · ${it.bpm} bpm`;
      $('.ls-q').textContent = 'Press Play it: four clicks, the rhythm on the low E string, four more clicks, then play it back on the low E.';
      $('.ls-why').hidden = true;
      $('.ls-qnext').hidden = true;
      drawBar(it);
    }
    const cleanup = () => { clearTimeout(timer); if (run) run.stop(); run = null; if (off) off(); off = null; ctx.setRunning(false); };
    async function start() {
      if (k >= items.length) deal();
      await ctx.needMic();
      cleanup();
      const it = items[k];
      onsets = [];
      run = playScore(ctx, it.score);
      const lat = () => ctx.latency();
      off = ctx.on('onset', (o) => { onsets.push({ t: o.t - lat(), db: o.db }); });
      ctx.setRunning(true);
      const t0 = run.t0 + it.score.answerAt * run.beat;
      ctx.say('info', 'Listen', 'Then play it back after the four clicks.');
      setTimeout(() => { if (run) ctx.say('info', 'Your turn', 'Play it back on the low E, with the click.'); }, Math.max(0, (run.t0 + 8 * run.beat - ctx.sound.ctx.currentTime) * 1000));
      timer = setTimeout(() => finish(it, t0), Math.max(0, (t0 + 4 * run.beat - ctx.sound.ctx.currentTime) * 1000 + 450));
    }
    function finish(it, t0) {
      const g = E.gradeRecall(it, onsets, t0, ctx.window());
      cleanup();
      answers.push({ ok: g.ok });
      drawBar(it, g.marks);
      $('.ls-why').innerHTML = `<b>${g.ok ? 'Right.' : 'Not quite.'}</b> ${esc(it.why)} ${esc(g.text)}.`;
      $('.ls-why').hidden = false;
      ctx.say(g.ok ? 'ok' : 'warn', g.ok ? 'In time' : 'Not quite', g.text);
      const nx = $('.ls-qnext');
      nx.hidden = false;
      nx.textContent = k + 1 < items.length ? 'Next rhythm' : 'See the result';
    }
    $('.ls-qnext').addEventListener('click', () => {
      if (k + 1 < items.length) { k++; show(); return; }
      const v = E.verdict(step, answers);
      ctx.say(v.passed ? 'ok' : 'warn', v.passed ? 'Passed' : 'Not yet', `${v.correct} of ${v.n} played back in time${v.passed ? '' : ` (${v.need} to pass). Try again: new rhythms each time.`}`);
      ctx.report({ passed: v.passed, score: v.score, final: true });
      k = items.length;
      $('.ls-qnext').hidden = true;
      $('.ls-qcount').textContent = `${v.correct} of ${v.n} in time`;
      $('.ls-q').textContent = 'Press Play it to start again with new rhythms.';
    });
    deal();
    return { graded: true, needsMic: true, start, stop: cleanup, destroy: cleanup, startLabel: 'Play it' };
  }

  // ---------- the form: tap when the chord changes ----------
  function formTest(ctx) {
    const step = ctx.step;
    const f = E.form(step);
    const item = E.items(step)[0];
    const groove = step.groove || (step.sevenths ? 'shuffle' : 'rockSlow');
    const what = (step.taps || 'IV-V') === 'changes' ? 'the first bar of each new chord' : 'when the IV chord arrives, and again when the V does';
    const box = LS.h(`<div class="ls-ear ls-form">
      <div class="ls-q">The band plays ${f.rounds} time${f.rounds > 1 ? 's' : ''} round a 12-bar in ${esc(f.chords[0].replace(/7$/, ''))}. Tap ${esc(what)}.</div>
      <div class="ls-form-grid"></div>
      <button class="ls-tap" type="button" disabled>Tap <small>(or the space bar)</small></button>
      <div class="ls-why" hidden></div></div>`);
    ctx.el.appendChild(box);
    const $ = (sel) => box.querySelector(sel);
    let run = null;
    let taps = [];
    let timer = 0;
    // The 12 bars of a round, numbered, the current one lit. The chords stay hidden until the end.
    function drawGrid(cur = -1, result = null) {
      const round = cur >= 0 ? Math.floor(cur / 12) : 0;
      const cells = [];
      for (let b = 0; b < 12; b++) {
        const bar = round * 12 + b;
        const tg = result ? result.marks.filter((m) => m.bar % 12 === b) : [];
        const chord = result ? f.bars[b].chord : '';
        const state = tg.length ? (tg.every((m) => m.hit) ? 'hit' : 'miss') : '';
        cells.push(`<span class="ls-fb${bar === cur ? ' now' : ''}${state ? ` ${state}` : ''}"><small>${b + 1}</small>${esc(chord)}</span>`);
      }
      $('.ls-form-grid').innerHTML = cells.join('');
      if (cur >= 0) box.querySelector('.ls-q').dataset.round = String(round + 1);
    }
    const onKey = (e) => { if (e.code === 'Space' && run && !e.repeat && !/INPUT|TEXTAREA|BUTTON/.test(document.activeElement && document.activeElement.tagName)) { e.preventDefault(); tap(); } };
    function tap() {
      if (!run) return;
      const heard = ctx.sound.heardNow();
      taps.push((heard - run.t0) / run.beat);
      const b = $('.ls-tap');
      b.classList.remove('flash');
      void b.offsetWidth; // restart the flash
      b.classList.add('flash');
    }
    $('.ls-tap').addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
    document.addEventListener('keydown', onKey);
    const cleanup = () => { clearTimeout(timer); if (run) run.stop(); run = null; $('.ls-tap').disabled = true; ctx.setRunning(false); };
    async function start() {
      await ctx.sound.ensure();
      cleanup();
      taps = [];
      $('.ls-why').hidden = true;
      run = ctx.sound.play(null, {
        bpm: item.bpm, band: true, groove, chords: f.chords, passes: 1, countIn: 4,
        onBeat: (b) => { if (b % 4 === 0) drawGrid(b / 4); },
      });
      $('.ls-tap').disabled = false;
      ctx.setRunning(true);
      ctx.say('info', 'Listen and count the bars', `Tap ${what}.`);
      const end = run.t0 + f.bars.length * 4 * run.beat + TAP_GRACE * run.beat;
      timer = setTimeout(finish, Math.max(0, (end - ctx.sound.ctx.currentTime) * 1000 + 200));
    }
    const TAP_GRACE = E.TAP_LATE;
    function finish() {
      const g = E.gradeTaps(f, taps);
      cleanup();
      drawGrid(-1, g);
      const v = E.verdict(step, g.rounds.map((r) => ({ ok: r.ok })), step.pass && step.pass.score != null ? g : null);
      $('.ls-why').innerHTML = `<b>${v.passed ? 'Passed.' : 'Not yet.'}</b> ${g.hits} of ${f.targets.length} changes tapped${g.extras ? `, ${g.extras} tap${g.extras > 1 ? 's' : ''} where nothing changed` : ''}. ${f.progression === 'quick12' ? 'Quick change: bar 2 goes to the IV and back.' : 'The IV comes in bar 5, the V in bar 9.'}`;
      $('.ls-why').hidden = false;
      ctx.say(v.passed ? 'ok' : 'warn', v.passed ? 'Passed' : 'Not yet', v.need != null ? `${v.correct} of ${v.n} rounds right (${v.need} to pass).` : `${Math.round(v.score * 100)}% (${Math.round(step.pass.score * 100)}% to pass).`);
      ctx.report({ passed: v.passed, score: v.score, final: true });
    }
    drawGrid();
    const destroy = () => { cleanup(); document.removeEventListener('keydown', onKey); };
    return { graded: true, noMic: true, start, stop: cleanup, destroy, startLabel: 'Start the band' };
  }

  LS.register('ear', (ctx) => {
    const t = ctx.step.test;
    if (t === 'rhythmRecall') return rhythmRecall(ctx);
    if (t === 'form') return formTest(ctx);
    if (E.TESTS[t] && E.TESTS[t].options) return choiceTest(ctx);
    throw new Error(`no ear test "${t}"`);
  });
  LS.earScore = playScore;
})(window);
