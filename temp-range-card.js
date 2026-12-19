const VERSION = '0.5.0';

const PALETTE = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#c2255c', '#e87ba4', '#6250d6',
  '#70adfb', '#b45004', '#0f8b8d', '#9b59b6', '#898781'];
const STOPS_C = [[14, '#1c5cab'], [17, '#3987e5'], [19, '#898781'], [21, '#898781'], [23, '#e66767'], [26, '#c62f2f']];
const TEMP_UNITS = ['°C', '°F', 'K'];
const HUM_COMFORT = [40, 60];
const humStops = ([a, b]) => [[a - 10, '#d08a2e'], [a, '#898781'], [b, '#898781'], [b + 10, '#3987e5'], [b + 25, '#1c5cab']];
const REFRESH_MS = 300000;
const CHART_DEFAULTS = { chart_type: 'line', period: '5minute', stat_types: ['mean'], hide_legend: true };

const num = (s) => { const x = s ? parseFloat(s.state) : NaN; return Number.isFinite(x) ? x : null; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hexRgb = (h) => {
  let x = String(h).replace('#', '');
  if (x.length === 3) x = x.split('').map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(x.substr(i, 2), 16));
};
const rgb = (h) => `rgb(${hexRgb(h).join(',')})`;
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const validStops = (s) => Array.isArray(s) && s.length > 0 && s.every((p) => Array.isArray(p)
  && ['number', 'string'].includes(typeof p[0]) && String(p[0]).trim() !== '' && Number.isFinite(Number(p[0])) && HEX.test(p[1]));
const colorAt = (stops, v) => {
  if (v <= stops[0][0]) return rgb(stops[0][1]);
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const f = (v - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
      const a = hexRgb(stops[i - 1][1]), b = hexRgb(stops[i][1]);
      return `rgb(${a.map((c, j) => Math.round(c + (b[j] - c) * f)).join(',')})`;
    }
  }
  return rgb(stops[stops.length - 1][1]);
};
const tickStep = (span) => (span <= 6 ? 1 : span <= 12 ? 2 : span <= 30 ? 5 : 10);

const num_box = (extra = {}) => ({ number: { mode: 'box', ...extra } });
// Editor: sensors first, then header, rows, window; Scale, Chart and Humidity fold out.
const FORM_SCHEMA = [
  { name: 'entities', required: true, selector: { object: {
    multiple: true, reorder: true, label_field: 'entity', description_field: 'name',
    fields: {
      entity: { label: 'Sensor', required: true, selector: { entity: { filter: { domain: 'sensor', device_class: 'temperature' } } } },
      name: { label: 'Name', description: 'Empty: the sensor name.', selector: { text: {} } },
      icon: { label: 'Icon', description: "Used when rows show icons. Empty: the room's icon.", selector: { icon: {} } },
      color: { label: 'Colour', description: 'Chart line and swatch, hex, e.g. #2a78d6. Empty: built-in palette.', selector: { text: {} } },
      humidity_entity: { label: 'Humidity sensor', description: 'Empty: the humidity sensor of the same device.', selector: { entity: { filter: { domain: 'sensor', device_class: 'humidity' } } } },
      humidity: { label: 'Show humidity', default: true, selector: { boolean: {} } },
      min_entity: { label: 'Min sensor', description: 'Optional: min from this sensor instead of the statistics.', selector: { entity: { filter: { domain: 'sensor' } } } },
      max_entity: { label: 'Max sensor', description: 'Optional: max from this sensor instead of the statistics.', selector: { entity: { filter: { domain: 'sensor' } } } },
    },
  } } },
  { type: 'grid', name: '', schema: [{ name: 'title', selector: { text: {} } }, { name: 'icon', selector: { icon: {} } }] },
  { type: 'grid', name: '', schema: [
    { name: 'row_label', default: 'name', selector: { select: { mode: 'dropdown', options: [
      { value: 'name', label: 'Name' }, { value: 'icon', label: 'Icon' }, { value: 'both', label: 'Icon and name' }] } } },
    { name: 'name_width', selector: num_box({ min: 16, max: 300, unit_of_measurement: 'px' }) },
  ] },
  { type: 'grid', name: '', schema: [
    { name: 'hours', default: 24, selector: num_box({ min: 1, max: 240, unit_of_measurement: 'h' }) },
    { name: 'decimals', default: 1, selector: num_box({ min: 0, max: 2 }) },
  ] },
  { name: 'frame', default: true, selector: { boolean: {} } },
  { type: 'expandable', name: '', title: 'Scale', schema: [
    { name: 'show_scale', default: true, selector: { boolean: {} } },
    { type: 'grid', name: '', schema: [
      { name: 'scale_min', selector: num_box({ step: 1 }) },
      { name: 'scale_max', selector: num_box({ step: 1 }) },
    ] },
  ] },
  { type: 'expandable', name: '', title: 'Chart', schema: [
    { name: 'show_chart', default: true, selector: { boolean: {} } },
    { type: 'grid', name: 'chart', schema: [
      { name: 'min_y_axis', selector: num_box({ step: 'any' }) },
      { name: 'max_y_axis', selector: num_box({ step: 'any' }) },
      { name: 'fit_y_data', default: false, selector: { boolean: {} } },
      { name: 'height', selector: num_box({ min: 80, max: 1000, unit_of_measurement: 'px' }) },
    ] },
  ] },
  { type: 'expandable', name: '', title: 'Humidity', schema: [
    { type: 'grid', name: '', schema: [
      { name: 'humidity', default: true, selector: { boolean: {} } },
      { name: 'chart_mode', default: 'temperature', selector: { select: { mode: 'dropdown', options: [
        { value: 'temperature', label: 'Temperature' }, { value: 'humidity', label: 'Humidity' }] } } },
    ] },
    { type: 'grid', name: '', schema: [
      { name: 'humidity_scale_min', selector: num_box({ min: 0, max: 100, unit_of_measurement: '%' }) },
      { name: 'humidity_scale_max', selector: num_box({ min: 0, max: 100, unit_of_measurement: '%' }) },
    ] },
    { type: 'grid', name: 'humidity_chart', schema: [
      { name: 'min_y_axis', default: 30, selector: num_box({ step: 'any', unit_of_measurement: '%' }) },
      { name: 'max_y_axis', default: 70, selector: num_box({ step: 'any', unit_of_measurement: '%' }) },
      { name: 'fit_y_data', default: true, selector: { boolean: {} } },
    ] },
  ] },
];
const FORM_LABELS = {
  entities: 'Temperature sensors', title: 'Title', icon: 'Title icon', row_label: 'Rows show', name_width: 'Name column',
  hours: 'Window', decimals: 'Decimals', frame: 'Card frame',
  show_scale: 'Scale row', scale_min: 'Scale min', scale_max: 'Scale max',
  show_chart: 'Chart', min_y_axis: 'Chart min', max_y_axis: 'Chart max', fit_y_data: 'Extend to fit data', height: 'Chart height',
  humidity: 'Humidity', chart_mode: 'Chart starts on', humidity_scale_min: 'Humidity scale min', humidity_scale_max: 'Humidity scale max',
};
const FORM_HELPERS = {
  entities: 'Drag to reorder. Per sensor: name, icon, colour, humidity, optional min/max sensors.',
  row_label: 'Icons leave the bars more room on a phone.',
  name_width: 'Empty: 100 px, 24 px with icons only.',
  frame: 'Turn off inside a section that has its own background.',
  scale_min: 'Empty: from the data.',
  show_chart: 'Off: rows only, without the colour swatches.',
  height: 'Empty: the chart picks its own. 4 section rows = 248 px.',
  humidity: 'Humidity bar under each temperature bar, and a °C / % switch on the chart.',
  chart_mode: 'Empty: °C. Each device then remembers the last switch.',
  humidity_scale_min: 'Empty: 30–70 %, widened to the data.',
};

const STYLE = `
  ha-card { padding: 8px 0 12px; overflow: hidden; }
  .header { padding: 8px 12px 4px; font-size: 16px; font-weight: 500; display: flex; align-items: center; gap: 8px; color: var(--primary-text-color); }
  .header ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); }
  .chartbox { position: relative; }
  .chart:empty { display: none; }
  .chart { padding: 8px 12px 4px; }
  .mode { display: none; border: 1px solid var(--divider-color); border-radius: 12px; overflow: hidden; background: var(--card-background-color, var(--ha-card-background)); z-index: 1; }
  .mode.on { display: flex; }
  .chartbox > .mode { position: absolute; top: 16px; right: 20px; }
  .header .mode { margin-left: auto; }
  .mode button { all: unset; cursor: pointer; padding: 2px 10px; font-size: 12px; font-weight: 500; line-height: 18px; color: var(--secondary-text-color); }
  .mode button[aria-pressed="true"] { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .rows { display: grid; grid-template-columns: var(--trc-name-width, 100px) minmax(4ch, auto) minmax(48px, 1fr) minmax(4ch, auto) minmax(6ch, auto);
    column-gap: 6px; row-gap: 14px; align-items: center; padding: 12px 12px 0; font-size: 13px; }
  .rows.loading { visibility: hidden; }
  .row { display: contents; cursor: pointer; }
  .name { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; color: var(--primary-text-color); }
  .name.ic { display: flex; align-items: center; gap: 6px; }
  .name.ic ha-icon { --mdc-icon-size: 18px; flex: none; }
  .name.ic span { overflow: hidden; text-overflow: ellipsis; }
  .sw { display: inline-block; width: 10px; height: 3px; border-radius: 2px; margin-right: 6px; vertical-align: middle; }
  .mn, .mx { font-size: 13px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .mn { text-align: right; }
  .now { font-size: 15px; font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; color: var(--primary-text-color); }
  .bar { position: relative; height: 8px; border-radius: 4px; background: var(--secondary-background-color); }
  .tick { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--divider-color); }
  .seg { position: absolute; top: 0; bottom: 0; border-radius: 4px; }
  .dot { position: absolute; top: 50%; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%;
    background: #fff; box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.45); }
  .axis { grid-column: 3; position: relative; height: 14px; font-size: 11px; color: var(--secondary-text-color); margin-top: -6px; }
  .axis span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
  .rows.hum { row-gap: 10px; }
  .bars { display: flex; flex-direction: column; gap: 5px; }
  .hbar { position: relative; height: 4px; border-radius: 2px; background: var(--secondary-background-color); }
  .hbar.none { visibility: hidden; }
  .hbar .band { position: absolute; top: -1px; bottom: -1px; background: var(--divider-color); }
  .hbar .seg { border-radius: 2px; }
  .hbar .dot { width: 6px; height: 6px; margin: -3px 0 0 -3px; box-shadow: 0 0 0 1.5px rgba(0, 0, 0, 0.45); }
  .rows.hum .now { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.15; }
  .hnow { font-size: 11px; font-weight: 400; color: var(--secondary-text-color); }
  .hnow.dry { color: #d08a2e; }
  .hnow.wet { color: #3987e5; }
  .axis.haxis { margin-top: -10px; }
  ha-card.frameless { background: none; border: none; box-shadow: none; border-radius: 0; padding: 0 0 4px; }
  .frameless .header, .frameless .chart { padding-left: 0; padding-right: 0; }
  .frameless .chart { padding-top: 0; }
  .frameless .chartbox > .mode { top: 8px; right: 8px; }
`;

class TempRangeCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._stats = {};
    this._fetchedAt = 0;
    this._token = 0;
  }

  static getConfigForm() {
    return {
      schema: FORM_SCHEMA,
      assertConfig: (config) => {
        if ((config.entities || []).some((e) => typeof e === 'string')) {
          throw new Error('The visual editor needs each sensor as "- entity: sensor.x" instead of "- sensor.x"');
        }
        if (config.chart === false) {
          throw new Error('The visual editor needs "show_chart: false" instead of "chart: false"');
        }
      },
      computeLabel: (schema) => FORM_LABELS[schema.name],
      computeHelper: (schema) => FORM_HELPERS[schema.name],
    };
  }

  // one temperature sensor per area, named after it (as the Overview does); else the first three
  static getStubConfig(hass) {
    const st = hass?.states || {}, ents = hass?.entities || {}, devs = hass?.devices || {}, areas = hass?.areas || {};
    const ids = Object.keys(st).filter((id) => {
      const a = st[id].attributes;
      return id.startsWith('sensor.') && a.device_class === 'temperature' && a.state_class === 'measurement'
        && !ents[id]?.hidden && !ents[id]?.entity_category;
    });
    const byArea = new Map();
    for (const id of ids) {
      const e = ents[id];
      const area = e?.area_id || (e?.device_id && devs[e.device_id]?.area_id);
      if (area && areas[area] && !byArea.has(area)) byArea.set(area, id);
    }
    let rows = [...byArea].sort(([a], [b]) => String(areas[a].name).localeCompare(String(areas[b].name)))
      .slice(0, 8).map(([area, entity]) => ({ entity, name: areas[area].name }));
    if (!rows.length) rows = ids.slice(0, 3).map((entity) => ({ entity }));
    return { entities: rows.length ? rows : [{ entity: 'sensor.temperature' }] };
  }

  setConfig(config) {
    if (!config || !Array.isArray(config.entities) || !config.entities.length) {
      throw new Error('entities: list at least one temperature sensor');
    }
    if (config.stops != null && !validStops(config.stops)) {
      throw new Error("stops: a list of [temperature, '#hex colour'] pairs, e.g. [[14, '#1c5cab'], [26, '#c62f2f']]");
    }
    this._rows = config.entities.map((e, i) => {
      const o = typeof e === 'string' ? { entity: e } : { ...e };
      if (!o.entity) throw new Error(`entities[${i}]: entity is required`);
      o.color = o.color || PALETTE[i % PALETTE.length];
      o.hum = null;
      return o;
    });
    this._config = { hours: 24, chart: true, show_scale: true, decimals: 1, humidity: true, row_label: 'name', ...config };
    this._config.name_width = Number(config.name_width) || (this._config.row_label === 'icon' ? 24 : 100);
    this._config.chartOn = config.chart !== false && config.show_chart !== false;
    this._token += 1;
    this._stats = {};
    this._fetchedAt = 0;
    this._resolvedFor = {};
    this._modeKey = 'temp-range-card:mode:' + (config.title || '') + ':' + this._rows.map((r) => r.entity).join(',');
    let saved = null;
    try { saved = window.localStorage.getItem(this._modeKey); } catch (e) { /* no storage */ }
    this._wantMode = saved === 'hum' || saved === 'temp' ? saved : config.chart_mode === 'humidity' ? 'hum' : 'temp';
    this._mode = 'temp';
    this._html = null;
    this._ids = [];
    this._build();
    this._resetData();
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    this._resolveHumidity(hass);
    const chart = this._charts[this._mode];
    if (chart) chart.hass = hass;
    else if (this._config.chartOn && !this._chartPending[this._mode]) this._makeChart(this._mode);
    this._update(false);
  }

  connectedCallback() {
    this._timer = setInterval(() => this._update(false), 60000);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
  }

  getCardSize() {
    const per = this._rows?.some((r) => r.hum) ? 0.9 : 0.7;
    return (this._config?.chartOn ? 5 : 0) + Math.ceil((this._rows?.length || 0) * per) + 1;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 'auto' };
  }

  _build() {
    const c = this._config;
    const mode = '<div class="mode" role="group"><button data-mode="temp" aria-pressed="true">°C</button><button data-mode="hum" aria-pressed="false">%</button></div>';
    const header = c.title
      ? `<div class="header">${c.icon ? `<ha-icon icon="${esc(c.icon)}"></ha-icon>` : ''}${esc(c.title)}${mode}</div>` : '';
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card class="${c.frame === false ? 'frameless' : ''}">${header}`
      + `<div class="chartbox"><div class="chart"></div>${header ? '' : mode}</div>`
      + `<div class="rows" style="--trc-name-width:${c.name_width}px"></div></ha-card>`;
    this._chartEl = this.shadowRoot.querySelector('.chart');
    this._rowsEl = this.shadowRoot.querySelector('.rows');
    this._modeEl = this.shadowRoot.querySelector('.mode');
    this._modeEl.addEventListener('click', (ev) => {
      const m = ev.composedPath().find((n) => n.dataset?.mode)?.dataset.mode;
      if (m) this._setMode(m);
    });
    this._rowsEl.addEventListener('click', (ev) => {
      const el = ev.composedPath().find((n) => n.dataset?.entity);
      if (!el) return;
      this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: el.dataset.entity }, bubbles: true, composed: true }));
    });
  }

  // Rows changed which sensors they read (config or humidity lookup): start data and charts afresh.
  _resetData() {
    this._token += 1;
    this._ids = this._rows.flatMap((r) => [r.entity, r.min_entity, r.max_entity, r.hum]).filter(Boolean);
    this._needsStats = this._rows.some((r) => !(r.min_entity && r.max_entity) || r.hum);
    this._fetchedAt = 0;
    this._loaded = !this._needsStats;
    this._rowsEl.classList.toggle('loading', !this._loaded);
    this._seen = null;
    this._charts = {};
    this._chartPending = {};
    this._chartEl.replaceChildren();
    this._mode = this._wantMode === 'hum' && this._rows.some((r) => r.hum) ? 'hum' : 'temp';
    this._syncMode();
  }

  _resolveHumidity(hass) {
    if (this._resolvedFor === hass.entities) return;
    this._resolvedFor = hass.entities;
    const off = this._config.humidity === false;
    const ents = hass.entities || {};
    let byDevice = null;
    const next = this._rows.map((r) => {
      if (off || r.humidity === false) return null;
      if (r.humidity_entity) return r.humidity_entity;
      const dev = ents[r.entity]?.device_id;
      if (!dev) return null;
      if (!byDevice) {
        byDevice = {};
        for (const e of Object.values(ents)) {
          if (e.device_id && e.entity_id.startsWith('sensor.') && hass.states[e.entity_id]?.attributes.device_class === 'humidity') {
            (byDevice[e.device_id] = byDevice[e.device_id] || []).push(e);
          }
        }
      }
      const found = byDevice[dev] || [];
      const twin = r.entity.replace('temperature', 'humidity');
      return (found.find((e) => e.entity_id === twin) || found.find((e) => !e.hidden && !e.entity_category) || found[0])?.entity_id || null;
    });
    if (next.every((h, i) => h === this._rows[i].hum)) return;
    next.forEach((h, i) => { this._rows[i].hum = h; });
    this._resetData();
  }

  _setMode(mode) {
    if (mode === this._mode) return;
    this._mode = mode;
    this._wantMode = mode;
    try { window.localStorage.setItem(this._modeKey, mode); } catch (e) { /* no storage */ }
    if (this._hass && !this._charts[mode] && !this._chartPending[mode]) this._makeChart(mode);
    else if (this._charts[mode]) this._charts[mode].hass = this._hass;
    this._syncMode();
  }

  _syncMode() {
    this._modeEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === this._mode)));
    for (const [m, el] of Object.entries(this._charts)) el.style.display = m === this._mode ? el.dataset.trcDisplay : 'none';
  }

  async _makeChart(mode) {
    if (!window.loadCardHelpers) return;
    const token = this._token;
    this._chartPending[mode] = true;
    try {
      const c = this._config;
      const { height, ...opts } = typeof c.chart === 'object' ? c.chart : {};
      let cfg;
      if (mode === 'hum') {
        const { min_y_axis, max_y_axis, fit_y_data, ...base } = opts;
        const band = c.humidity_comfort || HUM_COMFORT;
        const { height: _h, ...hopts } = typeof c.humidity_chart === 'object' ? c.humidity_chart : {};
        const rows = this._rows.filter((r) => r.hum);
        if (!rows.length) return;
        cfg = {
          ...CHART_DEFAULTS, days_to_show: c.hours / 24, ...base, min_y_axis: band[0] - 10, max_y_axis: band[1] + 10, fit_y_data: true, ...hopts,
          type: 'statistics-graph',
          entities: rows.map((r) => ({ entity: r.hum, color: r.color, ...(r.name ? { name: r.name } : {}) })),
        };
      } else {
        cfg = {
          ...CHART_DEFAULTS, days_to_show: c.hours / 24, ...opts,
          type: 'statistics-graph',
          entities: this._rows.map((r) => ({ entity: r.entity, color: r.color, ...(r.name ? { name: r.name } : {}) })),
        };
      }
      // statistics-graph fills its container only when grid_options.rows is a number
      if (height != null) cfg.grid_options = { ...cfg.grid_options, rows: 1 };
      const helpers = await window.loadCardHelpers();
      if (token !== this._token) return;
      const el = helpers.createCardElement(cfg);
      el.hass = this._hass;
      this._chartEl.style.height = height == null ? '' : typeof height === 'number' ? `${height}px` : String(height);
      el.dataset.trcDisplay = height == null ? '' : 'block';
      if (height != null) el.style.height = '100%';
      this._chartEl.appendChild(el);
      this._charts[mode] = el;
      this._syncMode();
    } catch (e) {
      console.warn('temp-range-card: chart failed', e);
    } finally {
      if (token === this._token) this._chartPending[mode] = false;
    }
  }

  _update(force) {
    if (!this._hass || !this._config) return;
    if (this._needsStats && Date.now() - this._fetchedAt > REFRESH_MS) this._fetch();
    const seen = this._ids.map((id) => this._hass.states[id]);
    const changed = !this._seen || seen.some((s, i) => s !== this._seen[i]);
    this._seen = seen;
    if (force || changed) this._render();
  }

  async _fetch() {
    if (this._fetching) return;
    this._fetching = true;
    this._fetchedAt = Date.now();
    const token = this._token;
    const hours = this._config.hours;
    try {
      const ids = [
        ...this._rows.filter((r) => !(r.min_entity && r.max_entity)).map((r) => r.entity),
        ...this._rows.map((r) => r.hum).filter(Boolean),
      ].filter((id) => this._hass.states[id]);
      const res = await Promise.all(ids.map((id) => {
        const unit = this._hass.states[id].attributes.unit_of_measurement;
        const msg = { type: 'recorder/statistic_during_period', statistic_id: id, types: ['min', 'max'], rolling_window: { duration: { hours } } };
        if (TEMP_UNITS.includes(unit)) msg.units = { temperature: unit };
        return this._hass.callWS(msg).catch(() => null);
      }));
      if (token !== this._token) return;
      ids.forEach((id, i) => { this._stats[id] = res[i]; });
      this._loaded = true;
      this._rowsEl.classList.remove('loading');
      this._render();
    } finally {
      this._fetching = false;
      if (token !== this._token) this._update(true);
    }
  }

  // live value plus the stats min/max, widened by the live value
  _range(id) {
    const now = num(this._hass.states[id]);
    const v = this._stats[id];
    let mn = Number.isFinite(v?.min) ? v.min : null;
    let mx = Number.isFinite(v?.max) ? v.max : null;
    if (now !== null) {
      if (mn !== null) mn = Math.min(mn, now);
      if (mx !== null) mx = Math.max(mx, now);
    }
    return { now, mn, mx };
  }

  _values() {
    const st = this._hass.states;
    return this._rows.map((r) => {
      const s = st[r.entity];
      let { now, mn, mx } = this._range(r.entity);
      if (r.min_entity && r.max_entity) {
        mn = num(st[r.min_entity]);
        mx = num(st[r.max_entity]);
      }
      const h = r.hum ? this._range(r.hum) : null;
      return { r, s, now, mn, mx, h, name: r.name || s?.attributes.friendly_name || r.entity };
    });
  }

  _render() {
    const c = this._config;
    const rows = this._values();
    const unit = rows.find((x) => x.s)?.s.attributes.unit_of_measurement;
    const stops = c.stops || (unit === '°F' ? STOPS_C.map(([t, col]) => [t * 9 / 5 + 32, col]) : STOPS_C);
    const lows = rows.flatMap((x) => [x.mn, x.now]).filter((x) => x !== null);
    const highs = rows.flatMap((x) => [x.mx, x.now]).filter((x) => x !== null);
    const lo = c.scale_min ?? (lows.length ? Math.floor(Math.min(...lows)) : 0);
    const hi = c.scale_max ?? Math.max(highs.length ? Math.ceil(Math.max(...highs)) : lo + 2, lo + 2);
    const T = this._scale(lo, hi, tickStep(hi - lo || 1));
    const fmt = (v) => (v === null ? '–' : v.toFixed(c.decimals));
    const suffix = unit === 'K' ? ' K' : '°';

    const hasHum = rows.some((x) => x.h);
    let H = null;
    if (hasHum) {
      const band = c.humidity_comfort || HUM_COMFORT;
      const hv = rows.flatMap((x) => (x.h ? [x.h.mn, x.h.mx, x.h.now] : [])).filter((x) => x !== null);
      const hlo = c.humidity_scale_min ?? Math.max(0, Math.min(band[0] - 10, Math.floor(Math.min(...hv, 100) / 10) * 10));
      const hhi = c.humidity_scale_max ?? Math.min(100, Math.max(band[1] + 10, Math.ceil(Math.max(...hv, 0) / 10) * 10));
      const hstep = hhi - hlo > 40 ? 20 : 10;
      const hlo2 = c.humidity_scale_min ?? Math.floor(hlo / hstep) * hstep;
      H = { ...this._scale(hlo2, Math.max(hhi, hlo2 + 10), hstep), band, stops: humStops(band) };
    }

    let html = rows.map(({ r, now, mn, mx, h, name }) => {
      const bar = `<div class="bar">${T.ticks}${this._seg(T, stops, mn, mx)}${now !== null ? `<div class="dot" style="left:${T.pos(now)}%"></div>` : ''}</div>`;
      let bars = bar, nowCell = now === null ? '–' : fmt(now) + suffix;
      if (H) {
        let hbar = '<div class="hbar none"></div>';
        if (h) {
          const tip = `Humidity ${h.mn === null ? '–' : Math.round(h.mn)}–${h.mx === null ? '–' : Math.round(h.mx)} %`;
          hbar = `<div class="hbar" data-entity="${esc(r.hum)}" title="${tip}">`
            + `<div class="band" style="left:${H.pos(H.band[0])}%;width:${H.pos(H.band[1]) - H.pos(H.band[0])}%"></div>`
            + `${this._seg(H, H.stops, h.mn, h.mx)}${h.now !== null ? `<div class="dot" style="left:${H.pos(h.now)}%"></div>` : ''}</div>`;
          const cls = h.now === null ? '' : h.now < H.band[0] ? ' dry' : h.now > H.band[1] ? ' wet' : '';
          nowCell = `<span>${nowCell}</span><span class="hnow${cls}" data-entity="${esc(r.hum)}">${h.now === null ? '–' : Math.round(h.now) + ' %'}</span>`;
        }
        bars = `<div class="bars">${bar}${hbar}</div>`;
      }
      return `<div class="row" data-entity="${esc(r.entity)}">`
        + this._label(r, name)
        + `<div class="mn">${fmt(mn)}</div>${bars}`
        + `<div class="mx">${fmt(mx)}</div><div class="now">${nowCell}</div></div>`;
    }).join('');
    if (c.show_scale) {
      html += `<div class="axis">${T.labels()}</div>`;
      if (H) html += `<div class="axis haxis">${H.labels(' %')}</div>`;
    }
    this._rowsEl.classList.toggle('hum', !!H);
    this._modeEl.classList.toggle('on', !!(c.chartOn && H));
    this._modeEl.querySelector('[data-mode="temp"]').textContent = unit && unit !== '%' ? unit : '°C';
    if (html !== this._html) {
      this._html = html;
      this._rowsEl.innerHTML = html;
    }
  }

  _label(r, name) {
    const c = this._config;
    if (c.row_label !== 'icon' && c.row_label !== 'both') {
      return `<div class="name" title="${esc(name)}">${c.chartOn ? `<span class="sw" style="background:${esc(r.color)}"></span>` : ''}${esc(name)}</div>`;
    }
    return `<div class="name ic" title="${esc(name)}"><ha-icon icon="${esc(this._icon(r))}" style="color:${esc(r.color)}"></ha-icon>`
      + `${c.row_label === 'both' ? `<span>${esc(name)}</span>` : ''}</div>`;
  }

  // row icon, else the room's icon, else the sensor's, else a thermometer
  _icon(r) {
    if (r.icon) return r.icon;
    const h = this._hass;
    const e = h.entities?.[r.entity];
    const area = e?.area_id || (e?.device_id && h.devices?.[e.device_id]?.area_id);
    return (area && h.areas?.[area]?.icon) || e?.icon || h.states[r.entity]?.attributes.icon || 'mdi:thermometer';
  }

  _scale(lo, hi, step) {
    const span = hi - lo || 1;
    const pos = (v) => Math.max(0, Math.min(100, ((v - lo) / span) * 100));
    const marks = [];
    for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) marks.push(+t.toFixed(6));
    return {
      pos,
      ticks: marks.map((t) => `<div class="tick" style="left:${pos(t)}%"></div>`).join(''),
      labels: (last = '') => marks.map((t, i) => `<span style="left:${pos(t)}%">${t}${i === marks.length - 1 ? last : ''}</span>`).join(''),
    };
  }

  _seg(S, stops, mn, mx) {
    if (mn === null || mx === null) return '';
    let l = S.pos(mn), rr = S.pos(mx);
    if (rr - l < 2) { const m = (l + rr) / 2; l = m - 1; rr = m + 1; }
    const grad = [0, 0.25, 0.5, 0.75, 1].map((f) => colorAt(stops, mn + (mx - mn) * f)).join(', ');
    return `<div class="seg" style="left:${l}%;width:${rr - l}%;background:linear-gradient(to right, ${grad})"></div>`;
  }
}

if (!customElements.get('temp-range-card')) customElements.define('temp-range-card', TempRangeCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'temp-range-card')) {
  window.customCards.push({
    type: 'temp-range-card',
    name: 'Temperature Range Card',
    description: 'Temperature chart plus one min / now / max range bar per room on a shared scale, with optional humidity.',
    preview: true,
  });
}
console.info(`%c TEMP-RANGE-CARD %c v${VERSION} `, 'color:#fff;background:#2a78d6;font-weight:600', 'color:#2a78d6');
