// The course map (course.html): the four groups of lessons, each lesson locked, open or passed, with its
// minutes, what it still needs, and Continue. The logic is in js/course.js; the lessons are listed in
// js/course-map.js, and each lesson's file (js/lessons/<id>.js) is loaded here to learn whether it has
// been written yet. Progress is read from and written to ff.course in this browser.
(function () {
  'use strict';
  const C = window.Course;
  const MAP = window.CourseMap;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode etc. */ }
    },
  };
  let progress = new C.Progress(store.get(C.STORE_KEY, {}));
  const save = () => store.set(C.STORE_KEY, progress.toJSON());

  const lessonUrl = (id) => `lesson.html?id=${encodeURIComponent(id)}`;
  const hours = (min) => (min < 90 ? `${min} minutes` : `about ${Math.round(min / 60)} hours`);
  const fmtDate = (d) => {
    const [y, m, day] = d.split('-').map(Number);
    return new Date(y, m - 1, day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };
  const titleOf = (id) => (C.card(id) || { title: id }).title;

  // ---------- one lesson tile ----------
  function tile(l) {
    const state = progress.state(l.id);
    const built = C.isBuilt(l.id);
    const rec = progress.lessons[l.id];
    const isNext = nextId === l.id;
    let badge;
    let detail;
    if (state === 'passed') {
      badge = `<span class="cm-badge passed">✓ Passed</span>`;
      detail = `Passed ${esc(fmtDate(rec.passed))}${rec.selfRated ? ' · self-rated' : ''}`;
    } else if (state === 'open') {
      badge = built ? `<span class="cm-badge open">Open</span>` : `<span class="cm-badge soon">Being written</span>`;
      detail = built ? (rec && rec.started ? 'Started' : 'Ready when you are') : 'Its prerequisites are done; the lesson itself isn’t written yet.';
    } else {
      badge = `<span class="cm-badge locked" aria-label="Locked">Locked</span>`;
      detail = `Needs ${progress.missing(l.id).map((n) => `<span title="${esc(titleOf(n))}">${esc(n)}</span>`).join(', ')}`;
    }
    const playable = built && state !== 'locked';
    const tag = playable ? 'a' : 'div';
    const href = playable ? ` href="${lessonUrl(l.id)}"` : '';
    return `<li class="cm-lesson ${state}${built ? '' : ' unbuilt'}${isNext ? ' next' : ''}">
      <${tag} class="cm-tile"${href}>
        <span class="cm-id">${esc(l.id)}</span>
        <span class="cm-title">${esc(l.title)}</span>
        <span class="cm-meta">${badge}<span class="cm-min">${l.minutes} min</span></span>
        <span class="cm-detail">${detail}</span>
      </${tag}>
    </li>`;
  }

  // ---------- render ----------
  let nextId = null;
  function render() {
    nextId = progress.next();
    const s = progress.summary();
    $('cmCount').textContent = `${s.passed} of ${s.total} lessons passed`;
    $('cmBar').style.width = `${Math.round((100 * s.passed) / s.total)}%`;
    // What's left on your path: Foundations, the shared lessons and your track (both tracks if not chosen).
    const path = MAP.LESSONS.filter((l) => !l.optional && !progress.isPassed(l.id) && (!progress.track || l.track === 'F' || l.track === 'T' || l.track === progress.track));
    const mins = path.reduce((a, l) => a + l.minutes, 0);
    $('cmLeft').textContent = path.length
      ? `${path.length} lesson${path.length === 1 ? '' : 's'} to go${progress.track ? ' on your track' : ' (both tracks)'}: ${hours(mins)} of lessons the first time through, plus practice between them.`
      : 'Every lesson on your path passed.';

    const cont = $('cmContinue');
    if (nextId) {
      cont.hidden = false;
      cont.href = lessonUrl(nextId);
      const started = progress.lessons[nextId] && progress.lessons[nextId].started;
      cont.textContent = `${started ? 'Continue' : 'Start'}: ${nextId} · ${titleOf(nextId)}`;
      $('cmNote').textContent = '';
    } else {
      cont.hidden = true;
      const waiting = progress.upcoming().filter((id) => !C.isBuilt(id));
      $('cmNote').textContent = waiting.length
        ? `The lessons are being written. Next for you: ${waiting.slice(0, 2).map((id) => `${id} · ${titleOf(id)}`).join(', then ')}.`
        : 'Nothing open right now.';
    }

    for (const r of document.querySelectorAll('input[name="cmTrack"]')) r.checked = r.value === (progress.track || '');

    $('cmTracks').innerHTML = MAP.TRACKS.map((t) => {
      const ls = MAP.LESSONS.filter((l) => l.track === t.id);
      const done = ls.filter((l) => progress.isPassed(l.id)).length;
      return `<section class="card cm-group cm-${t.id}${progress.track && (t.id === 'B' || t.id === 'R') && t.id !== progress.track ? ' other' : ''}">
        <header class="cm-group-head">
          <h2>${esc(t.name)}</h2>
          <span class="cm-group-count">${done} / ${ls.length}</span>
          <p>${esc(t.blurb)}</p>
        </header>
        <ol class="cm-list">${ls.map(tile).join('')}</ol>
      </section>`;
    }).join('');
  }

  // ---------- events ----------
  for (const r of document.querySelectorAll('input[name="cmTrack"]')) {
    r.addEventListener('change', () => { progress.setTrack(r.value); save(); render(); });
  }
  $('cmReset').addEventListener('click', () => {
    if (!window.confirm('Reset your course progress in this browser? Passed lessons lock again. This can’t be undone.')) return;
    progress = new C.Progress({});
    save();
    render();
  });
  // Another tab (a lesson you just passed) may have changed it.
  const reload = () => { progress = new C.Progress(store.get(C.STORE_KEY, {})); render(); };
  window.addEventListener('storage', (e) => { if (e.key === C.STORE_KEY || e.key === null) reload(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) reload(); });

  // ---------- the lesson files ----------
  // Each file registers itself with Course.lesson(); a stub says it isn't written yet. Re-render once
  // per frame as they arrive.
  let pending = false;
  C.onLesson(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; render(); });
  });
  for (const l of MAP.LESSONS) {
    const s = document.createElement('script');
    s.src = `js/lessons/${l.id}.js?v=1`;
    s.async = true;
    document.body.appendChild(s);
  }

  render();
})();
