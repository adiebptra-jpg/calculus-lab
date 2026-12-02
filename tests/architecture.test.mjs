// Guards the architecture rules so they cannot erode silently.
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {join} from 'node:path';

async function files(dir) {
  const out = [];
  for (const e of await readdir(dir, {withFileTypes: true})) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await files(p)));
    else if (/\.(c?js|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
}

// 1. src/core is pure maths: no DOM, no Electron, no Node file/network APIs.
for (const f of await files('src/core')) {
  const s = await readFile(f, 'utf8');
  for (const banned of [/\bdocument\./, /\bwindow\./, /localStorage/, /from 'electron'/, /from 'node:/, /\bfetch\(/, /\brequire\(/]) {
    assert.ok(!banned.test(s), `${f} breaks the core rule: ${banned}`);
  }
  for (const m of s.matchAll(/from '(\.[^']+)'/g)) {
    assert.ok(!/\.\.\/(app|ui|storage|friday)\//.test(m[1]) && !m[1].startsWith('../../'), `${f} imports outside core: ${m[1]}`);
  }
}
// 2. src/app and src/storage never touch the DOM or Electron either.
for (const f of [...(await files('src/app')), ...(await files('src/storage'))]) {
  const s = await readFile(f, 'utf8');
  assert.ok(!/\bdocument\.|from 'electron'|from 'node:/.test(s), `${f} must stay pure`);
}
// 3. Nobody writes raw HTML (SAFE-03).
for (const f of [...(await files('src')), ...(await files('electron'))]) {
  const s = (await readFile(f, 'utf8')).replace(/\/\/.*$/gm, '');
  assert.ok(!/\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write/.test(s), `${f} writes raw HTML`);
}
// 4. The window keeps its security settings and the page keeps its CSP.
const main = await readFile('electron/main.js', 'utf8');
for (const setting of ['contextIsolation: true', 'sandbox: true', 'nodeIntegration: false', 'webSecurity: true']) assert.ok(main.includes(setting), `missing ${setting}`);
const html = await readFile('src/ui/index.html', 'utf8');
assert.match(html, /Content-Security-Policy" content="default-src 'none'; script-src 'self';/);
assert.ok(!/unsafe-(inline|eval)/.test(html), 'CSP must not allow unsafe-inline or unsafe-eval');
assert.ok(!/<script>[^<]/.test(html), 'no inline scripts');
// 5. Electron hardening that must never disappear.
for (const guard of ['requestSingleInstanceLock', 'setPermissionRequestHandler', 'setPermissionCheckHandler', "'will-navigate'", "'will-redirect'", 'setWindowOpenHandler', 'isOurPage(']) {
  assert.ok(main.includes(guard), `electron/main.js lost ${guard}`);
}
// 6. The preload bridge stays small: exactly these functions reach the UI.
const preload = await readFile('electron/preload.cjs', 'utf8');
const exposed = [...preload.matchAll(/^\s+(\w+): \(/gm)].map((m) => m[1]).sort();
assert.deepEqual(exposed, ['create', 'exportFile', 'flushed', 'importFile', 'info', 'list', 'load', 'onFlushRequest', 'remove', 'save', 'setLook', 'windowControl'].sort(), 'preload API changed: update this test and docs/SECURITY.md on purpose');
// 7. Every workspace view offers the same interface, and no UI file grows into a monolith again.
for (const f of await files('src/ui/views')) {
  const s = await readFile(f, 'utf8');
  for (const name of ['fillInputs', 'calculate', 'rerender', 'check', 'relabel', 'wire', 'show']) {
    assert.ok(new RegExp(`export (?:function|const) ${name}\\b`).test(s), `${f} must export ${name}`);
  }
}
for (const f of [...(await files('src/ui')), ...(await files('src/app')), ...(await files('electron'))]) {
  const lines = (await readFile(f, 'utf8')).split('\n').length;
  if (f.endsWith('messages.js')) continue; // dictionary, not logic
  assert.ok(lines <= 400, `${f} has ${lines} lines; split it (limit 400)`);
}
console.log('PASS: architecture — pure core, pure app/storage, no raw HTML, hardened window, strict CSP, small preload, uniform views, no monolith files.');
