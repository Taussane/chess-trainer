#!/usr/bin/env bash
# npm run test:release: everything, before going live or after reworking how data is kept: the quick list, the data rules
# at length, by taps in any order, whole journeys with real studies and the real engine, random taps. About 30 minutes.
set -uo pipefail
cd "$(dirname "$0")/.."
bash tests/quick.sh && bash tests/run.sh "tests/trainer_core.js 1 400" "tests/repertoire_clean.js" "tests/monkey_trainer.js 2" "tests/monkey_trainer.js 5" && bash tests/journeys.sh
