// 3D graph geometry: sampling, projection, painter's order, odd functions.
import assert from 'node:assert/strict';
import {parseRange, sampleSurface, makeCamera, buildMesh, boxLines, SURFACE_STEPS} from '../../src/app/surface.js';

// 1. Range input.
assert.equal(parseRange('3'), 3);
assert.equal(parseRange(' 2,5 '), 2.5);
for (const bad of ['0', '-1', '1001', 'abc', '', null, 'Infinity']) assert.equal(parseRange(bad), null, String(bad));

// 2. Sampling a smooth surface: every point valid, exact extremes.
const plane = sampleSurface((x, y) => x + y, 2, 10);
assert.equal(plane.valid, 121);
assert.equal(plane.zMin, -4);
assert.equal(plane.zMax, 4);
assert.ok(plane.lo > -4 && plane.hi < 4, 'visible range is the 2nd–98th percentile');

// 3. Poles and holes: NaN where undefined, spikes do not decide the box.
const pole = sampleSurface((x, y) => 1 / (x * x + y * y), 3, 10);
assert.ok(pole.valid < 121, 'the origin is undefined');
assert.ok(pole.hi < 100, 'the visible range ignores the spike');
const half = sampleSurface((x, y) => Math.sqrt(x), 3, 10); // only x ≥ 0 exists
assert.ok(half.valid > 0 && half.valid < 121);
const none = sampleSurface(() => NaN, 3, 10);
assert.equal(none.valid, 0);
const throws = sampleSurface(() => { throw Error('boom'); }, 3, 4);
assert.equal(throws.valid, 0, 'a throwing function never breaks the graph');
const flat = sampleSurface(() => 5, 1, 4);
assert.ok(flat.hi > flat.lo, 'a flat surface still gets a box');

// 4. Camera: the centre of the box lands in the middle of the screen; yaw turns the picture.
const s = sampleSurface((x, y) => Math.sin(x) * Math.cos(y), 3);
const cam = makeCamera({yaw: 0, pitch: 0, zoom: 1}, 600, 400, s);
const centre = cam.view(0, 0, 0);
assert.ok(Math.abs(centre.x - 300) < 1e-9 && Math.abs(centre.y - 200) < 1e-9);
assert.ok(cam.view(1, 0, 0).x > 300, '+x is to the right when yaw = 0');
assert.ok(cam.view(0, 0, 1).y < 200, '+z is up');
const turned = makeCamera({yaw: Math.PI / 2, pitch: 0, zoom: 1}, 600, 400, s);
assert.ok(Math.abs(turned.view(1, 0, 0).x - 300) < 1e-9, 'a quarter turn puts +x straight into the screen');
const zoomed = makeCamera({yaw: 0, pitch: 0, zoom: 2}, 600, 400, s);
assert.ok(zoomed.view(1, 0, 0).x - 300 > 1.9 * (cam.view(1, 0, 0).x - 300));

// 5. Mesh: one face per cell, sorted far → near, colours and shades in range.
const view = makeCamera({yaw: -0.65, pitch: 0.55, zoom: 1}, 600, 400, s);
const mesh = buildMesh(s, view);
assert.equal(mesh.length, SURFACE_STEPS * SURFACE_STEPS);
for (let k = 1; k < mesh.length; k++) assert.ok(mesh[k - 1].depth >= mesh[k].depth, 'painter order');
assert.ok(mesh.every((f) => f.t >= 0 && f.t <= 1 && f.shade >= 0.5 && f.shade <= 1 && f.pts.length === 4));
assert.ok(buildMesh(pole, makeCamera({yaw: 0, pitch: 0.5, zoom: 1}, 600, 400, pole)).length < 100, 'faces at the hole are skipped');
assert.equal(buildMesh(none, view).length, 0);

// 6. Bounding box: 12 edges and three axis labels.
const box = boxLines(view);
assert.equal(box.edges.length, 12);
assert.deepEqual(Object.keys(box.labels), ['x', 'y', 'z']);

// 7. Fast enough to redraw while dragging.
const t0 = Date.now();
for (let k = 0; k < 20; k++) buildMesh(s, makeCamera({yaw: k / 10, pitch: 0.5, zoom: 1}, 800, 500, s));
assert.ok(Date.now() - t0 < 1000, '20 redraws in under a second');

console.log('PASS: surface — range, sampling with holes and spikes, camera, painter order, box, speed.');
