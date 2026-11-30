import assert from 'node:assert/strict';
import {samplePolylines, viewBounds, gridTicks} from '../../src/app/graph.js';

const view = {cx: 0, cy: 0, span: 10};
assert.deepEqual(viewBounds(view, 800, 400), {xMin: -5, xMax: 5, yMin: -2.5, yMax: 2.5});
// A parabola is one unbroken line.
assert.equal(samplePolylines((x) => x * x - 4, view, 800, 400).length, 1);
// 1/x breaks at the pole instead of drawing a vertical connector.
assert.equal(samplePolylines((x) => 1 / x, view, 800, 400, 801).length, 2);
// sqrt only exists for x ≥ 0.
const sqrt = samplePolylines(Math.sqrt, view, 800, 400);
assert.equal(sqrt.length, 1);
assert.ok(sqrt[0][0][0] >= 399);
// Nothing to draw for an undefined function.
assert.deepEqual(samplePolylines(() => NaN, view, 800, 400), []);
// Nice tick steps.
assert.equal(gridTicks(-5, 5).step, 1);
assert.equal(gridTicks(0, 100).step, 10);
assert.ok(gridTicks(-5, 5).ticks.includes(0));
console.log('PASS: graph sampling — view bounds, continuous curves, pole breaks, domain gaps, grid ticks.');
