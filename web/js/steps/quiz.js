// The quiz step: tap the answer. items: [{ q, options: [...], answer (index), why? }], or a generated
// set: from 'strings' (the open strings' names and numbers) or 'tab' (which string and fret a tab number
// is on). Passed on pass.correct of pass.of (default: all of them). Feedback right away, with the why:
// knowledge of results after each answer helps a learner most early on (Salmoni, Schmidt & Walter 1984).
(function (root) {
  'use strict';
  const LS = root.LessonSteps;
  const LP = root.LessonPlay;
  const esc = LS.esc;
  const WORD = LP.STRING_WORD;
  const LETTER = { 6: 'E', 5: 'A', 4: 'D', 3: 'G', 2: 'B', 1: 'e' };

  // A small deterministic shuffle, so a lesson's generated quiz is the same each time it loads.
  function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; }; }
  function shuffle(a, r) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  function choice(q, right, wrongs, r, why) {
    const opts = shuffle([right, ...wrongs.filter((w) => w !== right).slice(0, 3)], r);
    return { q, options: opts, answer: opts.indexOf(right), why };
  }

  function generate(step) {
    const n = (step.pass && step.pass.of) || 6;
    const r = rng(n * 7919 + String(step.from).length);
    const out = [];
    if (step.from === 'strings') {
      for (let k = 0; k < n; k++) {
        const s = 1 + Math.floor(r() * 6);
        if (k % 2 === 0) out.push(choice(`What is string ${s} called?`, `${LETTER[s]} (the ${WORD[s]} string)`, shuffle([1, 2, 3, 4, 5, 6].filter((x) => x !== s), r).map((x) => `${LETTER[x]} (the ${WORD[x]} string)`), r, `Strings are numbered from the thinnest: 1 is high e, 6 is low E. From low to high: E A D G B e.`));
        else out.push(choice(`Which number is the ${WORD[s]} string?`, String(s), shuffle(['1', '2', '3', '4', '5', '6'], r), r, `Thinnest is 1 (high e), thickest is 6 (low E).`));
      }
    } else if (step.from === 'tab') {
      for (let k = 0; k < n; k++) {
        const s = 1 + Math.floor(r() * 6);
        const f = Math.floor(r() * 8);
        const lines = [1, 2, 3, 4, 5, 6].map((x) => `${LETTER[x]}|${x === s ? `--${f}--` : '-----'}`).join('\n');
        out.push({ ...choice('Where do you play this?', `${WORD[s]} string, ${f ? `fret ${f}` : 'open'}`, shuffle([1, 2, 3, 4, 5, 6].filter((x) => x !== s), r).map((x) => `${WORD[x]} string, ${f ? `fret ${f}` : 'open'}`), r, 'The top line of tab is the high e string, the bottom line the low E; the number is the fret (0 = open).'), pre: lines });
      }
    } else throw new Error(`no quiz generator "${step.from}"`);
    return out;
  }

  LS.register('quiz', (ctx) => {
    const step = ctx.step;
    const items = step.items || generate(step);
    const box = LS.h('<div class="ls-quiz"><div class="ls-qcount"></div><div class="ls-q"></div><div class="ls-choices"></div><div class="ls-why" hidden></div><button class="btn btn-ghost ls-qnext" hidden>Next question</button></div>');
    ctx.el.appendChild(box);
    let k = 0;
    let answers = [];
    const show = () => {
      const it = items[k];
      box.querySelector('.ls-qcount').textContent = `Question ${k + 1} of ${items.length}`;
      box.querySelector('.ls-q').innerHTML = `${LP.md(it.q)}${it.pre ? `<pre class="ls-pre">${esc(it.pre)}</pre>` : ''}`;
      const opts = box.querySelector('.ls-choices');
      opts.innerHTML = it.options.map((o, i) => `<button class="ls-opt" data-i="${i}">${esc(o)}</button>`).join('');
      box.querySelector('.ls-why').hidden = true;
      box.querySelector('.ls-qnext').hidden = true;
    };
    box.querySelector('.ls-choices').addEventListener('click', (e) => {
      const b = e.target.closest('.ls-opt');
      if (!b || answers.length > k) return;
      const it = items[k];
      const i = Number(b.dataset.i);
      const ok = i === it.answer;
      answers.push({ ok });
      box.querySelectorAll('.ls-opt').forEach((x, j) => { x.disabled = true; if (j === it.answer) x.classList.add('right'); else if (j === i) x.classList.add('wrong'); });
      const why = box.querySelector('.ls-why');
      why.innerHTML = `<b>${ok ? 'Right.' : 'Not quite.'}</b> ${it.why ? LP.md(it.why).replace(/^<p>|<\/p>$/g, '') : ''}`;
      why.hidden = false;
      const nx = box.querySelector('.ls-qnext');
      nx.hidden = false;
      nx.textContent = k + 1 < items.length ? 'Next question' : 'See the result';
      nx.focus();
    });
    box.querySelector('.ls-qnext').addEventListener('click', () => {
      if (k + 1 < items.length) { k++; show(); return; }
      const v = LP.itemsPassed(step, answers);
      ctx.say(v.passed ? 'ok' : 'warn', v.passed ? 'Passed' : 'Not yet', `${v.correct} of ${answers.length} right${v.passed ? '' : ` (${v.need} to pass)`}.`);
      ctx.report({ passed: v.passed, score: v.correct / answers.length, final: true });
      box.querySelector('.ls-qnext').hidden = true;
      box.querySelector('.ls-why').insertAdjacentHTML('afterend', '<button class="btn btn-ghost ls-qagain">Try again</button>');
      box.querySelector('.ls-qagain').addEventListener('click', (e) => { e.target.remove(); k = 0; answers = []; show(); });
    });
    show();
    return { graded: true, noMic: true };
  });
  LS.quizItems = generate;
})(window);
