'use strict';
// Prosty, trwały magazyn danych w pliku JSON (zapis atomowy).
const fs = require('fs');
const path = require('path');
const { LIBRARY, RECOMMENDATIONS } = require('../renderer/lib/bank.js');
const MODES = ['none', 'local', 'codex', 'gemini', 'claude-code', 'api'];

const DEFAULT_SETTINGS = {
  profile: {
    name: '',
    title: 'wychowawca',
    institution: '', // nagłówek dokumentu (nazwa i adres ośrodka, każda linia osobno)
    city: ''
  },
  ai: {
    // 'none' – Bez AI | 'local' – model lokalny (Ollama) | 'codex' | 'gemini' | 'claude-code' – konta | 'api' – klucz API
    provider: 'none',
    order: ['codex', 'gemini', 'claude-code'], // kolejność kont przy przełączaniu po wyczerpaniu limitu
    fallback: true,
    connected: {}, // id konta -> true, gdy zalogowane
    consent: {}, // id konta -> data zgody na instalację i logowanie
    paths: {}, // id konta -> ścieżka wskazana ręcznie
    plans: {}, // id konta -> 'auto' | 'free' | 'paid' (ręczne ustawienie planu)
    detected: {}, // id konta -> { tier: 'free' | 'paid', plan } – plan wykryty z programu
    paidModels: true, // na płatnym planie korzystaj z wybranych mocniejszych modeli
    model: 'sonnet', // Claude Code
    codexModel: '', // ChatGPT – puste = domyślny model konta
    geminiModel: '', // Gemini – puste = domyślny model konta
    apiModel: 'claude-sonnet-5-5',
    claudePath: '',
    // model lokalny: engine 'auto' | 'ollama' | 'lmstudio'; model – nazwa w Ollama; lmsModel – klucz modelu w LM Studio
    local: { engine: 'auto', url: 'http://127.0.0.1:11434', model: '', lmsUrl: 'http://127.0.0.1:1234', lmsModel: '', ctx: 16384 }
  },
  // Wygląd dokumentu
  template: {
    header: '', // puste = dane ośrodka z profilu
    signature: '', // puste = imię, nazwisko i funkcja z profilu (gdy w ocenie nie wpisano zespołu)
    footnote: '',
    defaultRefStyle: 'imie',
    defaultDocType: 'ocena',
    numberSections: true,
    icfCodes: false, // kody ICF (d1…d9) w nagłówkach i tabeli profilu
    font: 'Times New Roman',
    fontSize: 12,
    lineSpacing: 1.5,
    marginCm: 2.5,
    justify: true,
    firstLineIndent: true
  },
  // Szablony placówek, w których psycholog wydaje opinie
  presets: require('./presets-default').PRESETS,
  recommendations: null, // null = domyślny bank zaleceń
  ui: { theme: 'system' }
};

const DATA_VERSION = 2;

const DEFAULT_DATA = {
  version: DATA_VERSION,
  settings: DEFAULT_SETTINGS,
  opinions: [], // oceny uczniów
  people: [], // kartoteka uczniów zaimportowana z pliku (np. z Vulcana)
  library: null // null = jeszcze nie zmieniano; wczytywany jest bank domyślny
};

function deepMerge(base, extra) {
  if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
  if (base && typeof base === 'object') {
    const out = { ...base };
    if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
      for (const k of Object.keys(extra)) {
        out[k] = k in base ? deepMerge(base[k], extra[k]) : extra[k];
      }
    }
    return out;
  }
  return extra === undefined ? base : extra;
}

// Uzupełnia dane zapisane przez starsze wersje aplikacji.
function migrate(data) {
  if (!MODES.includes(data.settings.ai.provider)) data.settings.ai.provider = 'none';
  // 1.1: nazwy obszarów wg § 7 ust. 7 rozp. MEN z 2.03.2026 i opisy poziomów 0–1 w języku funkcjonalnym
  if ((data.version || 1) < 2) require('../renderer/lib/bank-updates.js').upgradeLibrary(data.library);
  data.version = DATA_VERSION;
  return data;
}

class Store {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'kszof-dane.json');
    this.data = this._load();
    this.listeners = new Set();
  }

  _load() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      return migrate(deepMerge(JSON.parse(JSON.stringify(DEFAULT_DATA)), raw));
    } catch (e) {
      if (fs.existsSync(this.file)) {
        try { fs.copyFileSync(this.file, this.file + '.uszkodzony-' + Date.now()); } catch (_) { /* ignore */ }
      }
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
  }

  save() {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmp, this.file);
    for (const fn of this.listeners) { try { fn(); } catch (_) { /* ignore */ } }
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  get settings() { return this.data.settings; }

  updateSettings(patch) {
    this.data.settings = deepMerge(this.data.settings, patch);
    this.save();
    return this.data.settings;
  }

  get library() {
    if (!Array.isArray(this.data.library)) this.data.library = JSON.parse(JSON.stringify(LIBRARY));
    return this.data.library;
  }

  setLibrary(lib) { this.data.library = lib; this.save(); return this.data.library; }
  resetLibrary() { this.data.library = JSON.parse(JSON.stringify(LIBRARY)); this.save(); return this.data.library; }

  get recommendations() { return this.data.settings.recommendations || RECOMMENDATIONS; }

  // Dodaje lub aktualizuje osoby w kartotece (klucz: PESEL albo nazwisko + imię + data urodzenia).
  mergePeople(list) {
    const key = (p) => (p.pesel ? 'p:' + p.pesel : `n:${p.lastName}|${p.firstName}|${p.birthDate}`.toLowerCase());
    const map = new Map(this.data.people.map((p) => [key(p), p]));
    let added = 0, updated = 0;
    for (const p of list) {
      const k = key(p);
      if (map.has(k)) { Object.assign(map.get(k), p, { id: map.get(k).id }); updated++; } else { map.set(k, p); this.data.people.push(p); added++; }
    }
    this.data.people.sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'pl'));
    this.save();
    return { added, updated, total: this.data.people.length };
  }

  clearPeople() { this.data.people = []; this.save(); }

  opinion(id) { return this.data.opinions.find((o) => o.id === id) || null; }

  saveOpinion(op) {
    op.updatedAt = new Date().toISOString();
    const i = this.data.opinions.findIndex((o) => o.id === op.id);
    if (i >= 0) this.data.opinions[i] = op; else this.data.opinions.unshift(op);
    this.save();
    return op;
  }

  removeOpinion(id) {
    this.data.opinions = this.data.opinions.filter((o) => o.id !== id);
    this.save();
  }
}

module.exports = { Store, DEFAULT_SETTINGS, DATA_VERSION, migrate };
