// Configs written for earlier versions must keep working unchanged (no breaking option changes).
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://example.org/' }).window;
const charts = [];
w.loadCardHelpers = async () => ({ createCardElement: (cfg) => { const el = w.document.createElement('div'); el.cfg = cfg; charts.push(cfg); return el; } });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = (id, v) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: '°C', device_class: 'temperature' } });
const states = { 'sensor.a': t('sensor.a', 20), 'sensor.b': t('sensor.b', 21), 'sensor.b_min': t('sensor.b_min', 18), 'sensor.b_max': t('sensor.b_max', 23) };
const hass = { states, callWS: async () => ({ min: 19, max: 22 }) };
const old = {
  'v0.2 bare ids + chart object': { title: 'Indoor', entities: ['sensor.a', 'sensor.b'], chart: { min_y_axis: 18, max_y_axis: 24 } },
  'v0.2 chart: false': { entities: ['sensor.a'], chart: false },
  'v0.3 section setup': { frame: false, name_width: 100, entities: [{ entity: 'sensor.a', name: 'A', color: '#2a78d6' }, { entity: 'sensor.b', min_entity: 'sensor.b_min', max_entity: 'sensor.b_max' }], chart: { min_y_axis: 18, max_y_axis: 24, fit_y_data: true, height: 248 } },
  'v0.3 fixed scale + stops': { entities: ['sensor.a'], scale_min: -10, scale_max: 30, stops: [[0, '#1c5cab'], [30, '#c62f2f']], decimals: 0, hours: 12 },
  'v0.4 humidity keys': { entities: [{ entity: 'sensor.a', humidity: false }, { entity: 'sensor.b', humidity_entity: 'sensor.b_min' }], humidity_chart: { min_y_axis: 40 }, humidity_comfort: [40, 60], show_chart: false },
};
(async () => {
  for (const [k, cfg] of Object.entries(old)) {
    const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
    try {
      card.setConfig(cfg); card.hass = hass; await sleep(30);
      const r = card.shadowRoot;
      console.log(k.padEnd(28), '| rows', r.querySelectorAll('.row').length, '| names', [...r.querySelectorAll('.name')].map((n) => n.textContent).join('/'),
        '| width', r.querySelector('.rows').style.getPropertyValue('--trc-name-width'), '| chart', !!r.querySelector('.chart').children.length, '| icons', r.querySelectorAll('ha-icon').length - (cfg.icon ? 1 : 0));
    } catch (e) { console.log('FAIL', k, e.message); }
  }
  console.log('expect: all rows render, names (no icons), width 100px everywhere, charts as configured');
  process.exit(0);
})();
