// Display formatting for engine output. mathjs writes "x ^ 2 / (5 * x ^ 2)";
// people write "x^2 / (5·x^2)". Only spacing and the × sign change, never
// the maths.
export function tidy(source) {
  return String(source)
    .replace(/\s*\^\s*/g, '^')
    .replace(/\s*\*\s*/g, '·');
}

/** Round every decimal number in a text to at most `digits` decimals ("7.68177939" → "7.6818"). */
export function roundNumbers(text, digits = 4) {
  return String(text).replace(/(\d+\.\d+)/g, (n) => String(Number(Number(n).toFixed(digits))));
}

const SUPERSCRIPT = {0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻', '−': '⁻', n: 'ⁿ'};
const SYMBOLS = {
  approx: ' ≈ ', cdot: '·', times: ' × ', div: ' ÷ ', pm: '±', le: ' ≤ ', ge: ' ≥ ', ne: ' ≠ ', infty: '∞',
  circ: '°', pi: 'π', theta: 'θ', alpha: 'α', beta: 'β', gamma: 'γ', lambda: 'λ', quad: '  ', ',': ' ', ';': ' ', '!': '',
};
const FUNCTIONS = ['arcsin', 'arccos', 'arctan', 'sin', 'cos', 'tan', 'ln', 'log', 'exp'];

/**
 * Engine steps are written in LaTeX ("a=\sqrt{b^2+c^2}\approx 7.68177939").
 * This turns them into readable text for the steps panel
 * ("a = √(b² + c²) ≈ 7.6818"). Display only: the maths does not change.
 */
export function latexToText(latex, digits = 4) {
  const src = String(latex);
  let i = 0;
  const group = () => {
    // {…} → its converted contents; a single token otherwise.
    while (src[i] === ' ') i++;
    if (src[i] !== '{') return src[i++] ?? '';
    i++;
    const start = i;
    for (let depth = 1; i < src.length && depth; i++) depth += src[i] === '{' ? 1 : src[i] === '}' ? -1 : 0;
    return latexToText(src.slice(start, i - 1), digits);
  };
  // Parentheses only where they change the reading: "a", "10", "x²" stay bare.
  const wrap = (s) => (/^(?:[a-zA-Zα-ωπθ][²³]?|\d+(?:\.\d+)?)$/.test(s) ? s : `(${s})`);
  let out = '';
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      const name = /^[a-zA-Z]+|^./.exec(src.slice(i + 1))[0];
      i += 1 + name.length;
      if (name === 'frac') {
        const a = group(), b = group(), frac = `${wrap(a)}/${wrap(b)}`;
        out += /^\s*(?:[\w(]|\\(?:sqrt|frac|arcsin|arccos|arctan|sin|cos|tan|ln|log|exp|pi|theta)\b)/.test(src.slice(i)) ? `(${frac})` : frac; // "½bc" reads as (1/2)bc, not 1/(2bc)
      }
      else if (name === 'sqrt') out += `√${wrap(group())}`;
      else if (name === 'left' || name === 'right') { if (src[i] === '\\') i++; out += src[i++] === '.' ? '' : src[i - 1]; }
      else if (name === 'text' || name === 'mathrm' || name === 'operatorname') out += group();
      else if (FUNCTIONS.includes(name)) out += `${/[\w)²³°]$/.test(out) ? ' · ' : ''}${name} `;
      else out += SYMBOLS[name] ?? name;
    } else if (ch === '^') {
      i++;
      const power = src[i] === '\\' && src.startsWith('\\circ', i) ? ((i += 5), '°') : group();
      out += power === '°' ? '°' : [...power].every((c) => c in SUPERSCRIPT) ? [...power].map((c) => SUPERSCRIPT[c]).join('') : `^${wrap(power)}`;
    } else if (ch === '{' || ch === '}') {
      i++;
    } else {
      out += ch;
      i++;
    }
  }
  return roundNumbers(out, digits)
    .replace(/\s*([=+])\s*/g, ' $1 ')
    .replace(/(\S)\s*-\s*/g, '$1 − ')
    .replace(/^-/, '−')
    .replace(/ (sin|cos|tan|arcsin|arccos|arctan|ln|log|exp) \(/g, ' $1(')
    .replace(/(sin|cos|tan|arcsin|arccos|arctan|ln|log|exp) \(/g, '$1(')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Engine source as people write it on paper: x^2 → x², a*b → a·b,
 * "-" → "−", "(x^2 - 4)/(x - 2)" → "(x² − 4) / (x − 2)". Display only.
 */
export function pretty(source) {
  const sup = (digits) => [...digits].map((c) => SUPERSCRIPT[c]).join('');
  return String(source)
    // x^2 → x², x^(-1) → x⁻¹; a bracket is only taken when it wraps the exponent (keeps sqrt(x^2) intact).
    .replace(/\^(?:\((-?\d+)\)|(\d+))/g, (_, wrapped, bare) => sup(wrapped ?? bare))
    .replace(/\s*\*\s*/g, '·')
    .replace(/(^|[(\s,[·])-(?=[\w(.])/g, '$1−')
    .replace(/([\w)²³⁰-⁹])\s*-\s*/g, '$1 − ')
    .replace(/\)\s*\/\s*\(/g, ') / (');
}

/**
 * A number for a result card: 4 decimals in the everyday range, powers of ten
 * outside it (3.05 · 10⁻⁸), and 0 for values that are zero up to rounding noise.
 */
export function formatNumber(value, digits = 4) {
  if (!Number.isFinite(value)) return String(value);
  const a = Math.abs(value);
  if (a < 1e-12) return '0';
  if (a >= 1e-3 && a < 1e6) return pretty(String(Number(value.toFixed(digits))));
  const [mantissa, exponent] = value.toExponential(2).split('e');
  const sup = [...String(Number(exponent))].map((c) => SUPERSCRIPT[c]).join('');
  return `${pretty(String(Number(mantissa)))} · 10${sup}`;
}
