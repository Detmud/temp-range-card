// v0.6: include. Rows from areas, floors, labels, devices, entities (union, as an action's target), exclude, dedupe, names, colours.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://example.org/' }).window;
const charts = [];
w.loadCardHelpers = async () => ({ createCardElement: (cfg) => { const el = w.document.createElement('div'); el.cfg = cfg; charts.push(cfg); return el; } });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = (id, v, extra = {}) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: '°C', device_class: 'temperature', state_class: 'measurement', ...extra } });
const h = (id, v) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: '%', device_class: 'humidity', state_class: 'measurement' } });
const states = Object.fromEntries([
  t('sensor.wohn_temperature', 21), h('sensor.wohn_humidity', 48), t('sensor.trv_wohn_temperature', 24), t('sensor.moved_temperature', 20),
  t('sensor.kueche_temperature', 22), t('sensor.bad_temperature', 23), t('sensor.bad_hidden_temperature', 23), t('sensor.bad_diag_temperature', 40),
  t('sensor.buero_temperature', 20.5), t('sensor.buero_nostats_temperature', 20, { state_class: undefined }), t('sensor.lonely_temperature', 18),
  t('sensor.keller_temperature', 12), h('sensor.keller_humidity', 64),
].map((s) => [s.entity_id, s]));
const E = (id, o = {}) => [id, { entity_id: id, labels: [], ...o }];
const entities = Object.fromEntries([
  E('sensor.wohn_temperature', { device_id: 'd1' }), E('sensor.wohn_humidity', { device_id: 'd1' }), E('sensor.trv_wohn_temperature', { device_id: 'trv' }),
  E('sensor.moved_temperature', { device_id: 'd4', area_id: 'wohn' }), E('sensor.kueche_temperature', { area_id: 'kueche', labels: ['climate'] }),
  E('sensor.bad_temperature', { device_id: 'd2' }), E('sensor.bad_hidden_temperature', { device_id: 'd2', hidden: true }),
  E('sensor.bad_diag_temperature', { device_id: 'd2', entity_category: 'diagnostic' }), E('sensor.buero_temperature', { device_id: 'd4' }),
  E('sensor.buero_nostats_temperature', { area_id: 'buero' }), E('sensor.lonely_temperature', { labels: ['climate'] }),
  E('sensor.keller_temperature', { area_id: 'keller' }), E('sensor.keller_humidity', { area_id: 'keller' }),
]);
const devices = { d1: { id: 'd1', area_id: 'wohn', labels: [] }, trv: { id: 'trv', area_id: 'wohn', labels: [] }, d2: { id: 'd2', area_id: 'bad', labels: ['climate'] }, d4: { id: 'd4', area_id: 'buero', labels: [] } };
const areas = {
  wohn: { area_id: 'wohn', name: 'Wohnzimmer', icon: 'mdi:sofa', floor_id: 'eg', labels: [] }, kueche: { area_id: 'kueche', name: 'Küche', icon: 'mdi:stove', floor_id: 'eg', labels: [] },
  bad: { area_id: 'bad', name: 'Bad', icon: null, floor_id: 'og', labels: ['wet'] }, buero: { area_id: 'buero', name: 'Büro', icon: 'mdi:desk', floor_id: 'og', labels: [] },
  keller: { area_id: 'keller', name: 'Keller', icon: 'mdi:stairs-down', floor_id: 'ug', labels: ['wet'] },
};
const ws = [];
const hass = { states, entities, devices, areas, callWS: async (m) => { ws.push(m.statistic_id); return { min: 17, max: 25 }; } };
const mk = async (cfg, hs = hass) => {
  const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
  card.setConfig(cfg); card.hass = hs; await sleep(30); return card;
};
const rows = (card) => [...card.shadowRoot.querySelectorAll('.row')].map((r) => `${r.dataset.entity}=${r.querySelector('.name').textContent}`).join(', ')
  + (card.shadowRoot.querySelector('.warn') ? ` | warn: ${card.shadowRoot.querySelector('.warn').textContent}` : '');
(async () => {
  console.log('floor eg:', rows(await mk({ include: { floor_id: 'eg' } })));
  console.log('  expect: Küche by area name; Wohnzimmer has 3 sensors (device area, valve, entity area overrides device) -> sensor names; humidity not a row');
  console.log('floor eg, exclude valve:', rows(await mk({ include: { floor_id: 'eg', exclude: { entity_id: 'sensor.trv_wohn_temperature' } } })));
  console.log('floor eg, exclude device:', rows(await mk({ include: { floor_id: ['eg'], exclude: { device_id: ['trv'] } } })));
  console.log('label climate:', rows(await mk({ include: { label_id: 'climate' } })));
  console.log('  expect: kueche (own label), bad (device label; hidden + diagnostic left out), lonely (no area -> sensor name)');
  console.log('label on areas (wet):', rows(await mk({ include: { label_id: 'wet' } })));
  console.log('area buero:', rows(await mk({ include: { area_id: 'buero' } })), '(expect buero only: moved sits in wohn, nostats has no state_class)');
  console.log('device d2:', rows(await mk({ include: { device_id: 'd2' } })));
  console.log('entity_id (direct, kept even if hidden):', rows(await mk({ include: { entity_id: ['sensor.bad_hidden_temperature', 'sensor.lonely_temperature'] } })));
  console.log('union area + label:', rows(await mk({ include: { area_id: 'keller', label_id: 'climate' } })));

  const card = await mk({ row_label: 'both', entities: [{ entity: 'sensor.kueche_temperature', name: 'K', color: '#000000' }, { entity: 'sensor.keller_temperature' }], include: { label_id: 'climate' } });
  console.log('entities + include, deduped:', rows(card));
  console.log('  colours:', [...card.shadowRoot.querySelectorAll('.name ha-icon')].map((i) => `${i.getAttribute('icon')}/${i.style.color}`).join(' '));
  console.log('  twin humidity for included rows:', [...card.shadowRoot.querySelectorAll('.hbar')].map((b) => b.dataset.entity || 'none').join(' '));
  console.log('  chart entities:', charts.at(-1).entities.map((e) => `${e.entity}${e.name ? '=' + e.name : ''}`).join(', '));

  console.log('humidity card, floor ug + wet:', rows(await mk({ sensor_type: 'humidity', include: { floor_id: 'ug', label_id: 'wet' } })));
  const nb = charts.length;
  console.log('nothing matches:', rows(await mk({ include: { floor_id: 'dg' } })), '| chart made:', charts.length > nb, '(expect false)');

  const c2 = await mk({ include: { area_id: 'buero' } });
  const ents2 = { ...entities, 'sensor.buero2_temperature': { entity_id: 'sensor.buero2_temperature', area_id: 'buero', labels: [] } };
  const n = charts.length;
  c2.hass = { ...hass, states: { ...states, 'sensor.buero2_temperature': t('sensor.buero2_temperature', 21.5) }, entities: ents2 }; await sleep(30);
  console.log('new sensor in area:', rows(c2), '| chart rebuilt:', charts.length > n);
  const n2 = charts.length;
  c2.hass = { ...c2._hass, states: { ...c2._hass.states, 'sensor.buero_temperature': t('sensor.buero_temperature', 25) } }; await sleep(30);
  console.log('state change only: no rebuild:', charts.length === n2, '| now:', c2.shadowRoot.querySelector('.now').textContent);

  console.log('no registry (old HA):', rows(await mk({ entities: ['sensor.lonely_temperature'], include: { label_id: 'climate' } }, { states, callWS: hass.callWS })));
  for (const bad of [{ include: 'eg' }, { include: ['eg'] }, {}, { entities: [] }, { entities: 'sensor.a' }]) {
    try { await mk(bad); console.log('FAIL accepted', JSON.stringify(bad)); } catch (e) { console.log(`${JSON.stringify(bad)}: rejected ->`, e.message); }
  }
  const c3 = await mk({ entities: [], include: { device_id: 'd1' } });
  console.log('include only, empty entities ok:', rows(c3), '| twin:', c3.shadowRoot.querySelector('.hbar')?.dataset.entity, '(expect sensor.wohn_humidity)');
  console.log('expect: union like an action target, hidden/diagnostic/no-statistics left out for areas/devices/labels, exclude works, entities first and once, area names unless shared, palette continues, rebuild only on registry change');
  process.exit(0);
})();
