/*
 * parashara.js — rules from Brihat Parashara Hora Shastra (BPHS) used by the reading.
 *   • Functional nature of planets by Lagna, incl. yogakaraka (BPHS ch. 34, Yogakarakadhyaya)
 *   • Baladi avasthas — a planet's "age" by degree (BPHS ch. 45)
 *   • Ashtakavarga — bhinnashtakavarga and sarvashtakavarga bindus (BPHS ch. 66–72)
 *   • Karako bhava nashaya — a karaka spoiling its own house
 *   • Dasha–antardasha harmony — sub-period lord's position from the main-period lord (BPHS ch. 46–62)
 */
(function (root) {
  'use strict';
  const J = root.Jyotish || require('./jyotish.js');
  const { SIGN_LORD, houseFrom } = J;
  const SEVEN = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

  /* ---------- Functional nature by Lagna (BPHS ch. 34) ---------- */
  function functionalNature(chart) {
    const out = {};
    for (const g of SEVEN) {
      const owns = [];
      for (let h = 1; h <= 12; h++) if (SIGN_LORD[(chart.lagna.sign + h - 1) % 12] === g) owns.push(h);
      const kendra = owns.some((h) => [4, 7, 10].includes(h)), trikona = owns.some((h) => [5, 9].includes(h));
      const lagnaLord = owns.includes(1), dusthana8 = owns.includes(8) && !['Sun', 'Moon'].includes(g);
      const trishadaya = owns.some((h) => [3, 6, 11].includes(h));
      const natBenefic = ['Jupiter', 'Venus', 'Mercury', 'Moon'].includes(g);
      let role, note;
      if (kendra && trikona) { role = 'yogakaraka'; note = `rules both house ${owns.join(' and ')} — a yogakaraka, the most fortunate planet for your Lagna`; }
      else if (lagnaLord) { role = 'benefic'; note = 'rules your Lagna, so it always works for you'; }
      else if (trikona) { role = trishadaya || dusthana8 ? 'mixed' : 'benefic'; note = `rules house ${owns.join(' and ')}${role === 'mixed' ? ' — a trine (good) mixed with a difficult house' : ' — a trine, which is always auspicious'}`; }
      else if (dusthana8 || (trishadaya && !kendra)) { role = 'malefic'; note = `rules house ${owns.join(' and ')}, which makes it a functional malefic for your Lagna`; }
      else if (kendra) { role = 'neutral'; note = natBenefic ? `rules house ${owns.join(' and ')} — a natural benefic owning an angle loses some of its goodness (kendradhipati dosha)` : `rules house ${owns.join(' and ')} — owning an angle softens its harshness`; }
      else { role = 'neutral'; note = `rules house ${owns.join(' and ')}, which is neutral — it gives results according to its company`; }
      out[g] = { owns, role, note };
    }
    for (const g of ['Rahu', 'Ketu']) { const disp = SIGN_LORD[chart.planets[g].sign]; out[g] = { owns: [], role: out[disp].role, note: `has no house of its own and acts like ${disp}, the lord of the sign it sits in` }; }
    return out;
  }

  /* ---------- Baladi avastha (BPHS ch. 45) ---------- */
  const AV = [['Bala', 'infant', 0.25], ['Kumara', 'young', 0.5], ['Yuva', 'in its prime', 1], ['Vriddha', 'old', 0.15], ['Mrita', 'spent', 0]];
  function avastha(p) {
    if (['Rahu', 'Ketu'].includes(p.name)) return null;
    let i = Math.min(4, Math.floor(p.deg / 6));
    if (p.sign % 2 === 1) i = 4 - i; // even signs (Taurus, Cancer…) run in reverse
    return { name: AV[i][0], plain: AV[i][1], share: AV[i][2] };
  }

  /* ---------- Ashtakavarga (BPHS ch. 66) ----------
   * For each planet: houses, counted from each contributor, where it receives a bindu.
   * Totals per planet: Sun 48, Moon 49, Mars 39, Mercury 54, Jupiter 56, Venus 52, Saturn 39 → 337. */
  const BAV = {
    Sun: { Sun: [1, 2, 4, 7, 8, 9, 10, 11], Moon: [3, 6, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [3, 5, 6, 9, 10, 11, 12], Jupiter: [5, 6, 9, 11], Venus: [6, 7, 12], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [3, 4, 6, 10, 11, 12] },
    Moon: { Sun: [3, 6, 7, 8, 10, 11], Moon: [1, 3, 6, 7, 10, 11], Mars: [2, 3, 5, 6, 9, 10, 11], Mercury: [1, 3, 4, 5, 7, 8, 10, 11], Jupiter: [1, 4, 7, 8, 10, 11, 12], Venus: [3, 4, 5, 7, 9, 10, 11], Saturn: [3, 5, 6, 11], Lagna: [3, 6, 10, 11] },
    Mars: { Sun: [3, 5, 6, 10, 11], Moon: [3, 6, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [3, 5, 6, 11], Jupiter: [6, 10, 11, 12], Venus: [6, 8, 11, 12], Saturn: [1, 4, 7, 8, 9, 10, 11], Lagna: [1, 3, 6, 10, 11] },
    Mercury: { Sun: [5, 6, 9, 11, 12], Moon: [2, 4, 6, 8, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [1, 3, 5, 6, 9, 10, 11, 12], Jupiter: [6, 8, 11, 12], Venus: [1, 2, 3, 4, 5, 8, 9, 11], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [1, 2, 4, 6, 8, 10, 11] },
    Jupiter: { Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11], Moon: [2, 5, 7, 9, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [1, 2, 4, 5, 6, 9, 10, 11], Jupiter: [1, 2, 3, 4, 7, 8, 10, 11], Venus: [2, 5, 6, 9, 10, 11], Saturn: [3, 5, 6, 12], Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11] },
    Venus: { Sun: [8, 11, 12], Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12], Mars: [3, 5, 6, 9, 11, 12], Mercury: [3, 5, 6, 9, 11], Jupiter: [5, 8, 9, 10, 11], Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11], Saturn: [3, 4, 5, 8, 9, 10, 11], Lagna: [1, 2, 3, 4, 5, 8, 9, 11] },
    Saturn: { Sun: [1, 2, 4, 7, 8, 10, 11], Moon: [3, 6, 11], Mars: [3, 5, 6, 10, 11, 12], Mercury: [6, 8, 9, 10, 11, 12], Jupiter: [5, 6, 11, 12], Venus: [6, 11, 12], Saturn: [3, 5, 6, 11], Lagna: [1, 3, 4, 6, 10, 11] }
  };
  function ashtakavarga(chart) {
    const bav = {}, sav = Array(12).fill(0);
    for (const g of SEVEN) {
      const row = Array(12).fill(0);
      for (const [from, houses] of Object.entries(BAV[g])) {
        const base = from === 'Lagna' ? chart.lagna.sign : chart.planets[from].sign;
        for (const h of houses) row[(base + h - 1) % 12]++;
      }
      bav[g] = row; row.forEach((v, i) => { sav[i] += v; });
    }
    const houseSAV = (h) => sav[(chart.lagna.sign + h - 1) % 12];
    return { bav, sav, houseSAV };
  }

  /* ---------- Karako bhava nashaya ---------- */
  const KARAKA_HOUSE = { Sun: 9, Moon: 4, Mars: 3, Jupiter: 5, Venus: 7 };
  function karakoBhava(chart) { return Object.entries(KARAKA_HOUSE).filter(([g, h]) => chart.planets[g].house === h).map(([g, h]) => ({ planet: g, house: h })); }

  /* ---------- Dasha–antardasha harmony ---------- */
  function dashaHarmony(chart, md, ad) {
    if (md === ad) return { rel: 'same', good: true };
    const d = houseFrom(chart.planets[md].sign, chart.planets[ad].sign);
    if ([6, 8, 12].includes(d)) return { rel: d, good: false };
    if ([1, 4, 5, 7, 9, 10, 11].includes(d)) return { rel: d, good: true };
    return { rel: d, good: null };
  }

  function analyse(chart) {
    if (chart._parashara) return chart._parashara;
    const av = {}; for (const g in chart.planets) av[g] = avastha(chart.planets[g]);
    return (chart._parashara = { fn: functionalNature(chart), av, ak: ashtakavarga(chart), kbn: karakoBhava(chart) });
  }

  const Parashara = { functionalNature, avastha, ashtakavarga, karakoBhava, dashaHarmony, analyse, BAV };
  root.Parashara = Parashara;
  if (typeof module !== 'undefined' && module.exports) module.exports = Parashara;
})(typeof window !== 'undefined' ? window : globalThis);
