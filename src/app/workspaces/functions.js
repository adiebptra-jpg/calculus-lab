// Functions & Graphs controller: turns the saved workspace state into a
// result the UI can display. Pure: no DOM, no files. Every text it returns
// is a message (see ../i18n), so the UI can show it in either language.
//
// The workspace holds 1–6 curves (f1…f6). Operations (evaluate, derivative,
// …) apply to the active curve; intersections compare all valid curves.
import {
  parseInput, fmt, symbolicDerivative, antiderivative, derivative,
  integrate, exactResult, computeLimit, parseLimitPoint,
  parseDomain, restrictCurve, findIntersections,
} from '../../core/index.js';
import {msg, fromCore} from '../i18n/index.js';
import {parseRange, sampleSurface} from '../surface.js';

export const MAX_CURVES = 6;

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

import {tidy} from '../format.js';
export {tidy};

export const activeCurve = (state) => state.curves[state.active] ?? state.curves[0];

/** Explicit y = f(x) model for one expression; throws when it is not one. */
function readExpression(expression, angle) {
  const model = parseInput(expression, 2, angle);
  if (model.kind !== 'explicit') throw new InputError(msg('input.notFunctionOfX'));
  return model;
}

/** The active curve's model. */
export function readFunction(state) {
  return readExpression(activeCurve(state).expression, state.angle);
}

/** Domain-restricted curve for intersections and plotting. */
function readCurve(curve, angle) {
  const model = readExpression(curve.expression, angle);
  return restrictCurve(model, parseDomain({min: curve.min, max: curve.max}));
}

/** Live check of one curve: null when fine or still empty, otherwise the problem. */
export function validateCurve(state, index) {
  const curve = state.curves[index];
  if (!curve || !curve.expression.trim()) return null;
  try {
    readCurve(curve, state.angle);
    return null;
  } catch (e) {
    return toMessage(e);
  }
}

/** Live check of the active curve (kept for the single-input case). */
export const validateFunction = (state) => validateCurve(state, state.active);

/**
 * Everything the graph needs: one entry per curve with its function or the
 * reason it cannot be drawn. `reason` (top level) explains an empty graph.
 */
export function plotCurves(state) {
  const curves = state.curves.map((curve, index) => {
    if (!curve.expression.trim()) return {index, f: null, reason: null};
    try {
      return {index, f: readCurve(curve, state.angle).eval, reason: null};
    } catch (e) {
      return {index, f: null, reason: toMessage(e)};
    }
  });
  const active = curves[state.active] ?? curves[0];
  let reason = null;
  if (!activeCurve(state).expression.trim()) reason = msg('graph.empty');
  else if (active.reason) reason = msg('graph.cannotDraw', {reason: active.reason});
  return {curves, reason};
}

/** Single active function (used by tests and simple callers). */
export function plotFunction(state) {
  const {curves, reason} = plotCurves(state);
  const active = curves[state.active] ?? curves[0];
  return {f: active.f, reason};
}

/** @returns {Result} — the chosen operation on the active curve. */
export function runFunctions(state) {
  try {
    const name = `f${state.active + 1}`;
    const model = readFunction(state);
    const source = model.formula.source;
    const f = (x) => model.formula.eval(x);
    const {inputs, angle} = state;
    switch (state.operation) {
      case 'evaluate': {
        const x = number(inputs.x, 'x');
        const value = f(x);
        if (!Number.isFinite(value)) return {ok: false, error: msg('result.undefinedAt', {name, x: fmt(x)})};
        return {ok: true, lines: [line(`${name}(${fmt(x)})`, value, exactResult(source, {x, angle, expected: value}))]};
      }
      case 'derivative': {
        const lines = [];
        try {
          const d = symbolicDerivative(source, angle);
          lines.push({label: `${name}′(x)`, value: tidy(d.source), approximate: false, details: d.degreeConversion ? [msg('result.degreeFactor')] : []});
        } catch (e) {
          lines.push({label: `${name}′(x)`, value: msg('result.notAvailable'), approximate: false, details: [fromCore(e)]});
        }
        const x = number(inputs.x, 'x');
        const slope = derivative(f, x);
        if (!Number.isFinite(slope)) lines.push({label: `${name}′(${fmt(x)})`, value: msg('result.notDifferentiable'), approximate: false, details: []});
        else lines.push(line(`${name}′(${fmt(x)})`, slope, exactResult(source, {x, angle, operation: 'derivative', expected: slope})));
        return {ok: true, lines};
      }
      case 'antiderivative':
        return {ok: true, lines: [{label: `∫ ${name}(x) dx`, value: tidy(antiderivative(source, angle)), approximate: false, details: [msg('result.constantC')]}]};
      case 'integral': {
        const a = number(inputs.a, 'a');
        const b = number(inputs.b, 'b');
        const value = integrate(f, a, b);
        const exact = exactResult(source, {x: a, upper: b, angle, operation: 'integral', expected: value});
        return {ok: true, lines: [line(msg('result.integralLabel', {name, a: fmt(a), b: fmt(b)}), value, exact, msg('result.signedArea'))]};
      }
      case 'limit': {
        const point = parseLimitPoint(inputs.point);
        const r = computeLimit(source, point, {direction: inputs.direction, angle});
        const side = inputs.direction === 'left' ? '⁻' : inputs.direction === 'right' ? '⁺' : '';
        const label = `lim x→${inputs.point.trim()}${side} ${name}(x)`;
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
  const shown = tidy(exact);
  // "= 1" and "≈ 1" say the same thing: only add the decimal when it adds information.
  const approx = shown === fmt(value) ? [] : [msg('result.approx', {value: fmt(value)})];
  return {label, value: shown, approximate: false, details: [...approx, ...extra]};
}

/**
 * Intersections between every pair of valid curves inside [from, to].
 * Curves that are empty or invalid are skipped and listed in `skipped`.
 */
export function runIntersections(state) {
  try {
    const valid = [];
    const skipped = [];
    state.curves.forEach((curve, index) => {
      if (!curve.expression.trim()) return;
      try {
        valid.push({index, curve: readCurve(curve, state.angle)});
      } catch {
        skipped.push(index);
      }
    });
    if (valid.length < 2) return {ok: false, error: msg('fn.intersect.needTwo')};
    const from = number(state.intersections.from, msg('fn.intersect.from'));
    const to = number(state.intersections.to, msg('fn.intersect.to'));
    const r = findIntersections(valid.map((v) => v.curve), from, to);
    // findIntersections numbers curves by their position in `valid`; map back to f1…f6.
    const label = (k) => `f${valid[k].index + 1}`;
    return {
      ok: true,
      points: r.points.map((p, n) => ({n: n + 1, a: label(p.i), b: label(p.j), x: p.x, y: p.y, xText: fmt(p.x), yText: fmt(p.y)})),
      notes: r.notes.map((note) => fromCore(note.replace(/^f(\d+) \/ f(\d+)/, (_, i, j) => `${label(i - 1)} / ${label(j - 1)}`))),
      summary: msg(r.sampled ? 'fn.intersect.summarySampled' : 'fn.intersect.summaryPolynomial', {count: r.points.length + (r.truncated ? '+' : ''), from: fmt(from), to: fmt(to)}),
      skipped: skipped.map((i) => `f${i + 1}`),
    };
  } catch (e) {
    return {ok: false, error: toMessage(e)};
  }
}

/**
 * 3D graph: z = f(x, y) sampled over [−r, r]². The engine reads the surface
 * as a 3D input; only explicit surfaces are drawn (implicit ones such as
 * x² + y² + z² = 9 need a different method and are refused with a message).
 */
export function plotSurface(state) {
  const {expression, range} = state.surface;
  if (!expression.trim()) return {ok: false, error: msg('fn3d.empty')};
  const r = parseRange(range);
  if (r === null) return {ok: false, error: msg('fn3d.rangeError')};
  try {
    const model = parseInput(expression, 3, state.angle);
    if (model.kind !== 'explicit') return {ok: false, error: msg('fn3d.explicit')};
    const sample = sampleSurface((x, y) => model.formula.eval(x, y), r);
    if (!sample.valid) return {ok: false, error: msg('fn3d.nothing')};
    return {ok: true, sample};
  } catch (e) {
    return {ok: false, error: toMessage(e)};
  }
}
