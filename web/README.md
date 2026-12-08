# Fretboard Freedom · Practice app

Interactive drills from the deck. You play your guitar, and the microphone checks every note. It's plain HTML, CSS and JavaScript with no build step. The only third-party code is the optional neural amp engine in `vendor/nam/` (see below).

## Run it

The browser only allows microphone access on `localhost` or `https`, so serve the folder rather than opening the file:

```bash
python3 -m http.server 8765 --directory web
```

Then open http://localhost:8765/tuner.html (Tuner), http://localhost:8765/pickups.html (Pickup height), http://localhost:8765/session.html (Daily session), http://localhost:8765 (Find any note), http://localhost:8765/scales.html (Scales), http://localhost:8765/licks.html (Call & response), http://localhost:8765/rhythm.html (Rhythm), http://localhost:8765/write.html (Song writing), http://localhost:8765/looper.html (Looper) http://localhost:8765/tonelab.html (Tone lab) http://localhost:8765/lespaul.html (Les Paul tones) or http://localhost:8765/lessons.html (Tone lessons) in Chrome, Edge, Firefox or Safari and click **Enable microphone**.

### On a phone or tablet (iPhone Safari, Android Chrome)

A phone can't use `localhost`, and `http://<your computer's IP>` isn't allowed to open the mic. Serve over https instead:

```bash
python3 web/tools/serve-https.py
```

It prints `https://<IP>:8443/...` addresses. Open one on the phone (same Wi-Fi). The certificate is self-signed, so Safari warns first: tap **Show Details → visit this website**. The certificate is kept in `~/.cache/guitar-teacher/`; delete it if your computer's IP changes.

On iPhone, sound plays even with the silent switch on (iOS 16.4+, or older iOS through a silent media track). Tap any button once if the sound stops after a call or after switching apps. With the mic on, use headphones so the mic doesn't hear the band.

## Stand mode (a phone or tablet on a music stand)

The Daily session, Scales and Call & response pages have a **Stand mode** (top right of the practice card, or **F**). It turns the page into one screen you can read from a music stand while both hands are on the guitar. Each page remembers it.

- **Only what you need while playing.** The neck and the tab are on the left; the title, timer, stats, feedback and big buttons on the right. In portrait it's one column in playing order. The neck zooms in on the frets you're playing, and the tab shows one line, scrolling sideways to follow the next note. Passes, tempo changes and answers flash large across the screen ("Clean 2/3", "Slower · 68 bpm", "Nailed it"). Hearing folds into a strip: the note you played, the level meter, and the input switch. **Exit** or **Esc** brings back the full page.
- **Pedals.** Bluetooth page-turner pedals (AirTurn, PageFlip and others) type arrow or page keys. In Stand mode, **right** (→, ↓, Page Down) and **left** (←, ↑, Page Up) do:

  | Page | Right pedal | Left pedal |
  |---|---|---|
  | Daily session | Start, Pause, Resume; Next when the time is up | +2 min while playing or when the time is up; else skip to the next exercise |
  | Scales | Start / Stop | The next shape along the neck |
  | Call & response | Start / Stop the band | A new lick on the next call |

  Outside Stand mode the arrow keys keep their normal job (on Scales, picking the shape).
- **Play to start.** With the input on, playing the first note (any octave) starts it: the exercise's first note, or the key's root where there's no tab (a play-along, the band). A rhythm drill starts with any strum. Notes still ringing within 1.5 s of a stop don't count.
- **Auto next** (Daily session). When the time is up, the next exercise comes after 8 seconds (left pedal for +2 min, right pedal to go now). The mic's grade stands in for the *How did it go?* rating. A break starts its timer on its own.
- **Start turns the input on** the first time, since the Hearing card is folded away.

Play to start and Auto next are under the controls, and shared by every page. With an interface on an iPhone, iOS routes both input and output through it. `js/stand.js` does the moving, the pedals and the flashes for all three pages; the layout is in `css/style.css`.

## Tuner (`tuner.html`)

A dedicated tuner, made so a beginner can tune quickly and still get it right to a cent.

- **It finds the string.** In **Auto** it follows whichever open string you pluck (the nearest one in the chosen tuning; a stray reading doesn't flip it). **Pick a string** (or keys **1**–**6**, 1 = high e) locks the target, for a string so far out it would pass for its neighbour; it then says how many semitones to go. **Guide me** walks through low E to high e and moves on once each one is in tune; if the string you just did is still ringing, it says so instead of reading it against the next.
- **It says what to do.** *Tighten* or *Loosen*, in words and an arrow, with "go a little below and come back up" when you're sharp, and a warning when a string is a few semitones high.
- **Precise.** To about a tenth of a cent on a clean note: on realistic synthetic plucks (stiff strings, beating, the pitch glide after the pick, a phone's mic) the readings are within 0.14¢ of the truth half the time and within 0.7¢ 95% of the time. The gauge gives half its swing to ±10¢, the readout shows tenths of a cent (hundredths in Exact), and the strobe stands still in tune. **Precision** sets what counts as in tune: Quick ±3¢, Normal ±2¢ (default), Precise ±1¢, Exact ±0.3¢ for intonation. A string gets its ✓ after holding steady inside that for 0.5 s, and loses it if it drifts well out later. Why ±2¢ is the default: see *Tuning to a ✓* below; a precision picked by hand is kept. The first reading comes ~0.2 s after the pick (a hard pick starts a few cents sharp and settles over the next ~0.2 s: the needle shows that).
- **The low E, through a phone or tablet.** A small mic hears almost none of the low E's fundamental: in real recordings it's 20–30 dB under the 2nd harmonic, and a phone's mic takes another ~10 dB off. The tuner finds the pitch from all the harmonics together, rules out reading the 2nd harmonic as the note by which harmonics are there, and reports the fundamental all the same.
- **Unplugged electric.** No setting to change: hold the device close, its mic towards the strings, and pluck firmly. An electric with no amp is only a few dB louder than the room's hiss, but the hiss is spread over the whole spectrum and the string's sound is in a few narrow lines; the tuner listens for those lines, so it hears a string far below where a loudness gate would open (the Sensitivity slider doesn't affect the Tuner).
- **Noise filter** (on by default). Only a plucked string moves the needle; hum, a fan, a fridge and people talking don't. A string is told by how it starts and carries on: its harmonics jump up together at the pick (a voice swells into a syllable over 60–160 ms), its pitch settles and holds (a voice glides), and it only fades (a syllable dies away, the next one comes back up; a hum doesn't fade at all). Steady sounds (mains hum, a fan's whine) are learnt into the background, so they don't count, and a string at their pitch reads once it's plucked louder than them. A tone that switches on mid-way (an attack, a steady pitch) shows for at most ~1.3 s, until it's clear it isn't fading like a string. While a string rings the tuner follows only it: a new pick on another string takes over (even the high e over a ringing low E, two octaves up), someone talking on top of it isn't read as it (the readings pause rather than go wrong), and a peg turned while it rings moves the needle along with it. Without the filter, mains hum alone gives a reading every 30 ms; with it, none. Turn it off for a sound with no pick attack (a bowed string, an e-bow). Music playing in the room has attacks and steady notes of its own, so the filter can't keep it out.
- **Strum all six** (Mode, or **S**). Strum the open strings and every string shows on its own bar at once (sharp up, flat down, the green band ±3¢), like a polyphonic tuner pedal. A message names the string most out and which way to turn it. The bars keep updating while the strings ring, so you see a peg turn without strumming again. Tap a bar to fine-tune that string on its own. How it works (`js/polytune.js`): the tuner knows which six notes to expect, so it doesn't have to pull an unknown chord apart. It takes one spectrum of ~0.7 s of the strum (Hann window, zero-padded 4×) and reads each string's fundamental and first three harmonics near where they should be. Strings share frequencies (in standard tuning the low E's 3rd harmonic is the B, the low E's 4th and the A's 3rd are the high e), so each harmonic counts only if it's mostly the string's own. A neighbour far enough away to tell apart narrows the search instead, and where a string's harmonics disagree, the ones that agree win. On synthetic strums with every string detuned, random pick positions and levels, stiff strings and room noise, every string reads within 2¢ (`test/polytune.test.js`). It can't tell a silent B or high e from the low strings' harmonics on the same notes, so strum all six. A string more than ~50¢ out is flagged to tune on its own first. At 88.2/96 kHz the analyser holds only ~0.35 s, so readings are coarser.
- **Play the note** (**R**) plays the target pitch as a clean tone; the tuner ignores the input while it plays.
- Tuning and A4 (430–450 Hz) are shared with the practice pages. The screen stays on while tuning, where the browser allows it.

The pitch engine is `js/tunerengine.js` (no DOM, below); what a reading means for the string you're tuning is `js/tuneguide.js` (no DOM), tested by `test/tuneguide.test.js` down to synthetic plucks through the engine; the page is `js/tuner-app.js` and `css/tuner.css`. The input card is the shared Hearing card (`js/micpanel.js`) without its own tuner. The Hearing card's **Precise tuner** on every page is the same engine, as a chromatic tuner.

### How the pitch engine works (`js/tunerengine.js`)

It was rebuilt from the published work on pitch estimation and from how open-source tuners do it, then checked against real guitar recordings, not only synthetic strings (an earlier engine passed every synthetic test and still missed the low E and an unplugged electric). About 30 times a second it takes the latest ~0.7 s of the untouched input (an AnalyserNode's 32768 samples) and:

1. **Decimates to ~12 kHz** (a Kaiser-windowed sinc, ~80 dB down, so a device's ultrasonic whine can't alias into the band as a tone; only the new samples are filtered each time), and analyses up to 4.5 kHz.
2. **Whitens the spectrum.** A 170 ms spectrum, each bin compared with the noise floor there: the spectrum's own median (as LINGOT does) and a learnt background of the room's steady sounds (hum, a fan), learnt only while no string is heard.
3. **Picks the pitch** with SWIPE's kernel (Camacho & Harris, 2008) on the spectrum's peaks: around each harmonic of a candidate, a peak counts fully on the harmonic and against it halfway (the candidate is an octave too high) or a third of the way (a twelfth too high) to the next. An octave too low gets only the even harmonics' share, at most 1/√2 of the right note; the tuning's open strings (and the string picked, or the note already ringing) settle it, as LINGOT's and Cycfi Q's trackers lean on the last pitch.
4. **Measures each harmonic's frequency from its phase**, like a strobe tuner: each partial demodulated in short frames through the note (since the pick, up to ~0.6 s, leaning to the newest frames), and the frequency is the slope of a weighted least-squares line through its unwrapped phase. While a peg is being turned (all the partials gliding the same way, reading after reading) only the newest ~0.12 s counts, carried forward at the rate it moves.
5. **Fits a stiff string** to all the partials: partial *n* is at *n*·f0·√(1 + B·*n*²) (Fletcher; the partial-frequency fit of Rauhala, Lehtonen & Välimäki, 2007). The reading is the fundamental of the fit, so it's the same whichever harmonics happen to be loud (the pick, the mic, how long it's rung), and it's there even when the fundamental itself can't be heard. Real partials don't sit exactly on the model (one near a body resonance, one an open string rings along with in sympathy, a few cents off), so the fit is robust (Tukey's biweight from a median start), and each partial counts less the higher and the weaker it is. The stiffness B is the string's own, so it's learnt over the note from the measurements that pin it down (four or more partials, mostly while the note is loud, each weighted by how well it fixes B) and held, as a prior about as tight as what's been learnt, while the note fades: a B fitted afresh from the two or three partials left (a stray noise peak among them) came out low and read a faint note sharp, by up to ~2¢ on the real recordings.
6. **Tracks the note** (the noise filter above): the pick found in the note's own harmonics' envelope (a jump of 6 dB or more, timed to where it crosses half its new level, with its rise time), and the readings steadied over 0.2–0.5 s (longer the less precise they are). A faint pick (an unplugged string) is only just over the bar for an attack, and the next stretch of sound may not find it again; an attack found at a pitch is remembered for 0.6 s so the pick can still be judged (hysteresis, as LINGOT holds its lock).

Measured on 53 real recordings (steel-string, electric and nylon guitars, E2 to E4) as the Tuner hears them: through a line input, a phone's mic close and across the room, with hum and reverb, and at an unplugged electric's level a few dB over the room. The previous engine is in brackets.

| | shown | wrong note | first reading |
|---|---|---|---|
| line input | 98–100% (99%) | 0% (0%) | 0.24 s (0.31 s) |
| phone mic, close | 98–100% (99%) | 0% (1.9%) | 0.24 s (0.32 s) |
| phone mic, across the room | 93–100% (23–33%) | 0% (2.1%) | 0.24 s (0.32 s) |
| phone mic, hum and reverb | 97–98% (8–20%) | 0% (2.1%) | 0.24 s (0.32 s) |
| unplugged electric's level | 52–66% (0%) | 0% (–) | 0.33 s (–) |

("Shown": the median share of the 0.3–3 s after each pick with a reading on the gauge, all takes and the low strings.) Where both engines read, they're as steady as each other (the needle within ~0.2¢ of where it's going), and the new one reads about a cent lower: the old one followed the strongest harmonics, which a stiff string stretches sharp; the new one reads the fundamental. On synthetic plucks with known truth the median error is 0.14¢ (0.44¢ before) and a quiet guitar is read all the time (a quarter of the time before). `test/tunerengine.test.js` and `test/realguitar.test.js` check all of this.

### Tuning to a ✓

The ✓ is what tells a beginner a string is done (and, in Guide, moves on to the next), so how soon it comes, and that it never comes for a string that's out, matter more than the needle's last tenth of a cent. `test/timetotune.test.js` times it on the real recordings (all six strings: the six clips above and the D and B strings from `test/data/notes/`, in the four scenes), with each pluck tuned to its own pitch or half the tolerance off it, and checks that no ✓ comes for a string 4, 5 or 6 cents out. Over three room-noise seeds (288 in-tune plucks, 192 at 4¢ out, 384 at 5–6¢ out):

| Precision, held | ✓ from one pluck, in tune | median time from the pick | counting the plucks again* | ✓, 4¢ out | ✓, 5–6¢ out |
|---|---|---|---|---|---|
| ±1¢, 0.6 s (the default before) | 197/288 | 1.50 s | 2.6 s | 0 | 0 |
| ±2¢, 0.6 s | 268/288 | 1.20 s | 1.4 s | 0 | 0 |
| **±2¢, 0.5 s (the default)** | **273/288** | **1.11 s** | **1.2 s** | **1/192** | **0** |
| ±2¢, 0.4 s | 278/288 | 1.02 s | 1.1 s | 15/192 | 0 |
| ±3¢, 0.6 s | 278/288 | 1.02 s | 1.1 s | 17/192 | 0 |

(*The expected time to a ✓ if a pluck that doesn't get one is plucked again, ~2.4 s later.) What limits it is the string, not the engine: a real string's pitch wanders by a few cents for about its first second as it rings (a hard pick starts sharp and settles, its partials beat), even through a clean line input. Held to ±1¢ the ✓ often doesn't come before the string fades, and it has to be plucked again. ±2¢ held 0.5 s gets it from one pluck 95% of the time, twice as fast counting the plucks again, and never for a string 5¢ or more out, which is about where a mistuned string starts to be heard (about 5 cents is the usual rule of thumb for the smallest pitch difference most people hear, from HyperPhysics' *Cents* page, a secondary source; trained musicians hear 2–3¢ on pure tones, so Precise and Exact stay, for when there's time to let a string ring: intonation, recording). Shorter holds, or ±3¢, are a little faster again but tick strings 4¢ out (2¢ outside ±2¢) about one time in twelve. A ✓ judged on the mean or spread of the readings held was tried too; it didn't help, as the ✓s for strings that are out come from the string's own early wander, which a ✓ that soon can't tell from a string in tune.

The hardware tuners' own manuals (Boss's TU-3, TC Electronic's PolyTune 3, Peterson's strobes, Korg's: accuracy, how many cents the in-tune light covers, how fast it responds) couldn't be fetched from where this was built, so they aren't compared or cited here; retailers' copies give the TU-3's accuracy as ±1 cent and the PolyTune 3's as 0.5 cent (chromatic) and 0.02 cent (strobe).

What the engine changes above did, over four room-noise seeds per recording (eight recordings, E2 to E4): with a phone's mic close, the worst recording's median reading went from 2.3¢ to 1.0¢ off its own pitch (the readings within 0.65¢ of a line input's at the same moment 90% of the time, 0.89¢ before); across the room, 1.2¢ to 1.0¢ (1.6¢, 1.9¢ before); at an unplugged electric's level, the share of the note on the gauge from 73% to 78%, two takes never read instead of four (the electric low E is now read; a faint A string on two seeds still isn't: its level falls 10 dB from the pick's click within 0.3 s, which the noise filter takes for a syllable dying away, and loosening that let voices through, `test/tunerengine.test.js`), and the readings within 0.68¢ of a line input's half the time (0.85¢ before). No wrong notes either way.

Sources: A. de Cheveigné & H. Kawahara, *YIN* (JASA 2002); M. Mauch & S. Dixon, *pYIN* (ICASSP 2014); P. McLeod & G. Wyvill, *A smarter way to find pitch* (ICMC 2005); A. Camacho & J. Harris, *A sawtooth waveform inspired pitch estimator* (JASA 2008); J. K. Nielsen et al., *Fast fundamental frequency estimation* (Signal Processing 2017); J. Rauhala, H.-M. Lehtonen & V. Välimäki, *Fast automatic inharmonicity estimation algorithm* (JASA-EL 2007); N. Lee, J. O. Smith et al. on the pitch glide of plucked strings (DAFx 2009); the open-source tuners LINGOT (spectral SNR, harmonic comb, Newton refinement, lock/unlock hysteresis), aubio's `yinfft` and Cycfi Q's pitch detector. For the default precision: HyperPhysics (C. R. Nave, Georgia State University), *Cents* (hyperphysics.gsu.edu/hbase/Music/cents.html), on how small a pitch difference people hear (a secondary source).

## Pickup height (`pickups.html`)

Sets the height of Gibson-style pickups, humbuckers and P-90s (soapbar or dogear), to Gibson's factory setting or StewMac's starting point, then by ear.

- **The figures.** **Gibson factory setting:** neck 3/32″ (2.4 mm), bridge 1/16″ (1.6 mm), the same under both E strings, measured with the string pressed at the last fret from the bottom of the string to the highest point of the pickup, the pole pieces flat. That's Gibson's factory setup sheet as Gibson support gives it (quoted by Gibson staff on [Gibson's forums](https://forum.gibson.com/topic/14515-measuring-pickup-height/)); Gibson's own site and manuals weren't reachable to check it against, and the same figures are what [Sweetwater](https://www.sweetwater.com/insync/high-set-pickups/) and [Premier Guitar](https://www.premierguitar.com/diy/mod-garage/humbucker-pickup-height) report as Gibson's. Gibson gives it for its humbucker guitars and publishes no separate P-90 figure, so the page says so when you pick a P-90 with it. **StewMac starting point:** about 3/32″ under the low E and 1/16″ under the high E, at the highest fret, the same for humbuckers ([StewMac's humbucker wiring diagrams](https://www.stewmac.com/video-and-ideas/online-resources/learn-about-guitar-pickups-and-electronics-and-wiring/learn-about-wiring-stewmac-pickups/stewmac-humbucker-pickup-wiring-diagrams/)) and P-90s ([StewMac's P-90 wiring diagrams](https://www.stewmac.com/video-and-ideas/online-resources/learn-about-guitar-pickups-and-electronics-and-wiring/learn-about-wiring-stewmac-pickups/stewmac-p-90-pickup-wiring-diagrams/): P-90s "are usually set closer to the strings than single-coils, because they have less of a focused magnetic pull"), then raised or lowered for the balance you prefer.
- **What to turn.** Enter the gap you measured under each E string on each pickup (step in 64ths or tenths of a mm, or type `3/32`, `2.4 mm`), and it says which way and how far. A humbucker's height screws (Gibson's are [3-48](https://gibson.com/en-GB/p/pickup-height-adjustment-screw/gibson-Historic-Reissue-Pickup-Height-Adjustment-Screws-Slotted-Nickel/PRTH-PHSN): 48 threads to the inch, a turn is 0.53 mm) turn clockwise to draw that end up, so it gives the turns, to a quarter. A soapbar P-90 is held down on foam or springs by two screws between its pole pieces: tighten to lower, loosen to raise (if nothing's under it, it needs a shim). A dogear P-90 has no height screws: it goes up or down on shims, as a whole (the two sides' average), and the pole screws even out the sides. Within 0.2 mm counts as there. Gibson's owner's manual: height by the two screws at either end of the pickup, in the mounting ring; each string's volume by its pole screw; closer is hotter.
- **The level check.** With the guitar plugged in (an audio interface, a KATANA:GO; a mic hears the strings, not the pickups), pluck each open string two or three times on the neck pickup, then on the bridge pickup. The bars show how loud each string comes out (the loudest moment of each pluck, the last three averaged), a string 3 dB or more off the others on a pickup is pointed out for its pole screw, and the two pickups are compared (within 2 dB: about as loud as each other).
- The measurements are kept in the browser. The logic is `js/pickups.js` (no DOM), tested by `test/pickups.test.js`; the page is `js/pickups-app.js` and `css/pickups.css`.

## Daily session (`session.html`)

A practice session of 60 to 120 minutes, generated fresh every day: rhythm, scales, sequences, arpeggios, triads, technique and improvising. The mic grades every exercise, and the grades decide what comes back, how fast, and when.

### What a session looks like

The minutes are split into blocks, in this order: **Warm-up** (chromatic finger patterns, then your best box), **Technique** (bends checked against the fretted pitch, pedal-point picking, and vibrato, legato, palm muting and stops graded from the sound: see below), **Rhythm** (one or two drills from the Rhythm page, about 10% of the session), **Fretboard** (every root or ♭3 in a box, one note on every string, guide tones over a blues), **Scales & sequences**, **Arpeggios & triads**, **Connect the neck** (linking two boxes, diagonal runs, one-string scales), **Apply it** (improvising under a rule, landing on the 3rd over the changes, a mode over a drone) and **Review**. Sessions of 60 minutes or more get a 2-minute break about every 30 minutes. A 90-minute session has about 17 exercises of 4 to 7 minutes each.

Rhythm exercises show the pattern lane instead of the fretboard and tab, as on the Rhythm page: every hit is a dot beside its step. They use the timing offset and Hit sensitivity you set on the Rhythm page, so measure the offset there once.

Every other exercise shows the shape on the fretboard, colored by degree as in the deck: root red, 3rd amber, 5th blue, 7th purple, flavor or blue note teal. The note sequence is shown as tab, and the next note to play is ringed. Exercises over chords (guide tones, follow the changes, land on the 3rd) play a pad with the chords. The fretboard then shows only the tones of the chord that's sounding, and the tab pointer follows the beat. Modes and improvising get a drone.

- **Timer.** Each exercise has its minutes. When they're up you get a chime and a *How did it go?* rating. **+2 min** keeps going.
- **Tempo ladder.** Clean passes in a row (90% of the notes, timing within ±60 ms) take the tempo up 3 to 4 bpm. Short sequences need three clean passes, long ones two or one. Two rough passes take it down. The next session starts each pattern at your last clean tempo.
- **Plan.** The strip at the top is the whole session; click any part to jump there. In the list below it, ↻ swaps an exercise for another from the same block. ★ marks today's focus.
- **Settings.** Length (60 to 120 minutes), focus (pentatonic & blues, scales & modes, arpeggios & triads, metal, technique), keys (*key of the day*, which moves up a 4th each day, or one fixed key), and *Where are you now?*, which only sets the starting guess.
- **Progress.** A skill map (every box, position, pattern, arpeggio and triad set, colored by how well you play it), a 15-minute-a-day streak, minutes per day, and **Back up** / **Restore** as a .json file.

### Electric-guitar technique

The Technique block also has four exercises graded from the sound itself, not only the notes. They are made for an electric through an audio interface: a clean, dry signal shows the decay, the noise and the pitch curve. A mic works too, with headphones, close to the amp.

- **Vibrato** (narrow, then wide). Hold each note for a bar with vibrato. Each held note's pitch curve gives the width (cents, peak to peak: a narrow vibrato is 20–60¢, a wide blues/rock one 70–160¢), the speed (aim for 5–7 a second), how even the cycles are, and whether the pitch comes back down to the note.
- **Legato** (on the G, B or high e string). One pick a beat, then hammer-on, hammer-on, pull-off in 16ths. Notes are checked in order with timing, and the hammer-ons and pull-offs are compared with the picked note: within a few dB is even, 6 dB quieter or more is the usual fade. The notes come from the pitch frames, since the note tracker drops a pitch that rang a moment ago, which is what legato does.
- **Palm mute vs open** (six chugs and two opens, then opens on the off-beats). Down-picked 8ths on the low root. The onset detector finds every pick, muted or not; each note's decay 150–180 ms later sorts the mutes from the opens, and the grade wants them clearly apart (7 dB or more) and each note on the right side.
- **Stops.** Root and 5th in 8ths for two beats, then silence from beat 3. The grade measures how close to beat 3 the sound stops (±60 ms is clean), how quiet the rest is, and whether a string keeps ringing.

They use the tempo ladder (vibrato has a fixed 72 bpm) and feed the skill map like any other exercise. The tab marks the technique: `~~~` vibrato, `h` and `p` hammer-on and pull-off, `PM` palm mute, and a dash for a rest. The analysis is in `js/technique.js`; `test/technique.test.js` runs synthetic electric-guitar audio through the real note tracker and onset detector.

### How exercises are generated

No exercise is stored. They're built from rules and music theory every time:

1. **Shapes come from pitches** (`js/scales.js`). A pentatonic box takes two notes on each string, each string carrying on where the string below stopped. Box *k* starts on the *k*-th note of the scale on the low E string. A 7-note position fills the same fret window with the extra notes: box *k* plus two. A 3-notes-per-string pattern takes three notes on each string. Arpeggios are the chord tones inside a box's window, and triads are close voicings on three adjacent strings. This gives the deck's shapes in every key and tuning. Note and chord names are spelled by degree, one letter each (`Theory.spellSet`): A Phrygian has B♭, not A♯; the 3rd of D7 is F♯; the ♭VI of E♭ minor is C♭. The tests check every scale in every key and position: right notes, none skipped, and each shape within reach.
2. **Sequences** turn a shape into an exercise: up and down, in 3s, in 4s, in 3rds, or descending 6s. The rhythm matches the grouping (3s as triplets, 4s as 16ths). Once a shape is solid, 3s sometimes run over 16ths, so the accent moves (displacement). No pattern plays the same note twice in a row, even where it loops.
3. **Rules choose what to practice** (`js/sessiongen.js`):
   - **Your path comes first.** The next shape on your path that you haven't consolidated is always in the session (★): the next pentatonic box, natural-minor position or 3-notes-per-string pattern, plus the next arpeggio position. Rhythm has its own path: 8ths → 16ths → triplets → the pop strum → ballad 16ths → the gap click → chucks → 3 + 3 + 2 → funk. With the Metal focus it then carries on to chugs, gallops and accents in 3s, and metal patterns come up more often.
   - **Rhythm.** Each rhythm pattern lists what it builds on (16ths after solid 8ths, the gallop after 16th chugs, the gap click after 8ths). Quarters and 8ths start with a guess, since anyone who strums chords plays them already. A pattern you play solidly sometimes comes back with less help from the click: a gap click, or only 2 and 4. The Rhythm block holds at most two exercises.
   - **Readiness.** An exercise is offered once its prerequisites are there: box 3 after box 2, position *k* after box *k*, 7th arpeggios after triads, harder sequences after the plain run. A family that's one step short still shows up now and then.
   - **Need and spacing.** Shapes you're still consolidating are weighted up, mastered ones down. Each skill has a review interval that grows with good grades (2.2× each time) and resets after bad ones. Due skills come back in the Review block. On your first day, Review revisits today's new material in another key.
   - **Variety.** A session never repeats a skill. It picks the exercise family first, then the variant, so a family with many variants doesn't crowd out one with a few. It avoids running the same family back to back, and caps brand-new material at about a quarter of the session.
   - **Keys.** The key of the day for most exercises. Blues exercises also use A and metal ones E, as in the deck.
4. **Seeded.** The plan is generated from the date. Reloading keeps today's session. **↻ Generate new session** (top of the page) draws a different one at any time, using your current settings and progress.

### The learner model

`ff.learner` keeps, per skill (for example `box:minPent:3`, `arp:dom7:1`, `nps3:aeolian:2`):

- **Mastery** from 0 to 1. Each exercise moves it toward the grade, quickly for new skills and then more slowly.
- **Review interval and last practice date.**
- **Tempo ladder.** For each pattern and rhythm, the start tempo and the best clean tempo.

The grade is the mic's score: accuracy over the last passes, with timing for sequence exercises. For rhythm, it's the timing score of the last three passes: hits × timing (an average error of 10 ms or less scores full marks), minus extras. A pass where nothing was heard isn't graded. Runs on the Rhythm page update the same skills (`rhythm:pop` and so on) and tempos, so the planner knows what you've played there. For improvising, it's how many notes fit the rule plus how many beat-1 landings hit the target. If you rate the exercise as well, the grade is 70% mic and 30% your rating. With the mic off, your rating alone counts.

### Grading

- **Sequences.** Notes are checked in order, and the pointer only moves forward when you hit the next note. A note that skips one counts the skipped note as missed. Timing is each note's distance from the nearest grid point, at the exercise's subdivision, corrected for latency.
- **Bends.** A bend counts when you pick the note below and then hold the target pitch for 70 ms. The ringing fretted reference note alone doesn't count. The page shows how many cents sharp or flat you were.
- **Rhythm.** Every attack the onset detector hears is lined up with the nearest step of the pattern, as on the Rhythm page. A clean pass needs 95% of the hits, at most one extra, and timing within ±20 ms (average and spread). With the tempo ladder on, two clean passes in a row take the tempo up about 4%.
- **Chords and improvising.** Each note is checked against the rule: chord tones of the chord sounding at that moment, the 3rd and 7th, scale + chord, or the three allowed notes. A note slightly ahead of a chord change also counts for the next chord. Landings are judged on the first note near beat 1.

### Which string you played

A pitch can be played in two to five places on the neck, and pitch alone can't tell them apart. The Scales page guesses the place from two things (`js/stringid.js`):

- **The note's sound.** A real string is stiff, so its overtones run slightly sharp of whole multiples of the pitch: overtone *n* sits at *n*·f0·√(1 + B·n²). The stiffness B depends on the string's thickness and gets about 4× bigger every 12 frets, so the same E4 has a small B on the open high E string and a much bigger one at the 5th fret of the B string. About 30 ms after each attack, the app takes up to 170 ms of the note, finds its overtones in a zero-padded FFT, and fits B by least squares (outliers dropped).
- **Where your hand has been.** The place nearest your recent notes (and the shape on screen) is more likely.

The two are combined as probabilities: hand position as the prior, and how well the measured B fits each string and fret as the likelihood. The note is placed at once from the hand, then moved if its sound says otherwise, about 0.2 s later.

**String hints.** *Find any note*, Scales sequences and the Daily session ask for each note at a given place. Notes still count by pitch, but when a found note's sound clearly says another string (90% sure from the sound alone), you get a hint: "Right note, but it sounded like the low E string, fret 8." It never costs you the note, and *Find any note* lists those notes after the round. Bends and any-octave exercises aren't checked.

**Blind spot: G and D.** A plain G string is so stiff that the D string a few frets higher measures almost the same (for example A3 at fret 2 of the G and fret 7 of the D). About 13% of same-pitch pairs on the neck are like this, all of them G against D. There the app stays quiet instead of guessing. A wound G (most acoustic sets) doesn't have this problem as much.

**Other tunings.** Tuning a string down lowers its tension, which makes it a little stiffer for its pitch; the model takes that into account (B ∝ 1/tension). Teaching it your guitar uses the tuning the page is set to, and remembers it.

Out of the box the app assumes a typical 10–46 set. **Hearing → Teach it your guitar** asks for 12 notes (each open string, then each string at the 7th fret) and fits each string's stiffness to your guitar. Do it again after changing string gauge.

How good is it? On synthetic notes that follow string physics, with realistic flaws added (detuned overtones, pitch glide after the pick, another string ringing), it picks the right string about 99% of the time after teaching and about 89% without it (`test/stringid.test.js`). A real guitar through a laptop mic in a room will do worse than that: chords, very fast playing, heavy distortion and loud backing in the mic all make the overtones harder to measure. So **Where you played** is still an estimate, and grading still goes by pitch, never by string.

### Why rules, not AI or machine learning, for the content

The exercises have to be exactly right. A shape with one wrong dot teaches the wrong thing, and theory can compute every shape and check it. A language model would have to be checked by the same theory anyway, and it would need a network connection. Learning a generator from data would need a large set of graded practice sessions, which don't exist. The part that has to adapt to you, *what* to practice and *how fast*, is the learner model: a small knowledge-tracing and spaced-repetition model fed by your mic grades.

That reasoning is about exercise content. For where AI models could still help (a sung demo, real songs), see [AI-OPTIONS.md](AI-OPTIONS.md). An LLM lyric partner and MusicGen backing tracks were built there and removed a day later. Measured on the demo song, the lyric drafts had the right syllable count 7% of the time. The backing tracks couldn't follow the song's chords or key, and they needed a server, which broke the app's no-network promise. The results are in [Tried and removed](AI-OPTIONS.md#tried-and-removed-2026-11-24).

The backing pad sits in the guitar's range. Use headphones, or an audio interface, so the mic doesn't hear it.

## Scales (`scales.html`)

Any scale across the whole neck: its CAGED shapes in any key, routes that travel up and down the neck, and a band to play along with. The mic checks every note.

**What to play.** The top of the page sets four things:

- **Genre:** Blues, Rock, Metal, Pop 流行 or Ballad 抒情. A dot marks the keys common in the genre (blues: A E G C D; rock: E A D G C; metal: E D C B F♯; pop: C G D E F A; ballad: C G D F B♭). Picking a genre moves to its first common key if yours isn't one of them, switches to the genre's usual scale if yours isn't one it uses, and picks a backing that fits.
- **Key:** any of the 12. **↻ Up a 4th** (or <kbd>K</kbd>) steps round the circle of 4ths, the order the deck drills keys in.
- **Scale:** minor and major pentatonic, blues, major, natural minor, Dorian, Mixolydian, Phrygian, Lydian, harmonic minor and Phrygian dominant. A dot marks the ones the genre uses.
- **Shapes:** CAGED (5 positions) or 3 notes per string (7 patterns, for 7-note scales).

**The neck** shows frets 0–22. The shape in play is in the deck's colors, and the rest of the scale is faded behind it (**Whole neck**). The strip above the neck shows every placement of every shape, lined up with the frets, with its CAGED letter and box number; click one to pick it, or use <kbd>←</kbd> <kbd>→</kbd>. **Chord grip** rings the barre chord each shape is built around: for A minor pentatonic, box 1 is the E shape (the Am barre at fret 5), box 2 the D shape, then C, A and G. The letters move with the key, but their order up the neck never changes. Notes you play light up on the neck.

**Learn a shape.** Pick a shape (E D C A G, or patterns 1–7) and a pattern: up & down, in 3s, in 4s, in 3rds or descending 6s. This is the Daily session's shape exercise, so it uses the same skill and the same tempo ladder.

**Arpeggios.** Pick a root, a chord type and one of five positions. Play the chord tones up and down or in groups of three, following the fretboard and tab. Use **Play along** to hear the exercise and **From memory** to hide the frets. The mic grades each pass, and the Daily session shares its mastery and tempo history. You can also tap the fretboard without a guitar.

**Up & down the neck.** Three routes:

- **Shape ladder:** up one shape, down the next, up the next. At the top it turns around in the same shape and comes back down the same way. You shift between shapes on the high e and the low E strings. It links 2 or 3 shapes, or all 5 (the whole cycle). The strip and the neck follow the shape you're in.
- **Diagonal:** 3 notes per string for pentatonics and the blues scale, 4 for 7-note scales, from the start shape's lowest note. The run climbs the neck as it crosses the strings.
- **One string:** the scale from the root to the root an octave up, along one string.

The sequence modes share the same controls.

- the click and the tempo ladder from the Daily session;
- **Drone** on the root;
- **From memory**, where the dots and tab show "?" until you find each note;
- **Play along**, where the page plays the notes with you in time on a clean guitar. An amber outline in the tab shows where it is. It's heard by a mic in the room, so use headphones.

**Play along (the band).** A backing in your key: the blues band's shuffle (12-bar, quick change, one-chord vamp) or the song band's rock, metal (palm-muted), pop and ballad grooves, or a drone. The list puts first the backings whose chords fit your scale (outside the blues, a 7-note scale that fits has every chord tone; over a 12-bar, Mixolydian fits the I7 and Dorian the IV7, which is the sound of the style; tested). Below them are the ones from other genres that fit, then the genre's others, which will clash. The neck shows the scale and rings the tones of the chord that's playing. Every note you play lights up where you probably played it. You choose where to play:

- **Anywhere.** The report shows which shapes you used.
- **Stay in one shape.**
- **Move every 4 bars** or **every 2 bars.** The shape moves up the neck through five shapes, then back down. The next shape is outlined above the neck a bar ahead.

The stats count notes in the scale and bars that start on a chord tone. They also count notes in the shape of the moment, or the shapes you used. The report shows notes per shape and per fret, with tips: you stayed in one box, beat 1 missed the chord, these notes were outside the scale.

**What the mic can and can't tell.** It hears pitch, not strings. Sequences are checked note by note in order, with timing against the click. In the play-along, each note is placed from its sound and where your hand has been (`StringLocator`, see *Which string you played*). That makes "which shape" and "notes per fret" estimates, though better ones once you've taught it your guitar. "In the shape" means the note's exact pitch is one of the shape's notes.

**Progress.** Settings are kept in `ff.scales`. These runs update the Daily session's skill model and tempos in `ff.learner`:

- single-shape sequences (`box:minPent:1`, `pos:aeolian:3`, `nps3:…`);
- two-shape CAGED ladders in minor pentatonic or natural minor (`link:…`);
- minor-pentatonic diagonals (`diag:k`);
- one-string runs (`onestring:s`).

Other routes keep their own tempo. Minutes and grades go into `ff.days`, so they count toward the streak. Both are written with read-add-write, so an open Session tab doesn't lose them.

## Practice 1: Find any note (Part 3 of the deck)

- **One note everywhere.** Find one note on every string, low E → high e → back. The note order follows the circle of 4ths (C, F, B♭, E♭, …), so you get a new note each round.
- **Flash cards.** A random note and string. You can limit it to natural notes, to chosen strings, or to a fret range. The **Focus on weak spots** option brings up your slow and missed notes more often.
- **Pace.** Free (timed against the 2-second checkpoint), or the deck's four metronome stages: 40 bpm with 4 clicks per note, up to 80 bpm with 1. The app counts clean rounds and tells you when to move up.
- **Hints** follow the 3-step method. The first hint shows your anchors on the E and A strings, or the landmark notes when the target is on E or A. The second hint shows where the note is.
- **Speed map.** Every string-and-note pair is colored by your average time: teal for under 2 s. It's saved in this browser.
- No guitar handy? Click the fretboard to answer.

## Practice 2: Call & response (`licks.html`)

A backing band plays a blues. Every four bars, it plays a two-bar lick (**Listen**), then gives you two bars to play it back (**Your turn**). The mic checks your notes in order, and they light up as you hit them.

- **The band** is drums, a walking bass and a boogie-shuffle rhythm guitar. It plays a 12-bar blues, a quick-change 12-bar, or a one-chord vamp, in any key, from 50 to 140 bpm. It's all synthesized in the browser: there are no sample files.
- **The licks** use the minor pentatonic, box 1, plus the blue ♭5 and the "curl" (♭3 bent up to the 3rd). There are three levels: 1 (up to 5 notes, no bends), 2 (bends, triplets) and 3 (runs, sixteenths).
- **Every lick lands on a chord tone.** The landing note has to work over the chord under the call *and* the chord under your answer. The page tells you which chord tone it is.
- **Repeat until I nail it** gives each lick up to 3 tries. If the chords have changed, the generator moves the last note so the lick still lands on a chord tone. It marks the new ending in purple, and colors each note by how you did on the previous try.
- **Ear training** hides the tab on a lick's first try.
- **On your turn: Drums only** mutes the bass and guitar while you answer. Use it if you're not on headphones. The page warns you if the mic can hear the band.

### Where the licks come from

`js/licks-blues.js` is a library of 28 one-bar cells and 16 two-bar licks, written in A as tab. Claude (an AI) drafted it once, by hand. The rule checker in `js/lickgen.js` then checks every phrase against these rules:

- every note is in the scale, and passing notes are short;
- the whole lick fits within 4 frets;
- bends are on the top four strings, a whole step, or the ♭3→3 curl;
- hammer-ons, pull-offs, slides and releases follow a note on the same string;
- at most 4 notes per beat, and the last note rings for at least a beat.

The tests fail if any entry breaks a rule.

When the band runs, the generator builds every two-bar phrase it can: whole licks, two cells joined (if the jump between them is small), and single cells. That gives about 210 phrases. For each call, it scores them against the chords: strong beats, long notes and the landing note should be chord tones. It then picks one at your level, avoiding the last few, and moves it to your key.

### The amp

The lead guitar goes through an amp. The built-in one is a waveshaper drive into a cabinet EQ. For a real amp tone, open **Sound and amp**, pick **Neural (NAM)**, and load a `.nam` capture: free ones are on tone3000.com. The page stores the capture in the browser (IndexedDB), so you load it once. It turns on **Add a cabinet** by itself when the capture's metadata says it's amp-only.

`vendor/nam/` holds three files from the npm package `neural-amp-modeler-wasm@3.2.0` (MIT, © TONE3000; see `vendor/nam/LICENSE`):

- `index.js`, the loader;
- `nam-worklet.js`, the AudioWorklet;
- `nam-engine.wasm`, Steve Atkinson's NeuralAmpModelerCore compiled to WebAssembly.

The engine needs no special server headers. Captures are made at 48 kHz. If your audio device runs at a different rate, the page says so, and the tone may be slightly off.

### Grading

The note tracker reports picked notes. Some notes aren't picked: the top of a bend, a hammer-on, a slide. The grader also counts any pitch the detector holds for 60 ms. It then lines up what you played with the lick, in order, using an alignment that tolerates extra notes. The rules:

- A bent note also counts if the mic only heard the fret under it. The tip then says "bend higher".
- Hammer-ons, pull-offs and releases are optional.
- You pass with 80% of the other notes.
- Timing doesn't affect the score. It's reported as on time, early or late, corrected for your audio latency.

## Rhythm (`rhythm.html`)

Timing drills for the strumming and picking hand. The page times every attack you play (a strum, a muted chuck, a palm-muted chug) against the click, to about a millisecond. It shows where you rush, drag or scatter.

- **Exercises.** 29 patterns in four groups:
  - **Time & subdivisions:** quarters, 8ths, triplets and 16ths; the subdivision ladder (one bar of each); offbeats only; the "e" and the "a"; 3 + 3 + 2.
  - **Strumming:** the pop strum D DU UDU (the Mandopop band's pattern on the Song writing page); ballad 16ths (抒情); 6/8 ballad; rock 8ths in downstrokes; chucks on 2 and 4; the shuffle; funk 16ths; fingerpicked 8ths (分解和絃).
  - **Palm mute & metal:** downpicked 8ths; 16th chugs; the gallop and reverse gallop; chugs and stops; syncopated 3 + 3 + 2 chugs; accents in 3s over 16ths; 16ths ↔ sextuplets.
  - **Inner clock:** gap clicks (2 bars on and 2 off, or 1 on and 3 off); the click on 2 and 4 only; on beat 1 only; on the "&" only.
- **The lane** shows the pattern with strum arrows. Faint arrows are ghost strokes: the hand moves but misses the strings. It also shows chucks ✕, palm-muted picks ⊓ V, accents > and the counts (1 e & a). Each hit appears as a dot beside its step: left is early, right is late, spread 3× wider than real time. Teal is within 25 ms, amber within 45, red further. Extra hits get a ✕, missed steps a dashed ring.
- **Click.** Every beat, a gap click, 2 & 4, beat 1, or the "&". **Drums** swaps the click for a groove that follows the same choice. In the gap's silent bars the drums drop out too.
- **Tempo ladder.** Two clean passes in a row (one for long patterns) take the tempo up about 4%; two rough ones take it down. A clean pass needs:
  - at least 95% of the hits;
  - at most one extra;
  - an average within ±20 ms of the beat;
  - a spread under ±20 ms.

  The next time you open an exercise, it starts at the tempo of your last clean pass.
- **Report.** Every hit plotted over the run, with the silent bars shaded and a running average showing drift. Your average offset at each place in the beat (the "&" or the "a" being late is the usual one). Tips cover:
  - rushing or dragging;
  - scatter;
  - ghost strokes that hit the strings;
  - sound in the rests;
  - accents that don't stand out;
  - for gap clicks, the tempo you drifted to and how far off it left you.
- **Progress.** Recent runs and best clean tempos are kept in `ff.rhythm`. Minutes and run scores also go into the day log, so rhythm practice counts toward the Daily session's streak. Each run also updates the Daily session's skill model and tempos. The session's Rhythm block then picks up where you left off.

### Timing offset (latency)

The click takes time to reach your ears, and your guitar takes time to come back through the input. The page takes that delay off every hit. Measure it once per setup in the **Timing offset** card:

- **Measure by playing.** Play a muted strum with each of 16 clicks; the typical offset becomes the correction. This also sets your own habit of playing slightly ahead of or behind the click as zero.
- **Loopback.** The input listens to the clicks themselves: laptop speakers into the mic, or an interface with loopback on. This measures the equipment alone. Turn loopback off again before you play.
- **− / +** nudge it by 1 ms.

Until it's measured, the page estimates the delay from what the browser reports.

### How the timing detection works

`js/onset.js` runs in an AudioWorklet, so it sees every sample with its exact time on the audio clock. It splits the input into six bands, about an octave each. An attack is a sudden rise of each band's 6 ms level above the *loudest* level in the 6–24 ms before it. A ringing or distorted chord pulses and beats, but it never rises above its own recent peaks, so only a real attack counts. A soft strum right after an accented one still counts, because its top end is new. The attack time is then the first 1 ms step that rose well above the previous 12 ms. In a strum that's the first string the pick hits.

The tests use synthetic notes, strums and palm-muted chugs, clean and through a high-gain clipper. They check that every attack is found, that nothing extra is, and that 90% of attacks are timed within 1–2 ms. The detector was also run on GarageBand's acoustic, funk and distorted rock guitar loops, to check that real strums stand out from the noise between them.

- **Hit sensitivity** sets how big a rise counts. Raise it if soft strums are missed; lower it if one strum counts twice. The *attacks heard* light flashes for every attack, so you can tune it by strumming.
- **Headphones.** A mic that hears the click would count it as your hits. The count-in checks for this. If the input heard every count-in click at the same delay, the page tells you.

## Song writing 寫歌 (`write.html`)

A sketchpad for Mandarin ballads (抒情), Mandopop (流行) and rock (搖滾). You pick chords, write lyrics line by line, and the page sets each line to a melody that moves with the tones of the words. A band plays it all back.

- **Song form.** Intro, verse (主歌), pre-chorus (導歌), chorus (副歌), bridge (橋段), outro. *Verse 2*, *Chorus 2* and so on play the same tune with the **2nd-time lyrics**, so you can check that the new words fit the old melody. Add, remove or reset parts in the form strip.
- **🎲 New chords.** Every click (or <kbd>G</kbd>) writes a new progression for the part, learned from 691 Chinese pop songs. See [The chord generator](#the-chord-generator-new-chords) below.
- **Chords.** Written as 簡譜 numbers (1, 6m, 5/7, ♭7) so they work in any key. Each part starts from a classic progression: 卡農 Canon (with a walking bass), 王道 4536, 1564, 6415, the major-3 heart-tug, the 2345 climb, 4 → 4m, ♭6-♭7-1, and more. Click a chord for swaps (add9, maj7, sus4, slash chords, borrowed chords), each with what it does. Or type your own.
- **The band** has a groove per style: fingerpicked clean guitar and a pad for ballads, D D U U D U strumming and an 8-beat for Mandopop, palm-muted then open power chords for rock. Verses are lighter than choruses, and the drums fill into the next part. A guide voice (or the lead guitar) sings the melody.
- **✨ Suggest** writes a melody for a line. It picks a rhythm (with breaths at spaces and commas, and a long last note), then searches the pitches. It favors chord tones on strong beats and steps over leaps. Over a chord from outside the key it sings the chord's note, not the key's: ♯5 over a major 3, ♭6 over 4m, ♭7 over ♭7. The pitch moves the way the tones go from one syllable to the next. It may end a line on a short 拖腔 (melisma). Each click gives a new idea. *Follow the tones* sets how strict it is.
- **● Record** plays the line's chords with a one-bar count-in. Play or hum the line, and your notes are snapped to 16ths. The words are laid on your notes in order. While you record, it's drums only by default, so the mic doesn't hear the band.
- **Edit by hand.** Click the lane to add a note. Click a note, then use ↑ ↓ to move it in the scale (Shift for a half step), ← → for the next note, `[` `]` to make it shorter or longer, M for 拖腔, Delete to remove it. The notes are colored by the chord: root red, 3rd amber, 5th blue.
- **Tone fit (倒字 check).** Mandarin listeners hear part of a word's tone in the melody. If the tune moves against the tones, a word can sound like another one. Each pair of syllables is checked: for example, a 3rd tone followed by a 1st wants the melody to go up. Red links mark leaps the wrong way, amber links mark steps. Below the lane, the page explains the worst ones. The pinyin is colored by tone and includes the spoken tone changes: 3 + 3 → 2 + 3, 一 and 不. Tap a syllable to fix a character the page reads wrong (行 háng, 了 liǎo).
- **押韻 Rhyme.** Each line's last syllable is sorted into one of the 十三轍, the 13 rhyme groups singers use: 發花, 梭波, 江陽, 中東 and the rest. The page labels the rhyme scheme (A, B…) and says whether the line ends on a level (平) or oblique (仄) tone. Each group has a bank of lyric words: click one to put it at the caret.
- **靈感 Spark** suggests a scene, an object, a feeling and an angle when you're stuck.
- **Lead sheet.** Shows the whole song as text: chords, 簡譜 and lyrics. You can copy it or download it as .txt. **Back up** saves the song as .json, and **Restore** loads it back. Songs are saved in this browser.

### The chord generator (🎲 New chords)

Each click writes a new progression for the part you're editing, as long as the part is. It comes from a model of what real Chinese pop songs do, held to a few rules.

- **🎲 New chords** (or <kbd>G</kbd>) writes one. **‹ Back** and **Forward ›** step through the ones you've had for that part.
- **♾ Jam** loops the part, and each time round it plays new chords. Hum or play over it and stop when one grabs you: the chords you stop on stay in the song. Your melody keeps playing over the new chords, so it's also a way to hear a tune reharmonized.
- **🔒 Lock a bar**: click a chord, then *Keep this bar when I ask for new chords*. The generator writes the rest around it, including the bars that lead into it.
- **Bright 大調 / Wistful 小調** leans on songs in major or minor keys. In the minor mood, half the choruses open on 6m; in the major mood about one in eight do.
- **Familiar / Balanced / Adventurous** sets how far it strays from the most common moves, and how many chords from outside the key it may use (Familiar allows one per 8 bars).
- **7ths, sus, add9 / Plain chords**: plain chords turn the colors into triads but keep slash basses (5/7, 1/3).
- Under the buttons, the page says where the progression has been heard before: *Familiar: the verse of 《九百九十九朵玫瑰》 (邰正宵) has these exact chords, and so do 4 other songs*, or *Fresh: no song in the data shares more than two bars in a row with it*.

**The data.** [POP909](https://github.com/music-x-lab/POP909-Dataset) (Wang et al., ISMIR 2020, MIT license) is 909 Chinese pop songs, with Jay Chou (周杰倫) and JJ Lin (林俊傑) the two artists with the most songs. Dai, Zhang & Dannenberg ([hierarchical-structure-analysis](https://github.com/Dsqvival/hierarchical-structure-analysis), MuMe 2020, MIT) re-aligned its chords to bar lines and labelled every song's structure. `tools/gen-chorddata.py` turns that into `js/chorddata.js` (149 KB): each song's chords bar by bar, in 簡譜 degrees (minor keys from their relative major, as on this page), and by part. It keeps the 691 songs that stay in one key and in 4/4. The labelling code says uppercase letters are melodic phrases in order of appearance, X a phrase that doesn't repeat, lowercase parts have no melody, and i and o are the intro and outro. It doesn't say which letter is the chorus, and the paper's host wasn't reachable from here, so we tell from the melody: across the corpus A sits 1.9 semitones below a song's average pitch and B/C 1.2–1.5 above. So A is the verse, the highest repeated phrase after it is the chorus, and a phrase that leads into the chorus is the pre-chorus. To rebuild:

```bash
git clone --depth 1 https://github.com/music-x-lab/POP909-Dataset
git clone --depth 1 https://github.com/Dsqvival/hierarchical-structure-analysis
python3 web/tools/gen-chorddata.py POP909-Dataset hierarchical-structure-analysis > web/js/chorddata.js
```

The song titles and artists are in Simplified Chinese in POP909, and the app writes all Chinese in Traditional, so convert the file afterwards (see [Traditional Chinese](#traditional-chinese) below).

**The model** (`js/chordgen.js`) is a Markov chain over bars: the next bar given the part and the two bars before it, backing off to fewer bars and then to the chords of the whole corpus. It uses interpolated absolute discounting (Ney, Essen & Kneser 1994, the smoothing family that Chen & Goodman's 1999 survey found best), and each pattern counts once per song, so a chorus sung four times counts as one habit. We didn't use a neural network. The largest open-source chord generator, [ChordSeqAI](https://github.com/StudentTraineeCenter/chord-seq-ai), trains a transformer on 22,367 songs from Ultimate Guitar, and 691 songs is too few for that. A counted model can also be steered exactly, can say where its chords come from, and runs instantly with no download.

**The rules.**
- **Locks and endings.** Following Pachet, Roy & Barbieri, *Finite-length Markov processes with constraints* (IJCAI 2011), each step is weighted by how likely the rest of the part can still meet the locks and the endings. Endings mean how phrases and parts end in the data: pre-choruses end on 5 more than other parts do. This is worked out backwards over a one-bar version of the model.
- **Phrases.** Parts are built from 4-bar phrases, and a second phrase repeats the first one's opening as often as POP909's do. Back-to-back chorus phrases repeat exactly 24% of the time and keep 3, 2 or 1 opening bars 24%, 15% and 13% of the time. Verses are freer.
- **No copying.** A progression that repeats 6 or more bars of one song in a row is thrown out and written again. This is in the spirit of Papadopoulos, Roy & Pachet, *Avoiding plagiarism in Markov sequence generation* (AAAI 2014).
- **No standing still.** Three identical bars in a row are avoided outside intros and outros. That happens in only 1% of POP909's choruses.

We read the two Pachet papers as abstracts only; their full text wasn't reachable from here.

**Checked on real songs.** `test/chordgen.test.js` holds songs out of training (5-fold, by song) and measures how well the model predicts their next bar, as perplexity (lower is better):

| Model | Perplexity on unseen songs |
|---|---|
| How common each bar is, overall | 58.2 |
| … in that part of the song | 61.8 |
| + the bar before | 48.5 |
| + the two bars before (the generator) | 49.6 |
| My first version: Witten–Bell, every repeat counted, three bars before | 139 |

The first version got worse the more context it had, and the held-out test caught it. Counting patterns once per song and discounting fixed it. Three bars of context still did slightly worse than two (51.8), so the model uses two, and the phrase rule supplies the longer structure.

Compared with the progression list it adds to: the list's 17 progressions contain the opening 4 bars of **4.1%** of the unseen songs' verses and choruses. 400 generated per part contain **9.3%**, so it reaches more of what real songs do, and it never runs out.

**What didn't work: artist flavors.** We tried leaning the model toward Jay Chou's or JJ Lin's songs. Their chord palettes do differ: Jay Chou uses 4m and a major 6 more than the corpus, JJ Lin uses more 3m and 3m/7. But with 17 and 8 songs in the data, leaning on an artist's other songs never predicted their held-out song better than the whole corpus did. Every strength we tried was worse (perplexity 42.5 → 42.8 for Jay Chou, 87.6 → 88.1 for JJ Lin at the lightest). So the page doesn't offer an artist style, because it wouldn't sound like them. The major/minor mood, with hundreds of songs on each side, does make a difference you can hear.

Run `node web/test/chordgen.test.js` to see these numbers. It takes about 30 seconds.

### Traditional Chinese

All the Chinese on these pages is in Traditional characters (Taiwan standard). `tools/s2t.py` converts a file from Simplified the way [OpenCC](https://github.com/BYVoid/OpenCC)'s `s2tw` setting does, using OpenCC's own dictionary files (Apache-2.0), with nothing to install: longest phrase first, then single characters, then Taiwan's character forms. A character with more than one Traditional form is decided by the phrase around it, or else takes its first form. `--report` lists those for checking by hand. Nine needed fixing: 髮如雪 (hair, not 發), 酒矸倘賣無, the surnames 郁 余 岳, and the mainland names 李曉杰 李袁杰 and 陳慧嫻. The pinyin table (`js/pinyin-data.js`) keeps both scripts, so lyrics typed in either still get the right tones.

```bash
curl -O https://raw.githubusercontent.com/BYVoid/OpenCC/master/data/dictionary/{STPhrases,STCharacters,TWVariants,TWVariantsPhrases}.txt
python3 web/tools/s2t.py --dict . --fix 发如雪=髮如雪 --fix 酒干倘卖无=酒矸倘賣無 --fix 郁可唯=郁可唯 --fix 马郁=馬郁 \
  --fix 余静=余靜 --fix 岳思思=岳思思 --fix 李晓杰=李曉杰 --fix 李袁杰=李袁杰 --fix 陈慧娴=陳慧嫻 web/js/chorddata.js
```

### Where the pinyin comes from

`js/pinyin-data.js` lists the pinyin and tone of the 20,924 characters in the CJK Unified Ideographs block (U+4E00–U+9FFF), traditional and simplified. It was generated once by `tools/gen-pinyin.swift`, which uses macOS's own Mandarin transliterator (`CFStringTransform`), so nothing was downloaded. To rebuild it on a Mac:

```bash
swift web/tools/gen-pinyin.swift > web/js/pinyin-data.js
```

The data gives each character a single reading. `js/zh.js` adds the readings that lyrics need most: 長 cháng by default but zhǎng in 長大, 少年, 音樂, 重來, 瞭解, 覺得 and about 100 other words. It also applies the tone changes of speech.

## Looper (`looper.html`)

A four-track looper for building music out of your own playing: lay down a bass line, chords and a riff, then solo over them. The page tells you which key the loops are in and which scale to solo with. With **Chords to follow** it shows a progression in time with the bars, so you can record it from the screen and then solo over it (see [below](#chords-to-follow)).

- **Tempo or Free.** In **Tempo** mode, loops snap to bars of a tempo (40–240 bpm, 3/4 to 7/4), with an optional count-in, click and drum groove: rock, half-time, four on the floor, funk 16ths, shuffle or a rim-click ballad. In **Free** mode there's no tempo: your first loop sets the length (the *cycle*) that every later loop snaps to. Once a loop exists, the tempo is locked.
- **One button per track**, as on a looper pedal: record → play → overdub → play. **New loops** can run until you press again (ending on the nearest bar line) or stop by themselves after 1, 2, 4 or 8 bars. **Then** sets what happens when a loop closes: play it, go straight into overdub, or select the next track.
- **Hands-free.** Your hands are on the guitar, so a recording can start and hand over by itself:
  - **Start: When I play.** Press (or tap a pedal) to arm the track; it shows *Listening*. Recording starts on your first pick attack. If nothing is playing yet, the bar grid, click and drums start on that note too, at the tempo you set. If loops are already playing, it starts on the bar line, by the same rule as a press. The attack detector is the Rhythm page's (`js/onset.js`), listening above the Input card's noise gate (press *Auto-set* in a quiet room). SooperLooper has the same idea as its *Record Threshold*, which starts recording once the input level crosses a threshold, on that sample. We use attacks rather than level, so hum or a ringing string can't start it, and we start 5 ms before the attack, from the input buffer, so the pick's attack isn't clipped.
  - **Then: Record next** (chain mode). When a loop closes, the next empty track starts recording on that same bar line, or, with *When I play*, listens from then on. Give each track its own length with its **Bars** menu (say 4, 4, 2, 2): one press and you build the whole stack while playing.
  - **Count-in** of 1, 2 or 4 bars, to get your hands into place after pressing.
- **Undo / Redo.** Every overdub is a layer of its own. Undo takes the last one off, and pressing it during a recording cancels the recording. Undoing a track's first recording empties it, and Redo brings it back in time with the others.
- **Per track:** mute, solo, **Rev** (backwards), **½×** (an octave down and twice as long) and **2×** (an octave up), **×2 length** (the loop repeated, so you can overdub a different second half), volume, pan, a dotted-8th **Echo** in time with the tempo, **Room** reverb, and **Fade**. Fade is the feedback while you overdub: at 75%, the old layers lose a quarter each pass, so the loop slowly turns into what you're playing now. Loops of different lengths (3 bars against 4) stay locked together.
- **What to play over it.** After each recording, the page measures how much of each note is in the audible loops and names the key. It shows a scale to solo with (minor or major pentatonic first, then the mode the loops' own notes point to: Dorian for a major 6th in a minor key, Mixolydian for a ♭7 in a major key, and so on) and draws it on the neck, box 1 to 5.
- **Hear yourself.** With an audio interface, *Play my guitar through the page* sends your guitar through a dry, clean, crunch or lead amp, and the loops record that tone. It's off for a microphone, which would feed back.
- **Download the mix** renders all the loops, their effects and the drums to a WAV file. It runs until the loops come round together (at least 12 s, at most 3 min). Loops aren't saved in the browser: they stay in the tab until you close it, and the page asks before you leave.
- **Footswitch.** Keys: <kbd>Space</kbd> = the selected track's button, <kbd>1</kbd>–<kbd>4</kbd> select, <kbd>Z</kbd> undo, <kbd>Y</kbd> redo, <kbd>R</kbd> reverse, <kbd>H</kbd> ½×, <kbd>D</kbd> ×2, <kbd>M</kbd> mute, <kbd>S</kbd> solo, <kbd>T</kbd> tap tempo, <kbd>K</kbd> click, <kbd>Enter</kbd> play/stop all, <kbd>Esc</kbd> stop. A Bluetooth page-turner pedal works too: its right switch (PageDown or →) is the button, its left (PageUp or ←) is undo.

### How the loop engine works

`js/looper-worklet.js` runs in an AudioWorklet. The page sends it each action with an exact frame on the audio clock, so loops wrap on the sample and never drift apart. The design follows [SooperLooper](https://github.com/essej/sooperlooper) by Jesse Chappell: we read its `doc/html/doc_commands.html`, `doc_sync.html` and `parameters.html`, and its `src/looper.cpp` and `src/plugin.cc`.

- **Quantizing.** Recordings start and stop on a cycle boundary (the bar), and a loop is always a whole number of cycles. Overdubs are never quantized, as in SooperLooper. Our addition: a press up to 0.15 s *after* a bar line still counts as on it. The worklet keeps the last ~6 s of input in a ring buffer, so it can start the recording in the past.
- **Crossfades.** SooperLooper fades every operation over 64 samples by default. We use 3 ms (144 samples at 48 kHz), because 64 samples is a tenth of the low E's period and can click on a loud low note. The seam is closed by recording one fade past the end and crossfading that run-on into the loop's start, so a note ringing across the seam carries on instead of being cut. Overdub punch-ins and punch-outs, and switches of reverse or speed, are crossfaded the same way.
- **Feedback.** It works as in SooperLooper (default 100%): while you overdub, it scales the old loop on every pass, from the first one. SooperLooper multiplies the samples in place. Here each pass is its own layer with a gain, so the sound is the same and Undo can still give the older layers their level back.
- **Latency.** SooperLooper compensates input and output latency separately. We use one number, the round trip: you hear frame *f* a moment late, play along with it, and your playing arrives later still. So input arriving at frame *g* is written at loop time *g* minus the round trip. The value comes from the **Timing offset** you measured on the Rhythm page if there is one, else the browser's estimate. The Looper's own card can nudge it.

### How the key is found

`js/looper.js` builds a pitch-class profile (*chroma*) of the loops: each spectral peak between 60 Hz and 2 kHz adds its magnitude to its semitone (Fujishima, *Realtime chord recognition of musical sound*, ICMC 1999). A **harmonic sieve** first lowers any peak at 3, 5, 6 or 7 times a stronger one below it. A guitar's overtones are strong: the 3rd harmonic of an A is an E, and without the sieve an Am7 vamp reads as E minor. The profile is then matched to the 24 Krumhansl–Kessler key profiles (Krumhansl & Kessler, *Psychological Review* 89, 1982; Krumhansl, *Cognitive Foundations of Musical Pitch*, 1990): this is the Krumhansl–Schmuckler algorithm. The profile values are music21's (`music21/analysis/discrete.py`, `KrumhanslSchmuckler`), a secondary source: we didn't check them against the 1982 paper itself.

A relative major and minor (C major and A minor) have the same notes, so the profiles often can't separate them. When the two best keys are relatives within 0.15 of each other, we break the tie with a rule of our own: the loops' opening bass note decides, because a loop usually starts at home. The bass is found by subharmonic summation (Hermes, *Measurement of pitch by subharmonic summation*, JASA 83, 1988). This handles the low E's weak fundamental, which can sit 20–30 dB under its 2nd harmonic. The card always names the relative key too, since the same scales work over both. The scale suggestions are rules, written out in `suggest()`.

**Hands-free, checked end to end** in Chromium, with a fake mic playing real guitar notes. *When I play* plus *Record next*, with tracks of 2, 1, 1 and 1 bars, took one press: track 1 started on the first note (and the grid and drums with it), and each track took over exactly on the bar line. The recorded loop starts 5 ms before the attack the detector reported: the level profile from the loop's first sample matches the file's own, read from 5 ms before that attack.

**Checked against:** ten synthetic chord progressions in eight keys, including Am F C G, which K–S hears as C major and either reading is fair; the six real guitar recordings in `test/data`, where the strongest pitch class and the bass note of each are right; and an E + G + E chord of real strings, which reads as E minor. The loop engine is tested sample by sample, with a real low E through it at a 23 ms round trip: it plays back exactly, with no click at the seam.

### Chords to follow

You get a chord progression on screen and play it into track 1 as it comes round. Then you solo over your own rhythm part on tracks 2–4.

- **Turn on *Chords to follow*.** Pick a progression: blues (12-bar, quick change, minor), ii–V–I, the Andalusian cadence, I–♭VII–IV, or any of the Song writing page's (Canon, 4536, 1564, 6415, and the rest). Pick a key. Or type your own chords, with letters (`Am | F | C G | E7`) or 簡譜 numbers (`6m | 4 | 1,5 | 3`). Use `|` between bars; with no `|`, each chord gets a bar. Typed letter names set the key menu themselves. **🎲 New chords** (<kbd>C</kbd>) writes a 4-bar progression from the same model as the Song writing page.
- **Follow it.** The panel shows the chord **now**, big enough to read from a music stand, with its notes. It shows the **next** different chord with a countdown in beats, and the chart with the bar that's playing. It turns amber on the beat before a change. During the count-in it shows *Get ready* and the first chord.
- **One loop, the whole progression.** While you follow chords, a new loop is as long as the progression (a 12-bar blues records 12 bars), unless the track's own **Bars** says otherwise. The chords start with the first loop, so they stay lined up with what you recorded. They're locked once a loop exists; **Clear all** unlocks them.
- **Solo over it.** The key card takes its key from the chords, not from the audio. It suggests scales for the whole progression as before. Under that, it says what to land on over the chord that's playing now: its tones, the 3rd and 7th first, plus a scale for the notes in between. On the neck, the chosen box shows the current chord's tones in colour, changing with the chords: root red, 3rd amber, 5th blue, 7th purple, each labeled R, ♭3, 5, ♭7. The rest of the box is dim. A chord tone the box's scale doesn't have, such as G♯ over E in A minor, is added inside the box's frets with a dashed ring.

**How each chord's scale is chosen** (`js/progression.js`, `guide()`).

- *Where it comes from.* It follows [Impro-Visor](https://github.com/Impro-Visor/Impro-Visor) (Keller et al., Harvey Mudd College, *Impro-Visor: An Interactive Tool for Learning Improvisation through Composition*). We read its chord vocabulary, `vocab/My.voc`. For each chord it lists the chord tones, color tones, approach tones, a priority, and scales, best first. The priority for C7 is B♭ E G C: the 7th and 3rd come first. Its advice sorts every note into chord, color, approach or other tones.
- *A chord in the key* takes the key's mode on its own root. My.voc lists these first: major or Lydian for a major triad, Dorian, Aeolian or Phrygian for a minor one, Mixolydian for a 7th, and Locrian for m7♭5. This is chord-scale theory (Nettles & Graf, *The Chord Scale Theory & Jazz Harmony*, 1997; we went by the theory as Impro-Visor encodes it, not the book itself).
- *A chord outside the key* takes the key's notes, changed where the chord changes them. That's the rule the Song writing page's melodies use (`SongTheory.alterations`), and it's kept when the result is still a mode of a major scale: B♭ in C gives B♭ Lydian. Otherwise:
  - A dominant 7th that resolves a 5th down keeps those changed notes. E7 → Am gives E Phrygian dominant, and A7 → Dm gives A Mixolydian ♭6.
  - Any other dominant 7th takes Mixolydian, Impro-Visor's first choice for a 7th chord. This covers the IV7 of a blues.
  - A chord the parallel minor key has is borrowed from it. Fm in C gives F Dorian, and A♭ gives A♭ Lydian. For Cm, My.voc lists "G harmonic major", the same relation.

**How the key is found.** The progression's notes are weighted by how long each chord sounds, plus the bass once more. They go through the Krumhansl–Schmuckler key finding above, limited to the major key the chords are written in and its relative minor. The first chord's bass breaks a tie between those two. `test/progression.test.js` checks this on the 691 POP909 songs in `js/chorddata.js`, each labeled major or minor:

| Method | Whole song | Verse alone | Chorus alone |
| --- | --- | --- | --- |
| Best of all 24 keys (what the audio analysis does) | 87.8% | 77.0% | 62.8% |
| The first chord is home | 86.3% | 87.6% | 74.4% |
| The written key or its relative minor | 93.3% | 89.9% | 81.9% |
| **The same, with the first bass as tie-break (used)** | **94.5%** | **90.9%** | **82.2%** |

The chart's layout follows a lead sheet. The idea of showing the next chord before you hear it, with a countdown, is [JamPilot](https://sourceforge.net/projects/jampilot/)'s (MIT), which shows chords ahead of time from live audio.

**Not checked end to end:** recording a loop while the chart follows it. The headless browser here couldn't run the audio, so only the page itself was loaded and its controls tried. The timing comes from the same bar grid the loops use, and the chord at each beat is tested in `test/progression.test.js`.

## Tone lab (`tonelab.html`)

Turn a guitar's knobs, its pickup switch and an amp's knobs, hear the result, and watch the waveform change at each stage on the way to the speaker.

- **Two sources.** **Modelled guitar** plucks a modelled string: a single note, a chord, a power chord or a short blues lick. You can set where you pick, how hard, and how sharp the pick is. Tick **Loop it** to keep it playing while you turn knobs. **My guitar** sends your own guitar, through an audio interface, into the modelled amp. Your guitar's knobs are then the real ones, so only the amp is modelled. Use headphones.
- **Guitars.** Les Paul style (two humbuckers, a volume and tone for each, a 3-way switch, modern or ’50s wiring), P-90 guitar (the same wiring with P-90s), Strat style (5-way switch, master volume, Tone 1 for the neck and middle, Tone 2 for the bridge) and Telecaster style (3-way, volume, tone). The **Cable** slider sets the cable's capacitance.
- **Amps.** Fender-style clean (after a blackface Twin Reverb), Marshall-style crunch (after a JCM800 2203), Vox-style chime (after an AC30 Top Boost) and BOSS Katana style (Clean, Crunch, Brown, Lead, Acoustic, on the KATANA's knobs). The **Speaker cabinet** tick box turns the cabinet on and off. **Listening level** only changes how loud you hear it: it comes after the amp, and a limiter keeps it safe.
- **The views.**
  - *The waveform at each stage*: the string at the pickup, the guitar's output, after the pre-amp, and at the speaker, with peak volts.
  - *Oscilloscope*: any one stage, big, triggered so a steady note stands still. Freeze it with <kbd>F</kbd>.
  - *Spectrum*: the guitar's output and the speaker's sound.
  - *Frequency response*: the guitar, the tone stack, the cabinet and all three together, redrawn as you turn knobs.
- **Keys:** <kbd>Space</kbd> plucks again, <kbd>Esc</kbd> stops, <kbd>F</kbd> freezes the scope. Knobs: drag up or down (hold Shift for fine steps), use the wheel or the arrow keys, or double-click to reset.

### How the model works

`js/tonelab.js` holds the model, with no DOM. `js/tonelab-app.js` turns it into Web Audio nodes.

- **Strings.** Each note is a sum of its vibration modes. A stiff string's partials are stretched: f<sub>n</sub> = n·f<sub>0</sub>·√((1 + Bn²)/(1 + B)) (Fletcher, *Normal vibration frequencies of a stiff piano string*, JASA 36, 1964). The pluck is a triangle at the pick point, softened by the pick. Each mode decays at its own rate in dB/s, a + b·f.
  - **B and the loss are fitted to the real electric low E** in `test/data/guitar-electric-E2.s16`, and `test/tonelab.test.js` fits them again from the recording. It finds B = 3.8×10⁻⁵ against the model's 4.4×10⁻⁵. The partials fall an average of 16.1 dB/s between 0.3 s and 1.05 s, against 14.5 dB/s in the model.
  - These replace a first fit (B = 1.35×10⁻⁴, 3 + 0.0068·f dB/s) that searched too narrow a band for the stretched upper partials and used windows that ran into the note's quiet tail. That fit was 3× too stiff, and its partials rang 3× too long.
  - A real string decays faster still in its first 0.3 s, because its two planes of vibration trade energy. The model uses one rate per partial.
- **Pickups.** A pickup senses the string's velocity where it sits: mode n is weighted by sin(nπd/L), d being its distance from the bridge. The weight is averaged over the pickup's magnetic window, and over both coils of a humbucker. This is why the neck pickup, near a quarter of the string, nearly loses the 4th harmonic, and why Strat positions 2 and 4 sound hollow.
- **The guitar circuit** is solved node by node (complex nodal analysis) at every frequency:
  - Each pickup is an EMF behind its coil's resistance and inductance, with its winding capacitance across it.
  - Then come the volume pots (audio taper, 10% at half-way), the tone pots and 22 nF capacitors, the cable, and the amp's 1 MΩ input.
  - Gibson wiring has a volume and a tone per pickup. The switch picks the volume pots' wipers, so in the middle position one volume at 0 silences both. ’50s wiring takes the tone from the volume's wiper.
  - Fender wiring switches the pickups to one master volume, with the tones on the switched node.
  - The page plays each pickup's response as a convolution. The impulse response is the inverse FFT of the circuit's response, rolled off above 19 kHz and delayed 0.7 ms so it has no echo. The test checks that its spectrum is the circuit's.
- **Tone stacks.** These are Yeh & Smith's closed form for the Fender/Marshall/Vox tone stack (D. T. Yeh and J. O. Smith, *Discretization of the ’59 Fender Bassman tone stack*, DAFx-06, 2006). The component values and the knob tapers come from Yeh's code in the [CAPS](http://quitte.de/dsp/caps.html) plugin suite, which [guitarix](https://github.com/brummer10/guitarix) uses too: Twin Reverb AA270, JCM800 2203, AC30 (CAPS marks it approximate) and Bassman 5F6-A. The test solves the same circuit node by node, at every setting of every stack, and gets the formula's answer to 0.0000 dB.
- **Gain stages.** Each triode stage is a coupling high-pass, then a gain, then an asymmetric soft clip, then a roll-off. The clip is softer on the side where the grid conducts and harder at cutoff. The power amp clips symmetrically, and an EL84's single-ended lean is added for the Vox. Each amp's stages are in its circuit's order (the Marshall has two stages and a cathode follower before its tone stack). This block approach is from Pakarinen & Yeh, *A review of digital techniques for modeling vacuum-tube guitar amplifiers* (Computer Music Journal 33(2), 2009). The clipping uses tanh curves, not a fitted tube model. In the browser they're WaveShaperNodes, 4× oversampled.
- **Cabinets** are a handful of filters each: a bass cut below the speaker's resonance, a bump at that resonance, a dip in the low mids, a presence peak at 2–3 kHz and a steep treble roll-off. They're our approximations, not measured impulse responses.

**What the tests check** (`node web/test/tonelab.test.js`):

- The stacks: the closed form against nodal analysis, the Fender mid scoop, and the bass cut.
- The guitars' loaded resonance:
  - every position of every guitar falls between 1.8 and 5.5 kHz;
  - with 500 pF of cable: Les Paul about 3 kHz, P-90 about 2 kHz, Strat 3.8 kHz (5 kHz in positions 2 and 4), Tele 3.3–3.5 kHz.
- The guitars' controls:
  - a long cable lowers the peak, and tone at 0 removes it;
  - volume at 5 loses the peak, and ’50s wiring keeps more of it;
  - the Les Paul's middle position with one volume at 0 is silent;
  - each Strat tone knob works on its own pickups.
- The impulse responses: the tail dies out inside the buffer, and the spectrum is H.
- Where each pickup sits on the string.
- The amps' distortion for a 196 Hz sine:
  - Fender: 0.2% at volume 2, 23% at 10;
  - Marshall at gain 6: 16%;
  - Vox: 0.2% clean, 15% at 10;
  - Katana: Clean < Crunch < Brown.
- The strings against the real recording, and each guitar's level (a strum peaks between 0.2 and 3 V of EMF).

**Sources and estimates.**

- *Primary:* Yeh & Smith's tone stack paper; CAPS and guitarix source code for the stack values; Pakarinen & Yeh's review; and the real recording.
- *Secondary* (the maker's figures, quoted by retailers and forums, not from Seymour Duncan's own site, which this environment couldn't reach):
  - the pickups' resistance, inductance and resonant peaks: Seymour Duncan '59 (neck 7.43 kΩ, 6.8 kHz; bridge 8.13 kΩ, 6.0 kHz), SSL-1 (6.4 kΩ, 9 kHz), STL-1B (7.6 kΩ, 8.5 kHz) and SP90-1 (8.22 and 9.35 kΩ, 4.3 and 3.8 kHz);
  - the P-90's 7.4 H, from Antiquity's listing;
  - Helmuth Lemme's 2–5 kHz range for a loaded pickup's resonance (*The Secrets of Electric Guitar Pickups*), as others quote it.
- *Our estimates:* the inductances that weren't listed, the Tele neck pickup (no published peak found), where each pickup sits on the string, the pots' audio-taper curve between its ends, the cabinets, each stage's gain and clipping levels (set so each amp cleans up and breaks up where its knobs suggest), and the EMF scale (a hard strum on a Les Paul's bridge pickup peaks near 1 V).
- *Not published:* BOSS doesn't publish the KATANA's circuits, so each Katana type borrows the nearest tube amp above: Clean the Fender, Crunch the Vox, Brown and Lead the Marshall with more gain, and Acoustic the Fender with no cabinet.

**Not checked end to end:** playing it in a browser. The audio couldn't run in the headless browser here, so the page was loaded and its controls tried, but nothing was listened to. The Web Audio graph runs the same blocks as the model's offline `runAmp()`, which the tests check.

## Les Paul tones (`lespaul.html`)

A visual explainer: one A note (110 Hz) through a Les Paul, an optional pedal and a tube amp, with a scope on every stage (guitar out, after the pedal, pre-amp tube, speaker). Every knob redraws them all.

- **Recipes** load the knobs and say what to look for: jazz clean, edge-of-breakup blues, woman tone, classic rock crunch, volume-knob cleanup, a clean boost into an amp at the edge, and a Tube Screamer lead.
- **The tube's curve** shows where your note sits: a dark band for the note as picked, a light one for a soft pick. Edge of breakup is when the dark band just reaches the bend and the light one stays on the straight part.
- **Harmonics** of the guitar's output and the speaker's, side by side, show what clipping adds.
- Below the bench: why the neck and bridge pickups differ (the string's mode shapes under each pickup), the tone knob's response at 10, 7, 4 and 0, the volume knob with standard and ’50s wiring, edge of breakup drawn on the tube's curve, and a clean boost against a Tube Screamer (its mid hump, and what each does to the amp's output).

**How it's computed** (`js/lespaul-app.js`). The note is periodic, so each stage works on one period: the linear parts (guitar circuit, pedal filters, speaker) on its first 64 harmonics, the clipping on the samples.

- The guitar circuit is the Tone lab's (see above), for one pickup at a time; the Middle position isn't drawn here.
- The amp is a single triode-like stage (asymmetric soft clip), a soft-clipping power amp and a band-pass speaker, in the block style of Pakarinen & Yeh (2009). It's a simplification, not any particular amp, so the recipe numbers are starting points.
- **Tube Screamer: unverified.** The clipping stage amplifies above about 720 Hz, by about 12× to 118× with the Drive knob; two silicon diodes round it off, and it's added back to the dry signal. These are the TS808's values as we remember them from [ElectroSmash's analysis](https://www.electrosmash.com/tube-screamer-analysis), which this environment couldn't reach to check. The tone stage is simplified to one adjustable treble cut.

## Tone lessons (`lessons.html`)

A reading page of tone lessons, each linking to the page in the app that shows it (Les Paul tones or the Tone lab):

1. A Les Paul's four knobs and switch: what each does, and why the neck and bridge, the tone knob and the volume knob sound the way they do.
2. Three ways to use them: two preset sounds on the switch, blending in the middle position (and why one volume at 0 there silences both), riding the volume.
3. Recipes, from jazz clean to hard rock lead, with settings for the app's amps.
4. Edge of breakup, with where it is on each of the app's amps.
5. Clean boost, treble booster and Tube Screamer (the Tube Screamer figures are marked unverified, as on the Les Paul tones page).
6. Why turning the guitar down at the edge of breakup costs less loudness than it takes off: the amp compresses. The table (−12 dB in gives −11.5 dB out clean, −9.5 dB at the edge, −0.4 dB saturated) is measured on the Tone lab's models, and `test/tonelab.test.js` checks it.
7. Changing the dirt without changing the level: set the amp at the rhythm setting, gain vs master, ’50s wiring or a treble bleed, a level control in the effects loop.

## Beginner course (`course.html`)

A course from never having held a guitar to blues (track B) or rock (track R): 41 lessons in four groups,
Foundations (F01–F15), shared lead technique (T01–T02) and the two tracks. The plan is in
[`curriculum/`](../curriculum/README.md): every lesson's card is in `CURRICULUM.md`, and the engine work
and how it's split are in `BUILD-PLAN.md`. Engine package **E1** is the course core and the map; **E2** is the
lesson player (`lesson.html`, below). The lessons themselves aren't written yet, so every lesson on the map
shows **Being written** or **Locked**. `lesson.html?id=_demo` opens a demo lesson that uses every step type.

- **The map** lists each lesson with its minutes and its state. A lesson is **open** when every lesson it needs
  is passed, **locked** until then (the tile says what it still needs), and **passed** once each of its gate
  steps has passed. The gates can pass in one sitting or over several. **Continue** opens the lesson you were in,
  or else the first open lesson: Foundations first, then the shared lessons and the track you chose, then the
  other track. Choosing a track only sets that order. You can take both.
- **A passed lesson stays passed.** A worse retry doesn't lock what it opened. A gate you rated yourself (no
  microphone) marks the lesson *self-rated* on the map.
- **Progress** is kept in this browser under `ff.course`: per lesson, when it was started and passed, and per step
  whether it has passed, the best score, the number of tries and the tempo. A malformed or edited value is
  cleaned when it's read, so a bad backup can't break the map.

### How it works (`js/course.js`, `js/course-map.js`)

- `course-map.js` lists every lesson's id, title, needs, minutes and skills. `test/course.test.js` reads the
  cards in `curriculum/CURRICULUM.md` and fails if any of them differs, so the cards stay the source of truth.
- Each lesson is a file, `js/lessons/<id>.js`, that calls `Course.lesson({...})`. Until it's written, it's a
  stub: `{ id, status: 'planned' }`. The validator checks:
  - known step types and the fields each one needs;
  - tempos, a number or `[start, gate]` between 40 and 240 bpm, with the start no higher than the gate;
  - named grading windows, and pass marks by name;
  - at least one gate, and only on graded steps;
  - rhythm patterns that exist in `rhythm.js`;
  - tab through `lickgen.check`, and chord names through a hook that E3's `chordshapes.js` fills in.

  It warns, without failing, about an explain step over about 100 words and a lesson that doesn't end with
  music.
- The prerequisite graph is checked for unknown needs, cycles (Kahn's topological sort) and a single first
  lesson, F01, from which every lesson is reachable. It also points out a need that another need already
  implies. On the current cards there are two, F15 → F09 (through F10) and R05 → F10 (through R03): both harmless.
- **Grading windows** are defined once, in `Course.WINDOWS`, from CURRICULUM.md's pass marks:

  | Window | Hits | Average offset | Spread | Extras | Source |
  |---|---|---|---|---|---|
  | `beginner` | ≥ 90% | ±35 ms | ≤ 35 ms | ≤ 1 | our starting value, to tune with real beginners |
  | `steady` | ≥ 95% | ±30 ms | ≤ 30 ms | ≤ 1 | our starting value |
  | `clean` | ≥ 95% | ±20 ms | ≤ 20 ms | ≤ 1 | `Rhythm.CLEAN`, the Rhythm page's clean pass |

  As on the Rhythm page, a run of fewer than 12 hits allows no extra stroke. Foundations use `beginner` and
  the tracks `steady`. A clean pass of notes (≥ 90% within ±60 ms) is the Daily session's, and a piece passes
  at 90% of its graded events.
- For the Daily session's course review (E5), `Progress.skills()` lists the skills of passed lessons only.

### Sources

- **When a lesson opens.** This follows Knowledge Space Theory's *outer fringe*: the items a learner doesn't
  know yet that can be added to what they know and still give a feasible state, that is, what they're ready
  to learn next. The theory is Doignon & Falmagne, "Spaces for the assessment of knowledge", *International
  Journal of Man-Machine Studies* 23 (1985), and Falmagne & Doignon, *Learning Spaces* (Springer, 2011). We
  read the fringe as the R package [kst](https://cran.r-project.org/package=kst) implements it (version 0.5-6,
  `R/kfringe.R` and `R/kneighbourhood.R`, read): the union of the differences between a state and the states
  one item away. When prerequisites are a relation between lessons, the feasible states are the sets of lessons
  that include everything they need. A lesson is then in the fringe exactly when all its needs are passed.
  The "ready to learn" reading comes from Falmagne & Doignon's chapter "Knowledge Spaces and Learning Spaces"
  ([arXiv:1511.06757](https://arxiv.org/abs/1511.06757)), *via search*: arxiv.org couldn't be reached from the
  session that wrote this, so the chapter wasn't read.
- **Gating on a score.** Open edX gates a subsection on a prerequisite "milestone" that is fulfilled once the
  prerequisite's grade reaches a minimum score (and its completion a minimum percentage). We read this in
  [`openedx/core/lib/gating/api.py`](https://github.com/openedx/edx-platform/blob/master/openedx/core/lib/gating/api.py)
  (`update_milestone`, `compute_is_prereq_met`) and `lms/djangoapps/gating/api.py`. Our gates work the same
  way, with one difference that is our choice. edX removes a fulfilled milestone when a later grade falls below
  the minimum, but here a passed lesson stays passed. Retaking a lesson is practice, and forgetting is for the
  spaced review to catch (`curriculum/README.md`, the learning research).
- **Cycles and order.** A. B. Kahn, "Topological sorting of large networks", *Communications of the ACM*
  5(11), 1962.
- **Pass marks.** `curriculum/CURRICULUM.md`, Pass marks, and the app's own `Rhythm.CLEAN` and sequence grading.

## Lesson player (`lesson.html`)

`lesson.html?id=F06` loads `js/lessons/F06.js` and runs it a step at a time: the step list on the left (✓ passed,
◆ a gate), the step in the middle, the Hearing card on the right. Engine package **E2**; the lesson format is
in `curriculum/BUILD-PLAN.md`. `lesson.html?id=_demo` (`js/lessons/_demo.js`, not on the map) uses every step type.

- **Step types** (one runner each in `js/steps/`):

  | Step | What you do | Graded by |
  |---|---|---|
  | `explain` | read one idea, with a figure: the neck, a chord box, the notes as tab | – |
  | `listen` | hear the part with the band; the tab and the neck follow along | – |
  | `quiz` | tap the answer (written items, or generated: string names, reading tab) | answers against `pass.correct` of `pass.of` |
  | `tune` | tune the six strings (or drop D), low to high | the Tuner's engine and guide: each string held within `pass.cents` (default ±3¢) |
  | `note` | play a named string, fret or note, or any open string | the note tracker |
  | `sequence` | play tab, notes or a scale box in time with the click | notes matched to the written ones (below), the tempo ladder |
  | `strum` | a rhythm pattern on muted strings or chords | `rhythm.js`'s grader on the onset detector, with the step's window |
  | `technique` | bends and slides in time; vibrato, legato, palm mute, stops | bends and slides as a sequence (a bend must reach its pitch, ±`pass.cents`, default 20¢); the others with `technique.js`'s graders |
  | `callresponse` | play back the band's two-bar licks | the Licks page's grader |
  | `improv` | a chorus over the band under one rule | the Daily session's improvising grader, plus the space metric |
  | `piece` | an original piece with the band, start to finish | strums or notes as above, passed at 90% at the gate tempo |
  | `dynamics` | play soft, then hard | each attack's level: the hard ones ≥ `pass.db` (default 6 dB) louder |

  | `ear` | answer by ear: higher or lower, major or minor, major or 7, straight or swung; play back a rhythm; tap the changes of a 12-bar | `eartest.js` (below, *Ear tests and the beginner band*) |

  `chord` and `changes` come with E3; until then the player says so and offers the self-rating.
- **Notes are graded by position.** Each written note is matched to a played note of the same pitch near its
  own time, within ±150 ms (narrower when the next note of that pitch is closer), as a maximum bipartite
  matching: no note counts twice, and an early note can't take its neighbour's match. A pass is clean with
  ≥ 90% of the notes, ≥ 90% of them within ±60 ms and the average within ±60 ms. Hammer-ons, pull-offs and
  a slide's end note only have to sound in their window; a bend's held top is measured in cents.
  Swung 8ths (`swing: true`) are written straight and expected on the swung grid, the "&" at 2/3 of the beat.
- **The pitch comes from the tracker's frames, the time from the onset detector.** The tracker's own note
  time can land on the previous attack when two notes on one string follow fast (up to about half a second
  late on a swung riff in our tests), and lessons grade every note's time.
- **The tempo ladder.** A step with `bpm: [start, gate]` starts at the start tempo (or where you last got
  to); two clean passes in a row move it up about 4% (as on the Rhythm page), two rough ones move it down,
  never outside the range. The step passes on its pass mark at the gate tempo (default: clean twice in a row).
- **The error loop.** After a pass with mistakes, if they cluster (a half bar, or else a bar, holding at
  least half of them), that spot loops on its own 10% slower until it's clean twice, then the whole thing
  plays again. Mistakes all over are left to the ladder, which slows the whole thing down.
- **Feedback fades.** While the lesson's skills are new (mastery under 0.8 in the learner model,
  `ff.learner`), every note gets a mark as you play; once they're solid, only a summary after each pass.
  **Show marks** / **Summary only** switches it by hand, and is remembered.
- **No microphone?** Graded steps offer a self-rating: *Clean*, *Almost*, *Not yet*. A gate rated *Clean*
  passes, and the map marks the lesson *self-rated*.
- **Left-handed** mirrors the neck and the chord boxes. **Play the part along with me** plays the part
  while you play it. **Stand mode** (F) works as on the practice pages.
- **The band.** A step whose piece names a groove (`piece.groove`, or `groove` on the step) gets that
  beginner groove from `band.js` (below). Otherwise its backing is a plain one built from the band's own
  drums and bass and the pad: kick on 1 and 3, snare on 2 and 4, hi-hat 8ths (swung when the step swings),
  the bass root on 1 and 3, the chord held on the pad, or a drone for an improv with no chords.
- Progress is recorded per step in `ff.course` (passed, best score, tries, tempo) through `Course.Progress`.

### How it's tested

`test/steps.test.js` plays each graded step of the demo lesson right and wrong, as audio, through the app's
own detectors (`NoteTracker`, `OnsetDetector`) and the graders the runners use, fed as the browser feeds them
(`test/lib/render.js` renders a step's expected performance). The right performance must pass; a wrong note, a
missing one, notes late, a riff played straight instead of swung, a strum late or ragged, a short bend, a
slide to the wrong fret, a different lick, a solo with no space or out of the scale, soft and hard at the same
level, each must fail. The open strings are **real recordings** (`test/data/`); strummed chords are those
recordings resampled to each chord note, as a sampler plays them. Other notes, bends and slides are
synthetic. A note for that harness: synthetic chords made of exactly equal-tempered partials beat against each
other (G3's 5th partial against E4's 3rd, 9 Hz), which the onset detector hears as extra attacks; strums
built from the real recordings don't, so the test uses those.

### End to end, in a browser (`test/e2e/`)

`node web/test/e2e/run.js F06` (lesson ids; default `_demo _chords`; `STEP=4` for one step, numbered as the lesson
shows them) opens `lesson.html` in Chromium (Playwright, from disk) and plays each graded step, right and
wrong, into the page as its microphone. It then reads the result from the page: the step's `passed` in
`ff.course`. Each line is ✓ when the outcome is the one wanted, and the run exits non-zero otherwise. It is
outside the `web/test/*.test.js` glob, as it takes minutes and needs Chromium.

- **The performance comes from the step itself**, as its listen step plays it. Notes and strums come from
  `LessonPlay.expand` (rendered by `test/lib/render.js`). A chord comes from the step's shape, as real notes
  mixed into a strum (`test/lib/strums.js`). Note and tune steps use the strings the step asks for. A lesson
  needs no test data of its own.
- **The wrong versions** are a beginner's mistakes:
  - a wrong note;
  - enough notes left out to fall under the 90% hit rate;
  - everything 80 ms late;
  - strums left out;
  - a bend a half step short, or not bent;
  - a string muted by a finger, a fret off, or a × string ringing;
  - a string 20 cents flat;
  - the same string every time;
  - no contrast between soft and hard.
- **The mic.** An injected `getUserMedia` hands the app a MediaStream from its own AudioContext (a
  `MediaStreamAudioDestinationNode`). The app takes it as it takes a real input: through the Hearing card,
  the note tracker and the onset worklet. Audio is played into it on the app's audio clock, so beat 1 of
  the performance lands where the step's count-in puts it.
  - The plan's Chromium flags (`--use-fake-device-for-media-stream --use-file-for-fake-audio-capture`)
    can't do that: the file starts when the mic opens and loops, while a step's count-in starts at the
    Start button.
- **Timed steps start at their gate tempo.** The harness seeds the step's saved tempo, so a right run passes
  without climbing the ladder.
- **Not driven:**
  - steps answered by tapping (quizzes, the choice ear tests);
  - `vibrato`, `callresponse` and `improv` (their graders are tested on audio in `test/steps.test.js`).

What it found that the Node tests didn't:

- **Looping steps graded every pass but the last as wrong.** A step loops until Stop. The note grader's
  window for a pass runs 150 ms past its end, so the next pass's first note fell in it, matched nothing and
  counted as wrong. A note held over the start of the next window was cut there and read as a new note.
  `steps.test.js` grades a single pass, so it never saw this.
  - Fixed in `LessonPlay.NoteGrader.grade`: the neighbouring passes' notes are matched but not graded
    (`gradeNotes`' `context`), and notes are read from 2 s before the window.
  - `steps.test.js` now grades three looped passes.
- **A short bend passed from the second pass on.** In a loop, the bend's target note from the end of the
  last pass rang into the bend's attack, and a pitch frame describes the ~40 ms before it. So the first
  frames after the pick read the target, and the bend's measured top was "+0¢" however far it went. The top
  is now read from 60 ms after the attack.

On `_demo` and `_chords` every driven outcome is right (44 of 44; vibrato, callresponse and improv not
driven). The course's own lessons (F01–R12) are still planned stubs: the harness runs each one as its author
writes it.

### Sources

- **Matching notes.** [mir_eval](https://github.com/mir-evaluation/mir_eval), the music-information-retrieval
  evaluation library (`mir_eval/transcription.py`, `match_notes`, and `util.py`, `_bipartite_match`, read): a
  maximum bipartite matching of reference and estimated notes within an onset tolerance and a pitch tolerance.
  The ±150 ms window is the open-source game [Performous](https://github.com/performous/performous)'s for
  guitar notes (`game/guitarengine.hh`, `maxTolerance = 0.15`, read) and the app's own `Rhythm.MAX_WIN`. The
  matching is Kuhn's algorithm (H. W. Kuhn, "The Hungarian method for the assignment problem", *Naval Research
  Logistics Quarterly* 2, 1955). The pass mark is the Daily session's (`Course.NOTES_PASS`).
- **The error loop.** R. A. Duke, A. L. Simmons & C. D. Cash, "It's not how much; it's how", *Journal of
  Research in Music Education* 56(4), 2009 (abstract read): the best pianists found their errors, slowed down,
  repeated the spot until it was right, and put it back in context. "10% slower" and "clean twice" are our
  choice (BUILD-PLAN.md).
- **Feedback fading.** The guidance hypothesis, A. W. Salmoni, R. A. Schmidt & C. B. Walter, "Knowledge of
  results and motor learning", *Psychological Bulletin* 95, 1984; and C. J. Winstein & R. A. Schmidt,
  "Reduced frequency of knowledge of results enhances motor skill learning", *J. Exp. Psych.: Learning,
  Memory, and Cognition* 16(4), 1990: learners given results on fewer trials kept the skill better. Both
  *via search* (not read here). The 0.8 mastery threshold is our choice.
- **Swing.** The 2/3 triplet swing is B01's card and the Rhythm page's. Real swing ratios vary with tempo
  (A. Friberg & A. Sundström, "Swing ratios and ensemble timing in jazz performance", *Music Perception* 19(3),
  2002, *via search*: the authors' page couldn't be reached from the session that wrote this).
- **The space metric** (one beat of silence in every two bars) and **the dynamics mark** (6 dB) are the B07 and
  B09 cards' starting values; the improvising rules and their grader are the Daily session's; the licks and
  their grader are the Licks page's; the tuner is the Tuner page's.
- **The onset detector's dead time** is set from the pattern's shortest gap as the Rhythm page does it (45%,
  30–90 ms), so a strum's six strings count as one attack.
- **The end-to-end harness's mic.** The W3C Web Audio API's `MediaStreamAudioDestinationNode` (a node whose
  output is a MediaStream) and Playwright's `page.addInitScript` (runs before the page's own scripts), from
  their specification and documentation. The Chromium fake-capture flags were checked against the BUILD-PLAN's
  suggestion and Chromium's switch list, *via search*: the file plays from when capture starts.

## Ear tests and the beginner band (`js/eartest.js`, `js/steps/ear.js`, `band.js`)

The course's `ear` step and the band's beginner grooves (BUILD-PLAN.md, package E4). Try them all in
`lesson.html?id=_ear`, a demo lesson that isn't on the map.

### The ear tests

| `test` | What you hear | What you do | Card |
|---|---|---|---|
| `higherLower` | two half notes at 85 bpm, heard twice | tap *Higher* or *Lower* | F02 (5 items, 4 to pass) |
| `rhythmRecall` | four clicks, one bar of quarters and halves on the open low E, four more clicks | play it back on the low E with the click | F03 (4 items, 70 → 80 bpm, 3 to pass) |
| `majorMinor` | an open chord strummed, then picked string by string | *Major* or *Minor* | F08 (8 items, 6 to pass) |
| `majorSeven` | E, A or D, plain or as a 7th chord | *Major* or *7* | B03 (6 items, 5 to pass) |
| `straightSwung` | a two-bar phrase of 8ths with the hi-hat | *Straight* or *Swung* | B01 (6 items, 5 to pass) |
| `form` | the band plays a 12-bar, three times round | tap when the IV arrives and when the V does (`taps: 'IV-V'`), or the first bar of every new chord (`taps: 'changes'`) | F09, B04 |

- **Guessing can't pass.** Each test has as many of one answer as of the other, shuffled so that no answer
  comes more than three times running. With two buttons, passing by luck happens 19% of the time for 4 of 5,
  14% for 6 of 8 and 11% for 5 of 6, and always pressing one button never passes. Each try draws new items.
- **Feedback right away.** Each answer gets *Right* or *Not quite* and why. After a wrong one, a button plays
  both versions side by side: the same chord as major and as minor (or as 7), or the same phrase straight
  and swung. You can play each item as often as you like before answering.
- **Higher or lower** starts with big steps (a 5th) and ends with small ones (a whole step). The first note
  is a natural note from E3 to A4.
- **Rhythm recall** is graded by the Rhythm page's grader (`Rhythm.Grader`) with the step's window
  (`beginner` in Foundations). Only attacks in your bar count, so the example coming out of the speaker
  doesn't. A half note puts a "tie" on its second beat, so an attack there counts as an extra stroke (playing
  a half note as two quarters is the usual mistake). A short run allows no extra stroke.
- **The chords** come from the lesson player's shapes (`LessonSteps.voicing`, which takes `chordshapes.js`'s
  shapes once E3 adds them): Em, Am, Dm and E, A, D, C, G for major or minor; E, A, D and E7, A7, D7 for
  major or 7.
- **Swung** is the triplet long-short, the "&" at 2/3 of the beat (2:1), as everywhere in the app; the test
  plays it at 90 bpm.
- **The form.** A tap counts for a change from one beat before its bar to two beats after it: counting
  ahead and tapping on the bar is fine, and so is hearing the change and tapping just after. Each target
  takes one tap; other taps are extras. A round is right when every change in it is tapped with at most
  one stray tap. The step's mark is rounds right (`pass.correct` of `pass.of`) or, with `pass.score`, the
  share hits ÷ (changes + extra taps). The bars are numbered and the current one is lit while the band
  plays; the chords appear only at the end. *Space* taps too.
- With no pass mark on the step, all but one item must be right (all of them when there are fewer than four).

### The beginner grooves

`BandLib.grooveBar(id, opts)` says what a groove plays in one bar, as data, and `Band.groove(id, t0, beat, opts)`
schedules it. The lesson player plays one whenever a step's piece names it (`piece.groove`).

| `groove` | Drums | Bass | Guitar |
|---|---|---|---|
| `rockSlow` | hi-hat 8ths, kick on 1 and 3, snare on 2 and 4 | the root on every beat | none: you play |
| `strum` | hi-hat on the beats, kick 1 and 3, cross-stick 2 and 4 | root on 1, 5th on 3 | an open chord strummed D D U U D U (the step's shape, clean) |
| `slowBlues` | 12/8: the hi-hat on every triplet 8th, kick 1 and 3, snare 2 and 4 | long-short on each beat, walking R 3 5 6 | none |
| `shuffle` | the Call & response shuffle: hi-hat on the beats and the swung "&"s | the walking boogie, R 3 5 6 then ♭7 6 5 3 | none (its rhythm guitar left out: you play the boogie) |

The last bar of a run fills on the snare. Lengths are in beats, so every groove plays from 45 bpm (the
slow blues counts the dotted-quarter beat: a bar lasts 5.3 s at 45) up to the app's fastest tempos. The
patterns are our own, written for the app from the common idioms; none is transcribed.

### How it's tested

`test/eartest.test.js`: 200 draws of each choice test are balanced with no long runs; each chord is the
quality its answer says (spelled from the shape's notes); higher and lower are what they say, heard
twice at 85 bpm; guessing odds as quoted. **Rhythm recall on audio**: every bar the test makes, at its
tempo, rendered with the **real recording of the open low E string** (`test/data/guitar-acoustic-E2`) and
with synthetic plucks, and the example bar rendered before it as speaker bleed, goes through the app's
onset detector and the grader. The right one passed **24 of 24** (12 bars at 70 to 80 bpm, real and
synthetic). Each wrong version failed **12 of 12**: one note 80 ms late, a note left out, a half note played
as two quarters, and a different bar (four quarters for one with a half note, or two halves for four
quarters). Before this package there was no ear step at all: the player offered only the self-rating. A swung phrase rendered to audio and run through the
onset detector comes back at a long:short ratio of 2.00 (2:1 written). The form's taps: on the bar,
1.5 beats late and just ahead all count; 3 beats late misses; tapping every bar fails. Each groove: kick on
1, backbeat on 2 and 4, the bass on the root in the bass's range, a fill in the last bar, the 12/8 hi-hat on
every triplet, the strum's D D U U D U with each strum ringing to the next.

What isn't tested in Node: the sound of the grooves themselves (Web Audio). The lead listens to each one in
`_ear` (the package's "Done when").

### Sources

- **RSL Rockschool**, *Guitar Syllabus Guide 2012–2018*, the Debut ear tests as `curriculum/README.md`
  quotes them: Melodic Recall, "two half notes one after the other" at 85 bpm, higher or lower; Rhythmic
  Recall, "a two-bar rhythm … on the lowest-sounding E string" at 80 bpm. The guide's host
  (cloud.rslawards.com) wasn't reachable from the session that built this, so those quotes were not
  re-read here. We keep RSL's 85 bpm half notes. "Heard twice" and the one-bar recall at 70 → 80 bpm are
  the course's cards, not RSL's. F08's card says RSL Grade 1 asks for major or minor; that is unconfirmed
  for the same reason, and the app doesn't claim it.
- **Swing**: the app's 2:1 triplet swing (`js/rhythm.js`, `js/lessonplay.js`). Friberg & Sundström, "Swing
  ratios and ensemble timing in jazz performance: evidence for a common rhythmic pattern", *Music
  Perception* 19(3), 2002, measured swing ratios that change with tempo. Its host wasn't reachable from here,
  so we cite no figure from it and play the textbook 2:1 at a moderate tempo (our choice).
- **Feedback after each answer**: Salmoni, Schmidt & Walter (1984), as the quiz step (above).
- **Open-source ear trainers**: we meant to compare GNU Solfege's exercises (question order, test mode),
  but its repositories (git.savannah.gnu.org, GitHub mirrors) weren't reachable from this session; not read.
- **Our choices**, to tune with real beginners (BUILD-PLAN.md, H2): the tap window (−1 to +2 beats), one stray
  tap per round, big-to-small steps in higher or lower, 90 bpm for swing, and the grooves' patterns.

## Chords: shapes, the checker and chord boxes (`js/chordshapes.js`, `js/chordcheck.js`, `js/chordbox.js`)

The course's `chord` and `changes` steps (BUILD-PLAN.md, package E3). Try them in `lesson.html?id=_chords`,
a demo lesson that isn't on the map.

### The shapes

`ChordShapes.get(name)` gives the shape the course teaches for a chord: frets and fingers (low E string
first, as in "x02210"), the barre, the root and its string. Lessons name chords and never spell them out.

- **Open chords** on the cards: Em Am E A D G C Dm, E7 A7 D7 B7 G7 C7, Am7 Dm7 Em7, Dsus2 Dsus4 Asus2
  Asus4 Esus4. The fingerings are the usual ones in beginner methods. Where methods differ, we took the
  card's spelling or the one with fewer fingers: G is 320003 with fingers 2-1-3, and Em7 is 020000.
- **Power chords**: root and 5th, the root on the low E string up to the 5th fret (E5 open, F5 … A5), else
  on the A string (B♭5 … D5). That puts F11's A5 and D5 at the 5th fret, as the card asks. `A5:3` adds the
  octave (R01). `A5@5` and `D5@4` are the open A5 and D5.
- **Barre chords** for any other major, minor, 7 or m7 chord: the E shape (root on the low E string) or
  the A shape, whichever sits lower. F and Fm are E shapes at the 1st fret; B♭ and Bm are A shapes (R06).
  `A@6` asks for a string.
- **Double stops** (B06): `ds:5` is the B and high e strings at the 5th fret, `ds:7-5` the B at 7 and the e at 5.

`test/chordshapes.test.js` spells every shape with `theory.js`. Every sounding note is a chord tone. Every
chord tone is there, except that a 7th chord may leave out its 5th (the open C7 does). The root is the
lowest note, on the string the shape says. The strings are adjacent. The hand can reach the shape:
fretted notes within four frets, one finger per fret unless it's a barre, and no finger behind a lower
one. The shapes the cards spell out (F06 Em 022000, Am x02210, F08 E 022100, B03's 7ths, F11's power
chords, R06's barres) are checked note for note. `course.test.js` checks every chord a lesson names
against these shapes.

### The chord checker

After one strum, it tells the learner what each string did. The checker knows which chord the learner is
fretting, so it asks one question per string: is *that* note there? It doesn't have to work out an
unknown chord. It takes one spectrum of about 0.7 s, starting just after the attack, and reads each
string's partials near where they should be. That is "Strum all six"'s method (`polytune.js`, Tuner page).

| Verdict | Means | The learner sees |
|---|---|---|
| ok | the note is there, in tune within ±25 cents | ✓ |
| out | there, but more than 25 cents off: pressed too hard, or out of tune | ≈ |
| wrong | not this note, but one a fret or two away | ↕ |
| missing | the string didn't ring: a finger touching it, or not pressed down | ✗ |
| rings | a × string rang | ! |
| unsure | a strum can't tell (see below) | ? |

A strum is **clean** when no string is out, wrong, missing or ringing.

**What one strum can't tell.** A chord's strings share partials. In Em, every partial of E3, B3 and E4
is also a partial of E2 or B2, so the spectrum looks the same whether those strings rang or not. The
checker judges each string only on partials that no other string of the chord has. Strings with none
are marked unsure, and a strum isn't held against the learner for them. We tried telling them apart by
the lower string's spectral envelope (Klapuri's spectral smoothness: how loud the lower string should be
at the shared partial, from its own partials either side). On our test strums, the excess over that
envelope was 0–20 dB when the upper string rang and −15 to +18 dB when it didn't, too close to judge by.
So two thirds of the played strings get a verdict:

| Unjudged strings (strum alone) | Chords |
|---|---|
| none | D7, E5, A5, D5 |
| high e | A7, Am7 |
| B | D, Dm, Dsus4 |
| B, high e | E7, C, B7 |
| G, high e | Am, A, Asus2, B♭, Bm |
| D, B, high e | Em, E, F, Fm |
| G, B, high e | G |

The chord step closes that gap. After the first clean strum it asks for the unjudged strings picked one
at a time, keeping the chord fretted, and the note tracker checks each one. B03's step (`pick: true`)
picks every string after the strum, as RSL Grade 3 plays dominant 7ths.

**Accuracy** (`node web/test/chordcheck.test.js`, `FULL=1` for these numbers: 23 chords, 6 strums each).
The strums are synthetic stiff strings, or mixes of real single notes recorded on an acoustic and an
electric guitar (`test/data/notes`). Each mix uses the nearest recorded note, resampled at most two
semitones to pitch. A strum staggers the strings 8–17 ms apart, with levels spread 8 dB, the strings a
few cents out, and room noise. Each mistake is made on each played string in turn:

| | synthetic | real notes, acoustic | real notes, electric |
|---|---|---|---|
| Right strums: judged strings ok | 98.6% (408/414) | 100% (414/414) | 100% (414/414) |
| Right strums: clean | 95.7% (132/138) | 98.6% (136/138) | 100% (138/138) |
| Right strums: × strings quiet | 100% (174/174) | 98.9% (172/174) | 100% (174/174) |
| A finger touching a string: caught | 100% (414/414) | 98.8% (409/414) | 100% (414/414) |
| A fret off: caught | 100% (414/414) | 96.9% (401/414) | 99.8% (413/414) |
| 40 cents sharp or flat: caught | 97.1% (402/414) | 100% (414/414) | 100% (414/414) |
| A × string ringing: caught | 100% (174/174) | 97.7% (170/174) | 100% (174/174) |
| The other strings not blamed for a mistake | 97.6–99.1% | 98.6–99.6% | 99.1–100% |

The "caught" rows count only strings the strum judges; unjudged strings are the pick check's job.
Another chord is never taken for the one asked: each strum of 10 pairs of chords (F08–R06's changes among
them, both ways, on all three sources) failed as the other chord, 60 of 60, with the full window and
with the changes step's 0.34 s window. That shorter window gets the right chord
clean 95% of the time (57/60).

**This isn't yet a measurement on real strums.** The real-note mixes have real strings' partials, decay
and body. They lack sympathetic ringing between strings, pick noise and a real strum's damping. The plan
(BUILD-PLAN E3) asks for the owner's recordings (human task H1). If real strums score under 95%, the chord
step changes to "chord heard" plus the learner's own yes or no. That is one setting, `ChordCheck.MODE =
'heard'`, and the step already has it. **No chord lesson ships before H1.** GuitarSet (Xi et al., ISMIR
2018), with real strummed chords annotated per string, would be a good next test set. Its host
(zenodo.org) wasn't reachable from the session that built this.

The thresholds are ours, set on the test strums:
- a partial must be 14 dB over the noise floor and within 30 dB of the strum's loudest partial (what's
  left of a finger-touched string measured 33 dB or more under it);
- a × string rings when two of its own partials (one, if it has fewer than three) are within 30 dB of
  the strum's loudest;
- ±60 cents searched (as `polytune.js`), ±25 in tune: room for a fretted note pressed a little hard and
  strings a few cents out, while a quarter-tone is still flagged.

The "clean or buzzing" judgement for one note (F04's card) needs recordings of buzzing notes. We have
none, so it isn't built, and F04 grades pitch only, as its card allows.

### One-minute changes

The `changes` step: strum one chord, change, strum the other, as many changes as you can in a minute
(F08–F10, R06). The minute starts with the first strum. Each strum's first 0.34 s is checked against both
chords. A change counts when a clean strum of one chord follows a clean strum of the other. Another
strum of the same chord, or one that isn't clean, doesn't count and doesn't break the run. The
pass mark is `pass.perMinute` changes (the cards' numbers; R06's 20 is our starting value). Each switch
counts as one change, as in Justin Sandercoe's goal of 60 a minute (one a second).

### Chord boxes

`ChordBox.svg(name, opts)` draws the vertical box beginner methods use. The low E string is on the left
(on the right with the left-handed mirror, which redraws the box rather than flipping its text). The nut
is on top. ○ means open and × means not played. The dots carry finger numbers and the decks' colours by
degree, and the note names sit underneath. A barre is one bar across. Shapes past the 4th fret start
lower down the neck and are marked "5fr". In the chord step, the row above the box shows each string's
verdict.

### Sources

- A. Klapuri, "Multiple fundamental frequency estimation based on harmonicity and spectral smoothness",
  *IEEE Trans. Speech and Audio Processing* 11(6), 2003: the spectral smoothness principle (tried for
  octave strings, not used: above).
- A. M. Barbancho, A. Klapuri, L. J. Tardón, I. Barbancho, "Automatic transcription of guitar chords and
  fingering from audio", *IEEE TASLP* 20(3), 915–921, 2012: chords judged against a known set of
  fingerings, from the strings' partials. We know the fingering in advance, which makes it a
  verification problem rather than a transcription one. (Read via its abstract and records, not the full paper.)
- Q. Xi, R. Bittner, J. Pauwels, X. Ye, J. P. Bello, "GuitarSet: a dataset for guitar transcription",
  ISMIR 2018: the test set we'd like next (above).
- Justin Sandercoe, "One Minute Changes" (justinguitar.com, Beginner Course, lesson BC-115): the
  exercise and its counting. Via search; the page itself wasn't read.
- The real notes: tonejs-instruments' guitar samples by Nicholaus Brosowsky (CC BY 3.0), as
  `test/data/README.md` says; `tools/gen-guitar-notes.sh` rebuilds `test/data/notes` from them.
- The shapes: the cards (CURRICULUM.md F06–F11, B03, B06, R01, R05, R06), and RSL's Debut to Grade 3
  chord lists as `curriculum/README.md` quotes them.

## Using a USB audio interface (BOSS KATANA:GO and others)

Plug the interface in, click **Enable microphone**, then pick it in the input list on the Hearing card. A guitar signal over USB is much cleaner than a mic in the room, so note detection is more reliable and the band can't leak in through the air. Switching devices runs **Auto-set** again, so stay quiet for a second.

- **Channel.** For a stereo input you can listen to **Both** channels, or only **1 · Left** or **2 · Right**. On a two-input interface, pick the input your guitar is plugged into.
- **Output** (Chrome and Edge). Pick where the page's sound goes. When you select an interface as the input, the output switches to it automatically, so the band and the metronome play in its headphones. Safari and Firefox can't choose an output per page: set the computer's sound output to the interface instead.
- **Loopback.** If the interface sends its playback back to the computer, the band leaks into the input. The Call & response page notices when it hears the lick during the call and tells you to turn Loopback off.

**KATANA:GO.** It's a class-compliant USB interface running at 48 kHz. Over USB it normally sends your amp tone, with its effects. There's no official dry output, but BOSS users report a workaround:

1. Turn **Loopback off** (in BOSS TONE STUDIO).
2. Connect the GO over USB before you turn it on.
3. Turn on the **tuner**. The GO then sends your dry guitar to the computer. You still hear the USB audio (the band) and your guitar, quietly, in its headphones. This doesn't work over Bluetooth.

A dry signal gives the most reliable detection. If you'd rather play with your amp tone, keep delay and reverb low, since echoes look like extra notes. This workaround comes from forum reports, not from BOSS, and may depend on firmware. If the page reports wrong notes, try the other mode.

On the Call & response page, **Sound and amp → Play my guitar through this amp** sends the dry input through the lick's amp, including a loaded NAM capture. You then hear your guitar with the same tone as the licks, at the cost of a little latency. It only works when the input is an interface, never a mic, because a mic would feed back.

## How the note detection works

`js/pitch.js` runs the YIN pitch estimator about 100 times a second on ~40 ms of audio. A note counts once its pitch holds for ~45 ms. A ringing string isn't counted twice. Picking the same pitch again counts as a new note, because each pick attack is detected and confirmed (a metronome click doesn't pass that check).

When you pick a note an octave above a string that's still ringing, the detector compares which harmonics just got louder to tell the two notes apart.

Grading goes by **pitch, not strings**. It catches wrong notes and wrong octaves, but it doesn't mark G3 on the A string (fret 10) wrong when the exercise asked for G3 on the D string (fret 5). The app does guess the string from each note's sound (see *Which string you played*) and gives a hint when a note seems to be on another string, but that guess isn't reliable enough to grade you on.

Tips:
- Tune up first. The *Hearing* panel doubles as a tuner. For fine tuning or setting intonation, press **Precise tuner**. The scale then spans ±10¢ and reads to a tenth of a cent, a strobe stands still when you're in tune, and you can set the reference pitch (A4 = 430–450 Hz; the note detection uses it too).
- Wear headphones for the metronome.
- If notes don't register, raise **Sensitivity**. If noise triggers notes, lower it, or press **Auto-set** while the room is quiet.
- If your mic keeps hearing the wrong octave, turn off **Check the octave** under *More options*.

## Files

| File | What it does |
|---|---|
| `course.html`, `css/course.css`, `js/course-app.js` | Beginner course map: progress, Continue, the track choice, every lesson locked, open or passed |
| `js/course.js` | The course core (no DOM): lesson registry, schema validation, the prerequisite graph, unlocking, Continue, progress in `ff.course`, the grading windows, the skills of passed lessons |
| `js/course-map.js` | Every lesson's id, title, needs, minutes and skills, as on the cards in `curriculum/CURRICULUM.md` |
| `js/lessons/*.js` | One file per lesson (all stubs for now: `status: 'planned'`), and `_demo.js`, a lesson with every step type, off the map |
| `lesson.html`, `css/lesson.css`, `js/lesson-app.js` | The lesson player: the step list and progress, the Hearing card, stand mode, self-rating, feedback fading, the left-handed mirror |
| `js/lessonplay.js` | The lesson player's engine (no DOM): a step's expected performance, the note grader, the tempo ladder, the error loop, feedback fading, the space metric, dynamics, note and quiz items, the lesson Markdown |
| `js/steps/*.js` | One runner per step type; `common.js` has the sound (part, band, click), the lesson tab, figures and the practice loop |
| `test/steps.test.js` | The engine, and each graded step of the demo lesson played right and wrong as audio (real recordings where we have them) through the real detectors: `node web/test/steps.test.js` |
| `js/eartest.js` | The ear tests (no DOM): items, balanced answers, what to play, rhythm recall and form-tap grading |
| `js/lessons/_ear.js` | Demo lesson (not on the map): every ear test and every beginner groove |
| `test/eartest.test.js` | The ear tests and the grooves; rhythm recall played right and wrong as audio through the onset detector: `node web/test/eartest.test.js` |
| `js/chordshapes.js` | Every chord shape the course names: open chords, power chords, E- and A-shape barres, double stops; frets, fingers, barre (no DOM) |
| `js/chordcheck.js` | The chord checker: each string's verdict from one strum, and the one-minute changes counter (no DOM) |
| `js/chordbox.js`, `css/chordbox.css` | Chord boxes (SVG): fingers, barres, the decks' colours, the verdicts, the left-handed mirror |
| `js/steps/chord.js`, `js/steps/changes.js` | The chord step (strum, verdicts, picking the strings a strum can't judge) and the one-minute changes step |
| `js/lessons/_chords.js` | Demo lesson (not on the map): the chord and changes steps |
| `test/chordshapes.test.js` | Every shape against the theory engine and the cards: `node web/test/chordshapes.test.js` |
| `test/chordcheck.test.js` | The checker's accuracy on right and wrong strums, synthetic and from real recorded notes: `node web/test/chordcheck.test.js` |
| `test/lib/strums.js`, `test/data/notes/`, `tools/gen-guitar-notes.sh` | Strums for the checker's tests, the real notes they're mixed from, and the script that makes them |
| `test/e2e/run.js`, `test/e2e/browser.js` | The end-to-end harness: each graded step of a lesson played right and wrong into `lesson.html` in Chromium as its mic: `node web/test/e2e/run.js F06` |
| `test/lib/render.js` | Renders a step's expected performance to audio (right or with mistakes), and listens with the app's detectors |
| `test/course.test.js` | The map against the cards, the graph, every lesson file against the schema, the validator, unlocking and progress, the windows, the Course link on every page: `node web/test/course.test.js` |
| `pickups.html`, `css/pickups.css`, `js/pickups-app.js` | Pickup height page, styles and UI wiring: the figures, the measurements, the diagrams, the level check |
| `js/pickups.js` | Gibson's and StewMac's pickup heights, units, what to turn and how far, the level check (no DOM) |
| `test/pickups.test.js` | The pickup figures, units, the screw and shim advice, the level check: `node web/test/pickups.test.js` |
| `session.html`, `css/session.css`, `js/session-app.js` | Daily session page, styles and UI wiring |
| `js/scales.js` | Scales, chords and shapes computed from pitches: pentatonic boxes, 7-note positions, 3-notes-per-string, arpeggios, triads on string sets (no DOM) |
| `js/sessiongen.js` | Exercise families (rhythm included), sequences, the session planner and its rules, the learner model, sequence, free-play and rhythm graders (no DOM) |
| `js/pad.js`, `js/seqtab.js` | The session's drone/chord pad and chime, and the wrapping sequence tab (with technique marks and rests) |
| `js/technique.js` | Vibrato, legato, palm-mute and stop graders, from the tracker's frames and the onset detector (no DOM) |
| `js/stand.js` | Stand mode for the Daily session, Scales and Call & response: the one-screen view, pedals, play to start, the big flashes |
| `scales.html`, `css/scales.css`, `js/scales-app.js` | Scales page, styles and UI wiring: setup, the whole-neck board and CAGED strip, drills, the play-along and its report |
| `js/scaleneck.js` | CAGED letters and chord grips, every shape across the neck, ladders, diagonals and one-string routes, backings per genre, the hand-position estimate, play-along stats and tips (no DOM) |
| `test/scaleneck.test.js` | Grips in every key, shapes cover the neck, routes, backings fit their scales, tracker and stats: `node web/test/scaleneck.test.js` |
| `test/sessiongen.test.js` | Every shape in every key, sequences, every exercise family, plans, the learner, the graders: `node web/test/sessiongen.test.js` |
| `test/technique.test.js` | Vibrato width and speed, legato level, palm mute vs open and stops on synthetic electric-guitar audio, through the real tracker and onset detector: `node web/test/technique.test.js` |
| `test/tunerengine.test.js` | The Tuner's pitch engine on synthetic sound with known truth: accuracy on realistic plucks (line and phone mic), quiet strings with no special mode, the noise filter (hum, a fan, talking and a held vowel kept off the gauge; every string still tuned with them in the room), a peg turned while ringing, switching strings (the low E under a ringing high e and back), other sample rates, a chromatic tuner: `node web/test/tunerengine.test.js` |
| `test/realguitar.test.js` | The same engine on six real guitar recordings (`test/data/`, three of them low E's): line input, a phone's mic close and across the room, an unplugged electric's level: `node web/test/realguitar.test.js` |
| `test/timetotune.test.js` | The Tuner's ✓ on real recordings of all six strings, at the default precision (±2¢, held 0.5 s) and the old one (±1¢, 0.6 s): how often one pluck gets it, how soon, and all but never for a string 4¢ out, never 5–6¢: `node web/test/timetotune.test.js` |
| `test/lib/realguitar.js` | The real recordings as the Tuner hears them (each at 48 kHz, its own reference pitch, the four scenes), shared by the two tests above |
| `test/stand.test.js` | Stand mode's pedal keys, start notes and zoomed fret windows: `node web/test/stand.test.js` |
| `index.html`, `css/style.css` | Page and styles. The colors match the deck: root red, 3rd amber, 5th blue. |
| `js/theory.js` | Notes, tunings and fret math (a port of `build/lib/theory.js`) |
| `js/pitch.js` | YIN detector + `NoteTracker` (turns audio frames into note events), quiet mode's settings |
| `js/tunerengine.js` | The Tuner's pitch engine (the Tuner page and the Hearing card's precise tuner): harmonic detection on a whitened spectrum, phase-based partial frequencies, a stiff-string fit, the noise filter |
| `js/audio.js` | Input (mic or interface, channel routing), output device, analysis loop, the onset worklet, metronome, plucked-string synth |
| `js/fretboard.js` | SVG fretboard |
| `js/drill.js` | Drill logic, timing, scoring, speed stats (no DOM) |
| `js/app.js` | UI wiring |
| `licks.html`, `css/licks.css` | Call & response page and its styles |
| `js/licks-blues.js` | The lick library (tab tokens, written in A) |
| `js/lickgen.js` | Rule checker, chord fit, generator, retargeting, grading (no DOM) |
| `js/band.js` | Backing band: synthesized drums/bass/guitars, amps (built-in or NAM), scheduler, and the course's beginner grooves (rock, strummed open chords, 12/8 slow blues, shuffle) |
| `js/tab.js` | SVG tab with bends, slides, hammer-ons and a playhead |
| `js/micpanel.js` | The Hearing card shared by every page: input device and channel, output device, interface tips, sensitivity, tuner (and its precise mode) |
| `js/licks-app.js` | Call & response UI wiring |
| `vendor/nam/` | Neural Amp Modeler engine (third-party, MIT) |
| `AI-OPTIONS.md` | Survey of AI models and open-source projects that could be added, with a recommendation, and the measurements behind removing the lyric partner and MusicGen (nothing in it is in the app now) |
| `rhythm.html`, `css/rhythm.css`, `js/rhythm-app.js` | Rhythm page, styles and UI wiring: scheduler, lane, timing offset, report |
| `js/rhythm.js` | Rhythm patterns and their prerequisites, step timing and swing, click and drum parts, the timing grader, statistics, tips, tempo ladder (no DOM) |
| `js/rhythmplay.js` | The lane, the recent-hits strip, and a run (count-in, click or drums, grading, passes, ladder): shared by the Rhythm page and the Daily session |
| `js/onset.js` | Attack (onset) detector, and the AudioWorklet that runs it |
| `test/rhythm.test.js` | Library, timing, grader, drift, ladder and tip tests: `node web/test/rhythm.test.js` |
| `test/onset.test.js` | Detector tests on synthetic notes, strums, chugs and clicks: `node web/test/onset.test.js` |
| `looper.html`, `css/looper.css`, `js/looper-app.js` | Looper page, styles and UI wiring: transport and beat, tracks, monitoring, timing offset, key card, WAV download |
| `js/looper-worklet.js` | The loop engine (`LoopCore`) and the AudioWorklet that runs it: record, overdub layers, undo/redo, feedback, reverse, ½×/2×, ×2, crossfades, latency |
| `js/looper.js` | Looper logic (no DOM): quantizing to the bar, where a play-triggered recording starts, chain order, drum grooves, chroma with a harmonic sieve, Krumhansl–Schmuckler key finding, bass note, scale suggestions, mix length, WAV encoder |
| `js/progression.js` | Chords to follow (no DOM): presets, parsing letter names and 簡譜, where each chord falls in the bar, the chord at a beat and the next change, the key of the chords, the chord tones and scale for each chord |
| `test/progression.test.js` | Parsing, timing, chord scales (diatonic, secondary dominants, borrowed chords), and the key on the 691 POP909 songs: `node web/test/progression.test.js` |
| `tonelab.html`, `css/tonelab.css`, `js/tonelab-app.js` | Tone lab page, styles and UI wiring: knobs, the Web Audio graph (circuit and stack convolvers, oversampled gain stages, cabinet, limiter), the stage scopes, oscilloscope, spectrum and frequency response |
| `js/tonelab.js` | The Tone lab's model (no DOM): plucked stiff strings and pickup positions, the guitar circuits by nodal analysis, the Yeh & Smith tone stacks, the amps' gain stages, cabinets, impulse responses |
| `lespaul.html`, `css/lespaul.css`, `js/lespaul-app.js` | Les Paul tones: the guitar → pedal → amp bench with a scope per stage, recipes, and the explainers (pickups, tone, volume, edge of breakup, boost vs Tube Screamer) |
| `lessons.html`, `css/lessons.css` | Tone lessons: the Les Paul's knobs, recipes, edge of breakup, pedals, the volume knob vs loudness, keeping the level steady |
| `test/tonelab.test.js` | Tone stacks against nodal analysis, the guitars' resonance and controls, impulse responses, pickup positions, amp distortion, and the strings against a real electric guitar: `node web/test/tonelab.test.js` |
| `test/looper.test.js` | Loop engine (sample-exact playback, latency, seam, overdub, undo/redo, feedback, reverse, ½×, ×2), quantizing, grooves, key finding on synthetic and real guitar, WAV: `node web/test/looper.test.js` |
| `write.html`, `css/write.css`, `js/write-app.js` | Song writing page, styles and UI wiring |
| `js/pinyin-data.js`, `tools/gen-pinyin.swift` | Pinyin and tone for every common character, and the script that generates it |
| `js/zh.js` | Mandarin lyric helpers: syllables, word readings, tone sandhi, 十三轍 rhyme groups and word banks, the tone/melody judge (no DOM) |
| `js/songtheory.js` | 簡譜 chords, progressions, swaps, styles and song forms, the melody generator, quantizing, 簡譜 text, lead sheet (no DOM) |
| `js/songband.js` | The song band: ballad, Mandopop and rock grooves, pad, guide voice (extends `band.js`) |
| `test/songwriter.test.js` | Pinyin, sandhi, rhymes, tone judge, chords, melody generator: `node web/test/songwriter.test.js` |
| `js/chorddata.js`, `tools/gen-chorddata.py` | The chords of 691 Chinese pop songs (POP909, bar-aligned, by part), and the script that generates it |
| `tools/s2t.py` | Simplified → Traditional Chinese (Taiwan) with OpenCC's dictionaries, and a report of the characters to check by hand |
| `js/chordgen.js` | The chord progression generator: the Markov model, locks and endings, phrase repeats, the copy check, where a progression comes from (no DOM) |
| `test/chordgen.test.js` | Data, generator rules, and the model on held-out real songs (perplexity, coverage, mood, artists): `node web/test/chordgen.test.js` |
| `test/lickgen.test.js` | Library, rules, generator and grader tests: `node web/test/lickgen.test.js` |
| `test/pitch.test.js` | Detector tests on synthetic plucked strings: `node web/test/pitch.test.js` |
| `test/polytune.test.js` | Strum all six: every string within 2¢ from one synthetic strum, shared harmonics, far-off strings, drop D, A4 = 442, noise: `node web/test/polytune.test.js` |
| `test/quiet.test.js` | Unplugged-guitar mode for note detection: quiet strings in hiss, unheard normally, heard as their notes; nothing on hiss alone: `node web/test/quiet.test.js` |
| `test/tuneguide.test.js` | The Tuner page's logic: string choice, direction, holds, guided order, end to end: `node web/test/tuneguide.test.js` |
| `test/pages.test.js` | Every page's scripts exist, and every element its own script dereferences (`$('id').…`) is on the page, so a page can't throw at load: `node web/test/pages.test.js` |
