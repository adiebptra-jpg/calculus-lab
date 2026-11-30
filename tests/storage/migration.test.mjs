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
assert.equal(FORMAT_VERSION, 2);
assert.equal(p.formatVersion, 2);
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
// The upgraded project is valid v2 and round-trips.
assert.deepEqual(parseProject(serializeProject(p)), p);
// v2 rules: 1–6 curves, active must exist.
const bad = structuredClone(p);
bad.workspaces.functions.active = 3;
assert.throws(() => parseProject(JSON.stringify(bad)), /active/);
bad.workspaces.functions.active = 0;
bad.workspaces.functions.curves = Array(7).fill({expression: 'x', min: '', max: ''});
assert.throws(() => parseProject(JSON.stringify(bad)), /1–6 curves/);
// A v1 file with dangerous keys is still refused.
assert.throws(() => parseProject(JSON.stringify(v1).replace('"notes"', '"__proto__": {}, "notes"')), /Invalid project/);
// Unknown future versions are refused, not guessed.
assert.throws(() => parseProject(JSON.stringify({...p, formatVersion: 3})), /formatVersion/);
console.log('PASS: migration — v1 projects open as v2 (expression → f1), nothing else changes, v2 limits enforced, future versions refused.');
