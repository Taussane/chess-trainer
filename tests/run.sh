#!/usr/bin/env bash
# tests/run.sh "test [arguments]"…: each test, two at a time (the machine's two cores), its last line and its time; a
# failing one's output shown, exit 1. Used by check.sh, quick.sh and release.sh.
export NODE_PATH="$(npm root -g)"; out=$(mktemp -d); export out
one(){ f=${1%% *}; s=$SECONDS; n=$(basename "$f"); case "$f" in *.py) timeout 600 python3 $1 ;; *) timeout 600 node $1 ;; esac > "$out/$n.log" 2>&1; c=$?
  if [[ $c -eq 0 ]]; then echo "ok   $n $((SECONDS - s))s"; else echo "FAIL $n (exit $c)"; grep -E '^FAIL|rror|after:' "$out/$n.log" | head -n 12 | cut -c1-700; tail -n 5 "$out/$n.log" | cut -c1-400; touch "$out/failed"; fi; }
export -f one
printf '%s\0' "$@" | xargs -0 -P "${JOBS:-2}" -I{} bash -c 'one "$1"' _ {}
[[ -e $out/failed ]] && { echo "FAILED"; exit 1; }
echo "all passed, $# tests in ${SECONDS}s"
