/*
 * jyotish.js — builds a complete Vedic chart from astronomical data:
 * rashi (D1), navamsa (D9), dashamsa (D10), nakshatra & pada, Vimshottari dasha,
 * KP cusps / star-lord / sub-lord / significators, panchang, yogas, Lal Kitab houses.
 */
(function (root) {
  'use strict';
  const Astro = root.Astro || (typeof require !== 'undefined' ? require('./astro.js') : null);
  const norm = Astro.norm;

  const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const RASHI = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
  const SIGN_LORD = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
  const NAKSHATRAS = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha',
    'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha',
    'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
  const DASHA_SEQ = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
  const DASHA_YEARS = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
  const HINDI = { Sun: 'Surya', Moon: 'Chandra', Mars: 'Mangal', Mercury: 'Budh', Jupiter: 'Guru', Venus: 'Shukra', Saturn: 'Shani', Rahu: 'Rahu', Ketu: 'Ketu' };
  const ABBR = { Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa', Rahu: 'Ra', Ketu: 'Ke' };
  const NAK_SPAN = 40 / 3;
  const YEAR_DAYS = 365.2425;

  const EXALT = { Sun: [0, 10], Moon: [1, 3], Mars: [9, 28], Mercury: [5, 15], Jupiter: [3, 5], Venus: [11, 27], Saturn: [6, 20], Rahu: [1, 20], Ketu: [7, 20] };
  const OWN = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10], Rahu: [10], Ketu: [7] };
  const MOOLA = { Sun: [4, 0, 20], Moon: [1, 4, 30], Mars: [0, 0, 12], Mercury: [5, 16, 20], Jupiter: [8, 0, 10], Venus: [6, 0, 15], Saturn: [10, 0, 20] };
  const FRIENDS = {
    Sun: { f: ['Moon', 'Mars', 'Jupiter'], n: ['Mercury'], e: ['Venus', 'Saturn', 'Rahu', 'Ketu'] },
    Moon: { f: ['Sun', 'Mercury'], n: ['Mars', 'Jupiter', 'Venus', 'Saturn'], e: ['Rahu', 'Ketu'] },
    Mars: { f: ['Sun', 'Moon', 'Jupiter'], n: ['Venus', 'Saturn'], e: ['Mercury', 'Rahu'] },
    Mercury: { f: ['Sun', 'Venus', 'Rahu'], n: ['Mars', 'Jupiter', 'Saturn'], e: ['Moon'] },
    Jupiter: { f: ['Sun', 'Moon', 'Mars'], n: ['Saturn'], e: ['Mercury', 'Venus', 'Rahu'] },
    Venus: { f: ['Mercury', 'Saturn', 'Rahu'], n: ['Mars', 'Jupiter'], e: ['Sun', 'Moon'] },
    Saturn: { f: ['Mercury', 'Venus', 'Rahu'], n: ['Jupiter'], e: ['Sun', 'Moon', 'Mars'] },
    Rahu: { f: ['Mercury', 'Venus', 'Saturn'], n: ['Jupiter'], e: ['Sun', 'Moon', 'Mars'] },
    Ketu: { f: ['Mars', 'Jupiter'], n: ['Mercury', 'Venus', 'Saturn'], e: ['Sun', 'Moon'] }
  };
  const COMBUST = { Moon: 12, Mars: 17, Mercury: 14, Jupiter: 11, Venus: 10, Saturn: 15 };
  // Special Vedic aspects (houses counted from the planet, 7th for everyone)
  const ASPECTS = { Mars: [4, 7, 8], Jupiter: [5, 7, 9], Saturn: [3, 7, 10], Rahu: [5, 7, 9], Ketu: [5, 7, 9] };
  const NATURAL_BENEFIC = { Jupiter: 1, Venus: 1, Mercury: 0.5, Moon: 0.5 };
  const NATURAL_MALEFIC = { Saturn: 1, Mars: 1, Rahu: 1, Ketu: 0.8, Sun: 0.5 };

  const TITHIS = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi'];
  const YOGAS = ['Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti'];
  const KARANA_MOV = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garaja', 'Vanija', 'Vishti'];
  const VARA = ['Ravivar (Sunday)', 'Somvar (Monday)', 'Mangalvar (Tuesday)', 'Budhvar (Wednesday)', 'Guruvar (Thursday)', 'Shukravar (Friday)', 'Shanivar (Saturday)'];
  const VARA_LORD = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const GANA = ['Deva', 'Manushya', 'Rakshasa', 'Manushya', 'Deva', 'Manushya', 'Deva', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva'];
  const NADI = ['Adi', 'Madhya', 'Antya'];
  const nadiOf = (n) => { const p = [0, 1, 2, 2, 1, 0]; return NADI[p[n % 6]]; };

  const signOf = (lon) => Math.floor(norm(lon) / 30);
  const degInSign = (lon) => norm(lon) % 30;
  const houseFrom = (fromSign, sign) => ((sign - fromSign + 12) % 12) + 1;

  function dms(x) {
    const d = Math.floor(x), mF = (x - d) * 60, m = Math.floor(mF), s = Math.round((mF - m) * 60);
    return `${d}°${String(m === 60 ? 0 : m).padStart(2, '0')}′${String(s === 60 ? 59 : s).padStart(2, '0')}″`;
  }

  function nakshatraInfo(lon) {
    const L = norm(lon), idx = Math.floor(L / NAK_SPAN), within = L - idx * NAK_SPAN;
    return { index: idx, name: NAKSHATRAS[idx], pada: Math.floor(within / (NAK_SPAN / 4)) + 1, lord: DASHA_SEQ[idx % 9], fraction: within / NAK_SPAN };
  }

  // KP: star lord, sub lord, sub-sub lord
  function kpLords(lon) {
    const L = norm(lon), idx = Math.floor(L / NAK_SPAN);
    const star = DASHA_SEQ[idx % 9];
    let pos = L - idx * NAK_SPAN;
    const divide = (start, span, offset) => {
      let i = DASHA_SEQ.indexOf(start);
      for (let k = 0; k < 9; k++) {
        const lord = DASHA_SEQ[(i + k) % 9], part = span * DASHA_YEARS[lord] / 120;
        if (offset < part || k === 8) return { lord, offset, part };
        offset -= part;
      }
    };
    const sub = divide(star, NAK_SPAN, pos);
    const subsub = divide(sub.lord, sub.part, sub.offset);
    return { sign: SIGN_LORD[signOf(L)], star, sub: sub.lord, subsub: subsub.lord };
  }

  function dignity(planet, lon) {
    const s = signOf(lon), d = degInSign(lon);
    if (EXALT[planet] && EXALT[planet][0] === s) return 'Exalted';
    if (EXALT[planet] && (EXALT[planet][0] + 6) % 12 === s) return 'Debilitated';
    const m = MOOLA[planet]; if (m && m[0] === s && d >= m[1] && d < m[2]) return 'Moolatrikona';
    if (OWN[planet] && OWN[planet].includes(s)) return 'Own sign';
    const lord = SIGN_LORD[s];
    if (lord === planet) return 'Own sign';
    const fr = FRIENDS[planet];
    if (fr.f.includes(lord)) return 'Friendly';
    if (fr.e.includes(lord)) return 'Enemy';
    return 'Neutral';
  }
  const DIGNITY_SCORE = { Exalted: 2, Moolatrikona: 1.5, 'Own sign': 1.5, Friendly: 0.5, Neutral: 0, Enemy: -0.75, Debilitated: -2 };

  /* ---------- Vimshottari Dasha ---------- */
  function vimshottari(moonLon, birthJD, levels) {
    const nk = nakshatraInfo(moonLon);
    const startLord = nk.lord, total = DASHA_YEARS[startLord];
    const elapsedYears = nk.fraction * total;
    const mdStart = birthJD - elapsedYears * YEAR_DAYS;
    const sub = (lord, start, years, depth) => {
      const out = []; let t = start; const i0 = DASHA_SEQ.indexOf(lord);
      for (let k = 0; k < 9; k++) {
        const l = DASHA_SEQ[(i0 + k) % 9], yrs = years * DASHA_YEARS[l] / 120, end = t + yrs * YEAR_DAYS;
        const node = { lord: l, start: t, end };
        if (depth > 1) node.sub = sub(l, t, yrs, depth - 1);
        out.push(node); t = end;
      }
      return out;
    };
    const mds = []; let t = mdStart; const i0 = DASHA_SEQ.indexOf(startLord);
    for (let k = 0; k < 18; k++) { // two full cycles (240 years) is plenty
      const l = DASHA_SEQ[(i0 + k) % 9], yrs = DASHA_YEARS[l], end = t + yrs * YEAR_DAYS;
      mds.push({ lord: l, start: t, end, sub: sub(l, t, yrs, (levels || 3) - 1) });
      t = end;
      if (t > birthJD + 125 * YEAR_DAYS) break;
    }
    return { balance: { lord: startLord, years: total - elapsedYears }, mahadashas: mds };
  }
  function dashaAt(dasha, jd) {
    const chain = []; let list = dasha.mahadashas;
    while (list) {
      const p = list.find((x) => jd >= x.start && jd < x.end); if (!p) break;
      chain.push(p); list = p.sub;
    }
    return chain;
  }

  /* ---------- Divisional charts ---------- */
  const navamsaSign = (lon) => Math.floor(norm(lon) / (10 / 3)) % 12;
  function dashamsaSign(lon) {
    const s = signOf(lon), part = Math.floor(degInSign(lon) / 3);
    return (s % 2 === 0) ? (s + part) % 12 : (s + 8 + part) % 12;
  }

  /* ---------- Main chart builder ---------- */
  function buildChart(birth) {
    const a = Astro.compute(birth);
    const ay = a.ayan[birth.ayanamsa || 'lahiri'];
    const kpAy = a.ayan.kp;
    const planets = {};
    const lagnaLon = norm(a.ascTrop - ay), lagnaSign = signOf(lagnaLon);
    const kpCusps = a.cuspsTrop.map((c) => (c === undefined ? undefined : norm(c - kpAy)));
    const moonLon = norm(a.trop.Moon - ay), moonSign = signOf(moonLon);
    const sunLon = norm(a.trop.Sun - ay);

    for (const g of Astro.GRAHAS) {
      const lon = norm(a.trop[g] - ay), kpLon = norm(a.trop[g] - kpAy);
      const s = signOf(lon);
      const p = {
        name: g, hindi: HINDI[g], abbr: ABBR[g], lon, sign: s, signName: SIGNS[s], rashi: RASHI[s], deg: degInSign(lon),
        retro: g === 'Rahu' || g === 'Ketu' ? true : a.speed[g] < 0, speed: a.speed[g],
        house: houseFrom(lagnaSign, s), houseFromMoon: houseFrom(moonSign, s),
        nakshatra: nakshatraInfo(lon), kp: kpLords(kpLon), kpLon,
        navamsa: navamsaSign(lon), dashamsa: dashamsaSign(lon), dignity: dignity(g, lon)
      };
      if (COMBUST[g]) {
        let sep = Math.abs(lon - sunLon); if (sep > 180) sep = 360 - sep;
        const lim = (g === 'Mercury' && p.retro) ? 12 : (g === 'Venus' && p.retro) ? 8 : COMBUST[g];
        p.combust = sep < lim; p.sunDistance = sep;
      }
      planets[g] = p;
    }
    // KP house placement (Placidus bhava)
    for (const g of Astro.GRAHAS) planets[g].kpHouse = kpHouseOf(planets[g].kpLon, kpCusps);

    const houses = [];
    for (let h = 1; h <= 12; h++) {
      const sign = (lagnaSign + h - 1) % 12;
      houses[h] = { house: h, sign, signName: SIGNS[sign], lord: SIGN_LORD[sign], occupants: Astro.GRAHAS.filter((g) => planets[g].house === h) };
    }
    // aspects (graha drishti) on whole-sign houses
    for (const g of Astro.GRAHAS) {
      const offs = ASPECTS[g] || [7];
      planets[g].aspectsHouses = offs.map((o) => ((planets[g].house - 1 + o - 1) % 12) + 1);
      for (const h of planets[g].aspectsHouses) (houses[h].aspectedBy = houses[h].aspectedBy || []).push(g);
    }
    for (let h = 1; h <= 12; h++) houses[h].aspectedBy = houses[h].aspectedBy || [];

    const kp = buildKP(planets, kpCusps);
    const dasha = vimshottari(moonLon, a.jdUT, 3);
    const panchang = buildPanchang(a, sunLon, moonLon, birth);
    const chart = {
      birth, astro: a, ayanamsaValue: ay, kpAyanamsa: kpAy,
      lagna: { lon: lagnaLon, sign: lagnaSign, signName: SIGNS[lagnaSign], rashi: RASHI[lagnaSign], deg: degInSign(lagnaLon), lord: SIGN_LORD[lagnaSign], nakshatra: nakshatraInfo(lagnaLon), navamsa: navamsaSign(lagnaLon), dashamsa: dashamsaSign(lagnaLon), kp: kpLords(norm(a.ascTrop - kpAy)) },
      moonSign, moonSignName: SIGNS[moonSign], moonRashi: RASHI[moonSign], sunSign: signOf(sunLon),
      planets, houses, kp, dasha, panchang
    };
    chart.yogas = findYogas(chart);
    chart.lalKitab = buildLalKitab(chart);
    chart.transits = currentTransits(chart, birth.nowJD);
    return chart;
  }

  function kpHouseOf(lon, cusps) {
    for (let h = 1; h <= 12; h++) {
      const start = cusps[h], end = cusps[h === 12 ? 1 : h + 1];
      const span = norm(end - start), off = norm(lon - start);
      if (off < span) return h;
    }
    return 1;
  }

  function buildKP(planets, cusps) {
    const cuspInfo = [];
    const owners = {}; // planet -> houses owned (by cusp sign lord)
    for (const g of Astro.GRAHAS) owners[g] = [];
    for (let h = 1; h <= 12; h++) {
      const lon = cusps[h], s = signOf(lon), lords = kpLords(lon);
      cuspInfo[h] = { house: h, lon, sign: s, signName: SIGNS[s], deg: degInSign(lon), ...lords, occupants: Astro.GRAHAS.filter((g) => planets[g].kpHouse === h) };
      owners[lords.sign].push(h);
    }
    for (const g of Astro.GRAHAS) owners[g] = [...new Set(owners[g])];
    // Rahu/Ketu act as agents of their sign lord (and conjunctions are ignored for simplicity)
    const ownHouses = (g) => {
      if (g === 'Rahu' || g === 'Ketu') return owners[SIGN_LORD[planets[g].sign]] || [];
      return owners[g];
    };
    // Houses signified by planet g: through its star-lord (strong) and itself (weaker)
    const signifies = {};
    for (const g of Astro.GRAHAS) {
      const st = planets[g].kp.star;
      const level1 = [planets[st].kpHouse, ...ownHouses(st)];
      const level2 = [planets[g].kpHouse, ...ownHouses(g)];
      signifies[g] = { viaStar: [...new Set(level1)].sort((x, y) => x - y), own: [...new Set(level2)].sort((x, y) => x - y) };
      signifies[g].all = [...new Set([...level1, ...level2])].sort((x, y) => x - y);
    }
    // House significators (four-fold)
    const significators = [];
    for (let h = 1; h <= 12; h++) {
      const occ = cuspInfo[h].occupants, owner = cuspInfo[h].sign;
      const A = Astro.GRAHAS.filter((g) => occ.includes(planets[g].kp.star));
      const C = Astro.GRAHAS.filter((g) => planets[g].kp.star === owner);
      significators[h] = { A, B: occ, C, D: [owner], all: [...new Set([...A, ...occ, ...C, owner])] };
    }
    return { cusps: cuspInfo, signifies, significators, owners };
  }

  function buildPanchang(a, sunLon, moonLon, birth) {
    const diff = norm(moonLon - sunLon);
    const tIdx = Math.floor(diff / 12);
    const paksha = tIdx < 15 ? 'Shukla' : 'Krishna';
    const tNum = tIdx % 15;
    const tithi = tNum === 14 ? (paksha === 'Shukla' ? 'Purnima' : 'Amavasya') : TITHIS[tNum];
    const yogaIdx = Math.floor(norm(sunLon + moonLon) / NAK_SPAN);
    const kIdx = Math.floor(diff / 6);
    const karana = kIdx === 0 ? 'Kimstughna' : kIdx >= 57 ? ['Shakuni', 'Chatushpada', 'Naga'][kIdx - 57] : KARANA_MOV[(kIdx - 1) % 7];
    // Vedic day begins at sunrise
    const civil = new Date(Date.UTC(birth.year, birth.month - 1, birth.day));
    let wd = civil.getUTCDay();
    if (a.sunrise && a.jdUT < a.sunrise) wd = (wd + 6) % 7;
    const fmt = (jd) => { if (!jd) return '—'; const f = Astro.fromJulianDay(jd + a.tz / 24); const h = Math.floor(f.hours), m = Math.round((f.hours - h) * 60); return `${String(h).padStart(2, '0')}:${String(m === 60 ? 59 : m).padStart(2, '0')}`; };
    const nk = nakshatraInfo(moonLon);
    return {
      tithi: `${paksha} ${tithi}`, tithiNumber: tIdx + 1, paksha, vara: VARA[wd], varaLord: VARA_LORD[wd],
      nakshatra: `${nk.name} (pada ${nk.pada})`, yoga: YOGAS[yogaIdx], karana,
      sunrise: fmt(a.sunrise), sunset: fmt(a.sunset), gana: GANA[nk.index], nadi: nadiOf(nk.index),
      bornInDay: a.sunrise && a.sunset ? (a.jdUT >= a.sunrise && a.jdUT < a.sunset) : null
    };
  }

  /* ---------- Yogas ---------- */
  function findYogas(c) {
    const P = c.planets, H = c.houses, Y = [];
    const lordOf = (h) => H[h].lord;
    const kendra = [1, 4, 7, 10], trikona = [1, 5, 9], dusthana = [6, 8, 12];
    const strong = (g) => ['Exalted', 'Own sign', 'Moolatrikona'].includes(P[g].dignity);
    // Gajakesari
    const jm = houseFrom(P.Moon.sign, P.Jupiter.sign);
    if (kendra.includes(jm)) Y.push({ name: 'Gajakesari Yoga', good: true, text: 'Jupiter is in a kendra from the Moon: wisdom, reputation and the ability to recover from setbacks.' });
    // Budhaditya
    if (P.Sun.sign === P.Mercury.sign && !P.Mercury.combust) Y.push({ name: 'Budhaditya Yoga', good: true, text: 'Sun and Mercury together (Mercury not combust): sharp intellect, good communication and analytical skill.' });
    else if (P.Sun.sign === P.Mercury.sign) Y.push({ name: 'Budhaditya Yoga (weak)', good: true, text: 'Sun and Mercury together, but Mercury is combust, so the intellect is strong but can be impatient.' });
    // Pancha Mahapurusha
    const MP = { Mars: 'Ruchaka', Mercury: 'Bhadra', Jupiter: 'Hamsa', Venus: 'Malavya', Saturn: 'Shasha' };
    for (const g in MP) if (kendra.includes(P[g].house) && strong(g)) Y.push({ name: `${MP[g]} Yoga (Pancha Mahapurusha)`, good: true, text: `${g} is strong in a kendra (house ${P[g].house}): a powerful yoga that brings the best of ${g}'s qualities to the personality and career.` });
    // Raja yoga: lord of kendra conjunct / mutual aspect with lord of trikona
    const rj = new Set();
    for (const k of [4, 7, 10]) for (const t of [5, 9]) {
      const a = lordOf(k), b = lordOf(t); if (a === b) { rj.add(`${a} rules both house ${k} and ${t} (yogakaraka)`); continue; }
      if (P[a].sign === P[b].sign) rj.add(`${a} (lord ${k}) conjoins ${b} (lord ${t})`);
      else if ((P[a].aspectsHouses.includes(P[b].house)) && (P[b].aspectsHouses.includes(P[a].house))) rj.add(`${a} (lord ${k}) and ${b} (lord ${t}) aspect each other`);
    }
    if (rj.size) Y.push({ name: 'Raja Yoga', good: true, text: [...rj].join('; ') + '. Indicates rise in status, authority and recognition, especially in the dashas of these planets.' });
    // Dhana yoga
    const dh = new Set();
    for (const x of [2, 11]) for (const y of [1, 5, 9]) {
      const a = lordOf(x), b = lordOf(y); if (a !== b && P[a].sign === P[b].sign) dh.add(`${a} (lord ${x}) with ${b} (lord ${y})`);
    }
    if (dh.size) Y.push({ name: 'Dhana Yoga', good: true, text: [...dh].join('; ') + '. Wealth-producing combination.' });
    // Viparita Raja yoga
    const vr = [6, 8, 12].filter((h) => dusthana.includes(P[lordOf(h)].house));
    if (vr.length) Y.push({ name: 'Viparita Raja Yoga', good: true, text: `Lord of house ${vr.join(', ')} sits in a dusthana (6/8/12): success that comes after, or because of, difficulty; resilience in crises.` });
    // Chandra-Mangal
    if (P.Moon.sign === P.Mars.sign) Y.push({ name: 'Chandra-Mangal Yoga', good: true, text: 'Moon with Mars: enterprising, earns through own effort; emotions can run hot.' });
    // Kemadruma
    const adj = Astro.GRAHAS.filter((g) => !['Sun', 'Moon', 'Rahu', 'Ketu'].includes(g) && [2, 12].includes(P[g].houseFromMoon));
    const withMoon = Astro.GRAHAS.filter((g) => !['Sun', 'Moon', 'Rahu', 'Ketu'].includes(g) && P[g].sign === P.Moon.sign);
    if (!adj.length && !withMoon.length && !kendra.includes(P.Moon.house)) Y.push({ name: 'Kemadruma tendency', good: false, text: 'No planets on either side of the Moon: periods of feeling unsupported; build steady routines and friendships. (Cancelled partly by other strengths.)' });
    // Manglik
    const mL = [1, 2, 4, 7, 8, 12].includes(P.Mars.house), mM = [1, 2, 4, 7, 8, 12].includes(P.Mars.houseFromMoon);
    const mCancel = ['Exalted', 'Own sign', 'Moolatrikona'].includes(P.Mars.dignity) || P.Jupiter.aspectsHouses.includes(P.Mars.house) || P.Jupiter.sign === P.Mars.sign;
    if (mL || mM) Y.push({ name: mCancel ? 'Manglik Dosha (largely cancelled)' : 'Manglik Dosha', good: mCancel, manglik: true, text: `Mars is in house ${P.Mars.house} from Lagna${mM ? ` and house ${P.Mars.houseFromMoon} from Moon` : ''}. ${mCancel ? 'Mars is in its own/exalted sign or influenced by Jupiter, which reduces the dosha considerably.' : 'Points to strong-willed relationships; matching with a similar chart and mature timing of marriage are traditionally advised.'}` });
    // Kaal Sarp
    const r = P.Rahu.lon;
    const inArc = (lon) => norm(lon - r) < 180;
    const seven = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
    const allOne = seven.every((g) => inArc(P[g].lon)) || seven.every((g) => !inArc(P[g].lon));
    if (allOne) Y.push({ name: 'Kaal Sarp Yoga', good: false, text: 'All seven planets lie on one side of the Rahu–Ketu axis: life tends to move in intense phases, with sudden rises after delays. Persistence pays off.' });
    // Neecha bhanga
    for (const g of seven) if (P[g].dignity === 'Debilitated') {
      const dl = SIGN_LORD[P[g].sign], ex = SIGN_LORD[(EXALT[g][0])];
      if (kendra.includes(P[dl].house) || kendra.includes(P[dl].houseFromMoon) || kendra.includes(P[ex].house)) Y.push({ name: `Neecha Bhanga for ${g}`, good: true, text: `${g} is debilitated, but its dispositor/exaltation lord is in a kendra, cancelling the weakness. Early struggles in ${g}'s areas turn into strength later.` });
    }
    // Lagna lord strength
    const ll = P[c.lagna.lord];
    if (dusthana.includes(ll.house) && !strong(c.lagna.lord)) Y.push({ name: 'Lagna lord in dusthana', good: false, text: `Lagna lord ${c.lagna.lord} sits in house ${ll.house}: success needs extra effort, and health routines matter.` });
    return Y;
  }

  /* ---------- Lal Kitab ---------- */
  const LK_PAKKA = { Sun: [1], Moon: [4], Mars: [3, 8], Mercury: [7], Jupiter: [2, 5, 9, 12], Venus: [7], Saturn: [8, 10, 11], Rahu: [12], Ketu: [6] };
  const LK_EXALT = { Sun: [1], Moon: [2], Mars: [10], Mercury: [6], Jupiter: [4], Venus: [12], Saturn: [7], Rahu: [3, 6], Ketu: [9, 12] };
  const LK_DEBIL = { Sun: [7], Moon: [8], Mars: [4], Mercury: [12], Jupiter: [10], Venus: [6], Saturn: [1], Rahu: [9, 8], Ketu: [3, 6] };
  function buildLalKitab(c) {
    // Lal Kitab uses the Kaal Purush chart: house 1 = Aries always, planets placed by their house from Lagna.
    const out = {};
    for (const g of Astro.GRAHAS) {
      const h = c.planets[g].house;
      const status = LK_EXALT[g].includes(h) ? 'Uchcha (exalted)' : LK_DEBIL[g].includes(h) ? 'Neecha (debilitated)' : LK_PAKKA[g].includes(h) ? 'Pakka Ghar (permanent house)' : 'Normal';
      out[g] = { house: h, status };
    }
    // Sleeping houses: no planet in it and no planet aspecting it (Lal Kitab aspects)
    const LK_ASP = { 1: [7], 3: [9, 11], 4: [10], 5: [9], 2: [6], 6: [12], 8: [2] };
    const aspected = new Set();
    for (const g of Astro.GRAHAS) (LK_ASP[out[g].house] || []).forEach((h) => aspected.add(h));
    const sleeping = [];
    for (let h = 1; h <= 12; h++) if (!Astro.GRAHAS.some((g) => out[g].house === h) && !aspected.has(h)) sleeping.push(h);
    // Sleeping planets: planet whose "seeing" house is empty
    const sleepingPlanets = Astro.GRAHAS.filter((g) => { const a = LK_ASP[out[g].house]; return a && a.every((h) => !Astro.GRAHAS.some((x) => out[x].house === h)); });
    return { planets: out, sleepingHouses: sleeping, sleepingPlanets };
  }

  /* ---------- Transits ---------- */
  function currentTransits(c, nowJD) {
    const jd = nowJD || (Date.now() / 86400000 + 2440587.5);
    const sid = Astro.siderealAtJD(jd, c.birth.ayanamsa || 'lahiri', c.birth.nodeType);
    const out = { jd, planets: {} };
    for (const g of ['Jupiter', 'Saturn', 'Rahu', 'Ketu', 'Mars']) {
      const s = signOf(sid[g]);
      out.planets[g] = { lon: sid[g], sign: s, signName: SIGNS[s], fromMoon: houseFrom(c.moonSign, s), fromLagna: houseFrom(c.lagna.sign, s) };
    }
    const sFromMoon = out.planets.Saturn.fromMoon;
    out.sadeSati = sFromMoon === 12 ? 'Rising phase (Saturn 12th from Moon)' : sFromMoon === 1 ? 'Peak phase (Saturn over the Moon)' : sFromMoon === 2 ? 'Setting phase (Saturn 2nd from Moon)' : null;
    out.dhaiya = sFromMoon === 4 ? 'Kantaka Shani / Dhaiya (Saturn 4th from Moon)' : sFromMoon === 8 ? 'Ashtama Shani / Dhaiya (Saturn 8th from Moon)' : null;
    return out;
  }
  function transitAt(c, jd) {
    const sid = Astro.siderealAtJD(jd, c.birth.ayanamsa || 'lahiri', c.birth.nodeType);
    const r = {};
    for (const g of ['Jupiter', 'Saturn']) { const s = signOf(sid[g]); r[g] = { sign: s, fromMoon: houseFrom(c.moonSign, s), fromLagna: houseFrom(c.lagna.sign, s) }; }
    return r;
  }

  const Jyotish = { SIGNS, RASHI, SIGN_LORD, NAKSHATRAS, DASHA_SEQ, DASHA_YEARS, HINDI, ABBR, EXALT, DIGNITY_SCORE, NATURAL_BENEFIC, NATURAL_MALEFIC, FRIENDS,
    signOf, degInSign, houseFrom, dms, nakshatraInfo, kpLords, dignity, vimshottari, dashaAt, buildChart, transitAt, YEAR_DAYS, LK_PAKKA };
  root.Jyotish = Jyotish;
  if (typeof module !== 'undefined' && module.exports) module.exports = Jyotish;
})(typeof window !== 'undefined' ? window : globalThis);
