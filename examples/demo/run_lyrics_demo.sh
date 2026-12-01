#!/usr/bin/env bash
# Lyric lines on a 9:16 reel, from a synthetic song in invented words: tap (the
# taps are simulated), snap, cards, render, proof. See docs/LYRICS.md.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
python=${PYTHON:-python3}
kp() { "$python" -m kaleidophone.cli "$@"; }

"$python" "$HERE/generate_lyrics_demo.py"
cd "$HERE/_fixtures/lyrics"

kp envelope master.wav --stem vocals=vocals.wav -o demo.songpack.json
kp lyrics check words.lyrics.txt -o demo.lyrics.json --audio master.wav --synthetic --force
kp lyrics tap demo.lyrics.json --taps taps.json
kp lyrics snap demo.lyrics.json --pack demo.songpack.json

kp compose brief.yaml -o edl.json
kp lyrics cards demo.lyrics.json --brief brief.yaml -o reel.lyrics.yaml
kp silent edl.json brief.yaml -o plain.mp4
kp lyrics check demo.lyrics.json --brief brief.yaml --video plain.mp4
kp silent edl.json reel.lyrics.yaml -o silent.mp4
kp remux silent.mp4 master.wav -o reel.mp4
kp lyrics proof demo.lyrics.json --pack demo.songpack.json -o timing.png --animatic --audio master.wav

echo
echo "Done -- $PWD/reel.mp4 and $PWD/timing.png"
