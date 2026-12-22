#!/usr/bin/env bash
# The quick tests (npm run test:quick): the ones to run before every push. Builds the site, then runs each test,
# printing its last line, and stops at the first one failing (its whole output shown), so nothing red gets pushed.
# Names as arguments run only the tests whose file name contains one of them (e.g. `npm run test:quick smoke starter`):
# a small change runs its area's tests and the smoke test (under a minute); the whole list once a batch is done.
set -uo pipefail
cd "$(dirname "$0")/.."
export NODE_PATH="$(npm root -g)"
python3 scripts/build-site.py > /dev/null || { echo "FAIL: the site doesn't build"; exit 1; }
TESTS=(
  tests/lint_comments.js
  tests/smoke.py
  tests/board_layout.js
  tests/repertoire.js
  tests/repertoire_study.js
  tests/repertoire_sync.js
  tests/repertoire_room.js
  tests/repertoire_popular.js
  tests/repertoire_state.js
  tests/beta_home.js
  tests/repertoire_starter.js
  tests/repertoire_build.js
  tests/repertoire_rare.js
  tests/repertoire_studymix.js
  tests/repertoire_games.js
  tests/repertoire_readd.js
  tests/repertoire_notation.js
  tests/repertoire_kept.js
  tests/repertoire_clean.js
  tests/repertoire_ownbest.js
  tests/repertoire_rules.js
  tests/repertoire_engine.js
  tests/repertoire_fenimport.js
  tests/explorer_engine.js
  tests/docs.js
  tests/website.py
)
for t in "${TESTS[@]}"; do
  if [[ $# -gt 0 ]]; then hit=0; for a in "$@"; do [[ "$t" == *"$a"* ]] && hit=1; done; [[ $hit -eq 0 ]] && continue; fi
  echo "== ${t#tests/}"
  case "$t" in *.py) out=$(python3 "$t" 2>&1) ;; *) out=$(node "$t" 2>&1) ;; esac
  code=$?
  if [[ $code -ne 0 ]]; then echo "$out" | tail -n 30; echo "FAIL: $t (exit $code)"; exit 1; fi
  echo "$out" | tail -n 1
done
echo "quick tests: all passed"
