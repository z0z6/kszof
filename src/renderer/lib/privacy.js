/* KSzOF-SOSW – prywatność: pseudonimizacja danych ucznia przed wysyłką do AI i strażnik wycieków.
 * Do modelu nie trafiają imię, nazwisko (także odmienione), PESEL, data urodzenia ani adres.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.KS = root.KS || {}).privacy = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TOKENS = { osoba: '«OSOBA»', first: '«IMIĘ»', last: '«NAZWISKO»' };

  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // Wzorzec imienia lub nazwiska z typowymi polskimi końcówkami odmiany
  // (Kowalski → Kowalskiego, Kowalskiemu…; Anna → Anny, Annie, Annę…; Jan → Jana, Janem…).
  function namePattern(value) {
    const v = String(value || '').trim();
    if (v.length < 2) return null;
    let stem = v;
    let suffixes = 'a|y|i|ie|e|ę|ą|o|u|owi|em|iem|ów|owie|owa|owej|ową|owa';
    if (/(sk|ck|dzk)i$/i.test(v)) { stem = v.slice(0, -1); suffixes = 'i|iego|iemu|im|a|iej|ą'; }
    else if (/(sk|ck|dzk)a$/i.test(v)) { stem = v.slice(0, -1); suffixes = 'a|iej|ą|i|iego|iemu|im'; }
    else if (/a$/i.test(v) && v.length > 3) { stem = v.slice(0, -1); suffixes = 'a|y|i|ie|ę|ą|o|u|ach|om'; }
    const body = stem === v ? `${escRe(v)}(?:${suffixes})?` : `${escRe(stem)}(?:${suffixes})`;
    return new RegExp(`(?<![\\p{L}])${body}(?![\\p{L}])`, 'gu');
  }

  // Zamienia dane osobowe na znaczniki; zwraca funkcję odwracającą.
  function anonymizer(person, refName) {
    const pairs = [];
    const ref = String(refName || '').trim();
    const first = String((person && person.firstName) || '').trim();
    const last = String((person && person.lastName) || '').trim();
    if (first.length >= 2 && ref.includes(first)) pairs.push([ref, TOKENS.osoba, new RegExp(`(?<![\\p{L}])${escRe(ref)}(?![\\p{L}])`, 'giu')]);
    if (last.length >= 2) pairs.push([last, TOKENS.last, namePattern(last)]);
    if (first.length >= 2) pairs.push([first, TOKENS.first, namePattern(first)]);
    // Każda odmieniona forma dostaje własny znacznik (np. «IMIĘ-2» = „Jana”), żeby po odpowiedzi
    // wróciła dokładnie ta sama forma – bez psucia odmiany.
    const forms = new Map(); // token -> forma
    const hide = (text) => {
      let out = String(text || '');
      for (const [value, token, rx] of pairs) {
        out = out.replace(rx, (m) => {
          if (m === value || token === TOKENS.osoba) { forms.set(token, value); return token; }
          for (const [t, f] of forms) if (f === m) return t;
          let n = 2;
          while (forms.has(token.replace('»', `-${n}»`))) n++;
          const t = token.replace('»', `-${n}»`);
          forms.set(t, m);
          return t;
        });
      }
      return out;
    };
    const show = (text) => {
      let out = String(text || '');
      const all = [...forms.entries(), ...pairs.map(([value, token]) => [token, value])]
        .sort((a, b) => b[0].length - a[0].length);
      for (const [token, value] of all) out = out.split(token).join(value);
      // model mógł pominąć cudzysłowy ostrokątne
      return out.replace(/«|»/g, '');
    };
    return { hide, show };
  }

  // Strażnik prywatności: zwraca listę danych osobowych, które zostały w tekście
  // (imię, nazwisko – także odmienione, PESEL, data urodzenia, adres). Pusta lista = można wysłać.
  function findLeaks(text, person) {
    const t = String(text || '');
    const leaks = [];
    const P = person || {};
    for (const [label, v] of [['imię', P.firstName], ['nazwisko', P.lastName]]) {
      const rx = namePattern(v);
      if (rx && rx.test(t)) leaks.push(label);
    }
    if (/(?<!\d)\d{11}(?!\d)/.test(t) || (P.pesel && t.includes(String(P.pesel)))) leaks.push('PESEL');
    const bd = String(P.birthDate || '');
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bd);
    if (bd && (t.includes(bd) || (m && (t.includes(`${m[3]}.${m[2]}.${m[1]}`) || t.includes(`${+m[3]}.${m[2]}.${m[1]}`))))) leaks.push('data urodzenia');
    const addr = String(P.address || '').trim();
    if (addr.length >= 6 && t.toLowerCase().includes(addr.toLowerCase())) leaks.push('adres');
    const street = (addr.match(/^((?:ul\.|al\.|os\.|pl\.)?\s*[\p{L}.\- ]{3,}?\s+\d+[a-z]?)/iu) || [])[1];
    if (street && street.length >= 6 && t.toLowerCase().includes(street.toLowerCase().trim())) leaks.push('adres');
    return [...new Set(leaks)];
  }

  function extractJson(text) {
    if (!text) throw new Error('Pusta odpowiedź modelu.');
    const blocks = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1]);
    const tries = [...blocks.reverse(), text];
    for (const t of tries) {
      try { return JSON.parse(t.trim()); } catch (_) { /* dalej */ }
      const starts = [t.indexOf('{'), t.indexOf('[')].filter((x) => x >= 0);
      if (!starts.length) continue;
      const s = Math.min(...starts);
      const closer = t[s] === '{' ? '}' : ']';
      const e = t.lastIndexOf(closer);
      if (e > s) {
        try { return JSON.parse(t.slice(s, e + 1)); } catch (_) { /* dalej */ }
      }
    }
    throw new Error('Nie udało się odczytać odpowiedzi modelu jako JSON.');
  }

  return { anonymizer, findLeaks, namePattern, extractJson, TOKENS };
});
