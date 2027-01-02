#!/usr/bin/env bash
# The quick tests (npm run test:quick): once a batch of changes is done (each change on its own: npm run check, which picks
# its tests). Two at a time. Names as arguments run only the tests whose file name contains one of them.
set -uo pipefail
cd "$(dirname "$0")/.."
export NODE_PATH="$(npm root -g)"
python3 scripts/build-site.py > /dev/null || { echo "FAIL: the site doesn't build"; exit 1; }
TESTS=(
  tests/lint_comments.js
  tests/trainer_core.js   # (5758: a line of yours hidden by the same one in another order, 27 Dec 2026)
  "tests/trainer_core.js 5758 1"
  tests/notices.js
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
  tests/repertoire_transpose.js
  tests/repertoire_games.js
  tests/repertoire_readd.js
  tests/repertoire_notation.js
  tests/repertoire_kept.js
  tests/repertoire_setup.js
  tests/repertoire_side.js
  tests/sideways_bars.js
  tests/repertoire_import.js
  tests/repertoire_marks.js
  tests/repertoire_ownbest.js
  tests/repertoire_rules.js
  tests/repertoire_engine.js
  tests/repertoire_fenimport.js
  tests/candidates_three.js
  tests/game_mark.js
  tests/celebrate.js
  tests/share_links.js
  tests/effects.js
  tests/own_spacing.js
  tests/one_eval.js
  tests/lichess_review.js
  tests/mate_grades.js
  tests/explorer_engine.js
  tests/explorer_review.js
  tests/explorer_pgn.js
  tests/explorer_picture.js
  tests/docs.js
  tests/play_app.js
  tests/offline.js
  tests/engines.js
  tests/repertoire_slide.js
  tests/website.py
)
PICK=()
for t in "${TESTS[@]}"; do
  if [[ $# -gt 0 ]]; then hit=0; for a in "$@"; do [[ "$t" == *"$a"* ]] && hit=1; done; [[ $hit -eq 0 ]] && continue; fi
  PICK+=("$t")
done
exec bash tests/run.sh "${PICK[@]}"
