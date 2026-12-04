# Beginner course · Status

The lead's task board. Only the lead edits this file (BUILD-PLAN.md, Roles).

Status: `todo` · `doing` · `review` · `merged` · `blocked`.

## Engine (wave 1)

| Task | What | Depends on | Status | Agent / PR |
|---|---|---|---|---|
| E1 | Course core and the map | none | review | branch `claude/gallant-hopper-wmp7sz` |
| E2 | Lesson player and step runners | E1 | todo | |
| E3 | Chords: shapes, checker, diagrams | E1, H1 for real data | todo | |
| E4 | Ear tests and the beginner band | E1 | todo | |
| E5 | The course in the Daily session | E1, E2 | todo | |
| E6 | End-to-end harness | E1 (E2 to run lessons) | todo | |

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
