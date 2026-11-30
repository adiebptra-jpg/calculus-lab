import {solveTriangle, trigCases, trigNumber} from '../../core/index.js';
import {fromCore} from '../i18n/index.js';

export const TRIANGLE_CASES = trigCases;

/** Solve a triangle; angles are returned in the chosen unit. */
export function runTrig(state) {
  try {
    const solutions = solveTriangle(state.caseId, state.raw, {angleUnit: state.angleUnit});
    return {
      ok: true,
      angleUnit: state.angleUnit,
      solutions: solutions.map((s) => ({
        triangle: {...s.triangle}, // numbers, for the diagram
        sides: {a: trigNumber(s.triangle.a), b: trigNumber(s.triangle.b), c: trigNumber(s.triangle.c)},
        angles: {A: trigNumber(s.triangle.A), B: trigNumber(s.triangle.B), C: trigNumber(s.triangle.C)},
        steps: s.steps.map((step) => ({title: step.title, latex: step.latex, note: step.note})),
      })),
    };
  } catch (e) {
    return {ok: false, error: fromCore(e)};
  }
}
