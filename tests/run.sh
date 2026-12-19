#!/bin/sh
# Runs every test and compares its output with tests/expected/<name>.txt.
#   tests/run.sh            check (exit 1 on any difference)
#   tests/run.sh --update   write the current output as the new expectation (review the diff before committing)
# Needs Node. jsdom is installed once into $TRC_DEPS (default ~/.cache/temp-range-card-tests).
set -eu
cd "$(dirname "$0")/.."
deps=${TRC_DEPS:-${XDG_CACHE_HOME:-$HOME/.cache}/temp-range-card-tests}
if [ ! -d "$deps/node_modules/jsdom" ]; then
  mkdir -p "$deps"
  (cd "$deps" && npm install --silent jsdom@24.1.3)
fi
node --check temp-range-card.js
mkdir -p tests/expected
fail=0
for t in tests/*.js; do
  n=$(basename "$t" .js)
  exp=tests/expected/$n.txt
  if ! out=$(NODE_PATH="$deps/node_modules" node "$t" temp-range-card.js 2>&1); then
    echo "FAIL $n (crashed)"; printf '%s\n' "$out"; fail=1; continue
  fi
  out=$(printf '%s\n' "$out" | grep -v 'TEMP-RANGE-CARD' || true)  # version banner changes every release
  if [ "${1:-}" = --update ]; then
    printf '%s\n' "$out" > "$exp"; echo "upd  $n"
  elif [ ! -f "$exp" ]; then
    echo "new  $n (no expectation yet, run with --update)"; fail=1
  elif printf '%s\n' "$out" | diff -u "$exp" - > /dev/null; then
    echo "ok   $n"
  else
    echo "FAIL $n"; printf '%s\n' "$out" | diff -u "$exp" - || true; fail=1
  fi
done
exit $fail
