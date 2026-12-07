// The chord step: fret one chord, strum it once and let it ring; the chord checker (js/chordcheck.js)
// says for each string whether it rang, in tune, or stayed quiet, and marks it on the chord box. Passed
// after pass.cleanInARow clean strums in a row (default 3).
// step.pick (B03, RSL Grade 3's dominant 7ths): after a clean strum, pick each string in turn, low to
// high; each must sound its note (the note tracker, js/pitch.js).
// The strings a strum can't tell apart (an octave over a lower string: in most open chords the high e, often
// the B and G) are checked the same way once: after the first clean strum, pick just those (step.pickUnsure:
// false turns it off).
//
// LessonSteps.StrumReader, shared with the changes step: after each attack the note tracker hears
// (engine.tracker.lastOnsetT), it waits until `seconds` of the strum have rung (from `delay` s after
// the attack) and hands that window to onStrum(x, sampleRate, attackTime). A new attack before then
// replaces the old one.
//
// If the chord checker isn't trusted on real guitars yet (ChordCheck.MODE = 'heard', BUILD-PLAN E3), the
// step only asks for a strum it can hear and the learner says whether every string rang.
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  const CS = root.ChordShapes;
  const CC = root.ChordCheck;
  const CB = root.ChordBox;
  const T = root.Theory;

  class StrumReader {
    constructor(ctx, { seconds = null, delay = 0.1, onStrum }) {
      this.ctx = ctx;
      this.seconds = seconds;
      this.delay = delay;
      this.onStrum = onStrum;
      this.off = null;
    }
    start() {
      const e = this.ctx.engine;
      e.setStrum(true);
      const sr = e.ctx.sampleRate;
      const total = 32768;
      const n = this.seconds ? Math.min(total, 2 ** Math.round(Math.log2(this.seconds * sr))) : total;
      this.n = n;
      let seen = e.tracker ? e.tracker.lastOnsetT : -Infinity; // an attack from before Start doesn't count
      let attack = null;
      let readyAt = Infinity;
      this.off = this.ctx.on('frame', (info) => {
        const tr = e.tracker;
        if (!tr) return;
        if (tr.lastOnsetT !== seen && tr.lastOnsetT > -Infinity) {
          seen = tr.lastOnsetT;
          attack = seen;
          readyAt = attack + this.delay + n / sr;
        }
        if (attack != null && info.t >= readyAt) {
          const buf = e.readStrum();
          const a = attack;
          attack = null;
          readyAt = Infinity;
          if (buf) this.onStrum(buf.x.subarray(buf.x.length - n), buf.sampleRate, a);
        }
      });
    }
    stop() { if (this.off) this.off(); this.off = null; }
  }

  const WORD = { ok: 'rang', out: 'out of tune', wrong: 'wrong fret?', missing: 'not heard', rings: 'should be quiet', quiet: 'quiet', unsure: 'can’t tell from a strum' };
  const TONE = { ok: 'good', quiet: 'good', out: 'warn', wrong: 'warn', missing: 'bad', rings: 'bad', unsure: '' };
  // What to do about each string, in the cue style: about the sound and the string.
  function advice(st) {
    const w = LP.STRING_WORD[st.s];
    if (st.verdict === 'missing') return `The ${w} string didn’t ring: let it sound as long as the open strings do.`;
    if (st.verdict === 'wrong') return `The ${w} string sounds a fret ${st.off > 0 ? 'too high' : 'too low'}: check which fret it’s on.`;
    if (st.verdict === 'out') return `The ${w} string is ${st.cents > 0 ? 'sharp' : 'flat'} (${LS.fmtCents(st.cents)}): ${st.cents > 0 ? 'press just hard enough for it to ring' : 'check its tuning'}.`;
    if (st.verdict === 'rings') return st.s >= 5 ? `The ${w} string should stay quiet: start the strum from the ${LP.STRING_WORD[st.s - 1]} string.` : `The ${w} string should stay quiet: let a spare finger rest on it.`;
    return '';
  }

  LS.register('chord', (ctx) => {
    const step = ctx.step;
    const shape = CS.get(step.chord);
    if (!shape) throw new Error(`No shape for ${step.chord}`);
    const need = (step.pass && step.pass.cleanInARow) || 3;
    const mode = CC.MODE || 'strings';
    const box = LS.h(`<div class="ch-step">
      <div class="ch-box"></div>
      <div class="ch-side">
        <div class="ch-pills" aria-label="Clean strums in a row">${Array.from({ length: need }, () => '<span></span>').join('')}</div>
        <ul class="ch-list"></ul>
        <div class="ch-pick" hidden></div>
        <div class="ch-self" hidden><button class="btn" type="button" data-r="yes">Every string rang</button><button class="btn btn-ghost" type="button" data-r="no">Some didn’t</button></div>
      </div></div>`);
    ctx.el.appendChild(box);
    const boxEl = box.querySelector('.ch-box');
    const draw = (verdicts) => CB.render(boxEl, step.chord, { mirror: ctx.mirror(), verdicts });
    draw(null);
    let inRow = 0;
    let running = false;
    let reader = null;
    let checker = null;
    let picking = null; // { order: [strings], k, verdicts, unsure }
    let unsureChecked = false;
    let offs = [];
    const pills = () => box.querySelectorAll('.ch-pills span').forEach((p, i) => p.classList.toggle('ok', i < inRow));
    const list = (strings) => {
      box.querySelector('.ch-list').innerHTML = strings.map((st) => `<li class="${TONE[st.verdict] || ''}"><span>${LP.STRING_WORD[st.s]} (${st.s})</span><b>${WORD[st.verdict]}${st.verdict === 'ok' && st.cents != null ? ` · ${LS.fmtCents(st.cents)}` : ''}</b></li>`).join('');
    };

    function counted(clean, text) {
      inRow = clean ? inRow + 1 : 0;
      pills();
      const passed = inRow >= need;
      ctx.report({ passed, score: Math.min(1, inRow / need), final: passed });
      if (passed) { ctx.say('ok', 'Step passed', `${need} clean in a row.`); stop(); return; }
      ctx.say(clean ? 'ok' : 'warn', clean ? `Clean: ${inRow} of ${need}` : 'Not clean yet', text);
    }

    function onStrum(x, sampleRate) {
      if (!running || picking) return;
      const res = checker.check(x, shape.frets);
      if (!res.heard) { ctx.say('warn', 'Didn’t hear a chord', 'Strum all the strings once and let them ring.'); return; }
      if (mode === 'heard') {
        draw(null);
        box.querySelector('.ch-self').hidden = false;
        ctx.say('info', 'Heard it', 'Did every string ring, and the × strings stay quiet?');
        return;
      }
      const verdicts = Object.fromEntries(res.strings.map((st) => [st.s, st.verdict]));
      draw(verdicts);
      list(res.strings);
      const fix = res.strings.map(advice).filter(Boolean);
      if (res.clean && step.pick) {
        picking = { order: shape.strings.slice(), k: 0, verdicts };
        promptPick();
        return;
      }
      const unsure = res.strings.filter((st) => st.want != null && st.verdict === 'unsure').map((st) => st.s);
      if (res.clean && unsure.length && !unsureChecked && step.pickUnsure !== false) {
        picking = { order: unsure, k: 0, verdicts, unsure: true };
        promptPick();
        return;
      }
      counted(res.clean, res.clean ? 'Every string it can hear rang. Strum it again.' : fix[0] || 'Strum again.');
    }

    function promptPick() {
      const el = box.querySelector('.ch-pick');
      const s = picking.order[picking.k];
      el.hidden = false;
      if (picking.unsure) {
        el.innerHTML = `A strum can’t tell the ${picking.order.map((x) => LP.STRING_WORD[x]).join(' and ')} string${picking.order.length > 1 ? 's' : ''} from the lower ones. Pick the <b>${LP.STRING_WORD[s]}</b> string on its own.`;
        ctx.say('info', 'Now pick it on its own', `The ${LP.STRING_WORD[s]} string, keeping the chord fretted.`);
        return;
      }
      el.innerHTML = `Now pick each string: the <b>${LP.STRING_WORD[s]}</b> string.`;
      ctx.say('info', 'Pick each string', `Low to high: the ${LP.STRING_WORD[s]} string.`);
    }
    function onNote(ev) {
      if (!running || !picking) return;
      const s = picking.order[picking.k];
      const want = T.TUNINGS.standard.open[s] + shape.frets[6 - s];
      if (ev.midi === want) {
        picking.verdicts[s] = 'ok';
        draw(picking.verdicts);
        picking.k++;
        if (picking.k >= picking.order.length) {
          box.querySelector('.ch-pick').hidden = true;
          if (picking.unsure) unsureChecked = true;
          picking = null;
          counted(true, 'Strummed clean, and every string rings on its own.');
        } else promptPick();
      } else if (Math.abs(ev.midi - want) <= 2) {
        picking.verdicts[s] = Math.abs(ev.midi - want) ? 'wrong' : 'ok';
        draw(picking.verdicts);
        ctx.say('warn', `Heard ${T.midiLabel(ev.midi)}`, `The ${LP.STRING_WORD[s]} string should be ${T.midiLabel(want)}. Strum the chord again.`);
        box.querySelector('.ch-pick').hidden = true;
        picking = null;
        counted(false, 'Strum the chord again.');
      }
    }

    box.querySelector('.ch-self').addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (!b || !running) return;
      box.querySelector('.ch-self').hidden = true;
      counted(b.dataset.r === 'yes', b.dataset.r === 'yes' ? 'Strum it again.' : 'Listen to each string as you strum.');
    });

    async function start() {
      await ctx.needMic();
      const e = ctx.engine;
      checker = new CC.ChordChecker({ sampleRate: e.ctx.sampleRate, a4: 440 });
      inRow = 0;
      pills();
      picking = null;
      unsureChecked = false;
      running = true;
      ctx.setRunning(true);
      reader = new StrumReader(ctx, { onStrum });
      reader.start();
      offs.push(ctx.on('note', onNote));
      ctx.say('info', `Strum ${shape.name} once`, 'Let it ring: the box shows each string when it’s done.');
    }
    function stop() {
      running = false;
      if (reader) reader.stop();
      offs.forEach((o) => o());
      offs = [];
      ctx.setRunning(false);
    }
    return { graded: true, start, stop, destroy: stop, startLabel: 'Start', needsMic: true };
  });

  LS.StrumReader = StrumReader;
})(window);
