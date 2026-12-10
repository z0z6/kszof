/* KSzOF-SOSW – domyślny bank opisów funkcjonowania i zaleceń.
 * Kategorie = obszary ICF (a1–a9), podobszary powiązane z pozycjami kwestionariusza (items),
 * warianty = poziomy samodzielności 4…0 (level). Użytkownik może bank zmieniać w aplikacji.
 * Znaczniki: {osoba} – sposób nazywania ucznia, [męska|żeńska] – forma zależna od płci.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.KS = root.KS || {}).bank = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LABELS = ['nie wykonuje', 'ze stałym wsparciem', 'z częściowym wsparciem', 'z niewielkim wsparciem', 'samodzielnie'];

  // texts: [poziom 4, 3, 2, 1, 0]
  const sub = (id, name, items, texts) => ({
    id, name, items,
    variants: texts.map((text, i) => ({ id: `${id}-L${4 - i}`, level: 4 - i, label: LABELS[4 - i], text })).filter((v) => v.text)
  });
  const cat = (id, name, subs) => ({ id, name, subs });

  const LIBRARY = [
    cat('a1', 'Uczenie się i stosowanie wiedzy', [
      sub('a1-uwaga', 'Uwaga', ['a1.1', 'a1.2'], [
        '{osoba} koncentruje uwagę na zadaniu przez czas odpowiedni do wieku, uważnie śledzi pokaz i wypowiedzi nauczyciela, a po przerwie bez trudu wraca do pracy.',
        '{osoba} skupia się na zadaniu przez większą część zajęć; przy dłuższych lub mniej atrakcyjnych zadaniach potrzebuje krótkiego przypomnienia, by wrócić do pracy.',
        '{osoba} skupia uwagę krótko i łatwo się rozprasza. Koncentrację podtrzymują krótkie etapy pracy, pomoce wizualne i częste przywoływanie do zadania.',
        '{osoba} skupia się na zadaniu przez krótką chwilę, gdy dorosły pracuje z [nim|nią] indywidualnie, blisko i pokazuje materiał; uwagę najdłużej przyciągają przedmioty i czynności, które lubi.',
        'Na obecnym etapie {osoba} kieruje uwagę głównie na wyraziste bodźce (dźwięk, ruch, światło, ulubione przedmioty); skupienie na zadaniu nie pojawia się nawet przy indywidualnej pracy z dorosłym.'
      ]),
      sub('a1-uczenie', 'Uczenie się nowych umiejętności i pamięć', ['a1.3', 'a1.4', 'a1.5'], [
        '{osoba} szybko opanowuje nowe umiejętności, pamięta je po upływie czasu i samodzielnie przenosi na nowe sytuacje.',
        'Nowe umiejętności {osoba} opanowuje po kilku powtórzeniach; zapamiętane czynności stosuje w znanych sytuacjach, a w nowych potrzebuje krótkiej wskazówki.',
        '{osoba} uczy się przez naśladowanie i wielokrotne powtarzanie. Opanowane czynności utrwala w stałym, przewidywalnym kontekście; ich przeniesienie do innych sytuacji wymaga pomocy.',
        '{osoba} uczy się nowych czynności, gdy dorosły prowadzi je krok po kroku, często z pomocą fizyczną i wiele razy w tych samych warunkach; umiejętności niećwiczone na bieżąco zanikają.',
        'Na obecnym etapie {osoba} uczestniczy w ćwiczeniu nowych czynności wspólnie z dorosłym, ale nie wykonuje ich jeszcze samodzielnie, nawet po wielu powtórzeniach.'
      ]),
      sub('a1-czytanie', 'Czytanie i rozumienie symboli', ['a1.6', 'a1.7'], [
        '{osoba} czyta płynnie i ze zrozumieniem teksty odpowiednie do etapu edukacyjnego; rozumie napisy i znaki spotykane w otoczeniu.',
        '{osoba} czyta ze zrozumieniem krótsze teksty; przy dłuższych lub trudniejszych potrzebuje pytań pomocniczych i wyjaśnienia nowych słów.',
        '{osoba} czyta głoskując lub globalnie; rozpoznaje znane wyrazy, napisy użytkowe i piktogramy, a rozumienie tekstu wymaga wsparcia obrazem i pytaniami.',
        '{osoba} rozpoznaje pojedyncze znane symbole, obrazki lub własne imię w zapisie, przy stałym wsparciu i w znanym kontekście.',
        'Na obecnym etapie {osoba} nie rozpoznaje liter, wyrazów ani symboli graficznych; orientuje się w otoczeniu na podstawie przedmiotów, osób i stałych miejsc.'
      ]),
      sub('a1-pisanie', 'Pisanie', ['a1.8', 'a1.9'], [
        '{osoba} pisze czytelnie i zrozumiale, samodzielnie redaguje teksty odpowiednie do etapu edukacyjnego i wypełnia proste formularze.',
        '{osoba} pisze czytelnie krótkie teksty; popełnia błędy, które poprawia po wskazaniu, a przy dłuższych formach korzysta z planu lub wzoru.',
        '{osoba} odwzorowuje wyrazy i krótkie zdania według wzoru, pisze swoje imię i nazwisko; samodzielne pisanie ogranicza się do pojedynczych wyrazów.',
        '{osoba} kreśli litery lub szlaczki po śladzie, z prowadzeniem ręki przez dorosłego.',
        'Na obecnym etapie {osoba} nie podejmuje pisania ani rysowania po śladzie; zostawia ślad na kartce (np. kredką, farbą, pieczątką), gdy dorosły pomaga w trzymaniu narzędzia.'
      ]),
      sub('a1-liczenie', 'Liczenie i posługiwanie się liczbami', ['a1.10', 'a1.11'], [
        '{osoba} sprawnie wykonuje obliczenia odpowiednie do etapu edukacyjnego i wykorzystuje je w zadaniach praktycznych: przy zakupach, mierzeniu, odczytywaniu czasu.',
        '{osoba} wykonuje obliczenia w zakresie odpowiednim do etapu, z pomocą konkretów lub kalkulatora; w zadaniach tekstowych potrzebuje ukierunkowania.',
        '{osoba} przelicza przedmioty w niewielkim zakresie, rozpoznaje cyfry i wybrane nominały; zastosowanie liczb w codziennych sytuacjach wymaga pomocy.',
        '{osoba} wskazuje „mało – dużo”, „jeden – wiele” w konkretnych sytuacjach, przy stałym wsparciu dorosłego.',
        'Na obecnym etapie {osoba} nie posługuje się liczbami; reaguje na brak lub obecność przedmiotu, np. szuka schowanej zabawki albo sygnalizuje, że chce „jeszcze”.'
      ]),
      sub('a1-problemy', 'Rozwiązywanie problemów i podejmowanie decyzji', ['a1.12', 'a1.13'], [
        '{osoba} samodzielnie dostrzega trudność, szuka różnych sposobów jej pokonania, w porę prosi o pomoc i podejmuje przemyślane decyzje.',
        '{osoba} rozwiązuje proste problemy i dokonuje wyborów; w sytuacjach nowych potrzebuje pytań naprowadzających i omówienia możliwych skutków.',
        '{osoba} dokonuje wyboru spośród dwóch–trzech przedstawionych możliwości (np. na obrazkach); przy trudności przerywa działanie lub czeka na pomoc.',
        '{osoba} sygnalizuje wybór lub trudność (np. gestem, wskazaniem) tylko przy stałym wsparciu i w dobrze znanych sytuacjach.',
        'Na obecnym etapie {osoba} nie sygnalizuje wyborów ani trudności w sposób czytelny dla otoczenia; dorośli odczytują je z zachowania, mimiki i napięcia ciała.'
      ])
    ]),
    cat('a2', 'Ogólne zadania i obowiązki', [
      sub('a2-zadania', 'Podejmowanie i wykonywanie zadań', ['a2.1', 'a2.2', 'a2.4'], [
        '{osoba} podejmuje zadania po poleceniu kierowanym do grupy, wykonuje je zgodnie z kolejnością kroków i kończy w wyznaczonym czasie.',
        '{osoba} podejmuje zadania i doprowadza je do końca, ale przy zadaniach wieloetapowych lub poleceniach grupowych potrzebuje indywidualnego powtórzenia lub przypomnienia.',
        '{osoba} rozpoczyna zadanie po indywidualnym poleceniu; zadania wieloetapowe wykonuje z pomocą planu obrazkowego, pokazu i dzielenia pracy na krótkie części.',
        '{osoba} wykonuje pojedyncze czynności zadania wspólnie z dorosłym, który prowadzi kolejne kroki.',
        'Na obecnym etapie {osoba} nie podejmuje zadań mimo udzielanego wsparcia; uczestniczy w zajęciach jako obserwator lub przez krótkie, prowadzone przez dorosłego działanie.'
      ]),
      sub('a2-organizacja', 'Organizacja pracy i plan dnia', ['a2.3', 'a2.5', 'a2.10'], [
        '{osoba} samodzielnie przygotowuje miejsce pracy, funkcjonuje zgodnie z planem dnia i przychodzi punktualnie na zajęcia.',
        '{osoba} orientuje się w planie dnia i porządkuje miejsce pracy po przypomnieniu; sporadycznie zapomina o przyborach lub zmianach w planie.',
        '{osoba} korzysta z planu dnia (najlepiej obrazkowego) i przygotowuje miejsce pracy z pomocą dorosłego.',
        'Organizację miejsca pracy i przechodzenie między aktywnościami zapewnia dorosły; {osoba} podąża za nim przy stałym wsparciu.',
        'Na obecnym etapie {osoba} nie orientuje się jeszcze w planie zajęć; przejścia między aktywnościami ułatwiają stałe miejsca, przedmioty-symbole i zapowiedź dorosłego.'
      ]),
      sub('a2-zmiana', 'Radzenie sobie ze zmianą, stresem i porażką', ['a2.6', 'a2.7'], [
        '{osoba} spokojnie przyjmuje zmiany w planie i nowe sytuacje, a niepowodzenia i krytykę przyjmuje w sposób akceptowany społecznie.',
        '{osoba} reaguje na zmiany i niepowodzenia chwilowym niepokojem lub zniechęceniem, z którym radzi sobie po krótkiej rozmowie lub zapowiedzi zmiany.',
        '{osoba} wymaga wcześniejszego zapowiadania zmian (słownie lub obrazkiem) i pomocy dorosłego w sytuacjach porażki; bez tego reaguje silnym niepokojem lub wycofaniem.',
        '{osoba} reaguje na każdą zmianę rutyny i sytuację trudną silnymi emocjami, które wycisza wyłącznie przy stałej obecności i pomocy dorosłego.',
        'Na obecnym etapie {osoba} reaguje na zmiany i wymagania silnym niepokojem, którego nie udaje się wyciszyć mimo wsparcia; potrzebuje stałej, przewidywalnej organizacji dnia i spokojnego miejsca.'
      ]),
      sub('a2-zachowanie', 'Kierowanie własnym zachowaniem', ['a2.8'], [
        '{osoba} panuje nad emocjami i zachowaniem, także w sytuacjach trudnych; potrafi zastosować poznane sposoby uspokojenia się.',
        '{osoba} zwykle kontroluje swoje zachowanie; w sytuacjach napięcia potrzebuje przypomnienia zasad lub krótkiej przerwy.',
        'W sytuacjach trudnych {osoba} reaguje impulsywnie; uspokaja się z pomocą dorosłego, z wykorzystaniem ustalonych strategii (przerwa, miejsce wyciszenia, wizualne wskazówki).',
        '{osoba} często reaguje w sytuacjach trudnych zachowaniem, które utrudnia udział w zajęciach; uspokaja się przy stałej obecności i bezpośredniej pomocy dorosłego.',
        'Na obecnym etapie {osoba} nie kontroluje swoich reakcji w sytuacjach trudnych mimo udzielanego wsparcia; potrzebuje stałej obecności dorosłego i zaplanowanego sposobu postępowania.'
      ]),
      sub('a2-grupa', 'Wykonywanie zadań z innymi', ['a2.9'], [
        '{osoba} chętnie i skutecznie pracuje w parze i w grupie, dzieli się zadaniami i doprowadza wspólną pracę do końca.',
        '{osoba} pracuje w parze lub małej grupie, gdy role są jasno określone; czasem potrzebuje przypomnienia o współpracy.',
        '{osoba} wykonuje zadania obok innych lub w parze z dorosłym; współpraca w grupie wymaga bezpośredniego wsparcia.',
        '{osoba} toleruje obecność innych podczas zadania, ale nie współpracuje bez stałego prowadzenia dorosłego.',
        'Na obecnym etapie {osoba} nie podejmuje zadań w obecności grupy; pracuje w kontakcie indywidualnym z dorosłym, w spokojniejszym miejscu.'
      ])
    ]),
    cat('a3', 'Porozumiewanie się', [
      sub('a3-rozumienie', 'Rozumienie komunikatów', ['a3.1', 'a3.2', 'a3.3', 'a3.4'], [
        '{osoba} rozumie wypowiedzi słowne, także dłuższe i złożone polecenia, oraz trafnie odczytuje komunikaty niewerbalne.',
        '{osoba} rozumie proste i znane polecenia; przy dłuższych wypowiedziach i pojęciach abstrakcyjnych potrzebuje powtórzenia lub uproszczenia.',
        '{osoba} rozumie krótkie polecenia w znanym kontekście, wsparte gestem, obrazkiem lub pokazem.',
        '{osoba} reaguje na pojedyncze, dobrze znane słowa lub symbole, przy stałym wsparciu gestem i kontekstem sytuacyjnym.',
        'Na obecnym etapie {osoba} nie reaguje w sposób czytelny na komunikaty słowne ani obrazkowe; reaguje na ton głosu, dotyk i znane rutyny dnia.'
      ]),
      sub('a3-wyrazanie', 'Wyrażanie potrzeb i budowanie wypowiedzi', ['a3.5', 'a3.6', 'a3.7'], [
        '{osoba} swobodnie wyraża potrzeby, wybory i opinie, buduje wypowiedzi odpowiednie do sytuacji, opowiada i zadaje pytania.',
        '{osoba} komunikuje potrzeby i buduje proste wypowiedzi; przy opowiadaniu i relacjonowaniu potrzebuje pytań pomocniczych.',
        '{osoba} wyraża podstawowe potrzeby i wybory pojedynczymi słowami, gestami lub za pomocą komunikacji wspomagającej (AAC), przy częściowym wsparciu.',
        '{osoba} sygnalizuje potrzeby głównie zachowaniem, mimiką lub wskazaniem; korzystanie z AAC wymaga prowadzenia przez dorosłego.',
        'Na obecnym etapie {osoba} wyraża stan i potrzeby głównie zachowaniem, płaczem, uśmiechem lub napięciem ciała – dorośli odczytują je na podstawie dobrej znajomości ucznia.'
      ]),
      sub('a3-rozmowa', 'Prowadzenie rozmowy i dyskusja', ['a3.8', 'a3.9'], [
        '{osoba} prowadzi rozmowę z zachowaniem naprzemienności, rozpoczyna ją i podtrzymuje; w dyskusji przedstawia i uzasadnia swoje zdanie.',
        '{osoba} podejmuje rozmowę na znane tematy; w dyskusji wypowiada się po zachęcie, czasem odbiega od tematu.',
        '{osoba} odpowiada na pytania krótko lub gestem, rzadko sama inicjuje rozmowę; dialog wymaga podtrzymywania przez dorosłego.',
        '{osoba} reaguje na zagadywanie, ale nie podtrzymuje wymiany komunikatów bez stałej pomocy.',
        'Na obecnym etapie {osoba} nie wchodzi w wymianę komunikatów z innymi; reaguje na bliską obecność i głos znanych osób.'
      ]),
      sub('a3-urzadzenia', 'Korzystanie z urządzeń do porozumiewania się', ['a3.10'], [
        '{osoba} samodzielnie i bezpiecznie korzysta z telefonu, komunikatorów i innych urządzeń do porozumiewania się.',
        '{osoba} korzysta z telefonu i komunikatorów w podstawowym zakresie; potrzebuje przypomnienia zasad bezpieczeństwa.',
        '{osoba} wykonuje wybrane czynności na telefonie lub tablecie (np. połączenie z wybranym kontaktem) z pomocą dorosłego.',
        '{osoba} korzysta z urządzenia wyłącznie wspólnie z dorosłym.',
        ''
      ])
    ]),
    cat('a4', 'Motoryka, poruszanie się, w tym mobilność i aktywność manualna', [
      sub('a4-duza', 'Motoryka duża i poruszanie się po szkole', ['a4.1', 'a4.2', 'a4.3'], [
        '{osoba} sprawnie porusza się po budynku i terenie szkoły, utrzymuje odpowiednią pozycję podczas zajęć, a koordynacja ruchowa nie odbiega od oczekiwanej.',
        '{osoba} samodzielnie porusza się po szkole; w złożonych ćwiczeniach ruchowych widoczne jest mniejsze tempo lub słabsza koordynacja.',
        '{osoba} przemieszcza się po szkole z częściową pomocą lub sprzętem; trudność sprawiają schody, zmiany pozycji i ćwiczenia wymagające koordynacji.',
        '{osoba} przemieszcza się i zmienia pozycję wyłącznie z pomocą dorosłego lub z użyciem wózka prowadzonego przez opiekuna.',
        'Na obecnym etapie {osoba} nie zmienia samodzielnie pozycji ciała i przemieszcza się z pomocą dorosłego oraz sprzętu; współpracuje przy zmianie pozycji w miarę możliwości.'
      ]),
      sub('a4-mala', 'Motoryka mała i grafomotoryka', ['a4.4', 'a4.5'], [
        'Sprawność manualna jest dobra: {osoba} precyzyjnie manipuluje drobnymi przedmiotami, prawidłowo trzyma narzędzie pisarskie i posługuje się nożyczkami.',
        '{osoba} wykonuje czynności manualne poprawnie, lecz wolniej lub mniej precyzyjnie; pismo bywa mniej staranne przy dłuższym pisaniu.',
        'Ruchy dłoni są mało precyzyjne; {osoba} korzysta z przyborów dostosowanych (pogrubione kredki, nożyczki z wspomaganiem) i potrzebuje pomocy przy drobnych czynnościach.',
        '{osoba} chwyta i przytrzymuje większe przedmioty; czynności precyzyjne wykonuje z prowadzeniem ręki przez dorosłego.',
        'Na obecnym etapie {osoba} nie wykonuje celowych czynności manualnych; dotyka przedmiotów i reaguje na różne faktury, gdy dorosły je podaje.'
      ]),
      sub('a4-narzedzia', 'Posługiwanie się narzędziami i przenoszenie przedmiotów', ['a4.6', 'a4.7'], [
        '{osoba} bezpiecznie przenosi przedmioty i sprawnie posługuje się narzędziami oraz urządzeniami w pracowni.',
        '{osoba} posługuje się podstawowymi narzędziami i przenosi przedmioty po przypomnieniu zasad bezpieczeństwa.',
        '{osoba} wykonuje proste czynności narzędziami po pokazie i przy częściowej pomocy; przenosi lżejsze przedmioty pod nadzorem.',
        '{osoba} posługuje się narzędziami wyłącznie wspólnie z dorosłym.',
        'Na obecnym etapie {osoba} nie posługuje się narzędziami; uczestniczy w czynnościach z narzędziami jako obserwator lub przy pełnym prowadzeniu przez dorosłego.'
      ]),
      sub('a4-mobilnosc', 'Poruszanie się w okolicy i korzystanie z transportu', ['a4.8'], [
        '{osoba} samodzielnie porusza się po okolicy i korzysta ze środków transportu publicznego, także na nowych trasach.',
        '{osoba} samodzielnie pokonuje znane trasy; nowe trasy i zmiany w rozkładzie wymagają wcześniejszego przećwiczenia.',
        '{osoba} porusza się po okolicy i korzysta z transportu w towarzystwie dorosłego, wykonując część czynności samodzielnie (np. kasowanie biletu).',
        '{osoba} porusza się poza szkołą wyłącznie pod stałą opieką dorosłego.',
        ''
      ])
    ]),
    cat('a5', 'Dbanie o siebie, samoobsługa i samodzielność', [
      sub('a5-higiena', 'Higiena i korzystanie z toalety', ['a5.1', 'a5.2', 'a5.5'], [
        '{osoba} samodzielnie dba o higienę osobistą, korzysta z toalety i dba o swój wygląd.',
        '{osoba} wykonuje czynności higieniczne samodzielnie, ale potrzebuje przypomnienia o myciu rąk, zębów lub o porządku w wyglądzie.',
        '{osoba} wykonuje czynności higieniczne z częściową pomocą – według planu obrazkowego lub z pokazem kolejnych kroków.',
        '{osoba} wykonuje czynności higieniczne z pomocą fizyczną dorosłego i współpracuje w wybranych krokach (np. podaje ręce do mycia, sygnalizuje potrzebę skorzystania z toalety).',
        'Na obecnym etapie {osoba} potrzebuje pełnej pomocy dorosłego w czynnościach higienicznych i przy korzystaniu z toalety; toleruje te czynności, gdy są wykonywane w stałej kolejności.'
      ]),
      sub('a5-ubieranie', 'Ubieranie się', ['a5.3'], [
        '{osoba} samodzielnie ubiera się i rozbiera, dobierając strój do pogody i sytuacji.',
        '{osoba} ubiera się samodzielnie; potrzebuje przypomnienia o doborze stroju lub pomocy przy trudniejszych zapięciach.',
        '{osoba} ubiera się i rozbiera z częściową pomocą (zapięcia, sznurowanie, kolejność zakładania ubrań).',
        '{osoba} współpracuje przy ubieraniu (podaje rękę, nogę), ale czynności wykonuje dorosły.',
        'Na obecnym etapie {osoba} nie współpracuje jeszcze przy ubieraniu i rozbieraniu; czynności wykonuje dorosły, zapowiadając kolejne kroki.'
      ]),
      sub('a5-jedzenie', 'Jedzenie i picie', ['a5.4'], [
        '{osoba} samodzielnie i kulturalnie je i pije, prawidłowo posługuje się sztućcami.',
        '{osoba} je samodzielnie; potrzebuje przypomnienia o zasadach kulturalnego spożywania posiłków lub pomocy przy krojeniu.',
        '{osoba} je łyżką lub widelcem z częściową pomocą; pije z kubka z pomocą lub z użyciem kubka dostosowanego.',
        '{osoba} je i pije z pomocą fizyczną dorosłego.',
        'Na obecnym etapie {osoba} je i pije przy pełnej pomocy dorosłego (karmienie); sygnalizuje głód, sytość lub niechęć zachowaniem.'
      ]),
      sub('a5-zdrowie', 'Dbanie o zdrowie i bezpieczeństwo', ['a5.6', 'a5.7', 'a5.8'], [
        '{osoba} sygnalizuje złe samopoczucie, przestrzega zaleceń zdrowotnych, rozpoznaje zagrożenia i unika ich.',
        '{osoba} informuje o bólu lub złym samopoczuciu i zna podstawowe zasady bezpieczeństwa, ale w nowych sytuacjach wymaga przypomnienia.',
        '{osoba} sygnalizuje dyskomfort w sposób wymagający interpretacji przez dorosłego; bezpieczeństwo zapewnia stały nadzór w sytuacjach nowych.',
        '{osoba} nie rozpoznaje jeszcze zagrożeń i nie informuje o złym samopoczuciu; dorośli odczytują je z zachowania, a bezpieczeństwo zapewnia stały nadzór.',
        ''
      ])
    ]),
    cat('a6', 'Życie domowe', [
      sub('a6-posilki', 'Posiłki i porządek', ['a6.1', 'a6.2', 'a6.3'], [
        'Według informacji od rodziców i wychowawców {osoba} samodzielnie przygotowuje proste posiłki, nakrywa do stołu i utrzymuje porządek w swoich rzeczach.',
        '{osoba} pomaga w przygotowaniu posiłków i porządkach, wykonując znane czynności po przypomnieniu.',
        '{osoba} wykonuje wybrane czynności domowe (np. nakrywanie do stołu, chowanie rzeczy) z pokazem i częściową pomocą.',
        '{osoba} uczestniczy w czynnościach domowych wyłącznie wspólnie z dorosłym.',
        'Na obecnym etapie {osoba} nie uczestniczy w czynnościach domowych; przebywa przy nich, obserwując działania dorosłych.'
      ]),
      sub('a6-zakupy', 'Zakupy i dbanie o rzeczy', ['a6.4', 'a6.5', 'a6.6'], [
        '{osoba} samodzielnie robi zakupy według listy i dba o swoje rzeczy oraz sprzęt.',
        '{osoba} robi zakupy w znanym sklepie według listy, z drobną pomocą przy płaceniu; o rzeczy osobiste dba po przypomnieniu.',
        '{osoba} wybiera produkty z listy obrazkowej w towarzystwie dorosłego; dbanie o rzeczy wymaga częściowej pomocy.',
        '{osoba} uczestniczy w zakupach i porządkowaniu rzeczy wyłącznie wspólnie z dorosłym.',
        ''
      ])
    ]),
    cat('a7', 'Wzajemne kontakty i związki międzyludzkie', [
      sub('a7-kontakt', 'Nawiązywanie kontaktów i granice', ['a7.1', 'a7.2', 'a7.7'], [
        '{osoba} chętnie i adekwatnie nawiązuje kontakty z rówieśnikami i dorosłymi, rozróżnia osoby bliskie, znajome i obce oraz zachowuje odpowiedni dystans.',
        '{osoba} nawiązuje kontakty głównie z osobami dobrze znanymi; czasem wymaga przypomnienia o dystansie wobec osób obcych.',
        '{osoba} nawiązuje kontakt z wybranymi osobami, zwykle z inicjatywy dorosłego; granice w kontaktach wymagają stałego przypominania.',
        '{osoba} przyjmuje kontakt inicjowany przez znane osoby; w podobny sposób zachowuje się wobec osób bliskich i obcych, dlatego potrzebuje stałej opieki dorosłego w nowych sytuacjach.',
        'Na obecnym etapie {osoba} unika kontaktu z innymi lub nie reaguje na podejmowane próby kontaktu; najłatwiej przyjmuje obecność jednej znanej osoby.'
      ]),
      sub('a7-zasady', 'Zasady grupy i współpraca', ['a7.3', 'a7.4', 'a7.9'], [
        '{osoba} przestrzega zasad grupy, okazuje innym szacunek i życzliwość, chętnie współpracuje i pomaga.',
        '{osoba} zna i zwykle przestrzega zasad grupy; czasem potrzebuje przypomnienia o czekaniu na swoją kolej lub dzieleniu się.',
        '{osoba} przestrzega podstawowych zasad przy wsparciu wizualnym i bieżącym przypominaniu; współpracuje w krótkich, ustrukturyzowanych aktywnościach.',
        '{osoba} przestrzega podstawowych zasad grupy tylko przy stałym prowadzeniu przez dorosłego i przypominaniu ich w danej chwili.',
        'Na obecnym etapie {osoba} nie stosuje się jeszcze do zasad grupy mimo wsparcia; potrzebuje stałej obecności dorosłego, który kieruje [jego|jej] działaniem.'
      ]),
      sub('a7-emocje', 'Emocje i rozwiązywanie konfliktów', ['a7.5', 'a7.8'], [
        '{osoba} rozpoznaje i nazywa emocje własne i innych osób, a konflikty rozwiązuje rozmową, bez agresji.',
        '{osoba} nazywa podstawowe emocje; w konfliktach potrzebuje pomocy dorosłego w znalezieniu rozwiązania, ale nie reaguje agresją.',
        '{osoba} rozpoznaje podstawowe emocje na obrazkach lub w prostych sytuacjach; w konfliktach reaguje płaczem, wycofaniem lub złością i potrzebuje mediacji dorosłego.',
        '{osoba} reaguje na konflikty bardzo silnie; uspokaja się dopiero po bezpośredniej interwencji dorosłego i odejściu od sytuacji spornej.',
        ''
      ]),
      sub('a7-relacje', 'Relacje koleżeńskie', ['a7.6'], [
        '{osoba} ma koleżanki i kolegów, utrzymuje z nimi trwałe relacje i jest akceptowan[y|a] w grupie.',
        '{osoba} utrzymuje relacje z kilkorgiem rówieśników, głównie podczas zajęć szkolnych.',
        '{osoba} ma pojedyncze kontakty z rówieśnikami, podtrzymywane dzięki aranżowaniu sytuacji przez dorosłych.',
        '{osoba} nie nawiązuje relacji koleżeńskich bez stałego pośrednictwa dorosłego.',
        ''
      ])
    ]),
    cat('a8', 'Edukacja szkolna i przygotowanie do pracy', [
      sub('a8-uczen', 'Rola ucznia i realizacja programu', ['a8.1', 'a8.2', 'a8.3', 'a8.4'], [
        '{osoba} aktywnie uczestniczy w zajęciach, realizuje wymagania programowe z zastosowaniem dostosowań i rzetelnie wywiązuje się z obowiązków ucznia.',
        '{osoba} uczestniczy w zajęciach i realizuje większość wymagań; obowiązki ucznia wykonuje po przypomnieniu, korzysta z przysługujących dostosowań.',
        '{osoba} uczestniczy w zajęciach z częściowym wsparciem; realizuje wymagania w zakresie dostosowanym do możliwości, z pomocą nauczyciela lub pomocy nauczyciela.',
        '{osoba} uczestniczy w zajęciach dzięki stałemu, indywidualnemu wsparciu dorosłego.',
        'Na obecnym etapie {osoba} nie uczestniczy w zajęciach w sposób czynny; przebywa z grupą i odbiera zajęcia głównie przez obserwację i doznania zmysłowe.'
      ]),
      sub('a8-praca', 'Przygotowanie do pracy i praktyki', ['a8.5', 'a8.6', 'a8.7', 'a8.8'], [
        '{osoba} wykonuje zadania w pracowni zgodnie z instrukcją, przestrzega zasad BHP, utrzymuje tempo i jakość pracy, dobrze funkcjonuje na praktykach u pracodawcy.',
        '{osoba} wykonuje zadania zawodowe zgodnie z instrukcją po krótkim przypomnieniu; tempo pracy jest nieco niższe, a zasad BHP przestrzega pod nadzorem.',
        '{osoba} wykonuje proste, powtarzalne czynności zawodowe według instrukcji obrazkowej i pokazu, z częściowym wsparciem trenera pracy lub nauczyciela.',
        '{osoba} wykonuje pojedyncze czynności zawodowe wyłącznie z prowadzeniem przez dorosłego.',
        'Na obecnym etapie {osoba} nie podejmuje czynności związanych z przygotowaniem do pracy; towarzyszy grupie w pracowni i obserwuje wykonywane czynności.'
      ]),
      sub('a8-pieniadze', 'Posługiwanie się pieniędzmi', ['a8.9'], [
        '{osoba} samodzielnie płaci, sprawdza resztę i planuje drobne wydatki.',
        '{osoba} płaci za drobne zakupy; przy sprawdzaniu reszty i planowaniu wydatków potrzebuje pomocy.',
        '{osoba} rozpoznaje wybrane monety i banknoty i płaci z pomocą dorosłego (np. metodą „następnego pełnego złotego”).',
        '{osoba} uczestniczy w płaceniu wyłącznie wspólnie z dorosłym.',
        ''
      ]),
      sub('a8-preferencje', 'Zainteresowania i preferencje zawodowe', ['a8.10'], [
        '{osoba} zna swoje mocne strony i zainteresowania, potrafi wskazać preferowane rodzaje pracy i uzasadnić swój wybór.',
        '{osoba} wskazuje lubiane czynności i rodzaje pracy, choć uzasadnienie wyboru wymaga pytań pomocniczych.',
        '{osoba} wybiera preferowane czynności spośród przedstawionych (np. na zdjęciach) podczas zajęć doradztwa zawodowego.',
        '{osoba} nie wskazuje preferencji w sposób bezpośredni; rozpoznaje się je głównie na podstawie obserwacji zaangażowania w różne czynności.',
        ''
      ])
    ]),
    cat('a9', 'Życie w społeczności szkolnej i lokalnej', [
      sub('a9-udzial', 'Udział w życiu szkoły i społeczności', ['a9.1', 'a9.3'], [
        '{osoba} chętnie uczestniczy w wydarzeniach szkolnych i lokalnych oraz samodzielnie korzysta z usług i instytucji w najbliższym otoczeniu.',
        '{osoba} uczestniczy w wydarzeniach szkolnych i korzysta ze znanych miejsc w społeczności, przy niewielkim wsparciu.',
        '{osoba} uczestniczy w wybranych wydarzeniach i wyjściach do instytucji w towarzystwie dorosłego, wykonując część czynności samodzielnie.',
        '{osoba} uczestniczy w wydarzeniach i wyjściach wyłącznie przy stałej opiece dorosłego.',
        'Na obecnym etapie {osoba} nie uczestniczy w wydarzeniach poza klasą lub grupą – nowe miejsca i większa liczba osób wywołują silny niepokój.'
      ]),
      sub('a9-czas-wolny', 'Czas wolny i zainteresowania', ['a9.2', 'a9.6'], [
        '{osoba} samodzielnie organizuje czas wolny, rozwija zainteresowania i uczestniczy w zajęciach sportowych lub kulturalnych.',
        '{osoba} ma swoje ulubione zajęcia; czas wolny organizuje z niewielką pomocą, chętnie korzysta z zajęć dodatkowych.',
        '{osoba} wybiera aktywność spośród zaproponowanych przez dorosłego i angażuje się w nią przy częściowym wsparciu.',
        '{osoba} angażuje się w aktywność czasu wolnego zaplanowaną przez dorosłego, przy stałym wsparciu.',
        ''
      ]),
      sub('a9-prawa', 'Prawa, obowiązki i bezpieczeństwo w społeczności', ['a9.4', 'a9.5'], [
        '{osoba} zna swoje prawa i obowiązki, wie, gdzie szukać pomocy, rozpoznaje zagrożenia w otoczeniu i w sieci.',
        '{osoba} zna podstawowe prawa i zasady bezpieczeństwa, ale w nowych sytuacjach, także w internecie, potrzebuje przypomnienia.',
        '{osoba} zna wybrane zasady bezpieczeństwa (np. numer alarmowy, nierozmawianie z obcymi) i stosuje je przy częściowym wsparciu.',
        '{osoba} nie rozpoznaje jeszcze zagrożeń w społeczności i w sieci, dlatego poza szkołą przebywa pod stałą opieką dorosłego.',
        ''
      ])
    ])
  ];

  // Zalecenia według obszaru – dobierane, gdy w obszarze widoczne są trudności (średnia < 3)
  const RECOMMENDATIONS = {
    a1: [
      'Dzielenie zadań na krótkie etapy, częste przerwy śródlekcyjne i bieżące podtrzymywanie uwagi.',
      'Stosowanie pomocy wizualnych, konkretów i wielozmysłowego przekazu; utrwalanie umiejętności w różnych sytuacjach.',
      'Ćwiczenie czytania i liczenia w kontekście codziennych czynności (napisy użytkowe, zakupy, odczytywanie czasu).'
    ],
    a2: [
      'Wprowadzenie lub kontynuacja planu dnia (w razie potrzeby obrazkowego) i zapowiadanie zmian z wyprzedzeniem.',
      'Uczenie strategii radzenia sobie z napięciem (przerwa, miejsce wyciszenia, sygnał prośby o pomoc) i konsekwentne ich stosowanie przez cały zespół.',
      'Stopniowe wydłużanie samodzielnej pracy przy wyraźnie określonym początku i końcu zadania.'
    ],
    a3: [
      'Upraszczanie i powtarzanie poleceń, wspieranie ich gestem, obrazem lub pokazem; sprawdzanie zrozumienia.',
      'Rozwijanie komunikacji, w tym wprowadzenie lub rozwijanie komunikacji wspomagającej i alternatywnej (AAC), z udziałem rodziny.',
      'Tworzenie sytuacji sprzyjających inicjowaniu rozmowy i wyrażaniu wyborów.'
    ],
    a4: [
      'Kontynuacja usprawniania ruchowego i ćwiczeń motoryki małej (grafomotoryka, manipulacja), z wykorzystaniem przyborów dostosowanych.',
      'Zapewnienie dostępności przestrzeni i sprzętu ułatwiającego poruszanie się oraz bezpieczne przemieszczanie się po szkole.',
      'Treningi samodzielnego poruszania się po okolicy i korzystania z transportu, zaczynając od tras znanych.'
    ],
    a5: [
      'Trening czynności samoobsługowych według stałej sekwencji (plan obrazkowy), ze stopniowym wycofywaniem pomocy.',
      'Uczenie sygnalizowania potrzeb fizjologicznych, bólu i złego samopoczucia w dostępny dla ucznia sposób.',
      'Ćwiczenie rozpoznawania zagrożeń i zasad bezpieczeństwa w realnych sytuacjach.'
    ],
    a6: [
      'Ćwiczenie czynności domowych (posiłki, porządek, zakupy) w szkole, w internacie i w domu – we współpracy z rodziną.',
      'Ustalenie z rodzicami spójnego sposobu wspierania samodzielności w domu.'
    ],
    a7: [
      'Zajęcia rozwijające kompetencje społeczne i emocjonalne, w tym rozpoznawanie emocji i rozwiązywanie konfliktów.',
      'Aranżowanie sytuacji współpracy z rówieśnikami w małych grupach, z jasno określonymi rolami.',
      'Uczenie zasad dystansu i granic w kontaktach z osobami bliskimi, znajomymi i obcymi.'
    ],
    a8: [
      'Stosowanie dostosowań wymagań i sposobu sprawdzania wiedzy określonych w IPET; informowanie ucznia o przysługujących dostosowaniach.',
      'Rozwijanie umiejętności zawodowych na prostych, powtarzalnych zadaniach z instrukcją obrazkową, z udziałem trenera pracy podczas praktyk wspomaganych.',
      'Kontynuacja zajęć z zakresu doradztwa zawodowego i rozpoznawania preferencji zawodowych.'
    ],
    a9: [
      'Organizowanie wyjść do instytucji i miejsc w społeczności lokalnej z ćwiczeniem korzystania z usług.',
      'Rozwijanie zainteresowań i aktywnego spędzania czasu wolnego, w tym udział w zajęciach pozalekcyjnych.',
      'Edukacja w zakresie praw, obowiązków i bezpieczeństwa, także w internecie.'
    ]
  };

  const GENERAL_RECOMMENDATIONS = [
    'Ścisła współpraca nauczycieli, specjalistów, wychowawców grupy wychowawczej i rodziców, z jednolitym sposobem wspierania ucznia.',
    'Okresowa ocena funkcjonowania (co najmniej dwa razy w roku szkolnym) i modyfikacja IPET na jej podstawie.'
  ];

  return { LIBRARY, RECOMMENDATIONS, GENERAL_RECOMMENDATIONS, LEVEL_LABELS: LABELS };
});
