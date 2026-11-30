// Display formatting for engine output. mathjs writes "x ^ 2 / (5 * x ^ 2)";
// people write "x^2 / (5·x^2)". Only spacing and the × sign change, never
// the maths.
export function tidy(source) {
  return String(source)
    .replace(/\s*\^\s*/g, '^')
    .replace(/\s*\*\s*/g, '·');
}
