/* KSzOF-SOSW – model oceny ucznia, dobór opisów z kwestionariusza i budowa dokumentu (DOCX/PDF/podgląd). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./kszof-data.js'), require('./score.js'), require('./diagnostics.js'), require('./bank.js'));
  } else {
    const K = root.KS = root.KS || {};
    K.ocena = factory(K.data, K.score, K.diag, K.bank);
  }
})(typeof self !== 'undefined' ? self : this, function (D, S, G, B) {
  'use strict';

  const REF_STYLES = {
    imie: { label: 'Imię', m: (p) => p.firstName || 'Uczeń', k: (p) => p.firstName || 'Uczennica' },
    uczen: { label: 'uczeń / uczennica', m: () => 'uczeń', k: () => 'uczennica' },
    wychowanek: { label: 'wychowanek / wychowanka', m: () => 'wychowanek', k: () => 'wychowanka' },
    chlopiec: { label: 'chłopiec / dziewczyna', m: () => 'chłopiec', k: () => 'dziewczyna' }
  };

  const DOC_TYPES = [
    { id: 'ocena', label: 'Ocena opisowa funkcjonowania', title: 'OCENA OPISOWA FUNKCJONOWANIA UCZNIA', subtitle: 'Szkolna ocena funkcjonalna (KSzOF-SOSW)', hint: 'Pełny opis w 9 obszarach ICF z profilem, mocnymi stronami, barierami i zaleceniami.' },
    { id: 'opinia', label: 'Opinia o funkcjonowaniu dla poradni', title: 'OPINIA O FUNKCJONOWANIU UCZNIA', subtitle: 'sporządzona na podstawie § 7 rozporządzenia Ministra Edukacji z dnia 2 marca 2026 r. (Dz.U. 2026 poz. 428)', hint: 'Opinia szkoły dla zespołu orzekającego PPP: obserwacje, trudności, mocne strony, pomoc psychologiczno-pedagogiczna i jej efekty, obszary ICF.' },
    { id: 'wopfu', label: 'WOPFU – okresowa ocena', title: 'WIELOSPECJALISTYCZNA OCENA POZIOMU FUNKCJONOWANIA UCZNIA', subtitle: 'ocena okresowa – § 6 rozporządzenia MEN z dnia 9 sierpnia 2017 r. (Dz.U. 2020 poz. 1309 z późn. zm.)', hint: 'Potrzeby, mocne strony, przyczyny trudności i bariery, zakres wsparcia, ocena efektywności IPET.' }
  ];

  const PERIODS = ['śródroczna', 'roczna', 'okresowa (WOPFU)', 'na wniosek poradni', 'na wniosek rodzica', 'wstępna (nowy uczeń)'];

  const refName = (person) => { const p = person || {}; const st = REF_STYLES[p.refStyle] || REF_STYLES.imie; return (p.gender === 'k' ? st.k : st.m)(p); };
  const capitalizeSentences = (text) => String(text).replace(/(^\s*|[.!?…]\s+)(\p{Ll})/gu, (_m, pre, ch) => pre + ch.toLocaleUpperCase('pl'));

  function personalize(text, person) {
    const p = person || {};
    const female = p.gender === 'k';
    let out = String(text || '')
      .replace(/\[([^\[\]|]*)\|([^\[\]|]*)\]/g, (_m, m, k) => (female ? k : m))
      .replace(/\{osoba\}/gi, refName(p))
      .replace(/\{miejsce\}/gi, String(p.place || '').trim() || 'w szkole')
      .replace(/\{imi[eę]\}/gi, p.firstName || '')
      .replace(/\{nazwisko\}/gi, p.lastName || '');
    out = out.replace(/[ \t]{2,}/g, ' ').trim();
    return capitalizeSentences(out);
  }

  function fmtDate(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}.${m[2]}.${m[1]} r.` : ''; }
  const fullName = (person) => [person && person.firstName, person && person.lastName].filter(Boolean).join(' ').trim();

  function schoolYearOf(date) {
    const d = date ? new Date(date) : new Date();
    const y = d.getFullYear();
    return d.getMonth() >= 8 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
  }

  function emptyOcena(id, defaults = {}) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    return {
      id, createdAt: now.toISOString(), updatedAt: now.toISOString(), date,
      presetId: null,
      docType: defaults.docType || 'ocena',
      version: defaults.version || 'sp',
      person: { firstName: '', lastName: '', gender: 'm', birthDate: '', pesel: '', address: '', refStyle: defaults.refStyle || 'imie', place: '', extra: {} },
      school: { className: '', schoolYear: schoolYearOf(date), period: 'śródroczna', orzeczenieNo: '', orzeczenieDate: '', orzeczeniePpp: '', orzeczenieOkres: '' },
      diagnosis: G.emptyDiagnosis(),
      sources: ['obs', 'naucz', 'rodz', 'dok'],
      basisExtra: '',
      answers: {}, itemNotes: {},
      body: {}, bodyNote: '',
      env: {}, envNote: '',
      strengths: '', interests: '',
      official: { version: '', respondent: 'nauczyciel', sums: ['', '', '', '', '', '', '', '', ''], sten: '', date: '' },
      support: { level: null, note: '' },
      sections: {}, // idObszaru -> { items: { idPodobszaru: { variantId, text, auto } }, extra, composed, composedBy }
      needs: '', causes: '', ppHelp: '', effectiveness: '',
      summary: '', recommendations: '',
      team: '', notes: ''
    };
  }

  // Uzupełnia brakujące pola (oceny zapisane starszą wersją)
  function normalize(op) {
    const base = emptyOcena(op.id || 'x');
    for (const k of Object.keys(base)) if (op[k] === undefined) op[k] = base[k];
    op.person = { ...base.person, ...(op.person || {}) };
    op.school = { ...base.school, ...(op.school || {}) };
    op.diagnosis = { ...base.diagnosis, ...(op.diagnosis || {}) };
    op.official = { ...base.official, ...(op.official || {}) };
    if (!Array.isArray(op.official.sums) || op.official.sums.length !== 9) op.official.sums = base.official.sums;
    op.support = { ...base.support, ...(op.support || {}) };
    return op;
  }

  const versionOf = (op) => D.VERSIONS.find((v) => v.id === op.version) || D.VERSIONS[0];
  const docTypeOf = (op) => DOC_TYPES.find((d) => d.id === op.docType) || DOC_TYPES[0];
  const profileOf = (op) => S.areaProfile(op.version, op.answers);

  // ── bank opisów ──
  function variantMap(library) {
    const m = new Map();
    for (const c of library) for (const s of c.subs) for (const v of s.variants) m.set(v.id, v);
    return m;
  }

  // Po zmianie danych ucznia odświeża opisy wstawione z banku i nieedytowane ręcznie.
  function refreshAuto(op, library) {
    const variants = variantMap(library);
    for (const sec of Object.values(op.sections || {})) {
      for (const x of Object.values((sec && sec.items) || {})) {
        if (x && x.auto && x.variantId && variants.has(x.variantId)) x.text = personalize(variants.get(x.variantId).text, op.person);
      }
    }
    return op;
  }

  // Dobór opisów na podstawie kwestionariusza: średnia z pozycji powiązanych z podobszarem → poziom → wariant.
  // Nie nadpisuje opisów edytowanych ręcznie (auto=false), chyba że force.
  function autoPick(op, library, { force = false } = {}) {
    const A = op.answers || {};
    const versionItems = new Set(D.itemsFor(op.version).flatMap((a) => a.items.map((x) => x.id)));
    let changed = 0;
    for (const c of library) {
      for (const s of c.subs) {
        const vals = (s.items || []).filter((id) => versionItems.has(id)).map((id) => A[id]).filter((v) => typeof v === 'number');
        const leveled = s.variants.filter((v) => typeof v.level === 'number' && String(v.text || '').trim());
        if (!vals.length || !leveled.length) continue;
        const level = S.levelOf(vals.reduce((a, b) => a + b, 0) / vals.length);
        const variant = [...leveled].sort((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level) || a.level - b.level)[0];
        op.sections[c.id] = op.sections[c.id] || { items: {}, extra: '' };
        const sec = op.sections[c.id];
        sec.items = sec.items || {};
        const cur = sec.items[s.id];
        if (cur && !cur.auto && !force) continue;
        if (cur && cur.variantId === variant.id) continue;
        sec.items[s.id] = { variantId: variant.id, text: personalize(variant.text, op.person), auto: true, fromQuestionnaire: true };
        if (sec.composed && sec.composedBy !== 'manual') sec.composed = '';
        changed++;
      }
    }
    return changed;
  }

  function sectionTexts(op, category) {
    const sec = (op.sections || {})[category.id] || {};
    const items = sec.items || {};
    const parts = [];
    for (const s of category.subs) {
      const t = items[s.id] && String(items[s.id].text || '').trim();
      if (t) parts.push({ subId: s.id, subName: s.name, text: t });
    }
    return { parts, extra: String(sec.extra || '').trim(), composed: String(sec.composed || '').trim() };
  }

  // Kolejne zdania zaczynające się od imienia (określenia) ucznia po zdaniu o tym samym podmiocie
  // dostają podmiot domyślny: „Zofia czyta… Zofia pisze…” → „Zofia czyta… Pisze…”.
  function dropRepeatedSubject(text, person) {
    const name = refName(person);
    if (!name) return text;
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const starts = new RegExp('^' + esc + '\\s+(\\p{Ll})', 'u');
    const startsCap = new RegExp('^' + esc.charAt(0).toLocaleUpperCase('pl') + esc.slice(1) + '\\s+(\\p{Ll})', 'u');
    const sentences = String(text).split(/(?<=[.!?])\s+/);
    let prev = false;
    return sentences.map((s) => {
      const m = starts.exec(s) || startsCap.exec(s);
      const out = m && prev ? m[1].toLocaleUpperCase('pl') + s.slice(m[0].length) : s;
      prev = !!m;
      return out;
    }).join(' ');
  }

  // Tekst obszaru w dokumencie: wersja zredagowana (AI lub ręczna) albo opisy z banku + uzupełnienie.
  function areaText(op, category) {
    const { parts, extra, composed } = sectionTexts(op, category);
    if (composed) return composed;
    return dropRepeatedSubject([...parts.map((x) => x.text), extra].filter(Boolean).join(' '), op.person);
  }

  function progress(op, library) {
    const q = S.completion(op.version, op.answers);
    const areas = library.filter((c) => areaText(op, c)).length;
    return { filled: q.filled, total: q.total, areas, areasTotal: library.length };
  }

  // ── teksty bez AI ──
  const areaName = (id) => (D.AREAS.find((a) => a.id === id) || {}).name || id;
  const lowerFirst = (s) => s.charAt(0).toLocaleLowerCase('pl') + s.slice(1);
  const listPl = (arr) => (arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' oraz ' + arr[arr.length - 1]);

  function autoSummary(op) {
    const prof = profileOf(op);
    const ov = S.overall(prof);
    if (!ov) return '';
    const p = op.person || {};
    const f = (m, k) => (p.gender === 'k' ? k : m);
    const who = refName(p);
    const out = [];
    const best = ov.best.map((id) => lowerFirst(areaName(id)));
    const weak = ov.weakest.filter((id) => !ov.best.includes(id)).map((id) => lowerFirst(areaName(id)));
    out.push(`Na podstawie obserwacji i oceny w kwestionariuszu KSzOF-SOSW ogólny poziom samodzielności ${f('ucznia', 'uczennicy')} wynosi ${ov.percent}% (średnio ${String(ov.mean).replace('.', ',')} w skali 0–4), co odpowiada kategorii: ${S.qualifierLabel(ov.qualifier)}.`);
    if (best.length) out.push(`Najwyższy poziom samodzielności ${who} osiąga w obszarach: ${listPl(best)}.`);
    if (weak.length) out.push(`Największego wsparcia wymaga w obszarach: ${listPl(weak)}.`);
    const strong = String(op.strengths || '').trim();
    if (strong) out.push(`Mocną stroną ${f('ucznia', 'uczennicy')} jest: ${lowerFirst(strong.replace(/\.$/, ''))}.`);
    const lvl = D.SUPPORT.find((s) => s.value === (op.support && op.support.level));
    if (lvl) out.push(`Zespół rekomenduje ${lvl.label.toLocaleLowerCase('pl')} (${lvl.text}).`);
    return capitalizeSentences(out.join(' '));
  }

  function autoRecommendations(op, recs) {
    const R = recs || B.RECOMMENDATIONS;
    const prof = profileOf(op).filter((a) => a.mean != null && a.mean < 3).sort((a, b) => a.mean - b.mean);
    const out = [];
    for (const a of prof) for (const r of (R[a.id] || []).slice(0, a.mean < 2 ? 2 : 1)) if (out.length < 7) out.push(r);
    for (const r of B.GENERAL_RECOMMENDATIONS) out.push(r);
    return out.map((x) => '– ' + x).join('\n');
  }

  // Bariery i ułatwienia środowiskowe jako zdania
  function envLists(op) {
    const E = op.env || {};
    const lab = (v) => (D.ENV_SCALE.find((x) => x.value === v) || {}).label || '';
    const barriers = D.ENV.filter((e) => typeof E[e.id] === 'number' && E[e.id] < 0).map((e) => `${e.name} – ${lab(E[e.id])}`);
    const facilitators = D.ENV.filter((e) => typeof E[e.id] === 'number' && E[e.id] > 0).map((e) => `${e.name} – ${lab(E[e.id])}`);
    return { barriers, facilitators };
  }

  function bodyList(op) {
    const Bd = op.body || {};
    return D.BODY.filter((b) => typeof Bd[b.id] === 'number' && Bd[b.id] > 0).map((b) => `${b.name} (${b.icf}) – ${(D.BODY_SCALE.find((x) => x.value === Bd[b.id]) || {}).label}`);
  }

  // ── model dokumentu ──
  const lines = (text) => String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const presetOf = (op, settings) => ((settings && settings.presets) || []).find((x) => x.id === op.presetId) || null;

  function buildModel(op, library, settings) {
    op = normalize(op);
    const preset = presetOf(op, settings);
    const pick = (a, b) => (String(a || '').trim() ? a : b);
    const T = { ...settings.template };
    const P = { ...settings.profile };
    if (preset) { T.header = pick(preset.institution, T.header); P.city = pick(preset.city, P.city); }
    const dt = docTypeOf(op);
    const ver = versionOf(op);
    const person = op.person || {};
    const blocks = [];
    const just = T.justify ? 'both' : 'left';
    const p = (text, o = {}) => blocks.push({ kind: 'p', align: 'left', runs: [{ text }], ...o });
    const field = (label, value) => { if (String(value || '').trim()) blocks.push({ kind: 'field', align: 'left', runs: [{ text: label + ': ' }, { text: String(value), bold: true }] }); };
    let n = 0;
    const heading = (text) => { n++; blocks.push({ kind: 'heading', align: 'left', runs: [{ text: (T.numberSections !== false ? `${n}. ` : '') + text, bold: true }] }); };
    const subheading = (text) => blocks.push({ kind: 'subheading', align: 'left', runs: [{ text, bold: true, italic: true }] });
    const body = (text) => { for (const l of lines(text)) blocks.push({ kind: 'body', align: just, runs: [{ text: l }] }); };
    const bullets = (arr) => arr.forEach((t) => blocks.push({ kind: 'bullet', align: just, runs: [{ text: t }] }));
    const bulletText = (text) => {
      for (const l of lines(text)) {
        const m = /^[-–•*]\s*(.*)$/.exec(l);
        blocks.push({ kind: m ? 'bullet' : 'body', align: just, runs: [{ text: m ? m[1] : l }] });
      }
    };

    const place = [P.city, op.date ? (P.city ? 'dnia ' : '') + fmtDate(op.date) : ''].filter(Boolean).join(', ');
    if (place) p(place, { align: 'right', kind: 'meta' });
    const header = lines(T.header || P.institution);
    header.forEach((l, i) => p(l, { kind: 'meta', spaceAfter: i === header.length - 1 ? 16 : 0 }));

    blocks.push({ kind: 'title', align: 'center', runs: [{ text: dt.title, bold: true }] });
    const sub = [dt.subtitle, op.school.period ? `ocena ${op.school.period}` : '', op.school.schoolYear ? `rok szkolny ${op.school.schoolYear}` : ''].filter(Boolean).join(' · ');
    blocks.push({ kind: 'subtitle', align: 'center', runs: [{ text: sub, italic: true }] });

    field('Imię i nazwisko', fullName(person));
    field('Data urodzenia', fmtDate(person.birthDate));
    field('PESEL', person.pesel);
    field('Klasa / oddział', op.school.className);
    field('Typ szkoły', ver.name);
    for (const label of (preset && preset.extraFields) || []) field(label, String((person.extra || {})[label] || '').trim());
    const orz = [op.school.orzeczenieNo ? `nr ${op.school.orzeczenieNo}` : '', op.school.orzeczenieDate ? `z dnia ${fmtDate(op.school.orzeczenieDate)}` : '', op.school.orzeczeniePpp ? `wydane przez ${op.school.orzeczeniePpp}` : '', op.school.orzeczenieOkres ? `na okres: ${op.school.orzeczenieOkres}` : ''].filter(Boolean).join(', ');
    field('Orzeczenie o potrzebie kształcenia specjalnego', orz);
    const Dg = op.diagnosis || {};
    for (const kind of ['orzeczenie', 'dodatkowe', 'funkcjonalne']) field(G.DIAGNOSTICS[kind].label, G.diagText(kind, Dg[kind], Dg[kind + 'Other']));
    if (String(Dg.note || '').trim()) body(Dg.note);

    const prof = profileOf(op);
    const hasProfile = prof.some((a) => a.mean != null);
    const profileTable = () => {
      if (!hasProfile) return;
      const rows = [['Obszar (ICF)', 'Ocenione pozycje', 'Średnia (0–4)', 'Samodzielność', 'Poziom trudności (kwalifikator ICF)']];
      for (const a of prof) rows.push([`${a.no}. ${a.name}${T.icfCodes ? ` (${a.icf})` : ''}`, `${a.answered}/${a.total}`, a.mean == null ? '—' : String(a.mean).replace('.', ','), a.percent == null ? '—' : a.percent + '%', a.qualifier == null ? '—' : `${a.qualifier} – ${a.qualifierLabel}`]);
      const ov = S.overall(prof);
      if (ov) rows.push(['Ogółem', '', String(ov.mean).replace('.', ','), ov.percent + '%', `${ov.qualifier} – ${S.qualifierLabel(ov.qualifier)}`]);
      blocks.push({ kind: 'table', widths: [38, 11, 11, 17, 23], header: true, lastBold: !!ov, rows });
      blocks.push({ kind: 'note', align: 'left', runs: [{ text: 'Skala samodzielności: 4 – samodzielnie, 3 – z niewielkim wsparciem, 2 – z częściowym wsparciem, 1 – ze stałym wsparciem, 0 – nie wykonuje. Narzędzie kryterialne, bez norm – wynik opisuje aktualne funkcjonowanie ucznia w środowisku szkolnym i wymaga interpretacji jakościowej.', italic: true }] });
    };
    const sourcesText = () => {
      const src = D.SOURCES.filter((s) => (op.sources || []).includes(s.id)).map((s) => s.text);
      bullets(src);
      if (String(op.basisExtra || '').trim()) body(op.basisExtra);
    };
    const areas = () => {
      for (const c of library) {
        const t = areaText(op, c);
        if (!t) continue;
        const a = D.AREAS.find((x) => x.id === c.id);
        subheading(`${a ? a.no + '. ' : ''}${c.name}${a && T.icfCodes ? ` (${a.icf})` : ''}`);
        body(t);
      }
    };
    // Opinia dla poradni: 7 obszarów z § 7 ust. 7 pkt 1 lit. b (a–g); obszary własne bez odpowiednika (np. obszary dodane do banku) na końcu
    const officialAreas = () => {
      const used = new Set();
      for (const oa of D.OFFICIAL_AREAS) {
        subheading(`${oa.id}) ${oa.name}`);
        const texts = oa.areas.map((id) => library.find((c) => c.id === id)).filter(Boolean).map((c) => { used.add(c.id); return areaText(op, c); }).filter(Boolean);
        if (texts.length) texts.forEach(body);
        else blocks.push({ kind: 'note', align: 'left', runs: [{ text: 'Brak informacji – obszar wymaga uzupełnienia na podstawie obserwacji.', italic: true }] });
      }
      for (const c of library) {
        if (used.has(c.id) || D.PROGRAM_AREA.areas.includes(c.id)) continue;
        const t = areaText(op, c);
        if (t) { subheading(c.name); body(t); }
      }
    };
    const bodySignals = () => {
      const bl = bodyList(op);
      if (!bl.length && !String(op.bodyNote || '').trim()) return false;
      heading('Funkcje ciała – sygnały obserwowane w szkole');
      bullets(bl);
      if (String(op.bodyNote || '').trim()) body(op.bodyNote);
      blocks.push({ kind: 'note', align: 'left', runs: [{ text: 'Opis dotyczy zachowań obserwowanych w szkole i nie stanowi diagnozy – ocena funkcji ciała należy do specjalistów.', italic: true }] });
      return true;
    };
    const environment = (title) => {
      const { barriers, facilitators } = envLists(op);
      if (!barriers.length && !facilitators.length && !String(op.envNote || '').trim()) return;
      heading(title || 'Czynniki środowiskowe – bariery i ułatwienia');
      if (facilitators.length) { subheading('Ułatwienia'); bullets(facilitators); }
      if (barriers.length) { subheading('Bariery'); bullets(barriers); }
      if (String(op.envNote || '').trim()) body(op.envNote);
    };
    const strengths = (title) => {
      if (!String(op.strengths || '').trim() && !String(op.interests || '').trim()) return;
      heading(title || 'Mocne strony, zainteresowania i uzdolnienia');
      if (String(op.strengths || '').trim()) body(op.strengths);
      if (String(op.interests || '').trim()) body(op.interests);
    };
    const official = () => {
      const r = S.officialResult(op.official);
      if (!r || !r.areas.some((a) => a.raw != null)) return;
      heading('Wyniki Kwestionariusza Szkolnej Oceny Funkcjonalnej (KSzOF)');
      body(`Wersja: ${r.version.label}; osoba wypełniająca: ${r.respondent || '—'}${r.date ? `; data: ${fmtDate(r.date)}` : ''}.`);
      const rows = [['Obszar', 'Liczba pozycji', 'Wynik surowy', 'Średnia jednostkowa (Mj)']];
      for (const a of r.areas) rows.push([a.name, String(a.items), a.raw == null ? '—' : String(a.raw), a.mj == null ? '—' : String(a.mj).replace('.', ',')]);
      if (r.total != null) rows.push(['Wynik ogólny', String(r.totalItems), String(r.total), String(r.mjTotal).replace('.', ',')]);
      blocks.push({ kind: 'table', widths: [52, 14, 14, 20], header: true, lastBold: r.total != null, rows });
      if (r.band) body(`Wynik ogólny w normach stenowych: ${r.sten} sten – ${r.band.text}.`);
      blocks.push({ kind: 'note', align: 'left', runs: [{ text: 'Wyższy wynik oznacza mniejsze trudności. Normy stenowe dotyczą wyniku ogólnego i pochodzą z podręcznika narzędzia (Gajdzica i in., 2024). Normy KSzOF nie obejmują uczniów z niepełnosprawnością intelektualną w stopniu umiarkowanym lub znacznym – w ich przypadku wyniki interpretuje się wyłącznie jakościowo.', italic: true }] });
    };
    const supportLevel = () => {
      const lvl = D.SUPPORT.find((s) => s.value === (op.support && op.support.level));
      if (!lvl && !String((op.support || {}).note || '').trim()) return;
      heading('Rekomendowany poziom wsparcia');
      if (lvl) body(`${lvl.label}: ${lvl.text}.`);
      if (String(op.support.note || '').trim()) body(op.support.note);
    };
    const textSection = (title, text, asBullets) => { if (!String(text || '').trim()) return; heading(title); if (asBullets) bulletText(text); else body(text); };

    if (op.docType === 'opinia') {
      heading('Wyniki obserwacji i działań diagnostycznych');
      sourcesText();
      profileTable();
      heading('Funkcjonowanie ucznia w obszarach aktywności i uczestniczenia (ICF)');
      officialAreas();
      strengths('Mocne strony, predyspozycje i uzdolnienia');
      {
        const prog = D.PROGRAM_AREA.areas.map((id) => library.find((c) => c.id === id)).filter(Boolean).map((c) => areaText(op, c)).filter(Boolean);
        if (prog.length || String(op.causes || '').trim()) {
          heading(D.PROGRAM_AREA.name);
          prog.forEach(body);
          if (String(op.causes || '').trim()) body(op.causes);
        }
      }
      environment('Bariery i ułatwienia w środowisku nauczania');
      bodySignals();
      textSection('Działania nauczycieli i specjalistów; formy, zakres i okres udzielanej pomocy psychologiczno-pedagogicznej oraz jej efekty', op.ppHelp);
      official();
      textSection('Wnioski', op.summary);
      textSection('Zalecenia do dalszej pracy', op.recommendations, true);
      if ((op.diagnosis.orzeczenie || []).length) blocks.push({ kind: 'note', align: 'left', runs: [{ text: 'Załącznik: aktualna wielospecjalistyczna ocena poziomu funkcjonowania ucznia (§ 7 ust. 6 rozporządzenia).', italic: true }] });
    } else if (op.docType === 'wopfu') {
      textSection('Indywidualne potrzeby rozwojowe i edukacyjne', op.needs);
      strengths('Mocne strony, predyspozycje, zainteresowania i uzdolnienia');
      heading('Poziom funkcjonowania ucznia');
      sourcesText();
      profileTable();
      areas();
      bodySignals();
      textSection('Przyczyny niepowodzeń edukacyjnych lub trudności w funkcjonowaniu', op.causes);
      environment('Bariery i ograniczenia utrudniające funkcjonowanie i uczestnictwo w życiu szkoły oraz czynniki ułatwiające');
      official();
      supportLevel();
      textSection('Zakres i charakter wsparcia ze strony nauczycieli, specjalistów lub pomocy nauczyciela', op.ppHelp);
      textSection('Ocena efektywności pomocy udzielanej uczniowi i realizacji IPET', op.effectiveness);
      textSection('Wnioski', op.summary);
      textSection('Zalecenia do indywidualnego programu edukacyjno-terapeutycznego', op.recommendations, true);
    } else {
      heading('Źródła informacji');
      sourcesText();
      if (hasProfile) { heading('Profil funkcjonowania'); profileTable(); }
      heading('Opis funkcjonowania w obszarach aktywności i uczestniczenia (ICF)');
      areas();
      bodySignals();
      environment();
      strengths();
      textSection('Przyczyny trudności', op.causes);
      official();
      textSection('Podsumowanie', op.summary);
      supportLevel();
      textSection('Zalecenia i wnioski do dalszej pracy (IPET)', op.recommendations, true);
    }

    const team = lines(op.team);
    const sign = team.length ? team : lines(T.signature || [P.name, P.title].filter(Boolean).join('\n'));
    if (team.length) {
      blocks.push({ kind: 'heading', align: 'left', runs: [{ text: 'Zespół nauczycieli i specjalistów', bold: true }] });
      team.forEach((l) => blocks.push({ kind: 'teamrow', align: 'left', runs: [{ text: l }, { text: '\t……………………………' }] }));
    } else {
      blocks.push({ kind: 'sign', align: 'center', runs: [{ text: '…………………………………………' }], first: true });
      if (sign.length) sign.forEach((l) => blocks.push({ kind: 'sign', align: 'center', runs: [{ text: l }] }));
      else blocks.push({ kind: 'sign', align: 'center', runs: [{ text: '(podpis)' }] });
    }
    if (String(T.footnote || '').trim()) lines(T.footnote).forEach((l, i) => blocks.push({ kind: 'footnote', align: 'left', runs: [{ text: l, italic: true }], first: i === 0 }));

    return { blocks, format: { font: T.font, size: Number(T.fontSize) || 12, lineSpacing: Number(T.lineSpacing) || 1.5, marginCm: Number(T.marginCm) || 2.5, indent: !!T.firstLineIndent } };
  }

  function fileBase(op) {
    const name = fullName(op.person) || 'bez nazwiska';
    const dt = docTypeOf(op);
    const short = { ocena: 'Ocena opisowa', opinia: 'Opinia o funkcjonowaniu', wopfu: 'WOPFU' }[dt.id] || 'Ocena';
    return `${short} - ${name} - ${op.date || ''}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // ── materiał dla AI (bez danych osobowych; anonimizacja tekstów w prompts.js) ──
  function aiMaterial(op, library) {
    op = normalize(op);
    const prof = profileOf(op);
    const items = D.itemsFor(op.version);
    const A = op.answers || {};
    const scaleLabel = (v) => (D.SCALE.find((s) => s.value === v) || {}).label;
    const lab = (v) => (D.ENV_SCALE.find((x) => x.value === v) || {}).label;
    return {
      rodzajDokumentu: docTypeOf(op).label,
      typSzkoly: versionOf(op).name,
      okres: op.school.period || '',
      kategorieDiagnostyczne: ['orzeczenie', 'dodatkowe', 'funkcjonalne'].map((k) => G.diagText(k, op.diagnosis[k], op.diagnosis[k + 'Other'])).filter(Boolean),
      zrodlaInformacji: D.SOURCES.filter((s) => (op.sources || []).includes(s.id)).map((s) => s.text),
      obszary: library.map((c) => {
        const a = prof.find((x) => x.id === c.id) || {};
        const area = items.find((x) => x.id === c.id) || { items: [] };
        const { parts, extra } = sectionTexts(op, c);
        return {
          id: c.id,
          nazwa: c.name,
          sredniaSamodzielnosci: a.mean,
          poziomTrudnosci: a.qualifierLabel || '',
          mocneStrony: area.items.filter((x) => A[x.id] === 4).map((x) => x.text),
          trudnosci: area.items.filter((x) => typeof A[x.id] === 'number' && A[x.id] <= 1).map((x) => `${x.text} (${scaleLabel(A[x.id])})`),
          uwagiDoPozycji: area.items.filter((x) => String((op.itemNotes || {})[x.id] || '').trim()).map((x) => `${x.text} – ${op.itemNotes[x.id]}`),
          wybraneOpisy: parts.map((x) => x.text),
          uzupelnienie: extra
        };
      }),
      funkcjeCiala: bodyList(op),
      barieryIUlatwienia: D.ENV.filter((e) => typeof (op.env || {})[e.id] === 'number' && op.env[e.id] !== 0).map((e) => `${e.name}: ${lab(op.env[e.id])}`),
      uwagiSrodowisko: op.envNote || '',
      mocneStrony: op.strengths || '',
      zainteresowania: op.interests || '',
      poziomWsparcia: (D.SUPPORT.find((s) => s.value === op.support.level) || {}).label || '',
      pomocPP: op.ppHelp || '',
      efektywnoscIPET: op.effectiveness || '',
      notatki: op.notes || '',
      kszof: (() => { const r = S.officialResult(op.official); return r && r.areas.some((a) => a.raw != null) ? { wersja: r.version.label, wypelnial: r.respondent, srednieMj: r.areas.map((a) => `${a.name}: ${a.mj == null ? '—' : a.mj}`), sten: r.sten, interpretacja: r.band ? r.band.label : '' } : null; })()
    };
  }

  return {
    REF_STYLES, DOC_TYPES, PERIODS, refName, personalize, capitalizeSentences, fmtDate, fullName, schoolYearOf,
    emptyOcena, normalize, versionOf, docTypeOf, profileOf, refreshAuto, autoPick, sectionTexts, areaText, progress,
    autoSummary, autoRecommendations, dropRepeatedSubject, envLists, bodyList, presetOf, buildModel, fileBase, aiMaterial
  };
});
