# temp-range-card — Claude Context

- HACS dashboard card, one file `temp-range-card.js`, no build step, no dependencies. Forgejo `maw/temp-range-card` is the source; GitHub is the public mirror (HACS only reads GitHub).
- Bump `VERSION` in the JS and tag `vX.Y.Z` per release; HACS offers tagged releases.
- Test before pushing: `node --check temp-range-card.js` and `tests/*.js` (jsdom, see `tests/README.md`). The chart is HA's own `statistics-graph` via `loadCardHelpers`, only testable in HA.
- `demo/index.html`: fake hass + ECharts stand-in for the chart (CDN). Screenshots = that page at 412 px wide, deviceScaleFactor 2, `?theme=dark|light&cards=indoor|indoor,outdoor`, clipped to the card stack; README hero = `&annotate=1` at 560 px. Demo data is invented; never present it as real readings.
- `chart:` object is passed through to `statistics-graph` (card sets `type` + `entities`); the only own key is `chart.height`: it sets the container height and `grid_options.rows`, because statistics-graph fills its container only in that mode (HA frontend `hui-statistics-graph-card.ts`, `hasFixedHeight`).
- Published on GitHub since v0.2.0: no more squashing; normal commits, tag + GitHub release per version.
- Rows re-render only when their own entities change; hidden (`.loading`) until the first min/max fetch.
- Min/max = ws `recorder/statistic_during_period` (`rolling_window`, `types: [min, max]`, `units`), extended by the live state.
- Origin: the "Klima und Steuerung" view of Martin's HA (`maw/ha-config`, `docs/dashboards.md`), which still runs the button-card template version.
- Screenshots: `node demo/shoot.js <dir with node_modules/playwright> "theme=dark&cards=indoor&annotate=1@out.png"` (Chromium via Playwright). Show new images to Martin before committing them.
- Visual editor = static `getConfigForm()` (HA's form editor, `FORM_SCHEMA` in the JS). Entities = HA object selector (`multiple`, `reorder`, fields entity/name/color/min_entity/max_entity). Bare-id entities cannot be shown there: `assertConfig` throws with a hint; `getStubConfig` writes objects. Form defaults must mirror the card's own defaults (ha-form shows `default` for missing keys).
