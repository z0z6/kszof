'use strict';
// Testy bez Electrona: dane narzędzia, profil, dobór opisów, dokumenty, prywatność, agent AI na atrapie modelu.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const LIB = path.join(__dirname, '..', 'src', 'renderer', 'lib');
const D = require(path.join(LIB, 'kszof-data.js'));
const S = require(path.join(LIB, 'score.js'));
const G = require(path.join(LIB, 'diagnostics.js'));
const B = require(path.join(LIB, 'bank.js'));
const O = require(path.join(LIB, 'ocena.js'));
const P = require(path.join(LIB, 'privacy.js'));
const T = require(path.join(LIB, 'prompts.js'));
const Q = require(path.join(LIB, 'questionnaire.js'));
const R = require(path.join(LIB, 'render.js'));

let passed = 0, failed = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

const SETTINGS = { template: { font: 'Times New Roman', fontSize: 12, lineSpacing: 1.5, marginCm: 2.5, justify: true, firstLineIndent: true, numberSections: true, header: 'SOSW nr 1' }, profile: { city: 'Kraków', name: 'Anna Nowak', title: 'wychowawca' }, presets: [] };
function sample(version = 'spdp', docType = 'ocena') {
  const op = O.emptyOcena('t1', { version, docType });
  Object.assign(op.person, { firstName: 'Zofia', lastName: 'Wiśniewska', gender: 'k', birthDate: '2008-03-15', pesel: '08231512345', address: 'ul. Lipowa 7, 30-001 Kraków' });
  D.itemsFor(version).forEach((a, i) => a.items.forEach((x, j) => { op.answers[x.id] = (i + j) % 5; }));
  op.diagnosis.orzeczenie = ['ni-umiarkowany', 'autyzm'];
  op.env = { e310: 2, e250: -2 }; op.body = { b140: 2 };
  op.strengths = 'Dobra pamięć wzrokowa, Zofia chętnie pracuje w ogrodzie.';
  op.notes = 'Wiśniewskiej pomaga plan obrazkowy.';
  return op;
}

test('dane: wersje, obszary, unikalne id, kody ICF', () => {
  assert.strictEqual(D.VERSIONS.length, 4);
  assert.strictEqual(D.AREAS.length, 9);
  const ids = D.allItems().map((x) => x.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  for (const x of D.allItems()) { assert.ok(/^d\d/.test(x.icf), x.id); assert.ok(x.v.every((v) => ['sp', 'spf', 'bs', 'spdp'].includes(v))); }
  for (const v of D.VERSIONS) { const n = D.itemsFor(v.id).reduce((s, a) => s + a.items.length, 0); assert.ok(n >= 55, v.id + ' ' + n); assert.ok(D.itemsFor(v.id).every((a) => a.items.length >= 2), v.id); }
  for (const v of D.OFFICIAL.versions) assert.strictEqual(v.counts.length, 9);
  assert.deepStrictEqual(D.OFFICIAL.versions.map((v) => v.counts.reduce((a, b) => a + b, 0)), [52, 52, 50, 54]);
});

test('bank: każdy podobszar ma pozycje z kwestionariusza i 5 poziomów lub mniej, {osoba} w mianowniku', () => {
  const items = new Set(D.allItems().map((x) => x.id));
  for (const c of B.LIBRARY) {
    assert.ok(D.AREAS.find((a) => a.id === c.id), c.id);
    for (const s of c.subs) {
      assert.ok(s.items.length && s.items.every((id) => items.has(id)), s.id);
      assert.ok(s.variants.length >= 3 && s.variants.every((v) => typeof v.level === 'number'), s.id);
      for (const v of s.variants) assert.ok(!/(wywołuj[eą] u|Udział|Uwaga|Czytanie|Preferencje|Czas wolny) \{osoba\}/.test(v.text), v.id);
    }
  }
  for (const a of D.AREAS) assert.ok((B.RECOMMENDATIONS[a.id] || []).length >= 2, a.id);
});

test('profil: średnie, kwalifikatory, N nie liczy się', () => {
  assert.strictEqual(S.qualifierOf(4), 0); assert.strictEqual(S.qualifierOf(3.5), 0); assert.strictEqual(S.qualifierOf(3.49), 1);
  assert.strictEqual(S.qualifierOf(2), 2); assert.strictEqual(S.qualifierOf(1), 3); assert.strictEqual(S.qualifierOf(0.2), 4);
  const a = { 'a1.1': 4, 'a1.2': 2, 'a1.4': 'N' };
  const p = S.areaProfile('sp', a).find((x) => x.id === 'a1');
  assert.strictEqual(p.mean, 3); assert.strictEqual(p.answered, 2); assert.strictEqual(p.na, 1); assert.strictEqual(p.qualifier, 1);
  assert.deepStrictEqual(p.strengths, ['a1.1']);
  assert.strictEqual(S.completion('sp', a).filled, 3);
});

test('oficjalny KSzOF: Mj, wynik ogólny, sten, kontrola zakresu', () => {
  const r = S.officialResult({ version: 'SPP', respondent: 'nauczyciel', sums: [45, 21, 27, 6, 12, 6, 24, 15, 6], sten: 4 });
  assert.strictEqual(r.areas[0].mj, 3); assert.strictEqual(r.total, 162); assert.strictEqual(r.mjTotal, 3);
  assert.strictEqual(r.band.label, 'wynik niski');
  const bad = S.officialResult({ version: 'SPP', sums: [100, '', '', '', '', '', '', '', ''] });
  assert.ok(bad.areas[0].invalid); assert.strictEqual(bad.total, null);
});

test('diagnostyka: grupy pojedynczego wyboru i sugerowana wersja', () => {
  let sel = G.toggle('orzeczenie', [], 'ni-lekki');
  sel = G.toggle('orzeczenie', sel, 'ni-znaczny');
  assert.deepStrictEqual(sel, ['ni-znaczny']);
  sel = G.toggle('orzeczenie', sel, 'autyzm');
  assert.ok(G.diagText('orzeczenie', sel).includes('autyzm, w tym zespół Aspergera'));
  assert.strictEqual(G.suggestVersion({ orzeczenie: sel }, 'sp'), 'spf');
  assert.strictEqual(G.suggestVersion({ orzeczenie: ['ni-lekki'] }, 'bs'), 'bs');
});

test('dobór opisów z kwestionariusza: poziom, płeć, nie nadpisuje ręcznych', () => {
  const op = sample();
  const n = O.autoPick(op, B.LIBRARY);
  assert.ok(n > 20, 'dobrano ' + n);
  const sec = op.sections.a1.items['a1-uwaga'];
  const lvl = S.levelOf((op.answers['a1.1'] + op.answers['a1.2']) / 2);
  assert.strictEqual(sec.variantId, `a1-uwaga-L${lvl}`);
  assert.ok(!/\{osoba\}|\[/.test(sec.text));
  op.sections.a1.items['a1-uwaga'] = { variantId: null, text: 'Ręczny opis.', auto: false };
  op.answers['a1.1'] = 4; op.answers['a1.2'] = 4;
  O.autoPick(op, B.LIBRARY);
  assert.strictEqual(op.sections.a1.items['a1-uwaga'].text, 'Ręczny opis.');
  O.autoPick(op, B.LIBRARY, { force: true });
  assert.strictEqual(op.sections.a1.items['a1-uwaga'].variantId, 'a1-uwaga-L4');
  const zal = O.personalize('{osoba} jest [zależny|zależna].', op.person);
  assert.strictEqual(zal, 'Zofia jest zależna.');
});

test('tekst obszaru: podmiot domyślny po powtórzonym imieniu', () => {
  const p = { firstName: 'Zofia', gender: 'k', refStyle: 'imie' };
  assert.strictEqual(O.dropRepeatedSubject('Zofia czyta. Zofia pisze. Na obecnym etapie Zofia liczy. Zofia rysuje.', p), 'Zofia czyta. Pisze. Na obecnym etapie Zofia liczy. Zofia rysuje.');
  assert.strictEqual(O.dropRepeatedSubject('Uczennica czyta. Uczennica pisze.', { gender: 'k', refStyle: 'uczen' }), 'Uczennica czyta. Pisze.');
});

test('podsumowanie i zalecenia bez AI', () => {
  const op = sample(); op.support.level = 2;
  const s = O.autoSummary(op);
  assert.ok(s.includes('uczennicy') && s.includes('Zespół rekomenduje poziom 2 – wsparcie dodatkowe (zajęcia'), s);
  const r = O.autoRecommendations(op).split('\n');
  assert.ok(r.length >= 3 && r.every((l) => l.startsWith('– ')));
});

test('dokument: trzy rodzaje, tabela profilu, DOCX i HTML', async () => {
  for (const dt of ['ocena', 'opinia', 'wopfu']) {
    const op = sample('spdp', dt);
    O.autoPick(op, B.LIBRARY);
    op.summary = 'Podsumowanie.'; op.recommendations = '– Zalecenie.'; op.causes = 'Przyczyny.'; op.ppHelp = 'Pomoc.'; op.needs = 'Potrzeby.'; op.effectiveness = 'Efektywność.';
    op.official = { version: 'SPP', respondent: 'nauczyciel', sums: [45, 21, 27, 6, 12, 6, 24, 15, 6], sten: 4, date: '' };
    const m = O.buildModel(op, B.LIBRARY, SETTINGS);
    const text = m.blocks.map((b) => (b.rows ? b.rows.flat().join(' ') : b.runs.map((r) => r.text).join(''))).join('\n');
    assert.ok(text.includes(O.DOC_TYPES.find((d) => d.id === dt).title), dt);
    assert.ok(m.blocks.some((b) => b.kind === 'table'), dt + ' tabela');
    assert.ok(text.includes('Wynik ogólny w normach stenowych: 4 sten'), dt + ' sten');
    if (dt === 'wopfu') assert.ok(text.includes('Ocena efektywności'));
    if (dt === 'opinia') assert.ok(text.includes('Załącznik: aktualna wielospecjalistyczna ocena'));
    const buf = await R.renderDocx(m, { title: 'x' });
    assert.ok(buf.length > 4000 && buf[0] === 0x50);
    const html = R.renderHtml(m);
    assert.ok(html.includes('<table') && html.includes('Zofia Wiśniewska'));
  }
});

test('pusty arkusz kwestionariusza: wszystkie wersje', async () => {
  const m = Q.buildModel({ version: 'all', manual: true, settings: SETTINGS });
  const tables = m.blocks.filter((b) => b.kind === 'table');
  assert.ok(tables.length >= 4 * 12);
  const buf = await R.renderDocx(m);
  assert.ok(buf.length > 10000);
  assert.strictEqual(Q.fileBase('spdp'), 'KSzOF-SOSW - arkusz SPdP');
});

test('prywatność: materiał AI bez danych osobowych, strażnik wykrywa wycieki', async () => {
  const op = sample();
  O.autoPick(op, B.LIBRARY);
  op.sections.a1.extra = 'Zofia Wiśniewska, PESEL 08231512345, mieszka przy ul. Lipowa 7.';
  const material = O.aiMaterial(op, B.LIBRARY);
  const raw = JSON.stringify(material);
  assert.ok(!raw.includes('2008-03-15') && !raw.includes('Kraków'));
  let sent = null;
  const run = async (req) => {
    sent = req;
    return { text: '```json\n' + JSON.stringify({ obszary: { a1: '«OSOBA» skupia uwagę krótko. «IMIĘ» lubi pracę z obrazkami.' }, mocneStrony: 'Dobra pamięć wzrokowa.', podsumowanie: '«OSOBA» funkcjonuje…', zalecenia: ['Plan obrazkowy.', 'Krótkie etapy pracy.'] }) + '\n```' };
  };
  const guarded = async (req) => { const leaks = P.findLeaks(req.system + req.prompt, op.person); if (leaks.length) throw new Error('Strażnik prywatności zablokował wysyłkę: ' + leaks.join(', ')); return run(req); };
  await assert.rejects(T.composeDocument(guarded, { material, person: op.person, refName: O.refName(op.person) }), /PESEL/);
  op.sections.a1.extra = 'Zofia pracuje chętnie, gdy Wiśniewskiej przypomina się zasady.';
  const r = await T.composeDocument(guarded, { material: O.aiMaterial(op, B.LIBRARY), person: op.person, refName: O.refName(op.person) });
  assert.ok(sent && !/Zofi|Wiśniewsk/.test(sent.prompt), 'w prompcie zostały dane');
  assert.ok(r.areas.a1.startsWith('Zofia skupia uwagę'));
  assert.ok(r.recommendations.split('\n').length === 2);
  assert.deepStrictEqual(P.findLeaks('tekst bez danych', op.person), []);
});

test('magazyn danych i migracja', () => {
  const { Store } = require('../src/main/store.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kszof-test-'));
  const s = new Store(dir);
  assert.strictEqual(s.library.length, 9);
  assert.strictEqual(s.settings.presets.length, 4);
  assert.strictEqual(s.settings.ai.provider, 'none');
  s.saveOpinion(O.emptyOcena('x1'));
  const s2 = new Store(dir);
  assert.strictEqual(s2.data.opinions.length, 1);
  fs.writeFileSync(path.join(dir, 'kszof-dane.json'), JSON.stringify({ settings: { ai: { provider: 'cos' } } }));
  assert.strictEqual(new Store(dir).settings.ai.provider, 'none');
});

test('import kartoteki z tabeli', () => {
  const people = require(path.join(LIB, 'people-import.js')).textToPeople('Nazwisko\tImię\tOddział\tPESEL\nNowak\tAnna\tSPdP II\t08231512345');
  assert.strictEqual(people.length, 1);
  assert.strictEqual(people[0].klass, 'SPdP II');
  assert.strictEqual(people[0].gender, 'k');
});

test('dostawcy AI: łańcuch kont i klasyfikacja błędów (z Skryby)', () => {
  const { providerChain, classify } = require('../src/main/ai/providers.js');
  const chain = providerChain({ provider: 'gemini', connected: { gemini: true, codex: true }, fallback: true, order: ['codex', 'gemini', 'claude-code'], plans: {}, detected: {} });
  assert.strictEqual(chain[0], 'gemini'); assert.ok(chain.includes('codex'));
  assert.strictEqual(classify({ id: 'gemini', name: 'Gemini' }, 'Individual quota reached').code, 'AI_LIMIT');
});


// ── 1.1 ──
function writeGguf(file, kv, tokens = 3000) {
  const parts = [];
  const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
  const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
  const str = (t) => { const b = Buffer.from(t, 'utf8'); return Buffer.concat([u64(b.length), b]); };
  const entries = Object.entries(kv);
  parts.push(Buffer.from('GGUF', 'latin1'), u32(3), u64(0), u64(entries.length + 1));
  for (const [k, v] of entries) {
    parts.push(str(k));
    if (typeof v === 'string') parts.push(u32(8), str(v));
    else parts.push(u32(4), u32(v));
  }
  parts.push(str('tokenizer.ggml.tokens'), u32(9), u32(8), u64(tokens));
  for (let i = 0; i < tokens; i++) parts.push(str('tok' + i));
  parts.push(Buffer.alloc(1024));
  fs.writeFileSync(file, Buffer.concat(parts));
}

test('GGUF: rozpoznanie Gemma 4 MoE i Bieliku, Modelfile, odrzucenie mmproj', () => {
  const G = require('../src/main/ai/gguf.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kszof-gguf-'));
  const g4 = path.join(dir, 'gemma-4-26B-A4B-it-Q4_K_M.gguf');
  writeGguf(g4, { 'general.architecture': 'gemma4', 'general.name': 'Gemma 4 26B A4B It', 'general.size_label': '26B-A4B', 'general.file_type': 15, 'gemma4.expert_count': 128, 'gemma4.expert_used_count': 8, 'gemma4.context_length': 262144, 'tokenizer.chat_template': '{{ bos_token }}…' }, 20000);
  const a = G.inspect(g4);
  assert.strictEqual(a.family, 'gemma4'); assert.ok(a.moe); assert.strictEqual(a.quant, 'Q4_K_M'); assert.strictEqual(a.params.ctx, 16384); assert.strictEqual(a.params.think, false);
  assert.ok(/^kszof-gemma4-26b-a4b-q4km$/.test(a.slug), a.slug);
  const bl = path.join(dir, 'Bielik-11B-v3.1-Instruct.Q4_K_M.gguf');
  writeGguf(bl, { 'general.architecture': 'llama', 'general.name': 'Bielik 11B v3.1 Instruct', 'general.file_type': 15, 'llama.context_length': 32768 });
  const b = G.inspect(bl);
  assert.strictEqual(b.family, 'bielik'); assert.strictEqual(b.params.temperature, 0.1);
  const mf = G.modelfile(b);
  assert.ok(mf.includes('FROM "') && mf.includes('PARAMETER stop "<|im_end|>"') && mf.includes('num_ctx 16384'));
  const mm = path.join(dir, 'mmproj-gemma-4.gguf');
  writeGguf(mm, { 'general.architecture': 'clip', 'general.name': 'mmproj' });
  assert.throws(() => G.inspect(mm), /projektora/);
  const bad = path.join(dir, 'zly.gguf'); fs.writeFileSync(bad, 'nie model');
  assert.throws(() => G.inspect(bad));
  assert.strictEqual(G.paramsForName('gemma4:26b').family, 'gemma4');
  assert.strictEqual(G.paramsForName('SpeakLeash/bielik-11b-v3.1-instruct:Q4_K_M').family, 'bielik');
});

test('LM Studio: model lokalny przez atrapę lms i serwer OpenAI (ładowanie z kontekstem, czat)', async () => {
  const http = require('http');
  const seen = [];
  const srv = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      seen.push(req.method + ' ' + req.url + ' ' + body);
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/v1/models') return res.end(JSON.stringify({ data: [{ id: 'google/gemma-4-26b-a4b' }] }));
      if (req.url === '/v1/chat/completions') return res.end(JSON.stringify({ choices: [{ message: { content: '```json\n{"ok":true}\n```' } }] }));
      res.statusCode = 404; res.end('{}');
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'kszof-lms-'));
  const logf = path.join(bin, 'calls.txt');
  fs.writeFileSync(path.join(bin, 'lms'), `#!/bin/bash\necho "$@" >> "${logf}"\ncase "$1" in\n ls) echo '[{"type":"llm","modelKey":"google/gemma-4-26b-a4b","displayName":"Gemma 4 26B A4B","path":"lmstudio-community/gemma-4-26B-A4B-it-GGUF/gemma-4-26B-A4B-it-Q4_K_M.gguf","sizeBytes":17000000000}]';;\n ps) echo '[]';;\n load) exit 0;;\n server) exit 0;;\nesac\n`, { mode: 0o755 });
  const { LocalProvider } = require('../src/main/ai/providers.js');
  const settings = { ai: { provider: 'local', paths: { lms: path.join(bin, 'lms') }, local: { engine: 'lmstudio', lmsModel: 'google/gemma-4-26b-a4b', lmsUrl: `http://127.0.0.1:${port}`, ctx: 16384 } } };
  const p = new LocalProvider(settings);
  const r = await p.run({ system: 's', prompt: 'p' });
  srv.close();
  assert.ok(r.text.includes('"ok"'));
  const calls = fs.readFileSync(logf, 'utf8');
  assert.ok(/load google\/gemma-4-26b-a4b --context-length 16384 --identifier kszof-sosw --yes/.test(calls), calls);
  const chat = JSON.parse(seen.find((x) => x.startsWith('POST /v1/chat/completions')).split(' ').slice(2).join(' '));
  assert.strictEqual(chat.model, 'kszof-sosw'); assert.strictEqual(chat.temperature, 0.5);
  const st = await require('../src/main/ai/lmstudio.js').status(`http://127.0.0.1:${port + 1}`, path.join(bin, 'lms'));
  assert.ok(st.cli && st.models[0].name === 'google/gemma-4-26b-a4b' && st.models[0].size === 17000000000);
});

test('Ollama: parametry rodziny modelu (Gemma 4 bez myślenia, kontekst 16K)', async () => {
  const http = require('http');
  let got = null;
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => { if (req.url === '/api/chat') got = JSON.parse(b); res.end(JSON.stringify({ message: { content: '{"ok":true}' } })); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const { LocalProvider } = require('../src/main/ai/providers.js');
  const p = new LocalProvider({ ai: { local: { engine: 'ollama', model: 'gemma4:26b', url: `http://127.0.0.1:${srv.address().port}`, ctx: 16384 } } });
  await p.run({ system: 's', prompt: 'p' });
  srv.close();
  assert.strictEqual(got.think, false); assert.strictEqual(got.options.num_ctx, 16384); assert.strictEqual(got.options.temperature, 0.5);
});

test('opinia dla poradni: 7 obszarów z § 7 ust. 7 i część o realizacji programu; bez kodów ICF', () => {
  const op = sample('sp', 'opinia');
  O.autoPick(op, B.LIBRARY);
  const m = O.buildModel(op, B.LIBRARY, SETTINGS);
  const subs = m.blocks.filter((b) => b.kind === 'subheading').map((b) => b.runs[0].text);
  for (const oa of D.OFFICIAL_AREAS) assert.ok(subs.includes(`${oa.id}) ${oa.name}`), oa.id);
  const heads = m.blocks.filter((b) => b.kind === 'heading').map((b) => b.runs[0].text);
  assert.ok(heads.some((t) => t.includes('Zakres i rodzaj trudności w realizacji programu nauczania')));
  const all = m.blocks.map((b) => (b.rows ? b.rows.flat().join(' ') : b.runs.map((r) => r.text).join(''))).join('\n');
  assert.ok(!/\(d[1-9]\)/.test(all), 'kody ICF w dokumencie');
  const withCodes = O.buildModel(op, B.LIBRARY, { ...SETTINGS, template: { ...SETTINGS.template, icfCodes: true } });
  assert.ok(withCodes.blocks.some((b) => b.rows && b.rows.flat().join(' ').includes('(d1)')));
});

test('dokument bez kolorów interfejsu', () => {
  const op = sample(); O.autoPick(op, B.LIBRARY);
  const html = R.renderHtml(O.buildModel(op, B.LIBRARY, SETTINGS));
  for (const c of ['#0a84ff', '#5e5ce6', '#ff375f', '#bf5af2', '#00b3a8', 'var(--', 'color-mix']) assert.ok(!html.includes(c), c);
});

test('aktualizacja banku: stare teksty domyślne → nowe, edytowane bez zmian', () => {
  const U = require(path.join(LIB, 'bank-updates.js'));
  const lib = JSON.parse(JSON.stringify(B.LIBRARY));
  const v = lib[0].subs[0].variants.find((x) => x.level === 1);
  v.text = 'Uwaga ma charakter głównie mimowolny. {osoba} skupia się na zadaniu przez krótką chwilę, wyłącznie przy bezpośrednim, indywidualnym kontakcie z dorosłym.';
  const w = lib[0].subs[0].variants.find((x) => x.level === 0); w.text = 'Mój własny opis.';
  lib[3].name = 'Motoryka i poruszanie się';
  assert.strictEqual(U.upgradeLibrary(lib), 2);
  assert.ok(!v.text.startsWith('Uwaga ma charakter')); assert.strictEqual(w.text, 'Mój własny opis.');
  assert.strictEqual(lib[3].name, 'Motoryka, poruszanie się, w tym mobilność i aktywność manualna');
  for (const c of B.LIBRARY) for (const s of c.subs) for (const x of s.variants) {
    assert.ok(!/w pełni zależ|karmi\[|Uwaga ma charakter/.test(x.text), x.id);
  }
});

test('klucz API Claude bez SDK (https) – treść, nagłówki, błąd 401', async () => {
  const https = require('https');
  const { EventEmitter } = require('events');
  const orig = https.request;
  let sent = null;
  let status = 200;
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    req.setTimeout = () => {};
    req.end = (data) => {
      sent = { opts, body: JSON.parse(String(data)) };
      const res = new EventEmitter(); res.statusCode = status; res.setEncoding = () => {};
      cb(res);
      res.emit('data', JSON.stringify(status === 200 ? { content: [{ type: 'text', text: '{"ok":true}' }], usage: {} } : { error: { message: 'invalid x-api-key' } }));
      res.emit('end');
    };
    return req;
  };
  try {
    const { ApiProvider } = require('../src/main/ai/providers.js');
    const p = new ApiProvider({ ai: { apiModel: 'claude-sonnet-5-5' } }, () => 'sk-test');
    const r = await p.run({ system: 's', prompt: 'p' });
    assert.strictEqual(r.text, '{"ok":true}');
    assert.strictEqual(sent.opts.hostname, 'api.anthropic.com'); assert.strictEqual(sent.opts.headers['x-api-key'], 'sk-test');
    assert.strictEqual(sent.body.model, 'claude-sonnet-5-5');
    status = 401;
    await assert.rejects(p.run({ system: 's', prompt: 'p' }), /nieprawidłowy/);
  } finally { https.request = orig; }
});

(async () => {
  for (const [name, fn] of tests) {
    try { await fn(); passed++; console.log('  ✓', name); } catch (e) { failed++; console.log('  ✗', name, '\n    ', e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n     ') : e); }
  }
  console.log(`\n${passed} zaliczonych, ${failed} niezaliczonych`);
  process.exit(failed ? 1 : 0);
})();
