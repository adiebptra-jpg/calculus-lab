// Window look: acrylic only where Windows supports it, and only known values pass.
import assert from 'node:assert/strict';
import {acrylicSupported, normaliseLook, windowLook, isWindowAction, customFrame} from '../../electron/window-look.js';

// 1. Acrylic needs Windows 11 22H2 (build 22621) or newer.
assert.equal(acrylicSupported('win32', '10.0.22631'), true);
assert.equal(acrylicSupported('win32', '10.0.22621'), true);
assert.equal(acrylicSupported('win32', '10.0.22000'), false, 'Windows 11 21H2');
assert.equal(acrylicSupported('win32', '10.0.19045'), false, 'Windows 10');
assert.equal(acrylicSupported('linux', '6.8.0'), false);
assert.equal(acrylicSupported('darwin', '24.0.0'), false);
assert.equal(acrylicSupported('win32', 'nonsense'), false);
assert.equal(acrylicSupported('win32', undefined), false);

// 2. Unknown or hostile values fall back to the defaults.
assert.deepEqual(normaliseLook({theme: 'day', backdrop: 'app'}), {theme: 'day', backdrop: 'app'});
assert.deepEqual(normaliseLook({theme: 'purple', backdrop: 'file:///etc/passwd'}), {theme: 'night', backdrop: 'desktop'});
assert.deepEqual(normaliseLook(null), {theme: 'night', backdrop: 'desktop'});
assert.deepEqual(normaliseLook('day'), {theme: 'night', backdrop: 'desktop'});

// 3. The desktop shows through only when supported AND chosen.
assert.deepEqual(windowLook({theme: 'day', backdrop: 'desktop'}, true), {material: 'acrylic', backgroundColor: '#00000000', themeSource: 'light', acrylic: true});
assert.equal(windowLook({theme: 'night', backdrop: 'desktop'}, true).themeSource, 'dark');
const painted = windowLook({theme: 'day', backdrop: 'app'}, true);
assert.equal(painted.material, 'none');
assert.equal(painted.acrylic, false);
assert.match(painted.backgroundColor, /^#[0-9a-f]{6}$/, 'painted backdrop is opaque');
const old = windowLook({theme: 'night', backdrop: 'desktop'}, false);
assert.equal(old.acrylic, false, 'older Windows falls back to the painted backdrop');
assert.equal(old.material, 'none');

// 4. Title-bar buttons: only three known actions; custom frame on Windows only.
for (const a of ['close', 'minimize', 'maximize']) assert.equal(isWindowAction(a), true);
for (const a of ['fullscreen', 'devtools', '', null, {}, 'close ']) assert.equal(isWindowAction(a), false);
assert.equal(customFrame('win32'), true);
assert.equal(customFrame('darwin'), false, 'macOS keeps its own traffic lights');
assert.equal(customFrame('linux'), false);

console.log('PASS: window look — acrylic on Windows 11 22H2+, painted fallback, only known values, three title-bar actions.');
