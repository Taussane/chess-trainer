#!/usr/bin/env bash
# npm run check [names]: what a change needs before it's pushed, chosen from the files changed (against what's online).
#   always: the site builds, no code hidden after a comment
#   app/trainer/lines, study, openings, import: the data rules (trainer_core, 40 random sequences)
#   app/, styles, texts: the smoke test
#   names: the area's own tests too (e.g. `npm run check games popular`), whose file name contains one of them
# Then, less often: npm run test:quick (a batch done), npm run test:release (before going live, or how lines are kept or
# sent to Lichess reworked). A wrong order of actions found by a player: its sequence goes in tests/trainer_core.js.
set -uo pipefail
cd "$(dirname "$0")/.."
export NODE_PATH="$(npm root -g)"
python3 scripts/build-site.py > /dev/null || { echo "FAIL: the site doesn't build"; exit 1; }
ch=$( { git diff --name-only origin/main; git ls-files -o --exclude-standard; } | sort -u ); T=(tests/lint_comments.js)
grep -qE '^app/trainer/(lines|study|openings|import)\.js|^tests/(trainer_core|lib/)' <<< "$ch" && T+=("tests/trainer_core.js $((RANDOM % 9000 + 1)) 40")
grep -qE '^app/' <<< "$ch" && T+=(tests/smoke.py)
for a in "$@"; do for f in tests/*"$a"*.js tests/*"$a"*.py; do [[ -e $f && " ${T[*]} " != *" $f "* ]] && T+=("$f"); done; done
exec bash tests/run.sh "${T[@]}"
