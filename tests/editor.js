// Visual editor: schema shape, assertConfig, labels.
const { JSDOM } = require('jsdom');
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window;
w.eval(src);
const C = w.customElements.get('temp-range-card');
const f = C.getConfigForm();
const names = [];
const walk = (s) => s.forEach((x) => { if (x.name) names.push(x.name); if (x.schema) walk(x.schema); });
walk(f.schema);
console.log('fields:', names.join(', '));
try { f.assertConfig({ entities: ['sensor.a', 'sensor.b'], chart: { height: 248 } }); console.log('plain ids: accepted'); } catch (e) { console.log('FAIL plain ids rejected'); }
try { f.assertConfig({ entities: [{ entity: 'sensor.a', name: 'A' }] }); console.log('FAIL objects accepted'); } catch (e) { console.log('objects: rejected ->', e.message); }
console.log('labels:', f.computeLabel({ name: 'frame' }), '|', f.computeLabel({ name: 'unknown' }), '| helper:', f.computeHelper({ name: 'height' }));
console.log('defaults:', JSON.stringify(Object.fromEntries((function d(s, o = []) { s.forEach((x) => { if ('default' in x) o.push([x.name, x.default]); if (x.schema) d(x.schema, o); }); return o; })(f.schema))));
