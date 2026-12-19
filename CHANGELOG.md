# Changelog

All notable changes to the Temperature Range Card. Versions follow [semantic versioning](https://semver.org): a minor version adds options or features, a patch version fixes things, and no release renames or removes an option. Test builds are tagged `-beta.N` and published as pre-releases.

## Unreleased

### New
- **Humidity cards.** A card whose sensors are humidity sensors shows humidity on the bars: 24 h range, the comfort band behind each bar, `%` and the % chart. The new option `sensor_type` (`temperature` or `humidity`) sets it; when unset, the first sensor's device class decides. One sensor type per card; a card mixing types shows a hint under the rows.
- **Batteries, CO2, PM2.5 and other sensors.** Any sensor with `state_class: measurement` can fill a card; its device class sets the colours. Battery cards: 0–100 % scale, red below 15 %, amber to 30 %, a 30-day window. CO2 cards: scale from 400 ppm, amber from 1000, red from 2000. PM2.5 cards: amber from 15 µg/m³, red from 35. On these three the reading takes the bar colour once it leaves the grey, so a low battery stands out even when its range is a sliver. Other types (power, lux, …): bars in the row colour, values with their unit. `sensor_type` takes `battery`, `carbon_dioxide` and `pm25` too; `stops` works in the card's unit.
- **Longer windows.** `hours` goes up to a year (8760); past 10 days the chart draws daily means, past 90 days weekly means, so long lines stay smooth. `chart: { period: hour }` turns the smoothing off.
- **Rows from areas, floors and labels.** `include` takes sensors the way an action's target does (`floor_id`, `area_id`, `label_id`, `device_id`, `entity_id`, plus `exclude`). Sensors that join an area or label later show up without editing the card. `entities` is optional when `include` is set.

### Editor
- New fields **Also include** (Home Assistant's target picker) and **Sensor type**. The sensor lists offer all sensors.
- The card picker lists the card as **Temperature Range Card (and more)**.
- **Chart → Chart points** sets the chart's period; empty smooths long windows, Hour turns that off.
- **Decimals** and **Window** have no fixed default in the form any more: empty is 1 decimal (0 on humidity, battery, CO2 and PM2.5 cards) and 24 h (30 days on battery cards).

### Docs
- README header: Temperature Range Card\*, and the gallery has a battery card and CO2 / PM2.5 cards.

### Upgrading
Nothing to change. A card whose first sensor is a humidity, battery, CO2 or other non-temperature sensor now renders as that type (before it used temperature colours and `°`). Scales wider than 60 get a tick every 20 instead of every 10; scales reaching 100 or more get at most 3 labels.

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
