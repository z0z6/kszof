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
3. **Opisy obszarów** – **bank gotowych opisów** (9 obszarów, 34 podobszary, 5 poziomów samodzielności) z personalizacją `{osoba}`, `[forma m|forma ż]`. „Dobierz z kwestionariusza” wybiera opisy odpowiadające wynikom.
4. **Wnioski i zalecenia** – potrzeby, przyczyny trudności, pomoc psychologiczno-pedagogiczna, efektywność IPET, poziom wsparcia, podsumowanie (z profilu albo z AI), zalecenia (z banku zaleceń albo z AI).

**Agent AI** buduje z tego materiału spójną ocenę: opis każdego obszaru, mocne strony, przyczyny, potrzeby, podsumowanie i zalecenia. Każdy element można przyjąć lub odrzucić przed wstawieniem.

Bez AI aplikacja działa w pełni: kwestionariusz, profil, dobór opisów, podsumowanie i zalecenia z banku, eksport DOCX/PDF.

### AI i prywatność

Tryby (Ustawienia → AI) jak w [Skrybie](https://github.com/z0z6/skryba): **Bez AI** (domyślnie), **Lokalny model** (Ollama, np. Bielik), **konta ChatGPT / Google Gemini / Claude** (logowanie oficjalnym programem, plan darmowy = tryb próbny), **klucz API Claude** (zaawansowane; jedyna opcja na Androidzie).

- Do modelu trafia wyłącznie materiał po pseudonimizacji: imię, nazwisko (także odmienione), PESEL, data urodzenia i adres są zastępowane znacznikami albo pomijane; kartoteka nie jest wysyłana nigdy.
- **Strażnik prywatności** sprawdza każde zapytanie przed wysyłką do dostawcy nielokalnego i blokuje je, jeśli zostały dane osobowe.
- Programy AI działają w pustym katalogu tymczasowym, bez narzędzi i bez internetu.

## Platformy

GitHub Actions (`.github/workflows/build.yml`) buduje przy każdym pushu na `main`:

| Platforma | Plik |
|---|---|
| Windows | `KSzOF-SOSW-<wersja>-instalator.exe` (dla bieżącego użytkownika) i `KSzOF-SOSW-<wersja>-portable.exe` |
| macOS | `.dmg` i `.zip` dla Apple Silicon (arm64) i Intel (x64) |
| Linux | `.AppImage` i `.deb` |
| Android | `.apk` (Capacitor) |

Tag `v*` (np. `v1.0.0`) publikuje wszystkie pliki jako wydanie.

- **Windows**: pliki są niepodpisane – SmartScreen pokaże ostrzeżenie („Więcej informacji → Uruchom mimo to”), a Smart App Control może je zablokować.
- **macOS**: aplikacja nie jest podpisana certyfikatem Apple – przy pierwszym uruchomieniu kliknij ikonę prawym przyciskiem → **Otwórz** (albo Ustawienia systemowe → Prywatność i ochrona → „Otwórz mimo to”).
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
