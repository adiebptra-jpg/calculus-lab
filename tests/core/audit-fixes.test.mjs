// Regression tests for the fixes made while rebuilding from the prototype
// (see docs/CHANGES-FROM-PROTOTYPE.md). These modules have no npm dependencies.
import assert from 'node:assert/strict';
import {estimateLimit} from '../../src/core/calculus/numeric.js';
import {solveTriangle, readRadianValue} from '../../src/core/trig/triangle.js';

// B4: steps no longer grow with |a|.
assert.equal(estimateLimit((x) => 1 / (x - 1e6), 1e6, 'left').value, -Infinity);
assert.equal(estimateLimit((x) => 1 / (x - 1e6), 1e6, 'right').value, Infinity);
assert.equal(estimateLimit((x) => 1 / (x - 1e6) ** 2, 1e6).value, Infinity);
// B4: geometric growth below 10⁵ is recognised.
assert.equal(estimateLimit((x) => 1 / Math.sqrt(x), 0, 'right').value, Infinity);
// B4: values that vanish are reported as 0, not -3.5e-7.
assert.equal(estimateLimit((x) => x * Math.sin(1 / x), 0).value, 0);
// Honest refusals stay refusals.
assert.equal(estimateLimit((x) => Math.sin(1 / x), 0).ok, false);
assert.equal(estimateLimit((x) => Math.log(x), 0, 'right').ok, false); // slow divergence
assert.equal(estimateLimit((x) => x ** 0.01, 0, 'right').ok, false); // slow convergence
// Prototype behaviour preserved.
assert.ok(Math.abs(estimateLimit((x) => Math.sin(x) / x, 0).value - 1) < 1e-6);
assert.equal(estimateLimit((x) => 1 / x, 0, 'both').ok, false);

// B5: radian mode in the triangle solver.
assert.ok(Math.abs(readRadianValue('π/6') - Math.PI / 6) < 1e-15);
assert.ok(Math.abs(readRadianValue('2π/3') - (2 * Math.PI) / 3) < 1e-15);
assert.equal(readRadianValue('0.5'), 0.5);
assert.throws(() => readRadianValue('abc'));
const deg = solveTriangle('sas', {b: 7, c: 10, A: 50})[0];
const rad = solveTriangle('sas', {b: 7, c: 10, A: String((50 * Math.PI) / 180)}, {angleUnit: 'rad'})[0];
assert.equal(deg.angleUnit, 'deg');
assert.equal(rad.angleUnit, 'rad');
assert.ok(Math.abs(deg.triangle.a - rad.triangle.a) < 1e-9);
assert.ok(Math.abs((deg.triangle.B * Math.PI) / 180 - rad.triangle.B) < 1e-12);
assert.equal(solveTriangle('ssa', {a: 7, b: 10, A: 'π/6'}, {angleUnit: 'rad'}).length, 2);
assert.throws(() => solveTriangle('Ac', {A: 'π/2', c: 5}, {angleUnit: 'rad'}));
assert.throws(() => solveTriangle('sas', {b: 7, c: 10, A: 50}, {angleUnit: 'grad'}));

console.log('PASS: audit fixes — limit step scaling, geometric divergence, zero snapping, honest refusals, radian triangles.');
