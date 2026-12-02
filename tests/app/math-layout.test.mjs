// Formula display: typed maths becomes a layout tree (fractions, powers, roots),
// and half-typed or odd input never throws and never loses text.
import assert from 'node:assert/strict';
import {layoutMath, describeLayout} from '../../src/app/math-layout.js';

const show = (s) => describeLayout(layoutMath(s));
const cases = [
  ['(x^2 - 4)/(x - 2)', '[x^{2} − 4 / x − 2]'], // brackets dropped once stacked
  ['x^2/4 - 1', '[x^{2} / 4] − 1'],
  ['1/(1+1/x)', '[1 / 1 + [1 / x]]'],
  ['2x + 3', '2x + 3'],
  ['x(x+1)', 'x(x + 1)'],
  ['sin(x)', 'sin(x)'],
  ['asin(x)', 'arcsin(x)'],
  ['sqrt(x^2+1)', '√{x^{2} + 1}'],
  ['root(x,3)', 'root3{x}'],
  ['exp(x)', 'e^{x}'],
  ['log(x,2)', 'log_{2}(x)'],
  ['abs(x-1)', '|x − 1|'],
  ['theta + alpha*pi', 'θ + α·π'],
  ['3/2', '[3 / 2]'],
  ['x <= 2', 'x ≤ 2'],
  // While typing
  ['(x^2 - 4', '(x^{2} − 4'],
  ['x^', 'x^{}'],
  ['sin(', 'sin('], // the closing bracket appears once typed
  ['', ''],
];
for (const [input, expected] of cases) assert.equal(show(input), expected, input);

// Nothing typed is ever lost: unreadable parts stay visible as text.
assert.match(show('a=\\b'), /\\b/);
assert.ok(!show('a=\\b').startsWith('a =  a'), 'text is not repeated');
assert.match(show('x + * 2'), /x/);
for (const odd of [')))', '^^^', '((((', '1/', '/1', '|', 'x!', '2,5x', '∞', '#$%']) assert.doesNotThrow(() => layoutMath(odd), odd);
// Long input stays fast (no runaway recursion on a 600-character expression).
const long = Array.from({length: 120}, (_, k) => `x^${k % 5}`).join(' + ');
const t0 = Date.now();
layoutMath(long);
assert.ok(Date.now() - t0 < 200, 'layout of a 600-character expression is fast');

console.log('PASS: math layout — fractions, powers, roots, Greek, half-typed input, nothing lost.');
