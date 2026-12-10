'use strict';
/* global UI, KS, icon, api, h, iconEl, toast, sheet, toggle, segmented, select, spinner, group, row, busy, settingsAi, refreshAccounts, refreshLocal, bindAiEvents, ACCOUNTS */
// KSzOF-SOSW – interfejs. window.api: Electron (preload.js) albo Android (platform-android.js).
// Logika oceny (kwestionariusz, profil, bank opisów, dokument) pochodzi z lib/ i działa tak samo na obu platformach.

const { data: D, score: S, ocena: O, diag: G } = KS;

const state = {
  info: null, settings: null, hasApiKey: false, claudePath: null,
  view: 'opinions', list: [], library: [], recs: {}, people: [], search: '',
  op: null, edTab: 'dane', collapsed: {}, libCat: null, libTab: 'opisy', settingsTab: 'general',
  accounts: {}, acc: {}, local: { status: null, pulling: null, installing: false, log: '', gguf: null, importing: false }, aiView: null, aiAdvanced: false
};

// ───────────────────────── narzędzia ─────────────────────────
const fmtDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : '—'; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const plural = (n, a, b, c) => { if (n === 1) return a; const d = n % 10, t = n % 100; return d >= 2 && d <= 4 && !(t >= 12 && t <= 14) ? b : c; };
const num = (x) => String(x).replace('.', ',');
function errToast(e) { toast(e.message || String(e), 'error', 7000); }
const isAndroid = () => state.info && state.info.platform === 'android';
const aiOn = () => state.settings.ai.provider !== 'none';
function aiReady() {
  const ai = state.settings.ai;
  if (ai.provider === 'none') return false;
  if (ai.provider === 'api') return state.hasApiKey;
  if (ai.provider === 'local') {
    const engine = ai.local.engine === 'lmstudio' || (ai.local.engine !== 'ollama' && ai.local.lmsModel) ? 'lmstudio' : 'ollama';
    const model = engine === 'lmstudio' ? ai.local.lmsModel : ai.local.model;
    const L = state.local.status;
    if (!model) return false;
    if (!L || !L.ollama) return true;
    const E = engine === 'lmstudio' ? L.lms : L.ollama;
    return (engine === 'lmstudio' ? E.cli || E.running : E.running) && E.models.some((m) => m.name === model);
  }
  const st = state.accounts[ai.provider];
  if (st && st.loggedIn && ai.provider === 'claude-code' && st.tier !== 'paid') return false;
  return st ? !!st.loggedIn : !!(ai.connected || {})[ai.provider];
}
function aiName() {
  const ai = state.settings.ai;
  if (ai.provider === 'local') return 'Lokalny model';
  if (ai.provider === 'api') return 'Klucz API Claude';
  const d = (typeof ACCOUNTS !== 'undefined' ? ACCOUNTS : []).find((x) => x.id === ai.provider);
  return d ? d.name : 'AI';
}
function autoGrow(ta) {
  const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight + 2, 34) + 'px'; };
  ta.addEventListener('input', fit);
  requestAnimationFrame(fit);
  return ta;
}
function debounce(fn, ms) {
  let timer = null, pending = null;
  const run = () => { timer = null; pending = Promise.resolve(fn()).catch(errToast); return pending; };
  const d = () => { clearTimeout(timer); timer = setTimeout(run, ms); };
  d.flush = async () => { if (timer) { clearTimeout(timer); await run(); } else if (pending) await pending; };
  return d;
}
const keepScroll = (fn) => { const c = document.getElementById('content'); const y = c.scrollTop; fn(); c.scrollTop = y; };
const rerenderKeep = () => keepScroll(render);
// Kolory wyłącznie w interfejsie (dokument DOCX/PDF powstaje z osobnego modelu i jest czarno-biały)
const AREA_COLOR = { a1: '#0a84ff', a2: '#5e5ce6', a3: '#ff9f0a', a4: '#a2845e', a5: '#34c759', a6: '#d4a300', a7: '#ff375f', a8: '#bf5af2', a9: '#00b3a8' };
const areaColor = (id) => AREA_COLOR[id] || '#8e8e93';
const LEVEL_COLOR = { 4: 'var(--green)', 3: 'var(--teal)', 2: 'var(--orange)', 1: 'var(--red)', 0: 'var(--purple)' };
const levelColor = (l) => (l == null ? 'var(--text-3)' : LEVEL_COLOR[l]);
const DIAG_COLOR = { orzeczenie: '#5e5ce6', dodatkowe: '#ff9f0a', funkcjonalne: '#00b3a8' };
const areaNo = (id, no) => h('span', { class: 'area-no', style: { '--c': areaColor(id) } }, String(no != null ? no : (D.AREAS.find((a) => a.id === id) || {}).no || '•'));
const qColor = (q) => (q == null ? 'var(--text-3)' : ['var(--green)', 'var(--teal)', 'var(--orange)', 'var(--red)', 'var(--purple)'][q]);

// ───────────────────────── start ─────────────────────────
async function init() {
  state.info = await api.info();
  document.body.classList.add('platform-' + state.info.platform);
  if (isAndroid()) document.body.classList.add('mobile');
  await loadSettings();
  [state.list, state.library, state.people, state.recs] = await Promise.all([api.listOpinions(), api.getLibrary(), api.listPeople(), api.getRecs()]);
  state.libCat = state.library[0] ? state.library[0].id : null;

  document.querySelectorAll('#traffic .tl').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.act === 'close') { await saveOpinionSoon.flush(); await saveLibrarySoon.flush(); }
    const maximized = await api.windowControl(b.dataset.act);
    if (b.dataset.act === 'maximize') setMaxTitle(maximized);
  }));
  api.on('window:state', (s) => setMaxTitle(s.maximized));
  const tb = document.querySelector('.titlebar');
  if (tb) tb.addEventListener('dblclick', (e) => { if (!e.target.closest('.traffic')) api.windowControl('maximize'); });
  window.addEventListener('blur', () => document.body.classList.add('window-blur'));
  window.addEventListener('focus', () => document.body.classList.remove('window-blur'));
  // upuszczenie pliku poza strefą importu nie może przełączyć okna na podgląd pliku
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => e.preventDefault());
  document.getElementById('content').addEventListener('scroll', (e) => e.target.classList.toggle('scrolled', e.target.scrollTop > 4));

  if (!isAndroid()) { bindAiEvents(); refreshAccounts(); if (state.settings.ai.provider === 'local') refreshLocal(); }
  render();
}

function setMaxTitle(maximized) { const b = document.querySelector('#traffic .tl.max'); if (b) b.title = maximized ? 'Przywróć' : 'Maksymalizuj'; }
async function loadSettings() { const r = await api.getSettings(); state.settings = r.settings; state.hasApiKey = r.hasApiKey; state.claudePath = r.claudePath; }
async function saveSettings(patch, quiet) {
  try { state.settings = await api.setSettings(patch); if (!quiet) toast('Zapisano ustawienia', 'success', 1600); } catch (e) { errToast(e); }
}
async function go(view) {
  await saveOpinionSoon.flush();
  await saveLibrarySoon.flush();
  if (view === 'opinions') state.list = await api.listOpinions();
  state.view = view;
  render();
  document.getElementById('content').scrollTop = 0;
}

// ───────────────────────── pasek boczny ─────────────────────────
function renderSidebar() {
  const sb = document.getElementById('sidebar');
  const items = [['opinions', 'doc', 'Oceny uczniów', state.list.length || null], ['forms', 'table', 'Kwestionariusz'], ['library', 'book', 'Bank opisów']];
  const ai = state.settings.ai;
  const ok = aiReady();
  const acc = state.accounts[ai.provider];
  const checking = !isAndroid() && ACCOUNTS.some((d) => d.id === ai.provider) && !acc;
  const dot = ai.provider === 'none' ? 'off' : ok ? '' : checking ? 'busy' : 'off';
  const t1 = ai.provider === 'none' ? 'Bez AI' : ok ? `Agent AI: ${aiName()}` : checking ? 'Sprawdzam połączenie…' : `${aiName()} – niepołączone`;
  const t2 = ai.provider === 'none' ? 'Kwestionariusz i bank opisów'
    : ai.provider === 'local' ? String((ai.local.engine === 'lmstudio' || (ai.local.engine !== 'ollama' && ai.local.lmsModel) ? ai.local.lmsModel : ai.local.model) || 'Wybierz model').split('/').pop()
      : ai.provider === 'api' ? 'Rozliczany za zużycie'
        : acc && acc.loggedIn ? (acc.tier === 'paid' ? `Plan płatny${acc.planName && acc.planName !== 'darmowy' ? ' · ' + acc.planName : ''}` : 'Plan darmowy – tryb próbny') : 'Opcjonalnie – agent AI';
  const active = (v) => state.view === v || (v === 'opinions' && state.view === 'editor');
  sb.replaceChildren(
    h('div', { class: 'brand' },
      h('div', { class: 'brand-logo', html: icon('checkCircle', 20) }),
      h('div', null, h('div', { class: 'brand-name' }, 'KSzOF-SOSW'), h('div', { class: 'brand-sub' }, 'Szkolna ocena funkcjonalna'))),
    h('div', { class: 'nav-section' }, 'Praca'),
    ...items.map(([v, ic, label, badge]) => h('div', { class: 'nav-item' + (active(v) ? ' active' : ''), onclick: () => go(v) },
      h('span', { html: icon(ic, 17) }), label, badge ? h('span', { class: 'nav-count' }, badge) : null)),
    h('div', { class: 'nav-section' }, 'Aplikacja'),
    h('div', { class: 'nav-item' + (state.view === 'settings' ? ' active' : ''), onclick: () => go('settings') }, h('span', { html: icon('gear', 17) }), 'Ustawienia'),
    h('div', { class: 'sidebar-spacer' }),
    h('div', { class: 'agent-pill', title: 'Ustawienia AI', onclick: () => { state.settingsTab = 'ai'; go('settings'); } },
      h('span', { class: 'agent-dot ' + dot }),
      h('div', { style: { minWidth: 0 } }, h('div', { class: 't1' }, t1), h('div', { class: 't2' }, t2)))
  );
}

function render() {
  renderSidebar();
  const c = document.getElementById('content');
  const views = { opinions: viewOpinions, editor: viewEditor, forms: viewForms, library: viewLibrary, settings: viewSettings };
  const el = views[state.view]();
  el.classList.add('fade-in');
  c.replaceChildren(el);
  const title = { opinions: 'Oceny uczniów', editor: opName(state.op) || 'Nowa ocena', forms: 'Kwestionariusz', library: 'Bank opisów', settings: 'Ustawienia' }[state.view];
  const wt = document.getElementById('window-title');
  if (wt) wt.textContent = title + ' — KSzOF-SOSW';
}

const opName = (op) => (op ? [op.person.firstName, op.person.lastName].filter(Boolean).join(' ').trim() : '');
const docShort = { ocena: 'Ocena opisowa', opinia: 'Opinia dla PPP', wopfu: 'WOPFU' };
const verShort = (id) => (D.VERSIONS.find((v) => v.id === id) || {}).short || id;

// ───────────────────────── LISTA OCEN ─────────────────────────
function viewOpinions() {
  const search = h('input', { class: 'input', style: { width: '220px' }, placeholder: 'Szukaj ucznia lub klasy…', value: state.search, oninput: (e) => { state.search = e.target.value; body.replaceChildren(listBody()); } });
  const listBody = () => {
    const qq = state.search.trim().toLowerCase();
    const rr = state.list.filter((o) => !qq || `${o.name} ${o.className}`.toLowerCase().includes(qq));
    if (!state.list.length) {
      return h('div', { class: 'card card-pad' }, h('div', { class: 'empty big' },
        h('div', { class: 'empty-ic', html: icon('checkCircle', 30) }),
        h('h2', null, 'Pierwsza szkolna ocena funkcjonalna'),
        h('p', null, 'Wypełniasz kwestionariusz w 9 obszarach ICF, wybierasz gotowe opisy i kategorie diagnostyczne, a aplikacja – samodzielnie albo z agentem AI – składa ocenę opisową, opinię dla poradni lub WOPFU i zapisuje ją jako DOCX lub PDF.'),
        h('button', { class: 'btn primary lg', onclick: createOpinion }, iconEl('plus', 15), 'Nowa ocena')));
    }
    if (!rr.length) return h('div', { class: 'card card-pad' }, h('div', { class: 'empty' }, 'Brak ocen pasujących do wyszukiwania.'));
    return h('div', { class: 'card', style: { overflow: 'hidden' } }, h('table', { class: 'tbl list' },
      h('thead', null, h('tr', null, h('th', null, 'Uczeń'), h('th', null, 'Dokument'), h('th', null, 'Data'), h('th', { style: { width: '200px' } }, 'Kwestionariusz'), h('th', null, 'Zmiana'), h('th', null, ''))),
      h('tbody', null, rr.map((o) => {
        const pct = o.progress.total ? Math.round(100 * o.progress.filled / o.progress.total) : 0;
        return h('tr', { class: 'clickable', onclick: () => openOpinion(o.id) },
          h('td', null, h('div', { class: 'who' }, h('span', { class: 'avatar' }, (o.name || '?').trim().charAt(0).toUpperCase()), h('b', null, o.name || 'Bez nazwiska'), o.className ? h('span', { class: 'chip' }, o.className) : null)),
          h('td', null, docShort[o.docType] || '', ' ', h('span', { class: 'chip blue' }, verShort(o.version))),
          h('td', null, fmtDate(o.date)),
          h('td', null, h('div', { class: 'prog-cell' }, h('div', { class: 'progress' }, h('div', { style: { width: pct + '%' } })), h('span', { class: 'muted small' }, `${o.progress.filled}/${o.progress.total}`))),
          h('td', { class: 'muted' }, fmtDate(o.updatedAt)),
          h('td', { style: { textAlign: 'right', whiteSpace: 'nowrap' } },
            h('button', { class: 'icon-btn', title: 'Powiel (np. jako kolejną ocenę okresową)', onclick: (e) => { e.stopPropagation(); duplicateOpinion(o.id); }, html: icon('copy', 15) }),
            h('button', { class: 'icon-btn', title: 'Usuń', onclick: (e) => { e.stopPropagation(); confirmRemove(o); }, html: icon('trash', 15) })));
      }))));
  };
  const body = h('div', null, listBody());
  return h('div', null,
    h('div', { class: 'toolbar' }, h('h1', null, 'Oceny uczniów'), h('div', { class: 'spacer' }), state.list.length ? search : null,
      h('button', { class: 'btn primary', onclick: createOpinion }, iconEl('plus', 14), 'Nowa ocena')),
    h('div', { class: 'page' }, body));
}

function showEditor(op) { state.op = O.normalize(op); state.collapsed = {}; state.view = 'editor'; render(); document.getElementById('content').scrollTop = 0; }

function createOpinion() {
  const presets = state.settings.presets;
  const opts = { presetId: presets[0] ? presets[0].id : null, docType: state.settings.template.defaultDocType || 'ocena' };
  const docSeg = segmented(O.DOC_TYPES.map((d) => ({ value: d.id, label: docShort[d.id] })), opts.docType, (v) => { opts.docType = v; hint.textContent = O.DOC_TYPES.find((d) => d.id === v).hint; });
  const hint = h('p', { class: 'muted small', style: { marginTop: '6px' } }, O.DOC_TYPES.find((d) => d.id === opts.docType).hint);
  const cards = h('div', { class: 'preset-grid' });
  const drawCards = () => cards.replaceChildren(...presets.map((x) => h('button', { class: 'preset-card' + (opts.presetId === x.id ? ' on' : ''), type: 'button', onclick: () => { opts.presetId = x.id; drawCards(); } },
    h('b', null, x.name), h('span', { class: 'muted small' }, x.fullName || ''), h('span', { class: 'chip blue' }, 'arkusz ' + verShort(x.version)))));
  drawCards();
  sheet({
    title: 'Nowa ocena', subtitle: 'Wybierz szkołę w ośrodku (ustawia wersję kwestionariusza) i rodzaj dokumentu. Oba wybory zmienisz później w edytorze.', wide: true,
    body: h('div', null, h('div', { class: 'field' }, h('label', null, 'Szkoła'), cards), h('div', { class: 'field' }, h('label', null, 'Rodzaj dokumentu'), docSeg, hint)),
    actions: [{ label: 'Anuluj' }, { label: 'Utwórz', kind: 'primary', onClick: async () => { try { showEditor(await api.createOpinion(opts)); } catch (e) { errToast(e); } } }]
  });
}
async function openOpinion(id) { try { showEditor(await api.getOpinion(id)); } catch (e) { errToast(e); } }
async function duplicateOpinion(id) { try { await api.duplicateOpinion(id); state.list = await api.listOpinions(); render(); toast('Utworzono kopię oceny', 'success'); } catch (e) { errToast(e); } }
function confirmRemove(o) {
  sheet({
    title: 'Usunąć ocenę?',
    body: h('p', null, `Ocena ucznia „${o.name || 'bez nazwiska'}” z dnia ${fmtDate(o.date)} zostanie trwale usunięta z aplikacji. Zapisane wcześniej pliki DOCX i PDF pozostaną na dysku.`),
    actions: [{ label: 'Anuluj' }, { label: 'Usuń', kind: 'danger', onClick: async () => { try { await api.removeOpinion(o.id); state.list = await api.listOpinions(); render(); } catch (e) { errToast(e); } } }]
  });
}

// ───────────────────────── EDYTOR ─────────────────────────
const saveOpinionSoon = debounce(async () => {
  if (!state.op) return;
  await api.saveOpinion(state.op);
  const el = document.getElementById('save-state');
  if (el) { el.textContent = 'Zapisano'; el.classList.remove('dirty'); }
}, 500);
function touch() {
  const el = document.getElementById('save-state');
  if (el) { el.textContent = 'Zapisuję…'; el.classList.add('dirty'); }
  saveOpinionSoon();
}
function section(op, catId) {
  if (!op.sections[catId]) op.sections[catId] = { items: {}, extra: '' };
  if (!op.sections[catId].items) op.sections[catId].items = {};
  return op.sections[catId];
}
const field = (label, control, style) => h('div', { class: 'field', style }, h('label', null, label), control);
const presetOfOp = (op) => state.settings.presets.find((x) => x.id === op.presetId) || null;
const textOf = (obj, key, rows, placeholder) => autoGrow(h('textarea', { class: 'input', rows, placeholder: placeholder || '', value: obj[key] || '', oninput: (e) => { obj[key] = e.target.value; touch(); } }));

function viewEditor() {
  const op = state.op;
  const tabs = [
    { value: 'dane', label: '1. Uczeń i orzeczenie', icon: 'person' },
    { value: 'kwest', label: '2. Kwestionariusz', icon: 'table' },
    { value: 'opisy', label: '3. Opisy obszarów', icon: 'book' },
    { value: 'wnioski', label: '4. Wnioski i zalecenia', icon: 'flag' }
  ];
  const comp = S.completion(op.version, op.answers);
  const body = { dane: tabDane, kwest: tabKwest, opisy: tabOpisy, wnioski: tabWnioski }[state.edTab]();
  return h('div', null,
    h('div', { class: 'toolbar' },
      h('button', { class: 'icon-btn', title: 'Wróć do listy ocen', onclick: () => go('opinions'), html: icon('chevronL', 18) }),
      h('h1', null, opName(op) || 'Nowa ocena'),
      h('span', { class: 'save-state', id: 'save-state' }, 'Zapisano'),
      h('div', { class: 'spacer' }),
      aiOn() ? h('button', { class: 'btn ai', title: 'Agent AI zbuduje opis obszarów, mocne strony, podsumowanie i zalecenia z kwestionariusza i wybranych opisów', onclick: (e) => composeWithAgent(e.currentTarget) }, iconEl('sparkles', 14), 'Agent AI') : null,
      h('button', { class: 'btn', onclick: openPreview }, iconEl('eye', 14), 'Podgląd'),
      h('button', { class: 'btn', onclick: (e) => exportOpinion(e.currentTarget, 'docx') }, iconEl('doc', 14), 'DOCX'),
      h('button', { class: 'btn primary', onclick: (e) => exportOpinion(e.currentTarget, 'pdf') }, iconEl('arrowDown', 14), 'PDF')),
    h('div', { class: 'page editor' },
      h('div', { class: 'ed-head' },
        segmented(tabs, state.edTab, (v) => { state.edTab = v; render(); document.getElementById('content').scrollTop = 0; }),
        h('div', { class: 'spacer' }),
        h('span', { class: 'muted small' }, `Kwestionariusz ${verShort(op.version)}: ${comp.filled}/${comp.total}`),
        select(O.DOC_TYPES.map((d) => ({ value: d.id, label: d.label })), op.docType, (v) => { op.docType = v; touch(); rerenderKeep(); }, { title: 'Rodzaj dokumentu' })),
      body));
}

// ── 1. Uczeń i orzeczenie ──
function tabDane() {
  const op = state.op;
  const P = op.person;
  const Sc = op.school;
  const personChanged = async () => {
    try { await saveOpinionSoon.flush(); state.op = O.normalize(await api.saveOpinion(state.op, true)); rerenderKeep(); } catch (e) { errToast(e); }
  };
  const pInput = (key, attrs = {}) => h('input', { class: 'input full', value: P[key] || '', ...attrs, onchange: (e) => { P[key] = e.target.value.trim(); personChanged(); } });
  const sInput = (key, attrs = {}) => h('input', { class: 'input full', value: Sc[key] || '', ...attrs, onchange: (e) => { Sc[key] = e.target.value.trim(); touch(); } });
  const preset = presetOfOp(op);
  const refStyles = Object.entries(O.REF_STYLES).map(([value, v]) => ({ value, label: v.label }));

  const personCard = h('div', { class: 'card card-pad ed-card' },
    h('div', { class: 'card-title' }, iconEl('person', 16), 'Uczeń', h('div', { class: 'spacer' }),
      h('button', { class: 'btn sm', title: 'Wypełnij danymi ucznia zaimportowanego z Vulcana lub innego pliku', onclick: pickFromRegistry }, iconEl('people', 13), 'Z kartoteki')),
    h('div', { class: 'form-grid' },
      field('Imię', pInput('firstName', { placeholder: 'np. Jan' })),
      field('Nazwisko', pInput('lastName', { placeholder: 'np. Kowalski' })),
      field('Płeć (formy gramatyczne)', segmented([{ value: 'm', label: 'Chłopiec' }, { value: 'k', label: 'Dziewczyna' }], P.gender, (v) => { P.gender = v; personChanged(); })),
      field('Data urodzenia', pInput('birthDate', { type: 'date' })),
      field('PESEL', pInput('pesel', { placeholder: 'opcjonalnie', maxlength: 11 })),
      field('Klasa / oddział', sInput('className', { placeholder: 'np. III b SPdP' })),
      field('W opisach nazywaj ucznia', select(refStyles, P.refStyle, (v) => { P.refStyle = v; personChanged(); }, { style: 'width:100%' })),
      ...((preset && preset.extraFields) || []).map((label) => field(label, h('input', { class: 'input full', value: P.extra[label] || '', onchange: (e) => { P.extra[label] = e.target.value.trim(); touch(); } })))));

  const ver = O.versionOf(op);
  const suggested = G.suggestVersion(op.diagnosis, preset && preset.version);
  const schoolCard = h('div', { class: 'card card-pad ed-card' },
    h('div', { class: 'card-title' }, iconEl('home', 16), 'Szkoła i ocena'),
    h('div', { class: 'form-grid' },
      field('Szkoła w ośrodku', select([{ value: '', label: '—' }, ...state.settings.presets.map((x) => ({ value: x.id, label: x.name }))], op.presetId || '', (v) => {
        const pr = state.settings.presets.find((x) => x.id === v) || null;
        op.presetId = pr ? pr.id : null;
        if (pr) { op.version = pr.version || op.version; P.refStyle = pr.refStyle || P.refStyle; P.place = pr.place || ''; }
        touch(); rerenderKeep();
      }, { style: 'width:100%' })),
      field('Wersja kwestionariusza', select(D.VERSIONS.map((v) => ({ value: v.id, label: `${v.short} – ${v.name}` })), op.version, (v) => { op.version = v; touch(); rerenderKeep(); }, { style: 'width:100%' }), { gridColumn: 'span 2' }),
      field('Okres / powód oceny', select(O.PERIODS.map((p) => ({ value: p, label: p })), Sc.period, (v) => { Sc.period = v; touch(); }, { style: 'width:100%' })),
      field('Rok szkolny', sInput('schoolYear', { placeholder: '2026/2027' })),
      field('Data dokumentu', h('input', { class: 'input full', type: 'date', value: op.date || '', onchange: (e) => { op.date = e.target.value; touch(); } }))),
    h('p', { class: 'muted small' }, ver.hint),
    suggested !== op.version ? h('div', { class: 'note-box warn' }, iconEl('info', 16), h('div', null, `Według orzeczenia lepiej pasuje arkusz ${verShort(suggested)}. `, h('button', { class: 'btn plain sm', onclick: () => { op.version = suggested; touch(); rerenderKeep(); } }, 'Zmień wersję'))) : null);

  const orzCard = h('div', { class: 'card card-pad ed-card' },
    h('div', { class: 'card-title' }, iconEl('doc', 16), 'Orzeczenie o potrzebie kształcenia specjalnego'),
    h('div', { class: 'form-grid' },
      field('Numer', sInput('orzeczenieNo', { placeholder: 'np. 123/2025/2026' })),
      field('Data wydania', sInput('orzeczenieDate', { type: 'date' })),
      field('Poradnia', sInput('orzeczeniePpp', { placeholder: 'np. PPP nr 1 w …' })),
      field('Okres', sInput('orzeczenieOkres', { placeholder: 'np. etap edukacyjny' }))));

  const srcCard = h('div', { class: 'card card-pad ed-card' },
    h('div', { class: 'card-title' }, iconEl('list', 16), 'Źródła informacji', h('div', { class: 'spacer' }), h('span', { class: 'muted small' }, '§ 8 rozp. MEN z 2.03.2026: rodzice, nauczyciele, specjaliści, uczeń, dokumentacja')),
    h('div', { class: 'checks col' }, D.SOURCES.map((s) => h('label', { class: 'check box' + ((op.sources || []).includes(s.id) ? ' on' : '') }, h('input', { type: 'checkbox', checked: (op.sources || []).includes(s.id), onchange: (e) => { op.sources = (op.sources || []).filter((x) => x !== s.id); if (e.target.checked) op.sources.push(s.id); e.target.parentElement.classList.toggle('on', e.target.checked); touch(); } }), s.text))),
    field('Uzupełnienie (np. daty obserwacji, rozmów)', textOf(op, 'basisExtra', 1)));

  const teamCard = h('div', { class: 'card card-pad ed-card' },
    h('div', { class: 'card-title' }, iconEl('people', 16), 'Zespół i notatki'),
    h('div', { class: 'form-grid two' },
      field('Zespół nauczycieli i specjalistów (każda osoba w osobnej linii – do podpisów)', textOf(op, 'team', 3, 'np. Anna Nowak – wychowawca\nJan Lis – psycholog')),
      field('Notatki zespołu (nie trafiają do dokumentu; agent AI może je uwzględnić bez danych osobowych)', textOf(op, 'notes', 3))));

  return h('div', null, personCard, schoolCard, orzCard, diagnosisCard(op), srcCard, teamCard);
}

function diagnosisCard(op) {
  const Dg = op.diagnosis;
  const block = (kind) => {
    const def = G.DIAGNOSTICS[kind];
    const wrap = h('div', { class: 'sub diag', style: { '--c': DIAG_COLOR[kind] } });
    const otherKey = kind + 'Other';
    const draw = () => {
      const sel = Dg[kind] || [];
      wrap.replaceChildren(h('div', { class: 'sub-head' }, h('div', { class: 'sub-name diag-kind' }, h('span', { class: 'diag-dot' }), def.title, sel.length ? h('span', { class: 'diag-count' }, String(sel.length)) : null),
        h('div', { class: 'diag-groups' }, def.groups.map((grp) => h('div', { class: 'diag-group' },
          grp.title ? h('span', { class: 'diag-title' }, grp.title + ':') : null,
          grp.items.map((it) => h('button', { class: 'pick' + (sel.includes(it.id) ? ' on' : ''), type: 'button', onclick: () => { Dg[kind] = G.toggle(kind, Dg[kind], it.id); draw(); touch(); } }, it.label)))),
          h('input', { class: 'input full', placeholder: 'Inne – dopisz własnymi słowami', value: Dg[otherKey] || '', oninput: (e) => { Dg[otherKey] = e.target.value; touch(); } }))));
      wrap.classList.toggle('filled', sel.length > 0 || !!Dg[otherKey]);
    };
    draw();
    return wrap;
  };
  return h('div', { class: 'card ed-card cat' },
    h('div', { class: 'cat-head' }, iconEl('flag', 16), h('h3', null, 'Kategorie diagnostyczne'), h('div', { class: 'spacer' }), h('span', { class: 'muted small' }, 'Do dokumentu trafiają tylko zaznaczone pozycje')),
    h('div', { class: 'cat-body' }, block('orzeczenie'), block('dodatkowe'), block('funkcjonalne'),
      h('div', { class: 'sub' }, h('div', { class: 'sub-head' }, h('div', { class: 'sub-name' }, 'Uwagi')),
        autoGrow(h('textarea', { class: 'input', rows: 1, placeholder: 'np. informacje z opinii PPP, zalecenia z orzeczenia…', value: Dg.note || '', oninput: (e) => { Dg.note = e.target.value; touch(); } })))));
}

// ── 2. Kwestionariusz ──
function profileCard(op) {
  const prof = S.areaProfile(op.version, op.answers);
  const ov = S.overall(prof);
  const bars = prof.map((a) => h('div', { class: 'pbar', title: a.mean == null ? 'brak ocen' : `${a.name}: średnia ${num(a.mean)} – ${a.qualifierLabel}` },
    h('div', { class: 'pbar-name' }, areaNo(a.id, a.no), ' ', a.name),
    h('div', { class: 'pbar-track' }, h('div', { class: 'pbar-fill', style: { width: (a.percent || 0) + '%', background: qColor(a.qualifier) } })),
    h('div', { class: 'pbar-val' }, a.mean == null ? '—' : `${num(a.mean)} · ${a.percent}%`)));
  return h('div', { class: 'card card-pad ed-card', id: 'profile-card' },
    h('div', { class: 'card-title' }, iconEl('table', 16), 'Profil funkcjonowania', h('div', { class: 'spacer' }),
      ov ? h('span', { class: 'chip', style: { background: qColor(ov.qualifier), color: '#fff' } }, `ogółem ${num(ov.mean)} · ${S.qualifierLabel(ov.qualifier)}`) : h('span', { class: 'muted small' }, 'Zaznaczaj odpowiedzi – profil liczy się na bieżąco')),
    h('div', { class: 'pbars' }, bars),
    h('div', { class: 'legend' }, D.QUALIFIERS.map((q) => h('span', null, h('i', { style: { background: qColor(q.value) } }), `${q.value} – ${q.label}`))));
}
function refreshProfile() { const el = document.getElementById('profile-card'); if (el) el.replaceWith(profileCard(state.op)); }

function tabKwest() {
  const op = state.op;
  const A = op.answers;
  const scaleBtns = (item, onChange) => {
    const wrap = h('div', { class: 'scale' });
    const draw = () => wrap.replaceChildren(...[...D.SCALE.map((s) => s.value), 'N'].map((v) => {
      const sc = D.SCALE.find((s) => s.value === v);
      return h('button', { type: 'button', class: 'sbtn' + (A[item.id] === v ? ' on v' + v : ''), title: sc ? `${v} – ${sc.label}: ${sc.long}` : D.NA.label, onclick: () => { if (A[item.id] === v) delete A[item.id]; else A[item.id] = v; draw(); onChange(); } }, String(v));
    }));
    draw();
    return wrap;
  };
  const areaCard = (a) => {
    const card = h('div', { class: 'card ed-card cat area' + (state.collapsed['q' + a.id] ? ' collapsed' : ''), style: { '--c': areaColor(a.id) } });
    const badge = h('span', { class: 'chip' });
    const upd = () => {
      const p = S.areaProfile(op.version, A).find((x) => x.id === a.id);
      badge.textContent = p.mean == null ? `${p.answered + p.na}/${p.total}` : `${num(p.mean)} · ${p.qualifierLabel}`;
      badge.style.background = p.mean == null ? '' : qColor(p.qualifier);
      badge.style.color = p.mean == null ? '' : '#fff';
    };
    const rows = a.items.map((x, i) => {
      const noteOpen = !!(op.itemNotes || {})[x.id];
      const noteWrap = h('div', { class: 'q-note' });
      const drawNote = (open) => noteWrap.replaceChildren(...(open ? [h('input', { class: 'input full', placeholder: 'Uwagi, przykłady zachowań, skuteczne wsparcie…', value: (op.itemNotes || {})[x.id] || '', oninput: (e) => { op.itemNotes = op.itemNotes || {}; op.itemNotes[x.id] = e.target.value; touch(); } })] : []));
      drawNote(noteOpen);
      const rowEl = h('div', { class: 'q-row' });
      const tint = () => { const v = A[x.id]; rowEl.classList.toggle('answered', v !== undefined); rowEl.style.setProperty('--lv', typeof v === 'number' ? levelColor(v) : 'var(--text-3)'); };
      tint();
      rowEl.append(
        h('div', { class: 'q-text' }, h('span', { class: 'q-no' }, `${a.no}.${i + 1}`), h('span', null, x.text), h('span', { class: 'q-icf' }, x.icf),
          h('button', { class: 'icon-btn sm', title: 'Dodaj uwagę do pozycji', onclick: () => { drawNote(true); const inp = noteWrap.querySelector('input'); if (inp) inp.focus(); }, html: icon('pen', 12) })),
        scaleBtns(x, () => { tint(); upd(); refreshProfile(); touch(); }),
        noteWrap);
      return rowEl;
    });
    card.append(h('div', { class: 'cat-head', onclick: () => { state.collapsed['q' + a.id] = !state.collapsed['q' + a.id]; card.classList.toggle('collapsed'); } },
      h('span', { class: 'cat-chev', html: icon('chevronR', 14) }), areaNo(a.id, a.no), h('h3', null, a.name), badge, h('div', { class: 'spacer' }),
      h('span', { class: 'muted small' }, a.law)),
    h('div', { class: 'cat-body' }, rows));
    upd();
    return card;
  };
  const legend = h('div', { class: 'note-box' }, iconEl('info', 16), h('div', null,
    h('b', null, 'Skala samodzielności (wykonanie w obecnym środowisku szkolnym): '),
    D.SCALE.map((s) => `${s.value} – ${s.label}`).join(' · '), ' · N – nie obserwowano / nie dotyczy. ',
    'Ocena po co najmniej 3–4 tygodniach obserwacji, uzgodniona w zespole. Pozycje oceniane na 4 to mocne strony, na 0–1 – obszary priorytetowe do IPET.'));

  const Bd = op.body;
  const bodyCard = h('div', { class: 'card card-pad ed-card' },
    h('div', { class: 'card-title' }, iconEl('brain', 16), 'B. Funkcje ciała – sygnały obserwowane w szkole', h('div', { class: 'spacer' }), h('span', { class: 'muted small' }, 'opis zachowań, nie diagnoza')),
    h('div', { class: 'grid-rows' }, D.BODY.map((b) => h('div', { class: 'grid-row' }, h('span', null, b.name, ' ', h('span', { class: 'q-icf' }, b.icf)),
      select([{ value: '', label: '—' }, ...D.BODY_SCALE.map((s) => ({ value: String(s.value), label: `${s.value} – ${s.label}` }))], Bd[b.id] == null ? '' : String(Bd[b.id]), (v) => { if (v === '') delete Bd[b.id]; else Bd[b.id] = Number(v); touch(); })))),
    field('Obserwacje', textOf(op, 'bodyNote', 1)));

  const E = op.env;
  const envCard = h('div', { class: 'card card-pad ed-card' },
    h('div', { class: 'card-title' }, iconEl('globe', 16), 'C. Czynniki środowiskowe – bariery i ułatwienia'),
    h('div', { class: 'grid-rows' }, D.ENV.map((e) => h('div', { class: 'grid-row' }, h('span', null, e.name, ' ', h('span', { class: 'q-icf' }, e.icf)),
      select([{ value: '', label: '—' }, ...D.ENV_SCALE.map((s) => ({ value: String(s.value), label: `${s.value > 0 ? '+' : ''}${s.value} – ${s.label}` }))], E[e.id] == null ? '' : String(E[e.id]), (v) => { if (v === '') delete E[e.id]; else E[e.id] = Number(v); touch(); })))),
    field('Na czym polegają bariery i ułatwienia', textOf(op, 'envNote', 1, 'np. hałas na stołówce nasila niepokój; plan obrazkowy i słuchawki wygłuszające pomagają')));

  const strCard = h('div', { class: 'card card-pad ed-card' },
    h('div', { class: 'card-title' }, iconEl('crown', 16), 'D. Mocne strony, zainteresowania i uzdolnienia'),
    h('div', { class: 'form-grid two' },
      field('Mocne strony i umiejętności', textOf(op, 'strengths', 2, 'np. dobra pamięć wzrokowa, chętnie pomaga innym')),
      field('Zainteresowania, uzdolnienia, skuteczne wzmocnienia', textOf(op, 'interests', 2))));

  return h('div', null,
    profileCard(op), legend,
    h('div', { class: 'row-actions' },
      h('button', { class: 'btn sm', onclick: () => { D.itemsFor(op.version).forEach((a) => { state.collapsed['q' + a.id] = false; }); rerenderKeep(); } }, 'Rozwiń wszystkie'),
      h('button', { class: 'btn sm', onclick: () => { D.itemsFor(op.version).forEach((a) => { state.collapsed['q' + a.id] = true; }); rerenderKeep(); } }, 'Zwiń wszystkie'),
      h('div', { class: 'spacer' }),
      h('button', { class: 'btn sm', title: 'Pusty arkusz tej wersji do wypełnienia odręcznie', onclick: (e) => exportBlank(e.currentTarget, op.version, 'docx') }, iconEl('doc', 13), `Pusty arkusz ${verShort(op.version)} (DOCX)`)),
    D.itemsFor(op.version).filter((a) => a.items.length).map(areaCard),
    bodyCard, envCard, strCard, officialCard(op));
}

function officialCard(op) {
  const off = op.official;
  const card = h('div', { class: 'card card-pad ed-card' });
  const draw = () => {
    const r = S.officialResult(off);
    const ver = D.OFFICIAL.versions.find((v) => v.id === off.version);
    const rows = D.OFFICIAL.areas.map((a, i) => {
      const res = r && r.areas[i];
      return h('tr', null, h('td', null, a.name), h('td', { class: 'c' }, ver ? `${ver.counts[i]}–${ver.counts[i] * 5}` : '—'),
        h('td', { class: 'c' }, h('input', { class: 'input num' + (res && res.invalid ? ' bad' : ''), type: 'number', value: off.sums[i], disabled: !ver || null, onchange: (e) => { off.sums[i] = e.target.value; touch(); draw(); } })),
        h('td', { class: 'c' }, res && res.mj != null ? num(res.mj) : '—'));
    });
    card.replaceChildren(
      h('div', { class: 'card-title' }, iconEl('checkCircle', 16), 'E. Wyniki standaryzowanego KSzOF (wsparcie.gov.pl)', h('div', { class: 'spacer' }), h('span', { class: 'muted small' }, 'opcjonalnie')),
      h('p', { class: 'muted small' }, 'Jeżeli szkoła przeprowadziła Kwestionariusz Szkolnej Oceny Funkcjonalnej (Gajdzica i in., 2024), wpisz sumy punktów w obszarach i sten wyniku ogólnego z podręcznika. Aplikacja policzy średnie jednostkowe (Mj) i dołączy wyniki do dokumentu. Normy KSzOF nie obejmują uczniów z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym.'),
      h('div', { class: 'form-grid' },
        field('Wersja KSzOF', select([{ value: '', label: '— nie przeprowadzono —' }, ...D.OFFICIAL.versions.map((v) => ({ value: v.id, label: v.label }))], off.version, (v) => { off.version = v; touch(); draw(); }, { style: 'width:100%' }), { gridColumn: 'span 2' }),
        field('Wypełniał(a)', select(D.OFFICIAL.respondents, off.respondent, (v) => { off.respondent = v; touch(); }, { style: 'width:100%' })),
        field('Data', h('input', { class: 'input full', type: 'date', value: off.date || '', onchange: (e) => { off.date = e.target.value; touch(); } }))),
      ver ? h('table', { class: 'tbl small-tbl' }, h('thead', null, h('tr', null, h('th', null, 'Obszar'), h('th', { class: 'c' }, 'Zakres'), h('th', { class: 'c' }, 'Wynik surowy'), h('th', { class: 'c' }, 'Mj'))),
        h('tbody', null, rows, r && r.total != null ? h('tr', { class: 'total' }, h('td', null, h('b', null, 'Wynik ogólny')), h('td', { class: 'c' }, `${r.totalMin}–${r.totalMax}`), h('td', { class: 'c' }, h('b', null, String(r.total))), h('td', { class: 'c' }, h('b', null, num(r.mjTotal)))) : null)) : null,
      ver ? h('div', { class: 'form-grid' },
        field('Sten wyniku ogólnego (1–10)', h('input', { class: 'input full', type: 'number', min: 1, max: 10, value: off.sten, onchange: (e) => { off.sten = e.target.value; touch(); draw(); } })),
        field('Interpretacja', h('div', { class: 'muted', style: { paddingTop: '6px' } }, r && r.band ? r.band.text : '—'), { gridColumn: 'span 3' })) : null);
  };
  draw();
  return card;
}

// ── 3. Opisy obszarów ──
function tabOpisy() {
  const op = state.op;
  const prof = S.areaProfile(op.version, op.answers);
  const comp = S.completion(op.version, op.answers);
  return h('div', null,
    h('div', { class: 'note-box' }, iconEl('info', 16), h('div', null,
      'Wybierz gotowy opis dla każdego podobszaru albo kliknij „Dobierz z kwestionariusza” – aplikacja wybierze opisy odpowiadające zaznaczonym poziomom samodzielności (opis sugerowany ma ramkę). Teksty możesz poprawiać. ',
      aiOn() ? 'Agent AI połączy opisy, wyniki i notatki w spójną ocenę; „Wygładź z AI” redaguje pojedynczy obszar.' : 'Agenta AI włączysz w Ustawieniach → AI.')),
    h('div', { class: 'row-actions' },
      h('button', { class: 'btn primary', disabled: !comp.filled || null, title: comp.filled ? '' : 'Najpierw wypełnij kwestionariusz', onclick: () => autoPickAll(false) }, iconEl('wand', 14), 'Dobierz z kwestionariusza'),
      h('button', { class: 'btn', disabled: !comp.filled || null, title: 'Zastępuje także opisy edytowane ręcznie', onclick: () => sheet({ title: 'Dobrać wszystkie opisy od nowa?', body: h('p', null, 'Opisy we wszystkich podobszarach zostaną zastąpione opisami odpowiadającymi wynikom kwestionariusza – także te poprawione ręcznie. Teksty zredagowane przez AI zostaną usunięte.'), actions: [{ label: 'Anuluj' }, { label: 'Dobierz od nowa', kind: 'danger', onClick: () => autoPickAll(true) }] }) }, 'Od nowa'),
      h('div', { class: 'spacer' }),
      aiOn() ? h('button', { class: 'btn ai', onclick: (e) => composeWithAgent(e.currentTarget) }, iconEl('sparkles', 14), 'Agent AI: zbuduj ocenę') : null),
    rulesCard(),
    state.library.map((c) => categoryCard(c, prof.find((p) => p.id === c.id))));
}

function rulesCard() {
  const open = !!state.collapsed.rules;
  const card = h('div', { class: 'card ed-card cat rules' + (open ? '' : ' collapsed') },
    h('div', { class: 'cat-head', onclick: () => { state.collapsed.rules = !state.collapsed.rules; card.classList.toggle('collapsed'); } },
      h('span', { class: 'cat-chev', html: icon('chevronR', 14) }), iconEl('info', 15), h('h3', null, 'Zasady pisania opisu funkcjonowania'), h('span', { class: 'muted small' }, 'wg wskazówek kuratoriów i poradni do § 7 rozp. MEN z 2.03.2026')),
    h('div', { class: 'cat-body' }, h('ul', { class: 'rules-list' }, D.WRITING_RULES.map((r) => h('li', null, r)))));
  return card;
}

function autoPickAll(force) {
  const n = O.autoPick(state.op, state.library, { force });
  if (force) for (const sec of Object.values(state.op.sections)) if (sec && sec.composedBy !== 'manual') sec.composed = '';
  touch(); rerenderKeep();
  toast(n ? `Dobrano ${n} ${plural(n, 'opis', 'opisy', 'opisów')} z kwestionariusza` : 'Opisy są już zgodne z kwestionariuszem', 'success', 2600);
}

function suggestedLevel(op, s) {
  const items = new Set(D.itemsFor(op.version).flatMap((a) => a.items.map((x) => x.id)));
  const vals = (s.items || []).filter((id) => items.has(id)).map((id) => op.answers[id]).filter((v) => typeof v === 'number');
  return vals.length ? S.levelOf(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
}

function categoryCard(c, prof) {
  const op = state.op;
  const sec = section(op, c.id);
  const card = h('div', { class: 'card ed-card cat area', style: { '--c': areaColor(c.id) } });
  const count = () => c.subs.filter((s) => sec.items[s.id] && String(sec.items[s.id].text || '').trim()).length;
  const badge = h('span', { class: 'chip' });
  const polishBtn = h('button', { class: 'btn sm ai', onclick: (e) => { e.stopPropagation(); polish(c, e.currentTarget); } }, iconEl('wand', 13), 'Wygładź z AI');
  const refreshHead = () => {
    const n = count();
    badge.textContent = `${n}/${c.subs.length}`;
    badge.className = 'chip' + (n && n === c.subs.length ? ' green' : n ? ' blue' : '');
    polishBtn.style.display = n >= 1 && aiOn() ? '' : 'none';
    polishBtn.title = aiReady() ? `${aiName()} połączy wybrane opisy w jeden płynny akapit (bez zmiany treści)` : 'Wymaga połączenia z AI (Ustawienia → AI)';
  };
  const invalidateComposed = () => { if (sec.composed && sec.composedBy !== 'manual') { sec.composed = ''; drawComposed(); } };
  const bodyEl = h('div', { class: 'cat-body' });
  const head = h('div', { class: 'cat-head', onclick: () => { state.collapsed[c.id] = !state.collapsed[c.id]; card.classList.toggle('collapsed', !!state.collapsed[c.id]); } },
    h('span', { class: 'cat-chev', html: icon('chevronR', 14) }), areaNo(c.id), h('h3', null, c.name), c.subs.length ? badge : null,
    prof && prof.mean != null ? h('span', { class: 'chip', style: { background: qColor(prof.qualifier), color: '#fff' }, title: 'Wynik obszaru w kwestionariuszu' }, `${num(prof.mean)} · ${prof.qualifierLabel}`) : null,
    h('div', { class: 'spacer' }), polishBtn);

  const subRow = (s) => {
    const wrap = h('div', { class: 'sub', 'data-sub': s.id });
    const lvl = suggestedLevel(op, s);
    const draw = () => {
      const it = sec.items[s.id];
      const chips = s.variants.filter((v) => String(v.text || '').trim()).map((v) => h('button', {
        class: 'pick lvl' + (it && it.variantId === v.id ? ' on' : '') + (lvl != null && v.level === lvl ? ' suggest' : ''), type: 'button', title: (lvl != null && v.level === lvl ? 'Podpowiedź z kwestionariusza\n\n' : '') + v.text, style: { '--c': levelColor(v.level) },
        onclick: () => {
          if (it && it.variantId === v.id) delete sec.items[s.id];
          else sec.items[s.id] = { variantId: v.id, text: O.personalize(v.text, op.person), auto: true };
          invalidateComposed(); draw(); refreshHead(); touch();
        }
      }, v.label || '(bez etykiety)'));
      const ownOn = !!it && !it.variantId;
      const own = h('button', { class: 'pick own' + (ownOn ? ' on' : ''), type: 'button', title: 'Wpisz własny opis', onclick: () => {
        if (ownOn) delete sec.items[s.id]; else sec.items[s.id] = { variantId: null, text: it ? it.text : '', auto: false };
        invalidateComposed(); draw(); refreshHead(); touch();
        const ta = wrap.querySelector('textarea'); if (ta) ta.focus();
      } }, iconEl('plus', 11), 'własny');
      const ta = it ? autoGrow(h('textarea', { class: 'input', rows: 2, placeholder: 'Własny opis…', value: it.text || '', oninput: (e) => { it.text = e.target.value; it.auto = false; refreshHead(); touch(); }, onchange: invalidateComposed })) : null;
      wrap.classList.toggle('filled', !!it);
      const chosen = it && it.variantId ? s.variants.find((v) => v.id === it.variantId) : null;
      wrap.style.setProperty('--sel', chosen ? levelColor(chosen.level) : it ? 'var(--accent)' : 'transparent');
      wrap.replaceChildren(...[h('div', { class: 'sub-head' }, h('div', { class: 'sub-name' }, s.name, lvl != null ? h('div', { class: 'hint-lvl', style: { '--c': levelColor(lvl) } }, 'kwestionariusz: ' + (KS.bank.LEVEL_LABELS[lvl] || lvl)) : null), h('div', { class: 'picks' }, chips, own)), ta].filter(Boolean));
    };
    draw();
    return wrap;
  };

  const extraWrap = h('div', { class: 'sub extra' });
  const drawExtra = () => {
    if (sec.extra || extraWrap.dataset.open) {
      extraWrap.replaceChildren(h('div', { class: 'sub-head' }, h('div', { class: 'sub-name' }, 'Uzupełnienie zespołu')),
        autoGrow(h('textarea', { class: 'input', rows: 2, placeholder: 'Konkretne przykłady, sytuacje, skuteczne formy wsparcia…', value: sec.extra || '', oninput: (e) => { sec.extra = e.target.value; touch(); }, onchange: invalidateComposed })));
    } else {
      extraWrap.replaceChildren(h('button', { class: 'btn plain sm', onclick: () => { extraWrap.dataset.open = '1'; drawExtra(); extraWrap.querySelector('textarea').focus(); } }, iconEl('plus', 12), 'Dodaj uzupełnienie'));
    }
  };
  drawExtra();

  const composedWrap = h('div', { class: 'sub composed' });
  function drawComposed() {
    if (!sec.composed) { composedWrap.replaceChildren(); composedWrap.style.display = 'none'; return; }
    composedWrap.style.display = '';
    composedWrap.replaceChildren(
      h('div', { class: 'sub-head' }, h('div', { class: 'sub-name' }, iconEl('sparkles', 12), ' Tekst obszaru w dokumencie', h('div', { class: 'muted small' }, sec.composedBy === 'manual' ? 'poprawiony ręcznie' : 'zredagowany przez AI – zastępuje opisy powyżej')),
        h('div', { class: 'spacer' }), h('button', { class: 'btn plain sm', onclick: () => { sec.composed = ''; sec.composedBy = ''; drawComposed(); touch(); } }, 'Wróć do opisów z banku')),
      autoGrow(h('textarea', { class: 'input', rows: 3, value: sec.composed, oninput: (e) => { sec.composed = e.target.value; sec.composedBy = 'manual'; touch(); } })));
  }
  drawComposed();

  bodyEl.append(...c.subs.map(subRow));
  if (!c.subs.length) bodyEl.append(h('div', { class: 'sub hint' }, h('span', { class: 'muted' }, 'Ten obszar nie ma jeszcze gotowych opisów. '), h('button', { class: 'btn plain sm', onclick: () => { state.libCat = c.id; go('library'); } }, 'Dodaj je w Banku opisów')));
  bodyEl.append(extraWrap, composedWrap);
  card.append(head, bodyEl);
  card.classList.toggle('collapsed', !!state.collapsed[c.id]);
  refreshHead();
  return card;
}

// ── 4. Wnioski i zalecenia ──
function tabWnioski() {
  const op = state.op;
  const dt = op.docType;
  const T = (label, key, rows, ph, show = true) => (show ? field(label, textOf(op, key, rows, ph)) : null);
  const recsBank = () => {
    const chosen = new Set();
    const list = h('div', null, Object.entries(state.recs).map(([areaId, recs]) => h('div', { class: 'rec-group' },
      h('div', { class: 'diff-name' }, (state.library.find((c) => c.id === areaId) || {}).name || areaId),
      recs.map((r) => h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { if (e.target.checked) chosen.add(r); else chosen.delete(r); } }), r)))));
    sheet({ title: 'Bank zaleceń', subtitle: 'Zaznacz zalecenia – zostaną dopisane na końcu listy.', wide: true, body: list,
      actions: [{ label: 'Anuluj' }, { label: 'Dopisz', kind: 'primary', onClick: () => { if (!chosen.size) return; op.recommendations = [String(op.recommendations || '').trim(), ...[...chosen].map((r) => '– ' + r)].filter(Boolean).join('\n'); touch(); rerenderKeep(); } }] });
  };
  const lvl = op.support.level;
  return h('div', null,
    h('div', { class: 'card card-pad ed-card' },
      h('div', { class: 'card-title' }, iconEl('list', 16), dt === 'wopfu' ? 'Potrzeby, przyczyny trudności i wsparcie (§ 6 rozp. 2017)' : dt === 'opinia' ? 'Trudności i pomoc psychologiczno-pedagogiczna (§ 7 rozp. 2026)' : 'Przyczyny trudności'),
      T('Indywidualne potrzeby rozwojowe i edukacyjne', 'needs', 2, '', dt === 'wopfu'),
      T(dt === 'opinia' ? 'Trudności w funkcjonowaniu i ich zakres, w tym w realizacji programu nauczania' : 'Przyczyny niepowodzeń edukacyjnych lub trudności w funkcjonowaniu', 'causes', 2, 'Tylko w świetle dokumentacji i obserwacji – bez nowych rozpoznań'),
      T(dt === 'wopfu' ? 'Zakres i charakter wsparcia nauczycieli, specjalistów, pomocy nauczyciela' : 'Działania nauczycieli i specjalistów; formy, zakres i okres pomocy psychologiczno-pedagogicznej oraz jej efekty', 'ppHelp', 2, 'np. zajęcia rewalidacyjne (……… godz. tyg.), TUS, logopeda; efekty…', dt !== 'ocena'),
      T('Ocena efektywności pomocy i realizacji IPET', 'effectiveness', 2, '', dt === 'wopfu')),
    h('div', { class: 'card card-pad ed-card' },
      h('div', { class: 'card-title' }, iconEl('bolt', 16), 'Rekomendowany poziom wsparcia', h('div', { class: 'spacer' }), h('span', { class: 'muted small' }, 'decyzja zespołu, nie wynik liczbowy')),
      segmented([{ value: 0, label: 'Nie określono' }, ...D.SUPPORT.map((s) => ({ value: s.value, label: s.label.split(' – ')[0] }))], lvl || 0, (v) => { op.support.level = v || null; touch(); rerenderKeep(); }),
      lvl ? h('p', { class: 'muted small', style: { marginTop: '8px' } }, D.SUPPORT.find((s) => s.value === lvl).text) : null,
      field('Uzasadnienie', textOf(op.support, 'note', 1))),
    h('div', { class: 'card card-pad ed-card' },
      h('div', { class: 'card-title' }, iconEl('checkCircle', 16), dt === 'ocena' ? 'Podsumowanie' : 'Wnioski', h('div', { class: 'spacer' }),
        h('button', { class: 'btn sm', title: 'Podsumowanie z profilu kwestionariusza, mocnych stron i poziomu wsparcia – bez AI', onclick: () => { const t = O.autoSummary(op); if (!t) return toast('Najpierw wypełnij kwestionariusz', 'error'); op.summary = t; touch(); rerenderKeep(); } }, iconEl('wand', 13), 'Wstaw z profilu'),
        aiOn() ? h('button', { class: 'btn sm ai', onclick: (e) => proposeSummary(e.currentTarget) }, iconEl('sparkles', 13), 'Zaproponuj z AI') : null),
      textOf(op, 'summary', 3)),
    h('div', { class: 'card card-pad ed-card' },
      h('div', { class: 'card-title' }, iconEl('flag', 16), 'Zalecenia i wnioski do IPET', h('div', { class: 'spacer' }),
        h('button', { class: 'btn sm', title: 'Zalecenia z banku dla obszarów z najniższym wynikiem', onclick: () => { op.recommendations = O.autoRecommendations(op, state.recs); touch(); rerenderKeep(); } }, iconEl('wand', 13), 'Dobierz do profilu'),
        h('button', { class: 'btn sm', onclick: recsBank }, iconEl('book', 13), 'Bank zaleceń')),
      textOf(op, 'recommendations', 4, 'Każde zalecenie w osobnej linii; linia zaczynająca się od „–” będzie punktem listy.')));
}

// ── kartoteka ──
function pickFromRegistry() {
  const people = state.people;
  if (!people.length) {
    return sheet({
      title: 'Kartoteka jest pusta',
      body: h('p', null, 'Zaimportuj listę uczniów z pliku wyeksportowanego z Vulcana (lub innego programu), a dane ucznia wpiszesz jednym kliknięciem.'),
      actions: [{ label: 'Nie teraz' }, { label: 'Przejdź do importu', kind: 'primary', onClick: () => { state.settingsTab = 'people'; go('settings'); } }]
    });
  }
  let s;
  const list = h('div', { class: 'pick-people' });
  const fill = async (p) => {
    const P = state.op.person;
    Object.assign(P, { firstName: p.firstName, lastName: p.lastName, gender: p.gender || P.gender, birthDate: p.birthDate || P.birthDate, pesel: p.pesel || P.pesel, address: p.address || P.address });
    if (p.klass) state.op.school.className = p.klass;
    s.close();
    try { await saveOpinionSoon.flush(); state.op = O.normalize(await api.saveOpinion(state.op, true)); render(); toast('Wpisano dane z kartoteki', 'success', 2000); } catch (e) { errToast(e); }
  };
  const draw = (q) => {
    const qq = q.trim().toLowerCase();
    const rows = people.filter((p) => !qq || `${p.lastName} ${p.firstName} ${p.klass}`.toLowerCase().includes(qq)).slice(0, 60);
    list.replaceChildren(...rows.map((p) => h('div', { class: 'person-row', onclick: () => fill(p) },
      h('span', { class: 'avatar' }, p.lastName.charAt(0)), h('b', null, `${p.lastName} ${p.firstName}`), p.klass ? h('span', { class: 'chip' }, p.klass) : null,
      h('span', { class: 'spacer' }), h('span', { class: 'muted small' }, fmtDate(p.birthDate)))),
    ...(rows.length ? [] : [h('div', { class: 'empty' }, 'Brak pasujących uczniów.')]));
  };
  const search = h('input', { class: 'input full', placeholder: 'Szukaj po nazwisku, imieniu lub klasie…', oninput: (e) => draw(e.target.value) });
  draw('');
  s = sheet({ title: 'Wybierz ucznia z kartoteki', subtitle: `${people.length} ${plural(people.length, 'uczeń', 'uczniów', 'uczniów')} zaimportowanych z pliku`, body: h('div', null, search, list), actions: [{ label: 'Anuluj' }] });
  setTimeout(() => search.focus(), 100);
}

// ───────────────────────── AI ─────────────────────────
function needAi() {
  if (aiReady()) return true;
  sheet({
    title: state.settings.ai.provider === 'local' ? 'Lokalny model nie jest gotowy' : 'Połącz aplikację z AI',
    body: h('p', null, state.settings.ai.provider === 'local'
      ? 'Wybierz model w Ustawieniach → AI → Lokalny model – z listy modeli LM Studio lub Ollama albo przeciągając pobrany plik .gguf.'
      : 'Agent AI wymaga połączenia z kontem AI – na start wystarczy darmowe konto ChatGPT lub Google – albo modelu lokalnego. To opcjonalne: ocenę złożysz też z kwestionariusza i banku opisów.'),
    actions: [{ label: 'Nie teraz' }, { label: 'Przejdź do ustawień', kind: 'primary', onClick: () => { state.settingsTab = 'ai'; go('settings'); } }]
  });
  return false;
}

async function composeWithAgent(btn) {
  if (!needAi()) return;
  const op = state.op;
  const steps = ['Zbieram materiał: kwestionariusz, wybrane opisy, kategorie diagnostyczne', 'Usuwam dane osobowe i sprawdzam strażnikiem prywatności', 'Agent pisze opis obszarów, mocne strony, podsumowanie i zalecenia', 'Wstawiam tekst do oceny'];
  const list = h('ol', { class: 'agent-steps' }, steps.map((t) => h('li', null, t)));
  const mark = (n) => list.querySelectorAll('li').forEach((li, i) => { li.className = i + 1 < n ? 'done' : i + 1 === n ? 'now' : ''; });
  const prog = sheet({ title: 'Agent AI buduje ocenę', subtitle: `${aiName()} · do modelu nie trafiają imię, nazwisko, PESEL, data urodzenia ani adres`, body: list });
  const off = api.on('agent:step', (s) => { if (s.id === op.id) mark(s.n); });
  mark(1);
  await busy(btn, async () => {
    try {
      // kompletujemy opisy z kwestionariusza, jeśli obszary są puste
      if (S.completion(op.version, op.answers).filled) O.autoPick(op, state.library);
      await saveOpinionSoon.flush();
      await api.saveOpinion(op);
      const r = await api.compose(op.id);
      off(); prog.close();
      reviewAgent(r);
    } catch (e) { off(); prog.close(); errToast(e); }
  }, 'Agent pracuje…');
}

function reviewAgent(r) {
  const op = state.op;
  const pick = {};
  const item = (key, name, oldText, newText) => {
    if (!newText) return null;
    pick[key] = true;
    return h('div', { class: 'diff' },
      h('label', { class: 'check diff-name' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { pick[key] = e.target.checked; } }), name),
      oldText ? h('div', { class: 'diff-old' }, oldText) : null,
      h('div', { class: 'diff-new pre' }, newText));
  };
  const rows = [
    ...state.library.map((c) => item('a:' + c.id, c.name, O.areaText(op, c), r.areas[c.id])),
    item('strengths', 'Mocne strony, zainteresowania i uzdolnienia', op.strengths, r.strengths),
    item('needs', 'Indywidualne potrzeby rozwojowe i edukacyjne', op.needs, op.docType === 'wopfu' ? r.needs : ''),
    item('causes', 'Przyczyny trudności', op.causes, r.causes),
    item('summary', op.docType === 'ocena' ? 'Podsumowanie' : 'Wnioski', op.summary, r.summary),
    item('recommendations', 'Zalecenia', op.recommendations, r.recommendations)
  ].filter(Boolean);
  sheet({
    title: 'Propozycja agenta AI', subtitle: `${r.provider ? r.provider + ' · ' : ''}Sprawdź treść – odznacz to, czego nie chcesz przyjąć. Po przyjęciu nadal możesz wszystko poprawiać.`, wide: true,
    body: h('div', null, rows),
    actions: [{ label: 'Odrzuć' }, { label: 'Przyjmij zaznaczone', kind: 'primary', onClick: async () => {
      for (const c of state.library) if (pick['a:' + c.id] && r.areas[c.id]) { const sec = section(op, c.id); sec.composed = r.areas[c.id]; sec.composedBy = 'ai'; }
      for (const k of ['strengths', 'needs', 'causes', 'summary', 'recommendations']) if (pick[k] && r[k]) op[k] = r[k];
      await api.saveOpinion(op);
      state.edTab = 'opisy'; rerenderKeep();
      toast('Wstawiono tekst agenta – sprawdź go przed zapisaniem dokumentu', 'success', 4000);
    } }]
  });
}

async function polish(c, btn) {
  if (!needAi()) return;
  const op = state.op;
  await busy(btn, async () => {
    try {
      await saveOpinionSoon.flush();
      await api.saveOpinion(op);
      const res = await api.polishArea(op.id, c.id);
      const sec = section(op, c.id);
      sheet({
        title: `${c.name} – propozycja AI`, subtitle: `${res.provider ? res.provider + ' · ' : ''}Sprawdź, czy sens się nie zmienił. Po przyjęciu nadal możesz tekst poprawiać.`, wide: true,
        body: h('div', null, h('div', { class: 'diff' }, h('div', { class: 'diff-old' }, O.areaText(op, c)), h('div', { class: 'diff-new' }, res.text))),
        actions: [{ label: 'Odrzuć' }, { label: 'Przyjmij', kind: 'primary', onClick: async () => { sec.composed = res.text; sec.composedBy = 'ai'; await api.saveOpinion(op); rerenderKeep(); } }]
      });
    } catch (e) { errToast(e); }
  }, 'AI pisze…');
}

async function proposeSummary(btn) {
  if (!needAi()) return;
  const op = state.op;
  await busy(btn, async () => {
    try {
      await saveOpinionSoon.flush();
      await api.saveOpinion(op);
      const r = await api.proposeSummary(op.id);
      const apply = async () => { op.summary = r.summary || op.summary; op.recommendations = r.recommendations || op.recommendations; await api.saveOpinion(op); rerenderKeep(); };
      if (!String(op.summary || '').trim() && !String(op.recommendations || '').trim()) return apply();
      sheet({
        title: 'Propozycja podsumowania i zaleceń', subtitle: `${r.provider ? r.provider + ' · ' : ''}Przyjęcie zastąpi obecną treść obu pól.`, wide: true,
        body: h('div', null, h('div', { class: 'diff' }, h('div', { class: 'diff-name' }, 'Podsumowanie'), h('div', { class: 'diff-new' }, r.summary)),
          h('div', { class: 'diff' }, h('div', { class: 'diff-name' }, 'Zalecenia'), h('div', { class: 'diff-new pre' }, r.recommendations))),
        actions: [{ label: 'Odrzuć' }, { label: 'Zastąp', kind: 'primary', onClick: apply }]
      });
    } catch (e) { errToast(e); }
  }, 'AI pisze…');
}

// ───────────────────────── podgląd i eksport ─────────────────────────
async function openPreview() {
  try {
    await saveOpinionSoon.flush();
    await api.saveOpinion(state.op);
    const r = await api.previewOpinion(state.op.id);
    const paper = h('div', { class: 'paper', style: { fontFamily: r.fontCss, fontSize: r.format.size + 'pt', padding: `${r.format.marginCm}cm` }, html: r.html });
    const s = sheet({ title: 'Podgląd dokumentu', subtitle: 'Tak będzie wyglądał dokument. Podział na strony może się nieznacznie różnić.', wide: true, body: h('div', { class: 'paper-wrap' }, paper),
      actions: [{ label: 'Zamknij' }, { label: 'Zapisz DOCX', onClick: () => { exportOpinion(null, 'docx'); } }, { label: 'Zapisz PDF', kind: 'primary', onClick: () => { exportOpinion(null, 'pdf'); } }] });
    s.panel.classList.add('preview-sheet');
  } catch (e) { errToast(e); }
}

function savedToast(r, format) {
  if (!r) return;
  const root = document.getElementById('toast-root');
  const el = h('div', { class: 'toast success show' }, iconEl('checkCircle', 18), h('span', null, `Zapisano ${format.toUpperCase()}`),
    r.path ? h('button', { class: 'btn sm', onclick: () => api.openFile(r.path) }, 'Otwórz') : null,
    r.path && !isAndroid() ? h('button', { class: 'btn sm', onclick: () => api.showFile(r.path) }, 'Pokaż w folderze') : null);
  root.appendChild(el);
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 9000);
}

async function exportOpinion(btn, format) {
  const work = async () => {
    try { await saveOpinionSoon.flush(); await api.saveOpinion(state.op); savedToast(await api.exportOpinion(state.op.id, format), format); } catch (e) { errToast(e); }
  };
  if (btn) await busy(btn, work, 'Zapisuję…'); else await work();
}
async function exportBlank(btn, version, format) {
  await busy(btn, async () => { try { savedToast(await api.exportBlank(version, format), format); } catch (e) { errToast(e); } }, 'Zapisuję…');
}

// ───────────────────────── KWESTIONARIUSZ (narzędzie) ─────────────────────────
function viewForms() {
  const versions = D.VERSIONS.map((v) => {
    const n = D.itemsFor(v.id).reduce((s, a) => s + a.items.length, 0);
    return h('div', { class: 'card card-pad form-card' },
      h('div', { class: 'card-title' }, h('span', { class: 'chip blue' }, v.short), v.name),
      h('p', { class: 'muted small' }, v.hint),
      h('p', { class: 'small' }, `${n} pozycji w 9 obszarach ICF + funkcje ciała, czynniki środowiskowe, mocne strony, wyniki KSzOF i wnioski zespołu.`),
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn sm', onclick: (e) => exportBlank(e.currentTarget, v.id, 'docx') }, iconEl('doc', 13), 'Arkusz DOCX'),
        h('button', { class: 'btn sm', onclick: (e) => exportBlank(e.currentTarget, v.id, 'pdf') }, iconEl('arrowDown', 13), 'Arkusz PDF')));
  });
  return h('div', null,
    h('div', { class: 'toolbar' }, h('h1', null, 'Kwestionariusz KSzOF-SOSW'), h('div', { class: 'spacer' }),
      h('button', { class: 'btn', onclick: (e) => exportBlank(e.currentTarget, 'all', 'pdf') }, iconEl('arrowDown', 14), 'Komplet z instrukcją (PDF)'),
      h('button', { class: 'btn primary', onclick: (e) => exportBlank(e.currentTarget, 'all', 'docx') }, iconEl('doc', 14), 'Komplet z instrukcją (DOCX)')),
    h('div', { class: 'page' },
      h('div', { class: 'note-box' }, iconEl('info', 16), h('div', null,
        h('b', null, `${D.META.name} – ${D.META.edition}, ${D.META.stateOfLaw} `),
        'Narzędzie kryterialne do obserwacji funkcjonalnej w obszarach aktywności i uczestniczenia ICF, zgodnie z § 7 ust. 7 rozporządzenia MEN z 2 marca 2026 r. (Dz.U. 2026 poz. 428). Wynik obszaru to średnia z ocenionych pozycji (0–4), przeliczana na kwalifikator trudności ICF. Nie ma norm i nie zastępuje standaryzowanego KSzOF (Gajdzica i in., 2024) – jego wyniki wpisujesz w części E oceny.')),
      h('div', { class: 'forms-grid' }, versions),
      group('Obszary w opinii dla poradni (§ 7 ust. 7 rozp. MEN z 2.03.2026)', [...D.OFFICIAL_AREAS, D.PROGRAM_AREA].map((oa) => row(h('span', null, oa.id === 'prog' ? '' : h('b', null, oa.id + ') '), oa.name), h('span', { class: 'area-nos' }, oa.areas.map((id) => areaNo(id))), { stack: false })), 'Kwestionariusz ma 9 obszarów (jak Szkolna Ocena Funkcjonalna IBE). W opinii dla poradni aplikacja układa je w 7 obszarów z rozporządzenia; edukacja szkolna trafia do części o trudnościach w realizacji programu nauczania.'),
      group('Zasady pisania opisu', D.WRITING_RULES.map((r) => row(h('span', { class: 'small' }, r), h('span'), { stack: true }))),
      group('Skala poziomu samodzielności', D.SCALE.map((s) => row(`${s.value} – ${s.label}`, h('span', { class: 'muted small' }, `${s.long} · kwalifikator ICF ${s.qualifier}`))), 'N – nie obserwowano / nie dotyczy: pozycja nie wlicza się do wyniku.'),
      group('Poziomy wsparcia', D.SUPPORT.map((s) => row(s.label, h('span', { class: 'muted small' }, s.text), { stack: true }))),
      group('Podstawy prawne i merytoryczne', D.LAW.map((l) => row(h('span', { class: 'small' }, l), h('span'), { stack: true })))));
}

// ───────────────────────── BANK OPISÓW I ZALECEŃ ─────────────────────────
const saveLibrarySoon = debounce(async () => { await api.setLibrary(state.library); }, 500);
const saveRecsSoon = debounce(async () => { await api.setRecs(state.recs); }, 500);
function move(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; }

function viewLibrary() {
  const tabs = segmented([{ value: 'opisy', label: 'Opisy funkcjonowania', icon: 'book' }, { value: 'zalecenia', label: 'Zalecenia', icon: 'flag' }], state.libTab, (v) => { state.libTab = v; render(); });
  const reset = () => sheet({ title: state.libTab === 'opisy' ? 'Przywrócić domyślny bank opisów?' : 'Przywrócić domyślne zalecenia?', body: h('p', null, 'Twoje zmiany zostaną zastąpione zestawem startowym. Zapisane oceny zachowają swoje teksty.'),
    actions: [{ label: 'Anuluj' }, { label: 'Przywróć', kind: 'danger', onClick: async () => { try { if (state.libTab === 'opisy') { await saveLibrarySoon.flush(); state.library = await api.resetLibrary(); state.libCat = null; } else { await saveRecsSoon.flush(); state.recs = await api.resetRecs(); } render(); } catch (e) { errToast(e); } } }] });
  return h('div', null,
    h('div', { class: 'toolbar' }, h('h1', null, 'Bank opisów'), h('div', { class: 'spacer' }), tabs, h('button', { class: 'btn', onclick: reset }, iconEl('refresh', 14), 'Przywróć domyślne')),
    h('div', { class: 'page' }, state.libTab === 'opisy' ? libDescriptions() : libRecs()));
}

function libRecs() {
  const R = state.recs;
  return h('div', null,
    h('div', { class: 'note-box' }, iconEl('info', 16), h('div', null, 'Zalecenia dobierane przyciskiem „Dobierz do profilu” dla obszarów, w których średnia w kwestionariuszu jest niższa niż 3. Pierwsze zalecenie z listy trafia do oceny zawsze, drugie – przy średniej poniżej 2.')),
    state.library.map((c) => {
      R[c.id] = R[c.id] || [];
      return h('div', { class: 'card card-pad ed-card' }, h('div', { class: 'card-title' }, c.name),
        R[c.id].map((r, i) => h('div', { class: 'lib-var' }, autoGrow(h('textarea', { class: 'input', rows: 1, value: r, oninput: (e) => { R[c.id][i] = e.target.value; saveRecsSoon(); } })),
          h('button', { class: 'icon-btn', title: 'Usuń', onclick: () => { R[c.id].splice(i, 1); saveRecsSoon(); render(); }, html: icon('x', 13) }))),
        h('button', { class: 'btn plain sm', onclick: () => { R[c.id].push(''); saveRecsSoon(); render(); } }, iconEl('plus', 12), 'Dodaj zalecenie'));
    }));
}

function libDescriptions() {
  const lib = state.library;
  if (!lib.find((c) => c.id === state.libCat)) state.libCat = lib[0] ? lib[0].id : null;
  const cat = lib.find((c) => c.id === state.libCat);
  const changed = () => saveLibrarySoon();
  const redraw = () => rerenderKeep();
  const levelPills = (v, onChange) => h('div', { class: 'lvl-pills', title: 'Poziom samodzielności, przy którym opis jest podpowiadany z kwestionariusza' },
    [4, 3, 2, 1, 0, null].map((l) => h('button', { type: 'button', class: 'lvl-pill' + ((v.level == null ? null : v.level) === l ? ' on' : ''), style: { '--c': levelColor(l) }, title: l == null ? 'bez poziomu (opis nie jest podpowiadany)' : `${l} – ${KS.bank.LEVEL_LABELS[l]}`, onclick: () => { v.level = l; onChange(); } }, l == null ? '–' : String(l))));
  const side = h('div', { class: 'lib-side card' },
    lib.map((c) => h('div', { class: 'lib-cat' + (c.id === state.libCat ? ' active' : ''), style: { '--c': areaColor(c.id) }, onclick: () => { state.libCat = c.id; redraw(); } },
      areaNo(c.id), h('span', { class: 'lib-cat-name' }, c.name || 'Bez nazwy'), h('span', { class: 'muted small' }, c.subs.length))),
    h('button', { class: 'btn plain sm', style: { margin: '6px' }, onclick: () => { const c = { id: 'k-' + newId(), name: 'Nowa kategoria', subs: [] }; lib.push(c); state.libCat = c.id; changed(); redraw(); } }, iconEl('plus', 12), 'Dodaj kategorię'));

  let main;
  if (!cat) main = h('div', { class: 'card card-pad' }, h('div', { class: 'empty' }, 'Dodaj pierwszą kategorię.'));
  else {
    const ci = lib.indexOf(cat);
    const allItems = D.allItems();
    const subCard = (s, si) => h('div', { class: 'card lib-sub', 'data-lib-sub': s.id },
      h('div', { class: 'lib-sub-head' },
        h('input', { class: 'input name', value: s.name, placeholder: 'Nazwa podobszaru, np. Uwaga', oninput: (e) => { s.name = e.target.value; changed(); } }),
        (s.items || []).length ? h('span', { class: 'muted small', title: (s.items || []).map((id) => { const x = allItems.find((y) => y.id === id); return x ? `${id} ${x.text}` : id; }).join('\n') }, 'pozycje: ' + s.items.join(', ')) : null,
        h('div', { class: 'spacer' }),
        h('button', { class: 'icon-btn', title: 'Wyżej', disabled: si === 0 || null, onclick: () => { if (move(cat.subs, si, -1)) { changed(); redraw(); } }, html: icon('arrowUp', 14) }),
        h('button', { class: 'icon-btn', title: 'Niżej', disabled: si === cat.subs.length - 1 || null, onclick: () => { if (move(cat.subs, si, 1)) { changed(); redraw(); } }, html: icon('arrowDown', 14) }),
        h('button', { class: 'icon-btn', title: 'Usuń podobszar', onclick: () => sheet({ title: 'Usunąć podobszar?', body: h('p', null, `Podobszar „${s.name}” i jego opisy zostaną usunięte z banku.`), actions: [{ label: 'Anuluj' }, { label: 'Usuń', kind: 'danger', onClick: () => { cat.subs.splice(si, 1); changed(); redraw(); } }] }), html: icon('trash', 14) })),
      s.variants.map((v, vi) => h('div', { class: 'lib-var', style: { '--c': levelColor(v.level) } },
        h('div', { class: 'lib-var-meta' },
          h('input', { class: 'input label', value: v.label, placeholder: 'etykieta', oninput: (e) => { v.label = e.target.value; changed(); } }),
          levelPills(v, () => { changed(); redraw(); })),
        autoGrow(h('textarea', { class: 'input', rows: 2, placeholder: 'Treść opisu. {osoba} = uczeń (mianownik), [męska|żeńska] = forma zależna od płci', value: v.text, oninput: (e) => { v.text = e.target.value; changed(); } })),
        h('button', { class: 'icon-btn', title: 'Usuń opis', onclick: () => { s.variants.splice(vi, 1); changed(); redraw(); }, html: icon('x', 13) }))),
      h('button', { class: 'btn plain sm', onclick: () => { s.variants.push({ id: 'w-' + newId(), label: '', level: null, text: '' }); changed(); redraw(); } }, iconEl('plus', 12), 'Dodaj opis'));
    main = h('div', { class: 'lib-main area-main', style: { '--c': areaColor(cat.id) } },
      h('div', { class: 'lib-cat-head' }, areaNo(cat.id),
        h('input', { class: 'input cat-name', value: cat.name, oninput: (e) => { cat.name = e.target.value; changed(); const el = side.querySelector('.lib-cat.active .lib-cat-name'); if (el) el.textContent = cat.name || 'Bez nazwy'; } }),
        h('button', { class: 'icon-btn', title: 'Wyżej', disabled: ci === 0 || null, onclick: () => { if (move(lib, ci, -1)) { changed(); redraw(); } }, html: icon('arrowUp', 15) }),
        h('button', { class: 'icon-btn', title: 'Niżej', disabled: ci === lib.length - 1 || null, onclick: () => { if (move(lib, ci, 1)) { changed(); redraw(); } }, html: icon('arrowDown', 15) }),
        h('button', { class: 'icon-btn', title: 'Usuń kategorię', onclick: () => sheet({ title: 'Usunąć kategorię?', body: h('p', null, `Kategoria „${cat.name}” wraz z opisami zostanie usunięta z banku i zniknie z ocen.`), actions: [{ label: 'Anuluj' }, { label: 'Usuń', kind: 'danger', onClick: () => { lib.splice(ci, 1); changed(); redraw(); } }] }), html: icon('trash', 15) })),
      cat.subs.map(subCard),
      h('button', { class: 'btn', onclick: () => { cat.subs.push({ id: 'p-' + newId(), name: '', items: [], variants: [{ id: 'w-' + newId(), label: '', level: null, text: '' }] }); changed(); redraw(); } }, iconEl('plus', 14), 'Dodaj podobszar'));
  }
  return h('div', null,
    h('div', { class: 'note-box' }, iconEl('info', 16),
      h('div', null, 'Gotowe opisy wybierane w ocenie jednym kliknięciem. Znaczniki: ', h('code', null, '{osoba}'), ' – imię lub określenie ucznia (zawsze jako podmiot zdania, w mianowniku), ', h('code', null, '[samodzielny|samodzielna]'), ' – forma męska i żeńska. Poziom opisu decyduje, kiedy jest podpowiadany na podstawie kwestionariusza. Zmiany zapisują się same.')),
    h('div', { class: 'lib' }, side, main));
}

// ───────────────────────── USTAWIENIA ─────────────────────────
function viewSettings() {
  const tabs = [
    { value: 'general', label: 'Ogólne', icon: 'person' },
    { value: 'template', label: 'Dokument', icon: 'doc' },
    { value: 'presets', label: 'Szkoły', icon: 'home' },
    { value: 'people', label: 'Kartoteka', icon: 'people' },
    { value: 'ai', label: 'AI', icon: 'sparkles' }
  ];
  const aiTab = isAndroid() ? settingsAiAndroid : settingsAi;
  const body = { general: settingsGeneral, template: settingsTemplate, presets: settingsPresets, people: settingsPeople, ai: aiTab }[state.settingsTab]();
  return h('div', null,
    h('div', { class: 'toolbar' }, h('h1', null, 'Ustawienia')),
    h('div', { class: 'page' }, h('div', { class: 'settings-tabs' }, segmented(tabs, state.settingsTab, (v) => { state.settingsTab = v; render(); })), body));
}
const textInput = (value, onSave, attrs = {}) => h('input', { class: 'input', style: { width: attrs.width || '280px' }, value: value || '', placeholder: attrs.placeholder || '', type: attrs.type || 'text', onchange: (e) => onSave(e.target.value) });
const textArea = (value, onSave, attrs = {}) => autoGrow(h('textarea', { class: 'input', rows: attrs.rows || 2, placeholder: attrs.placeholder || '', value: value || '', onchange: (e) => onSave(e.target.value) }));

function settingsGeneral() {
  const s = state.settings;
  return h('div', null,
    group('Ośrodek i autor', [
      row('Ośrodek (nagłówek dokumentu)', textArea(s.profile.institution, (v) => saveSettings({ profile: { institution: v } }), { rows: 3, placeholder: 'Specjalny Ośrodek Szkolno-Wychowawczy nr …\nulica i numer\nkod pocztowy, miejscowość' }), { icon: 'home', color: 'var(--indigo)', stack: true }),
      row('Miejscowość', textInput(s.profile.city, (v) => saveSettings({ profile: { city: v } }), { placeholder: 'np. Kraków' }), { icon: 'globe', color: 'var(--teal)' }),
      row('Imię i nazwisko', textInput(s.profile.name, (v) => saveSettings({ profile: { name: v } }), { placeholder: 'np. mgr Anna Nowak' }), { icon: 'person', color: 'var(--accent)', hint: 'Podpis, gdy w ocenie nie wpisano zespołu' }),
      row('Funkcja', textInput(s.profile.title, (v) => saveSettings({ profile: { title: v } }), { placeholder: 'np. wychowawca, pedagog specjalny' }), { icon: 'flag', color: 'var(--purple)' })
    ], 'Te dane trafiają do nagłówka i podpisu dokumentów.'),
    group('Wygląd aplikacji', [row('Motyw', segmented([{ value: 'system', label: 'Systemowy' }, { value: 'light', label: 'Jasny' }, { value: 'dark', label: 'Ciemny' }], s.ui.theme, (v) => saveSettings({ ui: { theme: v } }, true)), { icon: 'paint', color: 'var(--pink)' })]),
    group('Dane', [
      row('Folder danych aplikacji', h('span', { class: 'path', style: { maxWidth: '380px' } }, state.info.dataDir), { icon: 'folder', color: 'var(--orange)', hint: state.info.portable ? 'Wersja przenośna – dane leżą obok pliku .exe.' : 'Oceny są przechowywane wyłącznie na tym urządzeniu. Kopia tego folderu = kopia wszystkich ocen.' }),
      row('Wersja', h('span', { class: 'muted' }, state.info.version), { icon: 'info', color: 'var(--text-3)' })
    ]));
}

function settingsTemplate() {
  const T = state.settings.template;
  const save = (patch, quiet) => saveSettings({ template: patch }, quiet);
  const refStyles = Object.entries(O.REF_STYLES).map(([value, v]) => ({ value, label: v.label }));
  return h('div', null,
    group('Nagłówek i podpis', [
      row('Nagłówek', textArea(T.header, (v) => save({ header: v }), { rows: 2, placeholder: 'Puste = dane ośrodka z zakładki Ogólne' }), { stack: true }),
      row('Podpis (gdy w ocenie nie wpisano zespołu)', textArea(T.signature, (v) => save({ signature: v }), { rows: 2, placeholder: 'Puste = imię, nazwisko i funkcja z zakładki Ogólne' }), { stack: true }),
      row('Dopisek na końcu', textArea(T.footnote, (v) => save({ footnote: v }), { rows: 2, placeholder: 'np. Rodzic otrzymał kopię dokumentu w dniu …' }), { stack: true })
    ]),
    group('Treść', [
      row('Domyślny rodzaj dokumentu', select(O.DOC_TYPES.map((d) => ({ value: d.id, label: d.label })), T.defaultDocType || 'ocena', (v) => save({ defaultDocType: v }))),
      row('Domyślny sposób nazywania ucznia', select(refStyles, T.defaultRefStyle, (v) => save({ defaultRefStyle: v }))),
      row('Numerowanie nagłówków', toggle(T.numberSections !== false, (v) => save({ numberSections: v }, true))),
      row('Kody ICF (d1…d9) w nagłówkach i tabeli profilu', toggle(!!T.icfCodes, (v) => save({ icfCodes: v }, true)), { hint: 'Domyślnie wyłączone – poradnie i kuratoria zalecają opis zrozumiały dla rodziców, bez kodów.' })
    ]),
    group('Wygląd dokumentu', [
      row('Czcionka', select(['Times New Roman', 'Cambria', 'Calibri', 'Arial'].map((f) => ({ value: f, label: f })), T.font, (v) => save({ font: v }))),
      row('Rozmiar tekstu', select([10, 11, 12, 13].map((n) => ({ value: String(n), label: n + ' pt' })), String(T.fontSize), (v) => save({ fontSize: Number(v) }))),
      row('Interlinia', select([{ value: '1', label: 'Pojedyncza' }, { value: '1.15', label: '1,15' }, { value: '1.5', label: '1,5' }], String(T.lineSpacing), (v) => save({ lineSpacing: Number(v) }))),
      row('Marginesy', select([{ value: '2', label: '2 cm' }, { value: '2.5', label: '2,5 cm' }, { value: '3', label: '3 cm' }], String(T.marginCm), (v) => save({ marginCm: Number(v) }))),
      row('Tekst wyjustowany', toggle(T.justify, (v) => save({ justify: v }, true))),
      row('Wcięcie pierwszego wiersza akapitu', toggle(T.firstLineIndent, (v) => save({ firstLineIndent: v }, true)))
    ], 'Wzór dotyczy wszystkich dokumentów – także już zapisanych ocen, gdy wyeksportujesz je ponownie.'));
}

async function savePresets() { await saveSettings({ presets: state.settings.presets }, true); }
function settingsPresets() {
  const presets = state.settings.presets;
  const rows = presets.map((x) => row(h('span', null, h('b', null, x.name), x.fullName ? h('span', { class: 'muted' }, ' – ' + x.fullName) : null),
    h('button', { class: 'btn sm', onclick: () => editPreset(x) }, 'Edytuj'), { icon: 'home', color: 'var(--indigo)', hint: [`arkusz ${verShort(x.version)}`, x.institution ? x.institution.split('\n')[0] : 'nagłówek z zakładki Ogólne'].join(' · ') }));
  return h('div', null,
    group('Szkoły w ośrodku', rows.length ? rows : [row('Brak szkół', h('span'))], 'Szkołę wybierasz przy tworzeniu oceny. Ustawia wersję kwestionariusza, nagłówek dokumentu, sposób nazywania ucznia i dodatkowe rubryki.'),
    h('div', { class: 'group' }, h('button', { class: 'btn', onclick: () => { const x = { id: 's-' + newId(), name: 'Nowa szkoła', fullName: '', institution: '', city: '', signature: '', version: 'sp', refStyle: 'imie', place: 'w szkole', extraFields: [] }; presets.push(x); savePresets().then(() => { render(); editPreset(x); }); } }, iconEl('plus', 14), 'Dodaj szkołę')));
}
function editPreset(x) {
  const d = JSON.parse(JSON.stringify(x));
  const inp = (key, ph) => h('input', { class: 'input full', value: d[key] || '', placeholder: ph || '', oninput: (e) => { d[key] = e.target.value; } });
  const area = (key, rows, ph) => autoGrow(h('textarea', { class: 'input', rows, placeholder: ph || '', value: d[key] || '', oninput: (e) => { d[key] = e.target.value; } }));
  const body = h('div', null,
    h('div', { class: 'form-grid two' }, field('Skrót', inp('name', 'np. SPdP')), field('Pełna nazwa', inp('fullName'))),
    field('Nagłówek dokumentu (nazwa i adres szkoły, każda linia osobno)', area('institution', 3, 'Puste = dane ośrodka z zakładki Ogólne')),
    h('div', { class: 'form-grid two' },
      field('Wersja kwestionariusza', select(D.VERSIONS.map((v) => ({ value: v.id, label: `${v.short} – ${v.name}` })), d.version, (v) => { d.version = v; }, { style: 'width:100%' })),
      field('Miejscowość', inp('city', 'Puste = z zakładki Ogólne')),
      field('W opisach nazywaj ucznia', select(Object.entries(O.REF_STYLES).map(([value, v]) => ({ value, label: v.label })), d.refStyle, (v) => { d.refStyle = v; }, { style: 'width:100%' })),
      field('Dodatkowe rubryki danych ucznia (po przecinku)', h('input', { class: 'input full', value: (d.extraFields || []).join(', '), placeholder: 'np. Zawód', oninput: (e) => { d.extraFields = e.target.value.split(',').map((t) => t.trim()).filter(Boolean); } }))));
  const presets = state.settings.presets;
  sheet({
    title: `Szkoła: ${x.name}`, wide: true, body,
    actions: [
      { label: 'Usuń', kind: 'danger', onClick: async () => { state.settings.presets = presets.filter((y) => y.id !== x.id); await savePresets(); render(); } },
      { label: 'Anuluj' },
      { label: 'Zapisz', kind: 'primary', onClick: async () => { if (!String(d.name || '').trim()) { toast('Podaj skrót szkoły', 'error'); return false; } Object.assign(x, d); await savePresets(); toast('Zapisano', 'success', 1600); render(); } }
    ]
  });
}

function settingsPeople() {
  const people = state.people;
  const done = async (r) => { if (!r) return; state.people = await api.listPeople(); toast(`Zaimportowano: ${r.added} ${plural(r.added, 'nowy uczeń', 'nowych uczniów', 'nowych uczniów')}, zaktualizowano: ${r.updated}`, 'success', 5000); render(); };
  const pasteSheet = () => {
    const ta = h('textarea', { class: 'input', rows: 9, placeholder: 'Zaznacz tabelę z nagłówkami w Vulcanie, Excelu lub przeglądarce, skopiuj i wklej tutaj.' });
    sheet({ title: 'Wklej skopiowaną tabelę', subtitle: 'Pierwszy wiersz powinien zawierać nagłówki, np. Nazwisko, Imię, Data urodzenia, Oddział.', wide: true, body: ta,
      actions: [{ label: 'Anuluj' }, { label: 'Importuj', kind: 'primary', onClick: async () => { try { await done(await api.importPeopleText(ta.value)); } catch (e) { errToast(e); return false; } } }] });
    setTimeout(() => ta.focus(), 100);
  };
  return h('div', null,
    h('div', { class: 'group', style: { maxWidth: '900px' } }, h('h3', { class: 'group-title' }, 'Import danych uczniów'),
      h('div', { class: 'group-body', style: { padding: '14px' } },
        h('div', { class: 'note-box' }, iconEl('info', 16), h('div', null,
          h('b', null, 'Vulcan: '), 'wyeksportuj listę uczniów z modułu Sekretariat (Excel, CSV lub XML) i wczytaj plik poniżej albo wklej tabelę skopiowaną z ekranu. Aplikacja rozpoznaje kolumny po nagłówkach: nazwisko, imię, data urodzenia, PESEL, oddział/klasa, adres.')),
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
          isAndroid() ? null : h('button', { class: 'btn primary', onclick: (e) => busy(e.currentTarget, async () => { try { await done(await api.importPeopleFile()); } catch (er) { errToast(er); } }, 'Wczytuję…') }, iconEl('upload', 14), 'Wczytaj plik…'),
          h('button', { class: 'btn', onclick: pasteSheet }, iconEl('doc', 14), 'Wklej tabelę'),
          h('div', { class: 'spacer', style: { flex: 1 } }),
          people.length ? h('button', { class: 'btn danger', onclick: () => sheet({ title: 'Wyczyścić kartotekę?', body: h('p', null, `Z aplikacji zostaną usunięte dane ${people.length} ${plural(people.length, 'ucznia', 'uczniów', 'uczniów')}. Zapisane oceny pozostaną bez zmian.`), actions: [{ label: 'Anuluj' }, { label: 'Wyczyść', kind: 'danger', onClick: async () => { await api.clearPeople(); state.people = []; render(); } }] }) }, 'Wyczyść kartotekę') : null)),
      h('p', { class: 'group-footer' }, 'Dane z kartoteki są przechowywane wyłącznie na tym urządzeniu i nie są wysyłane do AI.')),
    people.length ? h('div', { class: 'card', style: { overflow: 'hidden', maxWidth: '900px' } }, h('table', { class: 'tbl list' },
      h('thead', null, h('tr', null, h('th', null, `Uczeń (${people.length})`), h('th', null, 'Klasa'), h('th', null, 'Data urodzenia'), h('th', null, ''))),
      h('tbody', null, people.slice(0, 300).map((p) => h('tr', null,
        h('td', null, h('b', null, `${p.lastName} ${p.firstName}`)), h('td', null, p.klass || '—'), h('td', null, fmtDate(p.birthDate)),
        h('td', { style: { textAlign: 'right' } }, h('button', { class: 'icon-btn', title: 'Usuń z kartoteki', onclick: async () => { await api.removePerson(p.id); state.people = await api.listPeople(); render(); }, html: icon('x', 13) }))))))) : null);
}

// Android: agent AI przez klucz API Claude (konta CLI i Ollama działają tylko na komputerze)
function settingsAiAndroid() {
  const ai = state.settings.ai;
  const key = h('input', { class: 'input full', type: 'password', placeholder: state.hasApiKey ? 'Klucz zapisany – wpisz nowy, aby zmienić' : 'sk-ant-…' });
  return h('div', null,
    group('Agent AI na telefonie', [
      row('Sposób pracy', segmented([{ value: 'none', label: 'Bez AI' }, { value: 'api', label: 'Klucz API Claude' }], ai.provider === 'api' ? 'api' : 'none', async (v) => { await api.setAiMode(v); await loadSettings(); render(); })),
      row('Klucz API', h('div', { style: { display: 'flex', gap: '8px', width: '100%' } }, key, h('button', { class: 'btn', onclick: async () => { state.hasApiKey = await api.setApiKey(key.value); toast(state.hasApiKey ? 'Zapisano klucz' : 'Usunięto klucz', 'success'); render(); } }, 'Zapisz')), { stack: true }),
      row('Model', textInput(ai.apiModel, (v) => saveSettings({ ai: { apiModel: v.trim() || 'claude-sonnet-5-5' } }), { placeholder: 'claude-sonnet-5-5' })),
      row('Test połączenia', h('button', { class: 'btn', onclick: (e) => busy(e.currentTarget, async () => { try { await api.testAi('api'); toast('Połączenie działa', 'success'); } catch (er) { errToast(er); } }, 'Sprawdzam…') }, 'Sprawdź'))
    ], 'Na Androidzie agent AI korzysta z klucza API Claude (rozliczanie za zużycie, console.anthropic.com). Konta ChatGPT, Gemini i Claude oraz model lokalny Ollama działają w wersji na komputer. Do AI trafia wyłącznie materiał oceny bez danych osobowych ucznia – sprawdza to strażnik prywatności.'));
}

init().catch((e) => { document.getElementById('content').textContent = 'Błąd uruchamiania: ' + e.message; console.error(e); });
