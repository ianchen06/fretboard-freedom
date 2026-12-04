// The beginner course's map (no DOM): every lesson's id, title, the lessons it needs, its minutes and the
// skills it hands to the learner model, in the order of the cards. The cards in
// curriculum/CURRICULUM.md are the source of truth: test/course.test.js reads them and fails if an id,
// title, Needs, Time or Skills line here differs. Only the course lead edits this file
// (curriculum/BUILD-PLAN.md, Roles); change the card first.
//
// Tracks: F Foundations, T shared lead technique, B blues, R rock. A lesson marked optional on its card
// ("(optional)" in the title) never blocks another one.
(function (root) {
  'use strict';

  const TRACKS = [
    { id: 'F', name: 'Foundations', blurb: 'From never having held a guitar to a first jam: tuning, tab, open chords, strumming, power chords and pentatonic box 1.' },
    { id: 'T', name: 'Shared lead technique', blurb: 'Bends, vibrato, hammer-ons, pull-offs and slides. Both tracks use them.' },
    { id: 'B', name: 'Track B · Blues', blurb: 'The shuffle, dominant 7 chords, the 12-bar, the blues scale, licks and phrasing, ending with rhythm and lead over a 12-bar.' },
    { id: 'R', name: 'Track R · Rock', blurb: 'Down-picked 8ths, syncopation, barre chords and gallops; riffs, licks and building a solo, ending with an original song.' },
  ];

  const LESSONS = [
    { id: 'F01', title: 'Your guitar, your amp and the app', needs: [], minutes: 20, skills: [] },
    { id: 'F02', title: 'Tuning and the six strings', needs: ['F01'], minutes: 20, skills: ['ear:higherLower', 'strings:names'] },
    { id: 'F03', title: 'Tab, beats and your first notes', needs: ['F02'], minutes: 25, skills: ['read:tab', 'rhythm:quarters', 'ear:rhythmRecall'] },
    { id: 'F04', title: 'Fretting notes: one finger per fret', needs: ['F03'], minutes: 25, skills: ['chromatic', 'fret:clean'] },
    { id: 'F05', title: 'Your first riff', needs: ['F04'], minutes: 25, skills: ['riff:F05'] },
    { id: 'F06', title: 'First chords: E minor and A minor', needs: ['F04'], minutes: 25, skills: ['chord:Em', 'chord:Am', 'strum:quarters'] },
    { id: 'F07', title: 'Strumming: a steady hand, down and up', needs: ['F06'], minutes: 25, skills: ['rhythm:eighths', 'rhythm:pop'] },
    { id: 'F08', title: 'Chord changes that keep time', needs: ['F07'], minutes: 25, skills: ['chord:E', 'changes:Em-Am', 'changes:Am-E', 'ear:majorMinor'] },
    { id: 'F09', title: 'A, D and E: your first 12-bar', needs: ['F08'], minutes: 30, skills: ['chord:A', 'chord:D', 'changes:A-D', 'changes:D-E', 'changes:A-E', 'form:12bar'] },
    { id: 'F10', title: 'G and C: the rest of the open-chord family', needs: ['F09'], minutes: 30, skills: ['chord:G', 'chord:C', 'changes:G-C', 'changes:C-D', 'changes:G-D'] },
    { id: 'F11', title: 'Power chords', needs: ['F05', 'F08'], minutes: 25, skills: ['power:6', 'power:5', 'riff:F11'] },
    { id: 'F12', title: 'Palm muting and the 8th-note chug', needs: ['F11'], minutes: 20, skills: ['tech:palmMute', 'rhythm:rock8'] },
    { id: 'F13', title: 'The notes on the low strings', needs: ['F11'], minutes: 20, skills: ['notes:string6', 'notes:string5'] },
    { id: 'F14', title: 'Minor pentatonic box 1: your first scale', needs: ['F07'], minutes: 25, skills: ['box:minPent:1', 'improv:3notes'] },
    { id: 'F15', title: 'Foundations checkpoint: your first jam', needs: ['F09', 'F10', 'F12', 'F13', 'F14'], minutes: 30, skills: [] },
    { id: 'T01', title: 'Bends and vibrato: making the guitar sing', needs: ['F15'], minutes: 30, skills: ['tech:bend:half', 'tech:bend:whole', 'tech:bend:release', 'tech:vibrato'] },
    { id: 'T02', title: 'Hammer-ons, pull-offs and slides', needs: ['F15'], minutes: 25, skills: ['tech:legato', 'tech:slide'] },
    { id: 'B01', title: 'The shuffle feel', needs: ['F15'], minutes: 25, skills: ['rhythm:triplets', 'rhythm:shuffle', 'ear:swing'] },
    { id: 'B02', title: 'The boogie shuffle riff', needs: ['B01'], minutes: 30, skills: ['riff:boogie', 'form:12bar'] },
    { id: 'B03', title: 'Dominant 7 chords: the blues sound', needs: ['B01'], minutes: 25, skills: ['chord:A7', 'chord:D7', 'chord:E7', 'chord:B7', 'ear:maj-vs-7'] },
    { id: 'B04', title: 'The 12-bar map: quick change, turnaround, intro and ending', needs: ['B02', 'B03'], minutes: 25, skills: ['form:quickChange', 'form:intro', 'form:ending'] },
    { id: 'B05', title: 'The blues scale and the blue note', needs: ['B01'], minutes: 25, skills: ['box:blues:1', 'improv:blues'] },
    { id: 'B06', title: 'Blues licks, double stops and call & response', needs: ['B05', 'T01', 'T02'], minutes: 30, skills: ['lick:blues:*', 'callresponse:blues:1', 'chord:doubleStop'] },
    { id: 'B07', title: 'Phrasing: say less, mean more', needs: ['B06'], minutes: 25, skills: ['improv:space', 'improv:qa'] },
    { id: 'B08', title: 'Major pentatonic and following the changes', needs: ['B07'], minutes: 30, skills: ['box:majPent:1', 'improv:land3rd'] },
    { id: 'B09', title: 'Blues tone', needs: ['T01'], minutes: 20, skills: ['tone:dynamics'] },
    { id: 'B10', title: 'Turnarounds, intros and endings', needs: ['B04', 'B06'], minutes: 25, skills: ['lick:turnaround:E', 'lick:turnaround:A', 'lick:ending'] },
    { id: 'B11', title: 'Slow blues and minor blues', needs: ['B08', 'B10'], minutes: 30, skills: ['rhythm:12-8', 'chord:Am7', 'chord:Dm7', 'chord:Em7', 'improv:minorBlues'] },
    { id: 'B12', title: 'Blues capstone: rhythm and lead over a 12-bar', needs: ['B09', 'B11'], minutes: 40, skills: [] },
    { id: 'R01', title: 'Rock 8ths: down-picked power chords', needs: ['F15'], minutes: 25, skills: ['power:3note', 'rhythm:rock8', 'tech:stops'] },
    { id: 'R02', title: 'Open-position E minor pentatonic and riffs', needs: ['F15'], minutes: 25, skills: ['box:minPent:open', 'riff:R02:*'] },
    { id: 'R03', title: 'Syncopation, accents and stops', needs: ['R01'], minutes: 25, skills: ['rhythm:offbeats', 'rhythm:syncopated', 'rhythm:chuck24'] },
    { id: 'R04', title: 'Rock licks', needs: ['R02', 'T01', 'T02'], minutes: 30, skills: ['lick:rock:*', 'tech:bend:unison'] },
    { id: 'R05', title: 'Open-chord rock rhythm', needs: ['R03', 'F10'], minutes: 25, skills: ['chord:Dsus4', 'chord:Dsus2', 'chord:Asus4', 'chord:Asus2', 'rhythm:syncopatedStrum'] },
    { id: 'R06', title: 'Barre chords', needs: ['R05'], minutes: 30, skills: ['barre:E:maj', 'barre:E:min', 'barre:A:maj', 'barre:A:min'] },
    { id: 'R07', title: '16ths, alternate picking and the gallop', needs: ['R03'], minutes: 25, skills: ['rhythm:chug16', 'rhythm:gallop', 'tech:altPick'] },
    { id: 'R08', title: 'Box 2, the natural minor and the major pentatonic', needs: ['R04'], minutes: 30, skills: ['box:minPent:2', 'link:minPent:1-2', 'pos:aeolian:1', 'box:majPent:1'] },
    { id: 'R09', title: 'Building a solo', needs: ['R08'], minutes: 30, skills: ['improv:motif', 'improv:targets'] },
    { id: 'R10', title: 'Rock tone, gain and muting', needs: ['R07'], minutes: 20, skills: ['tech:muting', 'tone:gain'] },
    { id: 'R11', title: 'Drop D and heavier riffs (optional)', needs: ['R07'], minutes: 25, skills: ['tuning:dropD', 'riff:R11:*'], optional: true },
    { id: 'R12', title: 'Rock capstone: an original song', needs: ['R06', 'R09', 'R10'], minutes: 40, skills: [] },
  ].map((l) => Object.assign(l, { track: l.id[0], optional: !!l.optional }));

  const api = { TRACKS, LESSONS };
  root.CourseMap = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
