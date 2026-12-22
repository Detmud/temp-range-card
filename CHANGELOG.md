# Changelog

All notable changes to the Temperature Range Card. Versions follow [semantic versioning](https://semver.org): a minor version adds options or features, a patch version fixes things, and no release renames or removes an option. Test builds are tagged `-beta.N` and published as pre-releases.

## Unreleased

### New
- **Heating strip** (`heating: true`): a thin lane under each row, in the row colour, marking when the room's climate entity was heating (`hvac_action`), on the chart's time axis, with the hours in the window. The climate entity is found on the sensor's device or as the only one in the room; `climate_entity` sets it per row.

### Editor
- New fields: Heating strip (Chart), Climate entity (per sensor).

### Docs
- README: heating strip example with screenshot (demo: `&heating=1`); `SECURITY.md`: the history request it makes.

## [0.7.0](https://github.com/mawmawmawm/temp-range-card/releases/tag/v0.7.0) - 2026-12-22

### New
- **Batteries, CO2, PM2.5 and other sensors.** The device class picks the colours:
  - Battery: red below 15 %, amber below 30 %, 30-day window
  - CO2: amber from 1000 ppm, red from 2000
  - PM2.5: amber from 15 µg/m³, red from 35
  - Anything else with statistics (power, lux, …): bars in the row colour
- **Humidity cards:** humidity bars, comfort band and % chart.
- **`sensor_type`:** `temperature`, `humidity`, `battery`, `carbon_dioxide` or `pm25`. Empty: from the first sensor.
- **`include`:** rows from areas, floors, labels or devices, with `exclude`.
- **Theme variables** `trc-dry-color`, `trc-wet-color`, `trc-dot-color`, `trc-dot-ring-color` (README → Theme). Defaults unchanged.
- **`reading_position: start`** puts the current reading next to the name: name · reading · min · bar · max ([#4](https://github.com/mawmawmawm/temp-range-card/issues/4)). Default `end`, as before.
- **`hours` up to a year.** Long charts are smoothed (daily past 10 days, weekly past 90); `chart: { period: hour }` turns that off.

### Fixed
- Numbers follow your number format in the profile, like Home Assistant's own cards: decimal comma, thousands separators (`1.850 ppm`), or none. Without `decimals`, a sensor's display precision (entity settings) sets its decimals.
- Keyboard: Tab reaches each row (and its humidity reading), Enter or Space opens the sensor; screen readers read the row's name, reading, min and max. The °C / % switch shows a focus ring.
- Texts in German when Home Assistant is set to German: the card's notes, the visual editor, config errors and the card picker. Other languages stay English.
- Narrow cards: readings no longer wrap (`2,526` / `ppm`), and scale labels that would overlap are left out.
- A failed min/max request keeps the last values instead of emptying the bars, and is retried after 30 s (then 1, 2, 4 and 5 min) instead of 5 min.
- A sensor listed twice, or a humidity sensor shared by several rows, is requested once per refresh.
- `color` values that are not a colour (hex, name, `rgb()`/`hsl()`, `var(--…)`) are no longer written into the page; the swatch or icon turns grey.
- The card releases its size watcher when it leaves the page (switching dashboards).
- Units and device classes from sensors are no longer written into the page as given (beta.1 showed the unit of non-temperature sensors unescaped).
- A sensor whose device class matches a built-in JavaScript name (`constructor`, …) no longer stops the card from drawing.
- Numbers typed in YAML that the card cannot use fall back to the default instead of breaking it: `decimals` outside 0–20, `hours` of 0 or less, text in `hours`, `decimals` or the scale options. Extreme scale values (`scale_min`/`scale_max`, `humidity_scale_min`/`humidity_scale_max`, numbers like `1e20`) can no longer freeze the dashboard: a scale has at most 50 ticks.

### Editor
- New fields: Also include, Sensor type, Current reading, Chart points.
- Card picker name: Temperature Range Card (and more).

### Docs
- `SECURITY.md`: how to report a problem privately, what the card reads and stores, and what it never does (no outside requests, no `eval`, no service calls).
- README: How it's built, new header image.

### Upgrading
- No config changes needed.
- Numbers may look different: decimal comma and thousands separators per your profile; sensors with a display precision show that many decimals unless `decimals` is set.
- A card whose first sensor is not a temperature sensor now renders as that type.
- Wide scales show fewer tick labels.

## [0.5.1](https://github.com/mawmawmawm/temp-range-card/releases/tag/v0.5.1) - 2026-12-19

### Fixed
- `stops` is checked when the card loads: each entry must be `[temperature, '#hex colour']` (`#rgb`, `#rrggbb` or `#rrggbbaa`). Anything else shows a config error with an example, instead of bars without colour. An empty `stops` list no longer stops the card from drawing.
- Colours from `stops` are no longer written into the page as given; the card only uses the colour values it computes from them.

### Upgrading
Nothing to change for `stops` with hex colours, as the README documents. A `stops` list with colour names (`red`) or other formats, which drew bars without colour before, now shows an error saying what to write.

## [0.5.0](https://github.com/mawmawmawm/temp-range-card/releases/tag/v0.5.0) - 2026-12-18

### New
- **Room icons instead of names.** Set `row_label: icon` (or `both` for icon + name). Each row takes the icon of the sensor's room (the sensor's own area, or its device's), then the sensor's icon, then a thermometer. Override any row with `icon:`. Icons are drawn in the row colour, with or without the chart. With icons only, the label column shrinks to 24 px and the bars get the room; `name_width` still overrides it. The name stays available as the row's tooltip.
- **°C / % choice is remembered.** Each device keeps the last switch position per card. `chart_mode: humidity` makes a card start on humidity until someone switches.
- **New cards start with one sensor per room.** Adding the card picks one temperature sensor from each area (up to 8, named after the area) instead of the first three sensors found ([#2](https://github.com/mawmawmawm/temp-range-card/issues/2)).

### Editor
- Regrouped: sensors and the basics first, then three fold-outs: **Scale**, **Chart** and **Humidity**.
- New fields: **Rows show** (name / icon / both), **Chart starts on**, and a per-sensor **Icon**.

### Docs
- New README header and logo, plus a gallery: phone and wide layouts, humidity on and off, chart hidden, icons and names, light and dark.

### Upgrading
Nothing to change. No option was renamed or removed; configs from v0.2 to v0.4 render exactly as before.

## [0.4.0](https://github.com/mawmawmawm/temp-range-card/releases/tag/v0.4.0) - 2026-12-17

### New
- **Humidity.** Each row picks up the humidity sensor on its temperature sensor's device: a thin humidity range bar under the temperature bar (40–60 % band shaded, `humidity_comfort`) and the current humidity under the temperature. `humidity_entity` picks another sensor, `humidity: false` (row or card) turns it off.
- **°C / % switch.** Flips the chart to a second `statistics-graph` for humidity (`humidity_chart`).
- **`show_chart`.** Hides the chart; `chart: false` keeps working in YAML.

### Fixed
- Colour swatches only show with the chart, since they are its legend ([#1](https://github.com/mawmawmawm/temp-range-card/issues/1)).

### Editor
- **Chart** toggle (`show_chart`). The editor asks for `show_chart: false` instead of `chart: false`.

### Upgrading
Nothing to change. Rows whose sensor's device has a humidity sensor now show humidity; set `humidity: false` to keep the old look.

## [0.3.1](https://github.com/mawmawmawm/temp-range-card/releases/tag/v0.3.1) - 2026-12-17

### Editor
- Per-sensor name, colour and min/max sensors in the visual editor.

### Upgrading
Nothing to change.

## [0.3.0](https://github.com/mawmawmawm/temp-range-card/releases/tag/v0.3.0) - 2026-12-17

### Editor
- Visual editor (HA's form editor): sortable sensor list plus the card options. Sensors must be written as `- entity: sensor.x` for the editor; bare ids keep working in YAML.

### Docs
- README rewritten, annotated screenshot in dark and light.

### Upgrading
Nothing to change.

## [0.2.2](https://github.com/mawmawmawm/temp-range-card/releases/tag/v0.2.2) - 2026-12-17

### New
- `frame: false` drops the card's background, border and padding, for cards inside a section background.

## 0.2.1 - 2026-12-17

### New
- `chart.height` sets the chart's height (px or CSS length) and matches it to a section's grid rows.

## [0.2.0](https://github.com/mawmawmawm/temp-range-card/releases/tag/v0.2.0) - 2026-12-17

First public release: per room a 24 h min–max bar with the current reading on one shared colour scale, min and max from Home Assistant's long-term statistics, and Home Assistant's own `statistics-graph` as the chart.
