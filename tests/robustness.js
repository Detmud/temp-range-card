// Review fixes for v0.7.0-beta.2: scales never loop without end, one request per sensor, failed requests keep the last
// values and retry sooner, colours in inline CSS are colours only, the ResizeObserver follows the card in and out of the page.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window;
w.loadCardHelpers = async () => ({ createCardElement: () => w.document.createElement('div') });
const ro = { observe: 0, disconnect: 0 };
w.ResizeObserver = class { observe() { ro.observe += 1; } disconnect() { ro.disconnect += 1; } };
w.eval(src);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const s = (id, v, attrs) => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], state_class: 'measurement', ...attrs } });
const states = {
  'sensor.a': s('sensor.a', 20.4, { device_class: 'temperature', unit_of_measurement: '°C' }),
  'sensor.b': s('sensor.b', 21.1, { device_class: 'temperature', unit_of_measurement: '°C' }),
  'sensor.h': s('sensor.h', 52, { device_class: 'humidity', unit_of_measurement: '%' }),
};
let msgs = [], fail = false;
const hass = { states, callWS: async (m) => { msgs.push(m.statistic_id); if (fail) throw new Error('backend down'); return { min: 18, max: 23 }; } };

const mount = async (config) => {
  const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
  card.setConfig(config); card.hass = hass; await sleep(30);
  return card;
};

(async () => {
  // 3: scales from extreme but finite numbers
  for (const [label, config] of [
    ['humidity card, humidity_scale_min -1e9', { entities: ['sensor.h'], humidity_scale_min: -1e9 }],
    ['humidity row, humidity_scale_min -1e9', { entities: [{ entity: 'sensor.a', humidity_entity: 'sensor.h' }], humidity_scale_min: -1e9 }],
    ['scale_min = scale_max = 1e20', { entities: ['sensor.a'], scale_min: 1e20, scale_max: 1e20 }],
    ['scale 1e20 .. 1e20 + 1e6', { entities: ['sensor.a'], scale_min: 1e20, scale_max: 1e20 + 1e6 }],
    ['scale -1e300 .. 1e300', { entities: ['sensor.a'], scale_min: -1e300, scale_max: 1e300 }],
  ]) {
    const t0 = Date.now();
    const card = await mount(config);
    const ticks = [...card.shadowRoot.querySelectorAll('.bar')].map((b) => b.querySelectorAll('.tick').length);
    console.log(label.padEnd(40), '| max ticks per bar:', Math.max(...ticks), '| fast:', Date.now() - t0 < 2000);
    card.remove();
  }

  // 1: a sensor listed twice and a humidity sensor shared by two rows are fetched once each
  msgs = [];
  let card = await mount({ entities: [{ entity: 'sensor.a', humidity_entity: 'sensor.h' }, 'sensor.a',
    { entity: 'sensor.b', humidity_entity: 'sensor.h' }] });
  console.log('requests:', msgs.sort().join(', '));
  card.remove();

  // 4: a failed refresh keeps the last min/max and comes back after 30 s, then 60 s, …; success goes back to 5 min
  fail = false;
  card = await mount({ entities: ['sensor.a', 'sensor.b'] });
  const mins = () => [...card.shadowRoot.querySelectorAll('.mn')].map((x) => x.textContent).join(' ');
  const due = () => Math.round((300000 - (Date.now() - card._fetchedAt)) / 1000);
  console.log('first fetch   | min:', mins(), '| next in', due(), 's');
  fail = true;
  for (const n of [1, 2, 3, 4, 5, 6]) {
    card._fetchedAt = 0; card.hass = { ...hass }; await sleep(30);
    console.log(`failure ${n}     | min:`, mins(), '| next in', due(), 's');
  }
  fail = false;
  card._fetchedAt = 0; card.hass = { ...hass }; await sleep(30);
  console.log('back again    | min:', mins(), '| next in', due(), 's');
  card.remove();
  fail = true;
  card = await mount({ entities: ['sensor.a'] });
  console.log('fails from the start | min:', mins(), '| rows shown:', !card.shadowRoot.querySelector('.rows.loading'));
  card.remove();
  fail = false;

  // 6: row colours that reach inline CSS
  for (const color of ['#2a78d6', 'red', 'rgb(10, 20, 30)', 'var(--accent-color)',
    'red;background:url(https://example.invalid/x.png)', 'url(https://example.invalid/x.png)', 'expression(alert(1))']) {
    for (const row_label of ['name', 'icon']) {
      card = await mount({ entities: [{ entity: 'sensor.a', color }], row_label });
      const el = card.shadowRoot.querySelector('.sw, .name ha-icon');
      console.log(`${row_label} ${JSON.stringify(color)}`.padEnd(64), '|', el.getAttribute('style'));
      card.remove();
    }
  }

  // 5: observer released when the card leaves the page, observing again when it comes back
  card = await mount({ entities: ['sensor.a'] });
  const before = { ...ro };
  const parent = card.parentNode;
  card.remove();
  const off = ro.disconnect - before.disconnect;
  parent.appendChild(card);
  console.log('ResizeObserver | disconnect on removal:', off, '| observe again on return:', ro.observe - before.observe);
  card.remove();

  console.log('expect: at most 50 ticks per bar and fast; requests sensor.a, sensor.b, sensor.h once each; failures keep 18.0 18.0'
    + ' and retry after 30, 60, 120, 240, 300, 300 s, success -> 300 s; failing from the start shows rows without min;'
    + ' hex, names, rgb() and var() kept, url(), ; and expression() -> var(--secondary-text-color); observer 1 / 1');
  process.exit(0);
})();
