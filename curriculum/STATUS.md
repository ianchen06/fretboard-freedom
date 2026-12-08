# Beginner course · Status

The lead's task board. Only the lead edits this file (BUILD-PLAN.md, Roles).

Status: `todo` · `doing` · `review` · `merged` · `blocked`.

## Engine (wave 1)

| Task | What | Depends on | Status | Agent / PR |
|---|---|---|---|---|
| E1 | Course core and the map | none | merged | PR #21 |
| E2 | Lesson player and step runners | E1 | merged | PR #22 |
| E3 | Chords: shapes, checker, diagrams | E1, H1 for real data | review | branch `claude/admiring-turing-frkj4r` |
| E4 | Ear tests and the beginner band | E1 | merged | PR #23 |
| E5 | The course in the Daily session | E1, E2 | todo | |
| E6 | End-to-end harness | E1 (E2 to run lessons) | review | branch `claude/admiring-turing-frkj4r` |

## Lessons

| Lesson | Title | Needs (lessons) | Needs (engine) | Wave | Status | Agent / PR |
|---|---|---|---|---|---|---|
| F01 | Your guitar, your amp and the app | none | E2 | 2 | todo | |
| F02 | Tuning and the six strings | F01 | E2, E4 | 3 | todo | |
| F03 | Tab, beats and your first notes | F02 | E2, E4 | 3 | todo | |
| F04 | Fretting notes: one finger per fret | F03 | E2 | 3 | todo | |
| F05 | Your first riff | F04 | E2 | 3 | todo | |
| F06 | First chords: E minor and A minor | F04 | E2, E3 | 2 | todo | |
| F07 | Strumming: a steady hand, down and up | F06 | E2 | 3 | todo | |
| F08 | Chord changes that keep time | F07 | E2, E3, E4 | 3 | todo | |
| F09 | A, D and E: your first 12-bar | F08 | E2, E3, E4 | 3 | todo | |
| F10 | G and C: the rest of the open-chord family | F09 | E2, E3 | 3 | todo | |
| F11 | Power chords | F05, F08 | E2, E3 | 3 | todo | |
| F12 | Palm muting and the 8th-note chug | F11 | E2 | 3 | todo | |
| F13 | The notes on the low strings | F11 | E2 | 3 | todo | |
| F14 | Minor pentatonic box 1: your first scale | F07 | E2 | 3 | todo | |
| F15 | Foundations checkpoint: your first jam | F09, F10, F12, F13, F14 | E2 | 3 | todo | |
| T01 | Bends and vibrato: making the guitar sing | F15 | E2 | 4 | todo | |
| T02 | Hammer-ons, pull-offs and slides | F15 | E2 | 4 | todo | |
| B01 | The shuffle feel | F15 | E2, E4 | 4 | todo | |
| B02 | The boogie shuffle riff | B01 | E2 | 4 | todo | |
| B03 | Dominant 7 chords: the blues sound | B01 | E2, E3, E4 | 4 | todo | |
| B04 | The 12-bar map: quick change, turnaround, intro and ending | B02, B03 | E2, E4 | 4 | todo | |
| B05 | The blues scale and the blue note | B01 | E2 | 4 | todo | |
| B06 | Blues licks, double stops and call & response | B05, T01, T02 | E2, E3 | 4 | todo | |
| B07 | Phrasing: say less, mean more | B06 | E2 | 4 | todo | |
| B08 | Major pentatonic and following the changes | B07 | E2 | 4 | todo | |
| B09 | Blues tone | T01 | E2 | 4 | todo | |
| B10 | Turnarounds, intros and endings | B04, B06 | E2 | 4 | todo | |
| B11 | Slow blues and minor blues | B08, B10 | E2, E3 | 4 | todo | |
| B12 | Blues capstone: rhythm and lead over a 12-bar | B09, B11 | E2 | 5 | todo | |
| R01 | Rock 8ths: down-picked power chords | F15 | E2, E3 | 4 | todo | |
| R02 | Open-position E minor pentatonic and riffs | F15 | E2 | 4 | todo | |
| R03 | Syncopation, accents and stops | R01 | E2 | 4 | todo | |
| R04 | Rock licks | R02, T01, T02 | E2 | 4 | todo | |
| R05 | Open-chord rock rhythm | R03, F10 | E2, E3 | 4 | todo | |
| R06 | Barre chords | R05 | E2, E3 | 4 | todo | |
| R07 | 16ths, alternate picking and the gallop | R03 | E2 | 4 | todo | |
| R08 | Box 2, the natural minor and the major pentatonic | R04 | E2 | 4 | todo | |
| R09 | Building a solo | R08 | E2 | 4 | todo | |
| R10 | Rock tone, gain and muting | R07 | E2, E3 | 4 | todo | |
| R11 | Drop D and heavier riffs (optional) | R07 | E2 | 4 | todo | |
| R12 | Rock capstone: an original song | R06, R09, R10 | E2 | 5 | todo | |

## Human tasks

| Task | What | Needed by | Status |
|---|---|---|---|
| H1 | Record real guitars | E3 (before chord lessons ship) | todo |
| H2 | Pilot with real beginners | each wave | todo |
| H3 | Approvals | each wave's pull request into `main` | todo |
| H4 | Sources marked "via search" | before their figures appear in the app | todo |

## Notes from E1 (for the lead)

- **Schema, as built** (`web/js/course.js`, `Course.validate`): the map owns `title`, `needs`, `minutes` and
  `skills`. A lesson file may repeat them only if they match, so it can be just `{ id, steps }`. Tempos are a
  number or `[start, gate]`, from 40 to 240 bpm. Pass marks are named: counts (`cleanInARow`, `passes`,
  `correct` with `of`, `perMinute`), shares in (0, 1] (`score`, `inRule`, `landings`) and `cents`. Tab is
  lickgen tokens `[[tick, token, duration], …]`, with `root` (the key's root fret on the low E string, default 5)
  and `bars` (default 2), and must pass `lickgen.check`. `lickgen.check` enforces the minor-pentatonic rules,
  so non-pentatonic material (F04's chromatic exercise, the open-string tunes) goes in `notes` or `scale`, not
  `tab`. E2 should settle those two formats.
- **Card findings:** F15's need F09 is already implied by F10, and R05's need F10 by R03. Both are harmless and
  left as they are.
- **Not done in E1:** `ff.course` isn't in the Daily session's Back up / Restore yet (`session-app.js` is E5's).

## Notes from E2 (for the lead)

- **The two formats E1 left open:** `notes` takes the same tokens as `tab` (`[[tick, token, duration], …]`,
  absolute frets) but isn't checked against the pentatonic rules, so chromatic exercises and open-string tunes
  go there. `scale: { id, key, box, dir: 'up' | 'down' | 'upDown' }` with `npb` (notes per beat) plays a box from
  `scales.js`. `swing: true` swings the 8ths (written straight).
- **Schema additions in `course.js`:** pass marks `distinct` (a count: different open strings, F02), `space` (a
  share: B07) and `db` (B09's level difference). Step fields the runners read: `figure` (`neck`, `tab`,
  `chordbox`) on explain; `kind`, `width`, `palm` on technique; `key`, `level`, `progression` on callresponse;
  `rule` (`scale`, `three`, `rhythm`, `qa`, `third`, `chord`), `scale`, `chords`, `bars` on improv;
  `strictOctave` and `backing` on graded steps. The validator doesn't check these yet.
- **A clean pass of notes is stricter than the Daily session's:** besides ≥ 90% of the notes and the average
  within ±60 ms, ≥ 90% must each be within ±60 ms. Without it a riff played straight instead of swung passed
  (two notes 125 ms off, an average of 43 ms).
- **Band:** the backing is a plain straight or swung groove from the band's drums, bass and the pad until E4
  adds the beginner grooves; `piece.groove` is ignored until then.
- **For E6:** `web/test/lib/render.js` renders a step's expected performance (right, or with given mistakes)
  and listens with the app's detectors; `test/steps.test.js` shows how to feed the graders. Synthetic chords
  give the onset detector extra attacks (their equal-tempered partials beat), so strums are rendered from the
  real open-string recordings resampled to pitch.
- **Not done in E2:** the `tune` step isn't run on audio in the tests (its engine and guide have their own
  tests: `tunerengine`, `realguitar`, `tuneguide`); vibrato, legato, palm mute and stops reuse `technique.js`'s
  graders, which `technique.test.js` already tests on audio.


## Notes from E3 (for the lead)

- **Chord names** (`ChordShapes.get`): plain names give the course's shape (open where the cards have
  one, else power chords with the root on the low E string up to the 5th fret, else an E- or A-shape
  barre, whichever is lower). `A5:3` is a three-note power chord (R01). `A5@5` and `D5@4` are the open ones.
  `A@6` picks the root string. `ds:5` and `ds:7-5` are double stops on the B and high e strings (B06).
  `course.test.js` now checks every chord a lesson names.
- **What a strum can't judge:** a string whose every partial is a lower string's (an octave up) gets
  `unsure`. That's the high e in nearly every open chord, and often the B or G: two thirds of the played
  strings are judged. The chord step asks for those strings picked one at a time after the first clean
  strum (`pickUnsure: false` turns it off). B03's `pick: true` picks every string. Card F06 says the app
  "shows each string"; it does, with ? for the unjudged ones until they're picked.
- **Measured on synthetic strums and mixes of real recorded notes only** (web/README.md, The chord
  checker): judged strings 97–100% right. **H1 is needed before any chord lesson ships.** If real strums
  measure under 95%, set `ChordCheck.MODE = 'heard'`: the step then takes "chord heard" plus the learner's
  yes or no.
- **Not built:** F04's clean-or-buzzing judgement (no buzzing recordings to test it on), so F04 grades
  pitch only. GuitarSet (real strummed chords, per-string labels) would be a better test set, but
  zenodo.org isn't reachable from the Default environment's network.
- **Changes step:** `chords: [a, b]`, `pass: { perMinute }`, optional `seconds` (default 60). Each switch
  between clean strums counts as one change.
- **For E6:** `js/lessons/_chords.js` has every chord-step variant. `test/lib/strums.js` renders right and
  wrong strums (a finger touching a string, a fret off, sharp, a × string ringing) from real notes.

## Notes from E6 (for the lead)

- **Run it:** `node web/test/e2e/run.js F06` (lesson ids; default `_demo _chords`; `STEP=n` for one step,
  numbered as the lesson shows them). It needs Chromium and takes about 10 minutes for both demos. It is not
  in the CI glob. Reviewers should run it on each lesson pull request.
- **Done-when not fully met:** every course lesson (F01–R12) is still a planned stub, so "one real lesson"
  waits for the first author. On `_demo` and `_chords`: 44 of 44 outcomes right.
- **Not driven:** vibrato, callresponse and improv, whose graders are tested on audio in Node. Quiz and
  the choice ear tests are tapped, not played.
- **The mic is injected, not the Chromium fake-capture file the plan names.** The file starts when the
  mic opens and loops, so it can't line up with a count-in that starts at the Start button. The injected
  stream goes through the same input path (web/README.md, End to end, in a browser).
- **App bugs it found, fixed here (E2's code, `js/lessonplay.js`):**
  - On a looping step, every pass but the last was "1 wrong". The next pass's first note fell in the grade
    window, and a note held over the window's start read as a new note.
  - A short bend read "+0¢" from the second pass on: the last pass's note rang into the bend's first frames.
  - `test/steps.test.js` now grades three looped passes.
- **Harness fixes worth knowing for authors:** with 10–19 notes in a step, one missed note still passes
  (the 90% hit rate). So the "left out" version drops enough notes to fall under it.
