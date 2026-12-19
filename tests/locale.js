// Numbers follow the user's number format (hass.locale) and the sensor's display precision, like Home Assistant's own cards.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window;
w.loadCardHelpers = async () => ({ createCardElement: () => w.document.createElement('div') });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const s = (id, v, attrs) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], state_class: 'measurement', ...attrs } });
const states = {
  'sensor.kitchen_temperature': s('sensor.kitchen_temperature', 21.37, { device_class: 'temperature', unit_of_measurement: '°C' }),
  'sensor.kitchen_humidity': s('sensor.kitchen_humidity', 54.6, { device_class: 'humidity', unit_of_measurement: '%' }),
  'sensor.office_co2': s('sensor.office_co2', 1240, { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' }),
};
const stats = { 'sensor.kitchen_temperature': { min: 18.04, max: 23.5 }, 'sensor.kitchen_humidity': { min: 41.2, max: 61.8 }, 'sensor.office_co2': { min: 480, max: 1850 } };
const entities = {
  'sensor.kitchen_temperature': { entity_id: 'sensor.kitchen_temperature', device_id: 'd1' },
  'sensor.kitchen_humidity': { entity_id: 'sensor.kitchen_humidity', device_id: 'd1' },
  'sensor.office_co2': { entity_id: 'sensor.office_co2' },
};

const show = async (label, config, locale, precision = {}) => {
  const ents = {};
  for (const [id, e] of Object.entries(entities)) ents[id] = { ...e, ...(precision[id] != null ? { display_precision: precision[id] } : {}) };
  const hass = { states, entities: ents, devices: {}, areas: {}, locale, language: locale?.language, callWS: async (m) => stats[m.statistic_id] };
  const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
  card.setConfig({ show_chart: false, ...config }); card.hass = hass; await sleep(30);
  const r = card.shadowRoot;
  const rows = [...r.querySelectorAll('.row')].map((row) => [...row.querySelectorAll('.mn, .mx, .now > span, .now:not(:has(span))')]
    .map((x) => x.textContent).join(' | '));
  const tip = r.querySelector('.hbar[title]')?.getAttribute('title');
  console.log(label.padEnd(30), '|', rows.join(' / '), '| axis:', [...r.querySelectorAll('.axis span')].map((x) => x.textContent).join(' '), tip ? `| tip: ${tip}` : '');
  card.remove();
};

(async () => {
  const temp = { entities: ['sensor.kitchen_temperature'] };
  const co2 = { entities: ['sensor.office_co2'] };
  await show('en, language', temp, { language: 'en', number_format: 'language' });
  await show('de, language', temp, { language: 'de', number_format: 'language' });
  await show('en, decimal_comma', temp, { language: 'en', number_format: 'decimal_comma' });
  await show('de, comma_decimal', temp, { language: 'de', number_format: 'comma_decimal' });
  await show('de, CO2 grouping', co2, { language: 'de', number_format: 'language' });
  await show('fr, space_comma CO2', co2, { language: 'fr', number_format: 'space_comma' });
  await show('de, none (no grouping)', co2, { language: 'de', number_format: 'none' });
  await show('de-CH, quote_decimal CO2', co2, { language: 'de', number_format: 'quote_decimal' });
  await show('display_precision 2', temp, { language: 'de', number_format: 'language' }, { 'sensor.kitchen_temperature': 2, 'sensor.kitchen_humidity': 1 });
  await show('decimals 0 beats precision', { ...temp, decimals: 0 }, { language: 'de', number_format: 'language' }, { 'sensor.kitchen_temperature': 2 });
  await show('unknown language tag', temp, { language: 'xx-invalid-@@', number_format: 'language' });
  await show('no locale (old HA)', temp, undefined);
  console.log('expect: de and decimal_comma use a decimal comma; grouping by format (none: none); display_precision sets decimals, decimals wins; bad tags fall back');
  process.exit(0);
})();
