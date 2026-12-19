# Tests

jsdom checks of the card logic (rows, min/max, scale, °F, loading state, chart config, editor, configs from earlier versions). They do not render HA's chart.

```sh
tests/run.sh            # all tests; exit 1 if any output differs from tests/expected/
tests/run.sh --update   # accept the current output as the new expectation
```

Each script prints its results; `tests/expected/<name>.txt` holds the reviewed output. After a change, run `--update` and read the diff (`git diff tests/expected`) before committing: every changed line should be one you meant. Needs Node; the script installs jsdom once into `~/.cache/temp-range-card-tests` (`TRC_DEPS` overrides).

A single test by hand:

```sh
NODE_PATH=~/.cache/temp-range-card-tests/node_modules node tests/basic.js temp-range-card.js
```
