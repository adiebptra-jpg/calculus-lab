// Draws a layout tree from src/app/math-layout.js as nested spans (styled in
// styles.css: .m-frac, .m-sup, .m-sqrt…). No innerHTML: text goes in with
// textContent. The picture is for the eyes; the input keeps the real text.
import {el} from './context.js';
import {layoutMath, describeLayout} from '../app/math-layout.js';

const span = (cls, ...children) => el('span', {class: cls}, ...children);
const hasFraction = (n) => n.t === 'frac' || (n.c && (Array.isArray(n.c) ? n.c.some(hasFraction) : hasFraction(n.c)));

function draw(n) {
  switch (n.t) {
    case 'row': return span('m-row', ...n.c.map(draw));
    case 'text':
      if (n.k === 'raw' && !n.v) return span('m-slot'); // an empty place while typing: x^▢
      return el('span', {class: `m-${n.k}`, textContent: n.v});
    case 'frac': return span('m-frac', span('m-n', draw(n.n)), span('m-d', draw(n.d)));
    case 'sup': return span('m-sup', draw(n.b), span('m-e', draw(n.e)));
    case 'sub': return span('m-sub', draw(n.b), span('m-s', draw(n.s)));
    case 'sqrt': return span('m-sqrt', n.i ? span('m-index', draw(n.i)) : null, el('span', {class: 'm-radical', textContent: '√'}), span('m-radicand', draw(n.c)));
    case 'group': {
      const g = span(`m-group${hasFraction(n.c) ? ' tall' : ''}`, el('span', {class: 'm-paren', textContent: n.open}), draw(n.c));
      if (n.close) g.append(el('span', {class: 'm-paren', textContent: n.close}));
      return g;
    }
    default: return span('m-row');
  }
}

/** A <span class="math"> showing `source` as typeset maths. */
export function renderMath(source, extraClass = '') {
  const tree = layoutMath(source);
  const box = span(`math ${extraClass}`.trim(), draw(tree));
  box.setAttribute('aria-label', describeLayout(tree).replace(/[[\]{}]/g, ' ').replace(/\s+/g, ' ').trim());
  return box;
}

/** Shrink the font until the whole formula fits (not below 12 px; then it scrolls sideways). */
function fitWidth(preview) {
  preview.style.fontSize = '';
  const formula = preview.firstElementChild;
  if (!formula || !preview.clientWidth) return;
  const style = getComputedStyle(preview);
  const room = preview.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  if (formula.offsetWidth > room) preview.style.fontSize = `${Math.max(12, (parseFloat(style.fontSize) * room) / formula.offsetWidth)}px`;
}

/**
 * Shrink every formula inside `container` until it fits the container's inner
 * width (never below 12 px). The size in styles.css stays the starting size,
 * so short results keep their large look and long ones are no longer cut off.
 */
export function fitFormulas(container) {
  const style = getComputedStyle(container);
  const room = container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  if (room <= 0) return; // hidden tab: refitted by keepFitted when it shows
  for (const formula of container.querySelectorAll('.math')) {
    formula.style.fontSize = '';
    const width = formula.offsetWidth;
    if (width > room) formula.style.fontSize = `${Math.max(12, (parseFloat(getComputedStyle(formula).fontSize) * room) / width)}px`;
  }
}

/** Refit the formulas in `container` whenever its width changes (window resized, tab shown). */
export function keepFitted(container) {
  let width = 0;
  new ResizeObserver(() => {
    if (container.clientWidth === width) return;
    width = container.clientWidth;
    fitFormulas(container);
  }).observe(container);
}

/** Keep `preview` showing what is typed in `input` (live, while typing). */
export function bindPreview(input, preview) {
  const update = () => {
    preview.replaceChildren(input.value.trim() ? renderMath(input.value) : '');
    fitWidth(preview);
  };
  input.addEventListener('input', update);
  // Refit when the panel width changes (not on height changes caused by the fit itself).
  let width = 0;
  new ResizeObserver(() => {
    if (preview.clientWidth === width) return;
    width = preview.clientWidth;
    fitWidth(preview);
  }).observe(preview);
  update();
  return update;
}
