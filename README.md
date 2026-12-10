# KSzOF-SOSW

**Kwestionariusz Szkolnej Oceny Funkcjonalnej dla specjalnego ośrodka szkolno-wychowawczego** – narzędzie i aplikacja dla zespołów nauczycieli i specjalistów w SOSW:

- **szkoła podstawowa specjalna** (SP – podstawa ogólna; SP-F – uczniowie z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym),
- **branżowa szkoła I stopnia specjalna** (BS),
- **szkoła specjalna przysposabiająca do pracy** (SPdP).

Zespół ocenia funkcjonowanie ucznia w 9 obszarach aktywności i uczestniczenia ICF, wybiera gotowe opisy i kategorie diagnostyczne, a aplikacja – samodzielnie albo z **agentem AI** – składa dokument i zapisuje go jako **DOCX** lub **PDF**:

| Dokument | Podstawa |
|---|---|
| Ocena opisowa funkcjonowania (szkolna ocena funkcjonalna) | ICF, § 20 rozp. o pomocy psychologiczno-pedagogicznej |
| Opinia o funkcjonowaniu ucznia dla poradni | § 7 rozp. MEN z 2.03.2026 (Dz.U. 2026 poz. 428) – obowiązuje od 1.09.2026 |
| WOPFU – okresowa wielospecjalistyczna ocena | § 6 rozp. MEN z 9.08.2017 (Dz.U. 2020 poz. 1309 z późn. zm.) |

Stan prawny: 10 grudnia 2026 r. Pełna lista podstaw jest w `src/renderer/lib/kszof-data.js` (`LAW`) i w dokumencie kwestionariusza.

## Relacja do standaryzowanego KSzOF

KSzOF-SOSW jest **narzędziem autorskim, kryterialnym, bez norm**. Nie jest standaryzowanym *Kwestionariuszem Szkolnej Oceny Funkcjonalnej (KSzOF)* (Gajdzica, Widawska, Byra, Domagała-Zyśk, Jachimczak, Piotrowicz, 2024; wsparcie.gov.pl) i nie zawiera jego pozycji. Tamto narzędzie jest udostępnione na licencji CC BY-NC-ND 4.0, a jego normy nie obejmują uczniów z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym. Jeżeli szkoła przeprowadziła standaryzowany KSzOF, jego wyniki (sumy w obszarach, Mj, sten) wpisuje się w części E oceny – aplikacja liczy średnie jednostkowe i dołącza je do dokumentu.

## Kwestionariusz (Word)

`docs/KSzOF-SOSW-kwestionariusz.docx` – podręcznik (założenia, procedura, skala, interpretacja, poziomy wsparcia, wykorzystanie wyników, ochrona danych) i arkusze SP, SP-F, BS, SPdP (części A–F). Dokument powstaje z tych samych danych co aplikacja:

```bash
npm run questionnaire
```

Puste arkusze (DOCX/PDF) eksportuje też sama aplikacja: zakładka **Kwestionariusz**.

### Skala i wynik

4 – samodzielnie · 3 – z niewielkim wsparciem · 2 – z częściowym wsparciem · 1 – ze stałym wsparciem · 0 – nie wykonuje · N – nie obserwowano / nie dotyczy.
Wynik obszaru = średnia z ocenionych pozycji, przeliczana na kwalifikator trudności ICF (3,50–4 → 0; 2,50–3,49 → 1; 1,50–2,49 → 2; 0,50–1,49 → 3; < 0,50 → 4).

## Aplikacja

1. **Uczeń i orzeczenie** – dane ucznia (także z kartoteki: import z Vulcana XLSX/CSV/XML albo wklejona tabela), szkoła i wersja kwestionariusza, orzeczenie, **kategorie diagnostyczne** (rodzaj niepełnosprawności z orzeczenia, dodatkowe rozpoznania, kategorie funkcjonalne), źródła informacji, zespół.
2. **Kwestionariusz** – pozycje wersji ucznia, profil funkcjonowania liczony na bieżąco, funkcje ciała, czynniki środowiskowe (bariery i ułatwienia), mocne strony, wyniki standaryzowanego KSzOF.
3. **Opisy obszarów** – **bank gotowych opisów** (9 obszarów, 34 podobszary, 5 poziomów samodzielności) z personalizacją `{osoba}`, `[forma m|forma ż]`. „Dobierz z kwestionariusza” wybiera opisy odpowiadające wynikom. Kolory w oknach wyboru (obszary, poziomy samodzielności, kategorie diagnostyczne) służą tylko nawigacji – dokument DOCX/PDF jest czarno-biały.

### Bank opisów a materiały MEN, ORE i kuratoriów

MEN, ORE, IBE ani kuratoria nie publikują urzędowego banku gotowych opisów. Przepisy i materiały określają:
- **obszary** – opinia szkoły dla poradni opisuje 7 obszarów z § 7 ust. 7 pkt 1 lit. b rozp. MEN z 2.03.2026 (a–g) oraz zakres i rodzaj trudności w realizacji programu nauczania (pkt 2); kwestionariusz ma 9 obszarów jak Szkolna Ocena Funkcjonalna IBE, a w opinii aplikacja układa je w 7 obszarów z rozporządzenia;
- **zasady języka** – opis codziennego funkcjonowania w naturalnych sytuacjach, mocne strony i trudności, bariery i ułatwienia, bez etykiet, bez opisów wyłącznie deficytowych, bez kodów ICF (`WRITING_RULES` w `kszof-data.js`).

Opisy w banku są autorskimi propozycjami napisanymi według tych zasad (wersja 1.1: nazwy obszarów zgodne z rozporządzeniem, opisy poziomów 0–1 przeredagowane na język funkcjonalny). Przy aktualizacji aplikacja podmienia tylko opisy, których użytkownik nie zmieniał.
4. **Wnioski i zalecenia** – potrzeby, przyczyny trudności, pomoc psychologiczno-pedagogiczna, efektywność IPET, poziom wsparcia, podsumowanie (z profilu albo z AI), zalecenia (z banku zaleceń albo z AI).

**Agent AI** buduje z tego materiału spójną ocenę: opis każdego obszaru, mocne strony, przyczyny, potrzeby, podsumowanie i zalecenia. Każdy element można przyjąć lub odrzucić przed wstawieniem.

Bez AI aplikacja działa w pełni: kwestionariusz, profil, dobór opisów, podsumowanie i zalecenia z banku, eksport DOCX/PDF.

### AI i prywatność

Tryby (Ustawienia → AI) jak w [Skrybie](https://github.com/z0z6/skryba): **Bez AI** (domyślnie), **Lokalny model** (LM Studio lub Ollama), **konta ChatGPT / Google Gemini / Claude** (logowanie oficjalnym programem, plan darmowy = tryb próbny), **klucz API Claude** (zaawansowane; jedyna opcja na Androidzie).

### Model lokalny: LM Studio, Ollama i pliki GGUF

- Aplikacja sama wykrywa **LM Studio** (program `lms`, serwer `127.0.0.1:1234`) i **Ollama** oraz pokazuje wszystkie pobrane w nich modele – wystarczy kliknąć „Używaj”.
- **Plik `.gguf`** można przeciągnąć do okna (albo „Wybierz plik…”). Aplikacja czyta metadane pliku, rozpoznaje model (Gemma 4, Bielik, PLLuM, Qwen, …), kwantyzację, MoE i długość kontekstu, ostrzega przed plikiem `mmproj` lub zbyt dużym dla RAM i dodaje model do LM Studio (`lms import`, bez kopiowania, gdy to możliwe) albo do Ollama (`ollama create` z Modelfile z parametrami rodziny modelu).
- Przy pierwszym użyciu aplikacja uruchamia serwer LM Studio i ładuje model z kontekstem 16K (domyślne 4K w LM Studio nie mieści całej oceny); przycisk „Załaduj teraz” robi to z wyprzedzeniem.
- Zalecane: **Gemma 4 26B A4B** (`gemma4:26b`, model MoE – dobry dla agenta, sprawny na laptopie z 32 GB RAM) i **Bielik 11B v3.1** (`SpeakLeash/bielik-11b-v3.1-instruct:Q4_K_M` – najbardziej naturalna polszczyzna, do wygładzania).

- Do modelu trafia wyłącznie materiał po pseudonimizacji: imię, nazwisko (także odmienione), PESEL, data urodzenia i adres są zastępowane znacznikami albo pomijane; kartoteka nie jest wysyłana nigdy.
- **Strażnik prywatności** sprawdza każde zapytanie przed wysyłką do dostawcy nielokalnego i blokuje je, jeśli zostały dane osobowe.
- Programy AI działają w pustym katalogu tymczasowym, bez narzędzi i bez internetu.

## Platformy

GitHub Actions (`.github/workflows/build.yml`) buduje przy każdym pushu na `main`:

| Platforma | Plik |
|---|---|
| Windows | `KSzOF-SOSW-<wersja>-instalator.exe` (dla bieżącego użytkownika) i `KSzOF-SOSW-<wersja>-portable.exe` |
| Windows 7/8/8.1 x64 | `KSzOF-SOSW-<wersja>-win7-instalator.exe` i `…-win7-portable.exe` (Electron 22) |
| Linux | `.AppImage` i `.deb` |
| Android | `.apk` (Capacitor) |

Tag `v*` (np. `v1.0.0`) publikuje wszystkie pliki jako wydanie.

- **Windows**: pliki są niepodpisane – SmartScreen pokaże ostrzeżenie („Więcej informacji → Uruchom mimo to”), a Smart App Control może je zablokować.
- **Windows 7/8/8.1**: osobna kompilacja na Electronie 22 (ostatnim działającym na tych systemach; bez nowych poprawek bezpieczeństwa). Działają: kwestionariusz, bank opisów, kategorie diagnostyczne, dobór opisów, eksport DOCX/PDF, kartoteka i agent AI z kluczem API Claude. Programy kont AI (ChatGPT, Gemini, Claude Code), LM Studio i Ollama wymagają Windows 10 lub nowszego – aplikacja informuje o tym w Ustawieniach → AI. Budowanie lokalne: `npm run dist:win7` (na Windows).
- **Android**: bez sekretów podpisu powstaje APK testowy (klucz debug). Dla stałego klucza (aktualizacje bez utraty danych) dodaj sekrety `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Na telefonie: oceny, kwestionariusz, bank opisów, DOCX/PDF przez „Udostępnij”, agent AI z kluczem API Claude.

## Rozwój

```bash
npm install          # kopiuje też biblioteki do src/renderer/vendor
npm test             # testy bez Electrona
npm start            # aplikacja desktopowa
npm run dist:linux   # AppImage + deb lokalnie
```

Logika wspólna dla komputera i Androida jest w `src/renderer/lib/` (moduły UMD: Node `require` i przeglądarka `window.KS`):
`kszof-data.js` (narzędzie), `score.js` (profil, KSzOF), `bank.js` (opisy i zalecenia), `diagnostics.js`, `ocena.js` (model oceny, dokumenty), `render.js` (DOCX/HTML), `questionnaire.js` (puste arkusze), `privacy.js`, `prompts.js` (agent AI), `people-import.js`.
Proces główny Electrona: `src/main/` (magazyn danych, eksport, konta AI, Ollama). Android: `src/renderer/platform-android.js`.

Licencja kodu: MIT. Treść kwestionariusza i banku opisów można dowolnie dostosowywać w aplikacji.
