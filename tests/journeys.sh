#!/usr/bin/env bash
# The Opening trainer's whole journeys (npm run test:journeys): real studies, real Lichess figures, the real engine,
# by taps on a phone, live and beta; Lichess stood in at the network (tests/lib/lichess_fake.js). Two at a time, about
# 8 minutes. Before a change to how lines are kept, dropped, read or sent to Lichess goes live.
set -uo pipefail
cd "$(dirname "$0")/.."
export NODE_PATH="$(npm root -g)"
python3 scripts/build-site.py > /dev/null || { echo "FAIL: the site doesn't build"; exit 1; }
out=$(mktemp -d); port=8900
run(){ PORT=$1 node "tests/$2" "${@:3}" > "$out/$1" 2>&1 && echo "ok   $2 ${*:3}" || { echo "FAIL $2 ${*:3}"; grep -v '^ok' "$out/$1" | cut -c1-1500; touch "$out/failed"; }; }
while IFS='|' read -r f a; do
  while [[ $(jobs -rp | wc -l) -ge 2 ]]; do wait -n; done
  port=$((port + 1)); if [[ -n $a ]]; then run $port "$f" "$a" & else run $port "$f" & fi
done <<'J'
journey_mix.js|openings first
journey_mix.js|studies first
journey_mix.js|inside
journey_mix.js|down
journey_studies.js|
journey_lines.js|lines
journey_lines.js|pgn
journey_lines.js|two
journey_lines.js|games
journey_checks.js|
J
wait
[[ -e $out/failed ]] && { echo "journeys: FAILED"; exit 1; }
echo "journeys: all passed"
