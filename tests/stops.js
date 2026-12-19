// `stops` must be [number, '#hex'] pairs; anything else is a config error, and no stop text reaches the HTML as written.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window;
w.loadCardHelpers = async () => ({ createCardElement: () => w.document.createElement('div') });
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = (id, v) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: '°C' } });
const hass = { states: { 'sensor.a': t('sensor.a', 20), 'sensor.b': t('sensor.b', 12) }, callWS: async (m) => (m.statistic_id === 'sensor.a' ? { min: 19, max: 31 } : { min: 5, max: 14 }) };
const EVIL = 'red);background:url(x)"><img src=x onerror="window.pwned=1">';
const cases = {
  'evil colour above the last stop': [[0, '#1c5cab'], [25, EVIL]],
  'evil colour below the first stop': [[10, EVIL], [30, '#c62f2f']],
  'colour name': [[0, 'blue'], [30, 'red']],
  'missing colour': [[0, '#1c5cab'], [30]],
  'position not a number': [['cold', '#1c5cab'], [30, '#c62f2f']],
  'not a list': '#1c5cab',
  'empty list': [],
  '#rgb, #rrggbb, #rrggbbaa': [[0, '#15a'], [15, '#898781'], [30, '#c62f2fff']],
  'numeric strings as positions': [['0', '#1c5cab'], ['30', '#c62f2f']],
};
(async () => {
  for (const [k, stops] of Object.entries(cases)) {
    const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
    try {
      card.setConfig({ entities: ['sensor.a', 'sensor.b'], stops, scale_min: 0, scale_max: 35 }); card.hass = hass; await sleep(30);
      const html = card.shadowRoot.innerHTML;
      const segs = [...card.shadowRoot.querySelectorAll('.seg')].map((s) => s.getAttribute('style').replace(/^.*linear-gradient\(to right, /, '').replace(/\)$/, ''));
      console.log(k.padEnd(32), '| accepted | img:', !!card.shadowRoot.querySelector('img'), '| raw stop text:', html.includes('onerror') || html.includes('blue'), '| segs:', segs.join(' / '));
    } catch (e) { console.log(k.padEnd(32), '| rejected:', e.message); }
  }
  console.log('pwned:', !!w.pwned);
  console.log('expect: evil, names, missing, non-number, not a list, empty -> rejected; hex forms and numeric strings accepted; never img, raw stop text or pwned');
  process.exit(0);
})();
