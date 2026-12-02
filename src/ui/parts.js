// Small building blocks shared by the workspace views, matching the Figma
// components: result card (Trig/Result), step card (Trig/Step), segmented
// buttons and the formula keypad. No innerHTML: everything is built with el().
import {el, fill, t} from './context.js';

/** Curve and point names f1, P2 → f₁, P₂ (display only; projects keep plain names). */
export const subscript = (text) => String(text).replace(/\b([fP])(\d+)/g, (_, name, n) => name + [...n].map((d) => '₀₁₂₃₄₅₆₇₈₉'[d]).join(''));

/** One result: small label above a large value. */
export const resultCard = (label, value) =>
  el('div', {class: 'card'}, el('span', {class: 'card-label', textContent: label}), el('span', {class: 'card-value formula', textContent: value}));

/** One solution step: number, title, formula, optional note and extra nodes. */
export function stepCard(n, title, formula, note, ...extra) {
  return el('li', {class: 'step'},
    el('span', {class: 'step-number', textContent: String(n), 'aria-hidden': 'true'}),
    el('div', {class: 'step-body'},
      el('div', {class: 'step-title', textContent: title}),
      formula ? el('div', {class: 'step-math formula', textContent: formula}) : null,
      note ? el('p', {class: 'step-note', textContent: note}) : null,
      ...extra,
    ));
}

/**
 * Segmented buttons for every <select class="as-segments">. The select stays
 * the single source of truth (views keep reading and writing it); the buttons
 * only mirror it. Call again after the language or the value changes.
 */
export function refreshSegments(root = document) {
  for (const select of root.querySelectorAll('select.as-segments')) {
    let group = select.nextElementSibling;
    if (!group?.classList.contains('segments')) {
      group = el('div', {class: 'segments', role: 'group'});
      select.after(group);
      select.hidden = true;
    }
    if (select.getAttribute('aria-label')) group.setAttribute('aria-label', select.getAttribute('aria-label'));
    fill(group, ...[...select.options].map((option) => {
      const b = el('button', {type: 'button', textContent: option.textContent, 'aria-pressed': String(option.value === select.value)});
      b.addEventListener('click', () => {
        if (select.value === option.value) return;
        select.value = option.value;
        select.dispatchEvent(new Event('change', {bubbles: true}));
        refreshSegments(group.parentElement);
      });
      return b;
    }));
  }
}

// Formula keypad: [label, text to insert, caret steps back from the end].
const KEYS = [
  [['x', 'x'], ['y', 'y'], ['π', 'pi'], ['θ', 'theta'], ['α', 'alpha']],
  [['x²', '^2'], ['√', 'sqrt()', 1], ['( )', '()', 1], ['÷', '/'], ['^', '^']],
  [['sin', 'sin()', 1], ['cos', 'cos()', 1], ['tan', 'tan()', 1], ['ln', 'ln()', 1], ['log', 'log()', 1]],
  [['β', 'beta'], ['λ', 'lambda'], ['e', 'e'], ['|x|', 'abs()', 1], ['⌫', null]],
];
const GREEK = /^[α-ωπθ]$/;

/** Type `text` into an input at the caret, as if the user had typed it. */
function insert(input, text, back = 0) {
  const start = input.selectionStart ?? input.value.length, end = input.selectionEnd ?? start;
  if (text === null) {
    if (start === end && start > 0) input.setRangeText('', start - 1, end, 'end');
    else input.setRangeText('', start, end, 'end');
  } else {
    input.setRangeText(text, start, end, 'end');
    const at = input.selectionEnd - back;
    input.setSelectionRange(at, at);
  }
  input.dispatchEvent(new Event('input', {bubbles: true}));
}

/** Build the keypad inside `box`; keys write into `target()`. */
export function buildKeypad(box, target) {
  fill(box, ...KEYS.map((row) => el('div', {class: 'keypad-row'}, ...row.map(([label, text, back = 0]) => {
    const key = el('button', {type: 'button', class: GREEK.test(label) ? 'key greek' : 'key', textContent: label,
      'aria-label': text === null ? t('keypad.backspace') : t('keypad.insert', {text: label})});
    key.addEventListener('pointerdown', (e) => e.preventDefault()); // keep the caret in the input
    key.addEventListener('click', () => {
      const input = target();
      if (!input) return;
      input.focus();
      insert(input, text, back);
    });
    return key;
  }))));
}
