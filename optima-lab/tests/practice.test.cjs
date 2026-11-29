const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const context = { window: {}, Intl };
vm.createContext(context);
for (const name of ['core', 'continuous', 'discrete', 'networks']) {
  vm.runInContext(fs.readFileSync(path.join(root, `practice-${name}.js`), 'utf8'), context);
}
const p = context.window.OptimaPractice;
const clone = value => JSON.parse(JSON.stringify(value));
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
assert.deepEqual(clone(p.list().map(tool => tool.id)), ['sensitivity', 'integer', 'dynamic', 'quadratic', 'graph', 'pareto']);

const sensitivity = p.tools.sensitivity;
const sensitive = sensitivity.solve(sensitivity.defaults);
near(sensitive.x1, 5.6); near(sensitive.x2, 4.8); near(sensitive.value, 25.6);
near(sensitive.deltaValue, 1.6);
assert.equal(sensitivity.solve({ b1: 21 }).prediction, null);
near(sensitivity.solve({ b1: 0 }).value, 0);
assert.throws(() => sensitivity.solve({ b1: -1 }));

const integer = p.tools.integer;
const ints = integer.solve(integer.defaults);
assert.deepEqual(clone(ints.best), { x1: 5, x2: 5, z: 40 });
near(ints.relaxation.z, 122 / 3); near(ints.rounded.z, 37);
near(integer.solve({ c1: 3, c2: 5, b1: 0, b2: 26 }).best.z, 0);
assert.throws(() => integer.solve({ ...integer.defaults, b1: '' }));

const dynamic = p.tools.dynamic;
const allocation = dynamic.solve(dynamic.defaults);
assert.deepEqual(clone(allocation.allocation), [1, 3, 1]);
near(allocation.total, 19);
near(dynamic.solve({ ...dynamic.defaults, budget: 0 }).total, 0);
assert.equal(allocation.allocation.reduce((sum, x) => sum + x, 0), 5);
assert.throws(() => dynamic.solve({ ...dynamic.defaults, budget: 6 }));

const quadratic = p.tools.quadratic;
const quad = quadratic.solve(quadratic.defaults);
near(quad.x1, 3.5); near(quad.x2, 2.5); near(quad.value, 36.5);
const zero = quadratic.solve({ ...quadratic.defaults, b1: 0 });
near(zero.x1, 0); near(zero.x2, 0); near(zero.value, 0);
assert.throws(() => quadratic.solve({ ...quadratic.defaults, p: Infinity }));

const graph = p.tools.graph;
const route = graph.solve(graph.defaults);
assert.deepEqual(clone(route.path), ['1', '3', '6', '5']); near(route.distance, 20);
near(graph.solve({ ...graph.defaults, target: '1' }).distance, 0);
const noRoads = clone(graph.defaults); noRoads.edges.forEach(edge => { edge.enabled = false; });
assert.equal(graph.solve(noRoads).reachable, false);
const invalidRoad = clone(graph.defaults); invalidRoad.edges[0].weight = -1;
assert.throws(() => graph.solve(invalidRoad));

const pareto = p.tools.pareto;
const front = pareto.solve(pareto.defaults);
assert.deepEqual(clone(front.front.map(project => project.name)), ['E', 'B', 'D', 'A', 'F', 'C']);
assert.deepEqual(clone(front.best.map(project => project.name)), ['A']);
assert.equal(pareto.solve({ ...pareto.defaults, riskLimit: 0 }).best.length, 0);
const same = clone(pareto.defaults); same.projects.forEach(project => { project.income = 5; project.risk = 2; });
assert.equal(pareto.solve(same).front.length, 8);

const allTools = new Set(['lp', 'transport', 'assignment', 'gradient', ...Object.keys(p.tools)]);
for (const number of ['09', '10', '11', '12', '13', '14', '15']) {
  assert.ok(p.lessonMarkup(number).includes('ПРИМЕР С РЕШЕНИЕМ'));
  for (const [key] of p.linksFor(number)) assert.ok(allTools.has(key), `Unknown calculator: ${key}`);
}
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const source of html.matchAll(/<script src="\.\/([^"]+)"><\/script>/g)) {
  assert.ok(fs.existsSync(path.join(root, source[1])));
}
for (const inline of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(inline[1]);
const docs = JSON.parse(html.match(/<script id="docx-bundle" type="application\/json">([\s\S]*?)<\/script>/)[1]);
assert.equal(Object.keys(docs).length, 14);
for (const content of Object.values(docs)) assert.equal(Buffer.from(content, 'base64').subarray(0, 2).toString(), 'PK');
console.log('PASS: 6 calculators, boundary cases, lecture links, script syntax, and 14 embedded Word files.');
