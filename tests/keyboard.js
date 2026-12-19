// Keyboard: every row's label (and humidity reading) is a button that Tab reaches; Enter or Space opens the sensor; focus survives redraws.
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
const key = (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, composed: true, cancelable: true }));

(async () => {
  for (const row_label of ['name', 'icon']) {
    hass.states = states;
    const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
    const opened = [];
    card.addEventListener('hass-more-info', (e) => opened.push(e.detail.entityId));
    card.setConfig({ entities: ['sensor.kitchen_temperature', 'sensor.office_temperature'], show_chart: false, row_label }); card.hass = hass; await sleep(30);
    const r = card.shadowRoot;
    const buttons = [...r.querySelectorAll('.rows [role="button"]')];
    console.log(`${row_label}: buttons`, buttons.map((b) => `${b.className}[tabindex=${b.getAttribute('tabindex')}] "${b.getAttribute('aria-label')}"`).join(' ; '));
    key(buttons[0], 'Enter'); key(buttons[0], 'a'); key(r.querySelector('.hnow'), ' ');
    console.log(`${row_label}: opened by Enter, a, Space:`, opened.join(', '));
    const office = r.querySelectorAll('.name')[1];
    office.focus();
    hass.states = { ...states, 'sensor.office_temperature': s('sensor.office_temperature', 19.9, { device_class: 'temperature', unit_of_measurement: '°C' }) };
    card.hass = { ...hass }; await sleep(10);
    const a = r.activeElement;
    console.log(`${row_label}: after an update, focus on`, a?.dataset.focus, '| redrawn:', a !== office, '| reads', `"${a?.getAttribute('aria-label')}"`);
    card.remove();
  }
  console.log('expect: label + humidity reading are buttons with tabindex 0 and a spoken row; Enter opens the temperature, Space the humidity, other keys nothing;'
    + ' focus stays on the office row after it redraws with the new reading');
  process.exit(0);
})();
