// The Tuner page: a big gauge, a strobe, which way to turn the peg, and a ✓ for each string in tune.
// The pitch comes from the precise tuner (AudioEngine 'tune' readings from js/tunerengine.js, which
// also does the noise filter); what it means for the string you're tuning comes from TuneGuide
// (js/tuneguide.js).
(function () {
  'use strict';
  const T = window.Theory;
  const { TuneGuide, gaugeAngle } = window.TuneGuideLib;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode etc. */ }
    },
  };

  // What counts as in tune. ±2¢ by default (held 0.5 s: js/tuneguide.js): measured on real guitar
  // recordings (README, Tuner: "Tuning to a ✓"), a string held to ±1¢ often never got its ✓ (its
  // pitch wanders by a few cents for about its first second as it rings) and had to be plucked
  // again; at ±2¢ it nearly always does, sooner, and never for a string 5¢ or more out.
  const TOLS = [3, 2, 1, 0.3];
  const DEFAULT_TOL = 2;
  const stored = store.get('ff.tuner', {});
  const saved = { noise: true, ...stored, tol: DEFAULT_TOL };
  // A precision chosen by hand is kept (tolSet); one saved only alongside another setting, from
  // before ±2¢ was the default, isn't.
  if (stored.tolSet && TOLS.includes(stored.tol)) saved.tol = stored.tol;
  let tuningId = store.get('ff.settings', {}).tuning || 'standard';
  if (!T.TUNINGS[tuningId]) tuningId = 'standard';
  const tuning = () => T.TUNINGS[tuningId];
  const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
  const noteOf = (midi) => T.noteName(midi, tuning().flat);
  const octOf = (midi) => Math.floor(midi / 12) - 1;
  const strName = (s) => `${T.stringLongName(s, tuning())} string`;

  const engine = new window.AudioEngine();
  const panel = window.MicPanel.setup(engine, {
    store,
    preferFlat: () => tuning().flat,
    tuning,
    quietOption: false, // the tuner's engine hears an unplugged electric without it
    onInputChange: (kind) => {
      syncPrior();
      engine.setPrecise(!!kind);
      syncStart();
      if (kind) {
        $('micNote').textContent = kind === 'mic'
          ? 'Hold the guitar close to the mic, in a quiet room. Pluck one string at a time.'
          : 'Listening to your interface. Pluck one string at a time.';
        keepAwake(true);
        render(null);
      } else {
        keepAwake(false);
        lost();
      }
    },
  });

  const guide = new TuneGuide({ open: tuning().open, a4: panel.a4(), tolerance: saved.tol });

  // What the pitch engine is told: the tuning's open strings (to settle which octave a note is in),
  // the string being tuned if there is one, the reference pitch, and whether to filter out sounds
  // that aren't a plucked string (hum, fans, voices: see TunerEngine).
  function syncPrior() {
    const open = tuning().open;
    const pinned = guide.mode !== 'auto' && guide.pinned != null ? open[guide.pinned] : null;
    engine.setTuner({ strings: Object.values(open), pinned, a4: panel.a4(), noiseFilter: saved.noise });
  }

  // Strum all six (see the end of this file).
  const POLY_TOL = 3; // cents: in tune, in this view
  const POLY_SPAN = 30; // cents from the middle of a bar to its end
  let strumOn = false;
  let strumAttack = null; // the attack the readings belong to
  let nextStrumAt = Infinity;
  let lastLoud = 0;
  let poly = null; // the latest results, by string

  // ---------- the gauge ----------
  const R = 128;
  const polar = (deg, r) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [(r * Math.cos(a)).toFixed(2), (r * Math.sin(a)).toFixed(2)];
  };
  const arc = (d0, d1, r) => {
    const [x0, y0] = polar(d0, r);
    const [x1, y1] = polar(d1, r);
    return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  function drawScale() {
    const tol = guide.tolerance;
    const z = Math.max(1.2, gaugeAngle(tol)); // keep a sliver visible at ±0.3¢
    let svg = `<path class="tn-track" d="${arc(-62, 62, R)}"/>`;
    svg += `<path class="tn-near" d="${arc(-30, 30, R)}"/>`;
    svg += `<path class="tn-zone" d="${arc(-z, z, R)}"/>`;
    for (const c of [-50, -40, -30, -20, -10, -5, -2, 0, 2, 5, 10, 20, 30, 40, 50]) {
      const a = gaugeAngle(c);
      const major = [0, -50, 50, -10, 10].includes(c);
      const [x0, y0] = polar(a, R - (c === 0 ? 22 : major ? 14 : 8));
      const [x1, y1] = polar(a, R + 4);
      svg += `<line class="tn-tick${c === 0 ? ' zero' : ''}" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"/>`;
      if (major) {
        const [lx, ly] = polar(a, R + 16);
        svg += `<text class="tn-lbl" x="${lx}" y="${ly}">${c > 0 ? `+${c}` : c}</text>`;
      }
    }
    const [fx, fy] = polar(-48, R - 34);
    const [sx, sy] = polar(48, R - 34);
    svg += `<text class="tn-side" x="${fx}" y="${fy}">flat</text><text class="tn-side" x="${sx}" y="${sy}">sharp</text>`;
    $('tnScale').innerHTML = svg;
  }

  // ---------- strings ----------
  function drawStrings() {
    const tn = tuning();
    $('tnStrings').innerHTML = [6, 5, 4, 3, 2, 1].map((s) => `<button type="button" class="tn-str" data-s="${s}" aria-pressed="false">
      <span class="tn-str-note">${esc(noteOf(tn.open[s]))}<small>${octOf(tn.open[s])}</small></span>
      <span class="tn-str-num">${ORD[s]}</span><span class="tn-str-tick" aria-hidden="true">✓</span></button>`).join('');
    syncStrings();
  }
  function syncStrings(active = guide.current) {
    for (const b of $('tnStrings').querySelectorAll('.tn-str')) {
      const s = Number(b.dataset.s);
      const pinned = guide.mode !== 'auto' && guide.pinned === s;
      b.classList.toggle('done', guide.done.has(s));
      b.classList.toggle('current', s === active || pinned);
      b.setAttribute('aria-pressed', String(pinned));
      b.setAttribute('aria-label', `${strName(s)}${guide.done.has(s) ? ', in tune' : ''}`);
    }
  }
  $('tnStrings').addEventListener('click', (e) => {
    const b = e.target.closest('.tn-str');
    if (!b) return;
    const s = Number(b.dataset.s);
    pick(guide.mode === 'pin' && guide.pinned === s ? null : s);
    b.blur();
  });

  function pick(s) {
    stopStrum();
    guide.pin(s);
    syncPrior();
    syncMode();
    render(null);
    start();
  }

  // ---------- modes & options ----------
  function seg(id, value) {
    $(id).querySelectorAll('button').forEach((b) => {
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(b.dataset.value === String(value)));
    });
  }
  const syncMode = () => { seg('tnModeSeg', strumOn ? 'strum' : guide.mode); syncStrings(); };
  $('tnModeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    const m = b.dataset.value;
    if (m === 'auto') pick(null);
    else if (m === 'pin') pick(guide.current || guide.nextUndone() || 6);
    else if (m === 'strum') startStrum();
    else startGuide();
  });
  function startGuide() {
    stopStrum();
    guide.guide();
    syncPrior();
    syncMode();
    pauseFor(0, null);
    render(null);
    start();
  }
  $('tnGuide').addEventListener('click', (e) => { e.currentTarget.blur(); startGuide(); });

  seg('tnNoiseSeg', saved.noise ? 'on' : 'off');
  $('tnNoiseSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    saved.noise = b.dataset.value === 'on';
    store.set('ff.tuner', saved);
    seg('tnNoiseSeg', saved.noise ? 'on' : 'off');
    syncPrior();
  });

  seg('tnTolSeg', saved.tol);
  $('tnTolSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    saved.tol = Number(b.dataset.value);
    saved.tolSet = true;
    store.set('ff.tuner', saved);
    guide.setTolerance(saved.tol);
    seg('tnTolSeg', saved.tol);
    drawScale();
  });

  // Tuning: shared with the practice pages (ff.settings.tuning).
  $('tnTuning').innerHTML = Object.values(T.TUNINGS).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
  $('tnTuning').value = tuningId;
  $('tnTuning').addEventListener('change', (e) => {
    tuningId = e.target.value;
    store.set('ff.settings', { ...store.get('ff.settings', {}), tuning: tuningId });
    const mode = guide.mode;
    guide.setTuning(tuning().open);
    if (mode === 'guide') guide.guide();
    syncPrior();
    drawStrings();
    if (strumOn) { poly = null; drawPoly(); }
    render(null);
  });

  // Reference pitch: the same A4 the practice pages use for note detection.
  function setA4(v) {
    const a4 = panel.setA4(v);
    $('tnA4').textContent = a4;
    guide.setA4(a4);
    syncPrior();
  }
  $('tnA4').textContent = panel.a4();
  $('tnA4Down').addEventListener('click', () => setA4(panel.a4() - 1));
  $('tnA4Up').addEventListener('click', () => setA4(panel.a4() + 1));

  // ---------- start / stop ----------
  async function start() {
    if (engine.micOn) return;
    await panel.enable();
  }
  function syncStart() {
    $('tnStart').textContent = engine.micOn ? 'Stop' : 'Start tuning';
    $('tnStart').classList.toggle('btn-start', !engine.micOn);
    $('tnStart').classList.toggle('btn-ghost', engine.micOn);
    $('tnCard').dataset.state = engine.micOn ? 'on' : 'idle';
  }
  $('tnStart').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (engine.micOn) panel.disable(); else start();
  });
  syncStart();

  // Keep a phone's screen on while tuning.
  let wake = null;
  async function keepAwake(on) {
    try {
      if (on && !wake && navigator.wakeLock) {
        wake = await navigator.wakeLock.request('screen');
        wake.addEventListener('release', () => { wake = null; });
      } else if (!on && wake) { await wake.release(); wake = null; }
    } catch { /* not allowed (battery saver, iframe): fine */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && engine.micOn) keepAwake(true); });

  // ---------- reference tone ----------
  // A clean, exactly-pitched tone (oscillators, not the plucked synth, whose pitch is rounded to
  // whole samples). The tuner ignores the input while it plays, so it can't tune itself to it.
  let refWave = null;
  async function playRef() {
    const s = guide.current || guide.pinned || guide.nextUndone() || 6;
    if (guide.mode === 'auto' && guide.current == null) guide.current = s;
    await engine.init();
    const ctx = engine.ctx;
    if (!refWave) refWave = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.45, 0.25, 0.12, 0.06]));
    const f = guide.targetFreq(s);
    const t0 = ctx.currentTime + 0.02;
    const dur = 2.2;
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(refWave);
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.35, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(engine.out);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
    pauseFor(dur * 1000 + 250, `Listen: ${strName(s)}, ${noteOf(tuning().open[s])}${octOf(tuning().open[s])} (${f.toFixed(2)} Hz). Then pluck yours.`);
    syncStrings(s);
    showTarget(s, null);
  }
  $('tnRef').addEventListener('click', (e) => { e.currentTarget.blur(); playRef(); });

  // ---------- readings ----------
  let pausedUntil = 0;
  let lastReading = 0;
  let reading = null; // { cents, ok } for the strobe
  function pauseFor(ms, text) {
    pausedUntil = performance.now() + ms;
    guide.silence();
    if (text) say('info', text);
  }

  engine.on('tune', (r) => {
    if (strumOn) return;
    // While the reference tone plays (or just after a string got its ✓), the engine starts afresh
    // all the time: it mustn't carry on with the tone, or with the string still ringing.
    if (performance.now() < pausedUntil) { if (engine.tuner) engine.tuner.reset(); return; }
    if (r.freq == null) return;
    const { t, freq, spread } = r;
    // Guide mode: the string you just tuned may still be ringing. Say so instead of reading it
    // against the next string.
    if (guide.mode === 'guide' && guide.pinned != null) {
      const near = guide.nearestString(freq);
      if (near !== guide.pinned && guide.done.has(near) && Math.abs(1200 * Math.log2(freq / guide.targetFreq(near))) < 30) {
        lastReading = performance.now();
        say('info', `That’s the ${strName(near)}, already in tune. Now pluck the <b>${esc(strName(guide.pinned))}</b>.`);
        return;
      }
    }
    const g = guide.push({ freq, spread, t });
    if (g.justTuned) syncPrior(); // guide mode moves on to the next string
    lastReading = performance.now();
    render(g, freq);
  });

  engine.on('frame', (info) => {
    if (!engine.micOn) return;
    if (strumOn) { strumFrame(info); return; }
    if (lastReading && performance.now() - lastReading > 450) lost();
  });

  function lost() {
    if (!lastReading) return;
    lastReading = 0;
    reading = null;
    guide.silence();
    $('tnNeedle').classList.remove('live', 'good', 'close', 'off');
    $('tnCents').textContent = ' ';
    $('tnHold').style.width = '0%';
    if (performance.now() >= pausedUntil) render(null);
  }

  function showTarget(s, freq) {
    if (s == null) {
      $('tnNote').innerHTML = '–';
      $('tnString').textContent = guide.mode === 'auto' ? 'Pluck any open string' : '';
      $('tnFreq').innerHTML = '&nbsp;';
      return;
    }
    const m = tuning().open[s];
    $('tnNote').innerHTML = `${esc(noteOf(m))}<small>${octOf(m)}</small>`;
    $('tnString').textContent = `${strName(s)} · ${ORD[s]}`;
    $('tnFreq').textContent = `Target ${guide.targetFreq(s).toFixed(2)} Hz${freq ? ` · yours ${freq.toFixed(2)} Hz` : ''}`;
  }

  function say(kind, html) {
    $('tnSay').dataset.kind = kind;
    $('tnSayIcon').textContent = { up: '↑', down: '↓', ok: '✓', far: '!', info: '' }[kind] || '';
    $('tnSayText').innerHTML = html;
  }

  let flashUntil = 0;
  function render(g, freq) {
    if (strumOn) { sayStrum(); return; }
    const now = performance.now();
    if (!g || g.string == null) {
      reading = null;
      showTarget(guide.mode === 'auto' ? null : guide.pinned, null);
      syncStrings();
      if (now < flashUntil) return;
      if (!engine.micOn) say('info', 'Press <b>Start tuning</b>, then pluck a string.');
      else if (guide.allDone) say('ok', 'All strings in tune. Go round once more to be sure: <b>Guide me</b>.');
      else if (guide.mode === 'auto') {
        say('info', panel.inputKind() === 'mic'
          ? 'Pluck any open string and let it ring. Electric, not plugged in? Hold the device close, its mic towards the strings.'
          : 'Pluck any open string and let it ring.');
      }
      else say('info', `Pluck the <b>${esc(strName(guide.pinned))}</b> and let it ring.`);
      return;
    }
    const { string: s, cents, semis, action, far, hold } = g;
    showTarget(s, freq);
    syncStrings(s);
    const tol = guide.tolerance;
    const ac = Math.abs(cents);
    const needle = $('tnNeedle');
    needle.style.transform = `rotate(${gaugeAngle(cents).toFixed(2)}deg)`;
    needle.classList.add('live');
    needle.classList.toggle('good', ac <= tol);
    needle.classList.toggle('close', ac > tol && ac <= 10);
    needle.classList.toggle('off', ac > 10);
    const dp = tol < 1 ? 2 : 1;
    $('tnCents').textContent = far ? `${semis > 0 ? '+' : '−'}${Math.abs(semis).toFixed(1)} semitones`
      : `${cents > 0.004 ? '+' : cents < -0.004 ? '−' : ''}${ac.toFixed(dp)}¢`;
    $('tnCents').dataset.state = ac <= tol ? 'good' : ac <= 10 ? 'close' : 'off';
    $('tnHold').style.width = `${Math.round(hold * 100)}%`;
    reading = { cents, ok: ac <= tol && hold > 0 };

    if (g.justTuned) {
      const next = guide.mode === 'guide' ? guide.pinned : null;
      flashUntil = now + 1400;
      if (g.finished) {
        say('ok', `<b>All ${Object.keys(tuning().open).length} strings in tune.</b> Tuning one pulls on the others, so go round once more: <b>Guide me</b>.`);
      } else if (next) {
        say('ok', `<b>${esc(strName(s))} in tune.</b> Next: the ${esc(strName(next))}.`);
        pauseFor(1400, null);
      } else {
        say('ok', `<b>${esc(strName(s))} in tune.</b>`);
      }
      syncStrings(next || s);
      return;
    }
    if (now < flashUntil) return;
    if (action === 'ok') {
      say('ok', guide.done.has(s) ? `<b>In tune.</b> ${guide.allDone ? '' : 'Pluck the next string.'}` : 'Right there. Keep it ringing…');
    } else if (far) {
      const n = Math.round(Math.abs(semis));
      const steps = `${n} semitone${n === 1 ? '' : 's'}`;
      if (action === 'up') say('far', `About ${steps} low: <b>tighten</b>, a bit at a time.`);
      else say('far', `About ${steps} high: <b>loosen</b> it. A string tuned too high can snap.`);
    } else if (action === 'up') {
      say('up', ac > 10 ? '<b>Tighten</b> to tune up.' : '<b>Tighten</b> a touch: nearly there.');
    } else {
      say('down', ac > 10 ? '<b>Loosen</b> a little past the note, then tighten back up to it.' : '<b>A touch sharp.</b> Loosen slightly below, then come up to it.');
    }
  }

  // ---------- the strobe ----------
  // Stripes drift right when sharp and left when flat, faster the further off, and stand still in tune.
  let strobeX = 0;
  let lastSpin = 0;
  function spin(now) {
    const dt = lastSpin ? Math.min(0.1, (now - lastSpin) / 1000) : 0;
    lastSpin = now;
    const strobe = $('tnStrobe');
    if (reading) {
      strobeX += Math.max(-50, Math.min(50, reading.cents)) * 8 * dt;
      strobe.style.backgroundPositionX = `${strobeX.toFixed(2)}px`;
    }
    strobe.classList.toggle('live', !!reading);
    strobe.classList.toggle('good', !!reading && reading.ok);
    requestAnimationFrame(spin);
  }
  requestAnimationFrame(spin);

  // ---------- keys ----------
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, select, textarea')) return;
    const k = e.key.toLowerCase();
    if (/^[1-6]$/.test(k)) pick(Number(k));
    else if (k === 'a') pick(null);
    else if (k === 'g') startGuide();
    else if (k === 'r') playRef();
    else if (k === 's') startStrum();
    else return;
    e.preventDefault();
  });

  // ---------- strum all six ----------
  // One spectrum of the strum (js/polytune.js) gives every string at once: a quick look before the
  // single-string tuner. It reads ~0.7 s of sound starting just after the strum's attack, then again
  // every 0.3 s while the strings ring, so turning a peg shows up without strumming again.

  function drawPoly() {
    const tn = tuning();
    $('tnPolyCols').innerHTML = [6, 5, 4, 3, 2, 1].map((s) => `<div class="tn-pcol" data-s="${s}" role="listitem" tabindex="0" aria-label="${esc(strName(s))}">
      <div class="tn-pval">–</div>
      <div class="tn-pbar" aria-hidden="true"><div class="tn-pzone"></div><div class="tn-pmid"></div><div class="tn-pneedle"></div></div>
      <div class="tn-pdir">&nbsp;</div>
      <div class="tn-pnote">${esc(noteOf(tn.open[s]))}<small>${octOf(tn.open[s])}</small></div></div>`).join('');
  }
  const pickCol = (e) => {
    const c = e.target.closest('.tn-pcol');
    if (c && (e.type === 'click' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(Number(c.dataset.s)); }
  };
  $('tnPolyCols').addEventListener('click', pickCol);
  $('tnPolyCols').addEventListener('keydown', pickCol);

  function startStrum() {
    if (strumOn) return;
    strumOn = true;
    poly = null;
    strumAttack = engine.tracker ? engine.tracker.lastOnsetT : null; // a strum before now doesn't count
    nextStrumAt = Infinity;
    reading = null;
    $('tnCard').classList.add('strum');
    $('tnPoly').hidden = false;
    drawPoly();
    syncMode();
    sayStrum();
    start().then(() => { engine.setStrum(true); if (strumAttack == null && engine.tracker) strumAttack = engine.tracker.lastOnsetT; });
  }

  function stopStrum() {
    if (!strumOn) return;
    strumOn = false;
    $('tnCard').classList.remove('strum');
    $('tnPoly').hidden = true;
    if (engine.tuner) engine.tuner.reset();
  }

  function strumFrame(info) {
    const tr = engine.tracker;
    const now = performance.now();
    if (info.loud) lastLoud = now;
    if (tr.lastOnsetT !== strumAttack && tr.lastOnsetT > -Infinity) {
      // A new strum: wait until the window holds only sound from after its attack.
      strumAttack = tr.lastOnsetT;
      nextStrumAt = strumAttack + 0.1 + engine.strumSeconds;
    }
    if (info.t >= nextStrumAt && info.loud) {
      nextStrumAt = info.t + 0.3;
      const buf = engine.readStrum();
      if (!buf) return;
      const an = new window.PolyTune.StrumAnalyzer({ sampleRate: buf.sampleRate, open: tuning().open, a4: panel.a4() });
      poly = {};
      for (const r of an.analyze(buf.x)) poly[r.s] = r;
      showPoly(true);
      sayStrum();
    } else if (poly && now - lastLoud > 600 && !$('tnPolyCols').dataset.stale) {
      showPoly(false);
    }
  }

  function polyState(r) {
    if (!r || !r.heard || r.cents == null) return '';
    if (r.far) return 'far';
    const a = Math.abs(r.cents);
    return a <= POLY_TOL ? 'good' : a <= 10 ? 'close' : 'off';
  }

  function showPoly(live) {
    $('tnPolyCols').dataset.stale = live ? '' : '1';
    for (const col of $('tnPolyCols').querySelectorAll('.tn-pcol')) {
      const s = Number(col.dataset.s);
      const r = poly && poly[s];
      const st = polyState(r);
      col.dataset.state = st;
      col.classList.toggle('live', !!st && live);
      col.classList.toggle('stale', !!st && !live);
      const val = col.querySelector('.tn-pval');
      const dir = col.querySelector('.tn-pdir');
      if (!st) { val.textContent = '–'; dir.innerHTML = '&nbsp;'; continue; }
      const c = r.cents;
      const shown = st === 'far' ? (c < 0 ? -POLY_SPAN : POLY_SPAN) : Math.max(-POLY_SPAN, Math.min(POLY_SPAN, c));
      col.querySelector('.tn-pneedle').style.top = `${50 - (50 * shown) / POLY_SPAN}%`;
      val.textContent = st === 'far' ? (c < 0 ? 'low!' : 'high!') : `${c > 0.05 ? '+' : c < -0.05 ? '−' : ''}${Math.abs(c).toFixed(1)}`;
      dir.textContent = st === 'good' ? '✓' : c < 0 ? '↑ tighten' : '↓ loosen';
      col.setAttribute('aria-label', `${strName(s)}: ${st === 'good' ? 'in tune' : st === 'far' ? `far too ${c < 0 ? 'low' : 'high'}` : `${Math.abs(c).toFixed(1)} cents ${c < 0 ? 'flat' : 'sharp'}`}`);
    }
  }

  function sayStrum() {
    if (!engine.micOn) { say('info', 'Press <b>Start tuning</b>, then strum all six open strings.'); return; }
    const rs = poly ? Object.values(poly).filter((r) => r.heard && r.cents != null) : [];
    if (!rs.length) { say('info', 'Strum all six open strings and let them ring.'); return; }
    const far = rs.find((r) => r.far);
    if (far) {
      say('far', `The <b>${esc(strName(far.s))}</b> is far too ${far.cents < 0 ? 'low' : 'high'} to read in a strum. Tap it to tune it on its own first.`);
      return;
    }
    const worst = rs.reduce((a, r) => (Math.abs(r.cents) > Math.abs(a.cents) ? r : a));
    if (Math.abs(worst.cents) <= POLY_TOL) {
      say('ok', `<b>All within ${POLY_TOL}¢.</b> For the last cent, tap a string, or <b>Guide me</b>.`);
      return;
    }
    const n = Math.abs(worst.cents).toFixed(0);
    say(worst.cents < 0 ? 'up' : 'down', `Most out: the <b>${esc(strName(worst.s))}</b>, ${n}¢ ${worst.cents < 0 ? 'flat: <b>tighten</b> it' : 'sharp: <b>loosen</b> it a little past, then come up'}. The bars follow while it rings; strum again any time.`);
  }

  syncPrior();
  drawScale();
  drawStrings();
  syncMode();
  render(null);
})();
