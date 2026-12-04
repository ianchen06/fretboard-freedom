// Chord boxes: the vertical chord diagram every chord book uses (strings up and down, low E on the left,
// frets across, the nut at the top), drawn as SVG from a shape in js/chordshapes.js.
//
// - ○ over a string played open, × over one not played; a dot per fretted note with its finger number
//   (1 index … 4 little finger); a bar for a barre; "5fr" beside the first fret shown when the shape
//   sits up the neck, and the nut drawn thick only when the box starts at the 1st fret.
// - Dots and open rings are coloured by degree, as in the decks and on the app's necks (css/style.css):
//   the root red, the 3rd amber, the 5th blue, the 7th purple, anything else (a sus 2 or 4) grey.
// - mirror: true draws it for a left-handed player (low E on the right), with the text the right way round.
// - verdicts (from js/chordcheck.js): a mark under each string, ✓ rang, ✗ missing, ! wrong note or out
//   of tune, ~ ringing when it should be quiet, ? can't be told apart from the others.
// The layout follows the standard chord-diagram convention (e.g. the RSL Rockschool grade books and the
// course's own decks: build/lib/draw.js).
(function (root) {
  'use strict';
  const CS = root.ChordShapes || (typeof require !== 'undefined' ? require('./chordshapes.js') : null);

  const COLOUR = { R: 'var(--root, #e5484d)', 3: 'var(--third, #f5a524)', '♭3': 'var(--third, #f5a524)', 5: 'var(--fifth, #3b82f6)', '♭7': 'var(--seventh, #a855f7)', 7: 'var(--seventh, #a855f7)' };
  const GREY = 'var(--muted, #a1a1aa)';
  const INK = { R: '#fff', 3: '#1b1206', '♭3': '#1b1206', 5: '#fff', '♭7': '#fff', 7: '#fff' };
  const MARK = { ok: ['✓', 'var(--ok, #14b8a6)'], missing: ['✗', 'var(--bad, #e5484d)'], wrong: ['!', 'var(--bad, #e5484d)'], tune: ['!', 'var(--warn, #f5a524)'], ringing: ['~', 'var(--bad, #e5484d)'], quiet: ['', ''], shared: ['?', 'var(--muted, #a1a1aa)'] };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // Geometry: 6 strings 18 px apart, frets 22 px apart, 4 frets shown (5 when the shape needs it).
  const GAP = 18;
  const FRET = 22;
  const LEFT = 34;
  const TOP = 34;

  // The first fret shown and how many: a box from the 1st fret unless the shape reaches past the 4th.
  function span(shape) {
    const fretted = shape.frets.filter((f) => f != null && f > 0);
    const hi = fretted.length ? Math.max(...fretted) : 0;
    const lo = fretted.length ? Math.min(...fretted) : 1;
    if (hi <= 4) return { first: 1, count: 4 };
    return { first: lo, count: Math.max(4, hi - lo + 1) };
  }

  // The SVG for a shape (or a name, with ChordShapes options). opts: { mirror, verdicts (6 entries, low
  // E first, or ChordCheck's strings), title (the name over the box; default the shape's name),
  // label: 'fingers' | 'notes' | 'degrees' (what's written in each dot; default fingers) }.
  function svg(shapeOrName, opts = {}) {
    const shape = typeof shapeOrName === 'string' ? CS.get(shapeOrName, opts.shape) : shapeOrName;
    if (!shape) return '';
    const { mirror = false, verdicts = null, label = 'fingers' } = opts;
    const title = opts.title != null ? opts.title : shape.kind === 'doubleStop' ? '' : shape.name;
    const { first, count } = span(shape);
    const W = LEFT * 2 + 5 * GAP;
    const H = TOP + count * FRET + (verdicts ? 34 : 14);
    // Column of string i (0 = low E): left to right, or right to left for the mirror.
    const x = (i) => LEFT + (mirror ? 5 - i : i) * GAP;
    const y = (fret) => TOP + (fret - first + 0.5) * FRET; // the middle of a fret's space
    const out = [];
    out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + (title ? 18 : 0)}" class="chordbox" role="img" aria-label="${esc(describe(shape))}">`);
    if (title) out.push(`<text x="${W / 2}" y="14" text-anchor="middle" class="cb-title" style="font:700 15px var(--font, sans-serif);fill:var(--pearl, #e9dfc8)">${esc(title)}</text>`);
    out.push(`<g transform="translate(0 ${title ? 18 : 0})">`);
    // Frets and strings.
    for (let k = 0; k <= count; k++) {
      const nut = k === 0 && first === 1;
      out.push(`<line x1="${x(0)}" x2="${x(5)}" y1="${TOP + k * FRET}" y2="${TOP + k * FRET}" class="${nut ? 'cb-nut' : 'cb-fret'}" style="stroke:${nut ? 'var(--pearl, #e9dfc8)' : 'var(--line-2, #45454f)'};stroke-width:${nut ? 4 : 1.4}" />`);
    }
    for (let i = 0; i < 6; i++) out.push(`<line x1="${x(i)}" x2="${x(i)}" y1="${TOP}" y2="${TOP + count * FRET}" class="cb-string" style="stroke:var(--muted, #a1a1aa);stroke-width:${1 + (5 - i) * 0.18}" />`);
    if (first > 1) out.push(`<text x="${mirror ? x(0) + 11 : x(0) - 11}" y="${y(first) + 4}" text-anchor="${mirror ? 'start' : 'end'}" class="cb-pos" style="font:600 11px var(--font, sans-serif);fill:var(--muted, #a1a1aa)">${first}fr</text>`);
    // The barre: a bar under the dots from string `from` to `to` (6 = low E).
    const b = shape.barre;
    if (b && b.fret >= first) {
      const i1 = 6 - b.from;
      const i2 = 6 - b.to;
      const xa = Math.min(x(i1), x(i2));
      const xb = Math.max(x(i1), x(i2));
      out.push(`<rect x="${xa - 7}" y="${y(b.fret) - 7}" width="${xb - xa + 14}" height="14" rx="7" class="cb-barre" style="fill:var(--pearl, #e9dfc8);opacity:0.85" />`);
    }
    // Open, not played, and fretted strings.
    shape.frets.forEach((f, i) => {
      const deg = shape.degrees && shape.degrees[i];
      const col = deg ? COLOUR[deg] || GREY : 'var(--pearl, #e9dfc8)';
      if (f == null) { out.push(`<text x="${x(i)}" y="${TOP - 9}" text-anchor="middle" class="cb-mark" style="font:700 13px var(--font, sans-serif);fill:var(--muted, #a1a1aa)">×</text>`); return; }
      if (f === 0) { out.push(`<circle cx="${x(i)}" cy="${TOP - 13}" r="5" class="cb-open" style="fill:none;stroke:${col};stroke-width:2" />`); return; }
      const text = label === 'notes' ? shape.notes[i] : label === 'degrees' ? deg : shape.fingers[i];
      out.push(`<circle cx="${x(i)}" cy="${y(f)}" r="8" class="cb-dot" style="fill:${col}" />`);
      if (text != null && text !== '') out.push(`<text x="${x(i)}" y="${y(f) + 4}" text-anchor="middle" class="cb-finger" style="font:700 11px var(--font, sans-serif);fill:${deg ? INK[deg] || '#111' : '#111'}">${esc(text)}</text>`);
    });
    // Verdicts under the strings.
    if (verdicts) {
      const list = verdicts.map((v) => (v && typeof v === 'object' ? v.verdict : v));
      list.forEach((v, i) => {
        const m = MARK[v];
        if (!m || !m[0]) return;
        out.push(`<text x="${x(i)}" y="${TOP + count * FRET + 22}" text-anchor="middle" class="cb-verdict cb-${v}" style="font:700 15px var(--font, sans-serif);fill:${m[1]}">${m[0]}</text>`);
      });
    }
    out.push('</g></svg>');
    return out.join('');
  }

  // Words for a screen reader: "A minor: A string open, D string 2nd fret, …".
  const WORD = ['low E', 'A', 'D', 'G', 'B', 'high e'];
  const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
  function describe(shape) {
    const q = shape.quality != null && CS.QUALITIES[shape.quality] ? ` ${CS.QUALITIES[shape.quality].word}` : '';
    const parts = shape.frets.map((f, i) => `${WORD[i]} string ${f == null ? 'not played' : f === 0 ? 'open' : `${ord(f)} fret${shape.fingers[i] ? `, finger ${shape.fingers[i]}` : ''}`}`);
    return `${shape.kind === 'doubleStop' ? 'Double stop' : `${shape.root}${q}`}: ${parts.join('; ')}`;
  }

  // Draws into an element (the lesson player's figures call this: js/steps/common.js chordBox()).
  function render(el, shapeOrName, opts = {}) {
    const html = svg(shapeOrName, opts);
    if (!html) { el.textContent = typeof shapeOrName === 'string' ? shapeOrName : '?'; return null; }
    el.insertAdjacentHTML('beforeend', html);
    return el.lastElementChild;
  }

  const api = { svg, render, describe, span, COLOUR };
  root.ChordBox = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
