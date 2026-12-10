/* KSzOF-SOSW – liczenie profilu funkcjonowania i wyników oficjalnego KSzOF. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kszof-data.js'));
  else (root.KS = root.KS || {}).score = factory(root.KS.data);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  const round = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;

  // Średnia poziomu samodzielności (0–4) → kwalifikator ICF trudności (0–4)
  function qualifierOf(mean) {
    if (mean == null || Number.isNaN(mean)) return null;
    // progi zgodne z podręcznikiem: 3,50–4 → 0; 2,50–3,49 → 1; 1,50–2,49 → 2; 0,50–1,49 → 3; < 0,50 → 4
    if (mean >= 3.5) return 0;
    if (mean >= 2.5) return 1;
    if (mean >= 1.5) return 2;
    if (mean >= 0.5) return 3;
    return 4;
  }

  const qualifierLabel = (q) => (q == null ? '' : (D.QUALIFIERS.find((x) => x.value === q) || {}).label || '');

  // Najbliższy poziom skali (do doboru opisu z banku)
  function levelOf(mean) {
    if (mean == null || Number.isNaN(mean)) return null;
    return Math.max(0, Math.min(4, Math.round(mean)));
  }

  // answers: { itemId: 0..4 | 'N' }
  function areaProfile(versionId, answers) {
    const A = answers || {};
    return D.itemsFor(versionId).map((a) => {
      const vals = a.items.map((x) => A[x.id]).filter((v) => typeof v === 'number');
      const mean = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
      const q = qualifierOf(mean);
      return {
        id: a.id, no: a.no, name: a.name, icf: a.icf,
        total: a.items.length,
        answered: vals.length,
        na: a.items.filter((x) => A[x.id] === 'N').length,
        mean: mean == null ? null : round(mean),
        percent: mean == null ? null : Math.round((mean / 4) * 100),
        qualifier: q,
        qualifierLabel: qualifierLabel(q),
        strengths: a.items.filter((x) => A[x.id] === 4).map((x) => x.id),
        difficulties: a.items.filter((x) => typeof A[x.id] === 'number' && A[x.id] <= 1).map((x) => x.id)
      };
    });
  }

  function overall(profile) {
    const done = profile.filter((p) => p.mean != null);
    if (!done.length) return null;
    const mean = done.reduce((s, p) => s + p.mean, 0) / done.length;
    const sorted = [...done].sort((a, b) => b.mean - a.mean);
    return {
      mean: round(mean),
      percent: Math.round((mean / 4) * 100),
      qualifier: qualifierOf(mean),
      best: sorted.filter((p) => p.mean >= sorted[0].mean - 0.25).slice(0, 3).map((p) => p.id),
      weakest: [...sorted].reverse().filter((p) => p.mean <= sorted[sorted.length - 1].mean + 0.25 && p.mean < 3.5).slice(0, 3).map((p) => p.id)
    };
  }

  function completion(versionId, answers) {
    const items = D.itemsFor(versionId).flatMap((a) => a.items);
    const A = answers || {};
    const filled = items.filter((x) => A[x.id] !== undefined && A[x.id] !== null && A[x.id] !== '').length;
    return { filled, total: items.length };
  }

  // Oficjalny KSzOF: { version, respondent, sums: [9], sten, date }
  function officialResult(off) {
    if (!off || !off.version) return null;
    const v = D.OFFICIAL.versions.find((x) => x.id === off.version);
    if (!v) return null;
    const sums = (off.sums || []).map((x) => (x === '' || x == null ? null : Number(x)));
    const areas = D.OFFICIAL.areas.map((a, i) => {
      const n = v.counts[i];
      const raw = sums[i];
      const valid = raw != null && !Number.isNaN(raw) && raw >= n && raw <= n * 5;
      return { id: a.id, name: a.name, map: a.map, items: n, raw: valid ? raw : null, invalid: raw != null && !valid, mj: valid ? round(raw / n) : null, min: n, max: n * 5 };
    });
    const totalItems = v.counts.reduce((s, x) => s + x, 0);
    const complete = areas.every((a) => a.raw != null);
    const total = complete ? areas.reduce((s, a) => s + a.raw, 0) : null;
    const sten = off.sten === '' || off.sten == null ? null : Number(off.sten);
    const band = sten != null && sten >= 1 && sten <= 10 ? D.OFFICIAL.stenBands.find((b) => sten >= b.from && sten <= b.to) : null;
    const lowest = areas.filter((a) => a.mj != null).sort((a, b) => a.mj - b.mj).slice(0, 3);
    return { version: v, respondent: off.respondent || '', date: off.date || '', areas, totalItems, total, totalMin: totalItems, totalMax: totalItems * 5, mjTotal: total != null ? round(total / totalItems) : null, sten: band ? sten : null, band, lowest };
  }

  return { qualifierOf, qualifierLabel, levelOf, areaProfile, overall, completion, officialResult, round };
});
