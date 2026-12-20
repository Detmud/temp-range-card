// reading_position: `start` puts the current reading right after the label (DOM order = reading order); anything else keeps it at the end.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window;
w.loadCardHelpers = async () => ({ createCardElement: () => w.document.createElement('div') });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const s = (id, v, attrs) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], state_class: 'measurement', ...attrs } });
const states = {
  'sensor.kitchen_temperature': s('sensor.kitchen_temperature', 21.4, { device_class: 'temperature', unit_of_measurement: '°C' }),
  'sensor.kitchen_humidity': s('sensor.kitchen_humidity', 55, { device_class: 'humidity', unit_of_measurement: '%' }),
  'sensor.office_temperature': s('sensor.office_temperature', 19.2, { device_class: 'temperature', unit_of_measurement: '°C' }),
};
const entities = {
  'sensor.kitchen_temperature': { entity_id: 'sensor.kitchen_temperature', device_id: 'd1' },
  'sensor.kitchen_humidity': { entity_id: 'sensor.kitchen_humidity', device_id: 'd1' },
  'sensor.office_temperature': { entity_id: 'sensor.office_temperature' },
};
const hass = { states, entities, devices: {}, areas: {}, locale: { language: 'en', number_format: 'language' }, callWS: async () => ({ min: 18, max: 23.5 }) };

(async () => {
  for (const reading_position of [undefined, 'end', 'start', 'bogus']) {
    for (const humidity of [true, false]) {
      const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
      card.setConfig({ entities: ['sensor.kitchen_temperature', 'sensor.office_temperature'], show_chart: false, humidity, reading_position }); card.hass = hass; await sleep(30);
      const rows = card.shadowRoot.querySelector('.rows');
      const row = rows.querySelector('.row');
      console.log(`${reading_position} humidity=${humidity}: rows.${[...rows.classList].join('.')} | ${[...row.children].map((c) => c.className.split(' ')[0]).join(' ')} | now "${row.querySelector('.now').textContent}"`);
      card.remove();
    }
  }
  const f = w.customElements.get('temp-range-card').getConfigForm();
  const field = (function find(sc) { for (const x of sc) { if (x.name === 'reading_position') return x; const y = x.schema && find(x.schema); if (y) return y; } })(f.schema);
  console.log('editor:', f.computeLabel(field), '| default', field.default, '|', field.selector.select.options.map((o) => `${o.value}=${o.label}`).join(', '), '|', f.computeHelper(field));
})();
