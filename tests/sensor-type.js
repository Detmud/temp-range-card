// v0.6: sensor_type. Humidity cards (set, or taken from the first sensor's device_class), validation, mixed types.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://example.org/' }).window;
const charts = [];
w.loadCardHelpers = async () => ({ createCardElement: (cfg) => { const el = w.document.createElement('div'); el.cfg = cfg; charts.push(cfg); return el; } });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = (id, v) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: '°C', device_class: 'temperature', state_class: 'measurement' } });
const h = (id, v, dc = 'humidity') => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: '%', ...(dc ? { device_class: dc } : {}), state_class: 'measurement' } });
const states = Object.fromEntries([h('sensor.bad_humidity', 72), h('sensor.keller_humidity', 58), h('sensor.wohn_humidity', 35), h('sensor.mqtt_rh', 47, null),
  t('sensor.wohn_temperature', 21)].map((s) => [s.entity_id, s]));
const stats = { 'sensor.bad_humidity': [55, 93], 'sensor.keller_humidity': [52, 61], 'sensor.wohn_humidity': [33, 41], 'sensor.mqtt_rh': [44, 50], 'sensor.wohn_temperature': [19, 22] };
const ws = [];
const hass = { states, entities: {}, devices: {}, areas: {}, callWS: async (m) => { ws.push(m); const s = stats[m.statistic_id]; return s ? { min: s[0], max: s[1] } : null; } };
const mk = async (cfg) => {
  const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
  card.setConfig(cfg); card.hass = hass; await sleep(30); return card;
};
const show = (card) => {
  const r = card.shadowRoot;
  return [...r.querySelectorAll('.row')].map((row) => `${row.querySelector('.name').textContent} | ${row.querySelector('.mn').textContent} ${row.querySelector('.mx').textContent}`
    + ` | now ${row.querySelector('.now').textContent} (${row.querySelector('.now').className}) | band ${!!row.querySelector('.bar .band')} | hbar ${!!row.querySelector('.hbar')}`).join('\n  ')
    + `\n  axis: ${[...r.querySelectorAll('.axis span')].map((s) => s.textContent).join(' ')} | switch: ${r.querySelector('.mode').classList.contains('on')} | warn: ${r.querySelector('.warn')?.textContent || '-'}`;
};
(async () => {
  let card = await mk({ entities: [{ entity: 'sensor.bad_humidity' }, { entity: 'sensor.keller_humidity' }, { entity: 'sensor.wohn_humidity' }] });
  console.log('auto from device_class:\n  ' + show(card));
  console.log('  seg:', card.shadowRoot.querySelector('.seg').style.background.slice(0, 120));
  console.log('  ws units:', ws.filter((m) => m.statistic_id.includes('humidity')).map((m) => JSON.stringify(m.units || null)).join(' '));
  const c = charts.at(-1);
  console.log('  chart:', JSON.stringify({ min: c.min_y_axis, max: c.max_y_axis, fit: c.fit_y_data, entities: c.entities.map((e) => e.entity) }));

  card = await mk({ entities: [{ entity: 'sensor.mqtt_rh' }] });
  console.log('no device_class, no sensor_type:', card.shadowRoot.querySelector('.now').textContent, '(expect temperature look: 47.0°)');
  card = await mk({ sensor_type: 'humidity', entities: [{ entity: 'sensor.mqtt_rh' }], decimals: 1, humidity_scale_min: 0, humidity_scale_max: 100, humidity_comfort: [45, 55] });
  console.log('sensor_type humidity, own scale/decimals/band:\n  ' + show(card));
  console.log('  band:', card.shadowRoot.querySelector('.bar .band').getAttribute('style'));
  card = await mk({ sensor_type: 'humidity', entities: [{ entity: 'sensor.mqtt_rh' }], scale_min: 20, scale_max: 80 });
  console.log('scale_min/max as fallback:', [...card.shadowRoot.querySelectorAll('.axis span')].map((s) => s.textContent).join(' '));
  card = await mk({ sensor_type: 'humidity', row_label: 'icon', entities: [{ entity: 'sensor.mqtt_rh' }] });
  console.log('icon fallback:', card.shadowRoot.querySelector('.name ha-icon').getAttribute('icon'), '(expect mdi:water-percent)');
  card = await mk({ sensor_type: 'humidity', stops: [[0, '#000000'], [100, '#ffffff']], entities: [{ entity: 'sensor.mqtt_rh' }] });
  console.log('own stops:', card.shadowRoot.querySelector('.seg').style.background.slice(0, 80));

  card = await mk({ sensor_type: 'temperature', entities: [{ entity: 'sensor.bad_humidity' }] });
  console.log('sensor_type temperature wins:', card.shadowRoot.querySelector('.now').textContent, '| warn:', card.shadowRoot.querySelector('.warn')?.textContent || '-');
  card = await mk({ entities: [{ entity: 'sensor.wohn_temperature' }, { entity: 'sensor.bad_humidity', name: 'Bad' }] });
  console.log('mixed (temperature first):\n  ' + show(card));
  card = await mk({ entities: [{ entity: 'sensor.bad_humidity' }, { entity: 'sensor.wohn_temperature', name: 'Wohn' }] });
  console.log('mixed (humidity first):\n  ' + show(card));

  for (const bad of ['co2', 'Humidity', 1]) {
    try { (await mk({ sensor_type: bad, entities: ['sensor.mqtt_rh'] })); console.log('FAIL accepted', bad); } catch (e) { console.log(`sensor_type ${JSON.stringify(bad)}: rejected ->`, e.message); }
  }
  console.log('expect: humidity cards show %, 0 decimals by default, comfort band on the bar, no twin bar or switch, % axis, humidity chart defaults, no units in ws; mixed types warn but still render');
  process.exit(0);
})();
