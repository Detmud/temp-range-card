// Texts follow Home Assistant's language: card texts from hass.language, editor + config errors from <html lang>; English fallback.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><html lang="de"><body></body></html>', { runScripts: 'outside-only' }).window;
w.loadCardHelpers = async () => ({ createCardElement: () => w.document.createElement('div') });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const C = w.customElements.get('temp-range-card');
const s = (id, v, attrs) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], state_class: 'measurement', ...attrs } });
const states = {
  'sensor.office_co2': s('sensor.office_co2', 1240, { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' }),
  'sensor.door_battery': s('sensor.door_battery', 64, { device_class: 'battery', unit_of_measurement: '%' }),
  'sensor.odd': s('sensor.odd', 1, { device_class: 'constructor', unit_of_measurement: 'x' }),
};

(async () => {
  console.log('picker (html lang de at load):', w.customCards.find((c) => c.type === 'temp-range-card').name);
  const show = (lang) => {
    w.document.documentElement.lang = lang;
    const f = C.getConfigForm();
    const sel = (n) => (function find(s) { for (const x of s) { if (x.name === n) return x; const y = x.schema && find(x.schema); if (y) return y; } })(f.schema);
    const titles = f.schema.filter((x) => x.title).map((x) => x.title).join('/');
    const fields = f.schema[0].selector.object.fields;
    let bare;
    try { f.assertConfig({ entities: ['sensor.a'] }); } catch (e) { bare = e.message; }
    let err;
    try { w.document.createElement('temp-range-card').setConfig({ entities: [] }); } catch (e) { err = e.message; }
    console.log(`editor ${lang}: ${f.computeLabel({ name: 'hours' })} | ${f.computeHelper({ name: 'decimals' })} | unknown label: ${f.computeLabel({ name: 'nope' })}`);
    console.log(`  options: ${sel('sensor_type').selector.select.options.map((o) => o.label).join(', ')} | ${sel('period').selector.select.options.map((o) => o.label).join(', ')}`);
    console.log(`  titles: ${titles} | field: ${fields.humidity_entity.label} – ${fields.humidity_entity.description} | entity: ${fields.entity.label}, required ${fields.entity.required}`);
    console.log(`  errors: ${bare} | ${err}`);
  };
  show('de'); show('de-AT'); show('en'); show('xx'); show('constructor');
  w.document.documentElement.lang = 'en'; // the card itself goes by hass.language

  for (const language of ['de', 'en', 'fr']) {
    const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
    card.setConfig({ entities: ['sensor.office_co2', 'sensor.door_battery', 'sensor.odd'], show_chart: false });
    card.hass = { states, entities: {}, devices: {}, areas: {}, language, locale: { language, number_format: 'language' }, callWS: async () => ({ min: 1, max: 2000 }) }; await sleep(30);
    const r = card.shadowRoot;
    console.log(`card ${language}: ${r.querySelector('.warn').textContent} | mode: ${r.querySelector('.mode').getAttribute('aria-label')} | row: ${r.querySelector('.name').getAttribute('aria-label')}`);
    card.remove();
  }
  console.log('expect: German for de and de-AT (editor, options, titles, fields, errors, card texts), English for en, xx and "constructor"; unknown device classes stay raw');
  process.exit(0);
})();
