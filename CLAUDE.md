# temp-range-card — Claude Context

- HACS dashboard card, one file `temp-range-card.js`, no build step, no dependencies. Forgejo `maw/temp-range-card` is the source; GitHub is the public mirror (HACS only reads GitHub).
- Bump `VERSION` in the JS and tag `vX.Y.Z` per release; HACS offers tagged releases.
- Test before pushing: `node --check temp-range-card.js`. The chart is HA's own `statistics-graph` via `loadCardHelpers`, only testable in HA.
- `demo/index.html`: fake hass + ECharts stand-in for the chart (CDN). Screenshots = that page at 412 px wide, deviceScaleFactor 2, `?theme=dark|light&cards=indoor|indoor,outdoor`, clipped to the card stack. Demo data is invented; never present it as real readings.
- `chart:` object is passed through to `statistics-graph` (card sets `type` + `entities`); no own chart options.
- Rows re-render only when their own entities change; hidden (`.loading`) until the first min/max fetch.
- Min/max = ws `recorder/statistic_during_period` (`rolling_window`, `types: [min, max]`, `units`), extended by the live state.
- Origin: the "Klima und Steuerung" view of Martin's HA (`maw/ha-config`, `docs/dashboards.md`), which still runs the button-card template version.
