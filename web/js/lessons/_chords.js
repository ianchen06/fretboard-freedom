// Lesson _chords · The chord steps (BUILD-PLAN.md, E3). Not on the course map: open it as
// lesson.html?id=_chords. What the end-to-end harness (E6) plays right and wrong strums into. The piece is
// original, written for it.
(function () {
  'use strict';

  const swap = {
    title: 'Two-chord swap',
    bars: ['Em', 'Em', 'Am', 'Am'],
    part: { strum: 'quarters' },
  };

  Course.lesson({
    id: '_chords',
    title: 'Demo: the chord steps',
    minutes: 15,
    skills: ['demo:chords'],
    steps: [
      { type: 'explain', title: 'Reading a chord box', figure: { chordbox: 'Em' },
        text: 'Strings run up and down, the low E string on the left. Frets run across. **○** means play the string open, **×** means don’t play it, and the numbers are your fingers: 1 is the index finger.' },
      { type: 'listen', title: 'Hear Em and Am', chords: ['Em', 'Am'], bpm: 60 },
      { type: 'chord', title: 'E minor', chord: 'Em', pass: { cleanInARow: 3 }, gate: true,
        cue: 'Strum once and listen: every string should ring.' },
      { type: 'chord', title: 'A minor', chord: 'Am', pass: { cleanInARow: 3 }, gate: true,
        cue: 'Start the strum from the A string.' },
      { type: 'chord', title: 'A5, then each string', chord: 'A5', pick: true, pass: { cleanInARow: 1 },
        cue: 'Only two strings should sound.' },
      { type: 'changes', title: 'Em to Am', chords: ['Em', 'Am'], pass: { perMinute: 20 }, gate: true,
        cue: 'Aim for the next chord’s sound on the strum.' },
      { type: 'piece', title: 'Two-chord swap', piece: swap, bpm: [50, 60], window: 'beginner', gate: true },
    ],
  });
})();
