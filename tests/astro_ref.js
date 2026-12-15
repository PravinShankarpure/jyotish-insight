const A = require('../js/astro.js');
const T = (jd) => (jd - 2451545) / 36525;
const chk = (name, got, exp, tol) => { const d = ((got - exp + 540) % 360) - 180; console.log((Math.abs(d) <= tol ? 'PASS' : 'FAIL'), name, got.toFixed(4), 'exp', exp, 'diff', d.toFixed(4)); };
// Meeus 47.a Moon 1992-04-12 0h TD
chk('Moon Meeus47a', A.moon(T(2448724.5)), 133.162655, 0.003);
// Meeus 25.a Sun apparent (with nutation +0.0042 removed): 1992-10-13 0h TD apparent 199.90895 incl. nutation 0.00397 => mean-equinox apparent ~199.9050
chk('Sun Meeus25a', A.sun(T(2448908.5)).lon, 199.9050, 0.01);
// Meeus 33.a Venus 1992-12-20 0h TD apparent long 313.08102 (incl nutation +0.0043, aberration)
chk('Venus Meeus33a', A.geocentricPlanet('Venus', T(2448976.5)), 313.0767, 0.02);
// J2000 geocentric (JPL Horizons, rounded)
const t0 = 0;
chk('Mercury J2000', A.geocentricPlanet('Mercury', t0), 271.889, 0.03);
chk('Venus J2000', A.geocentricPlanet('Venus', t0), 241.566, 0.03);
chk('Mars J2000', A.geocentricPlanet('Mars', t0), 327.963, 0.03);
chk('Jupiter J2000', A.geocentricPlanet('Jupiter', t0), 25.253, 0.06);
chk('Saturn J2000', A.geocentricPlanet('Saturn', t0), 40.396, 0.06);
chk('Moon J2000', A.moon(t0), 223.324, 0.02);
console.log('Lahiri 2000', A.ayanamsa(2451545,'lahiri'), 'KP', A.ayanamsa(2451545,'kp'));
// Ascendant at sunrise should equal the Sun's longitude (Pune, 2024-06-21)
const lat=18.52, lon=73.856, tz=5.5;
const noon = A.julianDay(2024,6,21,12-tz);
const sr = A.sunEvent(noon, lat, lon, true);
const f = A.fromJulianDay(sr);
console.log('Pune sunrise IST', ((f.hours+tz)%24).toFixed(3), '(expect ~6.02 = 06:01)');
const Tt=(sr-2451545)/36525, eps=A.meanObliquity(Tt);
const asc = A.ascendant(A.gmst(sr)+lon, eps, lat);
chk('Asc at sunrise ~ Sun', asc, A.sun(Tt).lon, 1.0);
