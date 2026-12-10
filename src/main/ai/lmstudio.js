'use strict';
// Lokalny model przez LM Studio (https://lmstudio.ai) – program, w którym użytkownik już trzyma pobrane modele GGUF.
// Sterowanie: CLI `lms` (lista modeli, import pliku, uruchomienie serwera, załadowanie modelu),
// rozmowa: lokalny serwer zgodny z OpenAI pod 127.0.0.1:1234. Tekst oceny nie opuszcza komputera.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { findBinary, run, spawnBin } = require('./cli-tools');
const { request } = require('./ollama');

const DEFAULT_URL = 'http://127.0.0.1:1234';
const IDENTIFIER = 'kszof-sosw';

const DEF = {
  id: 'lmstudio', cmd: 'lms', name: 'LM Studio', program: 'LM Studio (lms)',
  winPaths: ['{HOME}/.lmstudio/bin/lms.exe', '{HOME}/.cache/lm-studio/bin/lms.exe'],
  unixPaths: ['{HOME}/.lmstudio/bin/lms', '{HOME}/.cache/lm-studio/bin/lms', '/usr/local/bin/lms', '/opt/homebrew/bin/lms']
};
const APP_PATHS = {
  win32: ['{LOCALAPPDATA}/Programs/LM Studio/LM Studio.exe', '{LOCALAPPDATA}/Programs/lm-studio/LM Studio.exe', '{LOCALAPPDATA}/LM-Studio/LM Studio.exe'],
  darwin: ['/Applications/LM Studio.app', '{HOME}/Applications/LM Studio.app'],
  linux: ['{HOME}/.lmstudio', '{HOME}/Applications/LM-Studio.AppImage', '/opt/LM Studio']
};

function expand(p) {
  const home = os.homedir();
  return p.replace(/\{(\w+)\}/g, (_, k) => ({ HOME: home, LOCALAPPDATA: process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local') }[k] || ''));
}
const findLms = (customPath) => findBinary(DEF, customPath);
const appInstalled = () => (APP_PATHS[process.platform] || []).map(expand).some((p) => { try { return fs.existsSync(p); } catch (_) { return false; } });
const modelsDir = () => path.join(os.homedir(), '.lmstudio', 'models');

function parseJsonOut(out) {
  const s = String(out || '').trim();
  const i = s.search(/[[{]/);
  if (i < 0) return null;
  try { return JSON.parse(s.slice(i)); } catch (_) { return null; }
}

// Lista pobranych modeli z `lms ls --json` (pola różnią się między wersjami LM Studio – czytamy kilka wariantów)
function normalizeModel(o) {
  const key = o.modelKey || o.key || o.id || o.path || '';
  return {
    name: key,
    display: o.displayName || o.name || key,
    path: o.path || '',
    size: o.sizeBytes || o.size || 0,
    arch: o.architecture || o.arch || '',
    params: o.paramsString || o.params || '',
    type: o.type || 'llm',
    engine: 'lmstudio'
  };
}

async function listModels(bin, base) {
  if (bin) {
    const r = await run(bin, ['ls', '--json'], { timeoutMs: 20000 });
    const j = parseJsonOut(r.out);
    if (Array.isArray(j)) return j.map(normalizeModel).filter((m) => m.name && !/embed/i.test(m.type + ' ' + m.name));
  }
  try {
    const r = await request(base, 'GET', '/v1/models', null, { timeoutMs: 3000 });
    return ((r && r.data) || []).map((m) => normalizeModel({ modelKey: m.id })).filter((m) => !/embed/i.test(m.name));
  } catch (_) { return []; }
}

async function serverUp(base) {
  try { await request(base || DEFAULT_URL, 'GET', '/v1/models', null, { timeoutMs: 2500 }); return true; } catch (_) { return false; }
}

async function status(base, customPath) {
  const bin = findLms(customPath);
  const running = await serverUp(base);
  const models = bin || running ? await listModels(bin, base).catch(() => []) : [];
  return { installed: !!bin || appInstalled(), cli: !!bin, path: bin, appOnly: !bin && appInstalled(), running, models };
}

async function startServer(base, customPath) {
  const bin = findLms(customPath);
  if (!bin) throw new Error('Nie znaleziono programu lms. Uruchom raz aplikację LM Studio (instaluje ona lms), a potem kliknij „Sprawdź”.');
  if (await serverUp(base)) return true;
  // `lms server start` uruchamia w tle także samą usługę LM Studio
  const r = await run(bin, ['server', 'start'], { timeoutMs: 90000 });
  for (let i = 0; i < 30; i++) {
    if (await serverUp(base)) return true;
    await new Promise((res) => setTimeout(res, 1000));
  }
  throw new Error('Serwer LM Studio nie uruchomił się. ' + String(r.err || r.out || '').trim().slice(0, 200));
}

async function loadedModels(bin) {
  const r = await run(bin, ['ps', '--json'], { timeoutMs: 20000 });
  const j = parseJsonOut(r.out);
  return Array.isArray(j) ? j.map((o) => ({ id: o.identifier || o.id || '', key: o.modelKey || o.path || o.key || '', ctx: o.contextLength || o.context_length || 0 })) : null;
}

// Ładuje model pod stałym identyfikatorem i z kontekstem wystarczającym na całą ocenę (domyślne 4096 w LM Studio jest za małe).
async function ensureLoaded(base, customPath, key, ctx, onLog) {
  const bin = findLms(customPath);
  await startServer(base, customPath);
  if (!bin) return key; // bez lms – ładowanie na żądanie (JIT) przez serwer
  const loaded = await loadedModels(bin).catch(() => null);
  if (loaded) {
    const mine = loaded.find((m) => m.id === IDENTIFIER);
    if (mine && (mine.key === key || mine.key.endsWith(key) || key.endsWith(mine.key))) return IDENTIFIER;
    if (mine) await run(bin, ['unload', IDENTIFIER], { timeoutMs: 60000 });
  }
  onLog && onLog(`Ładuję model ${key} (kontekst ${ctx})…\n`);
  const attempts = [
    ['load', key, '--context-length', String(ctx), '--identifier', IDENTIFIER, '--yes'],
    ['load', key, '--identifier', IDENTIFIER, '--yes'],
    ['load', key, '--yes']
  ];
  let last = '';
  for (const args of attempts) {
    const r = await run(bin, args, { timeoutMs: 15 * 60 * 1000, input: 'y\n' });
    if (r.code === 0) return args.includes(IDENTIFIER) ? IDENTIFIER : key;
    last = String(r.err || r.out || '').trim();
    if (!/unknown option|unexpected argument|nieznan/i.test(last)) break;
  }
  if (/memory|insufficient|out of/i.test(last)) throw new Error('Za mało pamięci, aby załadować ten model. Zamknij inne programy albo wybierz mniejszy model (np. Bielik 11B).');
  throw new Error('LM Studio nie załadowało modelu: ' + last.slice(0, 240));
}

async function chat(base, { model, system, prompt, temperature, stop, timeoutMs }) {
  const body = { model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }], temperature: temperature == null ? 0.3 : temperature, max_tokens: 6000, stream: false };
  if (stop && stop.length) body.stop = stop;
  const r = await request(base || DEFAULT_URL, 'POST', '/v1/chat/completions', body, { timeoutMs: timeoutMs || 10 * 60 * 1000 });
  const msg = r && r.choices && r.choices[0] && r.choices[0].message;
  const text = msg && msg.content;
  if (!text || !String(text).trim()) throw new Error('Model nie zwrócił odpowiedzi (sprawdź, czy w LM Studio nie skończyła się pamięć).');
  return String(text).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

// Import pliku GGUF do LM Studio. Plik leżący już w folderze modeli LM Studio nie jest kopiowany.
async function importFile(customPath, info, onLog) {
  const bin = findLms(customPath);
  if (!bin) throw new Error('Nie znaleziono programu lms. Uruchom raz aplikację LM Studio, a potem spróbuj ponownie.');
  const norm = (p) => path.resolve(p).toLowerCase();
  const existing = await listModels(bin).catch(() => []);
  const hit = existing.find((m) => m.path && (norm(path.isAbsolute(m.path) ? m.path : path.join(modelsDir(), m.path)) === norm(info.file) || path.basename(m.path).toLowerCase() === info.fileName.toLowerCase()));
  if (hit) { onLog && onLog(`Model jest już w LM Studio: ${hit.name}\n`); return hit.name; }
  if (norm(info.file).startsWith(norm(modelsDir()))) {
    const rel = path.relative(modelsDir(), info.file).split(path.sep).join('/');
    onLog && onLog(`Plik leży w folderze modeli LM Studio: ${rel}\n`);
    return rel;
  }
  const repo = `kszof-sosw/${info.slug.replace(/^kszof-/, '')}`;
  let last = '';
  for (const mode of ['--hard-link', '--copy']) {
    onLog && onLog(`lms import ${info.fileName} ${mode} …\n`);
    const r = await run(bin, ['import', info.file, '--user-repo', repo, mode], { timeoutMs: 60 * 60 * 1000, input: 'y\n' });
    if (r.code === 0) {
      const after = await listModels(bin).catch(() => []);
      const m = after.find((x) => (x.path || x.name).toLowerCase().includes(info.fileName.toLowerCase())) || after.find((x) => x.name.toLowerCase().includes(repo.split('/')[1]));
      return m ? m.name : `${repo}/${info.fileName}`;
    }
    last = String(r.err || r.out || '').trim();
  }
  throw new Error('LM Studio nie zaimportowało pliku: ' + last.slice(0, 240));
}

function openApp() {
  const p = (APP_PATHS[process.platform] || []).map(expand).find((x) => fs.existsSync(x));
  if (!p) return false;
  try {
    if (process.platform === 'darwin') spawnBin('open', [p], { detached: true, stdio: 'ignore' }).unref();
    else spawnBin(p, [], { detached: true, stdio: 'ignore' }).unref();
    return true;
  } catch (_) { return false; }
}

module.exports = { DEF, DEFAULT_URL, IDENTIFIER, findLms, appInstalled, status, startServer, ensureLoaded, chat, importFile, listModels, openApp, modelsDir, parseJsonOut, normalizeModel };
