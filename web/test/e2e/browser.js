// The browser side of the end-to-end harness: Chromium (Playwright) with lesson.html open from disk and a
// synthesized microphone.
//
// The "mic" is a MediaStream from the app's own AudioContext (a MediaStreamAudioDestinationNode), handed to
// the app by a stand-in navigator.mediaDevices.getUserMedia. The app takes it as it takes a real input:
// getUserMedia → a MediaStreamSource → the Hearing card's routing, the note tracker and the onset
// worklet. Rendered audio is played into it on the app's clock, so a performance can start exactly where
// the step's count-in puts beat 1. Chromium's fake capture file (--use-file-for-fake-audio-capture) can't
// do that: it starts when the mic opens and loops, while a step's count-in starts when Start is pressed.
//
// Sources: the W3C Web Audio API (MediaStreamAudioDestinationNode: a node whose output is a MediaStream)
// and Playwright's page.addInitScript (runs before the page's scripts), from their spec and docs; the
// Chromium fake-capture flags, via search (web/README.md, End to end, in a browser).
'use strict';
const path = require('path');
const { chromium } = require('playwright');

const WEB = path.join(__dirname, '..', '..');

// Runs in the page before its scripts: record the AudioContexts, stand in for the mic, and keep what the
// player says (#lsSayTitle / #lsSayText) and every run the Sound starts (its beat 1 on the audio clock).
function inject() {
  const e2e = { ctxs: [], runs: [], said: [], notes: [], grades: [], dest: null };
  window.__e2e = e2e;
  const Orig = window.AudioContext;
  window.AudioContext = class extends Orig {
    constructor(o) { super(o); e2e.ctxs.push(this); }
  };
  window.webkitAudioContext = window.AudioContext;
  const md = navigator.mediaDevices;
  md.getUserMedia = async () => {
    const ctx = e2e.ctxs[0];
    if (!e2e.dest) { e2e.dest = ctx.createMediaStreamDestination(); e2e.dest.channelCount = 1; }
    return e2e.dest.stream;
  };
  md.enumerateDevices = async () => [{ kind: 'audioinput', deviceId: 'e2e', groupId: 'e2e', label: 'End-to-end mic' }, { kind: 'audiooutput', deviceId: 'default', groupId: 'e2e', label: 'Default' }];
  // Play Float32 samples (base64) into the mic at audio time `when` (null: now + 0.05 s).
  e2e.play = (b64, sampleRate, when = null) => {
    const ctx = e2e.ctxs[0];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const x = new Float32Array(bytes.buffer);
    const buf = ctx.createBuffer(1, x.length, sampleRate);
    buf.copyToChannel(x, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(e2e.dest);
    const at = when == null ? ctx.currentTime + 0.05 : when;
    src.start(at);
    e2e.sources = (e2e.sources || []).concat(src);
    return at;
  };
  e2e.hush = () => { for (const s of e2e.sources || []) { try { s.stop(); } catch { /* not started */ } } e2e.sources = []; };
  document.addEventListener('DOMContentLoaded', () => {
    const t = document.getElementById('lsSayTitle');
    const x = document.getElementById('lsSayText');
    if (!t) return;
    new MutationObserver(() => e2e.said.push(`${t.textContent} | ${x.textContent}`)).observe(t.parentNode, { subtree: true, childList: true, characterData: true });
  });
}

// After load: note every run the Sound starts.
function hookRuns() {
  const e2e = window.__e2e;
  const P = window.LessonSteps.Sound.prototype;
  if (P.__hooked) return;
  P.__hooked = true;
  // And every note the tracker reports (for the report when a right version fails).
  const E = window.AudioEngine.prototype;
  if (!E.__hooked) {
    E.__hooked = true;
    const emit = E.emit;
    E.emit = function (type, v) {
      if (type === 'note') e2e.notes.push({ midi: v.midi, t: v.t, playedAt: v.playedAt });
      if (type === 'frame' && e2e.frames) e2e.frames.push({ t: v.t, midi: v.midi, loud: v.loud, rms: v.rms });
      return emit.call(this, type, v);
    };
  }
  // And each pass the note grader grades: what it heard and how it matched (for the failure report).
  const G = window.LessonPlay && window.LessonPlay.NoteGrader && window.LessonPlay.NoteGrader.prototype;
  if (G && !G.__hooked) {
    G.__hooked = true;
    const grade = G.grade;
    G.grade = function (p) {
      const r = grade.call(this, p);
      e2e.grades.push({ pass: p, t0: this.passStart(p), beat: this.beat, heard: this.lastHeard, states: r.states, wrong: r.wrong, clean: r.clean, bends: r.bends, onsets: this.onsets.slice(-40), notes: this.notes.slice(-20) });
      return r;
    };
  }
  const play = P.play;
  P.play = function (...a) {
    const r = play.apply(this, a);
    e2e.runs.push({ t0: r.t0, beat: r.beat, now: this.ctx.currentTime });
    return r;
  };
}

async function open(lesson, { seed = {}, headless = true } = {}) {
  const browser = await chromium.launch({ headless, args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(inject);
  // Seed the lesson's progress (a step's saved tempo: the ladder starts there) and the player's options.
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('e2e-seeded')) {
      localStorage.clear();
      localStorage.setItem('ff.course', JSON.stringify(s.course || {}));
      localStorage.setItem('ff.lesson', JSON.stringify({ mirror: false, along: false, marks: 'marks' }));
      localStorage.setItem('ff.rhythm', JSON.stringify({ lat: { ms: s.latMs || 0 } }));
      sessionStorage.setItem('e2e-seeded', '1');
    }
  }, seed);
  await page.goto(`file://${WEB}/lesson.html?id=${encodeURIComponent(lesson)}`);
  await page.waitForFunction(() => window.LessonSteps && document.querySelector('#lsSteps li'));
  await page.evaluate(hookRuns);
  return { browser, page, errors };
}

module.exports = { open, WEB };
