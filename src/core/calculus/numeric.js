// Numerical calculus: derivative at a point, definite integral, and limit
// estimates. Every result here is an approximation and must be labelled "≈"
// by the caller. Nothing in this file depends on mathjs or the DOM.

/**
 * Central-difference derivative with a smoothness check.
 * Returns NaN when the function is not differentiable at x (kink, jump, hole).
 */
export function derivative(f, x) {
  const h = 1e-5 * Math.max(1, Math.abs(x));
  const central = (f(x + h) - f(x - h)) / (2 * h);
  const fine = (f(x + h / 2) - f(x - h / 2)) / h;
  const left = (f(x) - f(x - h)) / h;
  const right = (f(x + h) - f(x)) / h;
  if (![central, fine, left, right].every(Number.isFinite)) return NaN;
  if (Math.abs(left - right) > 0.01 * (1 + Math.abs(fine))) return NaN;
  return Math.abs(central - fine) < 1e-3 * (1 + Math.abs(fine)) ? fine : NaN;
}

/**
 * Adaptive Simpson integration on a finite interval.
 * Throws (instead of guessing) when the integrand is undefined on a sample
 * point or the estimate does not converge. Improper integrals such as
 * ∫₀¹ 1/√x dx are therefore refused; see docs/ENGINE-LIMITS.md.
 */
export function integrate(f, a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw Error('Use finite bounds.');
  if (a === b) return 0;
  function simpson(n) {
    let sum = 0;
    for (let i = 0; i <= n; i++) {
      const v = f(a + ((b - a) * i) / n);
      if (!Number.isFinite(v)) throw Error('The integrand is undefined in this interval. Try other bounds.');
      sum += v * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2);
    }
    return (sum * (b - a)) / (3 * n);
  }
  let previous = simpson(256);
  for (let n = 512; n <= 8192; n *= 2) {
    const value = simpson(n);
    if (Math.abs(value - previous) < 1e-7 * (1 + Math.abs(value))) return value;
    previous = value;
  }
  throw Error('The integral did not converge reliably. Check discontinuities or narrow the bounds.');
}

// Results smaller than this are reported as 0 (e.g. x·sin(1/x) at 0).
export const LIMIT_ZERO_SNAP = 1e-6;
const STEPS = [1e-3, 1e-4, 1e-5, 1e-6];

/**
 * Sample f on one side of a and decide whether it settles or diverges.
 * Prototype fix (audit B4): the step no longer grows with |a|, so
 * 1/(x − 10⁶) at 10⁶ is detected; geometric growth such as 1/√x at 0⁺ is
 * recognised as ±∞ without needing values above 10⁵.
 */
function sampleSide(f, a, sign) {
  const scale = Math.max(1, Math.abs(a) * 1e-9);
  const values = STEPS.map((h) => f(a + sign * h * scale));
  if (!values.every(Number.isFinite)) return { ok: false, values };
  const [, v1, v2, v3] = values;
  if (Math.abs(v3 - v2) < 2e-4 * (1 + Math.abs(v3))) {
    const value = Math.abs(v3) < LIMIT_ZERO_SNAP ? 0 : v3;
    return { ok: true, value, values };
  }
  const sameSign = Math.sign(v1) === Math.sign(v2) && Math.sign(v2) === Math.sign(v3) && v3 !== 0;
  const growing = Math.abs(v2) > 2 * Math.abs(v1) && Math.abs(v3) > 2 * Math.abs(v2);
  if (sameSign && Math.abs(v3) > 100 && growing) return { ok: true, value: Math.sign(v3) * Infinity, values };
  return { ok: false, values };
}

/**
 * Numerical limit estimate at a finite point.
 * direction: 'both' | 'left' | 'right'.
 * Returns {ok, value, left, right}. A slowly diverging function such as
 * ln x at 0⁺ stays unresolved on purpose: sampling cannot separate it from a
 * slowly converging one.
 */
export function estimateLimit(f, a, direction = 'both') {
  if (!Number.isFinite(a)) throw Error('Use a finite approach point.');
  const left = sampleSide(f, a, -1);
  const right = sampleSide(f, a, 1);
  if (direction === 'left') return { left, right, ...left };
  if (direction === 'right') return { left, right, ...right };
  const agree =
    left.ok &&
    right.ok &&
    (left.value === right.value ||
      (Number.isFinite(left.value) &&
        Number.isFinite(right.value) &&
        Math.abs(left.value - right.value) < 5e-4 * (1 + Math.abs(left.value))));
  if (!agree) return { left, right, ok: false, value: undefined };
  const value = left.value === right.value ? left.value : (left.value + right.value) / 2;
  return { left, right, ok: true, value: Math.abs(value) < LIMIT_ZERO_SNAP ? 0 : value };
}
