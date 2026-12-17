# Temperature Range Card

Every room's last 24 hours on one scale: a temperature chart, and per room a min–max bar with the current reading. Humidity rides along where the sensor has it.

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz/docs/faq/custom_repositories/)
[![Release](https://img.shields.io/github/v/release/mawmawmawm/temp-range-card)](https://github.com/mawmawmawm/temp-range-card/releases/latest)
[![License: MIT](https://img.shields.io/github/license/mawmawmawm/temp-range-card)](LICENSE)

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=mawmawmawm&repository=temp-range-card&category=plugin)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshot-dark.png">
  <img alt="Temperature Range Card: °C / % chart switch, and per room swatch, name, 24 h min, temperature range bar, humidity range bar, 24 h max, current temperature and humidity" src="screenshot-light.png" width="580">
</picture>

## Features

- **No helpers.** Min and max come straight from Home Assistant's long-term statistics, as a rolling 24 h window.
- **One scale per card.** Every bar uses the same scale, coloured from cold blue through neutral grey to warm red; the dot is the current reading.
- **Built-in chart.** Home Assistant's own `statistics-graph`, line colours matched to the row swatches, so the rows double as the legend.
- **Humidity, optional.** A thin humidity bar under each temperature bar (24 h range, 40–60 % shaded) and the current humidity under the temperature. A °C / % switch flips the chart. The humidity sensor of the same device is picked up by itself; pick another per room, or turn it off.
- **Fits into sections.** `frame: false` drops the card's own box, `chart.height` matches the chart to a section's grid rows.
- **°C and °F.** The colour scale follows the sensor's unit.

## Why

A chart shows how temperatures moved. What it doesn't show at a glance is which room ran warm or cold today, and by how much. The rows add exactly that. A thermometer catching the late-afternoon sun turns into a long red bar you can't miss.

It started as a button-card template with two Statistics helpers per room. It worked, but it was no fun to set up.

## Installation

### HACS

1. Click the **Open in HACS** button above, or add this repository under HACS → ⋮ → **Custom repositories** (type **Dashboard**).
2. **Download** the card. HACS registers the resource.
3. Reload the browser (on the Companion app: Settings → Debugging → Reset frontend cache).

### Manual

Copy `temp-range-card.js` to `/config/www/`, then add `/local/temp-range-card.js` as a JavaScript module under *Settings → Dashboards → ⋮ → Resources*.

## Quick start

```yaml
type: custom:temp-range-card
entities:
  - entity: sensor.living_room_temperature
  - entity: sensor.kitchen_temperature
  - entity: sensor.bedroom_temperature
```

If a sensor's device also has a humidity sensor, its row shows humidity too. The sensors need `state_class: measurement`; most temperature and humidity sensors have it. Without it Home Assistant keeps no statistics, and the row shows `–` for min and max.

Or add the card from the card picker and use the visual editor: a sortable sensor list (name, colour, optional min/max and humidity sensors per sensor) plus the card, chart and humidity options. Short YAML with bare ids (`- sensor.x`) works too, but the visual editor needs the `- entity:` form.

## Options

| option | default | |
|---|---|---|
| `entities` | required | entity objects (below) or bare entity ids |
| `title`, `icon` | – | card header |
| `hours` | `24` | window for min/max and the chart |
| `frame` | `true` | `false` drops the card's background, border and padding |
| `show_chart` | `true` | `false` hides the chart, and with it the colour swatches (they are its legend) |
| `chart` | – | An object is passed to the built-in [`statistics-graph`](https://www.home-assistant.io/dashboards/statistics-graph/) (`min_y_axis`, `max_y_axis`, `fit_y_data`, `period`, `chart_type`, …), plus `height` (px or CSS length; default: the chart picks its own). `type` and `entities` come from the card |
| `show_scale` | `true` | scale row under the bars |
| `scale_min`, `scale_max` | auto | fixed scale; auto = floor(lowest min) … ceil(highest max), ticks every 1/2/5/10° by span |
| `stops` | see below | segment colours `[[temperature, '#hex'], …]`, interpolated |
| `decimals` | `1` | |
| `name_width` | `100` | name column in px; keep it equal across cards and their bars line up |
| `humidity` | `true` | `false` turns humidity off for the whole card: no humidity bars, no switch |
| `humidity_scale_min`, `humidity_scale_max` | auto | humidity scale; auto = 30–70 %, widened to the data |
| `humidity_comfort` | `[40, 60]` | shaded band; below it the reading turns amber, above it blue |
| `humidity_chart` | – | `statistics-graph` options for the % chart; defaults `min_y_axis: 30`, `max_y_axis: 70`, `fit_y_data: true`. Everything else (period, height, …) comes from `chart` |

Entity objects:

| key | |
|---|---|
| `entity` | temperature sensor |
| `name` | defaults to the friendly name |
| `color` | swatch and chart line; defaults to a built-in palette |
| `min_entity`, `max_entity` | take min and max from these sensors instead of the statistics |
| `humidity_entity` | humidity sensor for this row; default: the humidity sensor on the temperature sensor's device |
| `humidity` | `false`: no humidity for this row |

Default `stops` (°C): `[[14, '#1c5cab'], [17, '#3987e5'], [19, '#898781'], [21, '#898781'], [23, '#e66767'], [26, '#c62f2f']]`. Sensors in °F get the same stops converted.

## Examples

### Inside a section

A section with its own background, the card without its own box, and a chart as tall as a `statistics-graph` with `grid_options: rows: 4` (rows × 56 px + gaps × 8 px = 248 px):

```yaml
type: grid
cards:
  - type: heading
    heading: Indoor
    icon: mdi:home-thermometer
  - type: custom:temp-range-card
    frame: false
    entities:
      - entity: sensor.living_room_temperature
        name: Living room
        color: '#2a78d6'
      - entity: sensor.kitchen_temperature
        name: Kitchen
        color: '#1baf7a'
    chart:
      min_y_axis: 18
      max_y_axis: 24
      fit_y_data: true
      height: 248
```

Cards with the same `name_width` line up, and each scales to its own range. Without a title the °C / % switch sits on the chart:

<img alt="Two stacked cards with aligned bars" src="screenshot-stacked.png" width="412">

### Humidity

Rows find their humidity sensor on the temperature sensor's device. Set one by hand where the device has none or a better sensor sits in the room, and switch it off where it makes no sense:

```yaml
entities:
  - entity: sensor.living_room_temperature        # humidity from the same device
  - entity: sensor.dining_temperature
    humidity_entity: sensor.air_monitor_humidity  # a better sensor in the room
  - entity: sensor.cellar_temperature
    humidity_entity: sensor.cellar_humidity       # template sensor, no device
  - entity: sensor.floor_heating_temperature
    humidity: false                               # thermostat reports humidity, not useful here
humidity_chart:
  min_y_axis: 30
  max_y_axis: 80
```

The switch at the top right flips the chart to humidity; the rows stay as they are. It always starts on °C.

<img alt="The same card with the chart switched to humidity" src="screenshot-humidity.png" width="412">

### Outdoor, fixed scale

```yaml
type: custom:temp-range-card
title: Outside
entities:
  - sensor.balcony_temperature
  - sensor.cellar_temperature
scale_min: -10
scale_max: 30
chart:
  min_y_axis: -10
  max_y_axis: 30
```

### Since midnight instead of rolling 24 h

Point a row at your own min/max sensors, e.g. trigger-based template sensors that reset at 00:00:

```yaml
entities:
  - entity: sensor.floor_heating_temperature
    name: Floor heating
    min_entity: sensor.floor_heating_min_today
    max_entity: sensor.floor_heating_max_today
```

### Fahrenheit, own colours

```yaml
entities:
  - sensor.office_temperature
stops: [[60, '#1c5cab'], [66, '#898781'], [72, '#898781'], [80, '#c62f2f']]
```

## Troubleshooting

- **Min and max show `–`.** The sensor has no statistics: give it `state_class: measurement`, or set `min_entity`/`max_entity`. New sensors need a few minutes for their first 5-minute statistics.
- **"Custom element doesn't exist: temp-range-card".** The browser still has the old resource list: reload, or reset the frontend cache in the Companion app.
- **Values differ by 0.1 from a Statistics helper.** The card reads 5-minute statistics and rounds to `decimals`; helpers round when they store.
- **No humidity bar.** The humidity sensor is not on the temperature sensor's device: set `humidity_entity`. It also needs `state_class: measurement`.
- **A humidity bar where none belongs** (e.g. a floor-heating thermostat that reports humidity): `humidity: false` on that row.
- **The visual editor says the config is not supported.** The sensors are listed as bare ids (`- sensor.x`); write them as `- entity: sensor.x`. Or the card has `chart: false` (still fine in YAML); the editor needs `show_chart: false`.

## How it works

- Min and max: the websocket command `recorder/statistic_during_period` with a rolling window of `hours`, extended by the live state, refreshed every 5 minutes. Humidity the same way.
- Humidity sensor lookup: sensors with `device_class: humidity` on the temperature sensor's device; the one whose id matches with `temperature` → `humidity` wins, then the first that is neither hidden nor diagnostic.
- Rows redraw only when their own sensors change; until the first min/max arrive they stay hidden, so the scale doesn't jump.
- The chart is Home Assistant's `statistics-graph`, created through the card helpers; `chart.height` switches it to fixed-height mode. The % chart is a second one, built on the first switch and kept.

## Development

- One file, `temp-range-card.js`, no build step and no dependencies.
- `tests/`: jsdom checks of the card logic (see `tests/README.md`).
- `demo/index.html` renders the card with invented demo data and a stand-in chart; the screenshots come from it via `demo/shoot.js`.

## License

MIT
