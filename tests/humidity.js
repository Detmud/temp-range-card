// Humidity: device lookup, overrides, opt-outs, rows, scale, °C / % switch, more-info targets.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window;
const charts = [];
w.loadCardHelpers = async () => ({ createCardElement: (cfg) => { const el = w.document.createElement('div'); el.cfg = cfg; charts.push(cfg); return el; } });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = (id, v) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: '°C', device_class: 'temperature' } });
const h = (id, v) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: '%', device_class: 'humidity' } });
const states = Object.fromEntries([
  t('sensor.wohn_temperature', 21.2), h('sensor.wohn_humidity', 47), h('sensor.mold', 80),
  t('sensor.bad_temperature', 22), h('sensor.bad_feuchte_diag', 70), h('sensor.bad_feuchte', 66),
  t('sensor.ess_temperature', 21), h('sensor.cgs1_humidity', 35),
  t('sensor.fbh_smooth', 27), h('sensor.fbh_humidity', 20),
  t('sensor.keller', 12), h('sensor.keller_feuchte', 64),
].map((s) => [s.entity_id, s]));
const reg = (id, device_id, extra = {}) => [id, { entity_id: id, device_id, ...extra }];
const entities = Object.fromEntries([
  reg('sensor.mold', 'd1'), reg('sensor.wohn_temperature', 'd1'), reg('sensor.wohn_humidity', 'd1'),
  reg('sensor.bad_temperature', 'd2'), reg('sensor.bad_feuchte_diag', 'd2', { entity_category: 'diagnostic' }), reg('sensor.bad_feuchte', 'd2'),
  reg('sensor.ess_temperature', 'd3'), reg('sensor.fbh_smooth', 'd4'), reg('sensor.fbh_humidity', 'd4'), reg('sensor.keller', null),
]);
const ws = [];
const stats = { 'sensor.wohn_humidity': { min: 44, max: 52 }, 'sensor.bad_feuchte': { min: 55, max: 93 }, 'sensor.cgs1_humidity': { min: 36, max: 41 }, 'sensor.keller_feuchte': { min: 62, max: 66 } };
const hass = { states, entities, callWS: async (m) => { ws.push(m); return stats[m.statistic_id] || { min: 19, max: 23 }; } };
(async () => {
  const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
  card.setConfig({ entities: [
    { entity: 'sensor.wohn_temperature', name: 'Wohn' },
    { entity: 'sensor.bad_temperature', name: 'Bad' },
    { entity: 'sensor.ess_temperature', name: 'Ess', humidity_entity: 'sensor.cgs1_humidity' },
    { entity: 'sensor.fbh_smooth', name: 'FBH', humidity: false },
    { entity: 'sensor.keller', name: 'Keller', humidity_entity: 'sensor.keller_feuchte' },
  ], chart: { min_y_axis: 18, max_y_axis: 24, height: 248, period: 'hour' } });
  card.hass = hass; await sleep(30);
  const root = card.shadowRoot;
  console.log('resolved:', JSON.stringify(card._rows.map((r) => r.hum)));
  console.log('  expect: ["sensor.wohn_humidity","sensor.bad_feuchte","sensor.cgs1_humidity",null,"sensor.keller_feuchte"]');
  console.log('ws humidity calls (no units):', ws.filter((m) => !m.units).map((m) => m.statistic_id).join(', '));
  for (const row of root.querySelectorAll('.row')) {
    const hb = row.querySelector('.hbar');
    console.log(' ', row.querySelector('.name').textContent, '| now:', row.querySelector('.now').textContent, '| hnow class:', row.querySelector('.hnow')?.className ?? '-',
      '| hbar:', hb ? (hb.classList.contains('none') ? 'spacer' : hb.title + ' seg ' + hb.querySelector('.seg')?.style.left + '+' + hb.querySelector('.seg')?.style.width) : 'missing');
  }
  console.log('rows.hum:', root.querySelector('.rows').classList.contains('hum'), '| haxis:', [...root.querySelectorAll('.haxis span')].map((s) => s.textContent).join(' '), '(expect 20 40 60 80 100 %: data 35..93 widens 30..70, step 20)');
  console.log('switch shown:', root.querySelector('.mode').classList.contains('on'), '| in chartbox:', root.querySelector('.chartbox > .mode') !== null, '| temp label:', root.querySelector('[data-mode=temp]').textContent);
  let ev = []; card.addEventListener('hass-more-info', (e) => ev.push(e.detail.entityId));
  root.querySelectorAll('.row')[1].querySelector('.hbar').click();
  root.querySelectorAll('.row')[1].querySelector('.hnow').click();
  root.querySelectorAll('.row')[1].querySelector('.bar').click();
  console.log('more-info targets:', ev.join(', '));
  const n = charts.length;
  root.querySelector('[data-mode=hum]').click(); await sleep(30);
  const hc = charts.at(-1);
  console.log('hum chart created:', charts.length === n + 1, JSON.stringify(hc));
  const kids = [...root.querySelector('.chart').children];
  console.log('displays after flip:', kids.map((k) => k.cfg.entities[0].entity + '=' + JSON.stringify(k.style.display)).join(' '), '| pressed:', root.querySelector('[data-mode=hum]').getAttribute('aria-pressed'));
  root.querySelector('[data-mode=temp]').click(); await sleep(10);
  console.log('back to °C, no new chart:', charts.length === n + 1, kids.map((k) => JSON.stringify(k.style.display)).join(' '));
  // registry change -> re-resolve (Bad loses its device humidity)
  const e2 = { ...entities }; delete e2['sensor.bad_feuchte']; delete e2['sensor.bad_feuchte_diag'];
  card.hass = { ...hass, entities: e2 }; await sleep(30);
  console.log('after registry change:', JSON.stringify(card._rows.map((r) => r.hum)), '| row 2 hbar:', root.querySelectorAll('.row')[1].querySelector('.hbar').className);
  // card-level off: plain v0.3 layout, no switch
  card.setConfig({ humidity: false, entities: [{ entity: 'sensor.wohn_temperature' }] }); card.hass = hass; await sleep(30);
  console.log('humidity:false ->', 'hbar:', !!root.querySelector('.hbar'), 'bars:', !!root.querySelector('.bars'), 'switch:', root.querySelector('.mode').classList.contains('on'), 'rows.hum:', root.querySelector('.rows').classList.contains('hum'));
  // title -> switch in header; chart:false -> no switch
  card.setConfig({ title: 'T', entities: ['sensor.wohn_temperature'] }); card.hass = hass; await sleep(30);
  console.log('title -> switch in header:', !!root.querySelector('.header .mode.on'));
  card.setConfig({ chart: false, entities: ['sensor.wohn_temperature'] }); card.hass = hass; await sleep(30);
  console.log('chart:false -> switch:', root.querySelector('.mode').classList.contains('on'), '| hbar still:', !!root.querySelector('.hbar:not(.none)'));
  // humidity_chart override + no hass.entities (manual only)
  card.setConfig({ humidity_chart: { min_y_axis: 20, fit_y_data: false, height: 999 }, humidity_comfort: [30, 50], entities: [{ entity: 'sensor.keller', humidity_entity: 'sensor.keller_feuchte' }] });
  card.hass = { states, callWS: hass.callWS }; await sleep(30);
  root.querySelector('[data-mode=hum]').click(); await sleep(30);
  console.log('humidity_chart override:', JSON.stringify(charts.at(-1)), '| hnow class (64 > 50):', root.querySelector('.hnow').className);
  process.exit(0);
})();
