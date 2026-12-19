// Sensor attributes (unit, device_class) never reach the HTML as written; unusable numbers from YAML fall back to defaults.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window;
w.loadCardHelpers = async () => ({ createCardElement: () => w.document.createElement('div') });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EVIL = '<img src=x onerror="window.pwned=1">';
const s = (id, v, attrs) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], state_class: 'measurement', ...attrs } });
const states = {
  'sensor.power': s('sensor.power', 120.5, { device_class: 'power', unit_of_measurement: `W${EVIL}` }),
  'sensor.temp': s('sensor.temp', 20.4, { device_class: 'temperature', unit_of_measurement: '°C' }),
  'sensor.odd': s('sensor.odd', 3, { device_class: EVIL, unit_of_measurement: 'x' }),
  'sensor.proto': s('sensor.proto', 7, { device_class: 'constructor', unit_of_measurement: 'u' }),
};
let msgs = [];
const hass = { states, callWS: async (m) => { msgs.push(m); return { min: 1, max: 30 }; } };

const show = async (label, config) => {
  msgs = [];
  const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
  const t0 = Date.now();
  try {
    card.setConfig(config); card.hass = hass; await sleep(30);
  } catch (e) { console.log(label.padEnd(34), '| error:', e.message); return; }
  const r = card.shadowRoot;
  const now = [...r.querySelectorAll('.now')].map((x) => x.textContent).join(' / ');
  const warn = r.querySelector('.warn')?.textContent || '';
  const hours = msgs.map((m) => m.rolling_window?.duration.hours).join(',');
  console.log(label.padEnd(34), '| img:', !!r.querySelector('img'), '| now:', now, '| ticks:', r.querySelectorAll('.bar .tick').length,
    '| ws hours:', hours, '| fast:', Date.now() - t0 < 2000, warn ? `| warn: ${warn}` : '');
  card.remove();
};

(async () => {
  await show('unit with HTML (power card)', { entities: ['sensor.power'] });
  await show('device_class with HTML, 2nd row', { entities: ['sensor.temp', 'sensor.odd'] });
  await show('device_class with HTML, 1st row', { entities: ['sensor.odd', 'sensor.temp'] });
  await show('device_class "constructor"', { entities: ['sensor.proto'] });
  for (const d of [-1, 500, 'abc', 1.7, '2']) await show(`decimals: ${JSON.stringify(d)}`, { entities: ['sensor.temp'], decimals: d });
  await show('scale_max: 1e12', { entities: ['sensor.temp'], scale_min: 0, scale_max: 1e12 });
  await show('scale_min/max as text', { entities: ['sensor.temp'], scale_min: 'low', scale_max: '35' });
  for (const h of [0, -5, 'x', '48']) await show(`hours: ${JSON.stringify(h)}`, { entities: ['sensor.temp'], hours: h });
  console.log('pwned:', !!w.pwned);
  console.log('expect: never img or pwned; HTML shows as text; decimals clamped to 0..20 (1.7 -> 1); 1e12 scale has a handful of ticks;'
    + ' unusable hours -> 24, "48" -> 48; text scale_min -> from the data');
  process.exit(0);
})();
