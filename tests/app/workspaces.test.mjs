// Controllers used by the UI. Needs the npm dependencies (mathjs, nerdamer).
import assert from 'node:assert/strict';
import {runFunctions, validateFunction, plotFunction} from '../../src/app/workspaces/functions.js';
import {runAlgebra, validateAlgebra} from '../../src/app/workspaces/algebra.js';
import {runMatrix, resizeMatrix} from '../../src/app/workspaces/matrix.js';
import {runTrig} from '../../src/app/workspaces/trig.js';
import {defaultWorkspaces} from '../../src/storage/schema.js';
import {createTranslator} from '../../src/app/i18n/index.js';

const fn = (patch) => ({...defaultWorkspaces().functions, ...patch, inputs: {...defaultWorkspaces().functions.inputs, ...(patch.inputs ?? {})}});

// Evaluate gives an exact value when one exists.
let r = runFunctions(fn({expression: 'x^2 - 4', operation: 'evaluate', inputs: {x: '3'}}));
assert.equal(r.ok, true);
assert.equal(r.lines[0].approximate, false);
assert.equal(r.lines[0].value, '5');

// Limit: rational function now exact in Functions (audit B4), not "≈ 4".
r = runFunctions(fn({expression: '(x^2 - 4)/(x - 2)', operation: 'limit', inputs: {point: '2', direction: 'both'}}));
assert.equal(r.ok, true);
assert.equal(r.lines[0].value, '4');
assert.equal(r.lines[0].approximate, false);

// Limit at infinity is analytic.
r = runFunctions(fn({expression: '(2x^2+3)/(x^2-1)', operation: 'limit', inputs: {point: '∞'}}));
assert.equal(r.lines[0].value, '2');

// Oscillation stays unresolved.
r = runFunctions(fn({expression: 'sin(1/x)', operation: 'limit', inputs: {point: '0'}}));
assert.equal(r.lines[0].value.key, 'result.unresolved');

// Integral with exact form.
r = runFunctions(fn({expression: 'x^2', operation: 'integral', inputs: {a: '0', b: '3'}}));
assert.equal(r.lines[0].value, '9');

// Derivative.
r = runFunctions(fn({expression: 'x^3', operation: 'derivative', inputs: {x: '2'}}));
assert.equal(r.ok, true);
assert.equal(r.lines[1].value, '12');

// Bad input is an error message, never an exception.
r = runFunctions(fn({expression: 'import("fs")', operation: 'evaluate'}));
assert.equal(r.ok, false);

// Algebra.
const a = runAlgebra({expression: '(x^2 - 4)/(x - 2)'});
assert.equal(a.ok, true);
// Term order is the engine's choice (mathjs 15 gives "2+x"); check the value instead.
assert.ok(['x+2', '2+x'].includes(a.result.replace(/\s/g, '')), `unexpected simplification: ${a.result}`);
assert.ok(a.conditions.length > 0);

// Matrix.
const m = runMatrix({operation: 'determinant', a: [['1', '2'], ['3', '4']], b: [['0']]});
assert.equal(m.scalar, '-2');
assert.equal(runMatrix({operation: 'inverse', a: [['1', '2'], ['2', '4']], b: [['0']]}).singular, true);
assert.deepEqual(resizeMatrix([['1']], 2, 2), [['1', '0'], ['0', '0']]);

// Triangles in both units.
const t = runTrig({caseId: 'sss', angleUnit: 'deg', raw: {a: '3', b: '4', c: '5'}});
assert.equal(t.solutions[0].angles.C, '90');
const tr = runTrig({caseId: 'sss', angleUnit: 'rad', raw: {a: '3', b: '4', c: '5'}});
assert.ok(Math.abs(Number(tr.solutions[0].angles.C) - Math.PI / 2) < 1e-8);

// Messages are translatable descriptors, never bare English.
const say = createTranslator('id').t;
r = runFunctions(fn({expression: 'sinn(x)', operation: 'evaluate'}));
assert.match(say(r.error), /Fungsi “sinn” tidak dikenal/);
r = runFunctions(fn({expression: 'x^2', operation: 'evaluate', inputs: {x: ''}}));
assert.equal(say(r.error), 'Masukkan angka untuk x.');
// Live checks: empty is fine, broken is reported.
assert.equal(validateFunction(fn({expression: ''})), null);
assert.equal(validateFunction(fn({expression: 'x^2 - 4'})), null);
assert.match(say(validateFunction(fn({expression: 'x^2 +'}))), /belum selesai|belum benar|tanpa angka/);
assert.equal(validateAlgebra({expression: '(x^2-4)/(x-2)'}), null);
assert.ok(validateAlgebra({expression: 'x ='}));
// Graph explains itself.
assert.equal(plotFunction(fn({expression: ''})).reason.key, 'graph.empty');
assert.equal(plotFunction(fn({expression: 't^2'})).reason.key, 'graph.cannotDraw');
assert.equal(typeof plotFunction(fn({expression: 'x^2'})).f, 'function');
// Matrix title/note are translatable.
assert.equal(say(runMatrix({operation: 'inverse', a: [['1', '2'], ['2', '4']], b: [['0']]}).title), 'Tidak ada invers');

console.log('PASS: workspace controllers — exact evaluate/limit/integral, unresolved oscillation, safe errors, algebra, matrices, triangles in both units.');
