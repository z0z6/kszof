/* KSzOF-SOSW – dane narzędzia (jedno źródło dla kwestionariusza .docx, aplikacji desktopowej i Androida).
 *
 * Narzędzie autorskie, oparte na obszarach aktywności i uczestniczenia ICF (WHO) wskazanych w § 7 ust. 7
 * rozporządzenia Ministra Edukacji z 2 marca 2026 r. w sprawie orzeczeń i opinii wydawanych przez zespoły
 * orzekające działające w publicznych poradniach psychologiczno-pedagogicznych (Dz.U. 2026 poz. 428).
 * Nie jest standaryzowanym Kwestionariuszem Szkolnej Oceny Funkcjonalnej (Gajdzica i in., 2024; wsparcie.gov.pl)
 * i nie zawiera jego pozycji. Wyniki tamtego narzędzia wpisuje się w osobnej części (OFFICIAL).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.KS = root.KS || {}).data = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const META = {
    short: 'KSzOF-SOSW',
    name: 'Kwestionariusz Szkolnej Oceny Funkcjonalnej dla specjalnego ośrodka szkolno-wychowawczego',
    edition: 'wydanie 1.0, grudzień 2026',
    stateOfLaw: 'stan prawny na 10 grudnia 2026 r.'
  };

  // Wersje kwestionariusza – typ szkoły / program
  const VERSIONS = [
    { id: 'sp', short: 'SP', name: 'Szkoła podstawowa specjalna', hint: 'kl. I–VIII, podstawa programowa kształcenia ogólnego (m.in. uczniowie z niepełnosprawnością intelektualną w stopniu lekkim, z autyzmem, ze sprzężeniami)' },
    { id: 'spf', short: 'SP-F', name: 'Szkoła podstawowa specjalna – program funkcjonalny', hint: 'uczniowie z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym (podstawa programowa – Dz.U. 2026 poz. 378, zał. nr 3)' },
    { id: 'bs', short: 'BS', name: 'Branżowa szkoła I stopnia specjalna', hint: 'kształcenie zawodowe, m.in. uczniowie z niepełnosprawnością intelektualną w stopniu lekkim (Dz.U. 2026 poz. 1012, zał. nr 1)' },
    { id: 'spdp', short: 'SPdP', name: 'Szkoła specjalna przysposabiająca do pracy', hint: 'uczniowie z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym oraz ze sprzężeniami (Dz.U. 2026 poz. 1012, zał. nr 2)' }
  ];

  // Skala poziomu samodzielności (wykonanie w aktualnym środowisku szkolnym).
  // qualifier = kwalifikator ICF trudności (0 – brak … 4 – całkowita).
  const SCALE = [
    { value: 4, label: 'samodzielnie', long: 'wykonuje samodzielnie, adekwatnie do sytuacji, bez pomocy', qualifier: 0 },
    { value: 3, label: 'z niewielkim wsparciem', long: 'wykonuje po przypomnieniu, ukierunkowaniu słownym lub z drobną pomocą', qualifier: 1 },
    { value: 2, label: 'z częściowym wsparciem', long: 'wykonuje z pokazem, gestem, pomocą wizualną albo częściową pomocą dorosłego', qualifier: 2 },
    { value: 1, label: 'ze stałym wsparciem', long: 'wykonuje tylko wspólnie z dorosłym, z pomocą fizyczną lub prowadzeniem krok po kroku', qualifier: 3 },
    { value: 0, label: 'nie wykonuje', long: 'nie podejmuje lub nie wykonuje mimo udzielanego wsparcia', qualifier: 4 }
  ];
  const NA = { value: 'N', label: 'nie obserwowano / nie dotyczy' };

  const QUALIFIERS = [
    { value: 0, label: 'brak trudności', range: '0–4%' },
    { value: 1, label: 'lekkie trudności', range: '5–24%' },
    { value: 2, label: 'umiarkowane trudności', range: '25–49%' },
    { value: 3, label: 'znaczne trudności', range: '50–95%' },
    { value: 4, label: 'całkowite trudności', range: '96–100%' }
  ];

  const ALL = ['sp', 'spf', 'bs', 'spdp'];
  const it = (id, icf, text, v = ALL, hint) => ({ id, icf, text, v, hint: hint || '' });

  // Obszary aktywności i uczestniczenia (ICF, rozdziały d1–d9)
  const AREAS = [
    {
      id: 'a1', official: 'a', no: 1, icf: 'd1', name: 'Uczenie się i stosowanie wiedzy',
      law: 'zaangażowanie, tempo, koncentracja, samodzielność, styl uczenia się, czytanie, pisanie, liczenie',
      items: [
        it('a1.1', 'd160', 'Skupia uwagę na zadaniu przez czas odpowiedni do wieku i rodzaju zadania.'),
        it('a1.2', 'd110–d115', 'Celowo obserwuje i słucha – śledzi pokaz, wypowiedź nauczyciela lub materiał na tablicy.'),
        it('a1.3', 'd130–d135', 'Naśladuje i powtarza czynności pokazane przez dorosłego.', ['spf', 'spdp', 'sp']),
        it('a1.4', 'd155', 'Opanowuje nowe umiejętności i wykorzystuje je w podobnych sytuacjach.'),
        it('a1.5', 'd155', 'Pamięta poznane wiadomości i czynności po kilku dniach i stosuje je bez ponownego instruktażu.'),
        it('a1.6', 'd166', 'Czyta ze zrozumieniem teksty odpowiednie do etapu edukacyjnego.', ['sp', 'bs']),
        it('a1.7', 'd140, d166', 'Rozpoznaje i rozumie znaki, symbole, piktogramy oraz napisy użytkowe (np. WC, WYJŚCIE, nazwy produktów).', ['spf', 'spdp', 'bs']),
        it('a1.8', 'd170', 'Pisze czytelnie i zrozumiale teksty odpowiednie do etapu edukacyjnego.', ['sp', 'bs']),
        it('a1.9', 'd145, d170', 'Pisze lub odwzorowuje swoje imię, nazwisko i podstawowe dane; wypełnia proste formularze.', ['spf', 'spdp', 'bs']),
        it('a1.10', 'd172', 'Wykonuje obliczenia i rozwiązuje zadania matematyczne odpowiednie do etapu edukacyjnego.', ['sp', 'bs']),
        it('a1.11', 'd150, d172', 'Posługuje się liczbami w codziennych sytuacjach – liczy przedmioty, rozpoznaje nominały, odczytuje godzinę lub daty.', ['spf', 'spdp', 'bs']),
        it('a1.12', 'd175', 'Rozwiązuje problemy – zauważa trudność, próbuje różnych sposobów, w porę prosi o pomoc.'),
        it('a1.13', 'd177', 'Podejmuje decyzje i dokonuje wyborów spośród kilku możliwości, biorąc pod uwagę ich skutki.')
      ]
    },
    {
      id: 'a2', official: 'b', no: 2, icf: 'd2', name: 'Ogólne zadania i obowiązki',
      law: 'organizacja pracy, radzenie sobie ze zmianami w planie lekcji, punktualność, frekwencja',
      items: [
        it('a2.1', 'd210', 'Podejmuje zadanie po poleceniu skierowanym do całej grupy.'),
        it('a2.2', 'd220', 'Wykonuje zadanie złożone z kilku kroków, zachowując ich kolejność.'),
        it('a2.3', 'd2102', 'Przygotowuje miejsce pracy i potrzebne przybory, a po pracy je porządkuje.'),
        it('a2.4', 'd2103', 'Kończy rozpoczęte zadanie w wyznaczonym czasie.'),
        it('a2.5', 'd230', 'Funkcjonuje zgodnie z planem dnia lub planem lekcji (także planem obrazkowym).'),
        it('a2.6', 'd2304', 'Przyjmuje zmiany w planie, zastępstwa i nowe sytuacje bez nasilonego niepokoju.'),
        it('a2.7', 'd240', 'Radzi sobie z wymaganiami, porażką i krytyką w sposób akceptowany społecznie.'),
        it('a2.8', 'd250', 'Kieruje własnym zachowaniem – reguluje emocje i reakcje w trudnych sytuacjach.'),
        it('a2.9', 'd2205', 'Wykonuje zadania wspólnie z innymi – w parze lub w grupie.'),
        it('a2.10', 'd230', 'Przychodzi punktualnie, regularnie uczęszcza na zajęcia i przestrzega czasu ich trwania.', ['bs', 'spdp', 'sp'])
      ]
    },
    {
      id: 'a3', official: 'c', no: 3, icf: 'd3', name: 'Porozumiewanie się',
      law: 'język, komunikacja werbalna i niewerbalna, rozumienie poleceń, prowadzenie dialogu',
      items: [
        it('a3.1', 'd310', 'Rozumie proste komunikaty słowne w codziennych sytuacjach.'),
        it('a3.2', 'd310', 'Rozumie dłuższe wypowiedzi i polecenia złożone z kilku części.', ['sp', 'bs']),
        it('a3.3', 'd315', 'Rozumie komunikaty niewerbalne – gesty, mimikę, ton głosu.'),
        it('a3.4', 'd315', 'Rozumie komunikaty przekazywane za pomocą obrazów, symboli lub piktogramów.', ['spf', 'spdp']),
        it('a3.5', 'd330, d340', 'Wyraża potrzeby, wybory i odmowę w sposób zrozumiały dla otoczenia – mową lub komunikacją wspomagającą.'),
        it('a3.6', 'd330', 'Buduje wypowiedzi odpowiednie do sytuacji – opowiada, relacjonuje, zadaje pytania.'),
        it('a3.7', 'd340–d350', 'Posługuje się komunikacją wspomagającą i alternatywną (gesty, symbole, komunikator) – jeśli ją stosuje.', ['spf', 'spdp']),
        it('a3.8', 'd350', 'Prowadzi rozmowę – rozpoczyna ją, podtrzymuje i kończy, zachowuje naprzemienność.'),
        it('a3.9', 'd355', 'Uczestniczy w dyskusji, przedstawia i uzasadnia swoje zdanie.', ['sp', 'bs']),
        it('a3.10', 'd360', 'Korzysta z telefonu, komunikatorów i innych urządzeń do porozumiewania się.')
      ]
    },
    {
      id: 'a4', official: 'd', no: 4, icf: 'd4', name: 'Motoryka, poruszanie się, w tym mobilność i aktywność manualna',
      law: 'sprawność, koordynacja, grafomotoryka',
      items: [
        it('a4.1', 'd410–d415', 'Zmienia i utrzymuje pozycję ciała odpowiednią do zajęć.'),
        it('a4.2', 'd450–d460', 'Przemieszcza się po budynku i terenie szkoły (także z użyciem sprzętu).'),
        it('a4.3', 'd455', 'Wykonuje złożone czynności ruchowe – biega, skacze, rzuca i łapie.'),
        it('a4.4', 'd440', 'Wykonuje precyzyjne ruchy dłoni – chwyta, manipuluje drobnymi przedmiotami.'),
        it('a4.5', 'd440–d445', 'Posługuje się narzędziem pisarskim, nożyczkami i innymi przyborami szkolnymi.'),
        it('a4.6', 'd430', 'Podnosi, przenosi i odkłada przedmioty bezpiecznie.', ['spf', 'spdp', 'bs']),
        it('a4.7', 'd440–d445', 'Posługuje się narzędziami i urządzeniami w pracowni lub warsztacie.', ['bs', 'spdp']),
        it('a4.8', 'd460–d470', 'Porusza się po okolicy i korzysta ze środków transportu.', ['bs', 'spdp', 'spf'])
      ]
    },
    {
      id: 'a5', official: 'e', no: 5, icf: 'd5', name: 'Dbanie o siebie, samoobsługa i samodzielność',
      law: 'samoobsługa, higiena, dbanie o zdrowie i bezpieczeństwo',
      items: [
        it('a5.1', 'd510', 'Myje i osusza ręce, twarz oraz ciało.'),
        it('a5.2', 'd530', 'Samodzielnie korzysta z toalety i dba o higienę intymną.'),
        it('a5.3', 'd540', 'Ubiera się i rozbiera, dobierając strój do pogody i sytuacji.'),
        it('a5.4', 'd550–d560', 'Je i pije w sposób kulturalny, posługuje się sztućcami.'),
        it('a5.5', 'd520', 'Dba o wygląd – fryzurę, zęby, czystość ubrania.'),
        it('a5.6', 'd570', 'Dba o zdrowie – sygnalizuje ból i złe samopoczucie, przestrzega zaleceń.'),
        it('a5.7', 'd571', 'Dba o własne bezpieczeństwo – rozpoznaje zagrożenia i unika ich.'),
        it('a5.8', 'd570', 'Dba o zdrowie i higienę związane z dojrzewaniem.', ['bs', 'spdp', 'sp'])
      ]
    },
    {
      id: 'a6', official: 'f', no: 6, icf: 'd6', name: 'Życie domowe',
      law: 'w miarę dostępnych informacji – we współpracy z rodziną oraz w internacie lub grupie wychowawczej',
      items: [
        it('a6.1', 'd630', 'Pomaga w przygotowaniu prostych posiłków, nakrywa do stołu i po nim sprząta.'),
        it('a6.2', 'd640', 'Utrzymuje porządek w swoich rzeczach, szafce, pokoju.'),
        it('a6.3', 'd640', 'Wykonuje proste prace domowe – zmywa, odkurza, segreguje i pierze ubrania.', ['spf', 'spdp', 'bs']),
        it('a6.4', 'd620', 'Robi zakupy według listy lub planu.'),
        it('a6.5', 'd650', 'Dba o rzeczy osobiste, sprzęt i przybory.'),
        it('a6.6', 'd650–d660', 'Pomaga innym domownikom, opiekuje się roślinami lub zwierzętami.', ['spf', 'spdp'])
      ]
    },
    {
      id: 'a7', official: 'g', no: 7, icf: 'd7', name: 'Wzajemne kontakty i związki międzyludzkie',
      law: 'relacje z rówieśnikami i dorosłymi, przestrzeganie zasad, rozwiązywanie konfliktów',
      items: [
        it('a7.1', 'd7200', 'Nawiązuje kontakt z rówieśnikami.'),
        it('a7.2', 'd740', 'Nawiązuje kontakt z dorosłymi, zachowując dystans odpowiedni do sytuacji.'),
        it('a7.3', 'd710', 'Okazuje szacunek, życzliwość i zainteresowanie innymi.'),
        it('a7.4', 'd720', 'Przestrzega zasad i norm obowiązujących w grupie.'),
        it('a7.5', 'd7202', 'Rozwiązuje konflikty bez agresji; przyjmuje uwagi.'),
        it('a7.6', 'd750', 'Utrzymuje relacje koleżeńskie lub przyjacielskie.'),
        it('a7.7', 'd730, d7504', 'Odróżnia osoby bliskie, znajome i obce; zachowuje granice w kontaktach.'),
        it('a7.8', 'd710', 'Rozpoznaje i nazywa emocje własne oraz innych osób.'),
        it('a7.9', 'd7203', 'Współpracuje w grupie – czeka na swoją kolej, dzieli się, pomaga.')
      ]
    },
    {
      id: 'a8', official: 'prog', no: 8, icf: 'd8', name: 'Edukacja szkolna i przygotowanie do pracy',
      law: 'rola ucznia, realizacja programu nauczania, przygotowanie zawodowe, podstawy ekonomii',
      items: [
        it('a8.1', 'd820', 'Aktywnie uczestniczy w zajęciach edukacyjnych.'),
        it('a8.2', 'd820', 'Realizuje wymagania programowe z zastosowaniem dostosowań.', ['sp', 'bs']),
        it('a8.3', 'd820', 'Wywiązuje się z obowiązków ucznia – zadań domowych, przynoszenia przyborów.', ['sp', 'bs']),
        it('a8.4', 'd820', 'Korzysta z przysługujących dostosowań i pomocy; wie, o co może poprosić.'),
        it('a8.5', 'd825, d840', 'Wykonuje zadania w pracowni lub warsztacie zgodnie z instrukcją.', ['bs', 'spdp', 'spf']),
        it('a8.6', 'd825, d840', 'Przestrzega zasad bezpieczeństwa i higieny pracy.', ['bs', 'spdp']),
        it('a8.7', 'd845–d850', 'Utrzymuje tempo i jakość pracy przez wyznaczony czas.', ['bs', 'spdp']),
        it('a8.8', 'd840', 'Uczestniczy w praktykach zawodowych lub zajęciach u pracodawcy (praktyki wspomagane).', ['bs', 'spdp']),
        it('a8.9', 'd860', 'Posługuje się pieniędzmi – płaci, sprawdza resztę, planuje drobne wydatki.', ['spf', 'spdp', 'bs']),
        it('a8.10', 'd845', 'Zna swoje zainteresowania, mocne strony i preferencje zawodowe.', ['bs', 'spdp', 'sp'])
      ]
    },
    {
      id: 'a9', official: 'g', no: 9, icf: 'd9', name: 'Życie w społeczności szkolnej i lokalnej',
      law: 'uczestnictwo w życiu szkoły i społeczności, czas wolny, prawa obywatelskie',
      items: [
        it('a9.1', 'd910', 'Uczestniczy w uroczystościach i wydarzeniach szkolnych oraz lokalnych.'),
        it('a9.2', 'd920', 'Organizuje czas wolny i rozwija swoje zainteresowania.'),
        it('a9.3', 'd910', 'Korzysta z miejsc i usług w społeczności – sklepu, biblioteki, przychodni, urzędu.', ['spf', 'spdp', 'bs']),
        it('a9.4', 'd940–d950', 'Zna swoje prawa i obowiązki; wie, gdzie szukać pomocy.', ['bs', 'spdp', 'sp']),
        it('a9.5', 'd910', 'Rozpoznaje zagrożenia w otoczeniu i w sieci; wie, jak się zachować.'),
        it('a9.6', 'd920', 'Uczestniczy w zajęciach sportowych, kulturalnych lub rekreacyjnych.')
      ]
    }
  ];

  // Obszary z § 7 ust. 7 pkt 1 lit. b rozporządzenia MEN z 2.03.2026 (opinia szkoły) i pkt 2 (trudności w realizacji programu).
  // areas – obszary KSzOF-SOSW, które składają się na dany obszar urzędowy.
  const OFFICIAL_AREAS = [
    { id: 'a', name: 'Uczenie się i stosowanie wiedzy', areas: ['a1'] },
    { id: 'b', name: 'Ogólne zadania i obowiązki', areas: ['a2'] },
    { id: 'c', name: 'Porozumiewanie się', areas: ['a3'] },
    { id: 'd', name: 'Motoryka, poruszanie się, w tym mobilność i aktywność manualna', areas: ['a4'] },
    { id: 'e', name: 'Dbanie o siebie, samoobsługa i samodzielność', areas: ['a5'] },
    { id: 'f', name: 'Życie domowe', areas: ['a6'] },
    { id: 'g', name: 'Wzajemne kontakty i związki międzyludzkie, życie w społeczności szkolnej i lokalnej', areas: ['a7', 'a9'] }
  ];
  const PROGRAM_AREA = { id: 'prog', name: 'Zakres i rodzaj trudności w realizacji programu nauczania', areas: ['a8'] };

  // Zasady formułowania opisu – wspólne dla wskazówek MEN/kuratoriów/poradni (2026) i modelu ICF
  const WRITING_RULES = [
    'Opisuj codzienne funkcjonowanie w naturalnych sytuacjach szkolnych – to, co uczeń robi, a nie wyniki pojedynczego badania.',
    'Zaczynaj od mocnych stron i zainteresowań; trudności opisuj konkretnie: w jakich sytuacjach się pojawiają i jak wpływają na udział w zajęciach.',
    'Wskazuj warunki: co pomaga (ułatwienia, skuteczne wsparcie), a co utrudnia (bariery w otoczeniu – np. hałas, światło, postawy rówieśników).',
    'Łącz zachowanie z jego kontekstem i skutkiem (sytuacja → zachowanie → co z tego wynika); pytaj „jak funkcjonuje i czego potrzebuje”, a nie „co jest nie tak”.',
    'Unikaj etykiet, ocen wartościujących, opisów skupionych wyłącznie na deficytach i opisów statycznych, bez odniesienia do zadań i otoczenia.',
    'Nie wpisuj w opisie kodów ICF – obszary ICF porządkują opis, a język ma być zrozumiały dla rodziców i specjalistów.',
    'Traktuj opis jako etap procesu: kończ go praktycznymi wnioskami do dalszej pracy.'
  ];

  // Funkcje ciała istotne edukacyjnie – nauczyciel zaznacza OBSERWOWANE sygnały (to nie diagnoza).
  const BODY = [
    { id: 'b130', icf: 'b130', name: 'Energia i napęd (motywacja, zmęczenie)' },
    { id: 'b134', icf: 'b134', name: 'Sen (senność na zajęciach)' },
    { id: 'b140', icf: 'b140', name: 'Uwaga' },
    { id: 'b144', icf: 'b144', name: 'Pamięć' },
    { id: 'b152', icf: 'b152', name: 'Funkcje emocjonalne' },
    { id: 'b156', icf: 'b156', name: 'Percepcja i przetwarzanie bodźców zmysłowych' },
    { id: 'b164', icf: 'b164', name: 'Funkcje poznawcze wyższego rzędu (planowanie, elastyczność)' },
    { id: 'b167', icf: 'b167', name: 'Funkcje językowe' },
    { id: 'b210', icf: 'b210', name: 'Widzenie' },
    { id: 'b230', icf: 'b230', name: 'Słyszenie' },
    { id: 'b320', icf: 'b320', name: 'Artykulacja' },
    { id: 'b760', icf: 'b760–b765', name: 'Kontrola ruchów dowolnych, ruchy mimowolne' }
  ];
  const BODY_SCALE = [
    { value: 0, label: 'nie obserwuje się trudności' },
    { value: 1, label: 'lekkie' },
    { value: 2, label: 'umiarkowane' },
    { value: 3, label: 'znaczne' },
    { value: 4, label: 'całkowite' },
    { value: 8, label: 'trudno określić' }
  ];

  // Czynniki środowiskowe (ICF e1–e5): bariery (−) i ułatwienia (+)
  const ENV = [
    { id: 'e115', icf: 'e115, e120', name: 'Sprzęt i produkty do codziennego funkcjonowania i poruszania się' },
    { id: 'e125', icf: 'e125', name: 'Sprzęt i technologie do komunikacji (w tym AAC)' },
    { id: 'e130', icf: 'e130', name: 'Pomoce dydaktyczne i technologie do nauki' },
    { id: 'e150', icf: 'e150', name: 'Budynek i przestrzeń szkoły (dostępność, oznaczenia)' },
    { id: 'e250', icf: 'e240, e250', name: 'Hałas, światło i inne bodźce w sali' },
    { id: 'e310', icf: 'e310', name: 'Rodzina – wsparcie i współpraca' },
    { id: 'e320', icf: 'e320, e325', name: 'Rówieśnicy i koledzy z klasy lub grupy' },
    { id: 'e330', icf: 'e330', name: 'Nauczyciele i wychowawcy' },
    { id: 'e340', icf: 'e340', name: 'Pomoc nauczyciela, asystent, personel opiekuńczy' },
    { id: 'e355', icf: 'e355', name: 'Specjaliści (psycholog, pedagog, logopeda, terapeuci)' },
    { id: 'e4', icf: 'e410–e460', name: 'Postawy otoczenia wobec ucznia' },
    { id: 'e585', icf: 'e585', name: 'Organizacja kształcenia (plan zajęć, liczebność oddziału, dostosowania)' },
    { id: 'e580', icf: 'e575, e580', name: 'Opieka zdrowotna i wsparcie społeczne' }
  ];
  const ENV_SCALE = [
    { value: -3, label: 'bariera znaczna' },
    { value: -2, label: 'bariera umiarkowana' },
    { value: -1, label: 'bariera lekka' },
    { value: 0, label: 'bez wpływu' },
    { value: 1, label: 'ułatwienie lekkie' },
    { value: 2, label: 'ułatwienie umiarkowane' },
    { value: 3, label: 'ułatwienie znaczne' }
  ];

  // Poziomy wsparcia stosowane w Szkolnej Ocenie Funkcjonalnej (decyzja zespołu, nie wynik liczbowy)
  const SUPPORT = [
    { value: 1, label: 'Poziom 1 – wsparcie w bieżącej pracy', text: 'dostosowania i wsparcie udzielane przez nauczycieli w czasie zajęć, z wykorzystaniem zasobów szkoły' },
    { value: 2, label: 'Poziom 2 – wsparcie dodatkowe', text: 'zajęcia specjalistyczne i rewalidacyjne, ukierunkowane działania zespołu, pogłębiona ocena funkcjonowania w szkole' },
    { value: 3, label: 'Poziom 3 – wsparcie specjalistyczne', text: 'wsparcie intensywne, także z udziałem podmiotów zewnętrznych (poradnia, ochrona zdrowia, pomoc społeczna)' }
  ];

  // Źródła informacji (§ 8 rozp. 2026 – informacje od rodziców, nauczycieli, specjalistów, ucznia, z dokumentacji)
  const SOURCES = [
    { id: 'obs', text: 'obserwacja funkcjonowania ucznia w czasie zajęć edukacyjnych, rewalidacyjnych i w grupie wychowawczej' },
    { id: 'naucz', text: 'informacje od nauczycieli i specjalistów pracujących z uczniem' },
    { id: 'rodz', text: 'rozmowa z rodzicami (opiekunami prawnymi)' },
    { id: 'uczen', text: 'rozmowa z uczniem, z uwzględnieniem jego wieku i sposobu komunikowania się' },
    { id: 'dok', text: 'analiza dokumentacji: orzeczenia, opinii, IPET i wcześniejszych ocen funkcjonowania' },
    { id: 'wytw', text: 'analiza wytworów i osiągnięć ucznia' },
    { id: 'kszof', text: 'wyniki Kwestionariusza Szkolnej Oceny Funkcjonalnej (KSzOF, wsparcie.gov.pl)' },
    { id: 'prakt', text: 'informacje z praktyk zawodowych lub zajęć u pracodawcy' }
  ];

  // Standaryzowany KSzOF (Gajdzica, Widawska, Byra, Domagała-Zyśk, Jachimczak, Piotrowicz, 2024) – tylko struktura
  // potrzebna do wpisania wyników (liczba pozycji w obszarach). Skala 1–5, wyższy wynik = mniej trudności.
  const OFFICIAL = {
    name: 'Kwestionariusz Szkolnej Oceny Funkcjonalnej (KSzOF)',
    citation: 'Gajdzica Z., Widawska E., Byra S., Domagała-Zyśk E., Jachimczak B., Piotrowicz R. (2024). Ocena funkcjonalna w szkole dla każdego. Katowice–Kraków: AT Wydawnictwo. Narzędzie dostępne na wsparcie.gov.pl.',
    areas: [
      { id: 'o1', name: 'Uczenie się i stosowanie wiedzy', map: 'a1' },
      { id: 'o2', name: 'Ogólne zadania i obowiązki', map: 'a2' },
      { id: 'o3', name: 'Porozumiewanie się', map: 'a3' },
      { id: 'o4', name: 'Motoryka, poruszanie się – w tym mobilność i aktywność manualna', map: 'a4' },
      { id: 'o5', name: 'Dbanie o siebie, samoobsługa i samodzielność', map: 'a5' },
      { id: 'o6', name: 'Życie domowe', map: 'a6' },
      { id: 'o7', name: 'Wzajemne kontakty i związki międzyludzkie', map: 'a7' },
      { id: 'o8', name: 'Edukacja szkolna', map: 'a8' },
      { id: 'o9', name: 'Życie w społeczności lokalnej', map: 'a9' }
    ],
    versions: [
      { id: 'I-III', label: 'KSzOF-I-III (klasy I–III)', counts: [15, 6, 8, 4, 4, 2, 8, 3, 2] },
      { id: 'IV-VI', label: 'KSzOF-IV-VI (klasy IV–VI)', counts: [14, 6, 8, 2, 4, 2, 10, 4, 2] },
      { id: 'VII-VIII', label: 'KSzOF-VII-VIII (klasy VII–VIII)', counts: [12, 7, 8, 2, 4, 2, 9, 4, 2] },
      { id: 'SPP', label: 'KSzOF-SPP (szkoły ponadpodstawowe)', counts: [15, 7, 9, 2, 4, 2, 8, 5, 2] }
    ],
    respondents: [{ value: 'nauczyciel', label: 'nauczyciel' }, { value: 'rodzic', label: 'rodzic' }],
    stenBands: [
      { from: 1, to: 4, label: 'wynik niski', text: 'wynik niski – nasilone trudności w funkcjonowaniu szkolnym' },
      { from: 5, to: 7, label: 'wynik przeciętny', text: 'wynik przeciętny' },
      { from: 8, to: 10, label: 'wynik wysoki', text: 'wynik wysoki – niewielkie trudności w funkcjonowaniu szkolnym' }
    ]
  };

  // Podstawy prawne i merytoryczne (wyświetlane w dokumencie i w aplikacji)
  const LAW = [
    'Ustawa z dnia 14 grudnia 2016 r. – Prawo oświatowe (Dz.U. z 2025 r. poz. 1043 z późn. zm.), art. 127.',
    'Rozporządzenie Ministra Edukacji z dnia 2 marca 2026 r. w sprawie orzeczeń i opinii wydawanych przez zespoły orzekające działające w publicznych poradniach psychologiczno-pedagogicznych (Dz.U. 2026 poz. 428) – § 7 (opinia szkoły o funkcjonowaniu ucznia, obszary ICF; przepisy § 7 ust. 6–7 i § 8 stosuje się od 1 września 2026 r.).',
    'Rozporządzenie Ministra Edukacji Narodowej z dnia 9 sierpnia 2017 r. w sprawie warunków organizowania kształcenia, wychowania i opieki dla dzieci i młodzieży niepełnosprawnych, niedostosowanych społecznie i zagrożonych niedostosowaniem społecznym (Dz.U. 2020 poz. 1309 z późn. zm.) – § 6 (wielospecjalistyczna ocena poziomu funkcjonowania ucznia, IPET).',
    'Rozporządzenie Ministra Edukacji Narodowej z dnia 9 sierpnia 2017 r. w sprawie zasad organizacji i udzielania pomocy psychologiczno-pedagogicznej w publicznych przedszkolach, szkołach i placówkach (Dz.U. 2023 poz. 1798) – § 20 (obserwacja pedagogiczna, rozpoznawanie potrzeb i mocnych stron).',
    'Rozporządzenie Ministra Edukacji z dnia 11 marca 2026 r. w sprawie podstawy programowej wychowania przedszkolnego oraz podstawy programowej kształcenia ogólnego dla szkoły podstawowej, w tym dla uczniów z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym (Dz.U. 2026 poz. 378).',
    'Rozporządzenie Ministra Edukacji z dnia 14 lipca 2026 r. w sprawie podstawy programowej kształcenia ogólnego dla branżowej szkoły I stopnia, szkoły specjalnej przysposabiającej do pracy oraz szkoły policealnej (Dz.U. 2026 poz. 1012).',
    'Ustawa z dnia 7 września 1991 r. o systemie oświaty (Dz.U. z 2025 r. poz. 881 z późn. zm.), art. 44i – opisowe oceny klasyfikacyjne uczniów z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym.',
    'Międzynarodowa Klasyfikacja Funkcjonowania, Niepełnosprawności i Zdrowia (ICF), WHO 2001; wersja polska: Centrum Systemów Informacyjnych Ochrony Zdrowia.'
  ];

  const itemsFor = (versionId) => AREAS.map((a) => ({ ...a, items: a.items.filter((x) => x.v.includes(versionId)) }));
  const allItems = () => AREAS.flatMap((a) => a.items.map((x) => ({ ...x, area: a.id })));

  return { META, VERSIONS, SCALE, NA, QUALIFIERS, AREAS, OFFICIAL_AREAS, PROGRAM_AREA, WRITING_RULES, BODY, BODY_SCALE, ENV, ENV_SCALE, SUPPORT, SOURCES, OFFICIAL, LAW, itemsFor, allItems };
});
