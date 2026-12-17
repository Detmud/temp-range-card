const VERSION = '0.3.1';

const PALETTE = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#c2255c', '#e87ba4', '#6250d6',
  '#70adfb', '#b45004', '#0f8b8d', '#9b59b6', '#898781'];
const STOPS_C = [[14, '#1c5cab'], [17, '#3987e5'], [19, '#898781'], [21, '#898781'], [23, '#e66767'], [26, '#c62f2f']];
const TEMP_UNITS = ['°C', '°F', 'K'];
const REFRESH_MS = 300000;
const CHART_DEFAULTS = { chart_type: 'line', period: '5minute', stat_types: ['mean'], hide_legend: true };

const num = (s) => { const x = s ? parseFloat(s.state) : NaN; return Number.isFinite(x) ? x : null; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hexRgb = (h) => {
  let x = String(h).replace('#', '');
  if (x.length === 3) x = x.split('').map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(x.substr(i, 2), 16));
};
const colorAt = (stops, v) => {
  if (v <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const f = (v - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
      const a = hexRgb(stops[i - 1][1]), b = hexRgb(stops[i][1]);
      return `rgb(${a.map((c, j) => Math.round(c + (b[j] - c) * f)).join(',')})`;
    }
  }
  return stops[stops.length - 1][1];
};
const tickStep = (span) => (span <= 6 ? 1 : span <= 12 ? 2 : span <= 30 ? 5 : 10);

const num_box = (extra = {}) => ({ number: { mode: 'box', ...extra } });
const FORM_SCHEMA = [
  { name: 'entities', required: true, selector: { object: {
    multiple: true, reorder: true, label_field: 'entity', description_field: 'name',
    fields: {
      entity: { label: 'Sensor', required: true, selector: { entity: { filter: { domain: 'sensor', device_class: 'temperature' } } } },
      name: { label: 'Name', selector: { text: {} } },
      color: { label: 'Colour', description: 'Hex, e.g. #2a78d6. Empty: built-in palette.', selector: { text: {} } },
      min_entity: { label: 'Min sensor', description: 'Optional: min from this sensor instead of the statistics.', selector: { entity: { filter: { domain: 'sensor' } } } },
      max_entity: { label: 'Max sensor', description: 'Optional: max from this sensor instead of the statistics.', selector: { entity: { filter: { domain: 'sensor' } } } },
    },
  } } },
  { type: 'grid', name: '', schema: [{ name: 'title', selector: { text: {} } }, { name: 'icon', selector: { icon: {} } }] },
  { type: 'grid', name: '', schema: [
    { name: 'hours', default: 24, selector: num_box({ min: 1, max: 240, unit_of_measurement: 'h' }) },
    { name: 'decimals', default: 1, selector: num_box({ min: 0, max: 2 }) },
  ] },
  { type: 'grid', name: '', schema: [
    { name: 'frame', default: true, selector: { boolean: {} } },
    { name: 'show_scale', default: true, selector: { boolean: {} } },
  ] },
  { type: 'grid', name: '', schema: [
    { name: 'scale_min', selector: num_box({ step: 1 }) },
    { name: 'scale_max', selector: num_box({ step: 1 }) },
  ] },
  { name: 'name_width', default: 100, selector: num_box({ min: 40, max: 300, unit_of_measurement: 'px' }) },
  { type: 'expandable', name: 'chart', title: 'Chart', schema: [
    { type: 'grid', name: '', schema: [
      { name: 'min_y_axis', selector: num_box({ step: 'any' }) },
      { name: 'max_y_axis', selector: num_box({ step: 'any' }) },
    ] },
    { type: 'grid', name: '', schema: [
      { name: 'fit_y_data', default: false, selector: { boolean: {} } },
      { name: 'height', selector: num_box({ min: 80, max: 1000, unit_of_measurement: 'px' }) },
    ] },
  ] },
];
const FORM_LABELS = {
  entities: 'Temperature sensors', title: 'Title', icon: 'Icon', hours: 'Window', decimals: 'Decimals',
  frame: 'Card frame', show_scale: 'Scale row', scale_min: 'Scale min', scale_max: 'Scale max',
  name_width: 'Name column', min_y_axis: 'Chart min', max_y_axis: 'Chart max', fit_y_data: 'Extend to fit data', height: 'Chart height',
};
const FORM_HELPERS = {
  entities: 'Drag to reorder. Each sensor: name, colour, optional min/max sensors.',
  frame: 'Turn off inside a section that has its own background.',
  scale_min: 'Empty: from the data.',
  height: 'Empty: the chart picks its own. 4 section rows = 248 px.',
};

const STYLE = `
  ha-card { padding: 8px 0 12px; overflow: hidden; }
  .header { padding: 8px 12px 4px; font-size: 16px; font-weight: 500; display: flex; align-items: center; gap: 8px; color: var(--primary-text-color); }
  .header ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); }
  .chart:empty { display: none; }
  .chart { padding: 8px 12px 4px; }
  .rows { display: grid; grid-template-columns: var(--trc-name-width, 100px) minmax(4ch, auto) minmax(48px, 1fr) minmax(4ch, auto) minmax(6ch, auto);
    column-gap: 6px; row-gap: 14px; align-items: center; padding: 12px 12px 0; font-size: 13px; }
  .rows.loading { visibility: hidden; }
  .row { display: contents; cursor: pointer; }
  .name { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; color: var(--primary-text-color); }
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
  .axis span { position: absolute; transform: translateX(-50%); }
  ha-card.frameless { background: none; border: none; box-shadow: none; border-radius: 0; padding: 0 0 4px; }
  .frameless .header, .frameless .chart { padding-left: 0; padding-right: 0; }
  .frameless .chart { padding-top: 0; }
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
      },
      computeLabel: (schema) => FORM_LABELS[schema.name],
      computeHelper: (schema) => FORM_HELPERS[schema.name],
    };
  }

  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {}).filter((id) => {
      const a = hass.states[id].attributes;
      return id.startsWith('sensor.') && a.device_class === 'temperature' && a.state_class === 'measurement';
    }).slice(0, 3);
    return { entities: (ids.length ? ids : ['sensor.temperature']).map((entity) => ({ entity })) };
  }

  setConfig(config) {
    if (!config || !Array.isArray(config.entities) || !config.entities.length) {
      throw new Error('entities: list at least one temperature sensor');
    }
    this._rows = config.entities.map((e, i) => {
      const o = typeof e === 'string' ? { entity: e } : { ...e };
      if (!o.entity) throw new Error(`entities[${i}]: entity is required`);
      o.color = o.color || PALETTE[i % PALETTE.length];
      return o;
    });
    this._config = { hours: 24, chart: true, show_scale: true, decimals: 1, name_width: 100, ...config };
    this._ids = this._rows.flatMap((r) => [r.entity, r.min_entity, r.max_entity]).filter(Boolean);
    this._needsStats = this._rows.some((r) => !(r.min_entity && r.max_entity));
    this._token += 1;
    this._stats = {};
    this._fetchedAt = 0;
    this._loaded = !this._needsStats;
    this._seen = null;
    this._chart = null;
    this._chartPending = false;
    this._html = null;
    this._build();
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (this._chart) this._chart.hass = hass;
    else if (this._config.chart && !this._chartPending) this._makeChart();
    this._update(false);
  }

  connectedCallback() {
    this._timer = setInterval(() => this._update(false), 60000);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
  }

  getCardSize() {
    return (this._config?.chart ? 5 : 0) + Math.ceil((this._rows?.length || 0) * 0.7) + 1;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 'auto' };
  }

  _build() {
    const c = this._config;
    const header = c.title
      ? `<div class="header">${c.icon ? `<ha-icon icon="${esc(c.icon)}"></ha-icon>` : ''}${esc(c.title)}</div>` : '';
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card class="${c.frame === false ? 'frameless' : ''}">${header}<div class="chart"></div>`
      + `<div class="rows${this._loaded ? '' : ' loading'}" style="--trc-name-width:${Number(c.name_width) || 100}px"></div></ha-card>`;
    this._chartEl = this.shadowRoot.querySelector('.chart');
    this._rowsEl = this.shadowRoot.querySelector('.rows');
    this._rowsEl.addEventListener('click', (ev) => {
      const row = ev.composedPath().find((n) => n.classList?.contains('row'));
      if (!row) return;
      this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: row.dataset.entity }, bubbles: true, composed: true }));
    });
  }

  async _makeChart() {
    if (!window.loadCardHelpers) return;
    const token = this._token;
    this._chartPending = true;
    try {
      const c = this._config;
      const { height, ...opts } = typeof c.chart === 'object' ? c.chart : {};
      const cfg = {
        ...CHART_DEFAULTS, days_to_show: c.hours / 24, ...opts,
        type: 'statistics-graph',
        entities: this._rows.map((r) => ({ entity: r.entity, color: r.color, ...(r.name ? { name: r.name } : {}) })),
      };
      // statistics-graph fills its container only when grid_options.rows is a number
      if (height != null) cfg.grid_options = { ...cfg.grid_options, rows: 1 };
      const helpers = await window.loadCardHelpers();
      if (token !== this._token) return;
      const el = helpers.createCardElement(cfg);
      el.hass = this._hass;
      this._chartEl.style.height = height == null ? '' : typeof height === 'number' ? `${height}px` : String(height);
      if (height != null) el.style.cssText = 'display:block;height:100%';
      this._chartEl.replaceChildren(el);
      this._chart = el;
    } catch (e) {
      console.warn('temp-range-card: chart failed', e);
    } finally {
      this._chartPending = false;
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
      const todo = this._rows.filter((r) => !(r.min_entity && r.max_entity) && this._hass.states[r.entity]);
      const res = await Promise.all(todo.map((r) => {
        const unit = this._hass.states[r.entity].attributes.unit_of_measurement;
        const msg = { type: 'recorder/statistic_during_period', statistic_id: r.entity, types: ['min', 'max'], rolling_window: { duration: { hours } } };
        if (TEMP_UNITS.includes(unit)) msg.units = { temperature: unit };
        return this._hass.callWS(msg).catch(() => null);
      }));
      if (token !== this._token) return;
      todo.forEach((r, i) => { this._stats[r.entity] = res[i]; });
      this._loaded = true;
      this._rowsEl.classList.remove('loading');
      this._render();
    } finally {
      this._fetching = false;
      if (token !== this._token) this._update(true);
    }
  }

  _values() {
    const st = this._hass.states;
    return this._rows.map((r) => {
      const s = st[r.entity];
      const now = num(s);
      let mn, mx;
      if (r.min_entity && r.max_entity) {
        mn = num(st[r.min_entity]);
        mx = num(st[r.max_entity]);
      } else {
        const v = this._stats[r.entity];
        mn = Number.isFinite(v?.min) ? v.min : null;
        mx = Number.isFinite(v?.max) ? v.max : null;
        if (now !== null) {
          if (mn !== null) mn = Math.min(mn, now);
          if (mx !== null) mx = Math.max(mx, now);
        }
      }
      return { r, s, now, mn, mx, name: r.name || s?.attributes.friendly_name || r.entity };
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
    const span = hi - lo || 1;
    const step = tickStep(span);
    const pos = (v) => Math.max(0, Math.min(100, ((v - lo) / span) * 100));
    const marks = [];
    for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) marks.push(+t.toFixed(6));
    const ticks = marks.map((t) => `<div class="tick" style="left:${pos(t)}%"></div>`).join('');
    const fmt = (v) => (v === null ? '–' : v.toFixed(c.decimals));
    const suffix = unit === 'K' ? ' K' : '°';

    let html = rows.map(({ r, now, mn, mx, name }) => {
      let seg = '';
      if (mn !== null && mx !== null) {
        let l = pos(mn), rr = pos(mx);
        if (rr - l < 2) { const m = (l + rr) / 2; l = m - 1; rr = m + 1; }
        const grad = [0, 0.25, 0.5, 0.75, 1].map((f) => colorAt(stops, mn + (mx - mn) * f)).join(', ');
        seg = `<div class="seg" style="left:${l}%;width:${rr - l}%;background:linear-gradient(to right, ${grad})"></div>`;
      }
      const dot = now !== null ? `<div class="dot" style="left:${pos(now)}%"></div>` : '';
      return `<div class="row" data-entity="${esc(r.entity)}">`
        + `<div class="name" title="${esc(name)}"><span class="sw" style="background:${esc(r.color)}"></span>${esc(name)}</div>`
        + `<div class="mn">${fmt(mn)}</div><div class="bar">${ticks}${seg}${dot}</div>`
        + `<div class="mx">${fmt(mx)}</div><div class="now">${now === null ? '–' : fmt(now) + suffix}</div></div>`;
    }).join('');
    if (c.show_scale) {
      html += `<div class="axis">${marks.map((t) => `<span style="left:${pos(t)}%">${t}</span>`).join('')}</div>`;
    }
    if (html !== this._html) {
      this._html = html;
      this._rowsEl.innerHTML = html;
    }
  }
}

if (!customElements.get('temp-range-card')) customElements.define('temp-range-card', TempRangeCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'temp-range-card')) {
  window.customCards.push({
    type: 'temp-range-card',
    name: 'Temperature Range Card',
    description: 'Temperature chart plus one min / now / max range bar per room on a shared scale.',
    preview: true,
  });
}
console.info(`%c TEMP-RANGE-CARD %c v${VERSION} `, 'color:#fff;background:#2a78d6;font-weight:600', 'color:#2a78d6');
