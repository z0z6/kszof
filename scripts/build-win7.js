'use strict';
// Wersja dla Windows 7/8/8.1 x64: ta sama aplikacja na Electronie 22 (ostatni obsługujący Windows 7; Chromium 108, Node 16).
// Uruchom na Windows (lub w CI): node scripts/build-win7.js  →  dist-win7/
const { build, Platform, Arch } = require('electron-builder');
const pkg = require('../package.json');

const ELECTRON_WIN7 = '22.3.27';
const v = pkg.version;

build({
  targets: Platform.WINDOWS.createTarget(['nsis', 'portable'], Arch.x64),
  publish: 'never',
  config: {
    ...pkg.build,
    electronVersion: ELECTRON_WIN7,
    directories: { output: 'dist-win7', buildResources: 'build' },
    nsis: { ...pkg.build.nsis, artifactName: `KSzOF-SOSW-${v}-win7-instalator.\${ext}` },
    portable: { artifactName: `KSzOF-SOSW-${v}-win7-portable.\${ext}` }
  }
}).then((files) => { console.log('Zbudowano:\n' + files.join('\n')); }).catch((e) => { console.error(e); process.exit(1); });
