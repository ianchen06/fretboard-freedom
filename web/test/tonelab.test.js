// Tests the Tone lab's model (js/tonelab.js): the tone stack's closed form against the same circuit
// solved node by node, the guitar circuits (resonance, volume, tone, wiring, the pickup switch), the
// impulse responses the page plays, where a pickup sits on the string, the amps' distortion, and the
// strings, checked against a real electric guitar's low E (test/data/guitar-electric-E2.s16).
// Run: node web/test/tonelab.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const TL = require('../js/tonelab.js');

let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.log('  FAIL', msg); } };
const dB = (c) => 20 * Math.log10(TL.cabs(c));
const sum = (h) => Object.values(h).reduce((a, c) => TL.cadd(a, c), [0, 0]);
const freqs = [];
for (let f = 30; f < 20000; f *= 1.05) freqs.push(f);
const net = (gid, st = {}) => TL.guitarNet(gid, { sel: TL.GUITARS[gid].sel, knobs: {}, cablePf: 500, ...st });
const peak = (n) => { let best = [0, -Infinity]; for (const f of freqs) { const d = dB(sum(TL.guitarH(n, f))); if (f > 500 && d > best[1]) best = [f, d]; } return best; };
const at = (n, f) => dB(sum(TL.guitarH(n, f)));

console.log('the tone stack: Yeh & Smith\'s formula = the circuit, node by node');
{
  let worst = 0;
  for (const [id, c] of Object.entries(TL.STACKS)) {
    for (const t of [0, 0.3, 0.7, 1]) for (const m of [0.001, 0.2, 0.5, 1]) for (const l of [0.001, 0.3, 1]) {
      const pos = { t, m, l };
      const coefs = TL.stackCoefs(c, pos);
      const n = TL.stackNet(c, pos);
      for (const f of [40, 120, 400, 1000, 3000, 10000]) {
        const a = dB(TL.stackH(coefs, f));
        const b = dB(TL.nodal(n, 2 * Math.PI * f).in);
        if (Number.isFinite(a) && Number.isFinite(b)) worst = Math.max(worst, Math.abs(a - b));
      }
    }
    check(true, id);
  }
  console.log(`  worst difference ${worst.toFixed(4)} dB`);
  check(worst < 0.01, `the closed form matches the circuit (worst ${worst.toFixed(3)} dB)`);
  // The Fender stack's famous mid scoop at noon-ish settings.
  const tw = TL.stackCoefs(TL.STACKS.twin, TL.stackPos(0.5, 0.5, 0.5));
  check(dB(TL.stackH(tw, 500)) < dB(TL.stackH(tw, 100)) - 3 && dB(TL.stackH(tw, 500)) < dB(TL.stackH(tw, 4000)) - 3, 'Fender stack scoops the mids');
  const bass0 = TL.stackCoefs(TL.STACKS.twin, TL.stackPos(0.5, 0.5, 0));
  check(dB(TL.stackH(bass0, 80)) < dB(TL.stackH(tw, 80)) - 6, 'bass at 0 cuts the lows');
}

console.log('the guitars');
{
  // Loaded resonance: 2–5 kHz for passive pickups into a cable and an amp (Lemme).
  for (const gid of Object.keys(TL.GUITARS)) {
    TL.GUITARS[gid].positions.forEach((p, sel) => {
      const [f] = peak(net(gid, { sel }));
      check(f > 1800 && f < 5500, `${gid} ${p.label}: resonance ${(f / 1000).toFixed(1)} kHz`);
    });
  }
  const lp = (knobs, st = {}) => net('lp', { sel: 2, knobs, ...st });
  const [fp] = peak(lp({}));
  const [fl] = peak(lp({}, { cablePf: 1100 }));
  check(fl < fp * 0.85, `a long cable lowers the peak (${fp.toFixed(0)} → ${fl.toFixed(0)} Hz)`);
  const [, d10] = peak(lp({ toneBridge: 10 }));
  check(at(lp({ toneBridge: 0 }), 3000) < at(lp({}), 3000) - 10, 'tone at 0 takes the highs off');
  check(peak(lp({ toneBridge: 0 }))[1] < d10 - 3 || at(lp({ toneBridge: 0 }), 5000) < at(lp({}), 5000) - 15, 'tone at 0: no resonant peak left');
  // Volume at 5: modern wiring loses treble; '50s wiring keeps more of it.
  // How far the resonant peak (or the highs) stand above the lows: what a turned-down volume loses.
  const bright = (n) => Math.max(...freqs.filter((f) => f > 1500 && f < 7000).map((f) => at(n, f))) - at(n, 200);
  const full = bright(lp({}));
  const mod = bright(lp({ volBridge: 5 }));
  const fif = bright(lp({ volBridge: 5 }, { wiring50s: true }));
  check(mod < full - 2, `volume at 5 loses the peak (${full.toFixed(1)} → ${mod.toFixed(1)} dB above the lows)`);
  check(fif > mod + 1, `'50s wiring keeps more of it (${mod.toFixed(1)} vs ${fif.toFixed(1)} dB)`);
  check(at(lp({ volBridge: 0 }), 1000) < -60, 'volume at 0 is silent');
  // Middle position: one volume at 0 grounds the shared output.
  const mid = net('lp', { sel: 1, knobs: { volNeck: 0 } });
  check(at(mid, 1000) < -60, 'Les Paul middle, neck volume 0: both pickups silent');
  // Strat: the selected pickups only; position 2 sums two.
  const s2 = TL.guitarH(net('strat', { sel: 1 }), 1000);
  check(Object.keys(s2).sort().join() === 'bridge,middle', 'Strat position 2: bridge and middle');
  check(at(net('strat', { sel: 0, knobs: { tone2: 0 } }), 3000) < at(net('strat', { sel: 0 }), 3000) - 6, 'Strat tone 2 works on the bridge');
  check(Math.abs(at(net('strat', { sel: 0, knobs: { tone1: 0 } }), 3000) - at(net('strat', { sel: 0 }), 3000)) < 0.1, 'Strat tone 1 leaves the bridge alone');
}

console.log('impulse responses, as the page plays them');
{
  const sr = 48000;
  for (const [name, H, n] of [
    ['Les Paul bridge', (f) => TL.guitarH(net('lp'), f).bridge, 4096],
    ['Strat neck, tone 0', (f) => TL.guitarH(net('strat', { sel: 4, knobs: { tone1: 0 } }), f).neck, 4096],
    ['Twin stack', (f) => TL.stackH(TL.stackCoefs(TL.STACKS.twin, TL.stackPos(0.6, 0.5, 0.4)), f), 8192],
    ['JCM800 stack, bass 10', (f) => TL.stackH(TL.stackCoefs(TL.STACKS.jcm800, TL.stackPos(0.6, 0.5, 1)), f), 8192],
  ]) {
    const ir = TL.impulse(H, n, sr);
    let all = 0;
    let tail = 0;
    for (let i = 0; i < n; i++) { all += ir[i] ** 2; if (i > n * 0.75) tail += ir[i] ** 2; }
    check(tail / all < 1e-5, `${name}: the response dies out inside the IR (tail ${(10 * Math.log10(tail / all)).toFixed(0)} dB)`);
    // Back through the FFT: the IR's spectrum is H.
    const re = Float64Array.from(ir);
    const im = new Float64Array(n);
    TL.fft(re, im);
    let worst = 0;
    for (const f of [100, 500, 2000, 6000]) {
      const k = Math.round((f * n) / sr);
      worst = Math.max(worst, Math.abs(dB([re[k], im[k]]) - dB(H((k * sr) / n))));
    }
    check(worst < 0.05, `${name}: its spectrum is H (worst ${worst.toFixed(3)} dB)`);
  }
}

console.log('where the pickup sits on the string');
{
  // The neck humbucker at 152 mm of a 629 mm string: near a quarter, so the 4th harmonic is almost
  // nulled; the bridge pickup hears it fine.
  const L = TL.GUITARS.lp.scale;
  const w = (k, n) => Math.abs(TL.pickupWeight('lp', k, n, L));
  check(w('neck', 4) < 0.25 * w('bridge', 4) * (w('neck', 1) / w('bridge', 1)), 'neck pickup near a quarter of the string: the 4th harmonic is weak');
  check(w('bridge', 1) < w('neck', 1) / 2, 'the bridge pickup hears less of the fundamental');
  // A humbucker's two coils average: the highest harmonics are weaker than a single coil at the same place.
  const hb = Math.abs(TL.pickupWeight('lp', 'bridge', 30, L));
  const sc = Math.abs(Math.sin((30 * Math.PI * 0.042) / L));
  check(hb < sc, 'two coils filter the top harmonics');
}

console.log('the amps');
{
  const sr = 48000;
  const n = 1 << 14;
  const k0 = 67; // ≈ 196 Hz, whole cycles in the window
  const sine = (v) => Float64Array.from({ length: n }, (_, i) => v * Math.sin((2 * Math.PI * k0 * i) / n));
  const thdOf = (id, knobs, v, type) => TL.thd(TL.runAmp(sine(v), TL.ampChain(id, { ...Object.fromEntries(TL.AMPS[id].knobs.map(([k, , d]) => [k, d])), ...knobs }, type), sr), k0);
  const fClean = thdOf('fender', { volume: 2 }, 0.3);
  const fLoud = thdOf('fender', { volume: 10 }, 0.5);
  const mCrunch = thdOf('marshall', { gain: 6 }, 0.3);
  const vClean = thdOf('vox', { volume: 2 }, 0.1);
  const vLoud = thdOf('vox', { volume: 10 }, 0.5);
  console.log(`  THD: Fender vol 2 ${(100 * fClean).toFixed(1)}%, vol 10 ${(100 * fLoud).toFixed(1)}%; Marshall gain 6 ${(100 * mCrunch).toFixed(1)}%; Vox vol 2 ${(100 * vClean).toFixed(1)}%, vol 10 ${(100 * vLoud).toFixed(1)}%`);
  check(fClean < 0.02, 'Fender at volume 2 is clean');
  check(fLoud > 0.05, 'Fender at 10 breaks up');
  check(mCrunch > 0.05 && mCrunch > fClean * 5, 'Marshall crunches');
  check(vClean < 0.02 && vLoud > 0.05, 'Vox: clean low, chimey break-up high');
  const kt = Object.fromEntries(TL.AMPS.katana.types.map((t) => [t, thdOf('katana', { gain: 5 }, 0.3, t)]));
  console.log(`  Katana THD: ${Object.entries(kt).map(([t, v]) => `${t} ${(100 * v).toFixed(1)}%`).join(', ')}`);
  check(kt.clean < kt.crunch && kt.crunch < kt.brown && kt.acoustic <= kt.clean + 0.005, 'Katana: clean < crunch < brown');
  // A WaveShaper curve over its range gives the same as the function it samples.
  const b = TL.AMPS.marshall.chain[2];
  const r = TL.stageRange(b);
  const c = TL.stageCurve(b, r);
  const i = 3000;
  const x = ((2 * i) / (c.length - 1) - 1) * r;
  check(Math.abs(c[i] - b.gain * TL.triode(x, b.pos, b.neg)) < 1e-4, 'the stage curve samples the triode');
  check(Math.abs(c[c.length - 1]) > 0.99 * b.gain * b.pos, 'the curve reaches the clip inside its range');
}

console.log('the strings, against a real electric guitar');
{
  // The real low E: its partials' frequencies give the string's stiffness B, their fall over time the
  // loss. Then the model's own pluck, analysed the same way, should agree with the recording.
  const raw = fs.readFileSync(path.join(__dirname, 'data', 'guitar-electric-E2.s16'));
  const sr = 12000;
  const x = new Float64Array(raw.length / 2);
  for (let i = 0; i < x.length; i++) x[i] = raw.readInt16LE(2 * i) / 32768;
  const analyse = (sig, rate) => {
    const N = 1 << 12;
    const spec = (off) => {
      const re = new Float64Array(N);
      const im = new Float64Array(N);
      for (let i = 0; i < N && off + i < sig.length; i++) re[i] = sig[off + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
      TL.fft(re, im);
      return re.map((v, k) => Math.hypot(v, im[k]));
    };
    const T0 = 0.3;
    const T1 = 1.05;
    const s0 = spec(Math.round(T0 * rate));
    const s1 = spec(Math.round(T1 * rate));
    const top = Math.max(...s0.slice(0, N / 2));
    const lvl = (s, k) => 20 * Math.log10(Math.max(1e-12, s[k - 1], s[k], s[k + 1]) / top);
    const f0 = 82.41;
    const parts = [];
    let ratio = 1; // f_n / (n·f0) so far: the partials stretch upward, so follow them
    for (let n = 1; n <= 20; n++) {
      // the strongest bin within ±1.2% of where the stretch so far puts partial n, refined by a parabola
      const lo = Math.floor((n * f0 * ratio * 0.988 * N) / rate);
      const hi = Math.ceil((n * f0 * ratio * 1.012 * N) / rate);
      let k = lo;
      for (let j = lo; j <= hi; j++) if (s0[j] > s0[k]) k = j;
      if (lvl(s0, k) < -60) continue; // weaker ones are lost in the noise, and their peaks wander
      const [a, b, c] = [s0[k - 1], s0[k], s0[k + 1]].map((v) => Math.log(v + 1e-12));
      const f = ((k + (0.5 * (a - c)) / (a - 2 * b + c)) * rate) / N;
      ratio = f / (n * f0);
      // the decay only where the partial is still well above the noise at the second look
      parts.push({ n, f, drop: lvl(s1, k) > -55 ? (lvl(s0, k) - lvl(s1, k)) / (T1 - T0) : null });
    }
    // f_n / n = f0 √((1 + B n²)/(1 + B)) ⇒ (f_n / n)² is linear in n²: slope / intercept ≈ B
    const H = parts.filter((p) => p.n >= 2);
    const X = H.map((p) => p.n * p.n);
    const Y = H.map((p) => (p.f / p.n) ** 2);
    const mx = X.reduce((a, v) => a + v, 0) / X.length;
    const my = Y.reduce((a, v) => a + v, 0) / Y.length;
    let sxy = 0;
    let sxx = 0;
    X.forEach((v, i) => { sxy += (v - mx) * (Y[i] - my); sxx += (v - mx) ** 2; });
    const slope = sxy / sxx;
    const B = slope / (my - slope * mx);
    // decay in dB/s against frequency, a straight line
    const P = parts.filter((p) => p.drop != null);
    const fx = P.reduce((a, p) => a + p.f, 0) / P.length;
    const dy = P.reduce((a, p) => a + p.drop, 0) / P.length;
    let s2 = 0;
    let s3 = 0;
    P.forEach((p) => { s2 += (p.f - fx) * (p.drop - dy); s3 += (p.f - fx) ** 2; });
    const b = s2 / s3;
    return { B, a: dy - b * fx, b, parts: parts.length, mean: dy };
  };
  const real = analyse(x, sr);
  const model = TL.pluck('lp', [{ s: 6, fret: 0, t: 0, vel: 0.8 }], { sr, dur: 2.4, pick: 0.12, fmax: 4000 });
  const mine = analyse(Float64Array.from(model.bridge, (v, i) => v + model.neck[i]), sr);
  console.log(`  real: B ${real.B.toExponential(2)}, decay ${real.a.toFixed(1)} + ${real.b.toFixed(4)}·f dB/s, ${real.mean.toFixed(1)} dB/s on average (${real.parts} partials)`);
  console.log(`  model: B ${mine.B.toExponential(2)}, decay ${mine.a.toFixed(1)} + ${mine.b.toFixed(4)}·f dB/s, ${mine.mean.toFixed(1)} on average; in the code: B ${TL.STIFF.toExponential(2)}, ${TL.LOSS.a} + ${TL.LOSS.b}·f`);
  check(real.B > TL.STIFF / 2 && real.B < TL.STIFF * 2, 'the model\'s stiffness is the real string\'s');
  check(mine.B > real.B / 2 && mine.B < real.B * 2, 'the model\'s pluck is as inharmonic as the real one');
  check(Math.abs(mine.mean - real.mean) < 0.5 * real.mean, `partials fall as fast as the real string's (${mine.mean.toFixed(1)} vs ${real.mean.toFixed(1)} dB/s on average)`);
  check(real.b > 0 && mine.b > 0, 'higher partials die faster, in both');
}

console.log('the guitar volume knob vs loudness (the table in lessons.html, lesson 6)');
{
  const sr = 48000;
  const n = 1 << 14;
  const k0 = 67;
  const sine = (v) => Float64Array.from({ length: n }, (_, i) => v * Math.sin((2 * Math.PI * k0 * i) / n));
  const rms = (y) => Math.sqrt(y.reduce((a, v) => a + v * v, 0) / y.length);
  const run = (id, kn, v) => {
    const d = Object.fromEntries(TL.AMPS[id].knobs.map(([k, , x]) => [k, x]));
    const y = TL.runAmp(sine(v), TL.ampChain(id, { ...d, ...kn }), sr);
    return { db: 20 * Math.log10(rms(y)), thd: TL.thd(y, k0) };
  };
  const down = 10 ** (-12 / 20);
  const drop = (id, kn) => { const a = run(id, kn, 0.8); const b = run(id, kn, 0.8 * down); return { d: b.db - a.db, t0: a.thd, t1: b.thd }; };
  check(Math.abs(20 * Math.log10(TL.audioTaper(0.7)) + 11.8) < 0.2, 'a volume knob at 7 is about −12 dB');
  const clean = drop('fender', { volume: 2 });
  const edge = drop('fender', { volume: 7 });
  const sat = drop('marshall', { gain: 6 });
  console.log(`  −12 dB in: clean ${clean.d.toFixed(1)} dB, edge ${edge.d.toFixed(1)} dB (THD ${(100 * edge.t0).toFixed(0)}% → ${(100 * edge.t1).toFixed(0)}%), crunch ${sat.d.toFixed(1)} dB`);
  check(Math.abs(clean.d + 11.5) < 0.6, 'clean: the speaker drops almost as much as the input');
  check(Math.abs(edge.d + 9.5) < 0.6 && edge.t0 > 0.06 && edge.t1 < 0.02, 'edge of breakup: a few dB less than the input, and it cleans up');
  check(sat.d > -1 && sat.t1 > 0.1, 'saturated: the level barely moves, and it stays dirty');
}

console.log('levels');
{
  const sr = 24000;
  for (const gid of Object.keys(TL.GUITARS)) {
    const emf = TL.pluck(gid, TL.shapeNotes('e', 0.8), { sr, dur: 0.6, fmax: 6000 });
    const key = TL.GUITARS[gid].positions[TL.GUITARS[gid].sel].on[0];
    let pk = 0;
    for (const v of emf[key]) pk = Math.max(pk, Math.abs(v));
    check(pk > 0.2 && pk < 3, `${gid}: a strummed E peaks at ${pk.toFixed(2)} V of EMF`);
  }
  for (const s of Object.keys(TL.SHAPES)) check(TL.shapeNotes(s).length > 0, `shape ${s}`);
}

console.log(failures ? `${failures} failure(s)` : 'all tone lab tests passed');
process.exit(failures ? 1 : 0);
