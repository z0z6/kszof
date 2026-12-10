'use strict';
// Rozpoznawanie pliku modelu GGUF (llama.cpp / LM Studio / Ollama) po metadanych z nagłówka pliku.
// Czytamy tylko początek pliku (metadane), bez wag – działa w ułamku sekundy także dla plików 20 GB.

const fs = require('fs');
const path = require('path');
const os = require('os');

const T = { U8: 0, I8: 1, U16: 2, I16: 3, U32: 4, I32: 5, F32: 6, BOOL: 7, STRING: 8, ARRAY: 9, U64: 10, I64: 11, F64: 12 };
const SCALAR = { 0: 1, 1: 1, 2: 2, 3: 2, 4: 4, 5: 4, 6: 4, 7: 1, 10: 8, 11: 8, 12: 8 };

// llama_ftype → nazwa kwantyzacji
const FILE_TYPES = {
  0: 'F32', 1: 'F16', 2: 'Q4_0', 3: 'Q4_1', 7: 'Q8_0', 8: 'Q5_0', 9: 'Q5_1', 10: 'Q2_K', 11: 'Q3_K_S', 12: 'Q3_K_M', 13: 'Q3_K_L',
  14: 'Q4_K_S', 15: 'Q4_K_M', 16: 'Q5_K_S', 17: 'Q5_K_M', 18: 'Q6_K', 19: 'IQ2_XXS', 20: 'IQ2_XS', 21: 'Q2_K_S', 22: 'IQ3_XS',
  23: 'IQ3_XXS', 24: 'IQ1_S', 25: 'IQ4_NL', 26: 'IQ3_S', 27: 'IQ3_M', 28: 'IQ2_S', 29: 'IQ2_M', 30: 'IQ4_XS', 31: 'IQ1_M', 32: 'BF16',
  36: 'TQ1_0', 37: 'TQ2_0', 38: 'MXFP4'
};

// Czytnik sekwencyjny z buforem (plik może mieć dziesiątki GB – czytamy kawałkami).
class Reader {
  constructor(fd, limit) { this.fd = fd; this.pos = 0; this.buf = Buffer.alloc(0); this.bufStart = 0; this.limit = limit; }
  need(n) {
    const end = this.pos + n;
    if (end > this.limit) throw new Error('Metadane modelu są nieoczekiwanie duże – plik może być uszkodzony.');
    if (this.pos >= this.bufStart && end <= this.bufStart + this.buf.length) return;
    const size = Math.max(n, 4 * 1024 * 1024);
    const b = Buffer.alloc(size);
    const read = fs.readSync(this.fd, b, 0, size, this.pos);
    if (read < n) throw new Error('Plik jest za krótki – pobieranie mogło się nie zakończyć.');
    this.buf = b.subarray(0, read);
    this.bufStart = this.pos;
  }
  slice(n) { this.need(n); const o = this.pos - this.bufStart; this.pos += n; return this.buf.subarray(o, o + n); }
  u32() { return this.slice(4).readUInt32LE(0); }
  u64() { return Number(this.slice(8).readBigUInt64LE(0)); }
  str() { const n = this.u64(); if (n > 64 * 1024 * 1024) throw new Error('Nieprawidłowy plik GGUF.'); return this.slice(n).toString('utf8'); }
  skip(n) { this.pos += n; }
  value(type, keep) {
    switch (type) {
      case T.U8: return this.slice(1).readUInt8(0);
      case T.I8: return this.slice(1).readInt8(0);
      case T.U16: return this.slice(2).readUInt16LE(0);
      case T.I16: return this.slice(2).readInt16LE(0);
      case T.U32: return this.u32();
      case T.I32: return this.slice(4).readInt32LE(0);
      case T.F32: return this.slice(4).readFloatLE(0);
      case T.BOOL: return this.slice(1).readUInt8(0) !== 0;
      case T.STRING: return this.str();
      case T.U64: return this.u64();
      case T.I64: return Number(this.slice(8).readBigInt64LE(0));
      case T.F64: return this.slice(8).readDoubleLE(0);
      case T.ARRAY: {
        const et = this.u32();
        const len = this.u64();
        if (SCALAR[et] != null) {
          if (!keep || len > 64) { this.skip(SCALAR[et] * len); return { length: len }; }
          const out = []; for (let i = 0; i < len; i++) out.push(this.value(et)); return out;
        }
        if (et === T.STRING) {
          // listy tokenów mają setki tysięcy pozycji – pomijamy je, czytając tylko długości
          for (let i = 0; i < len; i++) { const n = this.u64(); this.skip(n); }
          return { length: len };
        }
        for (let i = 0; i < len; i++) this.value(et, false);
        return { length: len };
      }
      default: throw new Error('Nieznany typ danych w pliku GGUF.');
    }
  }
}

function readMetadata(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const r = new Reader(fd, Math.min(size, 200 * 1024 * 1024));
    const magic = r.slice(4).toString('latin1');
    if (magic !== 'GGUF') throw new Error('To nie jest plik modelu GGUF.');
    const version = r.u32();
    if (version < 2) throw new Error('Za stara wersja pliku GGUF.');
    const tensors = r.u64();
    const count = r.u64();
    const meta = {};
    for (let i = 0; i < count; i++) {
      const key = r.str();
      const type = r.u32();
      const keep = !/^tokenizer\.ggml\.(tokens|scores|token_type|merges)/.test(key);
      const v = r.value(type, keep);
      if (keep && !(v && typeof v === 'object' && !Array.isArray(v))) meta[key] = v;
      if (key === 'tokenizer.chat_template') meta[key] = String(v).slice(0, 400);
    }
    return { version, tensors, size, meta };
  } finally { fs.closeSync(fd); }
}

// Profile znanych rodzin modeli – parametry generowania i ocena przydatności do pisania po polsku.
const FAMILIES = [
  {
    id: 'gemma4', test: (a, n) => /gemma4/.test(a) || /gemma[-_ ]?4/i.test(n), label: 'Gemma 4',
    temperature: 0.5, stop: [], think: false, ctx: 16384,
    note: 'Dobra polszczyzna i rzetelne trzymanie formatu – najlepszy wybór dla agenta AI (cała ocena). Wariant 26B A4B (MoE) jest szybki także bez mocnej karty graficznej.',
    rank: 1
  },
  {
    id: 'bielik', test: (a, n) => /bielik/i.test(n), label: 'Bielik',
    temperature: 0.1, stop: ['<|im_end|>', '<|im_start|>'], ctx: 16384,
    note: 'Polski model od SpeakLeash – bardzo naturalny styl. Najlepszy do „Wygładź z AI”; przy całej ocenie czasem gubi format – wtedy użyj Gemmy.',
    rank: 2
  },
  {
    id: 'pllum', test: (a, n) => /pllum/i.test(n), label: 'PLLuM',
    temperature: 0.2, stop: [], ctx: 8192,
    note: 'Polski model administracji publicznej. Poprawny język, słabszy w złożonych poleceniach niż Gemma 4 i Bielik v3.',
    rank: 3
  },
  {
    id: 'qwen', test: (a, n) => /qwen/i.test(a) || /qwen/i.test(n), label: 'Qwen',
    temperature: 0.4, stop: [], think: false, ctx: 16384,
    note: 'Dobry w zadaniach z formatem JSON; polszczyzna poprawna, czasem mniej naturalna.',
    rank: 3
  },
  { id: 'gemma', test: (a, n) => /gemma/.test(a) || /gemma/i.test(n), label: 'Gemma', temperature: 0.4, stop: [], ctx: 8192, note: 'Starsza generacja Gemmy – działa, ale Gemma 4 pisze lepiej.', rank: 4 },
  { id: 'mistral', test: (a, n) => /mistral|ministral/i.test(a + n), label: 'Mistral', temperature: 0.3, stop: [], ctx: 8192, note: 'Model ogólny – sprawdź jakość tekstu na jednej ocenie.', rank: 4 },
  { id: 'llama', test: (a, n) => /llama/i.test(a + n), label: 'Llama', temperature: 0.3, stop: [], ctx: 8192, note: 'Model ogólny – sprawdź jakość tekstu na jednej ocenie.', rank: 4 }
];
const GENERIC = { id: 'other', label: 'Model', temperature: 0.3, stop: [], ctx: 8192, note: 'Nieznana rodzina modelu – aplikacja użyje bezpiecznych ustawień. Sprawdź jakość na jednej ocenie.', rank: 5 };

function familyOf(arch, name) {
  return FAMILIES.find((f) => f.test(String(arch || '').toLowerCase(), String(name || ''))) || GENERIC;
}

const gb = (n) => (n / 1e9).toFixed(1).replace('.', ',') + ' GB';

// Pełne rozpoznanie: nazwa, rozmiar, kwantyzacja, MoE, kontekst, rodzina i ostrzeżenia sprzętowe.
function inspect(file) {
  const base = path.basename(file);
  if (!/\.gguf$/i.test(base)) throw new Error('Wybierz plik z rozszerzeniem .gguf.');
  const { size, meta } = readMetadata(file);
  const arch = String(meta['general.architecture'] || '');
  if (/^clip$|mmproj/i.test(arch) || /mmproj/i.test(base) || meta['general.type'] === 'mmproj') {
    throw new Error('To plik projektora obrazu (mmproj), a nie model językowy. Wybierz główny plik modelu .gguf.');
  }
  const name = String(meta['general.name'] || meta['general.basename'] || base.replace(/\.gguf$/i, ''));
  const fam = familyOf(arch, `${name} ${base}`);
  const ft = meta['general.file_type'];
  const quant = FILE_TYPES[ft] || (base.match(/(IQ\d_[A-Z_]+|Q\d_K_[SML]|Q\d_K|Q\d_\d|BF16|F16|MXFP4)/i) || [])[1] || '';
  const experts = meta[`${arch}.expert_count`] || 0;
  const usedExperts = meta[`${arch}.expert_used_count`] || 0;
  const ctxMax = meta[`${arch}.context_length`] || 0;
  const sizeLabel = String(meta['general.size_label'] || '');
  const split = /-(\d{5})-of-(\d{5})\.gguf$/i.exec(base);
  const warnings = [];
  const ram = os.totalmem();
  if (size > ram * 0.85) warnings.push(`Plik (${gb(size)}) jest większy niż pamięć RAM komputera (${gb(ram)}) – model może nie dać się uruchomić.`);
  else if (size > ram * 0.6) warnings.push(`Model zajmie większość pamięci RAM (${gb(size)} z ${gb(ram)}) – zamknij inne programy podczas pracy.`);
  if (split && split[1] !== '00001') warnings.push('To nie jest pierwsza część modelu podzielonego na pliki – wskaż plik kończący się na -00001-of-….gguf (pozostałe części muszą leżeć w tym samym folderze).');
  if (!meta['tokenizer.chat_template'] && fam.id === 'other') warnings.push('Plik nie zawiera szablonu rozmowy – model może odpowiadać nieprawidłowo.');
  const slug = (fam.id === 'other' ? name : `${fam.id}-${sizeLabel || name}`).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) + (quant ? '-' + quant.toLowerCase().replace(/_/g, '') : '');
  return {
    file, fileName: base, size, sizeText: gb(size), arch, name, family: fam.id, familyLabel: fam.label,
    quant, experts, usedExperts, moe: experts > 1, sizeLabel, ctxMax, hasTemplate: !!meta['tokenizer.chat_template'],
    params: { temperature: fam.temperature, stop: fam.stop, think: fam.think, ctx: Math.min(fam.ctx, ctxMax || fam.ctx) },
    note: fam.note, rank: fam.rank, warnings, slug: 'kszof-' + slug
  };
}

// Modelfile dla `ollama create` (szablon rozmowy pochodzi z pliku GGUF)
function modelfile(info) {
  const lines = [`FROM "${info.file.replace(/\\/g, '/')}"`, `PARAMETER temperature ${info.params.temperature}`, `PARAMETER num_ctx ${info.params.ctx}`];
  for (const s of info.params.stop || []) lines.push(`PARAMETER stop "${s}"`);
  return lines.join('\n') + '\n';
}

// Parametry generowania dla modelu wskazanego tylko nazwą (Ollama/LM Studio)
function paramsForName(name) { const f = familyOf('', name); return { temperature: f.temperature, stop: f.stop, think: f.think, ctx: f.ctx, family: f.id }; }

module.exports = { readMetadata, inspect, modelfile, familyOf, paramsForName, FAMILIES, FILE_TYPES };
