# Real guitar recordings for the tuner tests

Six single notes, recorded from real guitars, used by `test/realguitar.test.js` so the tuner is
tested on real strings and not only on synthetic ones (real strings have stiff, slightly stretched
harmonics that each wander by a few cents, a low E whose fundamental is 20–30 dB under its 2nd
harmonic, sympathetic strings, body resonances).

| File | Guitar | Note |
|---|---|---|
| `guitar-acoustic-E2.s16` | steel-string acoustic | E2 (low E) |
| `guitar-electric-E2.s16` | electric | E2 (low E) |
| `guitar-nylon-E2.s16` | nylon-string classical | E2 (low E) |
| `guitar-acoustic-A2.s16` | steel-string acoustic | A2 |
| `guitar-acoustic-G3.s16` | steel-string acoustic | G3 |
| `guitar-acoustic-E4.s16` | steel-string acoustic | E4 (high e) |

Format: raw 16-bit signed little-endian PCM, mono, 12 kHz, the first 2.4 s of each note (the
tuner analyses the band up to 4.5 kHz, so 12 kHz keeps all of it; the test resamples to 48 kHz).

Source: the guitar samples of [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments)
by Nicholaus Brosowsky (packaged on npm as `tonejs-instrument-guitar-acoustic-mp3`,
`tonejs-instrument-guitar-electric-mp3` and `tonejs-instrument-guitar-nylon-mp3`), gathered from
public-domain sources and edited there (trimmed, faded in and out, level-matched). Licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Changes here: cut to 2.4 s, mixed to
mono, resampled to 12 kHz, lowered by 1 dB, converted to 16-bit PCM.

## `notes/`: real notes for the chord-checker tests

71 single notes from the same three guitars, used by `test/chordcheck.test.js` (through
`test/lib/strums.js`) to build strummed chords out of real notes:

| Guitar | Notes |
|---|---|
| steel-string acoustic (`acoustic-*.s16`) | every semitone from D2 to G♯4, and A4 to D5 (37 notes): every note the course's chords use, with no resampling |
| electric (`electric-*.s16`) | E2, F♯2, A2, C3, D♯3, F♯3, A3, C4, D♯4, F♯4, A4, C5 (one every 3 semitones) |
| nylon-string classical (`nylon-*.s16`) | D2, E2, F♯2, G♯2, A2, B2, C♯3, D3, E3, F♯3, G3, A3, B3, C♯4, D♯4, E4, F♯4, G♯4, A4, B4, C♯5, D5 (22 notes) |

The file name is the note, with `s` for a sharp (`Fs3` is F♯3). A chord note the electric or nylon set
doesn't have is the nearest one resampled, at most 1.5 semitones. These are a stand-in for real strums:
each note was recorded alone, so a mix has no sympathetic strings, no buzz and no fret noise, and a note
sounds like whichever string it was recorded on. The owner's own strums (curriculum/BUILD-PLAN.md, H1)
will replace them as the measure.

Format: as above, but the first 1.0 s of each note. Source and licence: as above (the npm packages
`tonejs-instrument-guitar-acoustic-mp3` 1.1.2, `tonejs-instrument-guitar-electric-mp3` 1.1.1 and
`tonejs-instrument-guitar-nylon-mp3` 1.1.1, from tonejs-instruments by Nicholaus Brosowsky, CC BY 3.0).
Changes here: cut to 1.0 s, mixed to mono, resampled to 12 kHz, lowered by 1 dB, converted to 16-bit PCM
(`ffmpeg -t 1.0 -ac 1 -ar 12000 -af volume=-1dB -f s16le`).
