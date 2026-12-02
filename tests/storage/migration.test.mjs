// Projects saved by earlier versions must still open, unchanged in meaning.
import assert from 'node:assert/strict';
import {parseProject, FORMAT_VERSION, serializeProject} from '../../src/storage/schema.js';

const v1 = {
  format: 'calculus-lab.project', formatVersion: 1, id: 'project-0001', name: 'Old project',
  createdAt: '2026-11-30T00:00:00.000Z', savedAt: '2026-11-30T00:00:00.000Z', revision: 3, engineVersion: '1.0.0',
  activeWorkspace: 'functions',
  workspaces: {
    functions: {expression: 'sin(x)', operation: 'limit', angle: 'deg', inputs: {x: '1', a: '0', b: '2', point: '0', direction: 'right'}, view: {cx: 1, cy: 2, span: 8}},
    algebra: {expression: 'x+1'},
    matrix: {operation: 'determinant', a: [['1']], b: [['1']]},
    trig: {caseId: 'sss', angleUnit: 'deg', raw: {a: '3', b: '4', c: '5'}},
  },
  notes: 'keep me',
};
const p = parseProject(JSON.stringify(v1));
assert.equal(FORMAT_VERSION, 3);
assert.equal(p.formatVersion, 3, 'v1 is upgraded step by step: v1 → v2 → v3');
assert.deepEqual(p.workspaces.functions.curves, [{expression: 'sin(x)', min: '', max: ''}]);
assert.equal(p.workspaces.functions.active, 0);
assert.deepEqual(p.workspaces.functions.intersections, {show: false, from: '-5', to: '5'});
// Everything else survives untouched.
assert.equal(p.workspaces.functions.operation, 'limit');
assert.equal(p.workspaces.functions.angle, 'deg');
assert.deepEqual(p.workspaces.functions.view, {cx: 1, cy: 2, span: 8});
assert.equal(p.revision, 3);
assert.equal(p.notes, 'keep me');
assert.ok(!('expression' in p.workspaces.functions));
// v2 → v3 adds the 3D graph with defaults and leaves 2D as it was.
assert.equal(p.workspaces.functions.mode, '2d');
assert.deepEqual(p.workspaces.functions.surface, {expression: 'sin(x)*cos(y)', range: '3'});
assert.deepEqual(p.workspaces.functions.camera, {yaw: -0.65, pitch: 0.55, zoom: 1});
// The upgraded project is valid v3 and round-trips.
assert.deepEqual(parseProject(serializeProject(p)), p);
// v2 rules: 1–6 curves, active must exist.
const bad = structuredClone(p);
bad.workspaces.functions.active = 3;
assert.throws(() => parseProject(JSON.stringify(bad)), /active/);
bad.workspaces.functions.active = 0;
bad.workspaces.functions.curves = Array(7).fill({expression: 'x', min: '', max: ''});
assert.throws(() => parseProject(JSON.stringify(bad)), /1–6 curves/);
// A v2 file (Tahap 1) opens as v3 without losing anything.
const v2 = structuredClone(p);
v2.formatVersion = 2;
for (const k of ['mode', 'surface', 'camera']) delete v2.workspaces.functions[k];
v2.workspaces.functions.curves = [{expression: 'x^2', min: '-1', max: '1'}, {expression: 'cos(x)', min: '', max: ''}];
v2.workspaces.functions.active = 1;
const p2 = parseProject(JSON.stringify(v2));
assert.equal(p2.formatVersion, 3);
assert.deepEqual(p2.workspaces.functions.curves, v2.workspaces.functions.curves);
assert.equal(p2.workspaces.functions.active, 1);
assert.equal(p2.workspaces.functions.mode, '2d');
// v3 rules for the 3D graph.
const bad3 = structuredClone(p2);
bad3.workspaces.functions.mode = '4d';
assert.throws(() => parseProject(JSON.stringify(bad3)), /functions\.mode/);
bad3.workspaces.functions.mode = '3d';
bad3.workspaces.functions.camera.zoom = 50;
assert.throws(() => parseProject(JSON.stringify(bad3)), /zoom/);
bad3.workspaces.functions.camera = {yaw: 0, pitch: 3, zoom: 1};
assert.throws(() => parseProject(JSON.stringify(bad3)), /pitch/);
bad3.workspaces.functions.camera = {yaw: 0, pitch: 0, zoom: 1};
bad3.workspaces.functions.surface.expression = 'x'.repeat(601);
assert.throws(() => parseProject(JSON.stringify(bad3)), /surface\.expression/);
// A v1 file with dangerous keys is still refused.
assert.throws(() => parseProject(JSON.stringify(v1).replace('"notes"', '"__proto__": {}, "notes"')), /Invalid project/);
// Unknown future versions are refused, not guessed.
assert.throws(() => parseProject(JSON.stringify({...p, formatVersion: 4})), /formatVersion/);
console.log('PASS: migration — v1 and v2 projects open as v3 (expression → f1, 3D defaults added), nothing else changes, v2/v3 limits enforced, future versions refused.');
