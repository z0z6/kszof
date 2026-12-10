/* KSzOF-SOSW – pusty arkusz kwestionariusza do druku (model dokumentu dla render.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kszof-data.js'));
  else (root.KS = root.KS || {}).questionnaire = factory(root.KS.data);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  function buildModel({ version = 'all', manual = false, settings } = {}) {
    const T = (settings && settings.template) || {};
    const P = (settings && settings.profile) || {};
    const blocks = [];
    const p = (text, kind = 'body', o = {}) => blocks.push({ kind, align: 'left', runs: [{ text }], ...o });
    const versions = version === 'all' ? D.VERSIONS : D.VERSIONS.filter((v) => v.id === version);
    const header = String(T.header || P.institution || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

    blocks.push({ kind: 'title', align: 'center', runs: [{ text: D.META.short + ' – ' + D.META.name.toLocaleUpperCase('pl'), bold: true }] });
    blocks.push({ kind: 'subtitle', align: 'center', runs: [{ text: `${D.META.edition} · ${D.META.stateOfLaw}`, italic: true }] });

    if (manual) {
      blocks.push({ kind: 'heading', align: 'left', runs: [{ text: 'Instrukcja', bold: true }] });
      p('Kwestionariusz wypełnia zespół nauczycieli i specjalistów pracujących z uczniem (wychowawca koordynuje), po co najmniej 3–4 tygodniach obserwacji funkcjonowania ucznia w czasie zajęć edukacyjnych, rewalidacyjnych i w grupie wychowawczej. Informacje o życiu domowym uzupełnia się na podstawie rozmowy z rodzicami.', 'body', { align: 'both' });
      p('Każdą pozycję ocenia się według tego, jak uczeń faktycznie funkcjonuje w obecnym środowisku szkolnym (wykonanie), z uwzględnieniem stosowanych dostosowań. Pozycje nieobserwowane lub nieadekwatne oznacza się literą N – nie obniżają wyniku.', 'body', { align: 'both' });
      blocks.push({ kind: 'subheading', align: 'left', runs: [{ text: 'Skala poziomu samodzielności', bold: true, italic: true }] });
      for (const s of D.SCALE) blocks.push({ kind: 'bullet', align: 'left', runs: [{ text: `${s.value} – ${s.label}: `, bold: true }, { text: s.long }] });
      blocks.push({ kind: 'bullet', align: 'left', runs: [{ text: 'N – ', bold: true }, { text: D.NA.label }] });
      p('Wynik obszaru to średnia z ocenionych pozycji (0–4). Średnią przelicza się na kwalifikator trudności ICF: 3,5–4 → 0 brak trudności; 2,5–3,49 → 1 lekkie; 1,5–2,49 → 2 umiarkowane; 0,5–1,49 → 3 znaczne; poniżej 0,5 → 4 całkowite. Narzędzie jest kryterialne i nie ma norm – wynik opisuje aktualne funkcjonowanie i wymaga interpretacji jakościowej przez zespół.', 'body', { align: 'both' });
      blocks.push({ kind: 'subheading', align: 'left', runs: [{ text: 'Zasady formułowania opisu funkcjonowania', bold: true, italic: true }] });
      for (const r of D.WRITING_RULES) blocks.push({ kind: 'bullet', align: 'both', runs: [{ text: r }] });
      blocks.push({ kind: 'note', align: 'left', runs: [{ text: `KSzOF-SOSW nie jest standaryzowanym Kwestionariuszem Szkolnej Oceny Funkcjonalnej (Gajdzica i in., 2024) dostępnym na wsparcie.gov.pl i nie zawiera jego pozycji. Wyniki tamtego narzędzia można wpisać w części E arkusza.`, italic: true }] });
    }

    for (const v of versions) {
      blocks.push({ kind: 'heading', align: 'left', pageBreak: blocks.length > 2, runs: [{ text: `Arkusz ${v.short} – ${v.name}`, bold: true }] });
      blocks.push({ kind: 'note', align: 'left', runs: [{ text: v.hint, italic: true }] });
      if (header.length) header.forEach((l) => p(l, 'meta'));
      for (const f of ['Imię i nazwisko ucznia', 'Klasa / oddział', 'Rok szkolny / data', 'Osoby wypełniające']) p(`${f}: ………………………………………………………………………………`, 'field');
      blocks.push({ kind: 'subheading', align: 'left', runs: [{ text: 'A. Aktywność i uczestniczenie – poziom samodzielności', bold: true, italic: true }] });
      for (const a of D.itemsFor(v.id)) {
        if (!a.items.length) continue;
        const rows = [[`${a.no}. ${a.name} (${a.icf})`, 'ICF', '4', '3', '2', '1', '0', 'N']];
        a.items.forEach((x, i) => rows.push([`${a.no}.${i + 1}. ${x.text}`, x.icf, '', '', '', '', '', '']));
        rows.push(['Średnia obszaru (0–4): ……………    Uwagi, przykłady zachowań:', '', '', '', '', '', '', '']);
        blocks.push({ kind: 'table', widths: [58, 12, 5, 5, 5, 5, 5, 5], header: true, rows });
      }
      blocks.push({ kind: 'subheading', align: 'left', runs: [{ text: 'B. Funkcje ciała – sygnały obserwowane w szkole (0 – brak trudności … 4 – całkowite, 8 – trudno określić)', bold: true, italic: true }] });
      const brows = [['Funkcja', 'ICF', 'Ocena', 'Obserwacje']];
      for (const b of D.BODY) brows.push([b.name, b.icf, '', '']);
      blocks.push({ kind: 'table', widths: [40, 12, 10, 38], header: true, rows: brows });
      blocks.push({ kind: 'subheading', align: 'left', runs: [{ text: 'C. Czynniki środowiskowe (−3 bariera znaczna … 0 bez wpływu … +3 ułatwienie znaczne)', bold: true, italic: true }] });
      const erows = [['Czynnik', 'ICF', 'Ocena', 'Na czym polega']];
      for (const e of D.ENV) erows.push([e.name, e.icf, '', '']);
      blocks.push({ kind: 'table', widths: [40, 12, 10, 38], header: true, rows: erows });
      blocks.push({ kind: 'subheading', align: 'left', runs: [{ text: 'D. Mocne strony, zainteresowania, uzdolnienia, skuteczne wzmocnienia', bold: true, italic: true }] });
      for (let i = 0; i < 3; i++) p('……………………………………………………………………………………………………………………', 'field');
      blocks.push({ kind: 'subheading', align: 'left', runs: [{ text: 'E. Wyniki KSzOF (wsparcie.gov.pl) – jeśli przeprowadzono', bold: true, italic: true }] });
      const orows = [['Obszar KSzOF', 'Wynik surowy', 'Mj']];
      for (const o of D.OFFICIAL.areas) orows.push([o.name, '', '']);
      orows.push(['Wynik ogólny / sten', '', '']);
      blocks.push({ kind: 'table', widths: [64, 18, 18], header: true, rows: orows });
      p('Wersja KSzOF: I–III / IV–VI / VII–VIII / SPP     Wypełniał(a): nauczyciel / rodzic', 'field');
      blocks.push({ kind: 'subheading', align: 'left', runs: [{ text: 'F. Wnioski zespołu', bold: true, italic: true }] });
      for (const s of D.SUPPORT) p(`☐ ${s.label} – ${s.text}`, 'field');
      for (const f of ['Obszary priorytetowe', 'Wnioski do IPET', 'Termin kolejnej oceny']) p(`${f}: …………………………………………………………………………`, 'field');
    }

    if (manual) {
      blocks.push({ kind: 'heading', align: 'left', pageBreak: true, runs: [{ text: 'Podstawy prawne i merytoryczne', bold: true }] });
      for (const l of D.LAW) blocks.push({ kind: 'bullet', align: 'both', runs: [{ text: l }] });
    }
    return { blocks, format: { font: T.font || 'Times New Roman', size: 11, lineSpacing: 1.15, marginCm: 2, indent: false } };
  }

  const fileBase = (version) => {
    const v = D.VERSIONS.find((x) => x.id === version);
    return v ? `KSzOF-SOSW - arkusz ${v.short}` : 'KSzOF-SOSW - kwestionariusz';
  };

  return { buildModel, fileBase };
});
