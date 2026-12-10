'use strict';
// Domyślne szablony szkół w ośrodku (SOSW). Wszystkie pola można zmienić w Ustawieniach → Szkoły.
//   version     – domyślna wersja kwestionariusza (sp | spf | bs | spdp)
//   refStyle    – jak opisy nazywają ucznia (klucz z ocena.REF_STYLES)
//   institution – nagłówek dokumentu (nazwa i adres szkoły, każda linia osobno); puste = dane z profilu
//   extraFields – dodatkowe rubryki danych ucznia drukowane w metryczce

const preset = (id, name, fullName, o) => ({
  id, name, fullName,
  institution: '', city: '', signature: '',
  version: 'sp', refStyle: 'imie', place: 'w szkole', extraFields: [],
  ...o
});

const PRESETS = [
  preset('sp', 'SP', 'Szkoła Podstawowa Specjalna', { version: 'sp' }),
  preset('spf', 'SP – NI umiarkowana/znaczna', 'Szkoła Podstawowa Specjalna – oddziały dla uczniów z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym', { version: 'spf' }),
  preset('bs', 'BS I st.', 'Branżowa Szkoła I Stopnia Specjalna', { version: 'bs', extraFields: ['Zawód'] }),
  preset('spdp', 'SPdP', 'Szkoła Specjalna Przysposabiająca do Pracy', { version: 'spdp', extraFields: ['Miejsce praktyk wspomaganych'] })
];

module.exports = { PRESETS, preset };
