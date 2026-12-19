// v0.7: other device classes. Presets (battery, CO2, PM2.5) colour the bar; others get the row colour.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://example.org/' }).window;
const charts = [];
w.loadCardHelpers = async () => ({ createCardElement: (cfg) => { const el = w.document.createElement('div'); el.cfg = cfg; charts.push(cfg); return el; } });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const s = (id, v, dc, unit) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: unit, ...(dc ? { device_class: dc } : {}), state_class: 'measurement' } });
const states = Object.fromEntries([
  s('sensor.frame_battery', 12, 'battery', '%'), s('sensor.door_battery', 64, 'battery', '%'), s('sensor.remote_battery', 27, 'battery', '%'),
  s('sensor.office_co2', 1240, 'carbon_dioxide', 'ppm'), s('sensor.bedroom_co2', 610, 'carbon_dioxide', 'ppm'), s('sensor.kids_co2', 1700, 'carbon_dioxide', 'ppm'),
  s('sensor.living_pm25', 9, 'pm25', 'µg/m³'),
  s('sensor.desk_power', 85.4, 'power', 'W'), s('sensor.tv_power', 3.2, 'power', 'W'),
].map((x) => [x.entity_id, x]));
const stats = { 'sensor.frame_battery': [12, 19], 'sensor.door_battery': [63, 66], 'sensor.remote_battery': [26, 31],
  'sensor.office_co2': [480, 1850], 'sensor.bedroom_co2': [450, 1320], 'sensor.kids_co2': [510, 4296], 'sensor.living_pm25': [4, 31],
  'sensor.desk_power': [0.4, 120], 'sensor.tv_power': [0.5, 140] };
const ws = [];
const hass = {
  states,
  entities: { 'sensor.frame_battery': { entity_id: 'sensor.frame_battery', labels: ['batt'] }, 'sensor.door_battery': { entity_id: 'sensor.door_battery', labels: ['batt'] },
    'sensor.remote_battery': { entity_id: 'sensor.remote_battery', labels: ['batt'] } },
  devices: {}, areas: {},
  callWS: async (m) => { ws.push(m); const x = stats[m.statistic_id]; return x ? { min: x[0], max: x[1] } : null; },
};
const mk = async (cfg) => {
  const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
  card.setConfig(cfg); card.hass = hass; await sleep(30); return card;
};
const show = (card) => {
  const r = card.shadowRoot;
  return [...r.querySelectorAll('.row')].map((row) => `${row.querySelector('.name').textContent} | ${row.querySelector('.mn').textContent} ${row.querySelector('.mx').textContent}`
    + ` | now ${row.querySelector('.now').textContent} ${row.querySelector('.now').style.color || ''} | seg ${row.querySelector('.seg')?.style.background.replace(/linear-gradient\(to right, /, '').slice(0, 90)}`).join('\n  ')
    + `\n  axis: ${[...r.querySelectorAll('.axis span')].map((x) => x.textContent).join(' ')} | warn: ${r.querySelector('.warn')?.textContent || '-'}`;
};
const chart = () => { const c = charts.at(-1); return JSON.stringify({ period: c.period, days: c.days_to_show, min: c.min_y_axis, max: c.max_y_axis }); };
const window_ = () => ws.at(-1).rolling_window.duration.hours;
(async () => {
  let card = await mk({ entities: [{ entity: 'sensor.frame_battery' }, { entity: 'sensor.door_battery' }, { entity: 'sensor.remote_battery' }] });
  console.log('battery (from device_class):\n  ' + show(card));
  console.log('  window', window_(), 'h | chart', chart(), '| units', JSON.stringify(ws.at(-1).units || null));

  card = await mk({ entities: [{ entity: 'sensor.office_co2' }, { entity: 'sensor.bedroom_co2' }] });
  console.log('CO2:\n  ' + show(card));
  console.log('  window', window_(), 'h | chart', chart());

  card = await mk({ entities: [{ entity: 'sensor.office_co2' }, { entity: 'sensor.kids_co2' }] });
  console.log('CO2 up to 4296 ppm (3 ticks at most, also battery):\n  ' + show(card));

  card = await mk({ entities: [{ entity: 'sensor.living_pm25' }] });
  console.log('PM2.5:\n  ' + show(card));

  card = await mk({ entities: [{ entity: 'sensor.desk_power', color: '#1baf7a' }, { entity: 'sensor.tv_power' }], row_label: 'icon' });
  console.log('power (no profile, row colour):\n  ' + show(card));
  console.log('  icon:', card.shadowRoot.querySelector('.name ha-icon').getAttribute('icon'), '| chart', chart());

  card = await mk({ sensor_type: 'battery', include: { label_id: 'batt' }, hours: 2400 });
  console.log('include label + sensor_type battery + hours 2400:\n  ' + show(card));
  console.log('  window', window_(), 'h | chart', chart());

  card = await mk({ entities: [{ entity: 'sensor.office_co2' }, { entity: 'sensor.door_battery', name: 'Door' }] });
  console.log('mixed:\n  ' + show(card));

  card = await mk({ entities: [{ entity: 'sensor.door_battery' }], stops: [[20, '#8e44ad'], [50, '#898781']], decimals: 1, scale_min: 50, hours: 24 });
  console.log('own stops, decimals, scale_min, hours:\n  ' + show(card));
  console.log('  window', window_(), 'h | chart', chart());
  for (const period of ['hour', '']) {
    card = await mk({ entities: [{ entity: 'sensor.door_battery' }], chart: { period } });
    console.log(`chart period ${JSON.stringify(period)}: chart`, chart());
  }
  console.log('expect: battery 0–100 % with red/amber/grey and 30 days, CO2 from 400 ppm grey→red, readings outside the grey take the bar colour, PM2.5 µg/m³, power in the row colour with 1 decimal and a gauge icon, daily chart past 240 h, weekly past 2160 h, mixed types warn, own options win, chart period hour turns smoothing off, an empty one keeps the default');
  process.exit(0);
})();
