// v0.5: row_label icons, icon lookup, name_width defaults, remembered °C / % choice, chart_mode, stub config per area.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://example.org/' }).window;
const charts = [];
w.loadCardHelpers = async () => ({ createCardElement: (cfg) => { const el = w.document.createElement('div'); el.cfg = cfg; charts.push(cfg); return el; } });
w.eval(src);
const C = w.customElements.get('temp-range-card');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = (id, v, extra = {}) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: '°C', device_class: 'temperature', state_class: 'measurement', ...extra } });
const h = (id, v) => ({ entity_id: id, state: String(v), attributes: { unit_of_measurement: '%', device_class: 'humidity', state_class: 'measurement' } });
const states = Object.fromEntries([t('sensor.wohn_temperature', 21), h('sensor.wohn_humidity', 50), t('sensor.kueche_temperature', 22), t('sensor.bad_temperature', 23, { icon: 'mdi:shower' }),
  t('sensor.kueche_fridge_temperature', 5), t('sensor.lonely_temperature', 19), t('sensor.diag_temperature', 40)].map((s) => [s.entity_id, s]));
const entities = {
  'sensor.wohn_temperature': { entity_id: 'sensor.wohn_temperature', device_id: 'd1' }, 'sensor.wohn_humidity': { entity_id: 'sensor.wohn_humidity', device_id: 'd1' },
  'sensor.kueche_temperature': { entity_id: 'sensor.kueche_temperature', area_id: 'kueche' },
  'sensor.kueche_fridge_temperature': { entity_id: 'sensor.kueche_fridge_temperature', area_id: 'kueche' },
  'sensor.bad_temperature': { entity_id: 'sensor.bad_temperature', area_id: 'bad', icon: 'mdi:water-thermometer' },
  'sensor.lonely_temperature': { entity_id: 'sensor.lonely_temperature' },
  'sensor.diag_temperature': { entity_id: 'sensor.diag_temperature', area_id: 'technik', entity_category: 'diagnostic' },
};
const devices = { d1: { id: 'd1', area_id: 'wohn' } };
const areas = { wohn: { area_id: 'wohn', name: 'Wohnzimmer', icon: 'mdi:sofa' }, kueche: { area_id: 'kueche', name: 'Küche', icon: 'mdi:stove' }, bad: { area_id: 'bad', name: 'Bad', icon: null }, technik: { area_id: 'technik', name: 'Technik', icon: 'mdi:server' } };
const hass = { states, entities, devices, areas, callWS: async () => ({ min: 19, max: 24 }) };
const rows = (card) => [...card.shadowRoot.querySelectorAll('.row')].map((r) => { const n = r.querySelector('.name'); const i = n.querySelector('ha-icon'); return (i ? i.getAttribute('icon') + '/' + i.style.color : 'no-icon') + ' [' + n.textContent + '] title=' + n.title; });
(async () => {
  const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
  const ents = [{ entity: 'sensor.wohn_temperature', name: 'Wohn', color: '#2a78d6' }, { entity: 'sensor.kueche_temperature', name: 'Küche' }, { entity: 'sensor.bad_temperature' }, { entity: 'sensor.lonely_temperature', icon: 'mdi:bed' }, { entity: 'sensor.diag_temperature' }];
  card.setConfig({ row_label: 'icon', entities: ents }); card.hass = hass; await sleep(30);
  console.log('icon mode:\n ' + rows(card).join('\n '));
  console.log('  expect: sofa (device area) / stove (entity area) / water-thermometer (no area icon -> entity icon) / bed (row icon) / server');
  console.log('name width icon mode:', card.shadowRoot.querySelector('.rows').style.getPropertyValue('--trc-name-width'), '(expect 24px) | swatches:', card.shadowRoot.querySelectorAll('.sw').length);
  card.setConfig({ row_label: 'both', entities: ents }); card.hass = hass; await sleep(30);
  console.log('both mode first row:', rows(card)[0], '| width', card.shadowRoot.querySelector('.rows').style.getPropertyValue('--trc-name-width'), '(expect 100px)');
  card.setConfig({ row_label: 'icon', name_width: 30, show_chart: false, entities: ents }); card.hass = hass; await sleep(30);
  console.log('icon + chart off:', rows(card)[0], '| width', card.shadowRoot.querySelector('.rows').style.getPropertyValue('--trc-name-width'), '(expect 30px, icon keeps the row colour)');
  card.setConfig({ entities: ents }); card.hass = hass; await sleep(30);
  console.log('default name mode:', rows(card)[0], '| swatches', card.shadowRoot.querySelectorAll('.sw').length);
  // remembered mode
  const cfg = { entities: [{ entity: 'sensor.wohn_temperature' }] };
  w.localStorage.clear();
  card.setConfig(cfg); card.hass = hass; await sleep(30);
  console.log('first load mode:', card._mode, '(expect temp)');
  card.shadowRoot.querySelector('[data-mode=hum]').click(); await sleep(30);
  console.log('stored:', JSON.stringify({ ...w.localStorage }));
  const card2 = w.document.createElement('temp-range-card'); w.document.body.appendChild(card2);
  card2.setConfig(cfg); card2.hass = hass; await sleep(30);
  console.log('reload remembers:', card2._mode, '(expect hum) | pressed %:', card2.shadowRoot.querySelector('[data-mode=hum]').getAttribute('aria-pressed'), '| last chart entity:', charts.at(-1).entities[0].entity);
  w.localStorage.clear();
  const card3 = w.document.createElement('temp-range-card'); w.document.body.appendChild(card3);
  card3.setConfig({ ...cfg, chart_mode: 'humidity' }); card3.hass = hass; await sleep(30);
  console.log('chart_mode humidity, nothing stored:', card3._mode, '(expect hum)');
  card3.setConfig({ entities: [{ entity: 'sensor.kueche_temperature' }], chart_mode: 'humidity' }); card3.hass = hass; await sleep(30);
  console.log('chart_mode humidity without humidity rows:', card3._mode, '(expect temp) | switch:', card3.shadowRoot.querySelector('.mode').classList.contains('on'));
  // stub
  console.log('stub:', JSON.stringify(C.getStubConfig(hass)));
  console.log('  expect: Bad, Küche (first sensor of the area), Wohnzimmer (via device); no lonely (no area), no diagnostic');
  console.log('stub without registry:', JSON.stringify(C.getStubConfig({ states })));
  const f = C.getConfigForm();
  console.log('labels:', f.computeLabel({ name: 'row_label' }), '|', f.computeLabel({ name: 'chart_mode' }), '| row fields:', Object.keys(f.schema[0].selector.object.fields).join(','));
  process.exit(0);
})();
