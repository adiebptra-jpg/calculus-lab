import {calculateMatrix, matrixOperations} from '../../core/index.js';

export const MATRIX_OPERATIONS = matrixOperations;
export const NEEDS_B = ['add', 'subtract', 'multiply'];

/** Exact matrix operation with steps. */
export function runMatrix(state) {
  try {
    return {ok: true, ...calculateMatrix(state.operation, state.a, NEEDS_B.includes(state.operation) ? state.b : undefined)};
  } catch (e) {
    return {ok: false, error: e.message};
  }
}

/** Resize a matrix of strings, keeping existing cells. */
export function resizeMatrix(m, rows, cols) {
  rows = Math.min(8, Math.max(1, rows | 0));
  cols = Math.min(8, Math.max(1, cols | 0));
  return Array.from({length: rows}, (_, i) => Array.from({length: cols}, (_, j) => m[i]?.[j] ?? '0'));
}
