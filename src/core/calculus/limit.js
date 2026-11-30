// One limit entry point for every workspace (audit B4: the prototype's
// Functions workspace only sampled numerically, while Algebra could already
// give exact answers for rational expressions).
import {algebraLimit} from '../algebra/limit.js';
import {limitAtInfinity, limitValue} from './limit-infinity.js';
import {compileExpression, fmt} from '../expression/compile.js';
import {estimateLimit} from './numeric.js';

const TRIG = /\b(sin|cos|tan|asin|acos|atan)\s*\(/;

/**
 * Limit of an expression in x.
 * @param {string} source  expression in calculator syntax, variable x
 * @param {number} point   finite number, Infinity or -Infinity
 * @param {{direction?: 'both'|'left'|'right', angle?: 'rad'|'deg'}} options
 * @returns {{kind: 'exact'|'analytic'|'estimate'|'different'|'unresolved', value?: string, left?: string, right?: string, note?: string}}
 *   kind tells the UI how to label the answer: exact/analytic use "=",
 *   estimate uses "≈", different reports both one-sided values.
 */
export function computeLimit(source, point, {direction = 'both', angle = 'rad'} = {}) {
  if (!Number.isFinite(point)) {
    const r = limitAtInfinity(source, point, angle);
    return r.ok ? {kind: 'analytic', value: limitValue(r.value), note: r.note} : {kind: 'unresolved', note: r.note};
  }
  // Exact algebra assumes radian semantics; degree-mode trig goes numeric.
  if (!(angle === 'deg' && TRIG.test(source))) {
    try {
      const r = algebraLimit(source, 'x', point, direction);
      if (r.kind !== 'unresolved') return {kind: r.kind, value: r.value, left: r.left, right: r.right, note: r.note};
    } catch {
      /* fall through to plain numerical sampling */
    }
  }
  const f = compileExpression(source, angle).eval;
  const r = estimateLimit((x) => f(x), point, direction);
  if (r.ok) return {kind: 'estimate', value: limitValue(r.value), note: 'Numerical sampling suggests this value; it is not a proof.'};
  if (direction === 'both' && r.left.ok && r.right.ok)
    return {kind: 'different', left: limitValue(r.left.value), right: limitValue(r.right.value)};
  return {kind: 'unresolved', note: 'No limit could be established. The function may oscillate, diverge slowly, or leave its domain.'};
}
export {fmt};
