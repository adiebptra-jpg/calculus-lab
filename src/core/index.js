// Public API of the Calculus Lab engine. The UI and tests import from here
// only; files inside src/core may import each other directly.
// Rule: nothing in src/core may touch the DOM, Electron, files or the network.
export {ENGINE_VERSION} from './version.js';

// Expressions
export {compileExpression, parseInput, fmt} from './expression/compile.js';

// Calculus
export {derivative, integrate, estimateLimit, LIMIT_ZERO_SNAP} from './calculus/numeric.js';
export {antiderivative, symbolicDerivative, simplifyExpression} from './calculus/symbolic.js';
export {limitAtInfinity, parseLimitPoint, limitValue} from './calculus/limit-infinity.js';
export {computeLimit} from './calculus/limit.js';

// Algebra
export {simplifyAlgebra} from './algebra/simplify.js';
export {algebraLimit, normalizeLimitVariable} from './algebra/limit.js';
export {exactResult} from './algebra/exact.js';

// Function analysis
export {parseDomain, inDomain, restrictCurve} from './analysis/domain.js';
export {findIntersections, polynomialCoefficients, polynomialRoots} from './analysis/intersections.js';
export {rational, analyzeAsymptotes, analyzeExtrema, verticalThrow} from './analysis/curve-analysis.js';
export {inverseExpressions, evaluateInverse} from './analysis/inverse.js';

// Linear algebra, trigonometry, vectors
export {calculateMatrix, multiplyMatrices, matrixOperations, matrixName} from './matrix/matrix.js';
export {trigCases, solveTriangle, readTrigValue, readRadianValue, trigNumber, ANGLE_UNITS} from './trig/triangle.js';
export {
  vectorSections, vectorTools, defaults as vectorDefaults, factor as vectorFactor, unit as vectorUnit,
  readEngineering, convertEngineering, createVectorState, vectorSchema, calculateEngineering,
} from './vector/vector.js';

// Symbols and notation
export {greekNames, capitalGreekNames} from './symbols/greek.js';
export {isAlgebraSymbol, normalizeAlgebraSymbol} from './symbols/algebra-symbols.js';
export {validNotation, mapSymbols, toCanonical, fromCanonical} from './symbols/notation.js';

// Formatting
export {sourceToLatex, latexToSource} from './format/latex.js';
