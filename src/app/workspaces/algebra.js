import {simplifyAlgebra} from '../../core/index.js';

/** Simplify an algebraic expression; returns steps and the conditions (≠ 0). */
export function runAlgebra(state) {
  try {
    const r = simplifyAlgebra(state.expression);
    return {ok: true, result: r.source, steps: r.steps, conditions: r.conditions, hasFunctions: r.hasFunctions};
  } catch (e) {
    return {ok: false, error: e.message};
  }
}
