// Controllers used by the UI. Needs the npm dependencies (mathjs, nerdamer).
import assert from 'node:assert/strict';
import {runFunctions, validateFunction, plotFunction, plotCurves, runIntersections, plotSurface, tidy} from '../../src/app/workspaces/functions.js';
import {runAlgebra, validateAlgebra} from '../../src/app/workspaces/algebra.js';
import {runMatrix, resizeMatrix} from '../../src/app/workspaces/matrix.js';
import {runTrig} from '../../src/app/workspaces/trig.js';
import {defaultWorkspaces} from '../../src/storage/schema.js';
import {createTranslator} from '../../src/app/i18n/index.js';

// Build a Functions state; `expression` fills f1, `curves` gives several.
const fn = ({expression, curves, ...patch}) => {
  const base = defaultWorkspaces().functions;
  return {
    ...base,
    ...patch,
    curves: curves ?? [{expression: expression ?? base.curves[0].expression, min: '', max: ''}],
    inputs: {...base.inputs, ...(patch.inputs ?? {})},
    intersections: {...base.intersections, ...(patch.intersections ?? {})},
  };
};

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

// Display fixes from the first test run.
assert.equal(tidy('e ^ x'), 'e^x');
r = runFunctions(fn({expression: 'x^3', operation: 'evaluate', inputs: {x: '1'}}));
assert.equal(r.lines[0].value, '1');
assert.equal(r.lines[0].details.length, 0); // no redundant "≈ 1"
r = runFunctions(fn({expression: 'e^x', operation: 'derivative', inputs: {x: '1'}}));
assert.ok(!/ \^ /.test(r.lines[0].value), r.lines[0].value);
assert.equal(r.lines[1].value, 'e');
assert.equal(r.lines[1].details.length, 1); // "≈ 2.718282" adds information

// Several curves: operations use the active one.
const two = fn({curves: [{expression: 'x^2', min: '', max: ''}, {expression: '2x', min: '', max: ''}], active: 1, operation: 'evaluate', inputs: {x: '3'}});
r = runFunctions(two);
assert.equal(r.lines[0].label, 'f2(3)');
assert.equal(r.lines[0].value, '6');
// Intersections of x² and 2x: (0, 0) and (2, 4).
let inter = runIntersections({...two, intersections: {show: true, from: '-5', to: '5'}});
assert.equal(inter.ok, true);
assert.deepEqual(inter.points.map((p) => [p.a, p.b, Math.round(p.x * 1e6) / 1e6, Math.round(p.y * 1e6) / 1e6]), [['f1', 'f2', 0, 0], ['f1', 'f2', 2, 4]]);
// Domains restrict curves: f2 only for x ≥ 1 leaves one intersection.
inter = runIntersections({...two, curves: [two.curves[0], {expression: '2x', min: '1', max: ''}], intersections: {show: true, from: '-5', to: '5'}});
assert.equal(inter.points.length, 1);
// Labels survive empty/invalid curves in between (f1 and f3 compared, f2 skipped).
inter = runIntersections({...two, curves: [{expression: 'x', min: '', max: ''}, {expression: 'sinn(x)', min: '', max: ''}, {expression: '1', min: '', max: ''}], active: 0, intersections: {show: true, from: '-5', to: '5'}});
assert.deepEqual(inter.points.map((p) => [p.a, p.b]), [['f1', 'f3']]);
assert.deepEqual(inter.skipped, ['f2']);
// Fewer than two valid curves → a clear message.
assert.equal(say(runIntersections(fn({expression: 'x', intersections: {show: true}})).error), 'Isi paling sedikit dua fungsi yang valid untuk mencari titik potong.');
// Graph: each curve drawable or explained.
const plotted = plotCurves({...two, curves: [two.curves[0], {expression: 't^2', min: '', max: ''}], active: 0});
assert.equal(typeof plotted.curves[0].f, 'function');
assert.equal(plotted.curves[1].f, null);
assert.ok(plotted.curves[1].reason);
// Triangles carry numbers for the drawing.
assert.equal(runTrig({caseId: 'sss', angleUnit: 'deg', raw: {a: '3', b: '4', c: '5'}}).solutions[0].triangle.C, 90);

// 3D graph: z = f(x, y) through the real engine.
const surf = (expression, range = '3', angle = 'rad') => plotSurface(fn({surface: {expression, range}, angle}));
let s3 = surf('sin(x)*cos(y)');
assert.equal(s3.ok, true);
assert.equal(s3.sample.valid, 41 * 41);
assert.ok(Math.abs(s3.sample.zMax - 1) < 0.05 && Math.abs(s3.sample.zMin + 1) < 0.05);
assert.equal(surf('z = x^2 + y^2').ok, true, 'z = … is accepted');
assert.equal(surf('x^2 + y^2', '2').sample.zMax, 8);
assert.equal(surf('x^2+y^2+z^2=9').error.key, 'fn3d.explicit', 'implicit surfaces are refused with a message');
assert.equal(surf('').error.key, 'fn3d.empty');
assert.equal(surf('x', '0').error.key, 'fn3d.rangeError');
assert.equal(surf('sqrt(-1 - x^2)').error.key, 'fn3d.nothing');
assert.ok(say(surf('sinn(x)').error).includes('sinn'), 'unknown functions are named');
assert.ok(surf('log(x*y)').sample.valid < 41 * 41, 'holes where the surface is undefined');
assert.ok(Math.abs(surf('sin(x)', '90', 'deg').sample.zMax - 1) < 1e-9, 'degrees are honoured');

console.log('PASS: workspace controllers — exact evaluate/limit/integral, unresolved oscillation, safe errors, algebra, matrices, triangles in both units, 3D surfaces.');
