// UI controller for the Tone lab (tonelab.html): the guitar's switch and knobs, the amp's knobs, the
// Web Audio graph that plays the model, and the four views (the waveform at each stage, a scope, the
// spectrum, the frequency response).
//
// The model (strings, circuit, tone stack, gain stages, cabinets) is js/tonelab.js; this file turns it
// into nodes: each selected pickup's circuit response becomes a ConvolverNode's impulse response, and
// so does the tone stack; the gain stages are WaveShaperNodes (4× oversampled) between filters, in the
// order of each amp's circuit. Settings are kept in this browser under ff.tonelab.
(function () {
  'use strict';
  const TL = window.ToneLab;
  const BL = window.BandLib;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const db = (c) => 20 * Math.log10(Math.max(1e-9, TL.cabs(c)));

  // ---------- settings ----------
  const store = {
    get(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } },
  };
  const saved = store.get('ff.tonelab', {});
  const S = {
    source: 'synth', guitar: 'lp', amp: 'fender', katanaType: 'crunch', cab: true, cablePf: 500, wiring: 'modern',
    shape: 'e', loop: false, pick: 90, vel: 80, hard: 60, listen: 50, liveDb: 0, time: '25', scope: 'out',
    guitars: {}, amps: {},
    ...saved,
  };
  for (const [gid, g] of Object.entries(TL.GUITARS)) {
    S.guitars[gid] = { sel: g.sel, knobs: Object.fromEntries(g.knobs.map(([id]) => [id, 10])), ...(S.guitars[gid] || {}) };
  }
  for (const [aid, a] of Object.entries(TL.AMPS)) {
    S.amps[aid] = { ...Object.fromEntries(a.knobs.map(([id, , d]) => [id, d])), ...(S.amps[aid] || {}) };
  }
  const save = () => store.set('ff.tonelab', S);
  const gState = () => ({ ...S.guitars[S.guitar], cablePf: S.cablePf, wiring50s: S.wiring === '50s' });

  // ---------- knobs ----------
  // A rotary knob, 0–10: drag up or down, the wheel, or the arrow keys; double-click for its default.
  function knob(id, label, value, onChange, def = value) {
    const el = document.createElement('div');
    el.className = 'tl-knob';
    el.innerHTML = `<div class="tl-dial" role="slider" tabindex="0" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="10">
        <svg viewBox="0 0 64 64" aria-hidden="true"><path class="tl-arc" d=""></path><path class="tl-arc-on" d=""></path>
        <circle class="tl-cap" cx="32" cy="32" r="19"></circle><line class="tl-ptr" x1="32" y1="32" x2="32" y2="16"></line></svg></div>
      <div class="tl-knob-val"></div><div class="tl-knob-label">${esc(label)}</div>`;
    const dial = el.querySelector('.tl-dial');
    const arc = (a0, a1) => {
      const p = (a) => [32 + 26 * Math.sin(a), 32 - 26 * Math.cos(a)];
      const [x0, y0] = p(a0);
      const [x1, y1] = p(a1);
      return `M${x0.toFixed(2)} ${y0.toFixed(2)} A26 26 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
    };
    const A0 = -0.75 * Math.PI;
    const A1 = 0.75 * Math.PI;
    el.querySelector('.tl-arc').setAttribute('d', arc(A0, A1));
    let v = value;
    const draw = () => {
      const a = A0 + (v / 10) * (A1 - A0);
      el.querySelector('.tl-arc-on').setAttribute('d', v > 0.05 ? arc(A0, a) : '');
      el.querySelector('.tl-ptr').setAttribute('transform', `rotate(${(a * 180) / Math.PI} 32 32)`);
      el.querySelector('.tl-knob-val').textContent = v.toFixed(1);
      dial.setAttribute('aria-valuenow', v.toFixed(1));
    };
    const set = (nv) => { nv = Math.round(clamp(nv, 0, 10) * 10) / 10; if (nv === v) return; v = nv; draw(); onChange(v); };
    dial.addEventListener('pointerdown', (e) => {
      dial.setPointerCapture(e.pointerId);
      const y0 = e.clientY;
      const v0 = v;
      const move = (ev) => set(v0 + ((y0 - ev.clientY) / 150) * 10 * (ev.shiftKey ? 0.2 : 1));
      const up = () => { dial.removeEventListener('pointermove', move); dial.removeEventListener('pointerup', up); };
      dial.addEventListener('pointermove', move);
      dial.addEventListener('pointerup', up);
      e.preventDefault();
    });
    dial.addEventListener('wheel', (e) => { e.preventDefault(); set(v + (e.deltaY < 0 ? 0.5 : -0.5)); }, { passive: false });
    dial.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 1 : 0.5;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); set(v + step); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); set(v - step); }
      else if (e.key === 'Home') set(0);
      else if (e.key === 'End') set(10);
    });
    dial.addEventListener('dblclick', () => set(def));
    draw();
    el.dataset.k = id;
    return el;
  }

  // ---------- audio ----------
  const engine = new window.AudioEngine();
  let G = null;
  let sr = 48000;
  const IR_GUITAR = 4096;
  const IR_STACK = 8192;

  // A convolver that changes its impulse response without a click: two, crossfaded.
  function swapConv(ctx, input, output) {
    const a = { c: ctx.createConvolver(), g: ctx.createGain() };
    const b = { c: ctx.createConvolver(), g: ctx.createGain() };
    for (const x of [a, b]) { x.c.normalize = false; input.connect(x.c).connect(x.g).connect(output); x.g.gain.value = 0; }
    let cur = a;
    return {
      set(ir) {
        const next = cur === a ? b : a;
        const buf = ctx.createBuffer(1, ir.length, ctx.sampleRate);
        buf.copyToChannel(ir, 0);
        next.c.buffer = buf;
        const t = ctx.currentTime;
        next.g.gain.cancelScheduledValues(t); next.g.gain.setValueAtTime(next.g.gain.value, t); next.g.gain.linearRampToValueAtTime(1, t + 0.04);
        cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(cur.g.gain.value, t); cur.g.gain.linearRampToValueAtTime(0, t + 0.04);
        cur = next;
      },
    };
  }
  const analyser = (ctx) => { const a = ctx.createAnalyser(); a.fftSize = 8192; a.smoothingTimeConstant = 0.6; return a; };

  async function ensureAudio() {
    await engine.init();
    if (G) return G;
    const ctx = engine.ctx;
    sr = ctx.sampleRate;
    // pickups: up to three, each into its circuit
    const stringSum = ctx.createGain();
    const guitarOut = ctx.createGain();
    const pick = {};
    for (const key of ['neck', 'middle', 'bridge']) {
      const inp = ctx.createGain();
      const on = ctx.createGain();
      inp.connect(on);
      on.connect(stringSum);
      pick[key] = { inp, on, conv: swapConv(ctx, on, guitarOut) };
    }
    // my guitar: straight to the amp, in volts
    const live = ctx.createGain();
    live.gain.value = 0;
    engine.input.connect(live).connect(guitarOut);
    const ampIn = ctx.createGain();
    guitarOut.connect(ampIn);
    const taps = { string: analyser(ctx), guitar: analyser(ctx), pre: analyser(ctx), out: analyser(ctx) };
    stringSum.connect(taps.string);
    guitarOut.connect(taps.guitar);
    const ampOut = ctx.createGain();
    ampOut.connect(taps.out);
    // listening: level, then a limiter
    const listen = ctx.createGain();
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -6; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1;
    ampOut.connect(listen).connect(lim).connect(engine.out);
    const room = ctx.createConvolver();
    room.buffer = BL.renderRoom(ctx, 2.2);
    const roomGain = ctx.createGain();
    room.connect(roomGain).connect(ampOut);
    G = { ctx, pick, stringSum, guitarOut, live, ampIn, taps, ampOut, listen, room, roomGain, amp: null, sources: new Set() };
    applyGuitar();
    buildAmp();
    applySource();
    applyListen();
    return G;
  }

  // ---------- the guitar: each selected pickup's circuit as an impulse response ----------
  let net = null;
  function applyGuitar() {
    net = TL.guitarNet(S.guitar, gState());
    renderResp();
    if (!G) return;
    const keys = Object.keys(TL.GUITARS[S.guitar].pickups);
    for (const key of ['neck', 'middle', 'bridge']) {
      const on = keys.includes(key) && net.on.includes(key);
      G.pick[key].on.gain.setTargetAtTime(on ? 1 : 0, G.ctx.currentTime, 0.01);
      if (on) G.pick[key].conv.set(TL.impulse((f) => TL.guitarH(net, f)[key], IR_GUITAR, sr));
    }
  }

  // ---------- the amp ----------
  let chainNow = null;
  function ampSettings() { return TL.ampChain(S.amp, S.amps[S.amp], S.katanaType); }

  // Builds the amp's nodes from its chain. Knob turns that keep the chain's shape update in place.
  function buildAmp() {
    if (!G) { chainNow = ampSettings(); renderResp(); return; }
    const ctx = G.ctx;
    if (G.amp) { try { G.ampIn.disconnect(); } catch { /* */ } for (const n of G.amp.nodes) { try { n.disconnect(); } catch { /* */ } } }
    const amp = ampSettings();
    chainNow = amp;
    const nodes = [];
    const blocks = [];
    let at = G.ampIn;
    const link = (n) => { at.connect(n); nodes.push(n); at = n; return n; };
    for (const b of amp.chain) {
      if (b === amp.chain.find((x) => x.type === 'power')) link(ctx.createGain()).connect(G.taps.pre); // the pre-amp tap
      if (b.type === 'stage') {
        const hp = link(new BiquadFilterNode(ctx, { type: 'highpass', frequency: b.hp, Q: 0.5 }));
        const range = TL.stageRange(b);
        const pre = link(new GainNode(ctx, { gain: 1 / range }));
        const sh = link(new WaveShaperNode(ctx, { curve: TL.stageCurve(b, range), oversample: '4x' }));
        const lp = link(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: b.lp, Q: 0.5 }));
        blocks.push({ b, hp, pre, sh, lp });
      } else if (b.type === 'stack') {
        const inp = link(ctx.createGain());
        const out = ctx.createGain();
        const conv = swapConv(ctx, inp, out);
        conv.set(TL.impulse((f) => TL.stackH(b.coefs, f), IR_STACK, sr));
        nodes.push(out);
        at = out;
        blocks.push({ b, conv });
      } else if (b.type === 'pot' || b.type === 'pad') {
        blocks.push({ b, g: link(new GainNode(ctx, { gain: b.value })) });
      } else if (b.type === 'power') {
        const range = TL.powerRange(b);
        link(new GainNode(ctx, { gain: 1 / range }));
        link(new WaveShaperNode(ctx, { curve: TL.powerCurve(b, range), oversample: '4x' }));
        blocks.push({ b });
      } else if (b.type === 'presence') {
        blocks.push({ b, f: link(new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 3500, gain: b.db })) });
      } else if (b.type === 'cut') {
        blocks.push({ b, f: link(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: b.hz, Q: 0.7 })) });
      }
    }
    // the cabinet
    const cabNodes = [];
    if (S.cab && amp.cab) for (const [type, f, q, g] of TL.CABS[amp.cab].eq) cabNodes.push(link(new BiquadFilterNode(ctx, { type, frequency: f, Q: q, gain: g })));
    const out = link(new GainNode(ctx, { gain: 3 * amp.outGain }));
    out.connect(G.ampOut);
    const send = new GainNode(ctx, { gain: amp.reverb });
    out.connect(send).connect(G.room);
    nodes.push(send);
    G.amp = { nodes, blocks, out, send, shape: shapeOf(amp) };
    renderResp();
  }
  const shapeOf = (amp) => `${amp.base}|${amp.chain.map((b) => b.type).join(',')}|${S.cab && amp.cab ? amp.cab : '-'}`;

  function applyAmp() {
    const amp = ampSettings();
    if (!G || !G.amp || G.amp.shape !== shapeOf(amp)) { buildAmp(); return; }
    chainNow = amp;
    const t = G.ctx.currentTime;
    amp.chain.forEach((b, i) => {
      const blk = G.amp.blocks[i];
      if (b.type === 'stack') blk.conv.set(TL.impulse((f) => TL.stackH(b.coefs, f), IR_STACK, sr));
      else if (b.type === 'pot' || b.type === 'pad') blk.g.gain.setTargetAtTime(b.value, t, 0.02);
      else if (b.type === 'presence') blk.f.gain.setTargetAtTime(b.db, t, 0.02);
      else if (b.type === 'cut') blk.f.frequency.setTargetAtTime(b.hz, t, 0.02);
      else if (b.type === 'stage' && blk.b.gain !== b.gain) { blk.sh.curve = TL.stageCurve(b, TL.stageRange(b)); blk.b = b; }
    });
    G.amp.out.gain.setTargetAtTime(3 * amp.outGain, t, 0.02);
    G.amp.send.gain.setTargetAtTime(amp.reverb, t, 0.02);
    renderResp();
  }

  function applyListen() {
    $('tlListen').value = S.listen;
    $('tlListenVal').textContent = `${S.listen}%`;
    if (G) G.listen.gain.setTargetAtTime((S.listen / 100) ** 2 * 1.5, G.ctx.currentTime, 0.02);
  }

  function applySource() {
    const live = S.source === 'live';
    setSeg('tlSourceSeg', S.source);
    $('tlSynthBox').hidden = live;
    $('tlLiveBox').hidden = !live;
    document.querySelector('[data-tap="string"]').classList.toggle('off', live);
    $('tlLiveScale').value = S.liveDb;
    $('tlLiveScaleVal').textContent = `${(10 ** (S.liveDb / 20)).toFixed(2)} V`;
    if (!G) return;
    G.live.gain.setTargetAtTime(live ? 10 ** (S.liveDb / 20) : 0, G.ctx.currentTime, 0.02);
    if (live) stopAll();
  }

  // ---------- playing the modelled guitar ----------
  const renders = new Map(); // what was plucked → { buffer }
  let loopTimer = null;
  function emfBuffer() {
    const key = [S.guitar, S.shape, S.pick, S.vel, S.hard].join('|');
    if (renders.has(key)) return renders.get(key);
    const emf = TL.pluck(S.guitar, TL.shapeNotes(S.shape, S.vel / 100), { sr, dur: 2.6, pick: S.pick / 1000, hard: S.hard / 100, fmax: 8500 });
    const keys = Object.keys(emf);
    const buf = G.ctx.createBuffer(keys.length, emf[keys[0]].length, sr);
    keys.forEach((k, i) => buf.copyToChannel(emf[k], i));
    const r = { buf, keys };
    renders.set(key, r);
    if (renders.size > 24) renders.delete(renders.keys().next().value);
    return r;
  }
  function stopAll() {
    if (loopTimer) { clearTimeout(loopTimer); loopTimer = null; }
    if (!G) return;
    for (const s of G.sources) { try { s.stop(); } catch { /* */ } }
    G.sources.clear();
  }
  async function play() {
    await ensureAudio();
    if (S.source !== 'synth') return;
    const r = emfBuffer();
    const ctx = G.ctx;
    const src = ctx.createBufferSource();
    src.buffer = r.buf;
    const split = ctx.createChannelSplitter(r.keys.length);
    src.connect(split);
    r.keys.forEach((k, i) => split.connect(G.pick[k].inp, i));
    // fade the previous pluck out, like a string being stopped
    for (const s of G.sources) { try { s.stop(ctx.currentTime + 0.03); } catch { /* */ } }
    G.sources.clear();
    src.start();
    G.sources.add(src);
    src.onended = () => G.sources.delete(src);
    if (loopTimer) clearTimeout(loopTimer);
    if (S.loop) loopTimer = setTimeout(play, S.shape === 'lick' ? 2400 : 2000);
  }

  // ---------- views ----------
  const COLORS = { string: '#a1a1aa', guitar: '#14b8a6', pre: '#f5a524', out: '#e9dfc8' };
  const bufs = {};
  let frozen = false;
  function sizeCanvas(cv) {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(cv.clientWidth * dpr));
    const h = Math.max(1, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return { g: cv.getContext('2d'), w, h, dpr };
  }
  // A window of the tap's signal that starts on a rising zero crossing (after the biggest recent peak
  // has passed half-way), so a steady note stands still on screen. → { data, peak }
  function trace(tap, ms) {
    const an = G.taps[tap];
    const N = an.fftSize;
    const d = bufs[tap] || (bufs[tap] = new Float32Array(N));
    if (!frozen) an.getFloatTimeDomainData(d);
    const W = Math.min(N - 1, Math.round((ms / 1000) * sr));
    let peak = 0;
    for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(d[i]));
    let start = 0;
    const th = peak * 0.05;
    for (let i = 1; i < N - W; i++) if (d[i - 1] <= 0 && d[i] > 0 && d[Math.min(N - 1, i + 8)] > th) { start = i; break; }
    return { data: d.subarray(start, start + W), peak };
  }
  function drawTrace(cv, tap, ms, { grid = false } = {}) {
    const { g, w, h, dpr } = sizeCanvas(cv);
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.07)';
    g.lineWidth = 1;
    if (grid) {
      for (let k = 1; k < 10; k++) { const x = Math.round((k / 10) * w) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let k = 1; k < 4; k++) { const y = Math.round((k / 4) * h) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    } else { g.beginPath(); g.moveTo(0, h / 2 + 0.5); g.lineTo(w, h / 2 + 0.5); g.stroke(); }
    if (!G) return 0;
    const { data, peak } = trace(tap, ms);
    if (peak < 1e-5) return peak;
    const scale = (h * 0.45) / peak;
    g.strokeStyle = COLORS[tap];
    g.lineWidth = 1.6 * dpr;
    g.beginPath();
    for (let i = 0; i < data.length; i++) {
      const x = (i / (data.length - 1)) * w;
      const y = h / 2 - data[i] * scale;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.stroke();
    return peak;
  }
  const fmtV = (v, tap) => (tap === 'out' ? `peak ${(v).toFixed(2)} (full scale 1)` : v >= 1 ? `±${v.toFixed(2)} V` : `±${(v * 1000).toFixed(0)} mV`);

  function drawSpectrum() {
    const cv = $('tlSpec');
    const { g, w, h, dpr } = sizeCanvas(cv);
    g.clearRect(0, 0, w, h);
    const f0 = 40;
    const f1 = 16000;
    const xOf = (f) => (Math.log(f / f0) / Math.log(f1 / f0)) * w;
    const yOf = (d) => h - ((d + 110) / 100) * h;
    g.fillStyle = '#71717a';
    g.font = `${11 * dpr}px ui-monospace, monospace`;
    for (const f of [100, 1000, 10000]) { const x = xOf(f); g.fillRect(x, 0, 1, h); g.fillText(f >= 1000 ? `${f / 1000}k` : String(f), x + 3, h - 4); }
    if (!G) return;
    for (const tap of ['guitar', 'out']) {
      const an = G.taps[tap];
      const d = new Float32Array(an.frequencyBinCount);
      an.getFloatFrequencyData(d);
      g.strokeStyle = tap === 'out' ? COLORS.out : 'rgba(20,184,166,0.7)';
      g.lineWidth = (tap === 'out' ? 1.6 : 1.2) * dpr;
      g.beginPath();
      let first = true;
      for (let k = 1; k < d.length; k++) {
        const f = (k * sr) / an.fftSize;
        if (f < f0 || f > f1) continue;
        const x = xOf(f);
        const y = yOf(d[k]);
        if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y);
      }
      g.stroke();
    }
  }

  // The frequency response: guitar (each selected pickup), tone stack, cabinet, and the three together.
  function renderResp() {
    const cv = $('tlResp');
    if (!cv) return;
    const { g, w, h, dpr } = sizeCanvas(cv);
    g.clearRect(0, 0, w, h);
    const f0 = 40;
    const f1 = 16000;
    const top = 15;
    const bot = -45;
    const xOf = (f) => (Math.log(f / f0) / Math.log(f1 / f0)) * w;
    const yOf = (d) => ((top - clamp(d, bot - 5, top + 5)) / (top - bot)) * h;
    g.font = `${11 * dpr}px ui-monospace, monospace`;
    g.fillStyle = '#71717a';
    for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) { const x = xOf(f); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x, 0, 1, h); g.fillStyle = '#71717a'; g.fillText(f >= 1000 ? `${f / 1000}k` : String(f), x + 3, h - 4); }
    for (let d = top - 5; d >= bot; d -= 10) { const y = yOf(d); g.fillStyle = d === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.07)'; g.fillRect(0, y, w, 1); g.fillStyle = '#71717a'; g.fillText(`${d} dB`, 4, y - 3); }
    const live = S.source === 'live';
    const amp = chainNow || ampSettings();
    const stack = amp.chain.find((b) => b.type === 'stack');
    const freqs = [];
    for (let f = f0; f <= f1; f *= 1.03) freqs.push(f);
    const curves = [];
    let guitarSum = null;
    if (!live && net) {
      const hs = freqs.map((f) => TL.guitarH(net, f));
      guitarSum = hs.map((x) => Object.values(x).reduce((a, c) => TL.cadd(a, c), [0, 0]));
      curves.push({ name: `Guitar (${TL.GUITARS[S.guitar].positions[S.guitars[S.guitar].sel].label.toLowerCase()})`, color: COLORS.guitar, d: guitarSum.map(db) });
    }
    const st = freqs.map((f) => (stack ? TL.stackH(stack.coefs, f) : [1, 0]));
    curves.push({ name: 'Tone stack', color: COLORS.pre, d: st.map(db) });
    const cabOn = S.cab && amp.cab;
    const cb = freqs.map((f) => (cabOn ? TL.cabH(amp.cab, f, sr) : [1, 0]));
    if (cabOn) curves.push({ name: 'Cabinet', color: '#a855f7', d: cb.map(db) });
    const tot = freqs.map((_, i) => db(TL.cmul(TL.cmul(guitarSum ? guitarSum[i] : [1, 0], st[i]), cb[i])));
    const mx = Math.max(...tot);
    curves.push({ name: 'Total (scaled to 0 dB)', color: COLORS.out, d: tot.map((v) => v - mx), thick: true });
    for (const c of curves) {
      g.strokeStyle = c.color;
      g.lineWidth = (c.thick ? 2.4 : 1.6) * dpr;
      g.beginPath();
      c.d.forEach((d, i) => { const x = xOf(freqs[i]); const y = yOf(d); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke();
    }
    $('tlRespLegend').innerHTML = curves.map((c) => `<i class="lg" style="background:${c.color}"></i>${esc(c.name)}`).join(' ');
    // where the guitar peaks
    if (guitarSum) {
      let bi = 0;
      for (let i = 0; i < freqs.length; i++) if (freqs[i] > 500 && db(guitarSum[i]) > db(guitarSum[bi])) bi = i;
      $('tlRespNote').innerHTML = `The guitar peaks at <b>${(freqs[bi] / 1000).toFixed(1)} kHz</b> (${db(guitarSum[bi]).toFixed(1)} dB): the pickup's coil resonating with its own capacitance and the cable's. Above it, the highs fall away. The tone knob and a longer cable pull the peak down. The total is the three together, for a quiet signal, before any clipping.`;
    } else $('tlRespNote').textContent = 'With your own guitar, its pickups and knobs are real, so only the amp is shown: the tone stack and the cabinet. The total is the two together, for a quiet signal, before any clipping.';
  }

  function frame() {
    requestAnimationFrame(frame);
    const ms = Number(S.time);
    document.querySelectorAll('.tl-stage').forEach((fig) => {
      const tap = fig.dataset.tap;
      const pk = drawTrace(fig.querySelector('canvas'), tap, ms);
      const v = fig.querySelector('.tl-v');
      v.textContent = G && pk > 1e-5 ? fmtV(pk, tap) : '';
    });
    drawTrace($('tlScope'), S.scope, ms, { grid: true });
    drawSpectrum();
  }

  // ---------- controls ----------
  function setSeg(id, value) {
    document.querySelectorAll(`#${id} button`).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.value === String(value))));
  }
  function seg(id, fn) {
    $(id).addEventListener('click', (e) => {
      const b = e.target.closest('button[data-value]');
      if (!b) return;
      b.blur();
      fn(b.dataset.value);
    });
    $(id).querySelectorAll('button').forEach((b) => b.setAttribute('role', 'radio'));
  }
  const fill = (id, items) => { $(id).innerHTML = items.map(([v, label]) => `<button type="button" role="radio" data-value="${esc(v)}">${esc(label)}</button>`).join(''); };

  function renderGuitar() {
    const g = TL.GUITARS[S.guitar];
    const st = S.guitars[S.guitar];
    setSeg('tlGuitarSeg', S.guitar);
    fill('tlSelSeg', g.positions.map((p, i) => [i, p.label]));
    setSeg('tlSelSeg', st.sel);
    const box = $('tlGuitarKnobs');
    box.innerHTML = '';
    for (const [id, label] of g.knobs) box.appendChild(knob(id, label, st.knobs[id], (v) => { st.knobs[id] = v; save(); applyGuitar(); }, 10));
    $('tlWiringSeg').hidden = g.wiring !== 'gibson';
    setSeg('tlWiringSeg', S.wiring);
    $('tlCable').value = S.cablePf;
    $('tlCableVal').textContent = `${S.cablePf} pF`;
    const pk = Object.entries(g.pickups).map(([k, p]) => `${k}: ${TL.PICKUPS[p.type].name} (${(TL.PICKUPS[p.type].R / 1000).toFixed(1)} kΩ, ${TL.PICKUPS[p.type].L} H)`);
    $('tlGuitarSeg').title = pk.join('\n');
  }

  function renderAmp() {
    const a = TL.AMPS[S.amp];
    setSeg('tlAmpSeg', S.amp);
    $('tlTypeSeg').hidden = S.amp !== 'katana';
    setSeg('tlTypeSeg', S.katanaType);
    $('tlCab').checked = S.cab;
    const kt = S.amp === 'katana' ? TL.KATANA[S.katanaType] : null;
    $('tlAmpLike').innerHTML = kt
      ? `Modelled on ${esc(a.like)}. <b>${esc(kt.label)}</b> uses the ${esc(TL.AMPS[kt.amp].name)} model.`
      : `Modelled on ${esc(a.like)}. Tone stack: ${esc(TL.STACKS[a.stack].name)}.`;
    const box = $('tlAmpKnobs');
    box.innerHTML = '';
    for (const [id, label, def] of a.knobs) box.appendChild(knob(id, label, S.amps[S.amp][id], (v) => { S.amps[S.amp][id] = v; save(); applyAmp(); }, def));
  }

  fill('tlGuitarSeg', Object.entries(TL.GUITARS).map(([k, g]) => [k, g.name]));
  fill('tlAmpSeg', Object.entries(TL.AMPS).map(([k, a]) => [k, a.name]));
  fill('tlTypeSeg', TL.AMPS.katana.types.map((t) => [t, TL.KATANA[t].label]));
  $('tlShapes').innerHTML = Object.entries(TL.SHAPES).map(([k, s]) => `<button class="chip-btn" type="button" data-shape="${k}">${esc(s.name)}</button>`).join('');

  seg('tlSourceSeg', async (v) => { S.source = v; save(); applySource(); renderResp(); if (v === 'live') await ensureAudio().catch(() => {}); });
  seg('tlGuitarSeg', (v) => { S.guitar = v; save(); renderGuitar(); applyGuitar(); });
  seg('tlSelSeg', (v) => { S.guitars[S.guitar].sel = Number(v); save(); setSeg('tlSelSeg', v); applyGuitar(); });
  seg('tlWiringSeg', (v) => { S.wiring = v; save(); setSeg('tlWiringSeg', v); applyGuitar(); });
  seg('tlAmpSeg', (v) => { S.amp = v; save(); renderAmp(); applyAmp(); });
  seg('tlTypeSeg', (v) => { S.katanaType = v; save(); renderAmp(); applyAmp(); });
  seg('tlTimeSeg', (v) => { S.time = v; save(); setSeg('tlTimeSeg', v); });
  seg('tlScopeSeg', (v) => { S.scope = v; save(); setSeg('tlScopeSeg', v); });
  $('tlCab').addEventListener('change', (e) => { S.cab = e.target.checked; save(); applyAmp(); });
  $('tlCable').addEventListener('input', (e) => { S.cablePf = Number(e.target.value); $('tlCableVal').textContent = `${S.cablePf} pF`; save(); applyGuitar(); });
  $('tlListen').addEventListener('input', (e) => { S.listen = Number(e.target.value); save(); applyListen(); });
  $('tlLiveScale').addEventListener('input', (e) => { S.liveDb = Number(e.target.value); save(); applySource(); });
  const slider = (id, key, fmt) => {
    $(id).value = S[key];
    $(`${id}Val`).textContent = fmt(S[key]);
    $(id).addEventListener('input', (e) => { S[key] = Number(e.target.value); $(`${id}Val`).textContent = fmt(S[key]); save(); });
    $(id).addEventListener('change', () => { if (S.loop || (G && G.sources.size)) play(); });
  };
  slider('tlPick', 'pick', (v) => `${v} mm`);
  slider('tlVel', 'vel', (v) => `${v}%`);
  slider('tlHard', 'hard', (v) => (v < 35 ? 'soft' : v < 70 ? 'medium' : 'hard'));
  $('tlLoop').checked = S.loop;
  $('tlLoop').addEventListener('change', (e) => { S.loop = e.target.checked; save(); if (S.loop) play(); else if (loopTimer) { clearTimeout(loopTimer); loopTimer = null; } });
  $('tlShapes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shape]');
    if (!b) return;
    S.shape = b.dataset.shape;
    save();
    document.querySelectorAll('#tlShapes [data-shape]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    play().catch((err) => { $('tlAmpLike').textContent = err.message; });
  });
  document.querySelectorAll('#tlShapes [data-shape]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.shape === S.shape)));
  $('tlFreeze').addEventListener('click', () => { frozen = !frozen; $('tlFreeze').setAttribute('aria-pressed', String(frozen)); });
  document.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (e.metaKey || e.ctrlKey || e.altKey || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.target && e.target.classList && e.target.classList.contains('tl-dial')) return;
    if (e.key === 'f' || e.key === 'F') $('tlFreeze').click();
    else if (e.key === ' ') { e.preventDefault(); play(); }
    else if (e.key === 'Escape') stopAll();
  });

  // the input card, for my guitar
  window.MicPanel.setup(engine, {
    store,
    quietOption: false,
    onInputChange: async (kind) => {
      if (kind) { try { await ensureAudio(); } catch { /* */ } }
      $('micNote').innerHTML = kind === 'mic'
        ? '<b>That looks like a microphone.</b> Wear headphones: the mic would hear the speakers and feed back. An audio interface is what this is for.'
        : kind ? 'Play: your guitar goes through the modelled amp.' : 'Plug the guitar into an interface, then turn the input on.';
      applySource();
    },
  });

  renderGuitar();
  renderAmp();
  setSeg('tlTimeSeg', S.time);
  setSeg('tlScopeSeg', S.scope);
  applySource();
  applyListen();
  chainNow = ampSettings();
  renderResp();
  window.addEventListener('resize', renderResp);
  requestAnimationFrame(frame);
  window.__tonelab = { S, ensureAudio, play, get G() { return G; }, renderResp };
})();
