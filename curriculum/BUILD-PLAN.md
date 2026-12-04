# Beginner course · Build plan for a team of agents

How to build the course in [CURRICULUM.md](CURRICULUM.md) with many agents working in parallel. The
research is in [README.md](README.md). Progress is tracked in [STATUS.md](STATUS.md).

## How the work is split

The rules that let many agents work at once without stepping on each other:

1. **The card is the spec.** Every lesson has a card in CURRICULUM.md; every engine task has a work
   package below. An agent builds what its card says. A change to the plan is a change to the card,
   made by the lead.
2. **One owner per file.** Each lesson is one file (`web/js/lessons/F06.js`). Engine files belong to
   one engine task. A lesson author never edits an engine file: it writes a request instead
   (`curriculum/requests/<lesson>.md`) and the lead routes it.
3. **Tests are the contract.** A lesson file is data. One test validates every lesson against the
   schema and the theory engine, and an end-to-end run plays each graded step with synthesized
   guitar audio: the right performance must pass, wrong ones must fail.
4. **Pilot before fanning out.** Two lessons are built and reviewed first, and the schema and style
   guide are fixed from what they show, before 30-odd agents copy the pattern.
5. **Small tasks for medium effort.** Run every agent at medium effort, with one model throughout. Medium
   effort works when the task names its files, the modules to reuse, the exact pass marks and how
   to check them. Where a card leaves something open, the agent picks the simplest option and lists
   it in its report rather than stopping.

## Roles

| Role | How many | Does |
|---|---|---|
| **Lead** | 1, for the whole build | Owns CURRICULUM.md, this file, STATUS.md, `web/js/course-map.js` after E1, and the integration branch. Starts agents, routes requests, merges, runs the full test suite, keeps the cards and the code in step. |
| **Engine agent** | 1 per package (E1–E6) | Builds one package, with tests and a README section. |
| **Author agent** | 1 per lesson | Writes one lesson file: text, steps, original music. |
| **Reviewer agent** | 1 per pull request | Checks a pull request against the checklist below, runs the tests and the end-to-end run, and approves or lists what to fix. Never the agent that wrote it. |
| **Owner (human)** | you | The human tasks H1–H4: real recordings, a pilot with real beginners, approvals. |

## Waves

```
Wave 1  Engine      E1 ──► E2, E3, E4, E6 (in parallel) ──► E5
Wave 2  Pilot       F01, F06 (+ review) ──► lead fixes schema and style guide
Wave 3  Foundations F02–F05, F07–F15, in two batches of 6–7
Wave 4  Tracks      T01–T02, then blues (B01–B12) and rock (R01–R12) teams in parallel, batches of ~6
Wave 5  Finish      capstones B12, R12, E5 tuning, README, iPad check, real-guitar pass (H1, H2)
```

- **What a lesson can start on.** A lesson can be written once the step types it uses exist: steps
  over the existing graders (`sequence`, `strum`, `technique`, `improv`, `callresponse`, `tune`)
  need E2; `chord` and `changes` need E3; `ear` and the form quiz need E4.
- **How many at once.** Six to eight agents at a time. Review is the bottleneck, not writing.
- **Branches.** An integration branch `course`, made from `main`. Each task works on its own branch
  and opens a pull request into `course`. After each wave the lead opens one pull request from `course`
  into `main`, so `main` (and the deployed site) only gets finished waves.

## The architecture

```
web/course.html             course map: the tracks, what's unlocked, Continue       (E1)
web/lesson.html             lesson player: ?id=F06                                     (E2)
web/css/course.css, lesson.css                                                         (E1, E2)
web/js/course.js            lesson registry, schema validation, unlocks, progress     (E1)
                            (no DOM: runs in Node for the tests)
web/js/course-map.js        every lesson's id, title, track, needs, minutes           (E1, then lead)
web/js/course-app.js        the map page                                               (E1)
web/js/lesson-app.js        the player: step list, Hearing card, stand mode, error loop (E2)
web/js/steps/<type>.js      one runner per step type, on top of the existing engines   (E2, E3, E4)
web/js/chordshapes.js       every chord the course uses, checked against theory.js    (E3)
web/js/chordcheck.js        one strum: which strings rang, in tune, which stayed quiet (E3)
web/js/chordbox.js          chord diagrams (SVG), the decks' colours, mirrorable      (E3)
web/js/eartest.js           higher/lower, rhythm recall, major/minor, where in the form (E4)
web/js/lessons/F01.js …     one file per lesson                                        (authors)
web/test/course.test.js     the map matches CURRICULUM.md; every lesson validates     (E1)
web/test/e2e/               lesson runs in Chromium with a synthesized "mic"          (E6)
```

Progress is kept in this browser under `ff.course` (as the app keeps `ff.learner`, `ff.days` and the
rest), is included in the Daily session's Back up / Restore, and feeds the learner model (E5). The
lesson player loads `js/lessons/<id>.js` on demand. Everything is synthesized in the browser, with no audio
files and no network, like the rest of the app.

### Step types

| Step | What the learner does | Built on | Package |
|---|---|---|---|
| `explain` | reads one idea, with a figure (neck, chord box, tab, guitar diagram) | `fretboard.js`, `seqtab.js`, `chordbox.js` | E2 |
| `listen` | hears it played, sees it move on the neck and in tab | `band.js` plucked strings, `tab.js`, `seqtab.js` | E2 |
| `quiz` | taps an answer (parts, strings, tab reading, form) | none | E2 (form quiz: E4) |
| `tune` | tunes all six strings (or drop D) | `tunerengine.js`, `tuneguide.js` | E2 |
| `note` | plays a named note or string | `pitch.js` NoteTracker, `stringid.js` hints, `drill.js` | E2 |
| `sequence` | plays notes or a riff in time, graded note by note | the Daily session's sequence grading, tempo ladder; **adds swung 8ths** | E2 |
| `strum` | plays a rhythm pattern, on muted strings or chords | `rhythm.js` Grader + `rhythmplay.js` Run, `onset.js` | E2 |
| `technique` | bends, vibrato, legato, palm mute, stops | `technique.js`, the session's bend grading | E2 |
| `callresponse` | answers the band's two-bar licks | `lickgen.js`, `licks-app.js` | E2 |
| `improv` | plays under a rule over a backing | the Daily session's improvising rules, `progression.js`; **adds the space metric** | E2 |
| `piece` | plays an original piece with the band, graded | `band.js` / `songband.js`, the graders above | E2 |
| `dynamics` | plays soft, then hard | the input level meter | E2 |
| `chord` | strums one chord; sees each string's verdict | `chordcheck.js` | E3 |
| `changes` | changes between two chords for a minute | `chordcheck.js` + `onset.js` | E3 |
| `ear` | answers by ear, or plays back what it heard | `eartest.js` | E4 |

Grading levels (`beginner`, `steady`, `clean`; see CURRICULUM.md) are named in lessons and defined once
in `course.js`.

### The lesson file

Draft; E1 fixes the schema and the pilot (wave 2) settles it. A lesson is data plus its text:

```js
// Lesson F06 · First chords: E minor and A minor. Card: curriculum/CURRICULUM.md (F06).
// Sources: RSL Rockschool Guitar Syllabus Guide 2012–2018, Debut (open Am and Em, strummed once).
// The piece is original, written for this lesson.
(function () {
  'use strict';

  // The piece: what the band plays and what the learner plays, bar by bar.
  const drift = {
    title: 'Two-chord drift',
    groove: 'rockSlow',                            // the beginner rock groove E4 adds to band.js
    bars: ['Em', 'Em', 'Am', 'Am', 'Em', 'Am', 'Em', 'Em'],
    part: { strum: 'quarters' },                   // the learner strums quarter notes
  };

  Course.lesson({
    id: 'F06',
    title: 'First chords: E minor and A minor',
    needs: ['F04'],
    minutes: 25,
    skills: ['chord:Em', 'chord:Am', 'strum:quarters'],
    steps: [
      { type: 'explain', title: 'Reading a chord box', figure: { chordbox: 'Em' },
        text: 'Strings run up and down, low E on the left. Frets run across. **○** means play the string open, **×** means don’t play it, and the numbers are your fingers: 1 is the index finger.' },
      { type: 'chord', chord: 'Em', pass: { cleanInARow: 3 }, gate: true,
        cue: 'Strum once and listen: every string should ring.' },
      { type: 'chord', chord: 'Am', pass: { cleanInARow: 3 }, gate: true,
        cue: 'Start the strum from the 5th string.' },
      { type: 'listen', piece: drift, bpm: 60 },
      { type: 'strum', pattern: 'quarters', chords: drift.bars.slice(0, 4), bpm: [50, 60], window: 'beginner', pass: { passes: 2 } },
      { type: 'piece', piece: drift, bpm: [50, 60], window: 'beginner', gate: true },
    ],
  });
})();
```

- Chords are named, never spelled out: the names come from `chordshapes.js`, which its tests check
  against `theory.js`. Scales and boxes come from `scales.js`. Riffs and licks are written as tab
  tokens in the `lickgen.js` format and must pass `lickgen.check`. No dot on the neck is typed by hand.
- Tempos are `[start, gate]`. Gate steps decide whether the lesson is passed.
- `text` is short Markdown (bold, italics, lists), rendered by the player. All text lives in the lesson
  file, so a translation pass (Traditional Chinese, as on the Song writing page) can come later.
- Each graded step's *expected performance* (the notes, strums and timing it wants) is derived from the
  step itself. The `listen` step plays it, and the end-to-end harness (E6) renders it into the fake mic.
  So a lesson needs no separate test data.

## Engine packages

Each package lists its files (no one else edits them), what it depends on, and what "done" means.
Every package also adds a section to `web/README.md` with its sources, and cites them at the top of
each new module, as `CLAUDE.md` requires.

### E1 · Course core and the map
**Files** `web/js/course.js`, `web/js/course-map.js`, `web/js/course-app.js`, `web/course.html`,
`web/css/course.css`, `web/js/lessons/*.js` (41 stubs), `web/test/course.test.js`; adds a **Course**
link to the nav on every page. **Depends on** nothing.

- `course.js`, with no DOM: `Course.lesson(def)`, schema validation (known step types, needs exist,
  tempos `[start, gate]` sane, at least one gate step, named windows exist), the prerequisite graph
  (no cycles, all reachable), unlock state, the next lesson, progress in `ff.course`, and the skills
  to hand to the learner model.
- `course-map.js`: all 41 lessons. `course.test.js` reads `curriculum/CURRICULUM.md` and fails if an id,
  title or *Needs* line differs from the map, so the cards stay the source of truth.
- Stubs: `Course.lesson({ id: 'F02', status: 'planned' })` for every lesson, so authors only ever replace
  their own file.
- The map page: Foundations, the shared lessons, and the two tracks, each lesson locked, open or
  passed, with minutes and a **Continue** button.

**Done when** the tests pass (`node web/test/course.test.js` and the rest), the map renders with the stubs,
and `pages.test.js` passes.

### E2 · The lesson player and the step runners
**Files** `web/lesson.html`, `web/js/lesson-app.js`, `web/css/lesson.css`, `web/js/steps/*.js` (all but
`chord`, `changes`, `ear`), `web/js/lessons/_demo.js` (a lesson that uses every step type; not on the map),
`web/test/steps.test.js`. **Depends on** E1's schema (can start from the draft above).

- The player: the step list with progress, the Hearing card (`micpanel.js`), stand mode (`stand.js`),
  the tempo ladder between start and gate, a self-rating fallback when there's no mic (as the Daily
  session does; a self-rated gate is marked as such on the map), a left-handed mirror.
- **Error loop.** After a pass with misses, find the beats where they cluster, loop just those beats
  10% slower until they're clean twice, then play them in context again (Duke, Simmons & Cash 2009).
- **Feedback fading.** Note-by-note marks while a skill's mastery is low; once it's solid (mastery
  ≥ 0.8 in the learner model), only a summary after the pass, with a toggle to bring the marks back
  (the guidance hypothesis: README).
- Additions to existing graders: swung 8ths in sequence grading (B02, B05, B10); slides graded on the
  start and end notes (T02); the *space* metric (B07); the `dynamics` step (B09).

**Done when** `_demo.js` runs end to end in the E6 harness, every step passing with the right audio and
failing with the wrong audio; all tests pass.

### E3 · Chords: shapes, checker, diagrams
**Files** `web/js/chordshapes.js`, `web/js/chordcheck.js`, `web/js/chordbox.js`, `web/js/steps/chord.js`,
`web/js/steps/changes.js`, `web/test/chordshapes.test.js`, `web/test/chordcheck.test.js`. **Depends on**
E1's schema.

- `chordshapes.js`: every chord named on a card: open majors, minors, 7ths and m7s, sus2 and sus4,
  two- and three-note power chords, E- and A-shape barre majors and minors, double stops; frets per
  string, fingers, barre. The test spells each shape with `theory.js` (every sounding note is a chord
  tone, the root is in the bass unless it's named as an inversion) and checks reach.
- `chordcheck.js`: from one strum, a verdict per string: rang in tune, missing (a finger is touching
  it), out of tune or the wrong fret, or ringing when it should be muted. Start from
  `polytune.js`'s StrumAnalyzer with the shape's notes where it expects open strings. It already
  handles strings sharing harmonics. Add the muted-string check and presence thresholds.
- **Measure it on real guitars.** Synthetic strums first (the stiff-string model the tuner tests
  use), then mixes of the real recorded notes in `web/test/data` (pitch-shifted by resampling, and
  documented as a stand-in), then the owner's real strums (H1). Report the per-string accuracy for each
  in the README. **If the real-strum accuracy is under 95%,** the chord steps fall back to "chord heard
  or not" plus a self-check, and the lead is told before any chord lesson ships.
- The changes counter: clean strums of the expected chord, alternating, in 60 seconds.
- A clean-or-buzzing judgement for one note (F04), shipped only if the real recordings tell them apart.
- `chordbox.js`: vertical chord boxes with the nut, ○ and ×, finger numbers, barres, the decks'
  colours by degree, and a mirror for left-handers.

**Done when** the tests pass, the measured accuracy is in the README, and the chord steps run in the E6
harness.

### E4 · Ear tests and the beginner band
**Files** `web/js/eartest.js`, `web/js/steps/ear.js`, `web/test/eartest.test.js`, and the grooves in
`web/js/band.js` / `web/js/songband.js` (E4 is the only one to edit them during wave 1). **Depends on**
E1's schema.

- Ear tests: higher or lower (two half notes at 85 bpm, heard twice, as RSL Debut), rhythm recall (one
  bar on the low E, played back and graded by the rhythm grader), major or minor, major or 7, straight
  or swung, and the form quiz (tap when the IV and the V arrive in a 12-bar).
- The band: tempos down to 45 bpm, a plain beginner rock groove, a strummed open-chord backing, and a
  12/8 slow-blues groove.

**Done when** the tests pass and the lead has listened to each new groove.

### E5 · The course in the Daily session
**Files** `web/js/sessiongen.js`, `web/js/session-app.js`, `web/test/sessiongen.test.js`. **Depends on**
E1 and E2.

- A **beginner** level in *Where are you now?*, and a **Course review** block: skills from passed lessons
  come back as short items (a minute of changes, a strum pattern, a riff, a lick), spaced by the
  learner model and interleaved with the rest.
- Skill ids as on the cards (`chord:Em`, `changes:Am-E`, `rhythm:shuffle`, `riff:F05` …).

**Done when** a learner who passed F06–F09 gets chord and strum review items, and none for a lesson
they haven't passed; all tests pass.

### E6 · End-to-end harness
**Files** `web/test/e2e/*` (outside the `web/test/*.test.js` glob that CI runs). **Depends on** E1;
needs E2 to run lessons.

- Render a step's expected performance to a WAV in Node: plucked strings (`band.js`'s Karplus–Strong,
  or the Tone lab's string model), strums with a few ms between strings, the step's tempo. Also render
  *wrong* versions: a wrong note, a missing or extra string, a strum 80 ms late.
- Play it into `lesson.html` in Chromium as the microphone (`--use-fake-ui-for-media-stream
  --use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<file.wav>`) and read each step's
  result from the page.
- `node web/test/e2e/run.js F06` prints, for each graded step: passes with the right audio, fails with each
  wrong one.

**Done when** it runs `_demo.js` and one real lesson, with both outcomes right.

## Agent prompts

Paste these into a new agent session, filled in. They assume the repository is checked out and the
agent can run Node and the preinstalled Chromium/Playwright.

### Author agent

```
You are building lesson {ID} of the Fretboard Freedom beginner course.

Read first: CLAUDE.md; curriculum/README.md; in curriculum/CURRICULUM.md the "Conventions" section,
the card for {ID}, and the cards of the lessons it needs (they say what the learner already knows);
in curriculum/BUILD-PLAN.md "The lesson file", "Style guide" and "Definition of done";
web/js/lessons/F06.js, the reference lesson (in the pilot wave, use the draft in
"The lesson file" instead).

Work on branch course/{ID} from course. Write only web/js/lessons/{ID}.js. Do not edit any other file.
If the lesson needs an engine change, write curriculum/requests/{ID}.md saying what and why, build the
rest of the lesson, and say so in your report.

All music is original: write new riffs, licks and pieces; never transcribe a recording. You may name
famous recordings as listening suggestions. Build every shape from chordshapes.js and scales.js, and
check every riff and lick with lickgen.check. Where a card leaves something open, choose the simplest
option and list it in your report.

Check: node web/test/course.test.js; every web/test/*.test.js; node web/test/e2e/run.js {ID} (each
graded step must pass with the right audio and fail with each wrong version).

Finish: commit, push, open a pull request into course with the Definition of done checklist filled in.
Report what you built, each check's result, your choices, and any requests.
```

### Engine agent

```
You are building engine package {E#} of the Fretboard Freedom beginner course.

Read first: CLAUDE.md; curriculum/README.md; curriculum/BUILD-PLAN.md (all of it, especially your
package); web/README.md sections for the modules your package builds on, and their source files.

Work on branch course/{E#} from course. Edit only the files your package lists. Follow the existing
module pattern (an IIFE that sets window.X and module.exports, no DOM in logic modules, tests as plain
Node scripts in web/test/). Research first, as CLAUDE.md asks: cite sources at the top of each new
module and in your web/README.md section, and test on real data where your package says so.

Check: every web/test/*.test.js, and your package's "Done when".

Finish: commit, push, open a pull request into course. Report what you built, measured results
(with numbers), what you couldn't do, and any change the cards or the schema need.
```

### Reviewer agent

```
Review pull request {PR} for the Fretboard Freedom beginner course. Its card or package is {ID}.

Read: curriculum/CURRICULUM.md (the card) or curriculum/BUILD-PLAN.md (the package); the Definition
of done and Review checklist in BUILD-PLAN.md; the diff.

Check out the branch. Run every web/test/*.test.js and, for a lesson, node web/test/e2e/run.js {ID}.
Go through the checklist item by item. Play every musical example in your head against the theory:
chord names, scale notes, counts, tempos.

Reply on the pull request with: each checklist item passed or failed (with the line), test results,
and a verdict: approve, or the list of fixes. Do not push changes yourself.
```

### Lead

```
You are the lead for the Fretboard Freedom beginner course build. You own curriculum/*.md,
web/js/course-map.js and the course branch.

Each round: read curriculum/STATUS.md; start the next tasks whose dependencies are merged (at most
8 agents at once), each with its prompt from BUILD-PLAN.md; route curriculum/requests/*.md to the engine
owner or fold them into a card; merge reviewed pull requests into course; run all tests on course after
each merge; update STATUS.md. After each wave, open one pull request from course into main and stop for
the owner's review.
```

**Starting agents.** One agent per task, each in its own session with the repository, at medium effort.
From a Claude Code cloud session the lead can start the others itself (it can create sessions and pick
their model and effort), or the owner starts them by hand. Locally, an agent per git worktree does the
same job. The repository's cloud environment already allows the syllabus and paper sites (README); the
lessons themselves need no network.

## Definition of done

**A lesson** is done when:

- [ ] It has every step on its card, with the card's gates, tempos and windows. Any difference is listed in the pull request.
- [ ] `node web/test/course.test.js` passes: the file validates, every chord name, scale and riff checks out.
- [ ] All of `web/test/*.test.js` pass.
- [ ] The end-to-end run passes every graded step with the right audio and fails it with each wrong version.
- [ ] Every new thing is heard (`listen`) before it's played, and the lesson ends with music (a `piece`, or an `improv` in capstones).
- [ ] The music is original. Artists and recordings appear only as listening suggestions.
- [ ] The text follows the style guide.
- [ ] The top of the file cites its sources. Every figure the lesson shows (a tempo, a cents range) is traced to a source or marked as our choice. A figure from a source marked "via search" in README.md has been checked against the original, or it isn't shown.
- [ ] It works in stand mode and on an iPad-sized screen, and the left-handed mirror renders.
- [ ] A reviewer agent approved it.

**An engine package** is done when its "Done when" is met, all tests pass, its sources are cited in the
module and in `web/README.md`, and a reviewer approved it.

## Review checklist (lessons)

1. **Card match.** Steps, order, gates, tempos, windows, skills, needs.
2. **Music.** Chords from `chordshapes.js`; scales from `scales.js`; tab passes `lickgen.check`; counts and
   bar lengths add up; the key is the one the card says.
3. **Pedagogy.** One new idea per `explain`; hear it before playing it; new skills practised alone first,
   then in music; nothing the learner hasn't been taught yet (check the needed lessons' cards).
4. **Cues.** About the sound and the string, not the body (README: external focus).
5. **Text.** Style guide; no step over about 100 words.
6. **Grading.** Pass marks by name; the end-to-end run proves them.
7. **Sources.** At the top of the file; "via search" claims checked or left out.
8. **Originality.** No transcriptions; no titles borrowed from songs.

## Style guide

- **Voice.** As in `web/README.md` and the Tone lessons: short sentences, plain words, "you". Calm, no hype.
  Never call a skill "easy" or "simple": a learner who finds it hard then feels worse.
- **One idea per explain step**, up to about 100 words, with a figure when there's something to see.
- **Cues name the result**: "let every string ring", "make the chug short", "bend until it matches the
  fretted note". Not "curl your fingers" or "relax your wrist", except for safety (stop if it hurts).
- **Words** (use these, always the same way):
  - strings: "the low E string" (6th) … "the high e string" (1st); numbers 6 to 1, low to high
  - frets: "the 5th fret"; fingers 1–4 (index to little finger), T for the thumb
  - "box 1" for the first pentatonic shape; power chords as "A5"; strums as ↓ and ↑ (D and U in data)
  - counts: "1 & 2 &", "1 e & a", "1-trip-let"; palm mute "PM"
  - "the band" for the backing; "piece" for a lesson's tune
- **Numbers**: "70 bpm", "±25 cents", "6 dB".

## Human tasks

- **H1 · Record real guitars** (before chord lessons ship). On your guitar, through the interface and
  through a phone mic: each open chord from the cards, clean three times, then with one string
  muted, then with one string buzzing; power chords with and without a stray string; single notes clean
  and buzzing; 8th-note strums at 80 bpm; palm-muted chugs. Record with the Looper page's WAV download.
  They go in `web/test/data/real/` with a README, as your own recordings.
- **H2 · Pilot.** Play each wave as a beginner, or better, sit one to three real beginners in front of it.
  Note where pass marks are too strict or too loose; the lead updates the windows.
- **H3 · Approve.** Changes to the curriculum's order or scope, where the course goes in the nav, and each
  wave's pull request into `main`.
- **H4 · Sources.** Where an agent can't read a source marked "via search", read it yourself, or allow
  the agent to.

## Risks

| Risk | What we do |
|---|---|
| The chord checker isn't reliable on real guitars, phone mics or noisy rooms | Measure it on real recordings (E3, H1) before chord lessons ship; fall back to "chord heard" plus a self-check; say so in the lesson. |
| Strum direction can't be graded | Show the arrows, grade the timing. A direction grader is a later research task (README). |
| Pass marks frustrate beginners | Named windows in one place, tuned in the pilot; self-rating fallback; the error loop instead of "try again". |
| 40 agents write 40 different courses | The reference lesson, the style guide, the glossary, one review checklist, the pilot wave before the fan-out. |
| Copyrighted material | Original music only, checked in review; artists named only as listening suggestions. |
| Engine churn breaks finished lessons | Lessons are data validated by tests; the end-to-end runs are re-run on every merge into `course`. |
| Scope creep | New step types only through the lead; optional lessons (R11) are marked optional. |
