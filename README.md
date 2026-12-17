# Temperature Range Card

A Home Assistant dashboard card: a temperature chart on top, and below it one row per room with

swatch · name · **min** · range bar · **max** · **current**

The bar spans the room's min–max over the last 24 h, coloured cold → neutral → warm; the white dot is the current reading. All rows share one scale, so rooms compare at a glance.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshot-dark.png">
  <img alt="Temperature Range Card: chart, and per room swatch, name, 24 h min, range bar, 24 h max, current reading" src="screenshot-light.png" width="560">
</picture>

## Why

A chart shows how temperatures moved. What it doesn't show at a glance is which room ran warm or cold today, and by how much. The rows add exactly that: each room's 24 h range on one shared scale, coloured by temperature, with the current reading as a dot. A thermometer catching the late-afternoon sun turns into a long red bar you can't miss.

It started as a button-card template with two Statistics helpers per room. It worked, but it was no fun to set up.

## Installation

### HACS

1. HACS → ⋮ → **Custom repositories** → add this repository's URL, type **Dashboard**.
2. Search for **Temperature Range Card** → **Download**.
3. Reload the browser.

### Manual

Copy `temp-range-card.js` to `/config/www/`, then add it under *Settings → Dashboards → ⋮ → Resources* as `/local/temp-range-card.js` (JavaScript module).

## Usage

```yaml
type: custom:temp-range-card
title: Indoor
icon: mdi:home-thermometer
entities:
  - sensor.living_room_temperature
  - entity: sensor.kitchen_temperature
    name: Kitchen
    color: '#1baf7a'
  - sensor.bedroom_temperature
chart:
  min_y_axis: 18
  max_y_axis: 24
  height: 248
```

`height: 248` matches a `statistics-graph` with `grid_options: rows: 4` in a sections view (rows × 56 + gaps × 8).

Sensors need `state_class: measurement` (most temperature sensors have it), otherwise Home Assistant keeps no statistics for them.

### Options

| option | default | |
|---|---|---|
| `entities` | required | list of entity ids or objects (below) |
| `title`, `icon` | – | card header |
| `frame` | `true` | `false` drops the card's background, border and padding, e.g. inside a sections-view section that has its own background |
| `hours` | `24` | window for min/max and the chart |
| `chart` | `true` | `false` hides it; an object is passed to the built-in [`statistics-graph`](https://www.home-assistant.io/dashboards/statistics-graph/) (`min_y_axis`, `max_y_axis`, `fit_y_data`, `period`, `chart_type`, …), plus `height` (px or CSS length; default: the chart picks its own). `type` and `entities` come from the card |
| `show_scale` | `true` | scale row under the bars |
| `scale_min`, `scale_max` | auto | fixed scale; auto = floor(lowest min) … ceil(highest max), ticks every 1/2/5/10° by span |
| `stops` | see below | segment colours `[[temperature, '#hex'], …]`, interpolated |
| `decimals` | `1` | |
| `name_width` | `100` | name column in px; keep it equal across cards and their bars line up |

Two cards with the same `name_width`: the bars line up, and each card scales to its own range.

<img alt="Two stacked cards" src="screenshot-stacked.png" width="412">

Entity objects:

| key | |
|---|---|
| `entity` | temperature sensor |
| `name` | defaults to the friendly name |
| `color` | swatch and chart line; defaults to a built-in palette |
| `min_entity`, `max_entity` | take min/max from these sensors instead of the statistics (e.g. "since midnight" helpers) |

Default `stops` (°C): `[[14, '#1c5cab'], [17, '#3987e5'], [19, '#898781'], [21, '#898781'], [23, '#e66767'], [26, '#c62f2f']]`. Sensors in °F get the same stops converted.

## Notes

- Min/max use 5-minute statistics, extended by the current reading, so a fresh low or high shows up at once.
- A sensor without statistics shows `–` for min/max; give it `min_entity`/`max_entity` or a `state_class`.
- `demo/index.html` renders the card with demo data and a stand-in chart; the screenshots come from it (`?theme=dark|light`, `&cards=indoor|indoor,outdoor`, `&annotate=1` for the README image, `&section=1&frame=false` for the section look).

## License

MIT
