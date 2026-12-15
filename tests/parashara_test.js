// node tests/parashara_test.js — BPHS rules: ashtakavarga totals, yogakarakas, avasthas
const assert = require('assert');
require('../js/astro.js'); const J = require('../js/jyotish.js'); const P = require('../js/parashara.js');
const TOT = { Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 };
for (const g in TOT) assert.strictEqual(Object.values(P.BAV[g]).reduce((s, a) => s + a.length, 0), TOT[g], g + ' bindu total');
let seed = 3; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
const seen = {};
for (let i = 0; i < 300; i++) {
  const c = J.buildChart({ year: 1950 + Math.floor(r() * 70), month: 1 + Math.floor(r() * 12), day: 1 + Math.floor(r() * 28), hour: Math.floor(r() * 24), minute: Math.floor(r() * 60), tz: 5.5, lat: 10 + r() * 20, lon: 72 + r() * 15 });
  const a = P.analyse(c);
  assert.strictEqual(a.ak.sav.reduce((s, v) => s + v, 0), 337, 'SAV must total 337');
  const yk = Object.entries(a.fn).filter(([g, x]) => x.role === 'yogakaraka' && !['Rahu', 'Ketu'].includes(g)).map(([g]) => g);
  seen[J.SIGNS[c.lagna.sign]] = yk.join(',') || '-';
}
// Classical yogakarakas: Taurus/Libra → Saturn, Cancer/Leo → Mars, Capricorn/Aquarius → Venus
const expect = { Taurus: 'Saturn', Libra: 'Saturn', Cancer: 'Mars', Leo: 'Mars', Capricorn: 'Venus', Aquarius: 'Venus' };
for (const [l, g] of Object.entries(expect)) assert.strictEqual(seen[l], g, l + ' yogakaraka');
for (const l of ['Aries', 'Gemini', 'Virgo', 'Scorpio', 'Sagittarius', 'Pisces']) if (seen[l]) assert.strictEqual(seen[l], '-', l + ' has no yogakaraka');
// Avastha: 15° in an odd sign = prime; 2° in an even sign = spent (reversed); 2° odd = infant
assert.strictEqual(P.avastha({ name: 'Mars', sign: 0, deg: 15 }).name, 'Yuva');
assert.strictEqual(P.avastha({ name: 'Mars', sign: 1, deg: 2 }).name, 'Mrita');
assert.strictEqual(P.avastha({ name: 'Mars', sign: 2, deg: 2 }).name, 'Bala');
console.log('parashara tests passed', seen);
