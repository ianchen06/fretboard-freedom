// Chord boxes: a chord shape (js/chordshapes.js) as the vertical diagram beginner methods use. Strings run
// up and down, low E on the left (on the right when mirrored for left-handers), frets run across, the
// nut is the thick line on top. Above each string: ○ play it open, × don't play it. The dots carry the
// finger numbers (1 index … 4 little finger) and the decks' colours by degree: root red, 3rd amber,
// 5th blue, 7th purple, other notes gray. A barre is one bar across the strings it holds. Shapes above
// the 3rd fret start lower down the neck and say at which fret ("5fr").
//
// The chord step shows the checker's verdict for each string in the row above the box instead of ○ and ×
// (js/chordcheck.js: ✓ rang, ✗ not heard, ≈ out of tune, ↕ wrong fret, ! should be quiet, ? can't tell).
//
// ChordBox.svg(shape or name, opts) → SVG markup (a string, so it can be tested in Node);
// ChordBox.render(el, name, opts) puts it, with its name, into el. opts: { mirror, verdicts: { s: verdict },
// notes (note names under the strings, default true), size (px wide) }.
(function (root) {
  'use strict';
  const CS = root.ChordShapes || (typeof require !== 'undefined' ? require('./chordshapes.js') : null);
  const T = root.Theory || (typeof require !== 'undefined' ? require('./theory.js') : null);

  const MARK = { ok: '✓', missing: '✗', out: '≈', wrong: '↕', rings: '!', quiet: '×', unsure: '?' };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const GAP = 22; // between strings
  const FRET = 26; // fret spacing
  const LEFT = 30;
  const TOP = 38;
  const FRETS = 5;

  function svg(shapeOrName, { mirror = false, verdicts = null, notes = true, size = null } = {}) {
    const sh = typeof shapeOrName === 'string' ? CS.get(shapeOrName) : shapeOrName;
    if (!sh) return '';
    const W = LEFT + 5 * GAP + 24;
    const H = TOP + FRETS * FRET + (notes ? 30 : 10);
    // The window of frets: from the nut if the shape fits under the 4th fret, else from its lowest fret.
    const first = sh.top <= FRETS - 1 ? 1 : sh.base;
    const xOf = (s) => LEFT + (mirror ? s - 1 : 6 - s) * GAP; // s: 6 (low E) … 1
    const yOf = (f) => TOP + (f - first + 0.5) * FRET;
    const out = [];
    out.push(`<svg class="cb" viewBox="0 0 ${W} ${H}" ${size ? `width="${size}" ` : ''}role="img" aria-label="${esc(label(sh, verdicts))}">`);
    // Frets and the nut.
    for (let k = 0; k <= FRETS; k++) {
      const y = TOP + k * FRET;
      out.push(`<line class="${k === 0 && first === 1 ? 'cb-nut' : 'cb-fret'}" x1="${xOf(mirror ? 1 : 6)}" x2="${xOf(mirror ? 6 : 1)}" y1="${y}" y2="${y}"/>`);
    }
    if (first > 1) out.push(`<text class="cb-fr" x="${mirror ? xOf(6) + 10 : xOf(6) - 10}" y="${yOf(first) + 4}" text-anchor="${mirror ? 'start' : 'end'}">${first}fr</text>`);
    for (let s = 1; s <= 6; s++) out.push(`<line class="cb-string s${s}" x1="${xOf(s)}" x2="${xOf(s)}" y1="${TOP}" y2="${TOP + FRETS * FRET}"/>`);
    // The barre.
    if (sh.barre) {
      const xa = Math.min(xOf(sh.barre.from), xOf(sh.barre.to));
      const xb = Math.max(xOf(sh.barre.from), xOf(sh.barre.to));
      out.push(`<rect class="cb-barre" x="${xa - 9}" y="${yOf(sh.barre.fret) - 9}" width="${xb - xa + 18}" height="18" rx="9"/>`);
    }
    // The row above the box (○ ×, or the verdicts) and the dots.
    for (let s = 6; s >= 1; s--) {
      const f = sh.frets[6 - s];
      const x = xOf(s);
      const v = verdicts && verdicts[s];
      if (v) out.push(`<text class="cb-v cb-v-${v}" x="${x}" y="${TOP - 12}" text-anchor="middle">${MARK[v] || '?'}</text>`);
      else if (f == null) out.push(`<text class="cb-mark" x="${x}" y="${TOP - 10}" text-anchor="middle">×</text>`);
      else if (f === 0) out.push(`<circle class="cb-open" cx="${x}" cy="${TOP - 15}" r="5.5"/>`);
      if (f != null && f > 0) {
        const midi = T.TUNINGS.standard.open[s] + f;
        const role = sh.kind === 'doubleStop' ? 'other' : CS.roleOf(sh, midi);
        const onBarre = sh.barre && sh.barre.fret === f && s <= sh.barre.from && s >= sh.barre.to;
        // On a barre, only the root gets its own dot: the bar holds the rest.
        if (!onBarre || role === 'root') out.push(`<circle class="cb-dot tone-${role}" cx="${x}" cy="${yOf(f)}" r="9"/>`);
        const fg = sh.fingers[6 - s];
        if (fg && (!onBarre || s === sh.barre.from)) out.push(`<text class="cb-finger" x="${x}" y="${yOf(f) + 4}" text-anchor="middle">${fg}</text>`);
      }
      if (notes && f != null) {
        const midi = T.TUNINGS.standard.open[s] + f;
        const role = sh.kind === 'doubleStop' ? 'other' : CS.roleOf(sh, midi);
        out.push(`<text class="cb-note tone-${role}" x="${x}" y="${TOP + FRETS * FRET + 20}" text-anchor="middle">${esc(T.noteName(midi, /♭/.test(sh.name)))}</text>`);
      }
    }
    out.push('</svg>');
    return out.join('');
  }

  // A description for screen readers: "Am: string 6 not played, string 5 open, string 4 fret 2 finger 2, …".
  function label(sh, verdicts) {
    const parts = [6, 5, 4, 3, 2, 1].map((s) => {
      const f = sh.frets[6 - s];
      const v = verdicts && verdicts[s] ? `: ${WORDS[verdicts[s]]}` : '';
      if (f == null) return `string ${s} not played${v}`;
      if (f === 0) return `string ${s} open${v}`;
      return `string ${s} fret ${f}${sh.fingers[6 - s] ? ` finger ${sh.fingers[6 - s]}` : ''}${v}`;
    });
    return `${sh.name}${sh.barre ? `, barre at fret ${sh.barre.fret}` : ''}: ${parts.join(', ')}`;
  }
  const WORDS = { ok: 'rang', missing: 'not heard', out: 'out of tune', wrong: 'wrong fret', rings: 'should be quiet', quiet: 'quiet', unsure: 'can’t tell' };

  function render(el, name, opts = {}) {
    const sh = CS.get(name);
    el.classList.add('cb-wrap');
    el.innerHTML = sh ? `<div class="cb-name">${esc(sh.name)}${sh.kind === 'power' && sh.notes === 3 ? ' <small>3 notes</small>' : ''}</div>${svg(sh, opts)}` : `<div class="cb-name">${esc(name)}</div><p class="cb-none">No shape for this chord.</p>`;
    return el;
  }

  const api = { svg, render, label, MARK, WORDS };
  root.ChordBox = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
