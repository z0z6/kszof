'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const { Store } = require('./store');
const { Accounts } = require('./accounts');
const { createProvider, providerChain, ACCOUNT_IDS, MODES, DEFS, findClaude, localEngine, localModel } = require('./ai/providers');
const lmstudio = require('./ai/lmstudio');
const gguf = require('./ai/gguf');
const cliTools = require('./ai/cli-tools');
const ollama = require('./ai/ollama');
const LIB = path.join(__dirname, '..', 'renderer', 'lib');
const { findLeaks } = require(path.join(LIB, 'privacy.js'));
const T = require(path.join(LIB, 'prompts.js'));
const O = require(path.join(LIB, 'ocena.js'));
const Q = require(path.join(LIB, 'questionnaire.js'));
const { renderDocx, renderHtml, renderBody, FONT_FALLBACK } = require(path.join(LIB, 'render.js'));
const { parsePeopleFile, textToPeople } = require(path.join(LIB, 'people-import.js'));

app.setName('KSzOF-SOSW');
app.commandLine.appendSwitch('lang', 'pl');
if (process.platform === 'win32') app.setAppUserModelId('pl.z0z6.kszof');

// Wersja portable (Windows): dane obok pliku .exe
const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
const dataDir = process.env.KSZOF_DATA_DIR || (portableDir ? path.join(portableDir, 'KSzOF-SOSW - dane') : path.join(app.getPath('userData'), 'dane'));

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
let store, accounts;
let pullAbort = null; // trwające pobieranie modelu lokalnego

const secretsFile = () => path.join(dataDir, 'klucz.bin');

function getApiKey() {
  try {
    const raw = fs.readFileSync(secretsFile());
    if (raw.slice(0, 4).toString() === 'b64:') return Buffer.from(raw.slice(4).toString(), 'base64').toString('utf8');
    return safeStorage.decryptString(raw);
  } catch (_) { return null; }
}

function setApiKey(key) {
  if (!key) { try { fs.unlinkSync(secretsFile()); } catch (_) { /* brak */ } return; }
  if (safeStorage.isEncryptionAvailable()) fs.writeFileSync(secretsFile(), safeStorage.encryptString(key));
  else fs.writeFileSync(secretsFile(), 'b64:' + Buffer.from(key, 'utf8').toString('base64'));
}

function getProvider(id) {
  return createProvider(id || store.settings.ai.provider, store.settings, getApiKey, { onLog: (t) => emit('local:log', t) });
}

// Konto połączone / odłączone: pierwsze połączone konto staje się używanym, gdy aplikacja działała bez AI
// albo wybrane konto nie było połączone.
function setConnected(id, value) {
  const ai = store.settings.ai;
  const conn = ai.connected || {};
  const patch = { ai: { connected: { [id]: value } } };
  const currentOk = ai.provider === 'local' || (ai.provider === 'api' ? !!getApiKey() : ai.provider !== 'none' && !!conn[ai.provider]);
  if (value && ai.provider !== id && (ai.provider === 'none' || !currentOk)) patch.ai.provider = id;
  if (!value && ai.provider === id) patch.ai.provider = ACCOUNT_IDS.find((x) => x !== id && conn[x]) || 'none';
  store.updateSettings(patch);
}

function setDetectedPlan(id, plan) {
  const cur = (store.settings.ai.detected || {})[id] || {};
  if (cur.tier === plan.tier && cur.plan === plan.plan) return;
  store.updateSettings({ ai: { detected: { [id]: { tier: plan.tier, plan: plan.plan, at: new Date().toISOString() } } } });
}

// Łańcuch dostawców dla jednego zadania: wybrany sposób pracy, a przy wyczerpanym limicie konta –
// kolejne połączone konta (najpierw darmowe). Przed każdą wysyłką poza komputer działa strażnik prywatności.
function aiChain(person) {
  const used = { label: null };
  return {
    used,
    async run(req) {
      let lastErr = null;
      for (const id of providerChain(store.settings.ai)) {
        const p = getProvider(id);
        if (!p.isLocal) {
          const leaks = findLeaks(`${req.system}\n${req.prompt}`, person);
          if (leaks.length) throw new Error(`Strażnik prywatności zablokował wysyłkę: w tekście zostały dane osobowe (${leaks.join(', ')}). Usuń je z opisów lub notatek i spróbuj ponownie.`);
        }
        try {
          const r = await p.run(req);
          used.label = p.label;
          return r;
        } catch (e) {
          lastErr = e;
          if (e.code !== 'AI_LIMIT') throw e;
        }
      }
      throw lastErr || new Error('Nie wybrano sposobu pracy z AI.');
    }
  };
}

function localBase() { return (store.settings.ai.local && store.settings.ai.local.url) || ollama.DEFAULT_URL; }
function lmsBase() { return (store.settings.ai.local && store.settings.ai.local.lmsUrl) || lmstudio.DEFAULT_URL; }
const lmsPath = () => (store.settings.ai.paths || {}).lms;

// Stan obu silników modelu lokalnego (Ollama i LM Studio) – wykrywane automatycznie
async function localStatus() {
  const [o, l] = await Promise.all([
    ollama.status(localBase(), (store.settings.ai.paths || {}).local).catch(() => ({ installed: false, running: false, models: [] })),
    lmstudio.status(lmsBase(), lmsPath()).catch(() => ({ installed: false, running: false, models: [] }))
  ]);
  const ai = store.settings.ai;
  const annotate = (m, engine) => ({ ...m, engine, fit: gguf.paramsForName(m.name).family, note: gguf.familyOf('', m.name).note });
  return {
    ollama: { ...o, models: o.models.map((m) => annotate(m, 'ollama')) },
    lms: { ...l, models: l.models.map((m) => annotate(m, 'lmstudio')) },
    engine: localEngine(ai), model: localModel(ai), ctx: ai.local.ctx || 16384,
    installed: o.installed || l.installed, running: o.running || l.running,
    models: [...o.models.map((m) => annotate(m, 'ollama')), ...l.models.map((m) => annotate(m, 'lmstudio'))]
  };
}

// Plik GGUF wskazany w oknie dialogowym albo przeciągnięty do aplikacji
async function inspectGguf(file) {
  if (!file) {
    const r = await dialog.showOpenDialog(win, { title: 'Wskaż pobrany plik modelu (.gguf)', filters: [{ name: 'Model GGUF', extensions: ['gguf'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    file = r.filePaths[0];
  }
  const info = gguf.inspect(file);
  const st = await localStatus();
  info.engines = { lmstudio: !!st.lms.cli, ollama: !!st.ollama.installed };
  info.suggestedEngine = st.lms.cli ? 'lmstudio' : st.ollama.installed ? 'ollama' : null;
  // ten sam plik już zaimportowany?
  const already = st.models.find((m) => (m.path && path.basename(m.path).toLowerCase() === info.fileName.toLowerCase()) || m.name === info.slug || m.name.startsWith(info.slug + ':'));
  if (already) info.already = { engine: already.engine, name: already.name };
  return info;
}

async function importGguf(file, engine) {
  const info = gguf.inspect(file);
  const log = (t) => emit('local:log', t);
  let name;
  if (engine === 'lmstudio') {
    name = await lmstudio.importFile(lmsPath(), info, log);
    store.updateSettings({ ai: { provider: 'local', local: { engine: 'lmstudio', lmsModel: name, ctx: info.params.ctx } } });
  } else {
    const st = await ollama.status(localBase(), (store.settings.ai.paths || {}).local);
    if (!st.running) await ollama.start(localBase(), (store.settings.ai.paths || {}).local);
    await ollama.importGguf((store.settings.ai.paths || {}).local, info, gguf.modelfile(info), path.join(dataDir, 'modele'), log);
    name = info.slug + ':latest';
    store.updateSettings({ ai: { provider: 'local', local: { engine: 'ollama', model: name, ctx: info.params.ctx } } });
  }
  log(`Gotowe – używany model: ${name}\n`);
  return { name, engine, status: await localStatus() };
}

function emit(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function iconPath() { return path.join(__dirname, '..', 'assets', 'icon.png'); }

function createWindow() {
  const isMac = process.platform === 'darwin';
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1020,
    minHeight: 660,
    show: false,
    frame: isMac,
    titleBarStyle: isMac ? 'hiddenInset' : undefined,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1e1e1e' : '#f5f5f7',
    icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });
  win.setMenuBarVisibility(false);
  try { win.webContents.session.setSpellCheckerLanguages(['pl']); } catch (_) { /* brak słownika */ }
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  if (process.env.KSZOF_SHOTS) {
    win.webContents.on('console-message', (...a) => { const e = a[0]; console.log('[renderer]', e && e.message ? e.message : a.slice(1).join(' ')); });
    win.webContents.once('did-finish-load', () => devScreenshots(process.env.KSZOF_SHOTS));
  }
  win.on('maximize', () => emit('window:state', { maximized: true }));
  win.on('unmaximize', () => emit('window:state', { maximized: false }));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

// Tryb deweloperski: zrzuty ekranu (KSZOF_SHOTS=katalog, KSZOF_STEPS="nazwa=<JS>,…")
async function devScreenshots(dir) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  fs.mkdirSync(dir, { recursive: true });
  const steps = (process.env.KSZOF_STEPS || 'start').split(',');
  await wait(1500);
  for (const step of steps) {
    const i = step.indexOf('=');
    const name = i < 0 ? step : step.slice(0, i);
    const js = i < 0 ? '' : step.slice(i + 1);
    if (js) await win.webContents.executeJavaScript(decodeURIComponent(js)).catch((e) => console.error(e));
    await wait(900);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(dir, name + '.png'), img.toPNG());
  }
  app.quit();
}

function showWindow() {
  if (!win || win.isDestroyed()) createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

// ─────────────────────────── oceny ───────────────────────────

function mustGet(id) {
  const op = store.opinion(id);
  if (!op) throw new Error('Nie znaleziono oceny.');
  return O.normalize(op);
}

function listItem(op) {
  O.normalize(op);
  const preset = O.presetOf(op, store.settings);
  return { id: op.id, name: O.fullName(op.person), date: op.date, updatedAt: op.updatedAt, docType: op.docType, version: op.version, className: op.school.className, preset: preset ? preset.name : '', progress: O.progress(op, store.library) };
}

const modelFor = (op) => O.buildModel(op, store.library, store.settings);

async function htmlToPdf(html) {
  const tmp = path.join(app.getPath('temp'), `kszof-${crypto.randomUUID()}.html`);
  fs.writeFileSync(tmp, html, 'utf8');
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  try {
    await w.loadFile(tmp);
    return await w.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true });
  } finally {
    w.destroy();
    try { fs.unlinkSync(tmp); } catch (_) { /* ignore */ }
  }
}

async function saveDocument(model, base, format, title) {
  const ext = format === 'pdf' ? 'pdf' : 'docx';
  let target;
  if (process.env.KSZOF_EXPORT_DIR) {
    fs.mkdirSync(process.env.KSZOF_EXPORT_DIR, { recursive: true });
    target = path.join(process.env.KSZOF_EXPORT_DIR, `${base}.${ext}`);
  } else {
    const last = store.data.lastExportDir;
    const dir = last && fs.existsSync(last) ? last : app.getPath('documents');
    const save = await dialog.showSaveDialog(win, {
      title: ext === 'pdf' ? 'Zapisz jako PDF' : 'Zapisz jako dokument Word',
      defaultPath: path.join(dir, `${base}.${ext}`),
      filters: [ext === 'pdf' ? { name: 'Dokument PDF', extensions: ['pdf'] } : { name: 'Dokument Word', extensions: ['docx'] }]
    });
    if (save.canceled || !save.filePath) return null;
    target = save.filePath;
    store.data.lastExportDir = path.dirname(target);
    store.save();
  }
  const buffer = ext === 'pdf'
    ? await htmlToPdf(renderHtml(model, { title }))
    : await renderDocx(model, { title, author: store.settings.profile.name });
  try { fs.writeFileSync(target, buffer); } catch (e) {
    if (e.code === 'EBUSY' || e.code === 'EPERM') throw new Error('Nie można zapisać pliku – zamknij go w innym programie i spróbuj ponownie.');
    throw e;
  }
  return { path: target };
}

async function exportOpinion(id, format) {
  const op = mustGet(id);
  if (!O.fullName(op.person)) throw new Error('Uzupełnij imię i nazwisko ucznia.');
  return saveDocument(modelFor(op), O.fileBase(op), format, `${O.docTypeOf(op).label} – ${O.fullName(op.person)}`);
}

// Pusty kwestionariusz do druku (dla wybranej wersji albo komplet z instrukcją)
async function exportBlank(version, format) {
  const model = Q.buildModel({ version: version || 'all', manual: !version || version === 'all', settings: store.settings });
  return saveDocument(model, Q.fileBase(version), format, 'KSzOF-SOSW – kwestionariusz');
}

// ─────────────────────────── IPC ───────────────────────────

function handle(channel, fn) {
  ipcMain.handle(channel, async (_e, ...args) => {
    try { return { ok: true, data: await fn(...args) }; } catch (err) { return { ok: false, error: err.message || String(err) }; }
  });
}

function registerIpc() {
  // legacyWindows: Windows 7/8/8.1 (wersja na Electronie 22) – programy kont AI, Ollama i LM Studio wymagają Windows 10+
  handle('app:info', () => ({ version: app.getVersion(), platform: process.platform, dataDir, portable: !!portableDir, legacyWindows: process.platform === 'win32' && parseFloat(require('os').release()) < 10, electron: process.versions.electron }));

  handle('window:control', (action) => {
    if (!win) return false;
    if (action === 'close') { win.close(); return false; }
    if (action === 'minimize') { win.minimize(); return win.isMaximized(); }
    if (action === 'maximize') {
      // na Linuksie (re)maksymalizacja jest asynchroniczna – zwracamy stan docelowy
      const target = !win.isMaximized();
      if (target) win.maximize(); else win.unmaximize();
      return target;
    }
    return win.isMaximized();
  });

  handle('settings:get', () => ({ settings: store.settings, hasApiKey: !!getApiKey(), claudePath: findClaude(store.settings.ai.claudePath) }));
  handle('settings:set', (patch) => {
    const s = store.updateSettings(patch);
    if (patch && patch.ui && patch.ui.theme) nativeTheme.themeSource = patch.ui.theme;
    return s;
  });
  handle('apikey:set', (key) => { setApiKey((key || '').trim()); return !!getApiKey(); });

  // ── AI: sposób pracy (Bez AI / Lokalny model / konto) ──
  handle('ai:mode', (mode) => {
    if (!MODES.includes(mode)) throw new Error('Nieznany sposób pracy z AI.');
    return store.updateSettings({ ai: { provider: mode } });
  });
  handle('ai:test', async (id) => {
    const target = id || store.settings.ai.provider;
    const r = await getProvider(target).test();
    if (ACCOUNT_IDS.includes(target) && !(store.settings.ai.connected || {})[target]) setConnected(target, true);
    return r;
  });

  // ── konta AI (ChatGPT / Gemini / Claude) – instalacja, logowanie, stan, plan ──
  const accId = (id) => { if (!ACCOUNT_IDS.includes(id)) throw new Error('Nieznane konto AI.'); return id; };
  handle('account:status', (id) => accounts.status(accId(id)));
  handle('account:install', (id) => accounts.install(accId(id)));
  handle('account:login', (id, mode) => accounts.startLogin(accId(id), mode));
  handle('account:code', (id, code) => accounts.submitCode(accId(id), code));
  handle('account:cancel', (id) => { accounts.cancelLogin(accId(id)); return true; });
  handle('account:logout', (id) => accounts.logout(accId(id)));
  handle('account:plan', (id, value) => {
    accId(id);
    if (!['auto', 'free', 'paid'].includes(value)) throw new Error('Nieznany plan.');
    store.updateSettings({ ai: { plans: { [id]: value } } });
    return accounts.status(id);
  });
  handle('account:browse', async (id) => {
    accId(id);
    const r = await dialog.showOpenDialog(win, { title: `Wskaż program ${DEFS[id].program}`, properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    store.updateSettings({ ai: { paths: { [id]: r.filePaths[0] } } });
    return accounts.status(id);
  });

  // ── lokalny model (Ollama i LM Studio) ──
  handle('local:status', () => localStatus());
  handle('local:start', async () => { await ollama.start(localBase(), (store.settings.ai.paths || {}).local); return localStatus(); });
  handle('local:lmsStart', async () => { await lmstudio.startServer(lmsBase(), lmsPath()); return localStatus(); });
  handle('local:lmsOpen', () => lmstudio.openApp());
  handle('local:install', async () => {
    const r = await ollama.install((text) => emit('local:log', text));
    if (!r.terminal) cliTools.refreshPath();
    return { ...r, status: await localStatus() };
  });
  handle('local:inspect', (file) => inspectGguf(file));
  handle('local:import', (file, engine) => importGguf(file, engine === 'lmstudio' ? 'lmstudio' : 'ollama'));
  handle('local:use', async (engine, name) => {
    const patch = engine === 'lmstudio' ? { engine: 'lmstudio', lmsModel: name } : { engine: 'ollama', model: name };
    patch.ctx = gguf.paramsForName(name).ctx;
    store.updateSettings({ ai: { provider: 'local', local: patch } });
    return localStatus();
  });
  // Załadowanie modelu z wyprzedzeniem (LM Studio) – pierwsza ocena nie czeka wtedy na wczytanie kilkunastu GB
  handle('local:warmup', async () => {
    const ai = store.settings.ai;
    if (localEngine(ai) !== 'lmstudio' || !localModel(ai)) return localStatus();
    await lmstudio.ensureLoaded(lmsBase(), lmsPath(), localModel(ai), ai.local.ctx || 16384, (t) => emit('local:log', t));
    return localStatus();
  });
  handle('local:pull', async (model) => {
    const name = String(model || '').trim();
    if (!name) throw new Error('Podaj nazwę modelu.');
    if (ollama.isCloudModel(name)) throw new Error('To model chmurowy Ollama – aplikacja korzysta tylko z modeli działających na tym komputerze.');
    if (pullAbort) throw new Error('Trwa już pobieranie modelu.');
    pullAbort = new AbortController();
    try {
      await ollama.pull(localBase(), name, (p) => emit('local:pull', { model: name, ...p }), pullAbort.signal);
    } finally { pullAbort = null; }
    const ai = store.settings.ai;
    if (!ai.local.model || localEngine(ai) === 'ollama') store.updateSettings({ ai: { local: { engine: 'ollama', model: name, ctx: gguf.paramsForName(name).ctx } } });
    return localStatus();
  });
  handle('local:cancelPull', () => { if (pullAbort) pullAbort.abort(); return true; });
  handle('local:browse', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Wskaż program Ollama', properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    store.updateSettings({ ai: { paths: { local: r.filePaths[0] } } });
    return localStatus();
  });

  // ── bank opisów i zaleceń ──
  handle('library:get', () => store.library);
  handle('library:set', (lib) => {
    if (!Array.isArray(lib)) throw new Error('Nieprawidłowe dane banku opisów.');
    return store.setLibrary(lib);
  });
  handle('library:reset', () => store.resetLibrary());
  handle('recs:get', () => store.recommendations);
  handle('recs:set', (recs) => { if (!recs || typeof recs !== 'object') throw new Error('Nieprawidłowe zalecenia.'); store.data.settings.recommendations = recs; store.save(); return store.recommendations; });
  handle('recs:reset', () => { store.data.settings.recommendations = null; store.save(); return store.recommendations; });

  // ── oceny ──
  handle('opinions:list', () => store.data.opinions.map(listItem));
  handle('opinions:create', (opts) => {
    const o = opts || {};
    const preset = store.settings.presets.find((x) => x.id === o.presetId) || null;
    const op = O.emptyOcena(crypto.randomUUID(), { refStyle: store.settings.template.defaultRefStyle, docType: o.docType || store.settings.template.defaultDocType, version: (preset && preset.version) || o.version || 'sp' });
    if (preset) { op.presetId = preset.id; op.person.refStyle = preset.refStyle || op.person.refStyle; op.person.place = preset.place || ''; }
    if (o.person) Object.assign(op.person, o.person);
    return store.saveOpinion(op);
  });
  // przy otwarciu: opisy z banku, których nie poprawiano ręcznie, dostają aktualną wersję tekstu z banku
  handle('opinions:get', (id) => O.refreshAuto(mustGet(id), store.library));
  // refreshPerson = zmieniono dane ucznia: odśwież opisy wstawione z banku i nieedytowane ręcznie
  handle('opinions:save', (op, refreshPerson) => {
    if (!op || !op.id) throw new Error('Nieprawidłowe dane oceny.');
    O.normalize(op);
    if (refreshPerson) O.refreshAuto(op, store.library);
    return store.saveOpinion(op);
  });
  handle('opinions:autoPick', (op, force) => {
    O.normalize(op);
    const changed = O.autoPick(op, store.library, { force: !!force });
    return { op: store.saveOpinion(op), changed };
  });
  handle('opinions:duplicate', (id) => {
    const copy = JSON.parse(JSON.stringify(mustGet(id)));
    copy.id = crypto.randomUUID();
    copy.createdAt = new Date().toISOString();
    return store.saveOpinion(copy);
  });
  handle('opinions:remove', (id) => { store.removeOpinion(id); return true; });
  handle('opinions:preview', (id) => { const m = modelFor(mustGet(id)); return { html: renderBody(m), format: m.format, fontCss: FONT_FALLBACK[m.format.font] || 'serif' }; });
  handle('opinions:export', (id, format) => exportOpinion(id, format));
  handle('blank:export', (version, format) => exportBlank(version, format));

  // ── kartoteka uczniów (import z pliku) ──
  handle('people:list', () => store.data.people);
  handle('people:importFile', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: 'Wybierz plik z danymi uczniów (np. eksport z Vulcana)',
      filters: [{ name: 'Dane uczniów', extensions: ['xlsx', 'csv', 'txt', 'tsv', 'xml', 'xls', 'html', 'htm'] }, { name: 'Wszystkie pliki', extensions: ['*'] }],
      properties: ['openFile']
    });
    if (r.canceled || !r.filePaths[0]) return null;
    const people = await parsePeopleFile(fs.readFileSync(r.filePaths[0]));
    return { ...store.mergePeople(people), file: path.basename(r.filePaths[0]) };
  });
  handle('people:importText', (text) => {
    if (!String(text || '').trim()) throw new Error('Wklej najpierw skopiowaną tabelę.');
    const people = textToPeople(String(text));
    if (!people.length) throw new Error('We wklejonym tekście nie znalazłem żadnej osoby z imieniem i nazwiskiem.');
    return store.mergePeople(people);
  });
  handle('people:remove', (id) => { store.data.people = store.data.people.filter((p) => p.id !== id); store.save(); return true; });
  handle('people:clear', () => { store.clearPeople(); return true; });

  // ── agent AI ──
  // Buduje całą ocenę: materiał z kwestionariusza i banku → pseudonimizacja → strażnik → model → wstawienie tekstów.
  handle('ai:compose', async (id) => {
    const op = mustGet(id);
    const step = (n, text) => emit('agent:step', { id, n, text });
    step(1, 'Zbieram materiał: kwestionariusz, wybrane opisy, kategorie diagnostyczne');
    const material = O.aiMaterial(op, store.library);
    step(2, 'Usuwam dane osobowe i sprawdzam strażnikiem prywatności');
    const chain = aiChain(op.person);
    step(3, 'Agent pisze opis obszarów, mocne strony, podsumowanie i zalecenia');
    const r = await T.composeDocument((req) => chain.run(req), { material, person: op.person, refName: O.refName(op.person) });
    step(4, 'Wstawiam tekst do oceny');
    return { ...r, provider: chain.used.label };
  });
  handle('ai:polish', async (id, catId) => {
    const op = mustGet(id);
    const category = store.library.find((c) => c.id === catId);
    if (!category) throw new Error('Nie znaleziono obszaru.');
    const { parts, extra } = O.sectionTexts(op, category);
    const chain = aiChain(op.person);
    const text = await T.polishArea((req) => chain.run(req), { areaName: category.name, parts, extra, notes: op.notes, person: op.person, refName: O.refName(op.person) });
    return { text, provider: chain.used.label };
  });
  handle('ai:summary', async (id) => {
    const op = mustGet(id);
    const sections = store.library.map((c) => ({ name: c.name, text: O.areaText(op, c) })).filter((s) => s.text);
    if (String(op.strengths || '').trim()) sections.push({ name: 'Mocne strony', text: op.strengths });
    const lvl = require(path.join(LIB, 'kszof-data.js')).SUPPORT.find((s) => s.value === op.support.level);
    const chain = aiChain(op.person);
    const r = await T.proposeSummary((req) => chain.run(req), { sections, docLabel: O.docTypeOf(op).label, supportLevel: lvl ? lvl.label : '', person: op.person, refName: O.refName(op.person), notes: op.notes });
    return { ...r, provider: chain.used.label };
  });

  handle('shell:showFile', (p) => shell.showItemInFolder(p));
  handle('shell:openFile', (p) => shell.openPath(p));
  handle('shell:openExternal', (url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
}

app.on('second-instance', () => showWindow());

app.whenReady().then(() => {
  store = new Store(dataDir);
  nativeTheme.themeSource = store.settings.ui.theme || 'system';
  cliTools.refreshPath();
  accounts = new Accounts({
    getSettings: () => store.settings,
    emit,
    onConnected: (id) => setConnected(id, true),
    onDisconnected: (id) => setConnected(id, false),
    onPlan: setDetectedPlan
  });
  registerIpc();
  createWindow();
  app.on('activate', showWindow);
});

app.on('before-quit', () => {
  if (accounts) accounts.cancelAll();
  if (pullAbort) pullAbort.abort();
  cliTools.killAll();
});
app.on('window-all-closed', () => app.quit());
