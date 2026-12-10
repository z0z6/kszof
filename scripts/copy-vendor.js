'use strict';
// Kopiuje biblioteki przeglądarkowe do src/renderer/vendor, żeby aplikacja (Electron i Android)
// działała całkowicie lokalnie – bez pobierania czegokolwiek z sieci.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const nm = (...p) => path.join(root, 'node_modules', ...p);
const out = path.join(root, 'src', 'renderer', 'vendor');

const files = [
  [nm('jszip', 'dist', 'jszip.min.js'), 'jszip/jszip.min.js'],
  [nm('pdfmake', 'build', 'pdfmake.min.js'), 'pdfmake/pdfmake.min.js'],
  [nm('pdfmake', 'build', 'vfs_fonts.js'), 'pdfmake/vfs_fonts.js'],
  [nm('@capacitor', 'core', 'dist', 'capacitor.js'), 'capacitor/capacitor.js'],
  [nm('@fontsource-variable', 'inter', 'files', 'inter-latin-ext-wght-normal.woff2'), 'fonts/inter-latin-ext.woff2'],
  [nm('@fontsource-variable', 'inter', 'files', 'inter-latin-wght-normal.woff2'), 'fonts/inter-latin.woff2']
];

let copied = 0;
const missing = [];
for (const [src, rel] of files) {
  const dst = path.join(out, rel);
  if (!fs.existsSync(src)) { missing.push(path.relative(root, src)); continue; }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  copied++;
}
console.log(`[copy-vendor] skopiowano ${copied} plików do src/renderer/vendor`);
if (missing.length) {
  console.warn('[copy-vendor] brak plików (uruchom npm install):\n  ' + missing.join('\n  '));
  if (process.env.CI) process.exit(1);
}
