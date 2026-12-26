'use strict';
/* Which country is meant: turns what was typed ("usa", "Holland", "de") into the name on the map, and picks a city and
   country out of a line such as "Berlin, Germany". The names and shapes are in world-shapes.js. */
(function () {
  const S = typeof module !== 'undefined' && module.exports ? require('./world-shapes.js') : window.WorldShapes;
  const key = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^the /, '');
  const ALSO = {
    US: ['usa', 'us', 'u s', 'u s a', 'united states of america', 'america'], GB: ['uk', 'u k', 'great britain', 'britain', 'england', 'scotland', 'wales', 'northern ireland'],
    AE: ['uae', 'u a e', 'emirates'], NL: ['holland'], CZ: ['czech republic'], TR: ['turkey', 'turkiye'], KR: ['korea', 'republic of korea', 's korea'],
    RU: ['russian federation'], CI: ['ivory coast'], CD: ['democratic republic of the congo', 'drc', 'congo kinshasa'], CG: ['republic of the congo', 'congo brazzaville'],
    MK: ['macedonia'], SZ: ['swaziland'], MM: ['burma'], CV: ['cabo verde'], VA: ['vatican', 'holy see'], IE: ['republic of ireland', 'eire'],
    CN: ['peoples republic of china', 'prc', 'mainland china'], HK: ['hong kong sar'], MO: ['macau'], TW: ['chinese taipei'], TL: ['east timor'], BA: ['bosnia'],
    DE: ['deutschland'], ES: ['espana'], AT: ['osterreich'], CH: ['schweiz', 'suisse'], SA: ['ksa'], NZ: ['aotearoa'], PS: ['palestinian territories'],
  };
  const codes = new Map();
  for (const c in S.countries) { codes.set(key(S.countries[c][0]), c); for (const n of ALSO[c] || []) codes.set(n, c); }

  const name = (code) => S.countries[code][0];
  /** Typed country -> its two-letter code, or ''. Codes themselves work too ("de"). */
  function find(v) {
    const k = key(v || '');
    return codes.get(k) || (/^[a-z]{2}$/.test(k) && Object.prototype.hasOwnProperty.call(S.countries, k.toUpperCase()) ? k.toUpperCase() : '');
  }
  /** The name on the map when it is known, otherwise what was typed. */
  const tidy = (v) => { const c = find(v); return c ? name(c) : v; };
  /** "Berlin, Germany (hybrid)" -> { city: 'Berlin', country: 'Germany', rest: 'hybrid' }, or null when no country is
      named. Leaves out what is also a US state: "Atlanta, Georgia", and "San Francisco, CA" is not in Canada. */
  function split(v) {
    const parts = String(v || '').split(/[,/()|·;]+|\s[-–]\s/).map((s) => s.trim()).filter(Boolean);
    const at = parts.findIndex((p) => codes.has(key(p)) && key(p) !== 'georgia');
    if (at < 0) return null;
    const how = /\b(remote|hybrid|on ?-?site|office|days?|home|wfh|anywhere)\b/i, cityAt = parts.findIndex((p, i) => i < at && !how.test(p));
    return { city: cityAt < 0 ? '' : parts[cityAt], country: tidy(parts[at]), rest: parts.filter((p, i) => i !== at && i !== cityAt).join(', ') };
  }
  const names = () => Object.keys(S.countries).map(name).sort((a, b) => a.localeCompare(b, 'en'));

  const api = { find, tidy, split, name, names };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.Places = api;
})();
