import {calculateMatrix} from '../../core/index.js';
import {fromCore} from '../i18n/index.js';

export const MATRIX_OPERATIONS = ['add', 'subtract', 'multiply', 'transpose', 'determinant', 'inverse', 'ref', 'rref'];
export const NEEDS_B = ['add', 'subtract', 'multiply'];

/** Exact matrix operation with steps. Title and note become messages. */
export function runMatrix(state) {
  try {
    const r = calculateMatrix(state.operation, state.a, NEEDS_B.includes(state.operation) ? state.b : undefined);
    return {...r, ok: true, title: fromCore(r.title), note: fromCore(r.note)};
  } catch (e) {
    return {ok: false, error: fromCore(e)};
  }
}

/** Resize a matrix of strings, keeping existing cells. */
export function resizeMatrix(m, rows, cols) {
  rows = Math.min(8, Math.max(1, rows | 0));
  cols = Math.min(8, Math.max(1, cols | 0));
  return Array.from({length: rows}, (_, i) => Array.from({length: cols}, (_, j) => m[i]?.[j] ?? '0'));
}
