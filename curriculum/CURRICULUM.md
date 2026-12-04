# Beginner course · Curriculum

From never having held a guitar to playing blues (track B) or rock rhythm and lead (track R). The
research behind the order and the design is in [README.md](README.md); how to build it is in
[BUILD-PLAN.md](BUILD-PLAN.md).

Each lesson below is a **card**: the spec an agent builds that lesson from. Change the card first if
the lesson needs to change.

## Conventions used on every card

**Who it's for.** An adult or teen with an electric guitar and either an amp or an audio interface
(a phone or tablet mic also works; the tuner hears an unplugged electric). No music reading. Right- and
left-handed players (the diagrams can be mirrored).

**Keys.** A and E for blues and rock, as in the decks. Open chords where they are.

**Colours.** As in the decks: root red, 3rd amber, 5th blue, 7th purple, blue note teal, other notes gray.

**Lesson flow.** Every lesson follows *hear it → see it → play it → use it in music*:

1. `explain` / `listen`: the app plays it (synthesized: no audio files), with the neck, chord box or tab.
2. Guided steps: one new thing at a time, slow, with full feedback.
3. A **piece**: a short original tune with the band, built around the lesson's new skill (the
   Trinity "technical focus" idea). No lesson ends on a drill.
4. **Pass**: the steps marked *gate* must pass to unlock the lessons that need this one.
5. **Review**: the lesson's skills go to the Daily session as short review items (spaced, interleaved).

**Step types** (the engine for each is in BUILD-PLAN.md): `explain`, `listen`, `quiz`, `tune`, `note`,
`sequence` (notes or riffs in time), `chord` (one strummed chord, string by string), `changes` (chord
changes in a minute), `strum` (a rhythm pattern, with or without chords), `technique` (bends, vibrato,
legato, palm mute, stops), `ear`, `callresponse`, `improv` (play under a rule over a backing), `piece`
(a graded play-along), `dynamics` (soft vs hard level).

**Pass marks.** Lessons name a level; the numbers live in one place in the engine.

| Name | Meaning | Where the numbers come from |
|---|---|---|
| clean pass (notes) | ≥ 90% of the notes, timing within ±60 ms | the app's sequence grading (`web/README.md`, Daily session) |
| rhythm `beginner` | hits ≥ 90%, average offset within ±35 ms, spread ≤ 35 ms, ≤ 1 extra | **our starting values**, to tune with real beginners (BUILD-PLAN, human task H2) |
| rhythm `steady` | hits ≥ 95%, average offset within ±30 ms, spread ≤ 30 ms, ≤ 1 extra | our starting values |
| rhythm `clean` | hits ≥ 95%, ±20 ms, spread ≤ 20 ms, ≤ 1 extra | the app's `Rhythm.CLEAN` |
| clean strum (chord) | every string that should sound is heard, in tune within the chord checker's tolerance; every muted string stays quiet | set by the chord checker's measurements (BUILD-PLAN E3) |
| piece pass | ≥ 90% of the graded events (notes, strums) at the gate tempo, in the lesson's rhythm window | |
| ×2 | two passes in a row | |

Foundations grade rhythm at `beginner`, the tracks at `steady`; the Daily session keeps `clean`.

**Tempo.** Each step has a start and a gate tempo (`60 → 70` means start at 60, pass at 70). The tempo
ladder moves you between them. Gate tempos follow the RSL yardstick: 70 bpm by the end of Foundations
(Debut), 80–90 by the end of a track (Grades 2–3).

**Card fields.** *Needs*: lessons that must be passed first. *Skills*: learner-model ids that go to
review. *Reuses*: existing modules. *New*: engine work the card depends on. *Cues*: coaching lines
(external focus: talk about the sound, not the body). *Yardstick*: the matching exam-board requirement.

---

## Foundations · F01–F15

From zero to a first jam: open chords, power chords and pentatonic box 1, which is where the
Level 1 deck starts.

### F01 · Your guitar, your amp and the app
**Needs** none · **Time** 20 min · **Skills** none (setup)

**You'll be able to** name the parts you touch; plug in and set a clean practice sound at a safe
volume; hold the guitar (sitting, and with a strap) and the pick; get the app to hear you.

**Steps**
1. `explain` The parts: headstock, tuners, nut, frets, fret markers, neck, body, pickups, pickup
   selector, volume and tone knobs, bridge, output jack. Figure: a labelled electric guitar (new SVG,
   original drawing).
2. `quiz` Tap the part the app names (6 items).
3. `explain` Plugging in: guitar volume up, amp volume down first, clean channel, gain low; or an
   interface with headphones. Why headphones help the app: the band stays out of the mic.
4. `explain` with the Hearing card that every practice page has: choose the input, then Auto-set the sensitivity.
5. `explain` Holding the guitar and the pick (thumb flat on the pick, a few millimetres of tip
   showing). A self-check list, not graded.
6. `note` Pluck any open string, four times. The app shows each note it heard. *Gate.*

**Pass** The app heard 4 plucks on at least 2 different open strings.
**Reuses** `micpanel.js`, `audio.js`, `pitch.js` (NoteTracker). **New** guitar-parts figure.
**Cues** "Pluck so the string rings until it fades on its own." "If the meter barely moves, move the phone closer to the strings or turn the amp up a little."

### F02 · Tuning and the six strings
**Needs** F01 · **Time** 20 min · **Skills** `ear:higherLower`, `strings:names`

**You'll be able to** name the open strings (E A D G B E, low to high) and their numbers (6 = low E);
tune all six with the tuner; tell whether a note is higher or lower than another.

**Steps**
1. `explain` String names and numbers, with a memory line ("Eddie Ate Dynamite, Good Bye Eddie").
2. `quiz` Name the highlighted string (6 items).
3. `tune` The tuner in guided mode, low E to high e, until all six have a ✓. *Gate.*
4. `ear` Higher or lower: two half notes at 85 bpm, heard twice (RSL Debut melodic recall), 5 items. *Gate: 4 of 5.*
5. `note` The app names a string; play it open (6 items, any order).

**Pass** All six strings tuned; ear test 4/5.
**Reuses** `tunerengine.js`, `tuneguide.js`, the Tuner page's gauge. **New** `eartest.js` (E4).
**Review** A tune-up check opens every lesson after this one.
**Yardstick** RSL Debut ear test (higher/lower); RSL Grade 2 asks for the names of all open strings.

### F03 · Tab, beats and your first notes
**Needs** F02 · **Time** 25 min · **Skills** `read:tab`, `rhythm:quarters`, `ear:rhythmRecall`

**You'll be able to** read tab (six lines, high e on top, numbers are frets, 0 is open); count
"1 2 3 4" with the click; pick open strings in time with downstrokes.

**Steps**
1. `explain` Tab, with the app's tab component (`seqtab.js`): a 4-bar open-string tune.
2. `quiz` Which string and fret? (5 tab items.)
3. `strum` Quarter notes on one muted or open string with the click, `quarters` pattern, 60 bpm, `beginner`.
4. `listen` → `sequence` An original open-string tune (low E, A, D strings), quarter notes,
   `50 → 60`, clean ×2. *Gate.*
5. `ear` Rhythm recall: hear one bar on the low E (quarters and halves), play it back (graded by the
   rhythm grader), 4 items, 70 → 80 bpm. *Gate: 3 of 4.*
6. `piece` The open-string tune with drums and bass, 60 bpm.

**Pass** Step 4 clean ×2 at 60; ear 3/4; piece pass.
**Reuses** `seqtab.js`, `rhythm.js` + `rhythmplay.js`, the Daily session's sequence grading, `band.js` drums.
**Cues** "Count out loud with the click." "Pick so each note starts exactly on the click."
**Yardstick** RSL Debut rhythmic recall (low E string, 80 bpm).

### F04 · Fretting notes: one finger per fret
**Needs** F03 · **Time** 25 min · **Skills** `chromatic`, `fret:clean`

**You'll be able to** fret a clean note (fingertip just behind the fret, thumb behind the neck); use
one finger per fret; play the 1-2-3-4 finger exercise across the strings.

**Steps**
1. `explain` Where to press and how hard: press near the fret until the note rings, ease off until it
   buzzes, then press just enough again.
2. `note` Fretted notes on the high e and B strings around the 5th fret (where the frets are closer
   than at the nut), 6 items; the app checks the pitch, and the clarity if the chord checker can tell
   (see New).
3. `sequence` Chromatic 5-6-7-8 on each string, low E to high e and back: quarters `50 → 60`, then 8ths at 60. *Gate: clean ×2 at 60 (quarters).*
4. `piece` An original one-string melody on the B and high e strings over a slow backing, 60 bpm.

**Pass** Step 3 gate; piece pass.
**Reuses** the sequence grading; `stringid.js` string hints; the session's `chromatic` skill.
**New** a "clean or buzzing" judgement for one note, if E3 finds it reliable; otherwise grade pitch only.
**Cues** "Make each note ring as long as the open string does." "Let the buzz tell you to move closer to the fret."

### F05 · Your first riff
**Needs** F04 · **Time** 25 min · **Skills** `riff:F05`

**You'll be able to** play a single-note riff on the low E and A strings with downstrokes, mixing open
and fretted notes; keep it going over a drum beat; stop with the band.

**Steps**
1. `listen` The riff with the band (original, 2 bars, quarters and 8ths, frets 0–5, rule-checked by `lickgen.check`).
2. `sequence` Bar 1 alone, bar 2 alone, then both, `50 → 70`. The error loop shows here for the first time: where mistakes cluster, the app loops those beats slower, then puts them back.
3. `piece` 8 bars of the riff with drums and bass, then stop on beat 1 with the band, 70 bpm. *Gate.*

**Pass** Piece pass at 70.
**Reuses** `lickgen.js` (parse, check), `seqtab.js`, `band.js`.
**Yardstick** RSL Debut: a riff played to a backing track at 70 bpm.

### F06 · First chords: E minor and A minor
**Needs** F04 · **Time** 25 min · **Skills** `chord:Em`, `chord:Am`, `strum:quarters`

**You'll be able to** read a chord box; fret Em (022000) and Am (x02210) so every string rings; strum
them in time.

**Steps**
1. `explain` Chord boxes: strings up and down, frets across, ○ open, × don't play, finger numbers.
2. `chord` Em: three clean strums in a row. The app shows each string: rang ✓, quiet ✗ (a finger is
   touching it), out of tune (pressed too hard or a fret off). *Gate.*
3. `chord` Am: the same. *Gate.*
4. `listen` → `strum` Em for a bar, Am for a bar, quarter-note downstrums, `50 → 60`, `beginner`.
5. `piece` An original 8-bar Em–Am piece with the band, 60 bpm.

**Pass** Both chords clean; piece pass.
**Reuses** `rhythm.js` grader. **New** `chordshapes.js`, `chordcheck.js`, `chordbox.js` (E3).
**Cues** "Every string you strum should ring: strum once and listen string by string." "Start Am from the 5th string, not the 6th."
**Yardstick** RSL Debut: open Am and Em, strummed once.

### F07 · Strumming: a steady hand, down and up
**Needs** F06 · **Time** 25 min · **Skills** `rhythm:eighths`, `rhythm:pop`

**You'll be able to** strum 8th notes with a hand that never stops (down on the numbers, up on the
"&"); count "1 & 2 &"; play a first strum pattern with missed strokes.

**Steps**
1. `explain` The pendulum: the hand goes down on every number and up on every "&", whether it hits
   the strings or not. Arrows show direction; the app grades timing only (README: strum direction).
2. `strum` Muted-string 8ths, `eighths`, `60 → 70`, `beginner`. *Gate.*
3. `strum` Em and Am in 8ths.
4. `strum` The pop strum D · DU · UDU (`pop`), muted, then on Em–Am, `50 → 60`.
5. `piece` The F06 piece with the 8th-note strum, 70 bpm.

**Pass** Step 2 at 70; piece pass.
**Reuses** `rhythm.js` patterns `eighths` and `pop`, `rhythmplay.js`.
**Cues** "Keep the hand moving like a pendulum, even through the gaps."

### F08 · Chord changes that keep time
**Needs** F07 · **Time** 25 min · **Skills** `chord:E`, `changes:Em-Am`, `changes:Am-E`, `ear:majorMinor`

**You'll be able to** fret E major (022100); change between chords in time; hear major from minor.

**Steps**
1. `chord` E major. *Gate.* `explain` Am and E are the same shape on different strings.
2. `changes` One-minute changes: Em ↔ Am, then Am ↔ E. The app counts clean strums of the right chord
   in 60 seconds. *Gate: 30 clean changes in a minute for Am ↔ E.* (30 a minute is a change every two
   beats at 60 bpm, which the piece needs.)
3. `explain` Two tricks: change early (lift on the "&" of 4 and let the open strings ring), and keep
   any finger that stays put (an *anchor*).
4. `ear` Major or minor? (8 items, open chords; RSL Grade 1 asks for this.) *Gate: 6 of 8.*
5. `piece` Am–E–Am–E with a change every bar, then every two beats, 70 bpm.

**Pass** Changes gate; ear 6/8; piece pass.
**Reuses** `onset.js`. **New** the `changes` step (E3: chord checker + counter).
**Cues** "Aim for the next chord's sound on beat 1, even if the last strum before it is open strings."
**Source** The one-minute changes drill comes from JustinGuitar's beginner course (README, read via search only).

### F09 · A, D and E: your first 12-bar
**Needs** F08 · **Time** 30 min · **Skills** `chord:A`, `chord:D`, `changes:A-D`, `changes:D-E`, `changes:A-E`, `form:12bar`

**You'll be able to** play A (x02220) and D (xx0232); play I–IV–V in A; follow the 12-bar blues form,
counting bars.

**Steps**
1. `chord` A, then D. *Gate.*
2. `changes` A ↔ D, D ↔ E, A ↔ E. *Gate: 30 a minute each.*
3. `listen` A 12-bar in A with open chords; the map (I I I I / IV IV I I / V IV I V) lights up bar by bar.
4. `quiz` Where are we? The band plays a 12-bar; tap when the IV chord arrives, then when the V does (3 rounds).
5. `piece` The 12-bar in A, straight 8th-note strum, 70 bpm. *Gate.*

**Pass** Chords, changes, piece.
**Reuses** `scaleneck.js` progression `blues12`, `band.js`. **New** the form-tracking quiz (E4).
**Yardstick** RSL Debut major A and D; Grade 1 adds E. JustinGuitar's course also starts with A, D and E.

### F10 · G and C: the rest of the open-chord family
**Needs** F09 · **Time** 30 min · **Skills** `chord:G`, `chord:C`, `changes:G-C`, `changes:C-D`, `changes:G-D`

**You'll be able to** play G (320003) and C (x32010) and the common progressions G–C–D, Em–C–G–D.

**Steps**
1. `chord` G, then C. *Gate.*
2. `changes` G ↔ C, C ↔ D, G ↔ D. *Gate: 30 a minute each.*
3. `piece` An original verse (G–C–D–G) and chorus (Em–C–G–D) with the pop strum, 70 bpm. *Gate.*

**Pass** Chords, changes, piece.
**Reuses** `songband.js` pop groove.
**Yardstick** RSL Debut major C and G.

### F11 · Power chords
**Needs** F05, F08 · **Time** 25 min · **Skills** `power:6`, `power:5`, `riff:F11`

**You'll be able to** play two-note power chords with the root on the low E and A strings (fingers 1
and 3); keep the other strings quiet; move the shape along the neck.

**Steps**
1. `explain` A power chord is the root and the 5th: no 3rd, so it's neither major nor minor, and it
   stays clear with distortion.
2. `chord` E5 (open), A5 (5th fret), D5 (5th fret, A string): only two strings may sound. *Gate.*
3. `sequence` A riff that moves the shape along the E and A strings, 8ths, `60 → 70`. *Gate: clean ×2 at 70.*
4. `piece` An original power-chord riff with drums and bass, crunch tone, 70 bpm.

**Pass** Steps 2–3; piece pass.
**Reuses** chord checker (dyads), `band.js` rock groove, `lickgen.check` for reach.
**Cues** "Only two strings should sound: let the spare finger flesh rest on the others."
**Yardstick** RSL Grade 1: two-note power chords in a continuous sequence, 70 bpm.

### F12 · Palm muting and the 8th-note chug
**Needs** F11 · **Time** 20 min · **Skills** `tech:palmMute`, `rhythm:rock8`

**You'll be able to** palm-mute the low strings; chug down-picked 8ths; switch between muted and open.

**Steps**
1. `explain` Rest the edge of the picking hand on the strings right where they leave the bridge.
2. `technique` Palm mute vs open (six chugs and two opens, then opens on the off-beats). *Gate.*
3. `strum` `rock8` (all downstrokes) on E5, `70 → 80`, `beginner`.
4. `piece` Verse of muted chugs, chorus of open power chords, 80 bpm. *Gate.*

**Pass** Steps 2 and 4.
**Reuses** `technique.js` palm-mute grader (mutes and opens ≥ 7 dB apart), `rhythm.js` `rock8`.
**Cues** "Make the chug short and tight; then let the chorus ring."

### F13 · The notes on the low strings
**Needs** F11 · **Time** 20 min · **Skills** `notes:string6`, `notes:string5`

**You'll be able to** name the natural notes on the low E (E F G A B C D E at frets 0 1 3 5 7 8 10 12)
and A strings; find a power chord's root by name.

**Steps**
1. `explain` The two strings' maps; no sharp between B–C and E–F.
2. `note` Find any note, natural notes on strings 6 and 5 only (the existing drill), 10 notes. *Gate: median under 3 s.*
3. `sequence` Power chords by name: A5 D5 E5 G5 C5 (the app names them; you find them), 70 bpm.

**Pass** Step 2.
**Reuses** `drill.js` (Find any note), restricted to two strings.
**Yardstick** Level 1 later asks for any note on any string in under 2 s.

### F14 · Minor pentatonic box 1: your first scale
**Needs** F07 · **Time** 25 min · **Skills** `box:minPent:1`, `improv:3notes`

**You'll be able to** play A minor pentatonic box 1 (5th fret) with alternate picking; make up your
first phrases with three notes.

**Steps**
1. `listen` The box, slowly, on the neck in the deck's colours.
2. `sequence` Box 1 up and down: quarters `50 → 60`, then 8ths `60 → 70`, alternate picking. *Gate: 8ths clean ×2 at 70.*
3. `improv` Three notes (A, C, D) over an A drone, 8 bars; then add E and G. *Gate: 80% of notes in the rule.*
4. `piece` An original 8-bar melody from the box over a rock groove, 70 bpm.

**Pass** Steps 2–3.
**Reuses** `scales.js` `position()`, the Scales page's *Learn a shape* and *Play along*, `pad.js` drone, the Daily session's rule-based improvising.
**Yardstick** RSL Debut: A and E minor pentatonic at 70 bpm.

### F15 · Foundations checkpoint: your first jam
**Needs** F09, F10, F12, F13, F14 · **Time** 30 min · **Skills** none new (exit test)

**You'll be able to** play a whole original piece with the band: a riff intro, a strummed open-chord
verse, a palm-muted power-chord chorus, a 4-bar improvised break in box 1, and an ending.

**Steps**
1. `listen` The whole piece.
2. `piece` Section by section, then the whole piece, 70 bpm, `beginner`. *Gate: piece pass; the break ≥ 80% of notes in the scale.*
3. `explain` Choose a track: Blues (B) or Rock (R), or both. The Daily session switches to its beginner
   level, and the Level 1 deck becomes your reference.

**Pass** Step 2.

---

## Shared lead technique · T01–T02

Taken by both tracks. Each has a blues example (A, shuffle) and a rock example (E or A, straight); the
learner's track picks which one comes first.

### T01 · Bends and vibrato: making the guitar sing
**Needs** F15 · **Time** 30 min · **Skills** `tech:bend:half`, `tech:bend:whole`, `tech:bend:release`, `tech:vibrato`

**You'll be able to** bend a half step and a whole step on the G and B strings in tune, with the ring
finger backed by the other two; release a bend; add finger vibrato (narrow, then wide).

**Steps**
1. `explain` The target: play the note two frets up first, then bend until you match it.
2. `technique` Bends: half and whole on the G and B strings in box 1. The app shows cents sharp or flat. *Gate: 4 of 5 within ±25 cents (our starting value).*
3. `technique` Bend and release (up, hold, back down in time).
4. `technique` Vibrato on a held note, narrow then wide, 72 bpm. *Gate: in the grader's bands (narrow 20–60¢, wide 70–160¢, 5–7 a second).*
5. `piece` A 4-bar phrase that lands on a bent note with vibrato, blues or rock version.

**Pass** Steps 2 and 4.
**Reuses** the Daily session's bend grading and `technique.js` vibrato.
**Cues** "Bend until it sounds like the fretted note you just played." "Vibrato: shake the pitch, not the hand."

### T02 · Hammer-ons, pull-offs and slides
**Needs** F15 · **Time** 25 min · **Skills** `tech:legato`, `tech:slide`

**You'll be able to** hammer on and pull off in box 1 evenly; slide into and out of notes.

**Steps**
1. `technique` Legato: one pick a beat, then hammer-on, hammer-on, pull-off in 16ths (the existing exercise). *Gate: legato notes within 6 dB of the picked one.*
2. `sequence` Slides: 7 → 9 on the G string, 5 → 7 on the B; the app checks the start and end notes.
3. `piece` A phrase using all three, blues or rock version.

**Pass** Step 1.
**Reuses** `technique.js` legato. **New** slide grading = start note + end note in time (E2), unless E2 finds the glide reliably.

---

## Track B · Blues · B01–B12

From the shuffle to soloing over a 12-bar, rhythm and lead. Default key A (then E).

### B01 · The shuffle feel
**Needs** F15 · **Time** 25 min · **Skills** `rhythm:triplets`, `rhythm:shuffle`, `ear:swing`

**You'll be able to** hear and play swung 8ths (long-short, from the triplet); count "1-trip-let";
strum a shuffle.

**Steps**
1. `listen` The same phrase straight, then swung.
2. `ear` Straight or swung? 6 items. *Gate: 5 of 6.*
3. `strum` `triplets` at 60, then `shuffle` (muted), `60 → 80`, `steady`. *Gate at 80.*
4. `piece` 12-bar in A with open chords, shuffle strum, 80 bpm.

**Pass** Steps 2–3; piece pass.
**Reuses** `rhythm.js` `triplets`, `shuffle` (swing 2/3), `band.js` shuffle drums.

### B02 · The boogie shuffle riff
**Needs** B01 · **Time** 30 min · **Skills** `riff:boogie`, `form:12bar`

**You'll be able to** play the boogie (root and 5th, then root and 6th, on two strings) on A, D and E,
palm-muted, through a whole 12-bar; then with the ♭7.

**Steps**
1. `listen` The boogie on A (open A string with the D string at frets 2 and 4).
2. `sequence` One bar on A, then D, then E, swung 8ths, `60 → 85`.
3. `sequence` The changes: bars 4–5, 8–9 and 12–1.
4. `piece` The whole 12-bar, palm-muted, with the band, 85 bpm. *Gate.*
5. `sequence` The ♭7 version (root–5–6–♭7–6–5).

**Pass** Step 4.
**Reuses** `band.js` (its rhythm guitar already plays the boogie, so the demo exists).
**New** swung timing in the sequence grader, if it doesn't have it (E2).

### B03 · Dominant 7 chords: the blues sound
**Needs** B01 · **Time** 25 min · **Skills** `chord:A7`, `chord:D7`, `chord:E7`, `chord:B7`, `ear:maj-vs-7`

**You'll be able to** play A7 (x02020), D7 (xx0212), E7 (020100), B7 (x21202); hear why 7 chords sound
bluesy; play a quick-change 12-bar in E.

**Steps**
1. `ear` Major or 7? 6 items. *Gate: 5 of 6.*
2. `chord` Each: strum once, then pick each string in turn (RSL Grade 3 plays dominant 7ths this way). *Gate.*
3. `changes` A7 ↔ D7, E7 ↔ B7. *Gate: 30 a minute.*
4. `piece` 12-bar in E with E7, A7, B7, quick change, shuffle strum, 80 bpm.

**Pass** Steps 1–3; piece pass.
**Yardstick** RSL Grade 3: dominant 7th chords strummed once and then picked.

### B04 · The 12-bar map: quick change, turnaround, intro and ending
**Needs** B02, B03 · **Time** 25 min · **Skills** `form:quickChange`, `form:intro`, `form:ending`

**You'll be able to** play the standard and quick-change 12-bar forms; start "from the V" (bars
9–12 as an intro); end on the I.

**Steps**
1. `explain` The two maps side by side; bar 12 on the V sends you round again.
2. `quiz` Where are we? Tap the first bar of each new chord while the band plays (3 choruses, both forms). *Gate: 80%.*
3. `piece` Intro from the V, two choruses of boogie, ending on the I, quick change, 85 bpm. *Gate.*

**Pass** Steps 2–3.
**Reuses** `scaleneck.js` `blues12` and `quick12`.

### B05 · The blues scale and the blue note
**Needs** B01 · **Time** 25 min · **Skills** `box:blues:1`, `improv:blues`

**You'll be able to** play the A blues scale (box 1 plus the ♭5) in swung 8ths; make up phrases that
end on the root over a 12-bar.

**Steps**
1. `listen` The ♭5 as a passing note: it wants to move.
2. `sequence` Blues scale, box 1, swung 8ths, `70 → 90`. *Gate: clean ×2 at 90.*
3. `improv` Over the 12-bar: three notes, then the whole scale; end each phrase on A. *Gate: 80% in the rule.*
4. `piece` An original 12-bar melody from the scale with the band, 85 bpm.

**Pass** Steps 2–3.
**Yardstick** RSL Grade 3: the blues scale over two octaves in 8th notes at 90 bpm (box 1 in A spans two octaves).

### B06 · Blues licks, double stops and call & response
**Needs** B05, T01, T02 · **Time** 30 min · **Skills** `lick:blues:*`, `callresponse:blues:1`, `chord:doubleStop`

**You'll be able to** play six blues licks (original, in the style of the app's lick library) and
move them between A and E; play double stops on the top strings; answer the band's licks.

**Steps**
1. For each lick: `listen` → `sequence` (`60 → 85`). The six: a root-ending lick, a bend-to-the-root
   lick, the ♭3→3 curl, a triplet descent, a double-stop lick, a lick that sets up the turnaround.
2. `chord` Double stops on the B and high e strings (the chord checker with two strings).
3. `callresponse` Level 1, then 2: the band plays two bars, you play them back (the existing Call &
   response page as a step). *Gate: 8 answers, ≥ 80% matching, at 80 bpm.*

**Pass** Step 3.
**Reuses** `lickgen.js`, `licks-blues.js`, `licks-app.js`, `tab.js`. New licks go through `lickgen.check`.

### B07 · Phrasing: say less, mean more
**Needs** B06 · **Time** 25 min · **Skills** `improv:space`, `improv:qa`

**You'll be able to** leave space; repeat a phrase and vary it; play question and answer.

**Steps**
1. `explain` Space, repetition, question and answer, a motif and its variations.
2. `improv` Rules from the Daily session: a 3-note solo, a one-string solo, a solo where only the rhythm varies. *Gate: 80% in each rule.*
3. `improv` Question and answer (`qa`, 80 bpm). New metric: at least one beat of silence every two bars. *Gate.*
4. `piece` Record a chorus of solo with the Looper and listen back (link out, ungraded).

**Pass** Steps 2–3.
**Reuses** `sessiongen.js` improvising rules and `qa`. **New** the space metric (E2).

### B08 · Major pentatonic and following the changes
**Needs** B07 · **Time** 30 min · **Skills** `box:majPent:1`, `improv:land3rd`

**You'll be able to** play A major pentatonic (the minor box moved 3 frets down); mix major and minor;
land on each chord's 3rd: C♯ over A7, F♯ over D7, G♯ over E7.

**Steps**
1. `sequence` Major pentatonic box, `70 → 90`. *Gate: clean ×2 at 90.*
2. `explain` Major over the I, minor everywhere; the ♭3 → 3 curl joins them.
3. `improv` Land on the 3rd of the new chord on beat 1 (the Daily session's rule). *Gate: 70% of landings.*
4. `callresponse` Major-flavoured licks.

**Pass** Steps 1 and 3.
**Reuses** `progression.js` chord-tone targets, the session's "land on the 3rd".
**Yardstick** RSL Grades 1–3: major pentatonic.

### B09 · Blues tone
**Needs** T01 · **Time** 20 min · **Skills** `tone:dynamics`

**You'll be able to** set an edge-of-breakup sound; use the guitar's volume knob and your picking
strength to go from clean to gritty.

**Steps**
1. `explain` → links: Tone lessons 4 (edge of breakup) and 6 (volume vs loudness), Les Paul tones presets.
2. `dynamics` Play a lick softly, then hard. *Gate: at least 6 dB between them (our starting value).*
3. `listen` The same lick clean, at the edge, and saturated.

**Pass** Step 2.
**Reuses** `lessons.html`, `lespaul.html`, `tonelab.html`, the level meter. **New** the `dynamics` step (E2).

### B10 · Turnarounds, intros and endings
**Needs** B04, B06 · **Time** 25 min · **Skills** `lick:turnaround:E`, `lick:turnaround:A`, `lick:ending`

**You'll be able to** play two turnarounds (a descending chromatic line against a held note, in E in
open position and in A at the 5th fret), an intro from the V, and an ending lick.

**Steps**
1. `sequence` Each turnaround, swung, `60 → 85`. *Gate: clean ×2 at 85.*
2. `piece` Intro, two choruses (rhythm), ending, with the band, 85 bpm.

**Pass** Step 1; piece pass.
**Rules** Original figures built from the idiom, checked by `lickgen.check`.

### B11 · Slow blues and minor blues
**Needs** B08, B10 · **Time** 30 min · **Skills** `rhythm:12-8`, `chord:Am7`, `chord:Dm7`, `chord:Em7`, `improv:minorBlues`

**You'll be able to** feel 12/8 (four beats, each split into three); play long notes with bends and
vibrato over a slow blues; play a minor blues (Am7 x02010, Dm7 xx0211, Em7 022030) and solo over it.

**Steps**
1. `strum` 12/8 slow blues, `45 → 55` (dotted-quarter beat). *Gate.*
2. `chord` Am7, Dm7, Em7. *Gate.*
3. `improv` Slow blues in A: phrases with bends and vibrato, space. Minor blues in A: minor pentatonic, land on each chord's ♭3. *Gate: 80% in the rule.*

**Pass** Steps 1–3.
**New** a 12/8 slow-blues groove in the band (E4).
**Yardstick** RSL Grade 2: Am7, Dm7, Em7.

### B12 · Blues capstone: rhythm and lead over a 12-bar
**Needs** B09, B11 · **Time** 40 min · **Skills** exit test

**You'll be able to** play a full performance in A with the band, 85 bpm: intro from the V, a chorus of
boogie, two choruses of solo, a chorus of 7th-chord shuffle, an ending.

**Steps**
1. `piece` Rhythm choruses. *Gate: piece pass, `steady`.*
2. `improv` Solo choruses. *Gate: ≥ 85% of notes fit the scale and chord, at least 2 bends in tune, a rest every two bars, ≥ 50% of landings on chord tones.*
3. `explain` What's next: Level 1 from Part 2 (Mapping the fretboard); the Daily session at its "box 1" level; the Call & response and Looper pages.

**Pass** Steps 1–2.

---

## Track R · Rock · R01–R12

Rhythm (R01, R03, R05, R06, R07, R11) and lead (R02, R04, R08, R09) alternate, so the two strands
grow together. Default keys E and A.

### R01 · Rock 8ths: down-picked power chords
**Needs** F15 · **Time** 25 min · **Skills** `power:3note`, `rhythm:rock8`, `tech:stops`

**You'll be able to** play three-note power chords (root, 5th, octave); down-pick 8ths steadily at
rock tempos; stop dead with the band.

**Steps**
1. `chord` Three-note power chords, roots on the E and A strings. *Gate.*
2. `strum` `rock8`, `80 → 100`, `steady`. *Gate at 100.*
3. `technique` Stops: two beats, then silence from beat 3. *Gate: within ±60 ms.*
4. `piece` Original verse and chorus with stops, 100 bpm.

**Pass** Steps 1–3.
**Reuses** `rhythm.js`, `technique.js` stops.
**Yardstick** RSL Grade 2: three-note power chords.

### R02 · Open-position E minor pentatonic and riffs
**Needs** F15 · **Time** 25 min · **Skills** `box:minPent:open`, `riff:R02:*`

**You'll be able to** play E minor pentatonic in open position (frets 0–3); write riffs on it: a
pedal-tone riff on the open E, a pentatonic run, a riff with double stops.

**Steps**
1. `sequence` The open-position scale, 8ths, `70 → 90`. *Gate.*
2. `sequence` Three original riffs, `70 → 100`. *Gate: each clean ×2 at 100.*
3. `piece` The riffs as a song section with the band, 100 bpm.

**Pass** Steps 1–2.
**Reuses** `scales.js` (open position), `lickgen.check`.

### R03 · Syncopation, accents and stops
**Needs** R01 · **Time** 25 min · **Skills** `rhythm:offbeats`, `rhythm:syncopated`, `rhythm:chuck24`

**You'll be able to** push a chord onto the "&" before the beat; accent; play a muted chuck on 2 and
4; play 3 + 3 + 2.

**Steps**
1. `strum` `offbeats`, then `chuck24`, then `syncopated` (3 + 3 + 2), `70 → 100`, `steady`. *Gate.*
2. `piece` A riff with pushes and stops, 100 bpm.

**Pass** Step 1.
**Reuses** the existing patterns.

### R04 · Rock licks
**Needs** R02, T01, T02 · **Time** 30 min · **Skills** `lick:rock:*`, `tech:bend:unison`

**You'll be able to** play repeating-triplet licks, pedal-point licks, unison bends and double-stop
bends in box 1 and the open position.

**Steps**
1. For each lick: `listen` → `sequence`, `70 → 100`.
2. `technique` Unison bend: bend the G string to match the B string's note. *Gate: within ±25 cents.*
3. `callresponse` A rock lick library (new, original, in `licks-rock.js`, rule-checked). *Gate: 8 answers ≥ 80% at 90 bpm.*

**Pass** Steps 2–3.
**New** `licks-rock.js` (written in the lesson's PR, checked by `lickgen.check` like `licks-blues.js`).

### R05 · Open-chord rock rhythm
**Needs** R03, F10 · **Time** 25 min · **Skills** `chord:Dsus4`, `chord:Dsus2`, `chord:Asus4`, `chord:Asus2`, `rhythm:syncopatedStrum`

**You'll be able to** strum open chords with syncopated 8ths; colour them with sus2 and sus4.

**Steps**
1. `chord` Dsus4, Dsus2, Asus4, Asus2. *Gate.*
2. `strum` A syncopated 8th-note strum on G–C–D and A–D–E, `70 → 100`. *Gate.*
3. `piece` An original song section with sus moves, 100 bpm.

**Pass** Steps 1–2.

### R06 · Barre chords
**Needs** R05 · **Time** 30 min (practice for weeks) · **Skills** `barre:E:maj`, `barre:E:min`, `barre:A:maj`, `barre:A:min`

**You'll be able to** play E-shape and A-shape major and minor barre chords anywhere (F, Fm, B♭, Bm…).

**Steps**
1. `explain` Start with a mini barre (top three or four strings), then the full shape.
2. `chord` F, Fm, B♭, Bm. The string-by-string view shows exactly which strings the barre misses. *Gate.*
3. `changes` F ↔ C, Bm ↔ G. *Gate: 20 a minute (our starting value; barre changes come slower).*
4. `piece` An original progression with barre chords, 90 bpm.

**Pass** Steps 2–3.
**Yardstick** RSL Grade 3: major and minor barre chords in a continuous sequence.

### R07 · 16ths, alternate picking and the gallop
**Needs** R03 · **Time** 25 min · **Skills** `rhythm:chug16`, `rhythm:gallop`, `tech:altPick`

**You'll be able to** alternate-pick 16ths on a palm-muted string; play the gallop; use the tempo
ladder to build speed.

**Steps**
1. `strum` `chug16` `70 → 90`; then `gallop` and `revgallop`, `steady`. *Gate.*
2. `sequence` Box 1 in 16ths with alternate picking, `60 → 80`. *Gate.*
3. `piece` A gallop riff with the band.

**Pass** Steps 1–2.
**Reuses** the existing metal patterns.

### R08 · Box 2, the natural minor and the major pentatonic
**Needs** R04 · **Time** 30 min · **Skills** `box:minPent:2`, `link:minPent:1-2`, `pos:aeolian:1`, `box:majPent:1`

**You'll be able to** play box 2 and join it to box 1; play A natural minor in position; play the
major pentatonic for major-key rock.

**Steps**
1. `sequence` Box 2, then boxes 1 + 2 linked, 8ths, `70 → 90`. *Gate.*
2. `sequence` A natural minor in position (box 1 + two notes), `70 → 90`. *Gate.*
3. `sequence` G major pentatonic, `70 → 90`.
4. `improv` Natural minor over i–♭VI–♭VII. *Gate: 80% in the rule.*

**Pass** Steps 1, 2, 4.
**Reuses** `scales.js`, the Scales page's shapes and linking, `scaleneck.js` rock progressions.
**Yardstick** RSL Grade 1: A natural minor, G major pentatonic; Grade 3: two octaves at 90 bpm.

### R09 · Building a solo
**Needs** R08 · **Time** 30 min · **Skills** `improv:motif`, `improv:targets`

**You'll be able to** build an 8-bar solo from a motif; aim for chord tones on the changes of rock
progressions (i–♭VI–♭VII, I–♭VII–IV); end strong.

**Steps**
1. `improv` Motif, then repeat it, vary its rhythm, move it. *Gate: 80% in the rule.*
2. `improv` Land on a chord tone on each change. *Gate: 60% of landings.*
3. `piece` An 8-bar solo over the band, recorded with the Looper (listen back).

**Pass** Steps 1–2.
**Reuses** `progression.js`, `scaleneck.js` progressions `rockMin`, `rockMixo`.

### R10 · Rock tone, gain and muting
**Needs** R07 · **Time** 20 min · **Skills** `tech:muting`, `tone:gain`

**You'll be able to** set a crunch and a high-gain sound; keep unplayed strings quiet with both hands
(more gain needs more muting).

**Steps**
1. `explain` → links: Tone lab (Marshall crunch), Tone lesson 7 (changing the dirt without the level).
2. `technique` Stops at high gain: what still rings after the stop. *Gate.*
3. `chord` Power chords at high gain: muted strings must stay quiet. *Gate.*

**Pass** Steps 2–3.

### R11 · Drop D and heavier riffs (optional)
**Needs** R07 · **Time** 25 min · **Skills** `tuning:dropD`, `riff:R11:*`

**You'll be able to** tune to drop D and back; play one-finger power chords on the low strings; play
drop-D riffs.

**Steps**
1. `tune` Drop D (the tuner's tuning list), then back to standard. *Gate.*
2. `sequence` Two original drop-D riffs, `80 → 110`. *Gate.*

**Pass** Steps 1–2.
**Reuses** `theory.js` tunings, the tuner.

### R12 · Rock capstone: an original song
**Needs** R06, R09, R10 · **Time** 40 min · **Skills** exit test

**You'll be able to** play a whole original song with the band at 100 bpm: riff intro, palm-muted
verses, open power-chord or barre-chord choruses, an 8-bar solo, an ending with a stop.

**Steps**
1. `piece` Rhythm sections. *Gate: piece pass, `steady`.*
2. `improv` The solo. *Gate: ≥ 85% of notes fit, landings ≥ 50% on chord tones, at least one bend in tune.*
3. `explain` What's next: Level 1 from Part 2; Level 2's rhythm and metal parts; the Daily session at its "box 1" level.

**Pass** Steps 1–2.

---

## Pace

A suggestion, not a rule: 15–30 minutes a day. About a week per Foundations lesson early on (F01–F03
go faster), so Foundations take 3–4 months; each track takes 4–6 months. These are estimates; the
pilot (human task H2) will tell.
