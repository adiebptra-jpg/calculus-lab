// Two languages, no gaps. Runs without npm dependencies.
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {messages, LANGUAGES} from '../../src/app/i18n/messages.js';
import {coreMessage} from '../../src/app/i18n/core-messages.js';
import {createTranslator} from '../../src/app/i18n/index.js';

// 1. Both languages have exactly the same keys and the same {placeholders}.
const idKeys = Object.keys(messages.id).sort();
assert.deepEqual(Object.keys(messages.en).sort(), idKeys, 'id and en must have the same keys');
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
for (const key of idKeys) assert.deepEqual(placeholders(messages.en[key]), placeholders(messages.id[key]), `placeholders differ for ${key}`);
assert.deepEqual(LANGUAGES, ['id', 'en']);

// 2. Every key used by the HTML and the code exists.
const html = await readFile('src/ui/index.html', 'utf8');
const used = new Set([...html.matchAll(/data-i18n(?:-placeholder|-aria)?="([^"]+)"/g)].map((m) => m[1]));
async function files(dir) {
  const out = [];
  for (const e of await readdir(dir, {withFileTypes: true})) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await files(p)));
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}
for (const f of [...(await files('src/app')), ...(await files('src/ui'))]) {
  const s = await readFile(f, 'utf8');
  for (const m of s.matchAll(/\b(?:msg|t)\('([a-z][\w.]*)'/g)) used.add(m[1]);
}
for (const key of [...used].filter((k) => !k.endsWith('.'))) assert.ok(key in messages.id, `missing translation key: ${key}`);
for (const op of ['add', 'subtract', 'multiply', 'transpose', 'determinant', 'inverse', 'ref', 'rref']) assert.ok(`mx.op.${op}` in messages.id);
for (const c of ['Ac', 'Ab', 'Aa', 'ab', 'ac', 'bc', 'sas', 'aas', 'sss', 'ssa']) assert.ok(`tr.case.${c}` in messages.id);

// 3. Every message the engine can show in Tahap 1 has a translation.
const reachable = [
  'src/core/expression/compile.js', 'src/core/calculus/numeric.js', 'src/core/calculus/symbolic.js',
  'src/core/calculus/limit-infinity.js', 'src/core/calculus/limit.js', 'src/core/algebra/simplify.js',
  'src/core/algebra/limit.js', 'src/core/matrix/matrix.js', 'src/core/trig/triangle.js',
  'src/core/symbols/algebra-symbols.js', 'src/storage/schema.js', 'electron/storage/file-store.js',
  'src/core/analysis/domain.js', 'src/core/analysis/intersections.js',
];
// Caught inside the engine and never shown to the user.
const internal = new Set(['Keep real-root conventions.', 'Keep numerical integration.', 'Unresolved exact value.', 'Unresolved integral.', 'Symbolic value disagrees with numerical value.', 'Use the numerical differentiability check.']);
// Messages built by concatenation: give an example ending.
const endings = {'Unknown function: ': 'sinn', 'Unknown symbol: ': 'x2', 'Use an equation such as ': 'x^2+y^2=9.', 'The expression does not contain ': 'h. Choose a matching variable.'};
let checked = 0;
for (const f of reachable) {
  const s = await readFile(f, 'utf8');
  for (const m of s.matchAll(/(?:Error\(|note:\s*)'([^']+)'/g)) {
    let text = m[1];
    if (internal.has(text) || text.startsWith('Invalid project')) continue;
    if (endings[text]) text += endings[text];
    assert.notEqual(coreMessage(text).key, 'core.raw', `untranslated engine message in ${f}: "${text}"`);
    checked++;
  }
}
assert.ok(checked > 60, `expected many engine messages, found ${checked}`);
// Messages built from templates.
for (const text of [
  'A, row 2, column 3: Use numbers, decimals or fractions such as -3/4.',
  'A has 3 columns but B has 2 rows. These dimensions must match for A × B.',
  'A 2 × 3 matrix becomes 3 × 2.',
  '0 row swaps accounted for. No rows were scaled during elimination.',
  '1 row swap accounted for. No rows were scaled during elimination.',
  'Rank(A) = 2, the number of pivot rows. Each pivot is 1, with zeros above and below.',
  'Rank(A) = 1, the number of pivot rows. Entries below each pivot are zero.',
  'Multiplied from left to right in the displayed order. Each stage uses a row of the previous product dotted with a column of the next matrix. The final result is 2 × 2.',
  'Invalid project (name): must not be empty',
  // Matrix and triangle steps (Tahap 2: translated, the maths stays as it is)
  'Start with A', 'Start with C', 'Calculate row 2', 'Result of A × B', 'A × B · row 1', 'Multiply A × B',
  'Multiply A × B by C on the right: (2 × 3) × (3 × 2) gives 2 × 2.',
  '3 rows × 3 columns. All arithmetic below uses exact fractions.', '2 rows × 4 columns. All arithmetic uses exact fractions.', '2 rows × 2 columns.',
  'Eliminate the entry in column 1.', 'Find side a', 'Find angle C',
  'Start with the expression', 'Distribute products', 'Combine over a common denominator', 'Expand and collect like terms', 'Cancel common factors where allowed',
  'f1 / f3: the polynomial expressions coincide on their shared domain within this range; intersections are not isolated.',
  'f2 / f4: equal values span consecutive samples. The curves may overlap on intervals; those samples are not listed as isolated intersections.',
  // mathjs parser
  'Unexpected end of expression (char 5)',
  'Parenthesis ) expected (char 7)',
  'Value expected (char 3)',
  'Unexpected operator * (char 2)',
  'Syntax error in part "x^" (char 3)',
]) assert.notEqual(coreMessage(text).key, 'core.raw', `untranslated: ${text}`);

// 4. Translation output.
const id = createTranslator('id').t, en = createTranslator('en').t;
assert.equal(id({core: 'Unknown function: sinn'}), 'Fungsi “sinn” tidak dikenal. Periksa ejaannya, misalnya sin, sqrt atau ln.');
assert.equal(en({core: 'Unknown function: sinn'}), 'Unknown function “sinn”. Check the spelling, e.g. sin, sqrt or ln.');
assert.equal(id({core: 'A, row 1, column 2: Fill every matrix cell.'}), 'A, baris 1, kolom 2: Isi semua sel matriks.');
assert.equal(id({key: 'graph.cannotDraw', params: {reason: {core: 'Unexpected end of expression (char 4)'}}}), 'Grafik belum bisa digambar: Rumus belum selesai: ada yang kurang di bagian akhir.');
assert.equal(id({core: 'det(A)'}), 'det(A)'); // maths stays as it is
assert.equal(id({core: 'Something unknown'}), 'Something unknown'); // never hides a message
assert.equal(createTranslator('fr').language, 'id'); // unknown language falls back to the default
console.log(`PASS: i18n — matching id/en keys and placeholders, every used key defined, ${checked} engine messages + templates + parser errors translated.`);
