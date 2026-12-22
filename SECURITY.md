# Security

## Reporting a problem

Please report security problems privately, not as a public issue: email **temp-range-card2026@webermartin.net**. Say which version you looked at and, if you can, how to reproduce it. Reports are answered, fixed in a new version and credited in the changelog if you like.

## Supported versions

The latest release and the latest beta. Fixes ship as a new version; older versions are not patched.

## What the card does

Like every dashboard card, it runs in the browser inside the Home Assistant frontend, with the rights of whoever is signed in.

- **Reads** sensor states and the entity, device and area registries that the frontend already holds.
- **Asks Home Assistant** for min and max through the frontend's own connection: one websocket command, `recorder/statistic_during_period`. With `heating: true` also `history/history_during_period` for the climate entities' `hvac_action`.
- **Draws the chart** with Home Assistant's own `statistics-graph` card.
- **Stores** one value per card in the browser's local storage: the last °C / % chart choice.

## What it does not do

- No requests of its own: no `fetch`, no `XMLHttpRequest`, no extra websocket, no outside URLs, no fonts or scripts from other servers.
- No `eval`, no `new Function`, no code loaded at runtime.
- No service calls: it changes nothing in Home Assistant.
- No cookies, no tracking.

Text that comes from sensors or the config (names, units, device classes, ids, icons, colours) is escaped before it goes into the page. Colours in `stops` must be hex values; the card writes only the colours it computes from them.

## Past reports

| found in | what | fixed in |
|---|---|---|
| v0.5.0 and earlier | colours from `stops` written into the page unescaped (config only) | v0.5.1 |
| v0.7.0-beta.1 | sensor units and device classes written into the page unescaped | v0.7.0-beta.2 |
| v0.7.0-beta.1 | row `color` written into inline CSS unchecked, could load an outside URL (config only) | v0.7.0-beta.2 |
