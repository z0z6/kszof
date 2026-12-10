/* KSzOF-SOSW – zadania agenta AI: zbudowanie oceny opisowej z materiału, wygładzenie obszaru, podsumowanie.
 * `run({ system, prompt })` → { text } – dostawca AI (Electron: łańcuch kont; Android: klucz API).
 * Do modelu trafia wyłącznie materiał po pseudonimizacji (privacy.anonymizer) – bez danych osobowych.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./privacy.js'));
  else (root.KS = root.KS || {}).prompts = factory(root.KS.privacy);
})(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';

  const SYSTEM = `Jesteś doświadczonym pedagogiem specjalnym i psychologiem szkolnym w specjalnym ośrodku szkolno-wychowawczym (SOSW).
Pomagasz zespołowi nauczycieli i specjalistów pisać szkolną ocenę funkcjonalną ucznia, opinię o funkcjonowaniu ucznia dla poradni psychologiczno-pedagogicznej oraz wielospecjalistyczną ocenę poziomu funkcjonowania (WOPFU).
Zasady:
- Piszesz po polsku, stylem formalnym, rzeczowym i życzliwym, w trzeciej osobie i czasie teraźniejszym.
- Opisujesz funkcjonowanie w ujęciu biopsychospołecznym ICF: aktywność i uczestniczenie w codziennych sytuacjach szkolnych, z uwzględnieniem barier i ułatwień w środowisku – nie diagnozujesz i nie używasz etykiet.
- Zaczynasz od mocnych stron i tego, co uczeń potrafi; trudności opisujesz konkretnie, przez rodzaj i zakres potrzebnego wsparcia, bez ocen wartościujących (brak postępu nie jest oceniany negatywnie).
- Nie dodajesz faktów, rozpoznań, wyników ani zaleceń, których nie ma w materiale. Nie zmieniasz poziomu funkcjonowania wynikającego z materiału.
- Znaczniki «OSOBA», «IMIĘ» i «NAZWISKO» (także z numerem, np. «IMIĘ-2») przepisujesz dokładnie w tej postaci. «OSOBA» występuje wyłącznie w mianowniku jako podmiot zdania – nie odmieniaj go. Nie zaczynaj każdego zdania od «OSOBA» – stosuj podmiot domyślny.
- Opisujesz obserwowalne zachowania w konkretnych sytuacjach szkolnych: w jakich warunkach uczeń radzi sobie lepiej, co pomaga (ułatwienia), co utrudnia (bariery), jakie wsparcie jest skuteczne. Unikasz opisów statycznych i skupionych wyłącznie na deficytach.
- Nie wpisujesz kodów ICF ani skrótów technicznych; tekst ma być zrozumiały dla rodziców.
- Zachowujesz rodzaj gramatyczny podany w zadaniu.`;

  const genderLabel = (person) => (person && person.gender === 'k' ? 'żeński (uczennica)' : 'męski (uczeń)');

  // Rekurencyjna pseudonimizacja wszystkich tekstów w obiekcie materiału
  function hideDeep(value, hide) {
    if (typeof value === 'string') return hide(value);
    if (Array.isArray(value)) return value.map((x) => hideDeep(x, hide));
    if (value && typeof value === 'object') { const o = {}; for (const [k, v] of Object.entries(value)) o[k] = hideDeep(v, hide); return o; }
    return value;
  }

  const DOC_GUIDE = {
    'Ocena opisowa funkcjonowania': 'Dokument: szkolna ocena opisowa funkcjonowania ucznia (szkolna ocena funkcjonalna). Ma służyć zespołowi do planowania IPET i rodzicom do zrozumienia funkcjonowania dziecka.',
    'Opinia o funkcjonowaniu dla poradni': 'Dokument: opinia szkoły o funkcjonowaniu ucznia dla zespołu orzekającego poradni psychologiczno-pedagogicznej (§ 7 rozporządzenia MEN z 2.03.2026). Musi opisywać codzienne funkcjonowanie w obszarach ICF, trudności, mocne strony i uzdolnienia, działania nauczycieli i specjalistów oraz efekty pomocy psychologiczno-pedagogicznej.',
    'WOPFU – okresowa ocena': 'Dokument: okresowa wielospecjalistyczna ocena poziomu funkcjonowania ucznia (§ 6 rozporządzenia MEN z 9.08.2017). Musi uwzględniać indywidualne potrzeby rozwojowe i edukacyjne, mocne strony, predyspozycje, zainteresowania i uzdolnienia, przyczyny trudności oraz bariery i ograniczenia, zakres wsparcia i ocenę efektywności IPET.'
  };

  function cleanList(v) {
    return (Array.isArray(v) ? v : String(v || '').split(/\n+/)).map((x) => String(x || '').replace(/^[-–•*\d.)\s]+/, '').trim()).filter(Boolean);
  }

  // Agent: buduje całą ocenę opisową z materiału (wybrane opisy, profil, kategorie diagnostyczne, bariery, notatki).
  async function composeDocument(run, { material, person, refName }) {
    const filled = (material.obszary || []).filter((a) => a.wybraneOpisy.length || a.uzupelnienie || a.sredniaSamodzielnosci != null || a.uwagiDoPozycji.length);
    if (!filled.length) throw new Error('Najpierw wypełnij kwestionariusz albo wybierz opisy z banku – agent buduje ocenę na ich podstawie.');
    const an = P.anonymizer(person, refName);
    const M = hideDeep(material, an.hide);
    const prompt = `${DOC_GUIDE[material.rodzajDokumentu] || DOC_GUIDE['Ocena opisowa funkcjonowania']}
Typ szkoły: ${material.typSzkoly}. Rodzaj gramatyczny: ${genderLabel(person)}.
Skala samodzielności w kwestionariuszu: 4 – samodzielnie, 3 – z niewielkim wsparciem, 2 – z częściowym wsparciem, 1 – ze stałym wsparciem, 0 – nie wykonuje.

Materiał od zespołu (JSON):
${JSON.stringify(M, null, 1)}

Zadanie:
1. Dla KAŻDEGO obszaru z materiału (klucz = id obszaru, np. "a1"), w którym są dane (wybrane opisy, wynik kwestionariusza, uwagi), napisz spójny akapit (3–7 zdań). Oprzyj się na wybranych opisach i wynikach pozycji: zacznij od tego, co uczeń robi samodzielnie, potem opisz, w czym i jakiego wsparcia potrzebuje. Uwzględnij uwagi do pozycji i uzupełnienia. Obszary bez danych pomiń.
2. "mocneStrony": akapit o mocnych stronach, predyspozycjach, zainteresowaniach i uzdolnieniach (z materiału).
3. "przyczyny": akapit o trudnościach i ich możliwych przyczynach wyłącznie w świetle materiału (kategorie diagnostyczne, funkcje ciała, bariery środowiskowe) – bez nowych rozpoznań.
4. "potrzeby": akapit o indywidualnych potrzebach rozwojowych i edukacyjnych.
5. "podsumowanie": 4–7 zdań – ogólny obraz funkcjonowania, najmocniejsze i najsłabsze obszary, rekomendowany poziom wsparcia (jeśli podano).
6. "zalecenia": 4–8 konkretnych zaleceń do pracy z uczniem i do IPET, wynikających wprost z opisu (każde jako osobne zdanie).

Zwróć WYŁĄCZNIE obiekt JSON w bloku \`\`\`json o strukturze:
{ "obszary": { "<id obszaru>": "…" }, "mocneStrony": "…", "przyczyny": "…", "potrzeby": "…", "podsumowanie": "…", "zalecenia": ["…"] }`;
    const r = await run({ system: SYSTEM, prompt });
    const json = P.extractJson(r.text);
    const known = new Set((material.obszary || []).map((a) => a.id));
    const areas = {};
    const src = json.obszary || json.areas || {};
    for (const [id, text] of Object.entries(src)) if (known.has(id) && typeof text === 'string' && text.trim()) areas[id] = an.show(text.trim());
    if (!Object.keys(areas).length) throw new Error('Model nie zwrócił opisów obszarów.');
    const txt = (v) => (typeof v === 'string' ? an.show(v.trim()) : '');
    return {
      areas,
      strengths: txt(json.mocneStrony),
      causes: txt(json.przyczyny),
      needs: txt(json.potrzeby),
      summary: txt(json.podsumowanie),
      recommendations: cleanList(json.zalecenia).map((x) => '– ' + an.show(x)).join('\n')
    };
  }

  // Wygładzenie jednego obszaru: opisy z banku → jeden spójny akapit
  async function polishArea(run, { areaName, parts, extra, notes, person, refName }) {
    if (!parts.length && !extra) throw new Error('W tym obszarze nie ma jeszcze żadnych opisów do zredagowania.');
    const an = P.anonymizer(person, refName);
    const prompt = `Obszar funkcjonowania: „${areaName}”. Rodzaj gramatyczny: ${genderLabel(person)}.
${notes ? `Notatki zespołu (uwzględnij tylko to, co dotyczy tego obszaru):\n${an.hide(notes)}\n` : ''}
Poniżej są wybrane opisy podobszarów${extra ? ' i uzupełnienie zespołu' : ''}. Zredaguj je w jeden spójny, płynny akapit: usuń powtórzenia (zwłaszcza powtarzany na początku zdań znacznik osoby), dodaj naturalne łączniki, zachowaj całą treść i poziom funkcjonowania.

${parts.map((x) => `- ${x.subName}: ${an.hide(x.text)}`).join('\n')}${extra ? `\n- Uzupełnienie: ${an.hide(extra)}` : ''}

Zwróć WYŁĄCZNIE obiekt JSON w bloku \`\`\`json: { "tekst": "…" }`;
    const r = await run({ system: SYSTEM, prompt });
    const json = P.extractJson(r.text);
    const text = json.tekst || json.text;
    if (typeof text !== 'string' || !text.trim()) throw new Error('Model nie zwrócił tekstu.');
    return an.show(text.trim());
  }

  async function proposeSummary(run, { sections, docLabel, supportLevel, person, refName, notes }) {
    if (!sections.length) throw new Error('Najpierw uzupełnij opisy obszarów – na ich podstawie powstanie podsumowanie.');
    const an = P.anonymizer(person, refName);
    const prompt = `Na podstawie poniższych części dokumentu „${docLabel}” przygotuj:
1) "summary" – zwięzłe podsumowanie (jeden akapit, 4–7 zdań): mocne strony, główne trudności, ogólny obraz funkcjonowania${supportLevel ? `, rekomendowany poziom wsparcia: ${supportLevel}` : ''};
2) "recommendations" – 4–7 konkretnych zaleceń do dalszej pracy i do IPET, wynikających wprost z opisu (każde jako osobne zdanie).
Rodzaj gramatyczny: ${genderLabel(person)}.
${notes ? `Notatki zespołu:\n${an.hide(notes)}\n` : ''}
${sections.map((s) => `## ${s.name}\n${an.hide(s.text)}`).join('\n\n')}

Zwróć WYŁĄCZNIE obiekt JSON w bloku \`\`\`json: { "summary": "…", "recommendations": ["…"] }`;
    const r = await run({ system: SYSTEM, prompt });
    const json = P.extractJson(r.text);
    const summary = typeof json.summary === 'string' ? an.show(json.summary.trim()) : '';
    const recs = cleanList(json.recommendations).map((x) => an.show(x));
    if (!summary && !recs.length) throw new Error('Model nie zwrócił podsumowania.');
    return { summary, recommendations: recs.map((x) => '– ' + x).join('\n') };
  }

  return { SYSTEM, composeDocument, polishArea, proposeSummary, hideDeep };
});
