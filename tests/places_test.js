// node tests/places_test.js — place → lat/long and time zone checks (network mocked)
const assert = require('assert');
const P = require('../js/places.js');
const eq = (a, b, m) => assert.strictEqual(a, b, m);

// Time zones at the birth date
eq(P.tzOffsetAt('America/New_York', 1990, 7, 1, 12, 0), -4, 'NY summer = EDT');
eq(P.tzOffsetAt('America/New_York', 1990, 1, 15, 12, 0), -5, 'NY winter = EST');
eq(P.tzOffsetAt('Europe/London', 2001, 6, 10, 9, 0), 1, 'London BST');
eq(P.tzOffsetAt('Asia/Kathmandu', 2005, 3, 1, 9, 0), 5.75, 'Nepal +5:45');
eq(P.tzOffsetAt('Australia/Sydney', 2010, 1, 1, 9, 0), 11, 'Sydney summer DST');
const london = P.CITIES.find((c) => c.name === 'London');
eq(P.offsetFor(london, 1995, 7, 4, 10, 0), 1);
eq(P.offsetFor(london, 1995, 12, 4, 10, 0), 0);
const pune = P.CITIES.find((c) => c.name === 'Pune');
eq(P.offsetFor(pune, 1943, 5, 1, 10, 0), 6.5, 'wartime IST');
eq(P.offsetFor(pune, 2008, 5, 1, 10, 0), 5.5);

(async () => {
  // Built-in table hit, no network
  global.fetch = async () => { throw new Error('should not fetch'); };
  let r = await P.resolve('pune'); eq(r.name, 'Pune'); eq(r.lat, 18.5204);
  r = await P.resolve('Pune, Maharashtra'); eq(r.name, 'Pune');

  // Village not in the table → Nominatim
  global.fetch = async (url) => ({ ok: true, json: async () => url.includes('nominatim')
    ? [{ lat: '18.5590', lon: '73.8077', name: 'Aundh', address: { suburb: 'Aundh', state_district: 'Pune', state: 'Maharashtra', country: 'India' } }] : [] });
  r = await P.resolve('Aundh, Pune'); eq(r.name, 'Aundh'); eq(r.lat, 18.559); eq(r.lon, 73.8077); eq(P.offsetFor(r, 2010, 1, 1), 5.5);

  // Nominatim down → Open-Meteo backup with time zone
  global.fetch = async (url) => url.includes('nominatim') ? { ok: false, status: 503 }
    : { ok: true, json: async () => ({ results: [{ name: 'Edison', latitude: 40.5187, longitude: -74.4121, timezone: 'America/New_York', admin1: 'New Jersey', country: 'United States' }] }) };
  r = await P.resolve('Edison'); eq(r.tzName, 'America/New_York'); eq(P.offsetFor(r, 2000, 7, 1, 12, 0), -4);
  console.log('places tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
