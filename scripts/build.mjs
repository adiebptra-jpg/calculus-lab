// Bundle the UI into dist/ for Electron. The bundle has no inline scripts,
// so the strict Content-Security-Policy in index.html can forbid them.
import {build} from 'esbuild';
import {mkdir, copyFile, rm} from 'node:fs/promises';

await rm('dist', {recursive: true, force: true});
await mkdir('dist', {recursive: true});
await build({
  entryPoints: ['src/ui/main.js'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome120',
  outfile: 'dist/renderer.js',
  sourcemap: true,
  legalComments: 'linked',
});
await copyFile('src/ui/index.html', 'dist/index.html');
await copyFile('src/ui/styles.css', 'dist/styles.css');
console.log('Built dist/ (renderer.js, index.html, styles.css).');
