// Display formatting: engine LaTeX steps become readable text; long decimals are shortened.
import assert from 'node:assert/strict';
import {latexToText, roundNumbers, tidy, pretty, formatNumber} from '../../src/app/format.js';

assert.equal(tidy('x ^ 2 * y'), 'x^2·y');
assert.equal(roundNumbers('a ≈ 7.68177939, b = 10, -0.913245'), 'a ≈ 7.6818, b = 10, -0.9132');
assert.equal(roundNumbers('44.2712325', 2), '44.27');

const cases = [
  ['a^2=b^2+c^2-2bc\\cos A', 'a² = b² + c² − 2bc · cos A'],
  ['a=\\sqrt{7^2+10^2-2(7)(10)\\cos(50^\\circ)}\\approx 7.68177939', 'a = √(7² + 10² − 2(7)(10) · cos(50°)) ≈ 7.6818'],
  ['B=\\arccos\\left(\\frac{a^2+c^2-b^2}{2ac}\\right)\\approx 44.2712325^\\circ', 'B = arccos((a² + c² − b²)/(2ac)) ≈ 44.2712°'],
  ['C=180^\\circ-A-B\\approx 85.7287675^\\circ', 'C = 180° − A − B ≈ 85.7288°'],
  ['c=\\frac{a}{\\sin A}', 'c = a/(sin A)'],
  ['L=\\frac{1}{2}bc\\sin A', 'L = (1/2)bc · sin A'],
  ['x^{-1}+x^{10}', 'x⁻¹ + x¹⁰'],
  ['\\theta=\\pi', 'θ = π'],
];
for (const [latex, text] of cases) assert.equal(latexToText(latex), text, latex);
assert.equal(latexToText('x\\approx 1.23456789', 2), 'x ≈ 1.23');

assert.equal(pretty('(x^2 - 4)/(x - 2)'), '(x² − 4) / (x − 2)');
assert.equal(pretty('x^2 - 4 = (x - 2)(x + 2)'), 'x² − 4 = (x − 2)(x + 2)');
assert.equal(pretty('-9'), '−9');
assert.equal(pretty('det(A) = (-1)^0 * (2) * (-1) * (9/2) = -9'), 'det(A) = (−1)⁰·(2)·(−1)·(9/2) = −9');
assert.equal(pretty('x^(-1) + 3/2'), 'x⁻¹ + 3/2');
assert.equal(pretty('sqrt(x^2 + y^2)/(1 + x^2)'), 'sqrt(x² + y²) / (1 + x²)', 'the closing bracket of sqrt stays');
assert.equal(pretty('(x^2)'), '(x²)');
assert.equal(formatNumber(-0.99749498), '−0.9975');
assert.equal(formatNumber(2), '2');
assert.equal(formatNumber(3.0459e-8), '3.05 · 10⁻⁸');
assert.equal(formatNumber(-1.5e9), '−1.5 · 10⁹');
assert.equal(formatNumber(1e-15), '0');
console.log('PASS: format — tidy, pretty, numbers, rounded decimals, LaTeX steps as readable text.');
