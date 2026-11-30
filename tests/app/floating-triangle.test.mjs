import assert from 'node:assert/strict';
import {clampPosition, snapToEdge, isDrag, toFraction, fromFraction, menuPlacement, EDGE_MARGIN} from '../../src/app/floating.js';
import {triangleDiagram, sliderRange} from '../../src/app/triangle-diagram.js';

// ---- Floating menu
const vp = {width: 1200, height: 800}, size = {width: 56, height: 56};
assert.deepEqual(clampPosition({x: -50, y: 900}, size, vp), {x: EDGE_MARGIN, y: 800 - 56 - EDGE_MARGIN});
assert.equal(snapToEdge({x: 300, y: 200}, size, vp).x, EDGE_MARGIN); // left half → left edge
assert.equal(snapToEdge({x: 900, y: 200}, size, vp).x, 1200 - 56 - EDGE_MARGIN); // right half → right edge
assert.equal(snapToEdge({x: 900, y: 200}, size, vp).y, 200); // height is kept
assert.equal(isDrag({x: 0, y: 0}, {x: 3, y: 3}), false); // a shaky tap is still a tap
assert.equal(isDrag({x: 0, y: 0}, {x: 10, y: 0}), true);
const saved = toFraction({x: 1132, y: 400}, vp);
assert.deepEqual(fromFraction(saved, size, {width: 600, height: 400}), {x: 600 - 56 - EDGE_MARGIN, y: 200}); // survives resizing
assert.equal(fromFraction(null, size, vp).x, 1200 - 56 - EDGE_MARGIN); // default: right edge
const menu = {width: 240, height: 300};
assert.ok(menuPlacement({x: 12, y: 100, ...size}, menu, vp).x > 12 + 56); // opens to the right from the left edge
assert.ok(menuPlacement({x: 1132, y: 100, ...size}, menu, vp).x + 240 < 1132); // opens to the left from the right edge
assert.ok(menuPlacement({x: 1132, y: 700, ...size}, menu, vp).y + 300 <= 800); // never below the window

// ---- Triangle diagram
const right = triangleDiagram({a: 3, b: 4, c: 5, A: 36.8699, B: 53.1301, C: 90});
const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const {A, B, C} = right.vertices;
// Drawn to scale: side ratios are preserved.
assert.ok(Math.abs(len(B.at, C.at) / len(A.at, B.at) - 3 / 5) < 1e-3);
assert.ok(Math.abs(len(A.at, C.at) / len(A.at, B.at) - 4 / 5) < 1e-3);
// The right angle is marked as a square, the others as arcs.
assert.equal(C.right, true);
assert.match(C.arc, /^M .* L .* L /);
assert.match(A.arc, / A 24 24 /);
// Everything fits in the 640×400 box.
for (const p of right.outline) assert.ok(p[0] >= 0 && p[0] <= 640 && p[1] >= 0 && p[1] <= 400);
// Radians give the same picture.
const rad = triangleDiagram({a: 3, b: 4, c: 5, A: 0.6435, B: 0.9273, C: Math.PI / 2}, 'rad');
assert.ok(Math.abs(rad.vertices.A.at[0] - A.at[0]) < 0.5);
assert.equal(rad.vertices.C.right, true);
// Obtuse triangle stays inside the box.
for (const p of triangleDiagram({a: 10, b: 3, c: 8, A: 120, B: 15, C: 45}).outline) assert.ok(p[0] >= 0 && p[0] <= 640);
// Slider ranges.
assert.deepEqual(sliderRange('A', 30), {min: 0.1, max: 179.9, step: 0.1});
assert.equal(sliderRange('A', 30, {rightTriangle: true}).max, 89.9);
assert.ok(Math.abs(sliderRange('A', 0.5, {angleUnit: 'rad'}).max - Math.PI) < 0.01);
assert.equal(sliderRange('b', 7).max, 20);
assert.equal(sliderRange('b', 50).max, 100);
console.log('PASS: floating menu (clamp, edge snap, tap vs drag, resize-safe position, menu placement) and triangle diagram (scale, right-angle mark, fit, radians, sliders).');
