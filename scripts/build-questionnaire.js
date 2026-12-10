'use strict';
// Generuje dokument Word „KSzOF-SOSW – kwestionariusz z podręcznikiem” z tych samych danych, z których korzysta aplikacja
// (src/renderer/lib/kszof-data.js). Uruchom: npm run questionnaire  →  docs/KSzOF-SOSW-kwestionariusz.docx
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
  HeadingLevel, LevelFormat, Footer, Header, PageNumber, BorderStyle, VerticalAlign, PageBreak, TableOfContents
} = require('docx');
const D = require('../src/renderer/lib/kszof-data.js');

const FONT = 'Calibri';
const PAGE_W = 11906; // A4
const MARGIN = 1134; // 2 cm
const CONTENT = PAGE_W - 2 * MARGIN; // 9638 DXA
const border = { style: BorderStyle.SINGLE, size: 4, color: '8A94A3' };
const borders = { top: border, bottom: border, left: border, right: border };
const HEAD_FILL = 'E3EAF3';
const AREA_FILL = 'F2F5F9';

const run = (text, o = {}) => new TextRun({ text, font: FONT, ...o });
const para = (children, o = {}) => new Paragraph({ children: Array.isArray(children) ? children : [run(children)], spacing: { after: 100, line: 276 }, ...o });
const body = (text, o = {}) => para([run(text)], { alignment: AlignmentType.JUSTIFIED, ...o });
const h1 = (text, o = {}) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(text)], ...o });
const h2 = (text, o = {}) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [run(text)], ...o });
const h3 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [run(text)] });
const bullet = (children) => new Paragraph({ numbering: { reference: 'bullets', level: 0 }, spacing: { after: 60, line: 264 }, children: Array.isArray(children) ? children : [run(children)] });
const numbered = (children, ref = 'steps') => new Paragraph({ numbering: { reference: ref, level: 0 }, spacing: { after: 60, line: 264 }, children: Array.isArray(children) ? children : [run(children)] });
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });

function cell(content, width, o = {}) {
  const list = (Array.isArray(content) ? content : [content]).flatMap((c) => (typeof c === 'string' ? c.split('\n') : [c]));
  const children = list.map((c) => (c instanceof Paragraph ? c : new Paragraph({
    alignment: o.align || AlignmentType.LEFT,
    keepNext: !!o.keep,
    spacing: { before: 30, after: 30 },
    children: [run(String(c), { size: o.size || 18, bold: !!o.bold, italics: !!o.italics })]
  })));
  return new TableCell({
    borders, width: { size: width, type: WidthType.DXA },
    shading: o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: 'auto' } : undefined,
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    columnSpan: o.span,
    children
  });
}

// Tabela: widths w DXA (suma = CONTENT); rows: tablice tekstów; head: liczba wierszy nagłówka
function table(widths, rows, { head = 1, center = [], fills = {}, bold = [], size = 18, keep = false } = {}) {
  return new Table({
    width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
    columnWidths: widths,
    rows: rows.map((r, ri) => new TableRow({
      tableHeader: ri < head,
      cantSplit: true,
      children: r.map((c, ci) => cell(c, widths[ci], {
        fill: ri < head ? HEAD_FILL : fills[ri],
        bold: ri < head || bold.includes(ri),
        align: center.includes(ci) ? AlignmentType.CENTER : AlignmentType.LEFT,
        size,
        keep: keep && ri < rows.length - 1
      }))
    }))
  });
}
const gap = () => new Paragraph({ spacing: { after: 80 }, children: [] });
const BOX = '☐';

// ───────────────────────── treść ─────────────────────────
const children = [];

// Strona tytułowa
children.push(
  new Paragraph({ spacing: { before: 2400, after: 200 }, alignment: AlignmentType.CENTER, children: [run('KSzOF-SOSW', { size: 64, bold: true, color: '1F3A5F' })] }),
  new Paragraph({ spacing: { after: 400 }, alignment: AlignmentType.CENTER, children: [run('Kwestionariusz Szkolnej Oceny Funkcjonalnej', { size: 36, bold: true })] }),
  new Paragraph({ spacing: { after: 120 }, alignment: AlignmentType.CENTER, children: [run('dla specjalnego ośrodka szkolno-wychowawczego', { size: 28 })] }),
  new Paragraph({ spacing: { after: 1200 }, alignment: AlignmentType.CENTER, children: [run('szkoła podstawowa · branżowa szkoła I stopnia · szkoła przysposabiająca do pracy', { size: 24, italics: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [run('Podręcznik i arkusze do obserwacji funkcjonalnej w obszarach ICF', { size: 24 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [run(`${D.META.edition} · ${D.META.stateOfLaw}`, { size: 20, color: '555555' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 2400 }, children: [run('Narzędzie autorskie, kryterialne, bez norm. Nie jest standaryzowanym Kwestionariuszem Szkolnej Oceny Funkcjonalnej (KSzOF) dostępnym na wsparcie.gov.pl i nie zawiera jego pozycji.', { size: 18, italics: true, color: '555555' })] }),
  pageBreak()
);

children.push(new Paragraph({ spacing: { after: 200 }, children: [run('Spis treści', { size: 32, bold: true, color: '1F3A5F' })] }));
children.push(new TableOfContents('Spis treści', { hyperlink: true, headingStyleRange: '1-2' }));
children.push(pageBreak());

// Część I
children.push(h1('Część I. Założenia i procedura'));
children.push(h2('1. Cel narzędzia'));
children.push(body('KSzOF-SOSW służy zespołowi nauczycieli i specjalistów specjalnego ośrodka szkolno-wychowawczego do uporządkowanego opisu funkcjonowania ucznia w codziennych sytuacjach szkolnych. Wynik pozwala przygotować: szkolną ocenę opisową funkcjonowania, opinię o funkcjonowaniu ucznia dla zespołu orzekającego poradni psychologiczno-pedagogicznej, okresową wielospecjalistyczną ocenę poziomu funkcjonowania ucznia (WOPFU) oraz cele i dostosowania w indywidualnym programie edukacyjno-terapeutycznym (IPET).'));
children.push(body('Narzędzie opisuje aktywność i uczestniczenie ucznia w ujęciu biopsychospołecznym Międzynarodowej Klasyfikacji Funkcjonowania, Niepełnosprawności i Zdrowia (ICF) – z uwzględnieniem barier i ułatwień w środowisku. Nie służy do diagnozy nozologicznej ani do porównywania ucznia z normą.'));

children.push(h2('2. Podstawa prawna i relacja do innych narzędzi'));
children.push(body('Od 1 września 2026 r. opinia szkoły o funkcjonowaniu ucznia, sporządzana na prośbę zespołu orzekającego lub wnioskodawcy, opisuje aktywność i uczestniczenie ucznia w obszarach ICF, adekwatnie do wieku i poziomu rozwoju, a w przypadku ucznia objętego kształceniem specjalnym obejmuje aktualną WOPFU (§ 7 rozporządzenia Ministra Edukacji z 2 marca 2026 r., Dz.U. 2026 poz. 428). Zasady WOPFU i IPET pozostają określone w § 6 rozporządzenia z 9 sierpnia 2017 r. (Dz.U. 2020 poz. 1309 z późn. zm.); okresową ocenę zespół dokonuje co najmniej dwa razy w roku szkolnym.'));
children.push(body('Układ obszarów KSzOF-SOSW odpowiada rozdziałom ICF d1–d9 i obszarom wskazanym w przepisach oraz w modelu Szkolnej Oceny Funkcjonalnej. Pozycje kwestionariusza zostały sformułowane od nowa z myślą o uczniach SOSW – także o uczniach z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym, dla których normy standaryzowanego KSzOF nie mają zastosowania.'));
children.push(body('Jeżeli w szkole przeprowadzono standaryzowany Kwestionariusz Szkolnej Oceny Funkcjonalnej (KSzOF; Gajdzica, Widawska, Byra, Domagała-Zyśk, Jachimczak, Piotrowicz, 2024; wsparcie.gov.pl), jego wyniki (sumy w obszarach, średnie jednostkowe, sten wyniku ogólnego) wpisuje się w części E arkusza. Pozycje i normy tamtego narzędzia znajdują się wyłącznie w jego podręczniku.'));

children.push(body('Kwestionariusz ma 9 obszarów – tak jak model Szkolnej Oceny Funkcjonalnej. Opinia szkoły dla poradni opisuje funkcjonowanie ucznia w 7 obszarach wymienionych w § 7 ust. 7 pkt 1 lit. b rozporządzenia oraz zakres i rodzaj trudności w realizacji programu nauczania (pkt 2). Poniższe zestawienie pokazuje, jak obszary KSzOF-SOSW przechodzą do opinii:'));
children.push(table([5638, 4000], [
  ['Obszar w opinii dla poradni (§ 7 ust. 7 rozp. z 2.03.2026)', 'Obszary KSzOF-SOSW'],
  ...D.OFFICIAL_AREAS.map((oa) => [`${oa.id}) ${oa.name}`, oa.areas.map((id) => { const a = D.AREAS.find((x) => x.id === id); return `${a.no}. ${a.name}`; }).join('\n')]),
  [D.PROGRAM_AREA.name + ' (pkt 2)', D.PROGRAM_AREA.areas.map((id) => { const a = D.AREAS.find((x) => x.id === id); return `${a.no}. ${a.name}`; }).join('\n')]
]));
children.push(gap());

children.push(h2('3. Wersje kwestionariusza'));
children.push(table([2000, 2600, 5038], [
  ['Wersja', 'Typ szkoły', 'Dla kogo'],
  ...D.VERSIONS.map((v) => [v.short, v.name, v.hint])
], { head: 1 }));
children.push(gap());
children.push(body(`Liczba pozycji: ${D.VERSIONS.map((v) => `${v.short} – ${D.itemsFor(v.id).reduce((s, a) => s + a.items.length, 0)}`).join(', ')}. Wspólny trzon pozycji pozwala porównywać profil ucznia przy przejściu między typami szkół w ośrodku (np. ze szkoły podstawowej do branżowej lub przysposabiającej do pracy).`));

children.push(h2('4. Kto i kiedy wypełnia'));
[
  'Kwestionariusz wypełnia zespół nauczycieli i specjalistów pracujących z uczniem; pracę koordynuje wychowawca. Każdą pozycję ocenia się wspólnie albo uzgadnia oceny na spotkaniu zespołu.',
  'Ocenę poprzedza obserwacja trwająca co najmniej 3–4 tygodnie, prowadzona w różnych sytuacjach: na zajęciach edukacyjnych, rewalidacyjnych, w grupie wychowawczej, w czasie przerw, wyjść i praktyk.',
  'Obszar „Życie domowe” uzupełnia się na podstawie rozmowy z rodzicami oraz obserwacji w internacie lub grupie wychowawczej. Rodzice uczestniczą w pracach zespołu i otrzymują kopię oceny.',
  'Uczeń – w sposób dostosowany do wieku i możliwości komunikacyjnych – wypowiada się o swoich mocnych stronach, zainteresowaniach i trudnościach.',
  'Ocenę powtarza się co najmniej dwa razy w roku szkolnym (razem z okresową WOPFU i oceną efektywności IPET) oraz przed sporządzeniem opinii dla poradni.'
].forEach((t) => children.push(bullet(t)));

children.push(h2('5. Etapy szkolnej oceny funkcjonalnej'));
[
  ['Zebranie informacji – ', 'obserwacja, rozmowy z rodzicami i uczniem, analiza orzeczenia, opinii, IPET i wytworów ucznia.'],
  ['Ocena w kwestionariuszu – ', 'zaznaczenie poziomu samodzielności w każdej pozycji, sygnałów w funkcjach ciała i czynników środowiskowych.'],
  ['Profil funkcjonowania – ', 'policzenie średnich w obszarach, wskazanie mocnych stron i obszarów wymagających wsparcia.'],
  ['Plan wsparcia – ', 'ustalenie poziomu wsparcia, obszarów priorytetowych, celów i dostosowań do IPET, osób odpowiedzialnych.'],
  ['Monitorowanie – ', 'ocena efektów po 3–5 miesiącach i ponowne wypełnienie kwestionariusza; porównanie profili.']
].forEach(([a, b]) => children.push(numbered([run(a, { bold: true }), run(b)])));

children.push(h2('6. Skala oceny'));
children.push(body('Oceniane jest wykonanie – to, jak uczeń faktycznie funkcjonuje w obecnym środowisku szkolnym, przy stosowanych dostosowaniach i pomocach. Jeżeli wynik zależy od konkretnej pomocy (np. planu obrazkowego, komunikatora), opisz ją w uwagach.'));
children.push(table([900, 2600, 4338, 1800], [
  ['Ocena', 'Poziom samodzielności', 'Opis', 'Kwalifikator ICF'],
  ...D.SCALE.map((s) => [String(s.value), s.label, s.long, `${s.qualifier} – ${D.QUALIFIERS[s.qualifier].label}`]),
  ['N', 'nie obserwowano / nie dotyczy', 'pozycja nie była obserwowana albo nie dotyczy ucznia – nie wlicza się do wyniku', '—']
], { center: [0, 3] }));
children.push(gap());

children.push(h2('7. Liczenie i interpretacja wyników'));
children.push(body('Wynik obszaru to średnia z ocenionych pozycji (pomija się pozycje N). Średnia w skali 0–4 przelicza się na procent samodzielności (średnia ÷ 4 × 100) i na kwalifikator trudności ICF:'));
children.push(table([3000, 2400, 4238], [
  ['Średnia obszaru', 'Kwalifikator ICF', 'Interpretacja'],
  ['3,50 – 4,00', '0', 'brak trudności (0–4%)'],
  ['2,50 – 3,49', '1', 'lekkie trudności (5–24%)'],
  ['1,50 – 2,49', '2', 'umiarkowane trudności (25–49%)'],
  ['0,50 – 1,49', '3', 'znaczne trudności (50–95%)'],
  ['0,00 – 0,49', '4', 'całkowite trudności (96–100%)']
], { center: [0, 1] }));
children.push(gap());
children.push(body('KSzOF-SOSW jest narzędziem kryterialnym – nie ma norm i nie pozwala porównywać ucznia z rówieśnikami. Wynik liczbowy porządkuje obserwacje; o znaczeniu wyniku decyduje jakościowa analiza zespołu: w jakich sytuacjach uczeń radzi sobie lepiej, jakie wsparcie jest skuteczne i jakie bariery należy usunąć. Pozycje ocenione na 4 to mocne strony, które warto wykorzystywać; pozycje ocenione na 0–1 wskazują obszary priorytetowe do IPET.'));

children.push(h2('8. Poziomy wsparcia'));
children.push(body('Na podstawie profilu, czynników środowiskowych i dotychczasowej skuteczności pomocy zespół rekomenduje poziom wsparcia. Jest to decyzja zespołu, a nie wynik obliczeń.'));
D.SUPPORT.forEach((s) => children.push(bullet([run(s.label + ': ', { bold: true }), run(s.text + '.')])));

children.push(h2('9. Wykorzystanie wyników'));
[
  ['Opinia o funkcjonowaniu ucznia dla poradni (§ 7 rozp. 2026) – ', 'opis w obszarach ICF, mocne strony i uzdolnienia, trudności, bariery w środowisku, formy, zakres, okres i efekty pomocy psychologiczno-pedagogicznej; dołącza się aktualną WOPFU.'],
  ['WOPFU (§ 6 rozp. 2017) – ', 'indywidualne potrzeby rozwojowe i edukacyjne, mocne strony, predyspozycje, zainteresowania i uzdolnienia, przyczyny trudności, bariery i ograniczenia, zakres wsparcia, ocena efektywności IPET.'],
  ['IPET – ', 'obszary priorytetowe (pozycje 0–1) i mocne strony (pozycje 4) wyznaczają cele krótko- i długoterminowe oraz dostosowania.'],
  ['Opisowa ocena klasyfikacyjna – ', 'u uczniów z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym śródroczne i roczne oceny klasyfikacyjne są opisowe (art. 44i ustawy o systemie oświaty); profil KSzOF-SOSW pomaga opisać postępy i potrzeby ucznia.']
].forEach(([a, b]) => children.push(bullet([run(a, { bold: true }), run(b)])));

children.push(h2('10. Zasady formułowania opisu funkcjonowania'));
children.push(body('Zasady zebrane ze wskazówek kuratoriów oświaty, poradni psychologiczno-pedagogicznych i materiałów do rozporządzenia z 2 marca 2026 r. Ani MEN, ani ORE nie publikują urzędowego banku gotowych opisów – opisy w aplikacji KSzOF-SOSW są propozycjami do dostosowania do konkretnego ucznia.'));
D.WRITING_RULES.forEach((r) => children.push(bullet(r)));

children.push(h2('11. Ochrona danych'));
children.push(body('Wypełnione arkusze zawierają dane osobowe i informacje o zdrowiu ucznia. Przechowuje się je w dokumentacji ucznia zgodnie z zasadami obowiązującymi w szkole. Korzystając z aplikacji KSzOF-SOSW z agentem AI, do modelu trafia wyłącznie treść po usunięciu imienia, nazwiska, PESEL-u, daty urodzenia i adresu – sprawdza to strażnik prywatności przed każdą wysyłką.'));

// Część II – arkusze
children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [run('Część II. Arkusze kwestionariusza')] }));
children.push(body('Każda wersja ma komplet części A–F. Wydrukuj arkusz dla typu szkoły, do której uczęszcza uczeń. W kolumnach 4–0 i N zaznacz jedną odpowiedź w każdym wierszu.'));

const W_ITEM = [4300, 1100, 500, 500, 500, 500, 500, 500, 1238]; // pozycja | ICF | 4 3 2 1 0 N | uwagi
const W_META = [3000, 6638];

D.VERSIONS.forEach((v) => {
  children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, pageBreakBefore: true, children: [run(`Arkusz ${v.short} – ${v.name}`)] }));
  children.push(para([run(v.hint, { italics: true, size: 18, color: '555555' })]));
  children.push(table(W_META, [
    ['Metryczka', ''],
    ['Imię i nazwisko ucznia', ''], ['Klasa / oddział', ''], ['Rok szkolny, data oceny', ''],
    ['Orzeczenie (rodzaj niepełnosprawności)', ''], ['Okres obserwacji', ''], ['Osoby wypełniające (imię, nazwisko, funkcja)', ''],
    ['Źródła informacji', D.SOURCES.filter((s) => s.id !== 'prakt' || v.id === 'bs' || v.id === 'spdp').map((s) => `${BOX} ${s.text}`).join('\n')]
  ].map((r) => r.map((c) => c)), { head: 1 }));
  children.push(gap());

  children.push(h3('A. Aktywność i uczestniczenie – poziom samodzielności'));
  D.itemsFor(v.id).forEach((a) => {
    if (!a.items.length) return;
    const rows = [[`${a.no}. ${a.name} (${a.icf})`, 'ICF', '4', '3', '2', '1', '0', 'N', 'Uwagi']];
    a.items.forEach((x, i) => rows.push([`${a.no}.${i + 1}. ${x.text}`, x.icf, '', '', '', '', '', '', '']));
    rows.push(['Średnia obszaru (0–4) i kwalifikator:', '', '', '', '', '', '', '', '']);
    children.push(table(W_ITEM, rows, { center: [1, 2, 3, 4, 5, 6, 7], bold: [rows.length - 1], fills: { [rows.length - 1]: AREA_FILL }, keep: true }));
    children.push(gap());
  });

  children.push(h3('Profil funkcjonowania'));
  children.push(table([4400, 1300, 1300, 1300, 1338], [
    ['Obszar', 'Ocenione pozycje', 'Średnia (0–4)', '% samodzielności', 'Kwalifikator ICF'],
    ...D.itemsFor(v.id).filter((a) => a.items.length).map((a) => [`${a.no}. ${a.name}`, `…/${a.items.length}`, '', '', '']),
    ['Ogółem', '', '', '', '']
  ], { center: [1, 2, 3, 4], bold: [10] }));
  children.push(gap());

  children.push(h3('B. Funkcje ciała – sygnały obserwowane w szkole'));
  children.push(para([run('0 – nie obserwuje się trudności, 1 – lekkie, 2 – umiarkowane, 3 – znaczne, 4 – całkowite, 8 – trudno określić. Opis zachowań, nie diagnoza.', { size: 18, italics: true })]));
  children.push(table([3900, 1200, 900, 3638], [['Funkcja', 'ICF', 'Ocena', 'Obserwacje'], ...D.BODY.map((b) => [b.name, b.icf, '', ''])], { center: [1, 2] }));
  children.push(gap());

  children.push(h3('C. Czynniki środowiskowe – bariery i ułatwienia'));
  children.push(para([run('−3 bariera znaczna, −2 umiarkowana, −1 lekka, 0 bez wpływu, +1 ułatwienie lekkie, +2 umiarkowane, +3 znaczne.', { size: 18, italics: true })]));
  children.push(table([3900, 1200, 900, 3638], [['Czynnik', 'ICF', 'Ocena', 'Na czym polega'], ...D.ENV.map((e) => [e.name, e.icf, '', ''])], { center: [1, 2] }));
  children.push(gap());

  children.push(h3('D. Mocne strony, zainteresowania i uzdolnienia'));
  children.push(table([3000, 6638], [
    ['Obszar', 'Opis'],
    ['Mocne strony i umiejętności', ''], ['Zainteresowania i uzdolnienia', ''], ['Skuteczne wzmocnienia i motywatory', ''],
    ['Sposób komunikowania się i skuteczne pomoce', ''], ...(v.id === 'bs' || v.id === 'spdp' ? [['Preferencje zawodowe, doświadczenia z praktyk', '']] : [])
  ]));
  children.push(gap());

  children.push(h3('E. Wyniki standaryzowanego KSzOF (wsparcie.gov.pl) – jeśli przeprowadzono'));
  children.push(para([run(`Wersja: ${BOX} I–III  ${BOX} IV–VI  ${BOX} VII–VIII  ${BOX} SPP      Wypełniał(a): ${BOX} nauczyciel  ${BOX} rodzic      Data: ……………`, { size: 18 })]));
  children.push(table([5638, 1300, 1300, 1400], [
    ['Obszar KSzOF', 'Wynik surowy', 'Mj', 'Uwagi'],
    ...D.OFFICIAL.areas.map((o) => [o.name, '', '', '']),
    ['Wynik ogólny', '', '', ''], ['Sten wyniku ogólnego (z podręcznika KSzOF)', '', '', '']
  ], { center: [1, 2], bold: [10, 11] }));
  children.push(para([run('Mj (średnia jednostkowa) = wynik surowy ÷ liczba pozycji w obszarze. Sten 1–4 – wynik niski, 5–7 – przeciętny, 8–10 – wysoki (wyższy wynik = mniej trudności). U uczniów z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym wyniki interpretuje się wyłącznie jakościowo.', { size: 16, italics: true })]));

  children.push(h3('F. Wnioski zespołu'));
  children.push(table([3000, 6638], [
    ['Element', 'Ustalenia zespołu'],
    ['Rekomendowany poziom wsparcia', D.SUPPORT.map((s) => `${BOX} ${s.label}`).join('\n')],
    ['Obszary priorytetowe (pozycje 0–1)', ''], ['Mocne strony do wykorzystania (pozycje 4)', ''],
    ['Bariery do usunięcia, dostosowania', ''], ['Wnioski do IPET / WOPFU', ''], ['Termin kolejnej oceny', ''],
    ['Podpisy zespołu', '\n\n']
  ]));
});

// Część III
children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [run('Część III. Podstawy prawne i merytoryczne')] }));
D.LAW.forEach((l) => children.push(bullet(l)));
children.push(h2('Literatura'));
[
  D.OFFICIAL.citation,
  'Światowa Organizacja Zdrowia (2001). Międzynarodowa Klasyfikacja Funkcjonowania, Niepełnosprawności i Zdrowia (ICF).',
  'Ministerstwo Edukacji, Instytut Badań Edukacyjnych – materiały „Ocena funkcjonalna w procesie wspierania uczniów”, platforma wsparcie.gov.pl.'
].forEach((l) => children.push(bullet(l)));

// ───────────────────────── dokument ─────────────────────────
const heading = (size, before, after) => ({ run: { font: FONT, size, bold: true, color: '1F3A5F' }, paragraph: { spacing: { before, after }, keepNext: true, keepLines: true } });
const doc = new Document({
  creator: 'KSzOF-SOSW',
  title: 'KSzOF-SOSW – Kwestionariusz Szkolnej Oceny Funkcjonalnej dla SOSW',
  description: 'Podręcznik i arkusze do obserwacji funkcjonalnej w obszarach ICF',
  styles: {
    default: { document: { run: { font: FONT, size: 22 }, paragraph: { spacing: { after: 100 } } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...heading(32, 0, 200), paragraph: { ...heading(32, 0, 200).paragraph, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...heading(26, 240, 120), paragraph: { ...heading(26, 240, 120).paragraph, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...heading(22, 200, 80), paragraph: { ...heading(22, 200, 80).paragraph, outlineLevel: 2 } }
    ]
  },
  numbering: {
    config: [
      { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 283 } } } }] },
      { reference: 'steps', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 340 } } } }] }
    ]
  },
  features: { updateFields: true },
  sections: [{
    properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run('KSzOF-SOSW · Kwestionariusz Szkolnej Oceny Funkcjonalnej dla SOSW', { size: 16, color: '777777' })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run('', { size: 16, color: '777777', children: ['Strona ', PageNumber.CURRENT, ' z ', PageNumber.TOTAL_PAGES] })] })] }) },
    children
  }]
});

const out = path.join(__dirname, '..', 'docs', 'KSzOF-SOSW-kwestionariusz.docx');
fs.mkdirSync(path.dirname(out), { recursive: true });
Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(out, buf); console.log('Zapisano', path.relative(process.cwd(), out)); });
