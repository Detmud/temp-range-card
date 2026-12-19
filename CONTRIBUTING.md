# Contributing

Bug reports, ideas and pull requests are welcome. Please open an [issue](https://github.com/mawmawmawm/temp-range-card/issues/new/choose) first for anything bigger than a small fix, so we can agree on the option names before you write code.

## Ground rules

- **One file, no build step, no dependencies.** The card is `temp-range-card.js`; HACS ships it as it is.
- **Configs keep working.** Options are never renamed or removed (add, alias or deprecate instead). `tests/compat.js` holds configs from every earlier version and must pass.
- **Every option is documented.** A new option goes into the README tables and the visual editor (`FORM_SCHEMA`, `FORM_LABELS`, `FORM_HELPERS`) in the same change.
- **Simple to set up by hand.** If an option needs a paragraph to explain, look for a simpler one.

## Working on the card

```sh
tests/run.sh       # syntax check + jsdom tests (needs Node)
```

`demo/index.html` renders the card with invented data and a stand-in chart; open it in a browser to see a change. The chart itself is Home Assistant's `statistics-graph` and only shows in a real Home Assistant.

To try a change in your own Home Assistant, copy `temp-range-card.js` to `/config/www/` and add `/local/temp-range-card.js` as a dashboard resource (instead of the HACS one).

## Pull requests

GitHub is a mirror of the maintainer's own Git server. Pull requests are merged there with their original commits, then show up here as merged. Add a line to `CHANGELOG.md` under **Unreleased**.
