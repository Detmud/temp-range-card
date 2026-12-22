// Heating strip: climate lookup, history request, lanes under their rows and hours, live state, alignment with the chart, off cases, German.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window;
// layout stand-in: jsdom has none. Lanes are 400 px wide at x 20; the chart's ECharts canvas starts at x 10.
w.HTMLElement.prototype.getBoundingClientRect = function () {
  if (this.classList?.contains('lane')) return { left: 20, width: 400, right: 420, top: 0, bottom: 6, height: 6 };
  if (this.id === 'ecdom') return { left: 10, width: 420, right: 430, top: 0, bottom: 200, height: 200 };
  return { left: 0, width: 0, right: 0, top: 0, bottom: 0, height: 0 };
};
w.ResizeObserver = class { observe() {} disconnect() {} };
// statistics-graph stand-in with the ECharts instance where Home Assistant keeps it (ha-chart-base.chart)
let fakeEc = null;
w.loadCardHelpers = async () => ({ createCardElement: (cfg) => {
  const el = w.document.createElement('div'); el.cfg = cfg;
  if (fakeEc) {
    const sr = el.attachShadow({ mode: 'open' });
    const sc = w.document.createElement('statistics-chart'); sr.appendChild(sc);
    const base = w.document.createElement('ha-chart-base'); sc.attachShadow({ mode: 'open' }).appendChild(base);
    base.chart = fakeEc;
  }
  return el;
} });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// fixed clock on a whole minute plus 20 s: the live stretch ends at now rounded down to the minute, so the widths do not depend on when the test runs
const H = 3600000, now = Math.floor(Date.now() / 60000) * 60000 + 20000;
Date.now = () => now; w.Date.now = () => now;
const t = (id, v) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: '°C', device_class: 'temperature', state_class: 'measurement' } });
const cl = (id, action) => ({ entity_id: id, state: 'heat', attributes: { friendly_name: id.split('.')[1], hvac_action: action } });
const states = Object.fromEntries([
  t('sensor.kitchen_temperature', 22.6), t('sensor.kids_temperature', 23), t('sensor.bath_temperature', 22), t('sensor.office_temperature', 22.2), t('sensor.attic_temperature', 18),
  cl('climate.kitchen', 'idle'), cl('climate.kids_room', 'heating'), cl('climate.bath_a', 'idle'), cl('climate.bath_b', 'idle'), cl('climate.office', 'idle'), cl('climate.hidden', 'idle'),
].map((s) => [s.entity_id, s]));
const reg = (entity_id, device_id, extra = {}) => [entity_id, { entity_id, device_id, ...extra }];
const entities = Object.fromEntries([
  reg('sensor.kitchen_temperature', 'dk'), reg('climate.kitchen', 'dk'), // same device
  reg('sensor.kids_temperature', 'ds'), reg('climate.kids_room', 'dc'), // other device, only climate in the area
  reg('sensor.bath_temperature', null, { area_id: 'bath' }), reg('climate.bath_a', null, { area_id: 'bath' }), reg('climate.bath_b', null, { area_id: 'bath' }), // two: no guess
  reg('sensor.office_temperature', null, { area_id: 'office' }), reg('climate.office', null),
  reg('sensor.attic_temperature', null, { area_id: 'attic' }), reg('climate.hidden', null, { area_id: 'attic', hidden: 'user' }),
]);
const devices = { dk: { area_id: 'kitchen' }, ds: { area_id: 'kids' }, dc: { area_id: 'kids' } };
const areas = { kitchen: { area_id: 'kitchen' }, kids: { area_id: 'kids' }, bath: { area_id: 'bath' }, office: { area_id: 'office' }, attic: { area_id: 'attic' } };
// compressed history rows as the websocket sends them: lu in seconds, attributes on every row (minimal_response: false)
const row = (hAgo, action) => ({ s: 'heat', a: { hvac_action: action }, lu: (now - hAgo * H) / 1000 });
const history = {
  'climate.kitchen': [row(24, 'idle'), row(2, 'heating'), row(1, 'idle')], // 1 h
  'climate.kids_room': [row(24, 'heating'), row(23.5, 'idle'), row(0.5, 'heating')], // 0.5 h + live 0.5 h
  'climate.office': [row(24, 'idle')],
};
const ws = [];
let failHistory = false;
const callWS = async (m) => {
  ws.push(m);
  if (m.type === 'history/history_during_period') { if (failHistory) throw new Error('down'); return Object.fromEntries(m.entity_ids.map((id) => [id, history[id] || []])); }
  return { min: 21, max: 23 };
};
const hass = { states, entities, devices, areas, language: 'en', locale: { language: 'en', number_format: 'comma_decimal' }, callWS };
const ENTS = [
  { entity: 'sensor.kitchen_temperature', name: 'Kitchen', color: '#0f8b8d' }, { entity: 'sensor.kids_temperature', name: 'Kids' },
  { entity: 'sensor.bath_temperature', name: 'Bath' }, { entity: 'sensor.office_temperature', name: 'Office', climate_entity: 'climate.office' },
  { entity: 'sensor.attic_temperature', name: 'Attic' },
];
(async () => {
  const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
  const root = card.shadowRoot;
  const lanes = () => [...root.querySelectorAll('.lane')];
  const hist = () => ws.filter((m) => m.type === 'history/history_during_period');

  // 1: off by default -> no history request, no lanes
  card.setConfig({ entities: ENTS }); card.hass = hass; await sleep(30);
  console.log('default: history requests', hist().length, '| lanes', lanes().length);

  // 2: on -> lookup, one request for all climate entities
  card.setConfig({ heating: true, entities: ENTS }); card.hass = hass; await sleep(30);
  console.log('climate:', JSON.stringify(card._rows.map((r) => r.climate)));
  console.log('  expect: ["climate.kitchen","climate.kids_room",null,"climate.office",null] (device, only one in area, two in area, explicit, hidden)');
  const m = hist().at(-1);
  console.log('request:', JSON.stringify({ ...m, start_time: Math.round((now - Date.parse(m.start_time)) / H) + ' h ago' }));
  for (const l of lanes()) {
    console.log(' ', l.dataset.entity.padEnd(18), '| hrs', l.querySelector('.hrs').textContent.padEnd(6), l.querySelector('.hrs').style.color.padEnd(18),
      '| segs', [...l.querySelectorAll('.on')].map((s) => `${Math.round(parseFloat(s.style.left))}+${Math.round(parseFloat(s.style.width) * 10) / 10}`).join(' ') || '-',
      '|', l.getAttribute('aria-label'));
  }
  console.log('  expect: kitchen 1.0 h at 92+4.2; kids 1.0 h at 0+2.1 and 98+2 (last one live, to now, rounded to the minute); office 0.0 h, no segment');
  console.log('placement:', lanes().map((l) => `${l.parentElement.dataset.entity}${l === l.parentElement.lastElementChild ? ' (last)' : ''}`).join(', '));
  console.log('  expect: each lane last in its own row: kitchen, kids, office');

  // 3: alignment: fallback inset without a reachable chart; ECharts positions when there is one
  const st = () => root.querySelector('.rows').style; // setConfig rebuilds the card's DOM
  console.log('fallback inset: x0', st().getPropertyValue('--trc-x0'), 'x1', st().getPropertyValue('--trc-x1'), '(expect 40.0px, 392.0px)');
  let hooked = 0;
  fakeEc = { getDom: () => ({ getBoundingClientRect: () => ({ left: 10 }) }), on: (ev) => { if (ev === 'finished') hooked += 1; },
    convertToPixel: (finder, v) => 50 + (v - (Date.now() - 24 * H)) / (24 * H) * 340 };
  card.setConfig({ heating: true, entities: ENTS }); card.hass = hass; await sleep(30); card.hass = hass; await sleep(10);
  console.log('echarts: x0', st().getPropertyValue('--trc-x0'), 'x1', st().getPropertyValue('--trc-x1'), '| finished hook', hooked, '(expect 40.0px, 380.0px, 1)');
  fakeEc = { getDom: () => { throw new Error('other frontend'); }, convertToPixel: () => 0 };
  card.setConfig({ heating: true, entities: ENTS }); card.hass = hass; await sleep(30);
  console.log('broken chart internals -> inset:', st().getPropertyValue('--trc-x0'), st().getPropertyValue('--trc-x1'));
  fakeEc = null;

  // 4: more-info opens the climate entity
  const ev = []; card.addEventListener('hass-more-info', (e) => ev.push(e.detail.entityId));
  lanes()[1].querySelector('.on').click();
  console.log('more-info:', ev.join(', '));

  // 5: live: kids room stops heating -> its open stretch ends now (same hours, rounded to the minute)
  const s2 = { ...states, 'climate.kids_room': cl('climate.kids_room', 'idle'), 'sensor.kids_temperature': t('sensor.kids_temperature', 23.1) };
  card.hass = { ...hass, states: s2 }; await sleep(10);
  console.log('live idle -> kids', lanes()[1].querySelector('.hrs').textContent, '| requests so far', hist().length, '(no new request within 5 min)');

  // 6: off cases: chart hidden, humidity card, nothing found
  card.setConfig({ heating: true, show_chart: false, entities: ENTS }); card.hass = hass; await sleep(30);
  console.log('show_chart:false -> lanes', lanes().length);
  const hs = { ...states, 'sensor.h': { entity_id: 'sensor.h', state: '50', attributes: { unit_of_measurement: '%', device_class: 'humidity', state_class: 'measurement' } } };
  const n = hist().length;
  card.setConfig({ heating: true, entities: [{ entity: 'sensor.h', climate_entity: 'climate.kitchen' }] }); card.hass = { ...hass, states: hs }; await sleep(30);
  console.log('humidity card -> lanes', lanes().length, '| new requests', hist().length - n);
  card.setConfig({ heating: true, entities: [{ entity: 'sensor.bath_temperature' }] }); card.hass = hass; await sleep(30);
  console.log('no climate found -> lanes', lanes().length, '| new requests', hist().length - n);

  // 7: failed request: no lanes, retry after 30 s
  failHistory = true;
  card.setConfig({ heating: true, entities: ENTS }); card.hass = hass; await sleep(30);
  console.log('history fails -> filled lanes', lanes().filter((l) => l.firstChild).length, 'of', lanes().length, '| retry in', Math.round((card._heatAt + 300000 - Date.now()) / 1000), 's (expect 30)');
  failHistory = false;

  // 8: German
  card.setConfig({ heating: true, entities: ENTS }); card.hass = { ...hass, language: 'de', locale: { language: 'de', number_format: 'language' } }; await sleep(30);
  console.log('de:', lanes()[0].querySelector('.hrs').textContent, '|', lanes()[0].getAttribute('aria-label'));
  process.exit(0);
})();
