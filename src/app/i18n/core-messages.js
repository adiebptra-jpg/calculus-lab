// Recognises the English messages produced by src/core (and by mathjs while
// parsing) and turns them into translation keys with parameters.
// Order matters: the first matching rule wins. A message no rule recognises
// is shown as it is (key "core.raw"); tests/app/i18n.test.mjs lists every
// core message that the UI can reach and fails when one is not translated.

const exact = {
  'Enter a function or equation first.': 'core.enterFunction',
  'Enter an expression first.': 'core.enterExpression',
  'Use an expression of up to 400 characters.': 'core.tooLong400',
  'Use an expression of up to 600 characters.': 'core.tooLong600',
  'Please simplify this expression.': 'core.tooComplex',
  'This expression is too large. Simplify a smaller part first.': 'core.tooLarge',
  'Expansion would be too large. Simplify a smaller part first.': 'core.expansionTooLarge',
  'Use numbers, x, y, z, and the supported math functions.': 'core.supportedOnly',
  'That operation is not supported here.': 'core.operationNotSupported',
  'Use numeric values.': 'core.numericValues',
  'Enter one equation or inequality at a time.': 'core.oneRelation',
  'Enter an expression on both sides.': 'core.bothSides',
  'Switch to 3D to use z.': 'core.switch3d',
  'Enter an expression without an equals or inequality sign.': 'core.noRelation',
  'Enter an expression, without an equals sign, assignment or list.': 'core.noAssignment',
  'Use finite real numbers.': 'core.finiteReals',
  'Use addition, subtraction, multiplication, fractions and powers.': 'core.algebraOps',
  'Use letters, Greek symbols, two-letter names, Δx or primed symbols such as u′.': 'core.algebraSymbols',
  'Use a Latin or Greek letter, two-letter name, or Δx. Prime marks may follow a symbol, such as u′.': 'core.algebraSymbol',
  'In Algebra, add up to three prime marks after a symbol, such as u′. Use Functions & Graphs to calculate a function derivative.': 'core.algebraPrimes',
  'Use integer powers between −8 and 8 for expanded algebra.': 'core.integerPowers',
  'A denominator is identically zero. This expression is undefined.': 'core.zeroDenominatorIdentity',
  'Could not simplify this expression safely. Check for zero denominators or simplify a smaller part.': 'core.cannotSimplify',
  'Complete the expression before plotting.': 'core.completeExpression',
  'Complete both parts of the expression.': 'core.completeExpression',
  'Complete the expression using your selected symbols or the math keyboard.': 'core.completeExpression',
  'Complete each empty box before plotting.': 'core.completeBoxes',
  'Complete each empty exponent or box before plotting.': 'core.completeBoxes',
  'This expression is not supported yet. Try the math keyboard.': 'core.notSupportedYet',
  'A symbolic derivative is not available for this function yet.': 'core.noSymbolicDerivative',
  'No symbolic antiderivative found. Try a definite integral.': 'core.noAntiderivative',
  'Symbolic integration of this function is not available yet.': 'core.noSymbolicIntegration',
  'Switch to radians for symbolic trigonometric integrals.': 'core.radiansForTrigIntegral',
  'Use finite bounds.': 'core.finiteBounds',
  'The integrand is undefined in this interval. Try other bounds.': 'core.integrandUndefined',
  'The integral did not converge reliably. Check discontinuities or narrow the bounds.': 'core.integralNotConverging',
  'Use a finite approach point.': 'core.finiteApproach',
  'Enter a finite number, +∞ or −∞.': 'core.limitPoint',
  'Choose a limit direction.': 'core.limitDirection',
  'Choose +∞ or −∞.': 'core.chooseInfinity',
  'Analytic limit using leading powers and supported limit rules.': 'core.note.analyticLimit',
  'Unresolved: this expression may oscillate, leave the real domain, or require additional limit rules. No finite sampling is used as proof.': 'core.note.unresolvedInfinity',
  'Give other symbols numerical values before evaluating a limit at infinity.': 'core.note.otherSymbols',
  'Numerical sampling suggests this value; it is not a proof.': 'core.note.sampling',
  'No limit could be established. The function may oscillate, diverge slowly, or leave its domain.': 'core.note.noLimit',
  // Matrices
  'Fill every matrix cell.': 'core.matrix.fillCells',
  'That matrix entry is too long.': 'core.matrix.entryTooLong',
  'Use one fraction per cell, such as 2/3.': 'core.matrix.oneFraction',
  'Use numbers, decimals or fractions such as -3/4.': 'core.matrix.numbers',
  'Use values with at most 24 digits and exponents between -30 and 30.': 'core.matrix.digits',
  'A fraction cannot have a zero denominator.': 'core.matrix.zeroDenominator',
  'Choose between 1 and 8 rows and columns.': 'core.matrix.size',
  'Choose a matrix operation.': 'core.matrix.chooseOperation',
  'Addition and subtraction require A and B to have the same dimensions.': 'core.matrix.sameSize',
  'Determinants and inverses require a square matrix.': 'core.matrix.square',
  'Enter at least two matrices to multiply.': 'core.matrix.twoMatrices',
  'No inverse': 'core.matrix.noInverse',
  'Combine entries in the same row and column.': 'core.matrix.note.combine',
  'The determinant is zero, so A is singular.': 'core.matrix.note.singularDet',
  'A is singular. Its left block cannot reduce to the identity.': 'core.matrix.note.singular',
  'The same operations transformed [A | I] into [I | A⁻¹].': 'core.matrix.note.inverse',
  // Triangles
  'Choose a triangle case.': 'core.trig.chooseCase',
  'Choose degrees or radians.': 'core.trig.chooseUnit',
  'Enter a number, decimal or fraction in every known-value field.': 'core.trig.numbers',
  'Lengths must be positive and at most 1 billion; angles must be positive.': 'core.trig.positive',
  'Angle A must be between 0° and 90°.': 'core.trig.rightAngle',
  'Each angle must be between 0° and 180°.': 'core.trig.angleRange',
  'Enter an angle in radians, such as 0.5, π/6 or 2π/3.': 'core.trig.radianFormat',
  'Angles must be positive.': 'core.trig.anglesPositive',
  'The hypotenuse c must be longer than either leg.': 'core.trig.hypotenuse',
  'The two known angles must add to less than 180°.': 'core.trig.twoAngles',
  'These lengths cannot form a triangle. Any two sides must add to more than the third.': 'core.trig.notTriangle',
  'No triangle fits these values: the sine rule gives sin B greater than 1.': 'core.trig.sineOver1',
  'No triangle fits these sides and angle.': 'core.trig.noFit',
  'This triangle is too flat to calculate reliably. Choose less extreme values.': 'core.trig.flat',
  // Algebra step titles
  'Start with the expression': 'core.alg.step.start',
  'Distribute products': 'core.alg.step.distribute',
  'Combine over a common denominator': 'core.alg.step.common',
  'Expand and collect like terms': 'core.alg.step.expand',
  'Cancel common factors where allowed': 'core.alg.step.cancel',
  // Matrix steps
  'Multiply the diagonal and account for swaps': 'core.step.mx.diagonal',
  'Read the right block': 'core.step.mx.rightBlock',
  'Exchange rows and columns': 'core.step.mx.transpose',
  'Augment with the identity': 'core.step.mx.augment',
  'Entry aᵢⱼ moves to position aⱼᵢ.': 'core.step.mx.transposeNote',
  'Apply every row operation to both sides of [A | I].': 'core.step.mx.augmentNote',
  'Swapping two rows reverses the determinant’s sign.': 'core.step.mx.swapSign',
  'Move a nonzero pivot into this row.': 'core.step.mx.swapPivot',
  'Make the pivot equal to 1.': 'core.step.mx.scale',
  'Adding a multiple of another row preserves the determinant.': 'core.step.mx.eliminateDet',
  'The left block is I, so the right block is A⁻¹.': 'core.step.mx.rightBlockNote',
  // Triangle steps
  'Use sine for the opposite side': 'core.step.tr.sinOpposite',
  'Use cosine for the adjacent side': 'core.step.tr.cosAdjacent',
  'Use tangent for the opposite side': 'core.step.tr.tanOpposite',
  'Use cosine for the hypotenuse': 'core.step.tr.cosHypotenuse',
  'Use tangent for the adjacent side': 'core.step.tr.tanAdjacent',
  'Use sine for the hypotenuse': 'core.step.tr.sinHypotenuse',
  'Find the hypotenuse': 'core.step.tr.hypotenuse',
  'Use inverse tangent': 'core.step.tr.atan',
  'Use inverse sine': 'core.step.tr.asin',
  'Use inverse cosine': 'core.step.tr.acos',
  'Find the missing leg': 'core.step.tr.missingLeg',
  'Complete the angles': 'core.step.tr.completeAngles',
  'Find the third angle': 'core.step.tr.thirdAngle',
  'Apply the sine rule': 'core.step.tr.sineRule',
  'Apply the cosine rule': 'core.step.tr.cosineRule',
  'Find the opposite side': 'core.step.tr.oppositeSide',
  'Find the remaining side': 'core.step.tr.remainingSide',
  'Check both possible angles': 'core.step.tr.bothAngles',
  'Use this solution': 'core.step.tr.useSolution',
  'Convert radians to degrees': 'core.step.tr.radToDeg',
  'Only candidates with A + B < 180° form a triangle. SSA may have zero, one or two solutions.': 'core.step.tr.ssaNote',
  'The steps below use degrees; the final angles are shown in radians.': 'core.step.tr.radiansNote',
  // Domains and intersections
  'Domain bounds must be finite numbers between −1 billion and 1 billion.': 'core.domain.bounds',
  'Domain X min must be smaller than X max.': 'core.domain.order',
  'Enter a finite range with From smaller than To.': 'core.intersect.range',
  'Use a smaller intersection range (width up to 1,000,000).': 'core.intersect.tooWide',
  // Project files (src/storage, electron/storage)
  'This project was changed elsewhere. Export your version before reloading.': 'storage.changedElsewhere',
  'Project file is larger than 2 MB.': 'storage.tooLarge',
  'This file is not valid JSON.': 'storage.notJson',
  'Invalid project id.': 'storage.invalidId',
  'Expected project text.': 'storage.notJson',
};

// [pattern, key, (match) => params]
const patterns = [
  [/^Invalid project \(([^)]+)\): (.+)$/, 'storage.invalid', (m) => ({field: m[1], reason: m[2]})],
  [/^(f\d+ \/ f\d+): the polynomial expressions coincide/, 'core.intersect.coincide', (m) => ({pair: m[1]})],
  [/^(f\d+ \/ f\d+): equal values span consecutive samples/, 'core.intersect.overlap', (m) => ({pair: m[1]})],
  [/^Unknown function: (.+)$/, 'core.unknownFunction', (m) => ({name: m[1]})],
  [/^Unknown symbol: (.+)$/, 'core.unknownSymbol', (m) => ({name: m[1]})],
  [/^Use an equation such as (.+)$/, 'core.equationExample', (m) => ({example: m[1]})],
  [/^The expression does not contain (.+?)\. /, 'core.notInExpression', (m) => ({name: m[1]})],
  // mathjs parse errors
  [/^Unexpected end of expression/, 'core.syntax.incomplete', () => ({})],
  [/^Parenthesis \) expected \(char (\d+)\)/, 'core.syntax.closeParen', (m) => ({pos: m[1]})],
  [/^Value expected \(char (\d+)\)/, 'core.syntax.valueExpected', (m) => ({pos: m[1]})],
  [/^Unexpected (?:operator |type of argument )?"?([^"(]+?)"? \(char (\d+)\)/, 'core.syntax.unexpected', (m) => ({token: m[1].trim(), pos: m[2]})],
  [/\(char (\d+)\)/, 'core.syntax.generic', (m) => ({pos: m[1]})],
  // Matrices (with parameters)
  [/^([A-Z]+) has (\d+) columns but ([A-Z]+) has (\d+) rows\./, 'core.matrix.multiplyDims', (m) => ({left: m[1], cols: m[2], right: m[3], rows: m[4]})],
  [/^A (\d+) × (\d+) matrix becomes/, 'core.matrix.note.transpose', (m) => ({rows: m[1], cols: m[2]})],
  [/^(\d+) row swaps? accounted for/, 'core.matrix.note.swaps', (m) => ({count: m[1]})],
  [/^Rank\(A\) = (\d+), the number of pivot rows\. Each pivot/, 'core.matrix.note.rankReduced', (m) => ({rank: m[1]})],
  [/^Rank\(A\) = (\d+), the number of pivot rows\./, 'core.matrix.note.rank', (m) => ({rank: m[1]})],
  [/^Multiplied from left to right.* The final result is (\d+) × (\d+)\.$/, 'core.matrix.note.multiply', (m) => ({rows: m[1], cols: m[2]})],
  // Steps (with parameters). "Multiply X by Y on the right…" must come before "Multiply X".
  [/^Multiply (\S+) by (\S+) on the right: \((\d+) × (\d+)\) × \((\d+) × (\d+)\) gives (\d+) × (\d+)\.$/, 'core.step.mx.multiplyDetail', (m) => ({left: m[1], right: m[2], r1: m[3], c1: m[4], r2: m[5], c2: m[6], r: m[7], c: m[8]})],
  [/^Multiply (.+)$/, 'core.step.mx.multiply', (m) => ({label: m[1]})],
  [/^Start with ([A-Z]+)$/, 'core.step.mx.start', (m) => ({name: m[1]})],
  [/^Calculate row (\d+)$/, 'core.step.mx.row', (m) => ({n: m[1]})],
  [/^Result of (.+)$/, 'core.step.mx.result', (m) => ({label: m[1]})],
  [/^(.+) · row (\d+)$/, 'core.step.mx.productRow', (m) => ({label: m[1], n: m[2]})],
  [/^Eliminate the entry in column (\d+)\.$/, 'core.step.mx.eliminate', (m) => ({n: m[1]})],
  [/^(\d+) rows × (\d+) columns\. All arithmetic (?:below )?uses exact fractions\.$/, 'core.step.mx.sizeExact', (m) => ({rows: m[1], cols: m[2]})],
  [/^(\d+) rows × (\d+) columns\.$/, 'core.step.mx.size', (m) => ({rows: m[1], cols: m[2]})],
  [/^Find side ([abc])$/, 'core.step.tr.findSide', (m) => ({name: m[1]})],
  [/^Find angle ([ABC])$/, 'core.step.tr.findAngle', (m) => ({name: m[1]})],
];

const CELL = /^([A-Z]+), row (\d+), column (\d+): (.+)$/s;

/**
 * @param {string} text  an English message from src/core or mathjs
 * @returns {{key: string, params: object}}
 */
export function coreMessage(text) {
  const message = String(text ?? '');
  if (exact[message]) return {key: exact[message], params: {}};
  const cell = message.match(CELL);
  // Matrix cell errors wrap another core message, which is translated too.
  if (cell) return {key: 'core.matrix.cell', params: {name: cell[1], row: cell[2], col: cell[3], message: coreMessage(cell[4])}};
  for (const [pattern, key, params] of patterns) {
    const m = message.match(pattern);
    if (m) return {key, params: params(m)};
  }
  return {key: 'core.raw', params: {text: message}};
}
