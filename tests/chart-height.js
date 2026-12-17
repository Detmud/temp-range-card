const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
const w = dom.window; const charts = [];
w.loadCardHelpers = async () => ({ createCardElement: (cfg) => { const el = w.document.createElement('div'); charts.push([cfg, el]); return el; } });
w.eval(src);
const hass = { states: { 'sensor.a': { entity_id: 'sensor.a', state: '20', attributes: { unit_of_measurement: '°C' } } }, callWS: async () => ({ min: 19, max: 21 }) };
(async () => {
  const card = w.document.createElement('temp-range-card'); w.document.body.appendChild(card);
  for (const chart of [{ min_y_axis: 18, height: 248 }, { height: '15rem', grid_options: { columns: 6 } }, { min_y_axis: 18 }, true]) {
    card.setConfig({ entities: ['sensor.a'], chart }); card.hass = hass; await new Promise((r) => setTimeout(r, 20));
    const [cfg, el] = charts.at(-1);
    console.log(JSON.stringify(chart), '-> grid_options', JSON.stringify(cfg.grid_options), 'height key leaked:', 'height' in cfg, '| container', JSON.stringify(card.shadowRoot.querySelector('.chart').style.height), '| el', JSON.stringify(el.style.cssText));
  }
  process.exit(0);
})();
