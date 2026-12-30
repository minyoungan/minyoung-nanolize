#!/usr/bin/env bash
# Needs: pip install kokoro-onnx soundfile numpy scipy pillow; ffmpeg; Inter and Caladea fonts.
# models/ holds kokoro-v1.0.onnx and voices-v1.0.bin from github.com/thewh1teagle/kokoro-onnx releases (model-files-v1.0).
set -euo pipefail
cd "$(dirname "$0")" && mkdir -p out build
python3 audio.py
pids=(); for i in 0 1 2 3; do python3 render.py $i 4 & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
printf "file 'part%d.mp4'\n" 0 1 2 3 > build/list.txt
ffmpeg -v error -y -f concat -safe 0 -i build/list.txt -i build/audio.wav -c:v copy -c:a aac -b:a 160k -movflags +faststart out/ritz-carlton-yacht-guide.mp4
rm -r build
