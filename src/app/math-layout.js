// Turns typed maths ("(x^2 - 4)/(x - 2)") into a layout tree for display:
// stacked fractions, raised powers, roots, Greek letters. Display only: the
// engine still receives the text the user typed. Pure and tolerant: half-typed
// input still gives a sensible picture, and anything it cannot read is kept
// as plain text at the end. Tested in tests/app/math-layout.test.mjs.
//
// Node shapes:
//   {t: 'row', c: [nodes]}                  a horizontal run
//   {t: 'text', v: 'x', k: 'var'|'num'|'op'|'fn'|'raw'}
//   {t: 'frac', n: node, d: node}           stacked fraction
//   {t: 'sup', b: node, e: node}            power
//   {t: 'sub', b: node, s: node}            subscript (log base)
//   {t: 'sqrt', c: node, i?: node}          square or n-th root
//   {t: 'group', c: node, open, close}      brackets (close '' while typing)

const GREEK = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ',
  lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  pi: 'π', Infinity: '∞', inf: '∞',
};
const FUNCTIONS = new Set(['sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'asin', 'acos', 'atan', 'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp', 'sqrt', 'root', 'abs', 'floor', 'ceil', 'sign', 'max', 'min']);
const NAMES = {asin: 'arcsin', acos: 'arccos', atan: 'arctan'};
const OPS = {'+': '+', '-': '−', '−': '−', '*': '·', '·': '·', '×': '·', '/': '/', '÷': '/', '^': '^', '=': '=', '<': '<', '>': '>', '≤': '≤', '≥': '≥', ',': ',', '!': '!'};

const text = (v, k) => ({t: 'text', v, k});
const row = (c) => (c.length === 1 ? c[0] : {t: 'row', c});

function tokenize(src) {
  const out = [];
  const re = /\s*(?:(\d+(?:[.,]\d+)?|\.\d+)|([A-Za-zα-ωΑ-Ω_][A-Za-z0-9_]*['′]*)|(<=|>=|[-+*/^()|,=<>!·×÷−≤≥]))/y;
  let at = 0;
  for (;;) {
    re.lastIndex = at;
    const m = re.exec(src);
    if (!m) break; // a sticky regex resets lastIndex on failure, so the position is kept in `at`
    at = re.lastIndex;
    if (m[1]) out.push({type: 'num', v: m[1].replace(',', '.')});
    else if (m[2]) out.push({type: 'id', v: m[2]});
    else out.push({type: 'op', v: m[3] === '<=' ? '≤' : m[3] === '>=' ? '≥' : m[3]});
  }
  const rest = src.slice(at).trim();
  return {tokens: out, rest};
}

/** Brackets around a whole operand add nothing once it is stacked or raised. */
const bare = (node) => (node.t === 'group' && node.open === '(' && node.close === ')' ? node.c : node);

export function layoutMath(source) {
  const {tokens, rest} = tokenize(String(source ?? ''));
  let i = 0;
  const peek = () => tokens[i];
  const isOp = (v) => peek()?.type === 'op' && peek().v === v;
  const startsOperand = () => {
    const tk = peek();
    return tk && (tk.type === 'num' || tk.type === 'id' || (tk.type === 'op' && (tk.v === '(' || tk.v === '|')));
  };

  function relation() {
    const parts = [expr()];
    while (peek()?.type === 'op' && '=<>≤≥'.includes(peek().v)) parts.push(text(OPS[tokens[i++].v], 'op'), expr());
    return row(parts);
  }
  function expr() {
    const parts = [term()];
    while (isOp('+') || isOp('-') || isOp('−')) parts.push(text(OPS[tokens[i++].v], 'op'), term());
    return row(parts);
  }
  function term() {
    let left = unary();
    for (;;) {
      if (isOp('/') || isOp('÷')) {
        i++;
        left = {t: 'frac', n: bare(left), d: bare(unary())};
      } else if (isOp('*') || isOp('·') || isOp('×')) {
        i++;
        left = row([...(left.t === 'row' ? left.c : [left]), text('·', 'op'), unary()]);
      } else if (startsOperand() && !isOp('|')) {
        left = row([...(left.t === 'row' && !left.signed ? left.c : [left]), unary()]); // 2x, x(x+1)
      } else return left;
    }
  }
  function unary() {
    if (isOp('-') || isOp('−')) { i++; const r = row([text('−', 'op'), unary()]); r.signed = true; return r; }
    if (isOp('+')) { i++; return unary(); }
    return power();
  }
  function power() {
    let base = postfix();
    if (isOp('^')) {
      i++;
      base = {t: 'sup', b: base, e: bare(unary())};
    }
    return base;
  }
  function postfix() {
    let node = primary();
    while (isOp('!')) { i++; node = row([node, text('!', 'op')]); }
    return node;
  }
  function args() {
    // After "name(": comma-separated expressions up to ")" (auto-closed while typing).
    const list = [];
    if (!isOp(')')) {
      list.push(relation());
      while (isOp(',')) { i++; list.push(relation()); }
    }
    const closed = isOp(')');
    if (closed) i++;
    return {list, closed};
  }
  function primary() {
    const tk = peek();
    if (!tk) return text('', 'raw'); // "x^" while typing: an empty slot
    if (tk.type === 'num') { i++; return text(tk.v, 'num'); }
    if (tk.type === 'op' && tk.v === '(') {
      i++;
      const inner = isOp(')') ? text('', 'raw') : relation();
      const closed = isOp(')');
      if (closed) i++;
      return {t: 'group', c: inner, open: '(', close: closed ? ')' : ''};
    }
    if (tk.type === 'op' && tk.v === '|') {
      i++;
      const inner = relation();
      const closed = isOp('|');
      if (closed) i++;
      return {t: 'group', c: inner, open: '|', close: closed ? '|' : ''};
    }
    if (tk.type === 'id') {
      i++;
      const name = tk.v;
      if (FUNCTIONS.has(name) && isOp('(')) {
        i++;
        const {list, closed} = args();
        const first = list[0] ?? text('', 'raw');
        if (name === 'sqrt') return {t: 'sqrt', c: first};
        if (name === 'root') return {t: 'sqrt', c: first, i: list[1]};
        if (name === 'abs') return {t: 'group', c: first, open: '|', close: closed ? '|' : ''};
        if (name === 'exp') return {t: 'sup', b: text('e', 'var'), e: first};
        if (name === 'log' && list.length > 1) return row([{t: 'sub', b: text('log', 'fn'), s: list[1]}, {t: 'group', c: first, open: '(', close: closed ? ')' : ''}]);
        const inside = list.length > 1 ? row(list.flatMap((a, k) => (k ? [text(',', 'op'), a] : [a]))) : first;
        return row([text(NAMES[name] ?? name, 'fn'), {t: 'group', c: inside, open: '(', close: closed ? ')' : ''}]);
      }
      if (GREEK[name]) return text(GREEK[name], 'var');
      return text(name.replace(/'/g, '′'), name.length > 1 && FUNCTIONS.has(name) ? 'fn' : 'var');
    }
    // An operator where a value should be ("x + * 2"): show it and move on.
    i++;
    return text(OPS[tk.v] ?? tk.v, 'raw');
  }

  const tree = tokens.length ? relation() : text('', 'raw');
  // Anything the reader could not place stays visible as plain text.
  const leftover = tokens.slice(i).map((tk) => (tk.type === 'op' ? OPS[tk.v] ?? tk.v : tk.v)).join(' ') + (rest ? ` ${rest}` : '');
  return leftover.trim() ? row([tree, text(` ${leftover.trim()}`, 'raw')]) : tree;
}

/** Compact text form of a layout tree, used by the tests and for screen readers. */
export function describeLayout(node) {
  switch (node.t) {
    case 'row': return node.c.map(describeLayout).join('');
    case 'text': return node.k === 'op' && node.v !== '·' && node.v !== ',' && node.v !== '!' ? ` ${node.v} ` : node.v;
    case 'frac': return `[${describeLayout(node.n)} / ${describeLayout(node.d)}]`;
    case 'sup': return `${describeLayout(node.b)}^{${describeLayout(node.e)}}`;
    case 'sub': return `${describeLayout(node.b)}_{${describeLayout(node.s)}}`;
    case 'sqrt': return node.i ? `root${describeLayout(node.i)}{${describeLayout(node.c)}}` : `√{${describeLayout(node.c)}}`;
    case 'group': return `${node.open}${describeLayout(node.c)}${node.close}`;
    default: return '';
  }
}
