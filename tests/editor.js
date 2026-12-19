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
try { f.assertConfig({ entities: [{ entity: 'sensor.a', name: 'A', color: '#123456', min_entity: 'sensor.b' }], chart: { height: 248 } }); console.log('objects: accepted'); } catch (e) { console.log('FAIL objects rejected', e.message); }
try { f.assertConfig({ entities: [{ entity: 'sensor.a' }], chart: false }); console.log('FAIL chart:false accepted'); } catch (e) { console.log('chart:false: rejected ->', e.message); }
try { f.assertConfig({ entities: [{ entity: 'sensor.a' }], chart: true, show_chart: false }); console.log('chart:true + show_chart:false: accepted'); } catch (e) { console.log('FAIL', e.message); }
try { f.assertConfig({ entities: ['sensor.a'] }); console.log('FAIL plain ids accepted'); } catch (e) { console.log('plain ids: rejected ->', e.message); }
console.log('entity fields:', Object.keys(f.schema[0].selector.object.fields).join(', '), '| label_field', f.schema[0].selector.object.label_field);
console.log('stub:', JSON.stringify(C.getStubConfig({ states: { 'sensor.t': { attributes: { device_class: 'temperature', state_class: 'measurement' } } } })));
console.log('labels:', f.computeLabel({ name: 'frame' }), '|', f.computeLabel({ name: 'unknown' }), '| helper:', f.computeHelper({ name: 'height' }));
console.log('defaults:', JSON.stringify(Object.fromEntries((function d(s, o = []) { s.forEach((x) => { if ('default' in x) o.push([x.name, x.default]); if (x.schema) d(x.schema, o); }); return o; })(f.schema))));
const inc = f.schema.find((x) => x.name === 'include');
console.log('v0.6 include selector:', JSON.stringify(inc.selector), '| labels:', f.computeLabel({ name: 'include' }), '/', f.computeLabel({ name: 'sensor_type' }), '/', f.computeLabel({ name: 'entities' }));
try { f.assertConfig({ include: { floor_id: 'eg' } }); console.log('include only: accepted'); } catch (e) { console.log('FAIL include only rejected', e.message); }
