#!/bin/bash
# Automated check. Opens windows on the current X11 screen and moves the pointer.
cd "$(dirname "$0")/.." || exit 1
mkdir -p measure/out; rm -f measure/out/result.json
eval "$(xdotool getmouselocation --shell)"; px=$X; py=$Y
python3 measure/pattern.py "$PWD/measure/out/expected.json" & pattern=$!
trap 'kill $pattern 2>/dev/null; xdotool mousemove $px $py' EXIT
sleep 1
COLORYARD_AUTOTEST="$PWD/measure/out/result.json" timeout 25 tinyjs dev > measure/out/app.log 2>&1 & app=$!
xdotool search --sync --onlyvisible --name '^Eyedropper overlay$' >/dev/null & search=$!
for _ in $(seq 80); do kill -0 $search 2>/dev/null || break; sleep .1; done
kill $search 2>/dev/null
sleep 1
for i in $(seq 0 500); do xdotool mousemove $((200 + i * 3)) $((200 + i)); sleep .006; done
wait $app
[ -f measure/out/result.json ] || { echo "no result"; cat measure/out/app.log; exit 1; }
python3 measure/report.py measure/out/expected.json measure/out/result.json
