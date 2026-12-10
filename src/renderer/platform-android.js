'use strict';
/* global KS, pdfMake */
// Android (Capacitor): ten sam interfejs `window.api` co w Electronie (preload.js).
// Oceny i kartoteka – w prywatnym katalogu aplikacji na urządzeniu (bez kopii w chmurze Google).
// Agent AI korzysta z klucza API Claude; do modelu trafia wyłącznie materiał po pseudonimizacji,
// sprawdzony przez tego samego strażnika prywatności co na komputerze.
(function () {
  if (window.api || !window.Capacitor || !window.Capacitor.isNativePlatform || !window.Capacitor.isNativePlatform()) return;
  const cap = window.Capacitor;
  const FS = cap.registerPlugin('Filesystem');
  const PREF = cap.registerPlugin('Preferences');
  const SHARE = cap.registerPlugin('Share');
  const { ocena: O, bank: B, render: R, questionnaire: Q, prompts: T, privacy: PV, data: D } = KS;
  const FILE = 'kszof-dane.json';
  const VERSION = '1.0.0';
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  const preset = (id, name, fullName, o) => ({ id, name, fullName, institution: '', city: '', signature: '', version: 'sp', refStyle: 'imie', place: 'w szkole', extraFields: [], ...o });
  const DEFAULT_SETTINGS = {
    profile: { name: '', title: 'wychowawca', institution: '', city: '' },
    ai: { provider: 'none', apiModel: 'claude-sonnet-5-5', connected: {}, local: { url: '', model: '' } },
    template: { header: '', signature: '', footnote: '', defaultRefStyle: 'imie', defaultDocType: 'ocena', numberSections: true, icfCodes: false, font: 'Times New Roman', fontSize: 12, lineSpacing: 1.5, marginCm: 2.5, justify: true, firstLineIndent: true },
    presets: [
      preset('sp', 'SP', 'Szkoła Podstawowa Specjalna', { version: 'sp' }),
      preset('spf', 'SP – NI umiarkowana/znaczna', 'Szkoła Podstawowa Specjalna – oddziały dla uczniów z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym', { version: 'spf' }),
      preset('bs', 'BS I st.', 'Branżowa Szkoła I Stopnia Specjalna', { version: 'bs', extraFields: ['Zawód'] }),
      preset('spdp', 'SPdP', 'Szkoła Specjalna Przysposabiająca do Pracy', { version: 'spdp', extraFields: ['Miejsce praktyk wspomaganych'] })
    ],
    recommendations: null,
    ui: { theme: 'system' }
  };

  function deepMerge(base, extra) {
    if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
    if (base && typeof base === 'object') {
      const out = { ...base };
      if (extra && typeof extra === 'object' && !Array.isArray(extra)) for (const k of Object.keys(extra)) out[k] = k in base ? deepMerge(base[k], extra[k]) : extra[k];
      return out;
    }
    return extra === undefined ? base : extra;
  }

  let data = null;
  async function load() {
    if (data) return data;
    try {
      const r = await FS.readFile({ path: FILE, directory: 'DATA', encoding: 'utf8' });
      const raw = JSON.parse(r.data);
      data = { version: 1, settings: deepMerge(clone(DEFAULT_SETTINGS), raw.settings || {}), opinions: raw.opinions || [], people: raw.people || [], library: raw.library || null };
      if (!['none', 'api'].includes(data.settings.ai.provider)) data.settings.ai.provider = 'none';
      if (KS.bankUpdates && Array.isArray(data.library) && KS.bankUpdates.upgradeLibrary(data.library)) save();
    } catch (_) {
      data = { version: 1, settings: clone(DEFAULT_SETTINGS), opinions: [], people: [], library: null };
    }
    return data;
  }
  let saving = Promise.resolve();
  function save() {
    saving = saving.then(() => FS.writeFile({ path: FILE, directory: 'DATA', encoding: 'utf8', data: JSON.stringify(data) })).catch((e) => console.error(e));
    return saving;
  }
  const library = () => { if (!Array.isArray(data.library)) data.library = clone(B.LIBRARY); return data.library; };
  const recs = () => data.settings.recommendations || clone(B.RECOMMENDATIONS);
  const getOp = (id) => { const op = data.opinions.find((o) => o.id === id); if (!op) throw new Error('Nie znaleziono oceny.'); return O.normalize(op); };
  function putOp(op) {
    op.updatedAt = new Date().toISOString();
    const i = data.opinions.findIndex((o) => o.id === op.id);
    if (i >= 0) data.opinions[i] = op; else data.opinions.unshift(op);
    save();
    return op;
  }

  // ── AI: klucz API Claude ──
  async function getKey() { const r = await PREF.get({ key: 'anthropic_api_key' }); return r.value || ''; }
  async function anthropic({ system, prompt }) {
    const key = await getKey();
    if (!key) throw new Error('Brak klucza API. Wklej klucz w Ustawieniach → AI.');
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: data.settings.ai.apiModel || 'claude-sonnet-5-5', max_tokens: 12000, system, messages: [{ role: 'user', content: prompt }] })
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error('Claude API: ' + ((j.error && j.error.message) || res.status));
    return { text: (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n') };
  }
  // Strażnik prywatności przed każdą wysyłką
  const runFor = (person) => async (req) => {
    if (data.settings.ai.provider !== 'api') throw new Error('Agent AI jest wyłączony. Włącz go w Ustawieniach → AI.');
    const leaks = PV.findLeaks(`${req.system}\n${req.prompt}`, person);
    if (leaks.length) throw new Error(`Strażnik prywatności zablokował wysyłkę: w tekście zostały dane osobowe (${leaks.join(', ')}). Usuń je z opisów lub notatek i spróbuj ponownie.`);
    return anthropic(req);
  };

  // ── PDF (pdfmake) z modelu dokumentu ──
  function toPdf(model) {
    const f = model.format;
    const pt = (cm) => cm * 28.35;
    const content = [];
    for (const b of model.blocks) {
      const st = R.paraStyle(b, f);
      if (b.kind === 'table') {
        const body = b.rows.map((r, ri) => r.map((c, ci) => ({ text: c, bold: (b.header && ri === 0) || (b.lastBold && ri === b.rows.length - 1), fillColor: b.header && ri === 0 ? '#e7ecf2' : undefined, alignment: ci === 0 ? 'left' : 'center', fontSize: f.size - 2 })));
        content.push({ table: { headerRows: b.header ? 1 : 0, dontBreakRows: true, widths: (b.widths || b.rows[0].map(() => 100 / b.rows[0].length)).map((w) => w + '%'), body }, layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#808080', vLineColor: () => '#808080' }, margin: [0, 4, 0, 6] });
        continue;
      }
      const runs = b.runs.map((r) => ({ text: r.text.replace(/^\t/, '   '), bold: !!r.bold, italics: !!r.italic }));
      const item = {
        text: b.kind === 'bullet' ? [{ text: '–  ' }, ...runs] : runs,
        fontSize: st.size, lineHeight: st.line * 1.05,
        alignment: b.align === 'both' ? 'justify' : b.align || 'left',
        margin: [pt(st.left || 0), st.before, 0, st.after]
      };
      if (st.indentFirst) item.leadingIndent = pt(st.indentFirst);
      if (b.pageBreak) item.pageBreak = 'before';
      content.push(item);
    }
    return { pageSize: 'A4', pageMargins: pt(f.marginCm), content, defaultStyle: { font: 'Roboto', fontSize: f.size } };
  }
  async function share(name, base64) {
    const r = await FS.writeFile({ path: 'eksport/' + name, directory: 'CACHE', data: base64, recursive: true });
    try { await SHARE.share({ title: name, url: r.uri, dialogTitle: 'Zapisz lub wyślij dokument' }); } catch (_) { /* anulowano */ }
    return { path: '' };
  }
  async function exportModel(model, base, format) {
    if (format === 'pdf') {
      const b64 = await new Promise((resolve) => pdfMake.createPdf(toPdf(model)).getBase64(resolve));
      return share(base + '.pdf', b64);
    }
    return share(base + '.docx', await R.renderDocx(model, { type: 'base64' }));
  }

  const listeners = {};
  const emit = (ch, payload) => (listeners[ch] || []).forEach((fn) => { try { fn(payload); } catch (_) { /* ignore */ } });
  const listItem = (op) => ({ id: op.id, name: O.fullName(op.person), date: op.date, updatedAt: op.updatedAt, docType: op.docType, version: op.version, className: op.school.className, preset: '', progress: O.progress(op, library()) });
  const fail = async () => { throw new Error('Na Androidzie agent AI korzysta z klucza API Claude (Ustawienia → AI).'); };

  window.api = {
    info: async () => ({ version: VERSION, platform: 'android', dataDir: 'pamięć aplikacji na urządzeniu', portable: false }),
    windowControl: async () => false,
    getSettings: async () => { await load(); return { settings: data.settings, hasApiKey: !!(await getKey()), claudePath: null }; },
    setSettings: async (patch) => { await load(); data.settings = deepMerge(data.settings, patch); if (patch && Array.isArray(patch.presets)) data.settings.presets = patch.presets; await save(); return data.settings; },
    setApiKey: async (k) => { if (k && k.trim()) await PREF.set({ key: 'anthropic_api_key', value: k.trim() }); else await PREF.remove({ key: 'anthropic_api_key' }); return !!(await getKey()); },
    setAiMode: async (mode) => { await load(); data.settings.ai.provider = mode === 'api' ? 'api' : 'none'; await save(); return data.settings; },
    testAi: async () => { await load(); const r = await anthropic({ system: 'Jesteś testem połączenia.', prompt: 'Odpowiedz dokładnie tekstem: OK' }); return 'Połączenie działa: ' + r.text.trim().slice(0, 40); },
    accountStatus: async (id) => ({ id, installed: false, loggedIn: false, unsupported: true }),
    accountInstall: fail, accountLogin: fail, accountCode: async () => false, accountCancel: async () => true, accountLogout: async (id) => ({ id }), accountPlan: async (id) => ({ id }), accountBrowse: async () => null,
    localStatus: async () => ({ installed: false, running: false, models: [] }), localStart: fail, localInstall: fail, localPull: fail, localCancelPull: async () => true, localBrowse: async () => null,

    getLibrary: async () => { await load(); return library(); },
    setLibrary: async (lib) => { await load(); data.library = lib; await save(); return lib; },
    resetLibrary: async () => { await load(); data.library = clone(B.LIBRARY); await save(); return data.library; },
    getRecs: async () => { await load(); return recs(); },
    setRecs: async (r) => { await load(); data.settings.recommendations = r; await save(); return r; },
    resetRecs: async () => { await load(); data.settings.recommendations = null; await save(); return recs(); },

    listOpinions: async () => { await load(); return data.opinions.map((o) => listItem(O.normalize(o))); },
    createOpinion: async (opts) => {
      await load();
      const o = opts || {};
      const pr = data.settings.presets.find((x) => x.id === o.presetId) || null;
      const op = O.emptyOcena(uuid(), { refStyle: data.settings.template.defaultRefStyle, docType: o.docType || data.settings.template.defaultDocType, version: (pr && pr.version) || o.version || 'sp' });
      if (pr) { op.presetId = pr.id; op.person.refStyle = pr.refStyle || op.person.refStyle; op.person.place = pr.place || ''; }
      return putOp(op);
    },
    getOpinion: async (id) => { await load(); return clone(O.refreshAuto(getOp(id), library())); },
    saveOpinion: async (op, refresh) => { await load(); O.normalize(op); if (refresh) O.refreshAuto(op, library()); return clone(putOp(clone(op))); },
    duplicateOpinion: async (id) => { await load(); const c = clone(getOp(id)); c.id = uuid(); c.createdAt = new Date().toISOString(); return putOp(c); },
    removeOpinion: async (id) => { await load(); data.opinions = data.opinions.filter((o) => o.id !== id); await save(); return true; },
    previewOpinion: async (id) => { await load(); const m = O.buildModel(getOp(id), library(), data.settings); return { html: R.renderBody(m), format: m.format, fontCss: R.FONT_FALLBACK[m.format.font] || 'serif' }; },
    exportOpinion: async (id, format) => {
      await load();
      const op = getOp(id);
      if (!O.fullName(op.person)) throw new Error('Uzupełnij imię i nazwisko ucznia.');
      return exportModel(O.buildModel(op, library(), data.settings), O.fileBase(op), format);
    },
    exportBlank: async (version, format) => { await load(); return exportModel(Q.buildModel({ version: version || 'all', manual: !version || version === 'all', settings: data.settings }), Q.fileBase(version), format); },

    listPeople: async () => { await load(); return data.people; },
    importPeopleFile: async () => { throw new Error('Na telefonie wklej tabelę skopiowaną z Vulcana lub arkusza.'); },
    importPeopleText: async (text) => {
      await load();
      const people = KS.people.textToPeople(String(text || ''));
      if (!people.length) throw new Error('We wklejonym tekście nie znalazłem żadnej osoby z imieniem i nazwiskiem.');
      const key = (p) => (p.pesel ? 'p:' + p.pesel : `n:${p.lastName}|${p.firstName}|${p.birthDate}`.toLowerCase());
      const map = new Map(data.people.map((p) => [key(p), p]));
      let added = 0, updated = 0;
      for (const p of people) { const k = key(p); if (map.has(k)) { Object.assign(map.get(k), p, { id: map.get(k).id }); updated++; } else { map.set(k, p); data.people.push(p); added++; } }
      data.people.sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'pl'));
      await save();
      return { added, updated, total: data.people.length };
    },
    removePerson: async (id) => { await load(); data.people = data.people.filter((p) => p.id !== id); await save(); return true; },
    clearPeople: async () => { await load(); data.people = []; await save(); return true; },

    compose: async (id) => {
      await load();
      const op = getOp(id);
      const step = (n) => emit('agent:step', { id, n });
      step(1);
      const material = O.aiMaterial(op, library());
      step(2); step(3);
      const r = await T.composeDocument(runFor(op.person), { material, person: op.person, refName: O.refName(op.person) });
      step(4);
      return { ...r, provider: 'Klucz API Claude' };
    },
    polishArea: async (id, catId) => {
      await load();
      const op = getOp(id);
      const c = library().find((x) => x.id === catId);
      const { parts, extra } = O.sectionTexts(op, c);
      const text = await T.polishArea(runFor(op.person), { areaName: c.name, parts, extra, notes: op.notes, person: op.person, refName: O.refName(op.person) });
      return { text, provider: 'Klucz API Claude' };
    },
    proposeSummary: async (id) => {
      await load();
      const op = getOp(id);
      const sections = library().map((c) => ({ name: c.name, text: O.areaText(op, c) })).filter((s) => s.text);
      const lvl = D.SUPPORT.find((s) => s.value === op.support.level);
      const r = await T.proposeSummary(runFor(op.person), { sections, docLabel: O.docTypeOf(op).label, supportLevel: lvl ? lvl.label : '', person: op.person, refName: O.refName(op.person), notes: op.notes });
      return { ...r, provider: 'Klucz API Claude' };
    },

    showFile: async () => true,
    openFile: async () => true,
    openExternal: async (u) => { if (/^https:\/\//.test(u)) window.open(u, '_system'); },
    on: (channel, fn) => { (listeners[channel] = listeners[channel] || []).push(fn); return () => { listeners[channel] = (listeners[channel] || []).filter((x) => x !== fn); }; }
  };
})();
