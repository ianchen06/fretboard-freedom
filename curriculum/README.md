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
in full). RSL published new guitar books in 2024 with new pieces, but its announcement says
"The current technical exercises, supporting and unseen tests structure (as found in the 2018-2024
syllabus) will remain in place" ([RSL, 1 September 2024][rsl-2024], read). RSL's
[electric guitar syllabus page][rsl-electric] (read 4 December 2026) lists the technical work for each
grade. For Debut to Grade 3 it matches the 2012–2018 guide in every scale, chord and tempo except one:
Grade 3 scales are now "two octaves in quarter notes", where the 2012–2018 guide said eighth notes.
The table uses the current page.

| Stage | Roughly RSL | What that grade asks for (technical work) |
|---|---|---|
| End of Foundations | Debut, part of Grade 1 | Debut at 70 bpm: C major scale, A and E minor pentatonic; open A, D, C, G, Am, Em, strummed once; a riff to a backing track. Grade 1, also at 70 bpm, adds two-note power chords "in a continuous sequence", E major, Dm, the A natural minor and G major pentatonic scales. |
| End of Track B or R | Grade 2–3 | Grade 2 at 80 bpm: scales (C and G major, A and E natural minor, C and G major and minor pentatonic); three-note power chords; C, F, G; Am7, Dm7, Em7; Amaj7, Cmaj7, Dmaj7. Grade 3 at 90 bpm: scales over two octaves in quarter notes (G, A and B major, natural minor, both pentatonics and **blues**), major and minor arpeggios over one octave in quarter notes, major and minor **barre chords** "in a continuous sequence", and **dominant 7ths** (A, C, D, E) "strummed once and then picked (arpeggiated)". |

The 2024 grade books also name the techniques their pieces teach ("What you'll learn at…" on RSL's
product pages for [Debut][rsl-debut], [Grade 1][rsl-g1], [Grade 2][rsl-g2] and [Grade 3][rsl-g3]):
Debut "Chords, power chords, string crossing and rests"; Grade 1 "Doublestops, staccato notes, accents
and slides"; Grade 2 "Arpeggiated chords, palm muting, alternate picking, pull-offs, shuffle feel";
Grade 3 "Open-string pedal tones, bends, pre-bends, cross picking". So power chords now appear in the
Debut pieces, though the technical work still leaves them to Grade 1.

Each grade also has two ear tests. At Debut, Melodic Recall plays "two half notes one after the other"
at 85 bpm, and the candidate says whether the second is higher or lower. Rhythmic Recall plays "a
two-bar rhythm … on the lowest-sounding E string" at 80 bpm for the candidate to play back. From
Grade 1 the candidate chooses either sight reading or a 4-bar Improvisation & Interpretation test, a
lead or rhythm line over a backing track (Grade 1: C major or A minor, 70–80 bpm). The course has both.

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

- **RSL Rockschool** ([syllabus guide 2012–2018][rsl-2012], read in full; the 2024 pages, read): the
  order and tempos in the table above. We follow its order where it's specific: open chords and the
  minor pentatonic first (Debut), power chords and E major next (Grade 1), 7th chords and three-note
  power chords (Grade 2), barre chords, dominant 7ths and the blues scale last (Grade 3). We also use
  its ear tests and its "riff to a backing track" format.
- **Trinity Rock & Pop** ([Guitar syllabus, graded exams from 2018][trinity-syllabus], 63-page PDF,
  read; [guitar song list][trinity-songs], read): a candidate plays three songs to Trinity backing
  tracks, and song 3 must be a *technical focus* song: "These songs are designed to develop technical
  skills, and each song has two technical elements identified." It's the same at every grade from
  Initial up. Song 3 is worth 30 of the 100 marks, songs 1 and 2 are worth 25 each, and the last 20 go
  to session skills (face-to-face) or overall performance (digital). Of song 3's 30 marks, 12 are for
  technical control, against 8 of 25 for the other songs: "higher marks are awarded under technical
  control to reflect the two areas of technical focus". Each grade's songbook has "eight songs
  (including three technical focus songs)". The technical focus songs are, at Initial, *20th Century
  Boy*, *Hole In My Shoe* and *Where Did You Sleep Last Night*; at Grade 1, *I Can't Explain*, *Jerk It
  Out* and *Sixteen Saltines*; at Grade 2, *Brass in Pocket*, *Ex's & Oh's* and *Twist And Shout*; at
  Grade 3, *Don't Wanna Fight*, *Love is a Losing Game* and *You Shook Me All Night Long*. That's the
  model for our lesson "songs": each piece is built around the lesson's one or two new skills.
  Trinity Rock & Pop has no separate scales or chords section. What a grade expects shows in its
  guidelines for own-choice songs and in the session skills tests:
  - Tempos for own-choice songs: Initial 60–130 bpm, Grade 1 60–160, Grade 2 50–160, Grade 3 "Full
    range of tempos, tempo changes within songs".
  - Chords: Initial "Simple keys and chords, two-note power chords". Grade 3 introduces "three-note
    power chords, half/partial barre chords, occasional use of full barre chords".
  - Techniques: Grade 1 "Staccato, accents, pause on last note". Grade 2 "RH damp, palm mute, ring,
    slides, occasional use of hammer-on and pull-off, optional distortion/overdrive/crunch". Grade 3
    "Fingerstyle, quartertone, semitone and tone bends, vibrato, distortion/overdrive/crunch, crossed
    noteheads, hammer-on/pull-off".
  - Improvisation in the songs: none until Grade 3, which has "Basic cont. sim. rhythmic
    improvisation on a chord sequence".
  - Playback test keys: Initial D major and E minor, "within first position, no chords"; Grade 1 G
    major and A minor; Grade 2 C major and D minor; Grade 3 F major and B minor, adding the blues
    scale, 2-note chords, second position, hammer-ons and pull-offs.

  Trinity's online pages for each grade ([Initial][trinity-initial], [Grade 1][trinity-g1],
  [Grade 2][trinity-g2], [Grade 3][trinity-g3]) were down on 4 December 2026 (Cloudflare error 522,
  meaning Trinity's own server didn't answer, from this session and from a second network), and the
  Wayback Machine has no copy. So we haven't read the two technical elements named for each song.
- **JustinGuitar Beginner Course** ([course page][justin] and [lesson map][justin-map], read): 3 grades,
  23 modules (numbered 0–22) and 204 lessons (75 + 68 + 61, by the grade pages' own counts). Module 0
  is "Before You Begin: Guitar Basics" (tuning, reading chord boxes, holding a pick). Module 1 is
  "A & D Chords: Play Your First Song!", and its lessons run "How To Play The D Chord" ("the first grip
  we learn in the Beginner Guitar Course"), then the A chord, "How To Use Anchor Fingers" and the
  "One Minute Changes Exercise". The chords then come in this order: E in Module 2 (with "E Chord
  Anchors & Tricks" and the Peter Gunn riff), Am and Em in Module 3, Dm in 4, C in 5 and G in 6.
  Module 7 consolidates "eight chords".
  The [one-minute changes lesson][justin-omc] says: "Pick two chords and see how many times you can
  switch back and forth between them in one minute. … Your goal is to reach around 60 chord changes
  per minute", and "Before you move on to the next lesson, try to get up to 30 chord changes per minute
  between D and A chords". It's about speed, not cleanness: "if the chords sound a bit wonky as you go
  through this exercise, don't worry. Our focus here is on getting the fingers into the basic chord
  shapes fast and on time." Accuracy has its own exercise, "Chord Perfect Practice". The drill is the
  basis of our chord-change step, which counts only clean changes: that's our own, stricter choice.
  Blues and rock come in Grade 2, which the lesson map says gives "a taste of fingerstyle, Blues and
  Rock Power Chords":
  - Module 12, "Rock Power Chords & Techniques for Beginners": power chords (root 5 and root 6
    shapes), the A minor pentatonic, palm muting, distortion, the *Enter Sandman* riff, writing riffs.
  - Module 13, "Blues Guitar & Easy Improvisation": open 7th chords, shuffle grooves and strumming,
    "The 3 most important 12 Bar Blues Progressions", a beginner blues solo on the A minor pentatonic,
    easy blues improvisation, the 12-bar shuffle riff.

  The first scale is earlier, the open E minor pentatonic in Module 8. Grade 3 has Module 18, "Blues,
  Chips & Open Tuning" (minor pentatonic legato, "Solo Blues"), and ends with easy barre chords in
  Module 22.
- **Hal Leonard Blues Guitar Method** (Greg Koch; [publisher's page][hl-blues], read, with its sample
  pages including the contents page): 48 pages and 20 songs. The cover calls it a "Supplement to Any
  Guitar Method", so it assumes the basics. It teaches "the basics of rhythm and lead blues guitar in
  the style of B.B. King, Stevie Ray Vaughan, Buddy Guy, Eric Clapton, Muddy Waters, and many others",
  with "over 70 tracks" of audio (the contents number them 1–75). The contents, in order:
  - The 12-bar blues, the shuffle rhythm, the blues scale and blues phrasing (pp. 5–11).
  - String bending, the double stop, the slide, the major pentatonic, the pull-off and vibrato
    (pp. 12–17).
  - Open-position shuffle patterns, the extended blues scale, the hammer-on, harmonized shuffle
    patterns, boogie patterns and movable patterns (pp. 18–26).
  - Extended chords and movable seventh chords (pp. 26–29).
  - The styles of Howlin' Wolf, B.B. King, Albert King, T-Bone Walker and Freddie King (pp. 30–37).
  - Repeating riff blues and minor blues (pp. 38–40).
  - "Putting It All Together": medium shuffle, funky, slow minor, rhumba, slow shuffle, slow
    blues/jazz and swing blues (pp. 41–47).

  That's the scope of track B. Page 5 (a sample page) sets out the 12-bar in G as G7, C7 and D7 and
  explains dominant seventh chords. The blues scale comes on p. 8 and string bending on p. 12, but
  movable seventh-chord shapes not until p. 28.
- **The app's own decks** (`deck-plan.md`, `deck-plan-level2.md`): Level 1 starts after open chords,
  power chords and box 1, so Foundations end exactly there, and the tracks hand over to Level 1 Part 2.
  Level 1's soloing and jamming parts (5 and 6) overlap the tracks; graduates can skim them.

### How people learn motor and music skills

| Finding | Source | What the course does with it |
|---|---|---|
| How well pianists played a passage the next day didn't depend on how long they practised. It depended on how they practised. The abstract reports 17 graduate and advanced-undergraduate piano majors on a three-measure Shostakovich passage. There was "no significant relationship" between their next-day ranking and "practice time, number of total practice trials, and number of complete practice trials". There were significant relationships with the share of all trials played correctly (*r* = −.51), the share of complete trials played correctly (*r* = −.71) and the number of trials played wrong (*r* = .48). (Rank 1 is best, hence the signs.) Summaries of the full text say the best pianists fixed errors **at once**, found the **exact spot and cause**, rehearsed it, put it back in context and **varied tempo**. That part is not checked. | [Duke, Simmons & Cash (2009)][dsc], *J. Research in Music Education* 56(4), 310–321 (abstract read, from the publisher's record at Crossref; full text not read: SAGE, paywalled) | Every graded step finds where mistakes cluster and offers to loop just those beats, slower, then play them in context again. Tempo goes up and down by the tempo ladder the app already has. |
| **Interleaved** practice may beat **blocked** practice for music, but the evidence is weak. Ten advanced clarinettists practised one concerto exposition and one technical study blocked (12 minutes each) and another pair interleaved (3-minute turns, 12 minutes each). Three professional clarinettists rated recordings from sight-reading, the end of practice and the next day. "Results varied across raters." One rater rated interleaved technical work better (sight-reading to next day, *p* = 0.07, marginal; end of practice to next day, *p* = 0.02). Another rated interleaved concertos better (*p* = 0.02). Averaged over raters, interleaved was "always superior … but not enough to reach significance". Six of ten found interleaved more useful, yet six preferred blocked: interleaving "decreases feelings of fluency during practice". The paper's 56.7% vs 24.8% figures are not about clarinettists. They come from a baseball study it cites (Hall, Domingues & Cavazos 1994): extra pitches hit by interleaved vs blocked batting practice. | [Carter & Grahn (2016)][carter], *Frontiers in Psychology* 7:1251 (read in full) | A brand-new skill is practised blocked in its lesson; review items in the Daily session are interleaved (the session already never repeats a skill and avoids the same family back to back). |
| What works for simple lab tasks doesn't always carry over to **complex** skills, which may need more support early. | [Wulf & Shea (2002)][wulf-shea], *Psychonomic Bulletin & Review* 9(2), 185–211 (abstract) | Don't apply the findings above to beginners at full strength: new skills start blocked and slow, with full feedback. |
| Feedback after **every** attempt can make learners lean on it (the *guidance hypothesis*); less frequent feedback often helps learning. | Salmoni, Schmidt & Walter (1984), *Psychological Bulletin* 95, 355–386 (via later papers) | **Feedback fades.** Note-by-note marks while a skill is new; once it's solid, only a summary after the pass. |
| An **external focus** (on the effect of the movement) beat an internal one (on the body). Sixteen music majors played a brief keyboard passage four times, focusing on their fingers, the piano keys, the piano hammers or the sound produced. "Performance was most accurate and generalizable when participants focused on the effects their movements produced rather than on the movements themselves, and … the more distal the focus of attention, the more accurate the motor control." (An earlier version of this row said novices benefited and experts didn't differ. The abstract doesn't say that, and we couldn't check the full text.) | [Duke, Cash & Allen (2011)][dca], *J. Research in Music Education* 59(1), 44–55 (abstract read, as copied by OpenAlex; SAGE's own page blocks automated browsers and the full text is paywalled) | Coaching cues talk about the sound and the string, not the body: "let every string ring", "make the chug short", not "curl your fingers". |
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

The cloud session that wrote this plan could fetch the RSL syllabus PDF but not the other sources. A
later session (4 December 2026) read the rest with curl and a headless Chromium:
- the RSL 2024 pages;
- Trinity's guitar syllabus PDF and song list;
- the JustinGuitar course, lesson map, module and lesson pages;
- the Hal Leonard page and its sample pages;
- Carter & Grahn in full;
- the abstracts of the two Duke papers.

It corrected the claims above against them. Still not read:
- **Trinity's per-grade guitar pages.** They were down: error 522 from two networks, and no archived
  copy. So the two technical elements named for each technical focus song are unknown.
- **The full texts of Duke, Simmons & Cash (2009) and Duke, Cash & Allen (2011).** They're paywalled
  at SAGE, which also blocks automated browsers, and the session had no library access.
- **Simmons and Gordon.** They are still known only from search summaries, as marked.

Before any of their numbers appear **in the app**, the agent that uses them reads the original and
corrects this file. That's a line in the definition of done (BUILD-PLAN.md).

## Sources

- RSL Rockschool, *Guitar Syllabus Guide 2012–2018* (PDF, read in full): [rsl-2012]
- RSL, "Rockschool Guitar, Bass, and Drums Syllabuses are Out Now!" (1 September 2024), read: [rsl-2024]
- RSL, Learn Electric Guitar (syllabus page: technical exercises, supporting tests and exam structure per grade), read 4 December 2026: [rsl-electric]
- RSL, Electric Guitar Debut, Grade 1, Grade 2 and Grade 3 (2024 books, product pages), read: [rsl-debut], [rsl-g1], [rsl-g2], [rsl-g3]
- Trinity College London, *Rock & Pop Guitar Syllabus: qualification specifications for graded exams from 2018* (PDF, 63 pages), read: [trinity-syllabus]
- Trinity College London, Guitar song list, read: [trinity-songs]
- Trinity College London, Rock & Pop guitar, Initial to Grade 3 pages, not read (site down, error 522, 4 December 2026): [trinity-initial], [trinity-g1], [trinity-g2], [trinity-g3]
- JustinGuitar, Beginner Guitar Course (Grades 1–3 pages), lesson map, the Module 1, 2, 12 and 13 pages and the One Minute Changes lesson, read: [justin], [justin-map], [justin-omc]
- Hal Leonard Guitar Method: Blues Guitar (Greg Koch), publisher's page and sample pages (cover, contents, pp. 5 and 16), read: [hl-blues]
- Duke, R. A., Simmons, A. L., & Cash, C. D. (2009). It's not how much; it's how: Characteristics of practice behavior and retention of performance skills. *Journal of Research in Music Education*, 56(4), 310–321. Abstract read: [dsc]
- Carter, C. E., & Grahn, J. A. (2016). Optimizing music learning: Exploring how blocked and interleaved practice schedules affect advanced performance. *Frontiers in Psychology*, 7, 1251. Read in full: [carter]
- Hall, K. G., Domingues, D. A., & Cavazos, R. R. (1994). Contextual interference effects with skilled baseball players. *Perceptual and Motor Skills*, 78(3), 835–841 (cited by Carter & Grahn for the 56.7% / 24.8% figures; not read).
- Wulf, G., & Shea, C. H. (2002). Principles derived from the study of simple skills do not generalize to complex skill learning. *Psychonomic Bulletin & Review*, 9(2), 185–211: [wulf-shea]
- Salmoni, A. W., Schmidt, R. A., & Walter, C. B. (1984). Knowledge of results and motor learning: A review and critical reappraisal. *Psychological Bulletin*, 95, 355–386.
- Duke, R. A., Cash, C. D., & Allen, S. E. (2011). Focus of attention affects performance of motor skills in music. *Journal of Research in Music Education*, 59(1), 44–55. Abstract read: [dca]
- Simmons, A. L. Distributed practice and procedural memory consolidation in musicians' skill learning. *Journal of Research in Music Education*, doi:10.1177/0022429411424798.
- Gordon, E. E., Music Learning Theory (introduction): [gordon]
- Barbancho, A. M., Klapuri, A., Tardón, L. J., & Barbancho, I. (2012). Automatic transcription of guitar chords and fingering from audio. *IEEE Transactions on Audio, Speech, and Language Processing*, 20(3), 915–921.
- Barbancho, I., Tardón, L. J., Sammartino, S., & Barbancho, A. M. (2012). Inharmonicity-based method for the automatic generation of guitar tablature. *IEEE TASLP*, 20(6), 1857–1868.
- Barbancho et al. (2014), stroke direction from audio, ISMIR: [ismir14]
- Joint transcription of acoustic guitar strumming directions and chords (ISMIR 2025): [strum25]
- Fender's retention figure, as reported: [fender]

[rsl-2012]: https://cloud.rslawards.com/file/download/rockschoolguitar2012syllabusnew.pdf
[rsl-2024]: https://www.rslawards.com/new-rockschool-guitar-bass-drums-syllabuses-out-now/
[rsl-electric]: https://rslawards.com/learn-guitar/learn-electric-guitar/
[rsl-debut]: https://www.rslawards.com/products/electric-guitar-debut-2024/
[rsl-g1]: https://www.rslawards.com/products/electric-guitar-grade-1-2024/
[rsl-g2]: https://www.rslawards.com/products/electric-guitar-grade-2-2024/
[rsl-g3]: https://www.rslawards.com/products/electric-guitar-grade-3-2024/
[trinity-syllabus]: https://www.trinitycollege.com/resource?id=7899
[trinity-songs]: https://store.trinitycollege.com/pages/guitar-song-list
[trinity-initial]: https://sogtrinityrock.trinitycollege.co.uk/instruments/guitar/initial
[trinity-g1]: https://sogtrinityrock.trinitycollege.co.uk/instruments/guitar/grade1
[trinity-g2]: https://sogtrinityrock.trinitycollege.co.uk/instruments/guitar/grade2
[trinity-g3]: https://sogtrinityrock.trinitycollege.co.uk/instruments/guitar/grade3
[justin]: https://justinguitar.com/begin
[justin-map]: https://justinguitar.com/site-map-and-lesson-structure
[justin-omc]: https://www.justinguitar.com/guitar-lessons/one-minute-changes-exercise-b1-110
[hl-blues]: https://www.halleonard.com/product/697326/hal-leonard-guitar-method-blues-guitar
[dsc]: https://doi.org/10.1177/0022429408328851
[carter]: https://www.frontiersin.org/articles/10.3389/fpsyg.2016.01251/full
[wulf-shea]: https://doi.org/10.3758/BF03196276
[dca]: https://journals.sagepub.com/doi/10.1177/0022429410396093
[gordon]: https://files.eric.ed.gov/fulltext/ED380341.pdf
[ismir14]: https://archives.ismir.net/ismir2014/paper/000130.pdf
[strum25]: https://arxiv.org/abs/2508.07973
[fender]: https://www.musicradar.com/news/90-of-beginner-guitar-players-give-up-within-a-year-says-fender
