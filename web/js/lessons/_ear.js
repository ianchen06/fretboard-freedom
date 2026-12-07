// Lesson _ear · Every ear test and every beginner groove (BUILD-PLAN.md, E4). Not on the course map: open it as
// lesson.html?id=_ear. Its listen steps are for hearing each new groove in the band (E4's "Done when": the
// lead listens to each), and its ear steps are the six tests as the cards use them (F02, F03, F08, F09, B01,
// B03, B04). The chord progressions are plain I–IV–V and the 12-bar form; no tune is borrowed.
(function () {
  'use strict';

  Course.lesson({
    id: '_ear',
    title: 'Demo: ear tests and the beginner band',
    minutes: 30,
    skills: ['demo:ear'],
    steps: [
      { type: 'explain', title: 'Ears first', text: 'Each test plays something and asks one question about it. Play it as often as you like before you answer. After a wrong answer you can hear both versions side by side.' },
      { type: 'listen', title: 'Groove: beginner rock, 60 bpm', piece: { title: 'Rock, slow', groove: 'rockSlow', bars: ['A', 'A', 'D', 'E'] }, bpm: 60 },
      { type: 'listen', title: 'Groove: strummed open chords, 70 bpm', piece: { title: 'Open chords', groove: 'strum', bars: ['G', 'C', 'D', 'G'] }, bpm: 70 },
      { type: 'listen', title: 'Groove: slow blues in 12/8, 45 bpm', piece: { title: 'Slow blues', groove: 'slowBlues', bars: ['A7', 'D7', 'A7', 'E7'] }, bpm: 45 },
      { type: 'listen', title: 'Groove: shuffle, 80 bpm', piece: { title: 'Shuffle', groove: 'shuffle', bars: ['A7', 'A7', 'D7', 'A7'] }, bpm: 80 },
      { type: 'ear', title: 'Higher or lower?', test: 'higherLower', pass: { correct: 4, of: 5 }, gate: true },
      { type: 'ear', title: 'Rhythm recall', test: 'rhythmRecall', bpm: [70, 80], pass: { correct: 3, of: 4 },
        cue: 'Count "1 2 3 4" with the clicks; a half note rings for two of them.' },
      { type: 'ear', title: 'Major or minor?', test: 'majorMinor', pass: { correct: 6, of: 8 } },
      { type: 'ear', title: 'Major or 7?', test: 'majorSeven', pass: { correct: 5, of: 6 } },
      { type: 'ear', title: 'Straight or swung?', test: 'straightSwung', pass: { correct: 5, of: 6 } },
      { type: 'ear', title: 'Where are we? The IV and the V', test: 'form', key: 'A', bpm: 80, pass: { correct: 2, of: 3 },
        cue: 'Count the bars: the IV comes in bar 5, the V in bar 9.' },
      { type: 'ear', title: 'Where are we? Every change, quick change', test: 'form', key: 'E', progression: 'quick12', taps: 'changes', sevenths: true, groove: 'shuffle', rounds: 3, bpm: 85, pass: { score: 0.8 } },
    ],
  });
})();
