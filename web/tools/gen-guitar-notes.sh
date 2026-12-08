#!/bin/sh
# Builds web/test/data/notes/: real guitar notes for the chord checker's tests (web/test/chordcheck.test.js).
# Source: the guitar samples of tonejs-instruments by Nicholaus Brosowsky (CC BY 3.0), from npm:
#   npm pack tonejs-instrument-guitar-acoustic-mp3 tonejs-instrument-guitar-electric-mp3
# then: sh web/tools/gen-guitar-notes.sh <folder the .tgz files were unpacked into>
# Each note: mono, 12 kHz, the first 1.6 s, 16-bit little-endian PCM (as test/data's tuner clips).
set -e
SRC="$1"
OUT="$(dirname "$0")/../test/data/notes"
mkdir -p "$OUT"
for kind in acoustic electric; do
  for f in $(find "$SRC" -path "*guitar-$kind-mp3*" -name '*.mp3'); do
    n=$(basename "$f" .mp3 | sed 's/s/#/')
    case "$n" in
      [A-G]1|[A-G]#1|[A-G]5|[A-G]#5|[A-G]6) continue ;; # outside the chords' range (E2-A4)
    esac
    ffmpeg -loglevel error -y -i "$f" -t 1.6 -ac 1 -ar 12000 -f s16le "$OUT/guitar-$kind-$(echo "$n" | sed 's/#/s/').s16"
  done
done
