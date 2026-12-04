// Lesson _demo · Every step type the lesson player has (BUILD-PLAN.md, E2). Not on the course map: open it as
// lesson.html?id=_demo. Its steps are what test/steps.test.js plays right and wrong audio into, and what
// the end-to-end harness (E6) will drive. The riff, the lick and the piece are original, written for it.
(function () {
  'use strict';

  // An open-string riff, swung 8ths: the low E, A and G strings and the high e (the four open strings we
  // have real recordings of, in test/data). In E minor pentatonic, so its root fret (`root`) is 0.
  const riff = [[0, 'E0', 6], [6, 'E0', 6], [12, 'A0', 6], [18, 'A0', 6], [24, 'G0', 12], [36, 'e0', 12]];

  const drift = {
    title: 'Demo drift',
    bars: ['Em', 'Em', 'Am', 'Am'],
    part: { strum: 'quarters' },
  };

  Course.lesson({
    id: '_demo',
    title: 'Demo: every step type',
    minutes: 30,
    skills: ['demo:steps'],
    steps: [
      { type: 'explain', title: 'The box', figure: { neck: { scale: { id: 'minPent', key: 'A', box: 1 } } },
        text: 'This is **A minor pentatonic**, box 1. The red dots are the root, A. Everything in this demo is played in or around it.' },
      { type: 'listen', title: 'Hear the riff', tab: riff, root: 0, swing: true, bpm: 80 },
      { type: 'quiz', title: 'Name the strings', from: 'strings', pass: { correct: 3, of: 4 } },
      { type: 'tune', title: 'Tune up', pass: { cents: 3 } },
      { type: 'note', title: 'Any open string', from: 'openStrings', pass: { correct: 3, of: 3, distinct: 3 } },
      { type: 'sequence', title: 'The riff', tab: riff, root: 0, swing: true, bpm: [60, 80], pass: { cleanInARow: 2 }, gate: true,
        cue: 'Long-short, long-short: the swung 8ths.' },
      { type: 'sequence', title: 'The box, up', scale: { id: 'minPent', key: 'A', box: 1, dir: 'up' }, npb: 2, bpm: [60, 70] },
      { type: 'strum', title: 'Quarter notes', pattern: 'quarters', chords: ['Em', 'Am'], bpm: [60, 70], window: 'beginner', pass: { passes: 2 } },
      { type: 'technique', kind: 'bend', title: 'A whole-step bend', tab: [[0, 'G7b9', 24], [24, 'G9', 24]], bpm: 70, pass: { cents: 20 },
        cue: 'Bend the 7th fret up until it sounds like the 9th.' },
      { type: 'technique', kind: 'slide', title: 'Slide up', tab: [[0, 'G5', 12], [12, 'sG7', 12], [24, 'G5', 24]], bpm: 70 },
      { type: 'technique', kind: 'vibrato', title: 'Vibrato', tab: [[0, 'G7~', 48]], bpm: 72 },
      { type: 'callresponse', title: 'Answer the band', key: 'A', level: 1, progression: 'vamp', bpm: 80, pass: { passes: 2 } },
      { type: 'improv', title: 'Question and answer', rule: 'qa', scale: { id: 'minPent', key: 'A', box: 1 }, bars: 8, bpm: 80, pass: { inRule: 0.8, space: 0.75 } },
      { type: 'dynamics', title: 'Soft, then hard', pass: { correct: 4, of: 4, db: 6 } },
      { type: 'explain', title: 'Reading a chord box', figure: { chordbox: 'Am' },
        text: 'Strings run up and down, the low E on the left; frets run across. **○** means play the string open, **×** means don’t play it, and the numbers are your fingers.' },
      { type: 'chord', title: 'A minor', chord: 'Am', pass: { cleanInARow: 3 }, cue: 'Strum from the A string and listen: every string should ring.' },
      { type: 'chord', title: 'A5, three notes', chord: 'A5', shape: { string: 6, notes: 3 }, pass: { cleanInARow: 2 } },
      { type: 'changes', title: 'Am and E', chords: ['Am', 'E'], pass: { perMinute: 30 } },
      { type: 'piece', piece: drift, bpm: [60, 70], window: 'beginner', gate: true },
    ],
  });
})();
