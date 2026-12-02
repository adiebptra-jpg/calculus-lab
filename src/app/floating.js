// Geometry for the floating file menu (like iPhone AssistiveTouch): keep the
// button on screen, tell a drag from a tap, and snap to the nearest side.
// Pure functions, so they can be tested without a window.

export const DRAG_THRESHOLD = 6; // px moved before a press counts as a drag
export const EDGE_MARGIN = 12; // px gap kept between the button and the window edge

/** Keep a w×h box fully inside the viewport, `margin` px from every edge. */
export function clampPosition({x, y}, {width, height}, viewport, margin = EDGE_MARGIN) {
  const maxX = Math.max(margin, viewport.width - width - margin);
  const maxY = Math.max(margin, viewport.height - height - margin);
  return {x: Math.min(maxX, Math.max(margin, x)), y: Math.min(maxY, Math.max(margin, y))};
}

/** After a drag, glide to the left or right edge, whichever is nearer. */
export function snapToEdge(position, size, viewport, margin = EDGE_MARGIN) {
  const clamped = clampPosition(position, size, viewport, margin);
  const centre = clamped.x + size.width / 2;
  const x = centre < viewport.width / 2 ? margin : viewport.width - size.width - margin;
  return clampPosition({x, y: clamped.y}, size, viewport, margin);
}

/** True once the pointer has moved far enough to be a drag, not a tap. */
export function isDrag(start, current, threshold = DRAG_THRESHOLD) {
  return Math.hypot(current.x - start.x, current.y - start.y) >= threshold;
}

/** Saved positions are stored as fractions so they survive window resizing. */
export function toFraction({x, y}, viewport) {
  return {fx: viewport.width ? x / viewport.width : 0, fy: viewport.height ? y / viewport.height : 0};
}
export function fromFraction(saved, size, viewport, margin = EDGE_MARGIN) {
  const fx = Number(saved?.fx), fy = Number(saved?.fy);
  if (!Number.isFinite(fx) || !Number.isFinite(fy)) return snapToEdge({x: viewport.width, y: viewport.height * 0.66}, size, viewport, margin);
  return snapToEdge({x: fx * viewport.width, y: fy * viewport.height}, size, viewport, margin);
}

/** Open the menu towards the middle of the screen so it is never cut off. */
export function menuPlacement(button, menu, viewport, gap = 10) {
  const onLeft = button.x + button.width / 2 < viewport.width / 2;
  const x = onLeft ? button.x + button.width + gap : button.x - menu.width - gap;
  const y = button.y + menu.height > viewport.height - EDGE_MARGIN ? viewport.height - menu.height - EDGE_MARGIN : button.y;
  return clampPosition({x, y}, menu, viewport);
}
