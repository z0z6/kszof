'use strict';
// Na Androidzie (Capacitor) dołącza biblioteki potrzebne do pracy bez procesu głównego:
// zapis danych, DOCX (JSZip), PDF (pdfmake) i agent AI z kluczem API. W Electronie `window.api` już istnieje (preload).
(function () {
  if (window.api || !(window.androidBridge || /\bAndroid\b/.test(navigator.userAgent))) return;
  ['vendor/capacitor/capacitor.js', 'vendor/jszip/jszip.min.js', 'lib/render.js', 'lib/people-import.js', 'vendor/pdfmake/pdfmake.min.js', 'vendor/pdfmake/vfs_fonts.js', 'platform-android.js']
    .forEach((src) => document.write('<script src="' + src + '"><\/script>'));
})();
