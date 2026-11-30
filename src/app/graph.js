// Turns y = f(x) into screen-space polylines. Pure, so it can be tested
// without a canvas. Breaks the line at undefined points and at jumps
// (e.g. tan x or 1/x) instead of drawing false vertical connectors.

/** Visible world rectangle for a view {cx, cy, span} on a width×height canvas. */
export function viewBounds(view, width, height) {
  const halfX = view.span / 2;
  const halfY = (halfX * height) / width;
  return {xMin: view.cx - halfX, xMax: view.cx + halfX, yMin: view.cy - halfY, yMax: view.cy + halfY};
}

export function toScreen(b, width, height) {
  return {
    x: (x) => ((x - b.xMin) / (b.xMax - b.xMin)) * width,
    y: (y) => height - ((y - b.yMin) / (b.yMax - b.yMin)) * height,
  };
}

/** @returns {Array<Array<[number, number]>>} polylines in pixels */
export function samplePolylines(f, view, width, height, samples = Math.max(200, width * 2)) {
  const b = viewBounds(view, width, height);
  const s = toScreen(b, width, height);
  const range = b.yMax - b.yMin;
  const lines = [];
  let current = [];
  let previous = null;
  for (let i = 0; i <= samples; i++) {
    const x = b.xMin + ((b.xMax - b.xMin) * i) / samples;
    const y = f(x);
    const jump = previous !== null && Number.isFinite(y) && Math.abs(y - previous) > range * 2;
    if (!Number.isFinite(y) || jump) {
      if (current.length > 1) lines.push(current);
      current = [];
    }
    if (Number.isFinite(y)) current.push([s.x(x), s.y(y)]);
    previous = Number.isFinite(y) ? y : null;
  }
  if (current.length > 1) lines.push(current);
  return lines;
}

/** Grid line positions with a "nice" step (1, 2 or 5 × 10ⁿ). */
export function gridTicks(min, max, target = 10) {
  const raw = (max - min) / target;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * power).find((v) => v >= raw);
  const ticks = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return {step, ticks};
}
