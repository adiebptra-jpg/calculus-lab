// Bundle the UI into dist/ for Electron. The bundle has no inline scripts,
// so the strict Content-Security-Policy in index.html can forbid them.
import {build} from 'esbuild';
import {mkdir, copyFile, cp, rm, stat} from 'node:fs/promises';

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
await cp('src/ui/fonts', 'dist/fonts', {recursive: true}); // Inter (SIL OFL 1.1)
const kb = Math.round((await stat('dist/renderer.js')).size / 1024);
console.log(`Built dist/ — renderer.js ${kb} KB, index.html, styles.css, fonts/.`);
