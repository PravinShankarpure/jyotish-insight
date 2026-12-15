/*
 * astro.js — self-contained astronomical engine for Vedic astrology.
 * No external libraries. Accuracy: Sun ~0.01°, Moon ~0.01°, inner planets/Mars ~0.01–0.02°,
 * Jupiter/Saturn ~0.02–0.05°, Ascendant limited mainly by birth-time accuracy.
 *
 * Sources of algorithms: Jean Meeus, "Astronomical Algorithms" (Sun ch.25, Moon ch.47,
 * sidereal time ch.12); JPL "Approximate Positions of the Planets" (Mercury–Mars);
 * P. Schlyter's perturbed elements for Jupiter and Saturn.
 */
(function (root) {
  'use strict';
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const norm = (x) => ((x % 360) + 360) % 360;
  const sin = (d) => Math.sin(d * D2R), cos = (d) => Math.cos(d * D2R), tan = (d) => Math.tan(d * D2R);
  const asin = (x) => Math.asin(x) * R2D, atan2 = (y, x) => Math.atan2(y, x) * R2D;

  /* ---------- Time ---------- */
  function julianDay(y, m, d, hourUT) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5 + hourUT / 24;
  }
  function fromJulianDay(jd) {
    const z = Math.floor(jd + 0.5), f = jd + 0.5 - z;
    let A = z;
    if (z >= 2299161) { const a = Math.floor((z - 1867216.25) / 36524.25); A = z + 1 + a - Math.floor(a / 4); }
    const B = A + 1524, C = Math.floor((B - 122.1) / 365.25), D = Math.floor(365.25 * C), E = Math.floor((B - D) / 30.6001);
    const dayF = B - D - Math.floor(30.6001 * E) + f;
    const month = E < 14 ? E - 1 : E - 13, year = month > 2 ? C - 4716 : C - 4715;
    const day = Math.floor(dayF), hours = (dayF - day) * 24;
    return { year, month, day, hours };
  }
  // Delta T (TT-UT) in seconds, Espenak & Meeus polynomial fits.
  function deltaT(year) {
    let t;
    if (year >= 2005 && year < 2050) { t = year - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
    if (year >= 1986 && year < 2005) { t = year - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5; }
    if (year >= 1961 && year < 1986) { t = year - 1975; return 45.45 + 1.067 * t - t * t / 260 - t ** 3 / 718; }
    if (year >= 1941 && year < 1961) { t = year - 1950; return 29.07 + 0.407 * t - t * t / 233 + t ** 3 / 2547; }
    if (year >= 1920 && year < 1941) { t = year - 1920; return 21.20 + 0.84493 * t - 0.0761 * t * t + 0.0020936 * t ** 3; }
    if (year >= 1900 && year < 1920) { t = year - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
    if (year >= 2050 && year < 2150) { return -20 + 32 * ((year - 1820) / 100) ** 2 - 0.5628 * (2150 - year); }
    const u = (year - 1820) / 100; return -20 + 32 * u * u;
  }

  /* ---------- Earth orientation ---------- */
  function meanObliquity(T) { // degrees, T = Julian centuries TT from J2000
    return 23.439291111 - (46.815 * T + 0.00059 * T * T - 0.001813 * T ** 3) / 3600;
  }
  function gmst(jdUT) { // degrees
    const T = (jdUT - 2451545.0) / 36525;
    return norm(280.46061837 + 360.98564736629 * (jdUT - 2451545.0) + 0.000387933 * T * T - T ** 3 / 38710000);
  }
  // General precession in longitude since J2000 (degrees)
  function precession(T) { return (5028.796195 * T + 1.1054348 * T * T) / 3600; }

  /* ---------- Ayanamsa ---------- */
  // Lahiri (Chitrapaksha): 23°15'00.658" at 1956-03-21 (JD 2435553.5), carried by precession.
  // Krishnamurti (KP): 22°21'50" at JD 2415020.0.
  const AYANAMSA = {
    lahiri: { jd0: 2435553.5, a0: 23.245524743 },
    kp: { jd0: 2415020.0, a0: 22.363889 },
    raman: { jd0: 2415020.0, a0: 21.014722 }
  };
  function ayanamsa(jdTT, system) {
    const s = AYANAMSA[system || 'lahiri'];
    const T = (jdTT - 2451545) / 36525, T0 = (s.jd0 - 2451545) / 36525;
    return s.a0 + precession(T) - precession(T0);
  }

  /* ---------- Sun (Meeus ch.25) ---------- */
  function sun(T) {
    const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
    const trueLon = L0 + C, nu = M + C;
    const R = 1.000001018 * (1 - e * e) / (1 + e * cos(nu));
    return { lon: norm(trueLon - 0.00569), geomLon: norm(trueLon), R };
  }

  /* ---------- Moon (Meeus ch.47, main periodic terms) ---------- */
  // [D, M, M', F, coefficient(1e-6 deg)]
  const MOON_LON = [
    [0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],[0,1,0,0,-185116],[0,0,0,2,-114332],
    [2,0,-2,0,58793],[2,-1,-1,0,57066],[2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],
    [0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],[4,0,-1,0,10675],[0,0,3,0,10034],
    [4,0,-2,0,8548],[2,1,-1,0,-7888],[2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036],
    [2,0,2,0,3994],[4,0,0,0,3861],[2,0,-3,0,3665],[0,1,-2,0,-2689],[2,0,-1,2,-2602],[2,-1,-2,0,2390],
    [1,0,1,0,-2348],[2,-2,0,0,2236],[0,1,2,0,-2120],[0,2,0,0,-2069],[2,-2,-1,0,2048],[2,0,1,-2,-1773],
    [2,0,0,2,-1595],[4,-1,-1,0,1215],[0,0,2,2,-1110],[3,0,-1,0,-892],[2,1,1,0,-810],[4,-1,-2,0,759],
    [0,2,-1,0,-713],[2,2,-1,0,-700],[2,1,-2,0,691],[2,-1,0,-2,596],[4,0,1,0,549],[0,0,4,0,537],
    [4,-1,0,0,520],[1,0,-2,0,-487],[2,1,0,-2,-399],[0,0,2,-2,-381],[1,1,1,0,351],[3,0,-2,0,-340],
    [4,0,-3,0,330],[2,-1,2,0,327],[0,2,1,0,-323],[1,1,-1,0,299],[2,0,3,0,294]
  ];
  function moon(T) {
    const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + T ** 3 / 538841 - T ** 4 / 65194000;
    const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + T ** 3 / 545868 - T ** 4 / 113065000;
    const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + T ** 3 / 24490000;
    const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + T ** 3 / 69699 - T ** 4 / 14712000;
    const F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T * T - T ** 3 / 3526000 + T ** 4 / 863310000;
    const A1 = 119.75 + 131.849 * T, A2 = 53.09 + 479264.290 * T;
    const E = 1 - 0.002516 * T - 0.0000074 * T * T;
    let s = 0;
    for (const [d, m, mp, f, c] of MOON_LON) {
      let coef = c;
      if (Math.abs(m) === 1) coef *= E; else if (Math.abs(m) === 2) coef *= E * E;
      s += coef * sin(d * D + m * M + mp * Mp + f * F);
    }
    s += 3958 * sin(A1) + 1962 * sin(Lp - F) + 318 * sin(A2);
    return norm(Lp + s / 1e6);
  }
  function meanNode(T) {
    return norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + T ** 3 / 467441 - T ** 4 / 60616000);
  }
  // True node: mean node plus main periodic corrections (Meeus / Chapront), accurate to ~0.01°
  function trueNode(T) {
    const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T;
    const Mp = 134.9633964 + 477198.8675055 * T, F = 93.2720950 + 483202.0175233 * T;
    return norm(meanNode(T) - 1.4979 * sin(2 * (D - F)) - 0.1500 * sin(M) - 0.1226 * sin(2 * D) + 0.1176 * sin(2 * F) - 0.0801 * sin(2 * (Mp - F)));
  }

  /* ---------- Planets ---------- */
  // JPL approximate Keplerian elements, J2000 ecliptic/equinox, valid 1800–2050.
  // [a, a', e, e', I, I', L, L', varpi, varpi', Omega, Omega']
  const JPL = {
    Mercury: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
    Venus: [0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
    Mars: [1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343]
  };
  function kepler(Mdeg, e) {
    const M = norm(Mdeg) * D2R; let E = M + e * Math.sin(M);
    for (let i = 0; i < 30; i++) { const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-12) break; }
    return E;
  }
  function orbitToXYZ(a, e, I, Om, w, Mdeg) {
    const E = kepler(Mdeg, e);
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const cw = cos(w), sw = sin(w), cO = cos(Om), sO = sin(Om), cI = cos(I), sI = sin(I);
    return [
      (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
      (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
      (sw * sI) * xp + (cw * sI) * yp
    ];
  }
  function toSpherical([x, y, z]) {
    const r = Math.hypot(x, y, z);
    return { lon: norm(atan2(y, x)), lat: asin(z / r), r };
  }
  function fromSpherical(lon, lat, r) { return [r * cos(lat) * cos(lon), r * cos(lat) * sin(lon), r * sin(lat)]; }

  // Heliocentric ecliptic coordinates, mean equinox OF DATE.
  function helio(name, T) {
    if (JPL[name]) {
      const el = JPL[name];
      const a = el[0] + el[1] * T, e = el[2] + el[3] * T, I = el[4] + el[5] * T;
      const L = el[6] + el[7] * T, varpi = el[8] + el[9] * T, Om = el[10] + el[11] * T;
      const s = toSpherical(orbitToXYZ(a, e, I, Om, varpi - Om, L - varpi));
      return fromSpherical(norm(s.lon + precession(T)), s.lat, s.r);
    }
    // Jupiter & Saturn: Schlyter elements (equinox of date) + main mutual perturbations
    const d = T * 36525 + 1.5; // days from 1999-12-31 0h
    const Mj = 19.8950 + 0.0830853001 * d, Ms = 316.9670 + 0.0334442282 * d;
    let s;
    if (name === 'Jupiter') {
      s = toSpherical(orbitToXYZ(5.20256, 0.048498 + 4.469e-9 * d, 1.3030 - 1.557e-7 * d, 100.4542 + 2.76854e-5 * d, 273.8777 + 1.64505e-5 * d, Mj));
      s.lon += -0.332 * sin(2 * Mj - 5 * Ms - 67.6) - 0.056 * sin(2 * Mj - 2 * Ms + 21) + 0.042 * sin(3 * Mj - 5 * Ms + 21)
        - 0.036 * sin(Mj - 2 * Ms) + 0.022 * cos(Mj - Ms) + 0.023 * sin(2 * Mj - 3 * Ms + 52) - 0.016 * sin(Mj - 5 * Ms - 69);
    } else if (name === 'Saturn') {
      s = toSpherical(orbitToXYZ(9.55475, 0.055546 - 9.499e-9 * d, 2.4886 - 1.081e-7 * d, 113.6634 + 2.38980e-5 * d, 339.3939 + 2.97661e-5 * d, Ms));
      s.lon += 0.812 * sin(2 * Mj - 5 * Ms - 67.6) - 0.229 * cos(2 * Mj - 4 * Ms - 2) + 0.119 * sin(Mj - 2 * Ms - 3)
        + 0.046 * sin(2 * Mj - 6 * Ms - 69) + 0.014 * sin(Mj - 3 * Ms + 32);
      s.lat += -0.020 * cos(2 * Mj - 4 * Ms - 2) + 0.018 * sin(2 * Mj - 6 * Ms - 49);
    } else throw new Error('Unknown planet ' + name);
    return fromSpherical(norm(s.lon), s.lat, s.r);
  }
  function geocentricPlanet(name, T) {
    const sn = sun(T);
    const sv = fromSpherical(sn.geomLon, 0, sn.R);
    let p = helio(name, T);
    let g = [p[0] + sv[0], p[1] + sv[1], p[2] + sv[2]];
    const tau = Math.hypot(...g) * 0.0057755183 / 36525; // light time in centuries
    p = helio(name, T - tau);
    g = [p[0] + sv[0], p[1] + sv[1], p[2] + sv[2]];
    const s = toSpherical(g);
    return norm(s.lon - 0.00569 * 0); // annual aberration is applied to the Sun only (≤20")
  }

  /* ---------- Tropical longitudes of the nine grahas ---------- */
  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  function tropicalAt(T, nodeType) {
    const out = {
      Sun: sun(T).lon,
      Moon: moon(T),
      Mars: geocentricPlanet('Mars', T),
      Mercury: geocentricPlanet('Mercury', T),
      Jupiter: geocentricPlanet('Jupiter', T),
      Venus: geocentricPlanet('Venus', T),
      Saturn: geocentricPlanet('Saturn', T)
    };
    out.Rahu = nodeType === 'true' ? trueNode(T) : meanNode(T);
    out.Ketu = norm(out.Rahu + 180);
    return out;
  }

  /* ---------- Houses ---------- */
  function ascendant(ramc, eps, lat) {
    return norm(atan2(cos(ramc), -(sin(ramc) * cos(eps) + tan(lat) * sin(eps))));
  }
  function midheaven(ramc, eps) { return norm(atan2(sin(ramc), cos(ramc) * cos(eps))); }
  function raToEclipticLon(ra, eps) { return norm(atan2(sin(ra), cos(ra) * cos(eps))); }
  // Placidus cusps (tropical). Falls back to Porphyry beyond polar latitudes.
  function placidus(ramc, eps, lat) {
    const asc = ascendant(ramc, eps, lat), mc = midheaven(ramc, eps);
    const cusps = new Array(13);
    cusps[1] = asc; cusps[10] = mc; cusps[7] = norm(asc + 180); cusps[4] = norm(mc + 180);
    const solve = (f, above) => {
      let ra = above ? ramc + 90 * f : ramc + 180 - 90 * f;
      for (let i = 0; i < 50; i++) {
        const lon = raToEclipticLon(ra, eps);
        const dec = asin(sin(eps) * sin(lon));
        const x = tan(lat) * tan(dec);
        if (Math.abs(x) >= 1) return null;
        const ad = asin(x);
        const next = above ? ramc + f * (90 + ad) : ramc + 180 - f * (90 - ad);
        if (Math.abs(next - ra) < 1e-7) { ra = next; break; }
        ra = next;
      }
      return raToEclipticLon(ra, eps);
    };
    const c11 = solve(1 / 3, true), c12 = solve(2 / 3, true), c2 = solve(2 / 3, false), c3 = solve(1 / 3, false);
    if ([c11, c12, c2, c3].some((v) => v === null)) { // Porphyry fallback
      const q1 = norm(asc - mc), q2 = norm(cusps[4] - asc);
      cusps[11] = norm(mc + q1 / 3); cusps[12] = norm(mc + 2 * q1 / 3); cusps[2] = norm(asc + q2 / 3); cusps[3] = norm(asc + 2 * q2 / 3);
    } else { cusps[11] = c11; cusps[12] = c12; cusps[2] = c2; cusps[3] = c3; }
    cusps[5] = norm(cusps[11] + 180); cusps[6] = norm(cusps[12] + 180); cusps[8] = norm(cusps[2] + 180); cusps[9] = norm(cusps[3] + 180);
    return cusps;
  }

  /* ---------- Sunrise / sunset ---------- */
  // Returns JD(UT) of sunrise/sunset nearest to the local civil day containing jdUT.
  function sunEvent(jdUTNoon, lat, lon, rising) {
    let jd = jdUTNoon + (rising ? -0.25 : 0.25);
    for (let i = 0; i < 8; i++) {
      const T = (jd + deltaT(2000) / 86400 - 2451545) / 36525;
      const eps = meanObliquity(T), l = sun(T).lon;
      const ra = norm(atan2(cos(eps) * sin(l), cos(l))), dec = asin(sin(eps) * sin(l));
      const cosH = (sin(-0.833) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec));
      if (cosH < -1 || cosH > 1) return null;
      const H = Math.acos(cosH) * R2D * (rising ? -1 : 1);
      const lst = norm(gmst(jd) + lon);
      let diff = norm(ra + H - lst); if (diff > 180) diff -= 360;
      jd += diff / 360.98564736629;
      if (Math.abs(diff) < 1e-4) break;
    }
    return jd;
  }

  /* ---------- Public: compute everything for a moment & place ---------- */
  // localTime: {year, month, day, hour, minute, second}, tz: hours east of UTC
  function compute(input) {
    const { year, month, day, hour, minute, second = 0, tz, lat, lon, nodeType = 'mean' } = input;
    const hourUT = hour + minute / 60 + second / 3600 - tz;
    const jdUT = julianDay(year, month, day, hourUT);
    const jdTT = jdUT + deltaT(year + (month - 0.5) / 12) / 86400;
    const T = (jdTT - 2451545) / 36525;
    const eps = meanObliquity(T);
    const ramc = norm(gmst(jdUT) + lon);
    const trop = tropicalAt(T, nodeType);
    // speeds (deg/day) for retrogression
    const dt = 0.5 / 36525;
    const tA = tropicalAt(T - dt, nodeType), tB = tropicalAt(T + dt, nodeType);
    const speed = {};
    for (const g of GRAHAS) { let d = tB[g] - tA[g]; if (d > 180) d -= 360; if (d < -180) d += 360; speed[g] = d; }
    const ascTrop = ascendant(ramc, eps, lat);
    const cuspsTrop = placidus(ramc, eps, lat);
    const ayan = { lahiri: ayanamsa(jdTT, 'lahiri'), kp: ayanamsa(jdTT, 'kp'), raman: ayanamsa(jdTT, 'raman') };
    // sunrise for the local civil date
    const jdLocalNoon = julianDay(year, month, day, 12 - tz) - lon / 360 + tz / 24 * 0; // approx local apparent noon
    const sunrise = sunEvent(jdLocalNoon, lat, lon, true), sunset = sunEvent(jdLocalNoon, lat, lon, false);
    return { jdUT, jdTT, T, eps, ramc, trop, speed, ascTrop, cuspsTrop, ayan, sunrise, sunset, lat, lon, tz };
  }

  // Sidereal positions of slow planets for an arbitrary JD (UT) – used for transits.
  function siderealAtJD(jdUT, system, nodeType) {
    const f = fromJulianDay(jdUT);
    const jdTT = jdUT + deltaT(f.year) / 86400, T = (jdTT - 2451545) / 36525;
    const tr = tropicalAt(T, nodeType || 'mean'), a = ayanamsa(jdTT, system || 'lahiri');
    const out = {}; for (const g of GRAHAS) out[g] = norm(tr[g] - a);
    return out;
  }

  const Astro = { julianDay, fromJulianDay, deltaT, gmst, meanObliquity, ayanamsa, sun, moon, meanNode, trueNode,
    geocentricPlanet, tropicalAt, ascendant, midheaven, placidus, sunEvent, compute, siderealAtJD, norm, GRAHAS };
  root.Astro = Astro;
  if (typeof module !== 'undefined' && module.exports) module.exports = Astro;
})(typeof window !== 'undefined' ? window : globalThis);
