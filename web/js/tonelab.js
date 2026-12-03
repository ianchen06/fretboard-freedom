// Tone lab (no DOM): a guitar's strings, pickups and controls and an amp, modelled stage by stage, so
// the page can play it, draw its waveform at each stage and plot its frequency response.
//
// What is modelled, and where the numbers come from (more in the README's Tone lab section):
// - The strings (modal synthesis): each string is a sum of its modes, n·f0·√(1 + B·n²) (a stiff string),
//   each decaying exponentially. A pluck is a triangle at the pick position, so mode n starts at
//   2hL²/(n²π²p(L − p))·sin(nπp/L). A magnetic pickup's voltage follows the string's velocity under it
//   (Faraday), so mode n reaches it weighted by sin(nπd/L) at the pickup's distance d from the bridge,
//   averaged over the pickup's width, and over both coils of a humbucker. The stiffness B and the decay
//   (dB/s growing with frequency) are fitted to the real electric guitar's low E in test/data
//   (test/tonelab.test.js re-measures them).
// - The pickups and controls (a circuit, solved exactly at every frequency by nodal analysis): a pickup
//   is a voltage source in series with its coil's inductance L and resistance R, with its winding
//   capacitance C across it (Lemme, "The Secrets of Electric Guitar Pickups"; we read it as quoted, his
//   site was not reachable). The volume pot is a voltage divider, the tone pot a variable resistor in
//   series with the tone capacitor to ground, the cable a capacitance, the amp a 1 MΩ load. The switch
//   connects pickups as each guitar is wired, so the interactions are real: on a Les Paul in the middle
//   position, turning one volume to 0 silences both pickups. R and the resonant peak are Seymour Duncan's
//   published figures for comparable pickups (as retailers and Duncan's forum quote them; Duncan's site was
//   not reachable); C is what gives that peak with the L; L is from published typical ranges. Pot values
//   and tone caps: Fender's and Gibson's usual parts (250k/500k audio taper, .022 µF), from their parts
//   listings, not from these models' own spec sheets, which don't give them. Pickup positions are our
//   own estimates.
// - The amps (the block approach of Pakarinen & Yeh, "A Review of Digital Techniques for Modeling
//   Vacuum-Tube Guitar Amplifiers", Computer Music Journal 33(2), 2009: linear filters between static
//   nonlinearities). Each preamp triode is a gain with an asymmetric soft clip (grid conduction on one
//   side, cutoff on the other), the power amp a symmetric soft clip, in the order each amp's circuit has
//   them. The tone stack is exact: the Fender/Marshall/Vox three-knob stack's transfer function from
//   Yeh & Smith ("Discretization of the '59 Fender Bassman Tone Stack", DAFx 2006), as coded by Yeh in
//   the CAPS plugin and in guitarix, with their component values for the '69 Twin Reverb (AA270), the
//   JCM800 2203 and the AC30 Top Boost (which both note is an approximation: the AC30's stack differs).
//   The speaker cabinets are equalizer approximations of our own, not measurements.
(function (root) {
  'use strict';
  const TAU = 2 * Math.PI;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---------- complex numbers: [re, im] ----------
  const cadd = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const csub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const cdiv = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const cabs = (a) => Math.hypot(a[0], a[1]);
  const cinv = (a) => cdiv([1, 0], a);

  // Solves Y·v = i for complex Y (n×n, row arrays of [re, im]); Gaussian elimination with pivoting.
  function solve(Y, I) {
    const n = I.length;
    const A = Y.map((row, r) => [...row.map((c) => c.slice()), I[r].slice()]);
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (cabs(A[r][c]) > cabs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]];
      const piv = A[c][c];
      if (cabs(piv) < 1e-300) continue;
      for (let r = c + 1; r < n; r++) {
        const f = cdiv(A[r][c], piv);
        if (!f[0] && !f[1]) continue;
        for (let k = c; k <= n; k++) A[r][k] = csub(A[r][k], cmul(f, A[c][k]));
      }
    }
    const v = new Array(n);
    for (let r = n - 1; r >= 0; r--) {
      let s = A[r][n];
      for (let k = r + 1; k < n; k++) s = csub(s, cmul(A[r][k], v[k]));
      v[r] = cabs(A[r][r]) < 1e-300 ? [0, 0] : cdiv(s, A[r][r]);
    }
    return v;
  }

  // ---------- a circuit: nodes 1..n (0 = ground), two-terminal impedances, pickups as sources ----------
  // elems: { a, b, z: (w) => [re, im] }. sources: { node, z: (w) => Z of the coil, id } (EMF in series
  // with z, turned into its Norton equivalent). Returns, at angular frequency w, the output voltage for
  // 1 V of EMF from each source: { id: [re, im] }.
  function nodal(net, w) {
    const n = net.nodes;
    const Y = Array.from({ length: n }, () => Array.from({ length: n }, () => [0, 0]));
    const stamp = (a, b, y) => {
      if (a) Y[a - 1][a - 1] = cadd(Y[a - 1][a - 1], y);
      if (b) Y[b - 1][b - 1] = cadd(Y[b - 1][b - 1], y);
      if (a && b) { Y[a - 1][b - 1] = csub(Y[a - 1][b - 1], y); Y[b - 1][a - 1] = csub(Y[b - 1][a - 1], y); }
    };
    for (const e of net.elems) stamp(e.a, e.b, cinv(e.z(w)));
    const ys = net.sources.map((s) => cinv(s.z(w)));
    net.sources.forEach((s, k) => stamp(s.node, 0, ys[k]));
    const out = {};
    net.sources.forEach((s, k) => {
      const I = Array.from({ length: n }, () => [0, 0]);
      I[s.node - 1] = ys[k]; // EMF of 1 V through the coil's impedance
      out[s.id] = solve(Y, I)[net.out - 1];
    });
    return out;
  }
  const Rz = (r) => () => [Math.max(r, 1e-3), 0];
  const Cz = (c) => (w) => [0, -1 / (Math.max(w, 1e-6) * c)];
  const RCz = (r, c) => (w) => [Math.max(r, 1e-3), -1 / (Math.max(w, 1e-6) * c)];
  const RLz = (r, l) => (w) => [r, w * l];

  // ---------- pots ----------
  // Audio ("A") taper: 10% of the resistance at half rotation, an exponential through that point.
  // (Pot makers' A tapers are 10% or 15% at 50%; the curve between is ours.)
  const audioTaper = (x) => (81 ** clamp(x, 0, 1) - 1) / 80;
  const linTaper = (x) => clamp(x, 0, 1);

  // ---------- pickups ----------
  // R (Ω), L (H), peak (Hz, unloaded), C = 1/((2π·peak)²·L). width: the magnetic window along the string
  // (m); coils: offsets of the coil centres from the pickup's centre (m), toward the neck positive.
  // out: EMF per m/s of string velocity, relative (turns ∝ R within a design; calibrated so a hard strum
  // on a Les Paul's bridge humbucker peaks near 1 V).
  const PICKUPS = {
    hbNeck: { name: 'Humbucker (neck)', R: 7430, L: 4.0, peak: 6800, width: 0.012, coils: [-0.009, 0.009], src: "Seymour Duncan '59 neck: 7.43 kΩ, 6.8 kHz" },
    hbBridge: { name: 'Humbucker (bridge)', R: 8130, L: 4.5, peak: 6000, width: 0.012, coils: [-0.009, 0.009], src: "Seymour Duncan '59 bridge: 8.13 kΩ, 6.0 kHz" },
    strat: { name: 'Strat single coil', R: 6400, L: 2.3, peak: 9000, width: 0.010, coils: [0], src: 'Seymour Duncan SSL-1: 6.4 kΩ, 9 kHz' },
    teleBridge: { name: 'Tele bridge', R: 7600, L: 3.0, peak: 8500, width: 0.012, coils: [0], src: 'Seymour Duncan STL-1B: 7.6 kΩ, 8.5 kHz' },
    teleNeck: { name: 'Tele neck', R: 7200, L: 2.6, peak: 8000, width: 0.009, coils: [0], src: 'our estimate (no published peak found)' },
    p90Neck: { name: 'P-90 (neck)', R: 8220, L: 6.5, peak: 4300, width: 0.022, coils: [0], src: 'Seymour Duncan SP90-1 neck: 8.22 kΩ, 4.3 kHz' },
    p90Bridge: { name: 'P-90 (bridge)', R: 9350, L: 7.4, peak: 3800, width: 0.022, coils: [0], src: 'Seymour Duncan SP90-1 bridge: 9.35 kΩ, 3.8 kHz; 7.41 H (Antiquity P-90)' },
  };
  for (const p of Object.values(PICKUPS)) p.C = 1 / ((TAU * p.peak) ** 2 * p.L);
  const EMF_K = 0.0075; // V per (m/s) per kΩ of coil: see PICKUPS.out above

  // ---------- guitars ----------
  // scale: m. at: each pickup's centre, m from the bridge saddle (our estimates). wiring: 'gibson' (a
  // volume and tone per pickup; the switch picks the volume pots' wipers) or 'fender' (the switch picks
  // pickups; one master volume; tones on the switched node). knobs: [id, label, default 0–10].
  const GUITARS = {
    lp: {
      name: 'Les Paul style', scale: 0.6286, wiring: 'gibson', pot: 500e3, cap: 22e-9,
      pickups: { neck: { type: 'hbNeck', at: 0.152 }, bridge: { type: 'hbBridge', at: 0.042 } },
      positions: [{ label: 'Rhythm (neck)', on: ['neck'] }, { label: 'Middle (both)', on: ['neck', 'bridge'] }, { label: 'Treble (bridge)', on: ['bridge'] }],
      knobs: [['volNeck', 'Neck volume'], ['volBridge', 'Bridge volume'], ['toneNeck', 'Neck tone'], ['toneBridge', 'Bridge tone']],
      sel: 2,
    },
    p90: {
      name: 'P-90 guitar', scale: 0.6286, wiring: 'gibson', pot: 500e3, cap: 22e-9,
      pickups: { neck: { type: 'p90Neck', at: 0.150 }, bridge: { type: 'p90Bridge', at: 0.045 } },
      positions: [{ label: 'Rhythm (neck)', on: ['neck'] }, { label: 'Middle (both)', on: ['neck', 'bridge'] }, { label: 'Treble (bridge)', on: ['bridge'] }],
      knobs: [['volNeck', 'Neck volume'], ['volBridge', 'Bridge volume'], ['toneNeck', 'Neck tone'], ['toneBridge', 'Bridge tone']],
      sel: 2,
    },
    strat: {
      name: 'Strat style', scale: 0.6477, wiring: 'fender', pot: 250e3, cap: 22e-9,
      pickups: { neck: { type: 'strat', at: 0.160 }, middle: { type: 'strat', at: 0.098 }, bridge: { type: 'strat', at: 0.042 } },
      positions: [
        { label: '1 · Bridge', on: ['bridge'] }, { label: '2 · Bridge + middle', on: ['bridge', 'middle'] }, { label: '3 · Middle', on: ['middle'] },
        { label: '4 · Middle + neck', on: ['middle', 'neck'] }, { label: '5 · Neck', on: ['neck'] },
      ],
      // Fender's Player Stratocaster: Tone 1 for the neck and middle pickups, Tone 2 for the bridge.
      tones: { tone1: ['neck', 'middle'], tone2: ['bridge'] },
      knobs: [['vol', 'Volume'], ['tone1', 'Tone 1 (neck, middle)'], ['tone2', 'Tone 2 (bridge)']],
      sel: 0,
    },
    tele: {
      name: 'Telecaster style', scale: 0.6477, wiring: 'fender', pot: 250e3, cap: 22e-9,
      pickups: { neck: { type: 'teleNeck', at: 0.163 }, bridge: { type: 'teleBridge', at: 0.040 } },
      positions: [{ label: 'Bridge', on: ['bridge'] }, { label: 'Both', on: ['bridge', 'neck'] }, { label: 'Neck', on: ['neck'] }],
      tones: { tone: ['neck', 'bridge'] },
      knobs: [['vol', 'Volume'], ['tone', 'Tone']],
      sel: 0,
    },
  };

  // The circuit for a guitar's settings: st = { sel, knobs: { id: 0–10 }, cablePf, wiring50s }.
  // The output is the amp's input: the cable's capacitance and the amp's 1 MΩ.
  function guitarNet(gid, st) {
    const g = GUITARS[gid];
    const pos = g.positions[clamp(st.sel, 0, g.positions.length - 1)];
    const k = (id) => clamp((st.knobs && st.knobs[id] != null ? st.knobs[id] : 10) / 10, 0, 1);
    let nodes = 1;
    const out = 1;
    const elems = [];
    const sources = [];
    const add = (a, b, z) => elems.push({ a, b, z });
    add(out, 0, Cz((st.cablePf != null ? st.cablePf : 500) * 1e-12));
    add(out, 0, Rz(1e6));
    const pickup = (node, key) => {
      const p = PICKUPS[g.pickups[key].type];
      sources.push({ id: key, node, z: RLz(p.R, p.L) });
      add(node, 0, Cz(p.C));
    };
    if (g.wiring === 'gibson') {
      for (const key of pos.on) {
        const hot = ++nodes;
        pickup(hot, key);
        const cap = key[0].toUpperCase() + key.slice(1);
        const r = audioTaper(k(`vol${cap}`));
        add(hot, out, Rz(g.pot * (1 - r)));
        add(out, 0, Rz(g.pot * r));
        add(st.wiring50s ? out : hot, 0, RCz(g.pot * audioTaper(k(`tone${cap}`)), g.cap));
      }
    } else {
      const sw = ++nodes;
      for (const key of pos.on) pickup(sw, key);
      const r = audioTaper(k('vol'));
      add(sw, out, Rz(g.pot * (1 - r)));
      add(out, 0, Rz(g.pot * r));
      for (const [id, keys] of Object.entries(g.tones)) {
        if (keys.some((x) => pos.on.includes(x))) add(sw, 0, RCz(g.pot * audioTaper(k(id)), g.cap));
      }
    }
    return { nodes, out, elems, sources, on: pos.on };
  }

  // The guitar's response from each selected pickup's EMF to the amp input, at frequency f (Hz).
  const guitarH = (net, f) => nodal(net, TAU * f);

  // ---------- the tone stack (Yeh & Smith) ----------
  // Component values (Ω, F) from Yeh's CAPS plugin, as guitarix also uses them.
  const STACKS = {
    twin: { R1: 250e3, R2: 250e3, R3: 10e3, R4: 100e3, C1: 120e-12, C2: 100e-9, C3: 47e-9, name: "'69 Twin Reverb AA270" },
    jcm800: { R1: 220e3, R2: 1e6, R3: 22e3, R4: 33e3, C1: 470e-12, C2: 22e-9, C3: 22e-9, name: 'JCM800 2203' },
    ac30: { R1: 1e6, R2: 1e6, R3: 10e3, R4: 100e3, C1: 50e-12, C2: 22e-9, C3: 22e-9, name: 'AC30 Top Boost (approximate)' },
    bassman: { R1: 250e3, R2: 1e6, R3: 25e3, R4: 56e3, C1: 250e-12, C2: 20e-9, C3: 20e-9, name: "'59 Bassman 5F6-A" },
  };
  // Knob (0–1) → pot position: treble linear; bass and middle log, as CAPS and guitarix map them.
  const stackPos = (t, m, l) => ({ t: clamp(t, 0, 1), m: 10 ** ((clamp(m, 0, 1) - 1) * 3.5), l: Math.exp((clamp(l, 0, 1) - 1) * 3.4) });
  // The analog coefficients: H(s) = (b1 s + b2 s² + b3 s³) / (1 + a1 s + a2 s² + a3 s³).
  function stackCoefs(c, { t, m, l }) {
    const { R1, R2, R3, R4, C1, C2, C3 } = c;
    const b1 = t * C1 * R1 + m * C3 * R3 + l * (C1 * R2 + C2 * R2) + (C1 * R3 + C2 * R3);
    const b2 = t * (C1 * C2 * R1 * R4 + C1 * C3 * R1 * R4) - m * m * (C1 * C3 * R3 * R3 + C2 * C3 * R3 * R3)
      + m * (C1 * C3 * R1 * R3 + C1 * C3 * R3 * R3 + C2 * C3 * R3 * R3) + l * (C1 * C2 * R1 * R2 + C1 * C2 * R2 * R4 + C1 * C3 * R2 * R4)
      + l * m * (C1 * C3 * R2 * R3 + C2 * C3 * R2 * R3) + (C1 * C2 * R1 * R3 + C1 * C2 * R3 * R4 + C1 * C3 * R3 * R4);
    const b3 = l * m * (C1 * C2 * C3 * R1 * R2 * R3 + C1 * C2 * C3 * R2 * R3 * R4) - m * m * (C1 * C2 * C3 * R1 * R3 * R3 + C1 * C2 * C3 * R3 * R3 * R4)
      + m * (C1 * C2 * C3 * R1 * R3 * R3 + C1 * C2 * C3 * R3 * R3 * R4) + t * C1 * C2 * C3 * R1 * R3 * R4 - t * m * C1 * C2 * C3 * R1 * R3 * R4
      + t * l * C1 * C2 * C3 * R1 * R2 * R4;
    const a1 = (C1 * R1 + C1 * R3 + C2 * R3 + C2 * R4 + C3 * R4) + m * C3 * R3 + l * (C1 * R2 + C2 * R2);
    const a2 = m * (C1 * C3 * R1 * R3 - C2 * C3 * R3 * R4 + C1 * C3 * R3 * R3 + C2 * C3 * R3 * R3) + l * m * (C1 * C3 * R2 * R3 + C2 * C3 * R2 * R3)
      - m * m * (C1 * C3 * R3 * R3 + C2 * C3 * R3 * R3) + l * (C1 * C2 * R2 * R4 + C1 * C2 * R1 * R2 + C1 * C3 * R2 * R4 + C2 * C3 * R2 * R4)
      + (C1 * C2 * R1 * R4 + C1 * C3 * R1 * R4 + C1 * C2 * R3 * R4 + C1 * C2 * R1 * R3 + C1 * C3 * R3 * R4 + C2 * C3 * R3 * R4);
    const a3 = l * m * (C1 * C2 * C3 * R1 * R2 * R3 + C1 * C2 * C3 * R2 * R3 * R4) - m * m * (C1 * C2 * C3 * R1 * R3 * R3 + C1 * C2 * C3 * R3 * R3 * R4)
      + m * (C1 * C2 * C3 * R3 * R3 * R4 + C1 * C2 * C3 * R1 * R3 * R3 - C1 * C2 * C3 * R1 * R3 * R4) + l * C1 * C2 * C3 * R1 * R2 * R4
      + C1 * C2 * C3 * R1 * R3 * R4;
    return { b: [0, b1, b2, b3], a: [1, a1, a2, a3] };
  }
  function polyAt(p, s) { let r = [0, 0]; for (let i = p.length - 1; i >= 0; i--) r = cadd(cmul(r, s), [p[i], 0]); return r; }
  const stackH = (coefs, f) => { const s = [0, TAU * f]; return cdiv(polyAt(coefs.b, s), polyAt(coefs.a, s)); };
  // The same stack as a circuit (for the test that checks the formula against nodal analysis).
  function stackNet(c, { t, m, l }) {
    // nodes: 1 in (driven), 2 treble pot top, 3 out (treble wiper), 4 treble pot bottom, 5 the slope
    // resistor / C2 / C3 junction, 6 the mid pot's top (where the bass pot ends), 7 the mid pot's wiper
    // (C3). Of the ways to wire the bass and C3 to the mid pot, this is the one that gives the formula
    // exactly (the test checks it at every setting).
    const elems = [
      { a: 1, b: 2, z: Cz(c.C1) }, { a: 1, b: 5, z: Rz(c.R4) }, { a: 5, b: 4, z: Cz(c.C2) }, { a: 5, b: 7, z: Cz(c.C3) },
      { a: 2, b: 3, z: Rz(c.R1 * (1 - t)) }, { a: 3, b: 4, z: Rz(c.R1 * t) }, { a: 4, b: 6, z: Rz(c.R2 * l) },
      { a: 6, b: 7, z: Rz(c.R3 * (1 - m)) }, { a: 7, b: 0, z: Rz(c.R3 * m) },
    ];
    return { nodes: 7, out: 3, elems, sources: [{ id: 'in', node: 1, z: Rz(1e-6) }] };
  }

  // ---------- amps ----------
  // A chain of blocks, in the order of each amp's circuit:
  //   stage: a triode gain stage: coupling high-pass (hp Hz), gain, asymmetric clip (pos/neg: volts at
  //          its grid where it saturates), and the Miller roll-off (lp Hz)
  //   stack: the tone stack; pot: a knob's pot as a divider (audio taper); power: the push-pull power
  //   amp, clipping symmetrically at `clip` volts at its input (asym: a single-ended-like lean)
  //   pad: a fixed loss (mixing resistors); presence / cut: the Marshall's presence (a treble shelf in the feedback), the Vox's cut (a treble
  //   cut before the power amp)
  // Knob values are 0–10. The cab is one of CABS.
  const AMPS = {
    fender: {
      name: 'Fender-style clean', like: "a blackface Twin Reverb: tone stack straight after the first stage, then the volume", stack: 'twin', cab: 'open212', reverb: true,
      knobs: [['volume', 'Volume', 3], ['treble', 'Treble', 6], ['middle', 'Middle', 5], ['bass', 'Bass', 4], ['reverb', 'Reverb', 2]],
      chain: [
        { type: 'stage', gain: 35, pos: 1.2, neg: 2.6, hp: 20, lp: 14000 },
        { type: 'stack' },
        { type: 'pot', knob: 'volume' },
        { type: 'stage', gain: 35, pos: 1.2, neg: 2.6, hp: 20, lp: 12000 },
        { type: 'power', clip: 28 },
      ],
    },
    marshall: {
      name: 'Marshall-style crunch', like: 'a JCM800 2203: two stages and a cathode follower before the tone stack, then the master', stack: 'jcm800', cab: 'closed412',
      knobs: [['gain', 'Pre-amp volume', 6], ['master', 'Master', 4], ['treble', 'Treble', 6], ['middle', 'Middle', 5], ['bass', 'Bass', 4], ['presence', 'Presence', 5]],
      chain: [
        { type: 'stage', gain: 35, pos: 1.2, neg: 2.6, hp: 25, lp: 16000 },
        { type: 'pot', knob: 'gain' },
        { type: 'stage', gain: 40, pos: 1.0, neg: 1.4, hp: 110, lp: 9000 }, // the cold-biased second stage
        { type: 'stage', gain: 1, pos: 6, neg: 12, hp: 20, lp: 20000 }, // cathode follower
        { type: 'stack' },
        { type: 'pot', knob: 'master' },
        { type: 'power', clip: 3 },
        { type: 'presence', knob: 'presence' },
      ],
    },
    vox: {
      name: 'Vox-style chime', like: 'an AC30 Top Boost: two stages into the tone stack, volume, then an EL84 power amp with Cut', stack: 'ac30', fixedMid: 1, cab: 'blue212',
      knobs: [['volume', 'Volume', 5], ['treble', 'Treble', 6], ['bass', 'Bass', 5], ['cut', 'Cut', 3]],
      chain: [
        { type: 'stage', gain: 35, pos: 1.2, neg: 2.6, hp: 25, lp: 16000 },
        { type: 'pad', value: 0.1 }, // the channel mixing resistors
        { type: 'stage', gain: 25, pos: 1.4, neg: 3, hp: 25, lp: 15000 }, // the Top Boost stage
        { type: 'stack' },
        { type: 'pot', knob: 'volume' },
        { type: 'power', clip: 7, asym: 0.25 },
        { type: 'cut', knob: 'cut' },
      ],
    },
    katana: {
      name: 'BOSS Katana style', like: 'the KATANA’s knobs. BOSS doesn’t publish its circuits, so each amp type borrows the nearest tube amp above', cab: 'open112',
      types: ['clean', 'crunch', 'brown', 'lead', 'acoustic'],
      knobs: [['gain', 'Gain', 5], ['volume', 'Volume', 5], ['bass', 'Bass', 5], ['middle', 'Middle', 5], ['treble', 'Treble', 5]],
    },
  };
  // Katana types → a borrowed amp, how its Gain and Volume map, extra gain, cab.
  const KATANA = {
    clean: { amp: 'fender', gainKnob: 'volume', boost: 0.6, label: 'Clean' },
    crunch: { amp: 'vox', gainKnob: 'volume', boost: 1, label: 'Crunch' },
    brown: { amp: 'marshall', gainKnob: 'gain', boost: 2.2, label: 'Brown' },
    lead: { amp: 'marshall', gainKnob: 'gain', boost: 1.5, label: 'Lead' },
    acoustic: { amp: 'fender', gainKnob: 'volume', boost: 0.25, label: 'Acoustic', noCab: true },
  };

  // An amp's settings → the concrete chain: [{ ...block, value (for pots), coefs (stack) }], cab, reverb.
  function ampChain(id, knobs, type = 'clean') {
    let a = AMPS[id];
    let kn = { ...knobs };
    let boost = 1;
    let cab = a.cab;
    if (id === 'katana') {
      const kt = KATANA[type] || KATANA.clean;
      a = AMPS[kt.amp];
      boost = kt.boost;
      kn = { treble: knobs.treble, middle: knobs.middle, bass: knobs.bass, presence: 5, cut: 2, reverb: 0 };
      kn[kt.gainKnob] = knobs.gain;
      if (kt.amp === 'marshall') kn.master = knobs.volume;
      else kn._out = knobs.volume;
      cab = kt.noCab ? null : AMPS.katana.cab;
    }
    const v = (k, d = 5) => clamp((kn[k] != null ? kn[k] : d) / 10, 0, 1);
    const c = STACKS[a.stack];
    const coefs = stackCoefs(c, stackPos(v('treble'), a.fixedMid != null ? a.fixedMid : v('middle'), v('bass')));
    const chain = a.chain.map((b) => {
      if (b.type === 'stack') return { ...b, coefs };
      if (b.type === 'pot') return { ...b, value: audioTaper(v(b.knob)) };
      if (b.type === 'stage' && b === a.chain[0]) return { ...b, gain: b.gain * boost };
      if (b.type === 'presence') return { ...b, db: 8 * v(b.knob) };
      if (b.type === 'cut') return { ...b, hz: 18000 * 0.08 ** v(b.knob) }; // 18 kHz (off) to ~1.4 kHz
      return { ...b };
    });
    // Katana's Volume on a non-master amp: the output level, after the power amp.
    const outGain = kn._out != null ? audioTaper(kn._out / 10) * 2 : 1;
    return { chain, cab, reverb: a.reverb ? v('reverb', 0) : 0, outGain, stack: c, base: id === 'katana' ? (KATANA[type] || KATANA.clean).amp : id };
  }

  // A triode stage's transfer: volts at the grid → volts at the plate (inverted away: only the shape
  // matters to the ear). Grid conduction squashes the positive side at `pos`, cutoff the negative at `neg`.
  const triode = (x, pos, neg) => (x >= 0 ? pos * Math.tanh(x / pos) : neg * Math.tanh(x / neg));
  // A WaveShaper curve over ±range volts (the node's input is scaled by 1/range).
  function stageCurve({ gain, pos, neg }, range, n = 4096) {
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) c[i] = gain * triode(((2 * i) / (n - 1) - 1) * range, pos, neg);
    return c;
  }
  // The power amp: symmetric soft clip at `clip` volts in, scaled to ±1 out; asym leans it single-ended.
  const power = (x, clip, asym = 0) => { const u = x / clip; return Math.tanh(u + asym * u * u) - Math.tanh(0); };
  function powerCurve({ clip, asym = 0 }, range, n = 4096) {
    const c = new Float32Array(n);
    let mid = power(0, clip, asym);
    for (let i = 0; i < n; i++) c[i] = power(((2 * i) / (n - 1) - 1) * range, clip, asym) - mid;
    return c;
  }
  // Where each block's input lives, for the curve's range: generous, so the clip is reached inside it.
  const stageRange = (b) => 8 * Math.max(b.pos, b.neg);
  const powerRange = (b) => 6 * b.clip;

  // ---------- cabinets: parametric speaker responses (our approximations) ----------
  // [type, Hz, Q, dB] biquads, as BiquadFilterNode types.
  const CABS = {
    open212: { name: '2×12 open back', eq: [['highpass', 70, 0.7, 0], ['peaking', 110, 1.2, 3], ['peaking', 500, 1, -2], ['peaking', 2600, 1.2, 4], ['lowpass', 5200, 0.8, 0], ['lowpass', 6500, 0.6, 0]] },
    closed412: { name: '4×12 closed back', eq: [['highpass', 85, 0.8, 0], ['peaking', 120, 1.3, 4], ['peaking', 400, 1, -3], ['peaking', 2000, 1.1, 5], ['lowpass', 4500, 0.9, 0], ['lowpass', 5500, 0.6, 0]] },
    blue212: { name: '2×12 Alnico Blue', eq: [['highpass', 90, 0.7, 0], ['peaking', 130, 1.2, 2], ['peaking', 800, 1, -2], ['peaking', 3200, 1.3, 6], ['lowpass', 6000, 0.8, 0], ['lowpass', 7000, 0.6, 0]] },
    open112: { name: '1×12', eq: [['highpass', 80, 0.7, 0], ['peaking', 120, 1.2, 2], ['peaking', 2400, 1.1, 3], ['lowpass', 5500, 0.8, 0], ['lowpass', 6800, 0.6, 0]] },
  };
  // The magnitude of a biquad (RBJ cookbook, the formulas WebAudio uses) at f.
  function biquadH(type, f0, Q, dB, f, sr) {
    const A = 10 ** (dB / 40);
    const w0 = (TAU * f0) / sr;
    const al = Math.sin(w0) / (2 * Q);
    const cw = Math.cos(w0);
    let b; let a;
    if (type === 'lowpass') { b = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2]; a = [1 + al, -2 * cw, 1 - al]; }
    else if (type === 'highpass') { b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]; a = [1 + al, -2 * cw, 1 - al]; }
    else if (type === 'peaking') { b = [1 + al * A, -2 * cw, 1 - al * A]; a = [1 + al / A, -2 * cw, 1 - al / A]; }
    else if (type === 'highshelf') {
      const s = 2 * Math.sqrt(A) * al;
      b = [A * ((A + 1) + (A - 1) * cw + s), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - s)];
      a = [(A + 1) - (A - 1) * cw + s, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - s];
    } else return [1, 0];
    const w = (TAU * f) / sr;
    const z1 = [Math.cos(-w), Math.sin(-w)];
    const z2 = [Math.cos(-2 * w), Math.sin(-2 * w)];
    const num = cadd(cadd([b[0], 0], cmul([b[1], 0], z1)), cmul([b[2], 0], z2));
    const den = cadd(cadd([a[0], 0], cmul([a[1], 0], z1)), cmul([a[2], 0], z2));
    return cdiv(num, den);
  }
  const cabH = (cabId, f, sr = 48000) => (CABS[cabId] ? CABS[cabId].eq.reduce((h, [t, f0, q, g]) => cmul(h, biquadH(t, f0, q, g, f, sr)), [1, 0]) : [1, 0]);

  // ---------- FFT and impulse responses ----------
  function fft(re, im, inverse = false) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = ((inverse ? 1 : -1) * TAU) / len;
      const wr = Math.cos(ang);
      const wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1;
        let ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const a = i + k;
          const b = a + len / 2;
          const xr = re[b] * cr - im[b] * ci;
          const xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi;
          re[a] += xr; im[a] += xi;
          const t = cr * wr - ci * wi;
          ci = cr * wi + ci * wr;
          cr = t;
        }
      }
    }
    if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  // The impulse response of H (a function of Hz → [re, im]) as n samples at sr: the inverse FFT of H
  // sampled at the FFT's bins. An analog response cut off at Nyquist rings on both sides of t = 0, and
  // the ringing before 0 wraps to the end of the buffer, where a convolver would play it 170 ms late as
  // an echo. So H is rolled off smoothly over the top fifth of the band (above 19 kHz at 48 kHz), which
  // leaves a short, symmetric ripple round t = 0; the response is delayed by IR_DELAY samples (0.7 ms at
  // 48 kHz) so that ripple is all after 0, and the last 1/16 is faded out. The test checks the tail and
  // that the magnitude is still H.
  const IR_DELAY = 32;
  function impulse(H, n, sr) {
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    const half = n / 2;
    for (let k = 0; k <= half; k++) {
      const x = (k / half - 0.8) / 0.2;
      const w = x <= 0 ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, x));
      const h = H((k * sr) / n);
      re[k] = h[0] * w;
      im[k] = k === 0 || k === half ? 0 : h[1] * w;
      if (k && k < half) { re[n - k] = re[k]; im[n - k] = -im[k]; }
    }
    fft(re, im, true);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = re[(i - IR_DELAY + n) % n];
    const fade = n / 16;
    for (let i = n - fade; i < n; i++) out[i] *= 0.5 + 0.5 * Math.cos((Math.PI * (i - (n - fade))) / fade);
    return out;
  }

  // ---------- the strings ----------
  const OPEN = [null, 64, 59, 55, 50, 45, 40]; // MIDI of each string, 1 = high e … 6 = low E
  // Both fitted to the real electric low E in test/data (the test re-fits them and checks): B from how far
  // its partials are stretched above n·f0; the loss from how fast each partial falls between 0.3 s and
  // 1.05 s after the pick. A real string decays faster still in its first 0.3 s (its two planes of
  // vibration trade energy); one rate per partial is a simplification.
  const STIFF = 4.4e-5; // B
  const LOSS = { a: 1, b: 0.025 }; // decay in dB/s = a + b·f
  const decayRate = (f) => LOSS.a + LOSS.b * f;
  const sinc = (x) => (Math.abs(x) < 1e-9 ? 1 : Math.sin(x) / x);

  // How strongly pickup `key` of guitar `gid` hears mode n of a string sounding over length Lv (m):
  // sin(nπd/Lv), averaged over the pickup's width and its coils.
  function pickupWeight(gid, key, n, Lv) {
    const g = GUITARS[gid];
    const p = PICKUPS[g.pickups[key].type];
    let s = 0;
    for (const off of p.coils) s += Math.sin((n * Math.PI * (g.pickups[key].at + off)) / Lv);
    return (s / p.coils.length) * sinc((n * Math.PI * p.width) / (2 * Lv));
  }

  // Plucks → the EMF each pickup makes (V), one Float32Array per pickup key.
  // notes: [{ s (1–6), fret, t (s), vel (0–1) }]; pick: the pick's distance from the bridge (m);
  // hard (0–1): how sharp the pick is (a soft pick loses the top harmonics).
  function pluck(gid, notes, { sr = 48000, dur = 3, pick = 0.09, hard = 0.6, fmax = 9000 } = {}) {
    const g = GUITARS[gid];
    const keys = Object.keys(g.pickups);
    const len = Math.round(dur * sr);
    const out = Object.fromEntries(keys.map((k) => [k, new Float32Array(len)]));
    const kOut = keys.map((k) => EMF_K * (PICKUPS[g.pickups[k].type].R / 1000));
    const fc = 1500 + 6500 * clamp(hard, 0, 1);
    for (const nt of notes) {
      const midi = OPEN[nt.s] + nt.fret;
      const f0 = 440 * 2 ** ((midi - 69) / 12);
      const Lv = g.scale / 2 ** (nt.fret / 12);
      const p = clamp(pick, 0.01, Lv - 0.01);
      const h = 0.0025 * clamp(nt.vel != null ? nt.vel : 0.8, 0, 1); // pluck height, m
      const start = Math.max(0, Math.round(nt.t * sr));
      for (let n = 1; ; n++) {
        const fn = n * f0 * Math.sqrt((1 + STIFF * n * n) / (1 + STIFF));
        if (fn > Math.min(fmax, sr * 0.45) || n > 400) break;
        const a = ((2 * h * Lv * Lv) / (n * n * Math.PI * Math.PI * p * (Lv - p))) * Math.sin((n * Math.PI * p) / Lv) / (1 + (fn / fc) ** 2);
        const vel = a * TAU * fn; // velocity amplitude, m/s
        const ws = keys.map((k, j) => kOut[j] * pickupWeight(gid, k, n, Lv) * vel);
        if (ws.every((w) => Math.abs(w) < 1e-7)) continue;
        // a decaying sine by recursion: y[i] = 2r·cos(w)·y[i−1] − r²·y[i−2]
        const r = 10 ** (-decayRate(fn) / 20 / sr);
        const w = (TAU * fn) / sr;
        const c1 = 2 * r * Math.cos(w);
        const c2 = -r * r;
        let y1 = Math.sin(w) * r; // y[0] = 0, y[1] = r·sin(w) (a sine starting at 0)
        let y2 = 0;
        const stop = Math.min(len, start + Math.round((80 / decayRate(fn)) * sr)); // to −80 dB
        for (let i = start + 1; i < stop; i++) {
          for (let j = 0; j < keys.length; j++) out[keys[j]][i] += ws[j] * y1;
          const y = c1 * y1 + c2 * y2;
          y2 = y1;
          y1 = y;
        }
      }
    }
    return out;
  }

  // What to play. Strings 6…1, frets; null = not played.
  const SHAPES = {
    lowE: { name: 'Low E', frets: [0, null, null, null, null, null], strum: 0 },
    e: { name: 'E major', frets: [0, 2, 2, 1, 0, 0], strum: 0.012 },
    am: { name: 'A minor', frets: [null, 0, 2, 2, 1, 0], strum: 0.012 },
    g5: { name: 'G5 power chord', frets: [3, 5, 5, null, null, null], strum: 0.008 },
    lick: { name: 'Blues lick', lick: [[3, 7, 0], [3, 5, 0.22], [4, 7, 0.44], [4, 5, 0.66], [5, 7, 0.88], [6, 5, 1.1]] },
    highE: { name: 'High e, 12th fret', frets: [null, null, null, null, null, 12], strum: 0 },
  };
  function shapeNotes(id, vel = 0.8) {
    const sh = SHAPES[id];
    if (sh.lick) return sh.lick.map(([s, fret, t]) => ({ s, fret, t, vel }));
    const out = [];
    let k = 0;
    sh.frets.forEach((fret, i) => { if (fret != null) out.push({ s: 6 - i, fret, t: k++ * sh.strum, vel }); });
    return out;
  }

  // ---------- an offline run of the amp, for tests (the page runs the same blocks in Web Audio) ----------
  // x: Float64Array of volts at the amp input, sr. Linear blocks (stack, cab, filters) are applied in the
  // frequency domain over the whole signal (circular), so give it whole cycles.
  function applyLinear(x, H, sr) {
    const n = x.length;
    const re = Float64Array.from(x);
    const im = new Float64Array(n);
    fft(re, im);
    for (let k = 0; k <= n / 2; k++) {
      const h = H((k * sr) / n);
      const a = cmul([re[k], im[k]], h);
      re[k] = a[0]; im[k] = a[1];
      if (k && k < n / 2) { const b = cmul([re[n - k], im[n - k]], [h[0], -h[1]]); re[n - k] = b[0]; im[n - k] = b[1]; }
    }
    fft(re, im, true);
    return re;
  }
  const onePoleH = (type, fc) => (f) => (type === 'lp' ? cinv([1, f / fc]) : cdiv([0, f / fc], [1, f / fc]));
  function runAmp(x, amp, sr) {
    let y = Float64Array.from(x);
    for (const b of amp.chain) {
      if (b.type === 'stage') {
        y = applyLinear(y, onePoleH('hp', b.hp), sr);
        y = y.map((v) => b.gain * triode(v, b.pos, b.neg));
        y = applyLinear(y, onePoleH('lp', b.lp), sr);
      } else if (b.type === 'stack') y = applyLinear(y, (f) => stackH(b.coefs, f), sr);
      else if (b.type === 'pot' || b.type === 'pad') y = y.map((v) => v * b.value);
      else if (b.type === 'power') y = y.map((v) => power(v, b.clip, b.asym || 0) - power(0, b.clip, b.asym || 0));
      else if (b.type === 'presence') y = applyLinear(y, (f) => biquadH('highshelf', 3500, 0.7, b.db, f, sr), sr);
      else if (b.type === 'cut') y = applyLinear(y, (f) => biquadH('lowpass', b.hz, 0.7, 0, f, sr), sr);
    }
    return y;
  }
  // Total harmonic distortion of a steady signal with fundamental at bin k0 of its FFT.
  function thd(y, k0) {
    const n = y.length;
    const re = Float64Array.from(y);
    const im = new Float64Array(n);
    fft(re, im);
    const m = (k) => Math.hypot(re[k], im[k]);
    let h = 0;
    for (let j = 2; j * k0 < n / 2 && j <= 20; j++) h += m(j * k0) ** 2;
    return Math.sqrt(h) / m(k0);
  }

  const api = {
    cadd, cmul, cdiv, cabs, solve, nodal, audioTaper, linTaper,
    PICKUPS, GUITARS, guitarNet, guitarH, STACKS, stackPos, stackCoefs, stackH, stackNet,
    AMPS, KATANA, ampChain, triode, stageCurve, power, powerCurve, stageRange, powerRange,
    CABS, biquadH, cabH, fft, impulse, IR_DELAY, OPEN, STIFF, LOSS, decayRate, pickupWeight, pluck, SHAPES, shapeNotes,
    applyLinear, runAmp, thd, EMF_K,
  };
  root.ToneLab = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
