# Fretboard Freedom · Beginner course: plan

An interactive course in the practice app that takes someone who has never held a guitar to playing
**blues** (track B) or **rock, rhythm and lead** (track R). Every lesson is a page in the app: you hear
it first, see it on the neck and in tab, play it, and the microphone checks what you played.

This folder is the plan for building it with a team of agents. Nothing in it is built yet.

| File | What's in it |
|---|---|
| [CURRICULUM.md](CURRICULUM.md) | Every lesson: goals, steps, what the app checks, pass marks, what it reuses |
| [BUILD-PLAN.md](BUILD-PLAN.md) | How to build it: the engine work, the lesson file format, the waves of agents, their prompt, the review checklist and the definition of done |
| This file | The course shape, the research behind it, and the sources |

## The shape of the course

```
                 ┌── Track B · Blues (B01–B12) ──► Blues capstone ──┐
Foundations ─────┤        shared lead technique: T01 bends & vibrato ├──► Level 1 deck, Daily session
 (F01–F15)       │                               T02 legato & slides │
                 └── Track R · Rock  (R01–R12) ──► Rock capstone ───┘
```

- **Foundations** (15 lessons) start at zero: the parts of the guitar, tuning, tab, the first notes,
  the first riff, open chords, strumming, chord changes, power chords, palm muting and pentatonic
  box 1. They end where the Level 1 deck begins ("open chords, power chords, pentatonic box 1",
  `build/sections/s0_intro.js`), with a first jam.
- **Track B · Blues** (12 lessons): the shuffle, the boogie riff, dominant 7 chords, the 12-bar forms,
  the blues scale, licks and call and response, phrasing, major pentatonic and following the changes,
  turnarounds, slow and minor blues, blues tone. It ends with a capstone: rhythm and two choruses of
  solo over a 12-bar.
- **Track R · Rock** (12 lessons) runs a rhythm strand (down-picked 8ths, syncopation, open-chord rock
  strumming, barre chords, 16ths and gallops, drop D) and a lead strand (open-position E minor
  pentatonic riffs, rock licks, box 2 and the natural minor, building a solo, gain and muting). It ends
  with a capstone: an original song with a riff, palm-muted verses, open choruses and a solo.
- **Shared lead technique** (2 lessons) is taken by both tracks: bends and vibrato (T01), and
  hammer-ons, pull-offs and slides (T02). Each has blues and rock examples.

41 lessons in all. A lesson takes 20–40 minutes the first time. After that, its skills come back in
the Daily session as short review items until they stick.

### How far it goes, measured against an exam board

We use the RSL Rockschool electric guitar grades as an outside yardstick for each stage, because RSL's
syllabus guide gives exact requirements and tempos ([Guitar Syllabus Guide 2012–2018][rsl-2012], read
in full). RSL has since published new syllabuses (2024); we couldn't read them from here, so the
figures below are the 2012–2018 ones.

| Stage | Roughly RSL | What that grade asks for (technical work) |
|---|---|---|
| End of Foundations | Debut, part of Grade 1 | Debut at 70 bpm: C major scale, A and E minor pentatonic; open A, D, C, G, Am, Em, strummed once; a riff to a backing track. Grade 1 adds two-note power chords, E major, Dm, the A natural minor and G major pentatonic scales. |
| End of Track B or R | Grade 2–3 | Grade 2 at 80 bpm: three-note power chords; C, F, G; Am7, Dm7, Em7; Amaj7, Cmaj7, Dmaj7. Grade 3 at 90 bpm: scales over two octaves in 8th notes (major, natural minor, both pentatonics, **blues**), major and minor arpeggios, major and minor **barre chords**, and **dominant 7ths** (A, C, D, E) strummed then picked. |

Each grade also has ear tests (Debut: is the second of two notes higher or lower; repeat a rhythm on
the low E string at 80 bpm) and, from Grade 1, a 4-bar improvisation over a backing track. The course
has both.

### Where it fits in the app

The course is two new pages, `course.html` (the map) and `lesson.html` (the lesson player), built on
the engines the app already has: the note tracker (`pitch.js`), the onset detector and rhythm grader
(`onset.js`, `rhythm.js`), the technique graders (`technique.js`), the scale shapes (`scales.js`), the
lick generator and call & response (`lickgen.js`, `licks-app.js`), the tuner (`tunerengine.js`,
`tuneguide.js`), the backing band (`band.js`, `songband.js`), and the learner model and spaced review
of the Daily session (`sessiongen.js`). New engine work is small and listed in BUILD-PLAN.md: a chord
checker (did every string of the chord ring, and did the muted ones stay quiet), chord diagrams, ear
tests, and the lesson format and player.

## The research behind it

`CLAUDE.md` asks for the published methods and sources first. Here is what we read, what we took from
each, and how sure we are of it.

### Order of skills: exam boards and established courses

- **RSL Rockschool** ([syllabus guide 2012–2018][rsl-2012], read in full): the order and tempos in the
  table above. We follow its order where it's specific: open chords and the minor pentatonic first
  (Debut), power chords and E major next (Grade 1), 7th chords and three-note power chords (Grade 2),
  barre chords, dominant 7ths and the blues scale last (Grade 3). We also use its ear tests and its
  "riff to a backing track" format.
- **Trinity Rock & Pop** ([Initial][trinity-initial], [Grade 1][trinity-g1]): a candidate plays songs
  to backing tracks, and one of them is a *technical focus* song. At Initial it's built around two
  specific technical skills that run through the song; at Grade 1 it's worth 30 of the 100 marks.
  That's the model for our lesson
  "songs": each piece is built around the lesson's one or two new skills. (Read through search
  summaries only: the pages couldn't be fetched from here.)
- **JustinGuitar Beginner Course** ([course page][justin]): 3 grades, 23 modules and 204 lessons. The
  first module is "A & D Chords: Play Your First Song!", and stage 1 goes D, A, E, then "anchor fingers"
  for easy changes. Its "one-minute changes" drill (count the clean changes between two chords in a
  minute) is the basis of our chord-change step. (Seen through search results only: the site
  refuses automated readers, so we didn't read it directly.)
- **Hal Leonard Blues Guitar Method** (Greg Koch; [publisher's page][hl-blues]): teaches rhythm and
  lead blues "in the style of B.B. King" through chords, scales, licks and styles, with 70+ audio
  tracks. That's the scope of track B. (Publisher's description through search; the contents list
  couldn't be read.)
- **The app's own decks** (`deck-plan.md`, `deck-plan-level2.md`): Level 1 starts after open chords,
  power chords and box 1, so Foundations end exactly there, and the tracks hand over to Level 1 Part 2.
  Level 1's soloing and jamming parts (5 and 6) overlap the tracks; graduates can skim them.

### How people learn motor and music skills

| Finding | Source | What the course does with it |
|---|---|---|
| The top pianists in a practice study fixed errors **at once**, found the **exact spot and cause**, rehearsed it, then put it back in context, and they **varied tempo** systematically. They didn't practise longer. | Duke, Simmons & Cash (2009), *J. Research in Music Education* 56(4), 310–321 (summaries via search; full text not read) | Every graded step finds where mistakes cluster and offers to loop just those beats, slower, then play them in context again. Tempo goes up and down by the tempo ladder the app already has. |
| **Interleaved** practice (switching between pieces) improved clarinettists' pitch accuracy more than **blocked** practice (56.7% more pitches hit after interleaved, 24.8% after blocked), although it feels worse while practising. | [Carter & Grahn (2016)][carter], *Frontiers in Psychology* 7:1251 (10 advanced players; numbers via search) | A brand-new skill is practised blocked in its lesson; review items in the Daily session are interleaved (the session already never repeats a skill and avoids the same family back to back). |
| What works for simple lab tasks doesn't always carry over to **complex** skills, which may need more support early. | [Wulf & Shea (2002)][wulf-shea], *Psychonomic Bulletin & Review* 9(2), 185–211 (abstract) | Don't apply the findings above to beginners at full strength: new skills start blocked and slow, with full feedback. |
| Feedback after **every** attempt can make learners lean on it (the *guidance hypothesis*); less frequent feedback often helps learning. | Salmoni, Schmidt & Walter (1984), *Psychological Bulletin* 95, 355–386 (via later papers) | **Feedback fades.** Note-by-note marks while a skill is new; once it's solid, only a summary after the pass. |
| Novices played a simple keyboard task better with an **external focus** (on the effect of the movement) than an internal one (on the body); experts didn't differ. | Duke, Cash & Allen (2011), *J. Research in Music Education* ([doi:10.1177/0022429410396093][dca]) (via summaries) | Coaching cues talk about the sound and the string, not the body: "let every string ring", "make the chug short", not "curl your fingers". |
| Spaced practice sometimes helps a music skill (fewer errors after a 24-hour gap in one study) and sometimes shows no effect. | Simmons (2011/12), *J. Research in Music Education* (doi:10.1177/0022429411424798); a 2017 *PLOS ONE* piano study found no spacing effect (both via search summaries) | Short daily practice and spaced review are kept (the app already has them), but we don't promise more than the evidence does. |
| **Sound before sight**: hear and understand music before reading it (Gordon's Music Learning Theory, *audiation*). | Gordon's own introduction, [ERIC ED380341][gordon] (via search) | Every new thing is heard first (the app plays it), then shown on the neck and in tab, then played. |
| Most beginners quit: Fender's CEO said 90% of new players give up within a year. | [MusicRadar][fender] reporting Fender (a company statement, no published method: treat as an anecdote) | Music from the first lesson: every lesson ends with a short piece played with the band, never only drills. |

### Grading guitar sounds from a microphone

- **Chords.** Telling which chord and fingering was played from audio is a solved research problem
  for a known set of shapes (Barbancho, Klapuri, Tardón & Barbancho 2012, *IEEE TASLP* 20(3), 915–921:
  330 fingerings, an HMM over a multiple-pitch estimator). We have it easier: the lesson knows which
  chord to expect, as the tuner's "Strum all six" knows which six notes to expect. So the chord
  checker starts from `polytune.js` (one spectrum of the strum, each string's partials looked for where
  they should be, shared harmonics shared out) with the chord's notes in place of the open strings.
- **Which string.** `stringid.js` already tells strings apart by inharmonicity (Barbancho et al.'s
  approach, *IEEE TASLP* 20(6), 2012). It's used for hints only, as now.
- **Strum direction.** Down vs up can be estimated from audio (Barbancho et al., [ISMIR 2014][ismir14];
  a CRNN for strum direction and chords, [ISMIR 2025][strum25]), but it's research-grade. The course
  **shows** the arrows and grades only the timing. A direction grader is a possible later project.
- **Rhythm, bends, vibrato, legato, palm muting, stops**: the app's existing graders, documented in
  `web/README.md`.

### What we couldn't read, and what to check

The cloud session that wrote this plan could fetch the RSL syllabus PDF but not the Trinity or
JustinGuitar pages, the publishers' pages or the full papers. Their claims above come from search
summaries and are marked so. Before any of their numbers appear **in the app**, the agent that uses
them reads the original and corrects this file. That's a line in the definition of done (BUILD-PLAN.md).

## Sources

- RSL Rockschool, *Guitar Syllabus Guide 2012–2018* (PDF, read in full): [rsl-2012]
- RSL, new Rockschool guitar syllabuses (2024), not read: <https://www.rslawards.com/new-rockschool-guitar-bass-drums-syllabuses-out-now/>
- Trinity College London, Rock & Pop guitar, Initial and Grade 1: [trinity-initial], [trinity-g1]
- JustinGuitar, Beginner Guitar Course: [justin]
- Hal Leonard Guitar Method: Blues Guitar (Greg Koch): [hl-blues]
- Duke, R. A., Simmons, A. L., & Cash, C. D. (2009). It's not how much; it's how: Characteristics of practice behavior and retention of performance skills. *Journal of Research in Music Education*, 56(4), 310–321.
- Carter, C. E., & Grahn, J. A. (2016). Optimizing music learning: Exploring how blocked and interleaved practice schedules affect advanced performance. *Frontiers in Psychology*, 7, 1251: [carter]
- Wulf, G., & Shea, C. H. (2002). Principles derived from the study of simple skills do not generalize to complex skill learning. *Psychonomic Bulletin & Review*, 9(2), 185–211: [wulf-shea]
- Salmoni, A. W., Schmidt, R. A., & Walter, C. B. (1984). Knowledge of results and motor learning: A review and critical reappraisal. *Psychological Bulletin*, 95, 355–386.
- Duke, R. A., Cash, C. D., & Allen, S. E. (2011). Focus of attention affects performance of motor skills in music. *Journal of Research in Music Education*: [dca]
- Simmons, A. L. Distributed practice and procedural memory consolidation in musicians' skill learning. *Journal of Research in Music Education*, doi:10.1177/0022429411424798.
- Gordon, E. E., Music Learning Theory (introduction): [gordon]
- Barbancho, A. M., Klapuri, A., Tardón, L. J., & Barbancho, I. (2012). Automatic transcription of guitar chords and fingering from audio. *IEEE Transactions on Audio, Speech, and Language Processing*, 20(3), 915–921.
- Barbancho, I., Tardón, L. J., Sammartino, S., & Barbancho, A. M. (2012). Inharmonicity-based method for the automatic generation of guitar tablature. *IEEE TASLP*, 20(6), 1857–1868.
- Barbancho et al. (2014), stroke direction from audio, ISMIR: [ismir14]
- Joint transcription of acoustic guitar strumming directions and chords (ISMIR 2025): [strum25]
- Fender's retention figure, as reported: [fender]

[rsl-2012]: https://cloud.rslawards.com/file/download/rockschoolguitar2012syllabusnew.pdf
[trinity-initial]: https://sogtrinityrock.trinitycollege.co.uk/instruments/guitar/initial
[trinity-g1]: https://sogtrinityrock.trinitycollege.co.uk/instruments/guitar/grade1
[justin]: https://justinguitar.com/begin
[hl-blues]: https://www.halleonard.com/product/697326/hal-leonard-guitar-method-blues-guitar
[carter]: https://www.frontiersin.org/articles/10.3389/fpsyg.2016.01251/full
[wulf-shea]: https://doi.org/10.3758/BF03196276
[dca]: https://journals.sagepub.com/doi/10.1177/0022429410396093
[gordon]: https://files.eric.ed.gov/fulltext/ED380341.pdf
[ismir14]: https://archives.ismir.net/ismir2014/paper/000130.pdf
[strum25]: https://arxiv.org/abs/2508.07973
[fender]: https://www.musicradar.com/news/90-of-beginner-guitar-players-give-up-within-a-year-says-fender
