// Functions & Graphs controller: turns the saved workspace state into a
// result the UI can display. Pure: no DOM, no files. Every text it returns
// is a message (see ../i18n), so the UI can show it in either language.
import {
  parseInput, fmt, symbolicDerivative, antiderivative, derivative,
  integrate, exactResult, computeLimit, parseLimitPoint,
} from '../../core/index.js';
import {msg, fromCore} from '../i18n/index.js';

/**
 * @typedef {{key: string, params?: object} | {core: string}} Message
 * @typedef {{label: Message|string, value: string|Message, approximate: boolean, details: Message[]}} Line
 * @typedef {{ok: true, lines: Line[]} | {ok: false, error: Message}} Result
 */

/** An error that already carries a translatable message. */
class InputError extends Error {
  constructor(message) {
    super(message.key);
    this.message_ = message;
  }
}
const toMessage = (e) => (e instanceof InputError ? e.message_ : fromCore(e));

function number(text, name) {
  const v = Number(String(text).trim().replace('−', '-'));
  if (String(text).trim() === '' || !Number.isFinite(v)) throw new InputError(msg('input.number', {name}));
  return v;
}

/** Explicit y = f(x) model; throws when the expression is not one. */
export function readFunction(state) {
  const model = parseInput(state.expression, 2, state.angle);
  if (model.kind !== 'explicit') throw new InputError(msg('input.notFunctionOfX'));
  return model;
}

/** Live check while typing: null when fine or still empty, otherwise the problem. */
export function validateFunction(state) {
  if (!state.expression.trim()) return null;
  try {
    readFunction(state);
    return null;
  } catch (e) {
    return toMessage(e);
  }
}

/** For the graph: the function to plot, or the reason it cannot be drawn. */
export function plotFunction(state) {
  if (!state.expression.trim()) return {f: null, reason: msg('graph.empty')};
  try {
    return {f: readFunction(state).formula.eval, reason: null};
  } catch (e) {
    return {f: null, reason: msg('graph.cannotDraw', {reason: toMessage(e)})};
  }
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
        if (!Number.isFinite(value)) return {ok: false, error: msg('result.undefinedAt', {x: fmt(x)})};
        return {ok: true, lines: [line(`f(${fmt(x)})`, value, exactResult(source, {x, angle, expected: value}))]};
      }
      case 'derivative': {
        const lines = [];
        try {
          const d = symbolicDerivative(source, angle);
          lines.push({label: 'f′(x)', value: d.source, approximate: false, details: d.degreeConversion ? [msg('result.degreeFactor')] : []});
        } catch (e) {
          lines.push({label: 'f′(x)', value: msg('result.notAvailable'), approximate: false, details: [fromCore(e)]});
        }
        const x = number(inputs.x, 'x');
        const slope = derivative(f, x);
        if (!Number.isFinite(slope)) lines.push({label: `f′(${fmt(x)})`, value: msg('result.notDifferentiable'), approximate: false, details: []});
        else lines.push(line(`f′(${fmt(x)})`, slope, exactResult(source, {x, angle, operation: 'derivative', expected: slope})));
        return {ok: true, lines};
      }
      case 'antiderivative':
        return {ok: true, lines: [{label: '∫ f(x) dx', value: antiderivative(source, angle), approximate: false, details: [msg('result.constantC')]}]};
      case 'integral': {
        const a = number(inputs.a, 'a');
        const b = number(inputs.b, 'b');
        const value = integrate(f, a, b);
        const exact = exactResult(source, {x: a, upper: b, angle, operation: 'integral', expected: value});
        return {ok: true, lines: [line(msg('result.integralLabel', {a: fmt(a), b: fmt(b)}), value, exact, msg('result.signedArea'))]};
      }
      case 'limit': {
        const point = parseLimitPoint(inputs.point);
        const r = computeLimit(source, point, {direction: inputs.direction, angle});
        const side = inputs.direction === 'left' ? '⁻' : inputs.direction === 'right' ? '⁺' : '';
        const label = `lim x→${inputs.point.trim()}${side}`;
        if (r.kind === 'different') return {ok: true, lines: [{label, value: msg('result.doesNotExist'), approximate: false, details: [msg('result.leftRight', {left: r.left, right: r.right})]}]};
        if (r.kind === 'unresolved') return {ok: true, lines: [{label, value: msg('result.unresolved'), approximate: false, details: r.note ? [fromCore(r.note)] : []}]};
        return {ok: true, lines: [{label, value: r.value, approximate: r.kind === 'estimate', details: r.note ? [fromCore(r.note)] : []}]};
      }
      default:
        return {ok: false, error: msg('input.chooseOperation')};
    }
  } catch (e) {
    return {ok: false, error: toMessage(e)};
  }
}

function line(label, value, exact, detail) {
  const extra = detail ? [detail] : [];
  if (!exact) return {label, value: fmt(value), approximate: true, details: extra};
  return {label, value: exact, approximate: false, details: [msg('result.approx', {value: fmt(value)}), ...extra]};
}
