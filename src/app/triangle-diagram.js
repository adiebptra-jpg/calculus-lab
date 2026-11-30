// Draws a solved triangle to scale inside an SVG viewBox. Pure geometry:
// returns coordinates and label positions; the UI turns them into SVG.
// Convention: side a is opposite vertex A, b opposite B, c opposite C.

const RAD = Math.PI / 180;

/**
 * @param {{a:number,b:number,c:number,A:number,B:number,C:number}} t  sides and angles
 * @param {'deg'|'rad'} angleUnit  unit of A, B, C
 * @param {{width:number,height:number,padding:number}} box
 */
export function triangleDiagram(t, angleUnit = 'deg', box = {width: 640, height: 400, padding: 56}) {
  const toRad = angleUnit === 'rad' ? 1 : RAD;
  const B = t.B * toRad;
  // Place B at the origin, C along the x-axis, A above: |BC| = a, |BA| = c.
  const raw = {B: [0, 0], C: [t.a, 0], A: [t.c * Math.cos(B), t.c * Math.sin(B)]};
  const xs = Object.values(raw).map((p) => p[0]);
  const ys = Object.values(raw).map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const spanX = maxX - minX || 1, spanY = maxY - minY || 1;
  const scale = Math.min((box.width - 2 * box.padding) / spanX, (box.height - 2 * box.padding) / spanY);
  // Centre the drawing; SVG y grows downwards.
  const offX = (box.width - spanX * scale) / 2, offY = (box.height - spanY * scale) / 2;
  const P = (p) => [offX + (p[0] - minX) * scale, box.height - offY - (p[1] - minY) * scale];
  const v = {A: P(raw.A), B: P(raw.B), C: P(raw.C)};
  const centroid = [(v.A[0] + v.B[0] + v.C[0]) / 3, (v.A[1] + v.B[1] + v.C[1]) / 3];

  const away = (point, from, distance) => {
    const dx = point[0] - from[0], dy = point[1] - from[1], len = Math.hypot(dx, dy) || 1;
    return [point[0] + (dx / len) * distance, point[1] + (dy / len) * distance];
  };
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

  // Side labels sit just outside each edge; vertex labels just outside each corner.
  const sides = {
    a: {from: v.B, to: v.C, label: away(mid(v.B, v.C), centroid, 22)},
    b: {from: v.A, to: v.C, label: away(mid(v.A, v.C), centroid, 22)},
    c: {from: v.A, to: v.B, label: away(mid(v.A, v.B), centroid, 22)},
  };
  const angleValue = {A: t.A, B: t.B, C: t.C};
  const neighbours = {A: ['B', 'C'], B: ['A', 'C'], C: ['A', 'B']};
  const vertices = {};
  for (const k of ['A', 'B', 'C']) {
    const [p, q] = neighbours[k].map((n) => v[n]);
    const right = Math.abs(angleValue[k] * toRad - Math.PI / 2) < 1e-9;
    vertices[k] = {
      at: v[k],
      label: away(v[k], centroid, 20),
      valueLabel: towards(v[k], centroid, 42),
      arc: right ? rightMark(v[k], p, q, 16) : arc(v[k], p, q, 24),
      right,
    };
  }
  return {vertices, sides, outline: [v.A, v.B, v.C]};

  function towards(point, target, distance) {
    return away(point, [2 * point[0] - target[0], 2 * point[1] - target[1]], distance);
  }
}

/** SVG path for an angle arc of radius r at vertex `at` between rays to p and q. */
function arc(at, p, q, r) {
  const a1 = Math.atan2(p[1] - at[1], p[0] - at[0]);
  const a2 = Math.atan2(q[1] - at[1], q[0] - at[0]);
  let delta = a2 - a1;
  while (delta <= -Math.PI) delta += 2 * Math.PI;
  while (delta > Math.PI) delta -= 2 * Math.PI;
  const start = [at[0] + r * Math.cos(a1), at[1] + r * Math.sin(a1)];
  const end = [at[0] + r * Math.cos(a1 + delta), at[1] + r * Math.sin(a1 + delta)];
  return `M ${f(start[0])} ${f(start[1])} A ${r} ${r} 0 0 ${delta > 0 ? 1 : 0} ${f(end[0])} ${f(end[1])}`;
}

/** Small square marking a right angle. */
function rightMark(at, p, q, size) {
  const unit = (to) => {
    const dx = to[0] - at[0], dy = to[1] - at[1], len = Math.hypot(dx, dy) || 1;
    return [(dx / len) * size, (dy / len) * size];
  };
  const u = unit(p), w = unit(q);
  return `M ${f(at[0] + u[0])} ${f(at[1] + u[1])} L ${f(at[0] + u[0] + w[0])} ${f(at[1] + u[1] + w[1])} L ${f(at[0] + w[0])} ${f(at[1] + w[1])}`;
}

const f = (n) => Number(n.toFixed(2));

/** Slider range for a known value: sides scale with the value, angles stay inside the triangle's limits. */
export function sliderRange(field, value, {angleUnit = 'deg', rightTriangle = false} = {}) {
  const isAngle = field === field.toUpperCase();
  if (isAngle) {
    const maxDeg = rightTriangle ? 89.9 : 179.9;
    return angleUnit === 'rad'
      ? {min: 0.01, max: Number((maxDeg * RAD).toFixed(4)), step: 0.001}
      : {min: 0.1, max: maxDeg, step: 0.1};
  }
  const v = Number.isFinite(value) && value > 0 ? value : 1;
  return {min: Number(Math.min(0.01, v / 10).toPrecision(3)), max: Math.max(20, Math.ceil(v * 2)), step: 0.01};
}
