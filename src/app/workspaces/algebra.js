import {simplifyAlgebra} from '../../core/index.js';
import {fromCore} from '../i18n/index.js';
import {tidy} from '../format.js';

/** Simplify an algebraic expression; returns steps and the conditions (≠ 0). */
export function runAlgebra(state) {
  try {
    const r = simplifyAlgebra(state.expression);
    return {
      ok: true,
      result: tidy(r.source),
      steps: r.steps.map((step) => ({title: step.title, source: tidy(step.source)})),
      conditions: r.conditions.map(tidy),
      hasFunctions: r.hasFunctions,
    };
  } catch (e) {
    return {ok: false, error: fromCore(e)};
  }
}

/** Live check while typing: null when fine or empty, otherwise the problem. */
export function validateAlgebra(state) {
  if (!state.expression.trim()) return null;
  const r = runAlgebra(state);
  return r.ok ? null : r.error;
}
