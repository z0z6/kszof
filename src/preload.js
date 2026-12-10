'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const call = async (channel, ...args) => {
  const r = await ipcRenderer.invoke(channel, ...args);
  if (!r.ok) throw new Error(r.error);
  return r.data;
};

contextBridge.exposeInMainWorld('api', {
  info: () => call('app:info'),
  windowControl: (a) => call('window:control', a),
  getSettings: () => call('settings:get'),
  setSettings: (patch) => call('settings:set', patch),
  setApiKey: (k) => call('apikey:set', k),
  testAi: (id) => call('ai:test', id),
  setAiMode: (mode) => call('ai:mode', mode),
  accountStatus: (id) => call('account:status', id),
  accountInstall: (id) => call('account:install', id),
  accountLogin: (id, mode) => call('account:login', id, mode),
  accountCode: (id, code) => call('account:code', id, code),
  accountCancel: (id) => call('account:cancel', id),
  accountLogout: (id) => call('account:logout', id),
  accountPlan: (id, value) => call('account:plan', id, value),
  accountBrowse: (id) => call('account:browse', id),
  localStatus: () => call('local:status'),
  localStart: () => call('local:start'),
  localInstall: () => call('local:install'),
  localPull: (model) => call('local:pull', model),
  localCancelPull: () => call('local:cancelPull'),
  localBrowse: () => call('local:browse'),
  localLmsStart: () => call('local:lmsStart'),
  localLmsOpen: () => call('local:lmsOpen'),
  localInspect: (file) => call('local:inspect', file || null),
  localImport: (file, engine) => call('local:import', file, engine),
  localUse: (engine, name) => call('local:use', engine, name),
  localWarmup: () => call('local:warmup'),
  // ścieżka pliku przeciągniętego do okna (Electron 32+: webUtils; Electron 22 dla Windows 7: File.path)
  pathForFile: (file) => { try { return webUtils && webUtils.getPathForFile ? webUtils.getPathForFile(file) : file.path || ''; } catch (_) { return (file && file.path) || ''; } },
  getLibrary: () => call('library:get'),
  setLibrary: (lib) => call('library:set', lib),
  resetLibrary: () => call('library:reset'),
  getRecs: () => call('recs:get'),
  setRecs: (r) => call('recs:set', r),
  resetRecs: () => call('recs:reset'),
  listOpinions: () => call('opinions:list'),
  createOpinion: (opts) => call('opinions:create', opts),
  getOpinion: (id) => call('opinions:get', id),
  saveOpinion: (op, refreshPerson) => call('opinions:save', op, !!refreshPerson),
  duplicateOpinion: (id) => call('opinions:duplicate', id),
  removeOpinion: (id) => call('opinions:remove', id),
  previewOpinion: (id) => call('opinions:preview', id),
  exportOpinion: (id, format) => call('opinions:export', id, format),
  exportBlank: (version, format) => call('blank:export', version, format),
  listPeople: () => call('people:list'),
  importPeopleFile: () => call('people:importFile'),
  importPeopleText: (text) => call('people:importText', text),
  removePerson: (id) => call('people:remove', id),
  clearPeople: () => call('people:clear'),
  compose: (id) => call('ai:compose', id),
  polishArea: (id, catId) => call('ai:polish', id, catId),
  proposeSummary: (id) => call('ai:summary', id),
  showFile: (p) => call('shell:showFile', p),
  openFile: (p) => call('shell:openFile', p),
  openExternal: (u) => call('shell:openExternal', u),
  on: (channel, fn) => {
    const allowed = ['window:state', 'account:log', 'account:login', 'local:log', 'local:pull', 'agent:step'];
    if (!allowed.includes(channel)) return () => {};
    const h = (_e, payload) => fn(payload);
    ipcRenderer.on(channel, h);
    return () => ipcRenderer.removeListener(channel, h);
  }
});
