// Les Paul tones (lespaul.html): one A note (110 Hz) through a Les Paul, an optional pedal and a tube
// amp, drawn at every stage, with recipes, and explainers for the pickups, the tone and volume knobs,
// edge of breakup, and a clean boost vs a Tube Screamer.
//
// The note is periodic, so every stage works on one period of 1024 samples: linear parts (the guitar
// circuit, the pedal's filters, the speaker) as gains on its first 64 harmonics, the clipping parts on
// the samples.
// Sources:
// - The guitar circuit is the Tone lab's (js/tonelab.js): Seymour Duncan '59 pickup figures (secondary:
//   quoted by retailers), 500 kΩ audio-taper pots, 22 nF tone caps, 500 pF of cable, a 1 MΩ amp input,
//   modern and '50s wiring. Pickup positions on a 24.75" scale are our estimates.
// - The pickup sees mode n of the string as sin(nπd/L), averaged over a humbucker's two coils; a pluck at
//   p gives mode n a velocity ∝ sin(nπp/L)/n (the Tone lab's string model, without stiffness or decay).
// - The amp is a block model in the manner of Pakarinen & Yeh (Computer Music Journal 33(2), 2009): one
//   triode-like stage with an asymmetric soft clip (grid conduction at +1.2, cutoff at −2.6), a soft-
//   clipping power amp and a band-pass speaker. Our simplification, not a model of a particular amp.
// - Tube Screamer: the TS808's clipping stage amplifies above a 720 Hz corner (51 kΩ + 500 kΩ drive pot
//   over 4.7 kΩ and 0.047 µF: about 12× to 118×), clipped by two silicon diodes and added to the dry
//   signal, with 51 pF across the feedback. These figures are as we remember them from ElectroSmash's
//   TS808 analysis, which this environment couldn't reach to check: UNVERIFIED. The tone stage is
//   simplified to one adjustable treble cut (700 Hz to 5.6 kHz).
{
const TAU = 2 * Math.PI, F0 = 110, N = 1024, K = 64;
const COS = new Float64Array(N), SIN = new Float64Array(N);
for (let i = 0; i < N; i++) { COS[i] = Math.cos(TAU * i / N); SIN[i] = Math.sin(TAU * i / N); }
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
const par = (a, b) => div(mul(a, b), add(a, b));
const abs = (a) => Math.hypot(a[0], a[1]);
const dB = (a) => 20 * Math.log10(Math.max(1e-9, abs(a)));
const taper = (x) => (81 ** Math.min(1, Math.max(0, x)) - 1) / 80;
function toTime(c) { const x = new Float64Array(N); for (let n = 1; n < c.length; n++) { const [a, b] = c[n]; if (!a && !b) continue; for (let i = 0; i < N; i++) { const k = (n * i) % N; x[i] += a * COS[k] - b * SIN[k]; } } return x; }
function toHarm(x) { const c = [[0, 0]]; for (let n = 1; n <= K; n++) { let a = 0, b = 0; for (let i = 0; i < N; i++) { const j = (n * i) % N; a += x[i] * COS[j]; b -= x[i] * SIN[j]; } c.push([2 * a / N, 2 * b / N]); } return c; }
const filt = (c, H) => c.map((v, n) => (n ? mul(v, H(n * F0)) : v));
const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

// ---- string and pickups ----
const SCALE = 0.6286;
const PU = { neck: { R: 7430, L: 4.0, pk: 6800, at: 0.152 }, bridge: { R: 8130, L: 4.5, pk: 6000, at: 0.042 } };
function string(pu, pick = 0.09) {
  const p = PU[pu], c = [[0, 0]];
  for (let n = 1; n <= K; n++) {
    const w = (Math.sin(n * Math.PI * (p.at - 0.009) / SCALE) + Math.sin(n * Math.PI * (p.at + 0.009) / SCALE)) / 2;
    const a = Math.sin(n * Math.PI * pick / SCALE) / n * w / (1 + (n * F0 / 5400) ** 2);
    c.push([a * p.R / 8000, 0]);
  }
  return c;
}
const NORM = 0.55 / peak(toTime(string('bridge')));
function guitarH(pu, vol, tone, fifties, f) {
  const p = PU[pu], w = TAU * f, Cp = 1 / ((TAU * p.pk) ** 2 * p.L), POT = 500e3;
  const Zc = (c) => [0, -1 / (w * c)];
  const rv = taper(vol / 10), Rup = [Math.max(1, POT * (1 - rv)), 0], Rlo = [Math.max(1, POT * rv), 0];
  const Zt = add([POT * taper(tone / 10) + 1, 0], Zc(22e-9));
  const Zout = par(Zc(500e-12), [1e6, 0]);
  let Zwl = par(Rlo, Zout); if (fifties) Zwl = par(Zwl, Zt);
  let ZA = par(Zc(Cp), add(Rup, Zwl)); if (!fifties) ZA = par(ZA, Zt);
  return mul(div(ZA, add([p.R, w * p.L], ZA)), div(Zwl, add(Rup, Zwl)));
}
const guitar = (s) => toTime(filt(string(s.pu).map((v) => [v[0] * NORM * s.str, 0]), (f) => guitarH(s.pu, s.vol, s.tone, s.fifties, f)));

// ---- pedals ----
const tsHp = (drive) => { const G = (500e3 * drive / 10 + 51e3) / 4.7e3; const fl = 1 / (TAU * (51e3 + 500e3 * drive / 10) * 51e-12); return (f) => div(mul([G, 0], [0, f / 720]), mul(add([1, 0], [0, f / 720]), add([1, 0], [0, f / fl]))); };
const tsTone = (t) => { const fc = 700 * 8 ** (t / 10); return (f) => div([1, 0], [1, f / fc]); };
function pedal(x, s) {
  if (s.ped === 'boost') { const g = 1 + 7 * taper(s.level / 10); return x.map((v) => v * g); }
  if (s.ped === 'ts') {
    const y = toTime(filt(toHarm(x), tsHp(s.drive)));
    const out = x.map((v, i) => v + 0.6 * Math.tanh(y[i] / 0.6));
    const lv = 2 * taper(s.level / 10);
    return toTime(filt(toHarm(out), tsTone(s.ptone))).map((v) => v * lv);
  }
  return x;
}
// ---- amp ----
const POS = 1.2, NEG = 2.6;
const triode = (v) => (v >= 0 ? POS * Math.tanh(v / POS) : NEG * Math.tanh(v / NEG));
const gainOf = (g) => 0.3 * (1 + 39 * taper(g / 10));
const cab = (f) => { const hp = div([-((f / 90) ** 2), 0], [1 - (f / 90) ** 2, f / 90 / 0.7]); const lp = div([1, 0], [1 - (f / 5000) ** 2, f / 5000 / 0.8]); return mul(hp, lp); };
function amp(x, s) {
  const g = gainOf(s.gain);
  const grid = x.map((v) => g * v);
  let pre = grid.map(triode); const m = pre.reduce((a, v) => a + v, 0) / N; pre = pre.map((v) => v - m);
  const pm = 0.15 + 0.75 * taper(s.master / 10);
  const pw = pre.map((v) => Math.tanh(v * pm));
  return { grid, pre, spk: toTime(filt(toHarm(pw), cab)) };
}
function run(s) { const g = guitar(s); const p = pedal(g, s); const a = amp(p, s); return { g, p, ...a }; }

// ---- drawing ----
const css = (v) => `var(--lt-${v})`;
function plot(el, o) {
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
    const m = { l: o.ml ?? 8, r: 8, t: 8, b: o.mb ?? 8 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const X = o.xlog ? (v) => m.l + Math.log(v / o.x0) / Math.log(o.x1 / o.x0) * iw : (v) => m.l + (v - o.x0) / (o.x1 - o.x0) * iw;
    const Y = (v) => m.t + (o.y1 - Math.max(o.y0 - 1e3, Math.min(o.y1 + 1e3, v))) / (o.y1 - o.y0) * ih;
    let s = `<defs><clipPath id="c${el.id}"><rect x="${m.l}" y="${m.t}" width="${iw}" height="${ih}"/></clipPath></defs>`;
    for (const t of o.yt || []) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" class="${t === 0 ? 'zero' : 'grid'}"/>` + (o.ml ? `<text x="${m.l - 6}" y="${Y(t) + 4}" text-anchor="end">${o.yf ? o.yf(t) : t}</text>` : '');
    for (const t of o.xt || []) s += `<line x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${H - m.b}" class="grid"/><text x="${X(t)}" y="${H - m.b + 16}" text-anchor="middle">${o.xf ? o.xf(t) : t}</text>`;
    for (const b of o.bands || []) s += `<rect x="${X(b.a)}" y="${m.t}" width="${Math.max(1, X(b.b) - X(b.a))}" height="${ih}" fill="${b.c}" opacity="${b.o}"/>`;
    for (const h of o.hl || []) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(h.y)}" y2="${Y(h.y)}" stroke="${h.c}" stroke-dasharray="4 4" opacity=".8"/><text x="${W - m.r - 4}" y="${Y(h.y) + (h.y > 0 ? -5 : 14)}" text-anchor="end">${h.t}</text>`;
    s += `<g clip-path="url(#c${el.id})">`;
    for (const r of o.series || []) {
      let d = '';
      r.x.forEach((xv, i) => { d += (i ? 'L' : 'M') + X(xv).toFixed(1) + ' ' + Y(r.y[i]).toFixed(1); });
      s += `<path d="${d}" fill="none" stroke="${r.c}" stroke-width="${r.w || 2}" opacity="${r.o ?? 1}" stroke-linejoin="round"/>`;
    }
    for (const b of o.bars || []) s += `<rect x="${X(b.x) + b.dx * iw}" y="${Y(b.y)}" width="${b.w * iw}" height="${Math.max(0, Y(o.y0) - Y(b.y))}" fill="${b.c}"/>`;
    s += '</g>' + (o.extra ? o.extra(X, Y, W, H) : '');
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.label || ''}">${s}</svg>`;
  };
  el._draw = draw; draw();
  if (!el._ro) { el._ro = new ResizeObserver(() => el._draw()); el._ro.observe(el); }
}
const TWO = Array.from({ length: 401 }, (_, i) => i / 400 * 2);
const wave = (x) => TWO.map((t) => x[Math.floor(t * N) % N]);
function scope(el, x, lim, color, extra = {}) { plot(el, { x0: 0, x1: 2, y0: -lim, y1: lim, yt: [0], series: [{ x: TWO, y: wave(x), c: color, w: 2 }], ...extra, label: 'waveform' }); }
const fmt = (v) => (v >= 1 ? `±${v.toFixed(2)} V` : `±${Math.round(v * 1000)} mV`);
const harmBars = (c) => { const a = c.slice(1, 17).map(abs); const mx = Math.max(...a); return a.map((v) => Math.max(-60, 20 * Math.log10(v / mx + 1e-9))); };
const H16 = Array.from({ length: 16 }, (_, i) => i + 1);
function bars(el, sets) {
  const w = 0.8 / 16 / sets.length;
  plot(el, { x0: 0.5, x1: 16.5, y0: -60, y1: 0, ml: 40, mb: 22, yt: [0, -20, -40, -60], yf: (t) => `${t} dB`, xt: [1, 2, 3, 4, 6, 8, 12, 16],
    bars: sets.flatMap((s, k) => s.d.map((y, i) => ({ x: i + 1, y, c: s.c, dx: (-0.4 / 16) + k * w, w }))), label: 'harmonics' });
}
const tcurve = Array.from({ length: 241 }, (_, i) => -8 + i * 16 / 240);

// ---- the bench ----
const S = { pu: 'neck', vol: 10, tone: 8, fifties: false, str: 0.8, ped: 'none', drive: 2, ptone: 5, level: 8, gain: 7, master: 4 };
const RECIPES = [
  { id: 'jazz', name: 'Jazz clean', s: { pu: 'neck', vol: 10, tone: 4, ped: 'none', gain: 3, master: 3, str: 0.7 }, gtr: 'Neck · vol 10 · tone 4', pedal: '—', amp: 'Gain 3', look: 'All four waves keep the same rounded shape: nothing clips. Tone 4 has already smoothed away the fast wiggles at the guitar.' },
  { id: 'edge', name: 'Edge-of-breakup blues', s: { pu: 'neck', vol: 10, tone: 8, ped: 'none', gain: 7, master: 4, str: 0.8 }, gtr: 'Neck · vol 10 · tone 8', pedal: '—', amp: 'Gain 7', look: 'The dark band just reaches the bend; the light band (a soft pick) stays straight. Drag Pick or the guitar Volume down and the pre-amp wave rounds out again.' },
  { id: 'woman', name: 'Woman tone', s: { pu: 'neck', vol: 10, tone: 0, ped: 'none', gain: 9.5, master: 6, str: 0.9 }, gtr: 'Neck · vol 10 · tone 0', pedal: '—', amp: 'Gain 9.5', look: 'The guitar wave is almost a plain sine: the tone knob took the highs. The cranked amp squashes it, and the harmonics come back as smooth distortion, not pick click.' },
  { id: 'crunch', name: 'Classic rock crunch', s: { pu: 'bridge', vol: 10, tone: 10, ped: 'none', gain: 8, master: 5, str: 0.9 }, gtr: 'Bridge · vol 10 · tone 10', pedal: '—', amp: 'Gain 8', look: 'The bridge pickup starts spiky and bright. The amp flattens the top of the pre-amp wave while the bottom bends later: uneven clipping, so the even harmonics (2, 4, 6) grow.' },
  { id: 'cleanup', name: 'Volume-knob cleanup', s: { pu: 'bridge', vol: 6, tone: 10, ped: 'none', gain: 8, master: 5, str: 0.9 }, gtr: 'Bridge · vol 6 · tone 10', pedal: '—', amp: 'Gain 8', look: 'Same amp as the crunch, guitar at 6: the note is smaller, so it sits on the straight part again. Turn Volume back to 10 for the solo.' },
  { id: 'boost', name: 'Clean boost into edge', s: { pu: 'neck', vol: 10, tone: 8, ped: 'boost', level: 6, gain: 7, master: 4, str: 0.8 }, gtr: 'Neck · vol 10 · tone 8', pedal: 'Boost, Level 6', amp: 'Gain 7', look: 'Everything is bigger, bass included, so the whole wave is driven deep into the bend: thick and saturated. Compare with the Tube Screamer recipe.' },
  { id: 'ts', name: 'Tube Screamer lead', s: { pu: 'neck', vol: 10, tone: 8, ped: 'ts', drive: 2, ptone: 5, level: 8, gain: 6, master: 4, str: 0.8 }, gtr: 'Neck · vol 10 · tone 8', pedal: 'TS: Drive 2, Tone 5, Level 8', amp: 'Gain 6', look: 'After the pedal the slow low swing is the same size but the wiggles on it are bigger: the mids were boosted and rounded off. In the harmonics, the 1st stays put while the middle bars rise.' },
];
const $ = (id) => document.getElementById(id);
const sliders = ['vol', 'tone', 'str', 'drive', 'ptone', 'level', 'gain', 'master'];
function sync() {
  for (const k of sliders) { const el = $(k); el.value = S[k]; el.nextElementSibling.textContent = k === 'str' ? Math.round(S[k] * 100) + '%' : (+S[k]).toFixed(1).replace('.0', ''); }
  $('fifties').checked = S.fifties;
  for (const b of $('pu').children) b.setAttribute('aria-pressed', b.dataset.v === S.pu);
  for (const b of $('ped').children) b.setAttribute('aria-pressed', b.dataset.v === S.ped);
  $('rowDrive').hidden = $('rowPtone').hidden = S.ped !== 'ts';
  $('rowLevel').hidden = S.ped === 'none';
}
let cur = null;
function render() {
  sync();
  const r = run(S);
  const soft = run({ ...S, str: S.str * 0.35 });
  scope($('s0'), r.g, 1.2, css('gtr')); $('v0').textContent = fmt(peak(r.g));
  scope($('s1'), r.p, Math.max(1.2, peak(r.p) * 1.1), css('ped')); $('v1').textContent = S.ped === 'none' ? 'bypassed' : fmt(peak(r.p));
  scope($('s2'), r.pre, 3, css('pre'), { hl: [{ y: POS, c: css('pre'), t: 'clips' }, { y: -NEG, c: css('pre'), t: 'cutoff' }] });
  const gp = peak(r.grid); $('v2').textContent = gp < 0.6 ? 'clean' : gp < 1.8 ? 'edge of breakup' : gp < 4 ? 'crunch' : 'heavy';
  scope($('s3'), r.spk, 1.1, css('spk')); $('v3').textContent = `peak ${peak(r.spk).toFixed(2)}`;
  const rng = (x) => ({ a: Math.min(...x), b: Math.max(...x) });
  const hr = rng(r.grid), sr = rng(soft.grid);
  plot($('tc'), { x0: -8, x1: 8, y0: -3, y1: 3, ml: 34, mb: 22, yt: [-2, 0, 2], xt: [-6, -3, 0, 3, 6], bands: [{ ...hr, c: css('pre'), o: 0.22 }, { ...sr, c: css('pre'), o: 0.22 }],
    series: [{ x: tcurve, y: tcurve, c: css('mut'), w: 1, o: 0.5 }, { x: tcurve, y: tcurve.map(triode), c: css('pre'), w: 3 }], label: 'tube transfer curve' });
  bars($('hm'), [{ d: harmBars(toHarm(r.g)), c: css('gtr') }, { d: harmBars(toHarm(r.spk)), c: css('spk') }]);
}
$('recipes').innerHTML = RECIPES.map((r) => `<button class="lt-chip" data-r="${r.id}">${r.name}</button>`).join('');
function load(id) {
  const r = RECIPES.find((x) => x.id === id); cur = id;
  Object.assign(S, { fifties: false, drive: 2, ptone: 5, level: 8 }, r.s);
  for (const b of $('recipes').children) b.setAttribute('aria-pressed', b.dataset.r === id);
  $('look').innerHTML = `<b>${r.name}.</b> ${r.look}`;
  render();
}
$('recipes').addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) load(b.dataset.r); });
for (const k of sliders) $(k).addEventListener('input', (e) => { S[k] = +e.target.value; render(); });
$('fifties').addEventListener('change', (e) => { S.fifties = e.target.checked; render(); });
$('pu').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { S.pu = b.dataset.v; render(); } });
$('ped').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { S.ped = b.dataset.v; render(); } });
$('rtab').innerHTML = RECIPES.map((r) => `<tr><td><b>${r.name}</b></td><td>${r.gtr}</td><td>${r.pedal}</td><td>${r.amp}</td><td>${r.look.split('. ')[0]}.</td><td><button class="lt-chip" data-load="${r.id}">Load</button></td></tr>`).join('');
$('rtab').addEventListener('click', (e) => { const b = e.target.closest('[data-load]'); if (b) { load(b.dataset.load); window.scrollTo({ top: 0, behavior: 'smooth' }); } });

// ---- static figures ----
const FR = []; for (let f = 50; f <= 12000; f *= 1.04) FR.push(f);
const frOpts = { x0: 50, x1: 12000, xlog: true, ml: 46, mb: 22, xt: [100, 300, 1000, 3000, 10000], xf: (t) => (t >= 1000 ? t / 1000 + 'k' : t), yf: (t) => `${t} dB` };
// string modes and pickup places
plot($('strfig'), { x0: 0, x1: 1, y0: -1.25, y1: 1.25, label: 'string modes', series: [1, 2, 3, 4].map((n) => ({ x: TWO.map((t) => t / 2), y: TWO.map((t) => 0.95 * Math.sin(n * Math.PI * t / 2) * (1.05 - n * 0.16)), c: css('mut'), w: 1.5, o: 1.1 - n * 0.2 })),
  extra: (X, Y, W, H) => {
    const px = (d) => X(1 - d / SCALE);
    let s = `<line x1="${X(0)}" x2="${X(1)}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--lt-ink)" stroke-width="1.5"/><text x="${X(0) + 4}" y="${H - 6}" text-anchor="start">nut</text><text x="${X(1) - 4}" y="${H - 6}" text-anchor="end">bridge</text>`;
    for (const [k, c] of [['neck', 'gtr'], ['bridge', 'pre']]) { const x = px(PU[k].at); s += `<rect x="${x - 9}" y="${Y(1.2)}" width="18" height="${Y(-1.2) - Y(1.2)}" rx="3" fill="var(--lt-${c})" opacity=".25" stroke="var(--lt-${c})"/><text x="${x}" y="${Y(1.2) + 14}" text-anchor="middle" style="fill:var(--lt-${c})">${k}</text>`; }
    return s + `<text x="${X(0.5)}" y="${Y(-1.05)}" text-anchor="middle">harmonics 1–4</text>`;
  } });
bars($('pubars'), [{ d: harmBars(string('neck')), c: css('gtr') }, { d: harmBars(string('bridge')), c: css('pre') }]);
// tone
const tones = [[10, 'ink'], [7, 'gtr'], [4, 'pre'], [0, 'spk']];
plot($('tonefr'), { ...frOpts, y0: -30, y1: 10, yt: [10, 0, -10, -20, -30], label: 'tone knob response', series: tones.map(([t, c]) => ({ x: FR, y: FR.map((f) => dB(guitarH('bridge', 10, t, false, f))), c: css(c), w: 2 })) });
$('tonelg').innerHTML = tones.map(([t, c]) => `<span><i style="background:var(--lt-${c})"></i>Tone ${t}</span>`).join('');
const base = { pu: 'bridge', vol: 10, fifties: false, str: 0.8 };
scope($('tw10'), guitar({ ...base, tone: 10 }), 0.8, css('gtr'));
scope($('tw0'), guitar({ ...base, tone: 0 }), 0.8, css('gtr'));
// volume
plot($('volfr'), { ...frOpts, y0: -30, y1: 10, yt: [10, 0, -10, -20, -30], label: 'volume knob response', series: [[10, false, 'ink'], [6, false, 'spk'], [6, true, 'gtr']].map(([v, f50, c]) => ({ x: FR, y: FR.map((f) => dB(guitarH('bridge', v, 10, f50, f))), c: css(c), w: 2 })) });
// edge of breakup with a sine
const sine = Array.from({ length: N }, (_, i) => Math.sin(TAU * i / N));
const lv = [[0.5, 'gtr'], [1.6, 'pre'], [5.5, 'spk']];
plot($('edgetc'), { x0: -6, x1: 6, y0: -3, y1: 3, ml: 34, mb: 22, yt: [-2, 0, 2], xt: [-4, -2, 0, 2, 4], label: 'tube curve with three input sizes',
  bands: lv.map(([a, c]) => ({ a: -a, b: a, c: css(c), o: 0.13 })), series: [{ x: tcurve, y: tcurve, c: css('mut'), w: 1, o: 0.5 }, { x: tcurve, y: tcurve.map(triode), c: css('ink'), w: 3 }] });
lv.forEach(([a, c], i) => { const y = sine.map((v) => triode(a * v)); scope($('e' + i), y, 3, css(c), { series: [{ x: TWO, y: wave(sine.map((v) => Math.max(-3, Math.min(3, a * v)))), c: css('mut'), w: 1, o: 0.5 }, { x: TWO, y: wave(y), c: css(c), w: 2.2 }] }); });
// pedals
plot($('pedfr'), { ...frOpts, y0: -10, y1: 45, yt: [40, 30, 20, 10, 0, -10], label: 'pedal responses', series: [
  { x: FR, y: FR.map(() => 20 * Math.log10(1 + 7 * taper(0.6))), c: css('mut'), w: 2 },
  { x: FR, y: FR.map((f) => dB(mul(add([1, 0], tsHp(2)(f)), tsTone(5)(f)))), c: css('ped'), w: 2.5 },
  { x: FR, y: FR.map((f) => dB(mul(add([1, 0], tsHp(8)(f)), tsTone(5)(f)))), c: css('ped'), w: 2, o: 0.5 }] });
const pb = { pu: 'neck', vol: 10, tone: 8, fifties: false, str: 0.8, gain: 6, master: 4, drive: 2, ptone: 5, level: 8 };
[['none', 0], ['boost', 1], ['ts', 2]].forEach(([p, i]) => scope($('p' + i), run({ ...pb, ped: p, level: p === 'boost' ? 6 : 8 }).spk, 1.1, css('spk')));

load('edge');
}
