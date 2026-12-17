# Tests

jsdom checks of the card logic (rows, min/max, scale, °F, loading state, chart config). They do not render HA's chart.

```sh
mkdir -p /tmp/trc && (cd /tmp/trc && npm install jsdom@24.1.3)
for t in tests/*.js; do NODE_PATH=/tmp/trc/node_modules node "$t" temp-range-card.js; done
```

Each script prints its results; compare with the expectations in the script (no assertion framework).
