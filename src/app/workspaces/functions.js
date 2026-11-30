// Functions & Graphs controller: turns the saved workspace state into a
// result the UI can display. Pure: no DOM, no files.
import {
  parseInput, compileExpression, fmt, symbolicDerivative, antiderivative, derivative,
  integrate, exactResult, computeLimit, parseLimitPoint,
} from '../../core/index.js';

/**
 * @typedef {{label: string, value: string, approximate: boolean, detail?: string}} Line
 * @typedef {{ok: true, lines: Line[]} | {ok: false, error: string}} Result
 */

function number(text, name) {
  const v = Number(String(text).trim().replace('−', '-'));
  if (String(text).trim() === '' || !Number.isFinite(v)) throw Error(`Enter a number for ${name}.`);
  return v;
}

/** Explicit y = f(x) model, or an error message. */
export function readFunction(state) {
  const model = parseInput(state.expression, 2, state.angle);
  if (model.kind !== 'explicit') throw Error('Enter a function of x, such as x^2 - 4.');
  return model;
}

/** @returns {Result} */
export function runFunctions(state) {
  try {
    const model = readFunction(state);
    const source = model.formula.source;
    const f = (x) => model.formula.eval(x);
    const {inputs, angle} = state;
    switch (state.operation) {
      case 'evaluate': {
        const x = number(inputs.x, 'x');
        const value = f(x);
        if (!Number.isFinite(value)) return {ok: false, error: `f(${fmt(x)}) is undefined.`};
        const exact = exactResult(source, {x, angle, expected: value});
        return {ok: true, lines: [line(`f(${fmt(x)})`, value, exact)]};
      }
      case 'derivative': {
        const lines = [];
        try {
          const d = symbolicDerivative(source, angle);
          lines.push({label: "f′(x)", value: d.source, approximate: false, detail: d.degreeConversion ? 'Includes the degree-to-radian factor.' : undefined});
        } catch (e) {
          lines.push({label: "f′(x)", value: 'not available', approximate: false, detail: e.message});
        }
        const x = number(inputs.x, 'x');
        const slope = derivative(f, x);
        if (!Number.isFinite(slope)) lines.push({label: `f′(${fmt(x)})`, value: 'not differentiable here', approximate: false});
        else lines.push(line(`f′(${fmt(x)})`, slope, exactResult(source, {x, angle, operation: 'derivative', expected: slope})));
        return {ok: true, lines};
      }
      case 'antiderivative':
        return {ok: true, lines: [{label: '∫ f(x) dx', value: antiderivative(source, angle), approximate: false, detail: 'C is an arbitrary constant.'}]};
      case 'integral': {
        const a = number(inputs.a, 'a'), b = number(inputs.b, 'b');
        const value = integrate(f, a, b);
        const exact = exactResult(source, {x: a, upper: b, angle, operation: 'integral', expected: value});
        return {ok: true, lines: [line(`∫ from ${fmt(a)} to ${fmt(b)}`, value, exact, 'Signed area: parts below the x-axis count as negative.')]};
      }
      case 'limit': {
        const point = parseLimitPoint(inputs.point);
        const r = computeLimit(source, point, {direction: inputs.direction, angle});
        const label = `lim x→${inputs.point.trim()}${inputs.direction === 'left' ? '⁻' : inputs.direction === 'right' ? '⁺' : ''}`;
        if (r.kind === 'different') return {ok: true, lines: [{label, value: 'does not exist', approximate: false, detail: `Left ≈ ${r.left}, right ≈ ${r.right}.`}]};
        if (r.kind === 'unresolved') return {ok: true, lines: [{label, value: 'unresolved', approximate: false, detail: r.note}]};
        return {ok: true, lines: [{label, value: r.value, approximate: r.kind === 'estimate', detail: r.note}]};
      }
      default:
        return {ok: false, error: 'Choose an operation.'};
    }
  } catch (e) {
    return {ok: false, error: e.message};
  }
}

function line(label, value, exact, detail) {
  return exact
    ? {label, value: exact, approximate: false, detail: `≈ ${fmt(value)}${detail ? '. ' + detail : ''}`}
    : {label, value: fmt(value), approximate: true, detail};
}

/** Compile once for plotting; returns null when the expression is not plottable. */
export function plotFunction(state) {
  try {
    return readFunction(state).formula.eval;
  } catch {
    return null;
  }
}
export {compileExpression};
