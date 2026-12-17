const { JSDOM } = require('jsdom');
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
const w = dom.window;
const ws = [];
w.loadCardHelpers = async () => ({ createCardElement: (cfg) => { const el = w.document.createElement('div'); el.className = 'fakechart'; el.cfg = cfg; return el; } });
w.eval(src);
const mk = (id, v, unit = '°C') => ({ entity_id: id, state: String(v), attributes: { friendly_name: id.split('.')[1], unit_of_measurement: unit } });
const states = { 'sensor.a': mk('sensor.a', 20.3), 'sensor.b': mk('sensor.b', 19.3), 'sensor.c': mk('sensor.c', 'unavailable'),
  'sensor.b_min': mk('sensor.b_min', 16.7), 'sensor.b_max': mk('sensor.b_max', 21.2) };
const hass = { states, callWS: async (m) => { ws.push(m); return m.statistic_id === 'sensor.a' ? { min: 20.6, max: 21.4 } : null; } };
(async () => {
  const card = w.document.createElement('temp-range-card');
  w.document.body.appendChild(card);
  try { card.setConfig({}); console.log('FAIL no throw'); } catch (e) { console.log('empty config throws:', e.message); }
  card.setConfig({ title: 'Indoor', entities: ['sensor.a', { entity: 'sensor.b', name: 'Kids <x>', min_entity: 'sensor.b_min', max_entity: 'sensor.b_max' }, 'sensor.c', 'sensor.missing'] });
  card.hass = hass;
  await new Promise((r) => setTimeout(r, 50));
  const root = card.shadowRoot;
  console.log('ws calls:', JSON.stringify(ws));
  console.log('chart cfg:', JSON.stringify(root.querySelector('.fakechart')?.cfg));
  for (const row of root.querySelectorAll('.row')) console.log([...row.children].map((c) => c.textContent).join(' | '), '| seg:', !!row.querySelector('.seg'), 'dot:', row.querySelector('.dot')?.style.left);
  console.log('axis:', [...root.querySelectorAll('.axis span')].map((s) => s.textContent + '@' + s.style.left).join(' '));
  console.log('header:', root.querySelector('.header').textContent, '| escaped:', root.querySelector('.rows').innerHTML.includes('Kids &lt;x&gt;'));
  let ev = null; card.addEventListener('hass-more-info', (e) => { ev = e.detail; });
  root.querySelector('.row .bar').click(); console.log('more-info:', JSON.stringify(ev));
  // now (20.3) below stats min 20.6 -> min extends to 20.3
  console.log('stub:', JSON.stringify(w.customElements.get('temp-range-card').getStubConfig({ states: { 'sensor.t': { attributes: { device_class: 'temperature', state_class: 'measurement' } } } })));
  // fahrenheit + fixed scale
  const c2 = w.document.createElement('temp-range-card'); w.document.body.appendChild(c2);
  c2.setConfig({ chart: false, scale_min: 60, scale_max: 80, entities: ['sensor.f'] });
  c2.hass = { states: { 'sensor.f': mk('sensor.f', 70.5, '°F') }, callWS: async (m) => { ws.push(m); return { min: 62, max: 75 }; } };
  await new Promise((r) => setTimeout(r, 50));
  console.log('F row:', c2.shadowRoot.querySelector('.row').textContent, 'units:', JSON.stringify(ws.at(-1).units), 'chart:', !!c2.shadowRoot.querySelector('.fakechart'));
  console.log('F grad:', c2.shadowRoot.querySelector('.seg').style.background.slice(0, 90));
  console.log('chart:false -> swatches:', c2.shadowRoot.querySelectorAll('.sw').length, '(expect 0) | chart on -> swatches:', root.querySelectorAll('.sw').length, '(expect 4)');
  const c3 = w.document.createElement('temp-range-card'); w.document.body.appendChild(c3);
  c3.setConfig({ show_chart: false, chart: { min_y_axis: 18 }, entities: ['sensor.a'] }); c3.hass = hass; await new Promise((r) => setTimeout(r, 50));
  console.log('show_chart:false -> chart:', !!c3.shadowRoot.querySelector('.fakechart'), 'swatches:', c3.shadowRoot.querySelectorAll('.sw').length, '(expect false 0)');
  console.log('F axis:', [...c2.shadowRoot.querySelectorAll('.axis span')].map((s) => s.textContent).join(' '));
  process.exit(0);
})();
