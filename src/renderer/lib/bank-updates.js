/* KSzOF-SOSW – aktualizacja zapisanego banku opisów do nowszej wersji domyślnej.
 * Zmienia tylko teksty, których użytkownik nie edytował (równe dawnym tekstom domyślnym).
 * 1.1: nazwy obszarów zgodne z § 7 ust. 7 rozp. MEN z 2.03.2026; opisy poziomów 0–1 w języku funkcjonalnym
 * (warunki, ułatwienia, wsparcie zamiast samych deficytów); poprawki form rodzajowych.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./bank.js'));
  else (root.KS = root.KS || {}).bankUpdates = factory(root.KS.bank);
})(typeof self !== 'undefined' ? self : this, function (B) {
  'use strict';
  const OLD_CATS = {
    "a4": "Motoryka i poruszanie się",
    "a9": "Życie w społeczności lokalnej"
  };
  const OLD_TEXTS = {
    "a1-uwaga-L1": "Uwaga ma charakter głównie mimowolny. {osoba} skupia się na zadaniu przez krótką chwilę, wyłącznie przy bezpośrednim, indywidualnym kontakcie z dorosłym.",
    "a1-uwaga-L0": "Na obecnym etapie {osoba} nie utrzymuje uwagi na zadaniu nawet przy indywidualnym wsparciu; reaguje głównie na silne, atrakcyjne bodźce.",
    "a1-uczenie-L1": "Przyswajanie nowych umiejętności przebiega bardzo powoli i wymaga prowadzenia krok po kroku, często z pomocą fizyczną; umiejętności nieutrwalone szybko zanikają.",
    "a1-uczenie-L0": "Na obecnym etapie {osoba} nie przyswaja nowych umiejętności w sposób trwały; podejmowane próby wymagają pełnej pomocy dorosłego.",
    "a1-czytanie-L0": "Na obecnym etapie {osoba} nie rozpoznaje liter, wyrazów ani symboli graficznych.",
    "a1-pisanie-L0": "Na obecnym etapie {osoba} nie podejmuje czynności pisania ani rysowania po śladzie.",
    "a1-liczenie-L0": "Na obecnym etapie {osoba} nie posługuje się pojęciem liczby.",
    "a1-problemy-L0": "Na obecnym etapie {osoba} nie sygnalizuje wyborów ani trudności w sposób czytelny dla otoczenia.",
    "a2-zadania-L0": "Na obecnym etapie {osoba} nie podejmuje zadań mimo udzielanego wsparcia.",
    "a2-organizacja-L0": "Na obecnym etapie {osoba} nie orientuje się w planie zajęć i nie uczestniczy w organizacji pracy.",
    "a2-zmiana-L0": "Na obecnym etapie {osoba} reaguje na zmiany i wymagania w sposób, którego nie udaje się wyciszyć mimo wsparcia.",
    "a2-zachowanie-L1": "Zachowania trudne pojawiają się często; ich wyciszenie wymaga stałej obecności i bezpośredniej pomocy dorosłego.",
    "a2-zachowanie-L0": "Na obecnym etapie {osoba} nie kontroluje swoich reakcji mimo udzielanego wsparcia.",
    "a2-grupa-L0": "Na obecnym etapie {osoba} nie podejmuje zadań w obecności grupy.",
    "a3-rozumienie-L0": "Na obecnym etapie {osoba} nie reaguje w sposób czytelny na komunikaty słowne ani obrazkowe.",
    "a3-wyrazanie-L0": "Na obecnym etapie {osoba} nie przekazuje potrzeb w sposób intencjonalny i czytelny dla otoczenia.",
    "a3-rozmowa-L0": "Na obecnym etapie {osoba} nie wchodzi w wymianę komunikatów z innymi.",
    "a4-duza-L0": "Na obecnym etapie {osoba} nie zmienia samodzielnie pozycji ciała i jest w pełni zależ[ny|na] od pomocy przy przemieszczaniu się.",
    "a4-mala-L0": "Na obecnym etapie {osoba} nie wykonuje celowych czynności manualnych.",
    "a4-narzedzia-L0": "Na obecnym etapie {osoba} nie posługuje się narzędziami.",
    "a5-higiena-L1": "Czynności higieniczne wykonywane są z pomocą fizyczną dorosłego; {osoba} współpracuje w wybranych czynnościach.",
    "a5-higiena-L0": "Na obecnym etapie {osoba} jest w pełni zależ[ny|na] od pomocy w zakresie higieny i korzystania z toalety.",
    "a5-ubieranie-L0": "Na obecnym etapie {osoba} nie współpracuje przy ubieraniu i rozbieraniu.",
    "a5-jedzenie-L0": "Na obecnym etapie {osoba} jest karmi[ony|ona] przez dorosłego.",
    "a5-zdrowie-L1": "{osoba} nie rozpoznaje zagrożeń; o samopoczuciu dorosły wnioskuje z zachowania – wymaga stałego nadzoru.",
    "a6-posilki-L0": "Na obecnym etapie {osoba} nie uczestniczy w czynnościach domowych.",
    "a7-kontakt-L1": "{osoba} toleruje kontakt inicjowany przez znane osoby; nie różnicuje w zachowaniu osób bliskich i obcych.",
    "a7-kontakt-L0": "Na obecnym etapie {osoba} unika kontaktu z innymi lub nie reaguje na podejmowane próby kontaktu.",
    "a7-zasady-L1": "Przestrzeganie zasad wymaga stałego prowadzenia przez dorosłego.",
    "a7-zasady-L0": "Na obecnym etapie {osoba} nie stosuje się do zasad grupy mimo wsparcia.",
    "a7-emocje-L1": "{osoba} reaguje na konflikty bardzo silnie; wyciszenie następuje dopiero po bezpośredniej interwencji dorosłego.",
    "a8-uczen-L0": "Na obecnym etapie {osoba} nie uczestniczy w zajęciach w sposób czynny.",
    "a8-praca-L0": "Na obecnym etapie {osoba} nie podejmuje czynności związanych z przygotowaniem do pracy.",
    "a8-preferencje-L3": "{osoba} wskazuje lubiane czynności i rodzaje pracy, choć jej uzasadnienie wymaga pytań pomocniczych.",
    "a9-udzial-L0": "Na obecnym etapie {osoba} nie uczestniczy w wydarzeniach poza klasą lub grupą.",
    "a9-prawa-L1": "{osoba} nie rozpoznaje zagrożeń w społeczności – wymaga stałej opieki."
  };

  function upgradeLibrary(lib) {
    if (!Array.isArray(lib)) return 0;
    const cur = new Map();
    const curCats = new Map(B.LIBRARY.map((c) => [c.id, c.name]));
    for (const c of B.LIBRARY) for (const s of c.subs) for (const v of s.variants) cur.set(v.id, v.text);
    let n = 0;
    for (const c of lib) {
      if (OLD_CATS[c.id] && c.name === OLD_CATS[c.id]) { c.name = curCats.get(c.id); n++; }
      for (const s of c.subs || []) for (const v of s.variants || []) {
        if (OLD_TEXTS[v.id] && v.text === OLD_TEXTS[v.id] && cur.has(v.id)) { v.text = cur.get(v.id); n++; }
      }
    }
    return n;
  }
  return { upgradeLibrary };
});
