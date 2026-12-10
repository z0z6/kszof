/* KSzOF-SOSW – kategorie diagnostyczne do wyboru w ocenie.
 * Wybór zapisuje się w ocenie jako { orzeczenie: [id], dodatkowe: [id], funkcjonalne: [id], …Other, note }.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.KS = root.KS || {}).diag = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const g = (title, prefix, items, extra = {}) => ({ title, prefix, items: items.map(([id, label, text]) => ({ id, label, text: text || label })), ...extra });

  const DIAGNOSTICS = {
    orzeczenie: {
      title: 'Orzeczenie o potrzebie kształcenia specjalnego – rodzaj niepełnosprawności',
      label: 'Orzeczenie o potrzebie kształcenia specjalnego wydane ze względu na',
      groups: [
        g('Niepełnosprawność intelektualna', '', [
          ['ni-lekki', 'w stopniu lekkim', 'niepełnosprawność intelektualną w stopniu lekkim'],
          ['ni-umiarkowany', 'w stopniu umiarkowanym', 'niepełnosprawność intelektualną w stopniu umiarkowanym'],
          ['ni-znaczny', 'w stopniu znacznym', 'niepełnosprawność intelektualną w stopniu znacznym']
        ], { single: true }),
        g('', '', [
          ['autyzm', 'autyzm, w tym zespół Aspergera', 'autyzm, w tym zespół Aspergera'],
          ['ruchowa', 'niepełnosprawność ruchowa, w tym afazja', 'niepełnosprawność ruchową, w tym afazję'],
          ['slabowidzenie', 'słabowidzenie', 'słabowidzenie'],
          ['niewidomy', 'niewidomy', 'niepełnosprawność wzrokową (osoba niewidoma)'],
          ['slabosluch', 'słabosłyszenie', 'słabosłyszenie'],
          ['nieslyszacy', 'niesłyszący', 'niepełnosprawność słuchową (osoba niesłysząca)'],
          ['sprzezone', 'niepełnosprawności sprzężone', 'niepełnosprawności sprzężone'],
          ['niedostosowanie', 'niedostosowanie społeczne', 'niedostosowanie społeczne'],
          ['zagrozenie', 'zagrożenie niedostosowaniem społecznym', 'zagrożenie niedostosowaniem społecznym']
        ])
      ]
    },
    dodatkowe: {
      title: 'Dodatkowe rozpoznania i trudności (z dokumentacji)',
      label: 'Dodatkowe rozpoznania i trudności',
      groups: [
        g('', '', [
          ['down', 'zespół Downa'],
          ['mpd', 'mózgowe porażenie dziecięce'],
          ['padaczka', 'padaczka'],
          ['fasd', 'spektrum płodowych zaburzeń alkoholowych (FASD)'],
          ['adhd', 'ADHD'],
          ['si', 'trudności w przetwarzaniu sensorycznym'],
          ['mowa', 'brak mowy czynnej lub mowa o ograniczonej zrozumiałości'],
          ['emocje', 'zaburzenia emocjonalne i zachowania'],
          ['lekowe', 'zaburzenia lękowe'],
          ['przewlekla', 'choroba przewlekła']
        ])
      ]
    },
    funkcjonalne: {
      title: 'Kategorie funkcjonalne (opis aktualnego funkcjonowania)',
      label: 'Charakterystyka funkcjonalna',
      groups: [
        g('Sposób porozumiewania się', 'porozumiewanie się', [
          ['kom-werbalna', 'mowa czynna', 'mową czynną'],
          ['kom-ograniczona', 'mowa ograniczona', 'mową ograniczoną do prostych wypowiedzi'],
          ['kom-aac', 'AAC', 'z wykorzystaniem komunikacji wspomagającej i alternatywnej (AAC)'],
          ['kom-przedsymb', 'przedsymboliczne', 'na poziomie przedsymbolicznym (zachowanie, mimika, gest)']
        ], { single: true }),
        g('Poruszanie się', 'poruszanie się', [
          ['mob-samodz', 'samodzielne', 'samodzielne'],
          ['mob-pomoc', 'z pomocą lub sprzętem', 'z pomocą osoby lub sprzętu ortopedycznego'],
          ['mob-wozek', 'na wózku', 'na wózku inwalidzkim']
        ], { single: true }),
        g('Samoobsługa', 'samoobsługa', [
          ['sam-pelna', 'samodzielna', 'samodzielna'],
          ['sam-czesciowa', 'częściowo samodzielna', 'częściowo samodzielna, z pomocą w wybranych czynnościach'],
          ['sam-zalezna', 'zależna od pomocy', 'w dużym stopniu zależna od pomocy dorosłego']
        ], { single: true }),
        g('Wymagane wsparcie w szkole', '', [
          ['wsp-pomoc', 'pomoc nauczyciela', 'wsparcie pomocy nauczyciela'],
          ['wsp-nauczyciel', 'nauczyciel współorganizujący', 'wsparcie nauczyciela współorganizującego kształcenie'],
          ['wsp-internat', 'internat / grupa wychowawcza', 'pobyt w internacie lub grupie wychowawczej ośrodka'],
          ['wsp-sprzet', 'sprzęt specjalistyczny', 'korzystanie ze sprzętu specjalistycznego i pomocy dydaktycznych'],
          ['wsp-trener', 'trener pracy', 'wsparcie trenera pracy podczas praktyk']
        ])
      ]
    }
  };

  // Tekst jednej rubryki, np. „autyzm, w tym zespół Aspergera; niepełnosprawność intelektualną w stopniu lekkim”.
  function diagText(kind, selected, other) {
    const def = DIAGNOSTICS[kind];
    if (!def) return '';
    const ids = new Set(Array.isArray(selected) ? selected : selected ? [selected] : []);
    const parts = [];
    for (const grp of def.groups) {
      const texts = grp.items.filter((x) => ids.has(x.id)).map((x) => x.text);
      if (!texts.length) continue;
      if (grp.prefix) parts.push(`${grp.prefix}: ${texts.join(', ')}`);
      else parts.push(...texts);
    }
    const extra = String(other || '').trim();
    if (extra) parts.push(extra);
    return parts.join('; ');
  }

  function emptyDiagnosis() {
    return { orzeczenie: [], dodatkowe: [], funkcjonalne: [], orzeczenieOther: '', dodatkoweOther: '', funkcjonalneOther: '', note: '' };
  }

  // Wybór w grupie pojedynczego wyboru usuwa inne elementy tej grupy.
  function toggle(kind, selected, id) {
    const def = DIAGNOSTICS[kind];
    const set = new Set(selected || []);
    const grp = def.groups.find((x) => x.items.some((i) => i.id === id));
    if (set.has(id)) set.delete(id);
    else {
      if (grp && grp.single) grp.items.forEach((i) => set.delete(i.id));
      set.add(id);
    }
    return [...set];
  }

  // Sugerowana wersja kwestionariusza na podstawie orzeczenia
  function suggestVersion(diagnosis, schoolType) {
    const o = new Set((diagnosis && diagnosis.orzeczenie) || []);
    const deep = o.has('ni-umiarkowany') || o.has('ni-znaczny');
    if (schoolType === 'spdp') return 'spdp';
    if (schoolType === 'bs') return 'bs';
    return deep ? 'spf' : 'sp';
  }

  return { DIAGNOSTICS, diagText, emptyDiagnosis, toggle, suggestVersion };
});
