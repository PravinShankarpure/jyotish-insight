/*
 * places.js — birthplace → latitude / longitude / time zone.
 * 1. Built-in table of Indian and major world cities (works offline, like a printed panchang's place table).
 * 2. Online lookup through OpenStreetMap Nominatim (backup: Open-Meteo) for any town or village.
 * 3. Time zone from the IANA tz database at the actual birth date, so daylight saving is right.
 */
(function (root) {
  'use strict';
  // UTC offset (hours) of an IANA time zone at a local wall-clock time, from the browser's tz database.
  // Handles daylight saving and historical changes for the actual birth date.
  function offsetAtUTC(tzName, ms) {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tzName, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(ms));
    const v = {}; for (const p of parts) v[p.type] = +p.value;
    return (Date.UTC(v.year, v.month - 1, v.day, v.hour % 24, v.minute, v.second) - ms) / 3600000;
  }
  function tzOffsetAt(tzName, y, m, d, hh, mm) {
    try {
      const wall = Date.UTC(y, m - 1, d, hh || 0, mm || 0);
      let off = offsetAtUTC(tzName, wall);
      off = offsetAtUTC(tzName, wall - off * 3600000); // second pass settles the DST boundary
      return Math.round(off * 3600) / 3600;
    } catch (e) { return null; }
  }

  // name, state/country, lat, lon, IANA time zone (India rows default to Asia/Kolkata)
  const CITIES = [
    ['Pune', 'Maharashtra', 18.5204, 73.8567], ['Mumbai', 'Maharashtra', 19.0760, 72.8777], ['Nagpur', 'Maharashtra', 21.1458, 79.0882], ['Nashik', 'Maharashtra', 19.9975, 73.7898],
    ['Aurangabad (Chh. Sambhajinagar)', 'Maharashtra', 19.8762, 75.3433], ['Solapur', 'Maharashtra', 17.6599, 75.9064], ['Kolhapur', 'Maharashtra', 16.7050, 74.2433], ['Thane', 'Maharashtra', 19.2183, 72.9781],
    ['Satara', 'Maharashtra', 17.6805, 74.0183], ['Sangli', 'Maharashtra', 16.8524, 74.5815], ['Ahmednagar (Ahilyanagar)', 'Maharashtra', 19.0948, 74.7480], ['Amravati', 'Maharashtra', 20.9320, 77.7523],
    ['Akola', 'Maharashtra', 20.7002, 77.0082], ['Jalgaon', 'Maharashtra', 21.0077, 75.5626], ['Latur', 'Maharashtra', 18.4088, 76.5604], ['Nanded', 'Maharashtra', 19.1383, 77.3210],
    ['Ratnagiri', 'Maharashtra', 16.9902, 73.3120], ['Navi Mumbai', 'Maharashtra', 19.0330, 73.0297], ['Baramati', 'Maharashtra', 18.1514, 74.5815], ['Lonavala', 'Maharashtra', 18.7546, 73.4062],
    ['Delhi', 'Delhi', 28.6139, 77.2090], ['New Delhi', 'Delhi', 28.6139, 77.2090], ['Gurugram', 'Haryana', 28.4595, 77.0266], ['Noida', 'Uttar Pradesh', 28.5355, 77.3910], ['Faridabad', 'Haryana', 28.4089, 77.3178],
    ['Bengaluru', 'Karnataka', 12.9716, 77.5946], ['Mysuru', 'Karnataka', 12.2958, 76.6394], ['Mangaluru', 'Karnataka', 12.9141, 74.8560], ['Hubballi', 'Karnataka', 15.3647, 75.1240], ['Belagavi', 'Karnataka', 15.8497, 74.4977],
    ['Chennai', 'Tamil Nadu', 13.0827, 80.2707], ['Coimbatore', 'Tamil Nadu', 11.0168, 76.9558], ['Madurai', 'Tamil Nadu', 9.9252, 78.1198], ['Tiruchirappalli', 'Tamil Nadu', 10.7905, 78.7047], ['Salem', 'Tamil Nadu', 11.6643, 78.1460],
    ['Hyderabad', 'Telangana', 17.3850, 78.4867], ['Warangal', 'Telangana', 17.9689, 79.5941], ['Visakhapatnam', 'Andhra Pradesh', 17.6868, 83.2185], ['Vijayawada', 'Andhra Pradesh', 16.5062, 80.6480], ['Tirupati', 'Andhra Pradesh', 13.6288, 79.4192], ['Guntur', 'Andhra Pradesh', 16.3067, 80.4365],
    ['Kolkata', 'West Bengal', 22.5726, 88.3639], ['Howrah', 'West Bengal', 22.5958, 88.2636], ['Siliguri', 'West Bengal', 26.7271, 88.3953], ['Durgapur', 'West Bengal', 23.5204, 87.3119],
    ['Ahmedabad', 'Gujarat', 23.0225, 72.5714], ['Surat', 'Gujarat', 21.1702, 72.8311], ['Vadodara', 'Gujarat', 22.3072, 73.1812], ['Rajkot', 'Gujarat', 22.3039, 70.8022], ['Bhavnagar', 'Gujarat', 21.7645, 72.1519], ['Gandhinagar', 'Gujarat', 23.2156, 72.6369], ['Jamnagar', 'Gujarat', 22.4707, 70.0577],
    ['Jaipur', 'Rajasthan', 26.9124, 75.7873], ['Jodhpur', 'Rajasthan', 26.2389, 73.0243], ['Udaipur', 'Rajasthan', 24.5854, 73.7125], ['Kota', 'Rajasthan', 25.2138, 75.8648], ['Ajmer', 'Rajasthan', 26.4499, 74.6399], ['Bikaner', 'Rajasthan', 28.0229, 73.3119],
    ['Lucknow', 'Uttar Pradesh', 26.8467, 80.9462], ['Kanpur', 'Uttar Pradesh', 26.4499, 80.3319], ['Varanasi', 'Uttar Pradesh', 25.3176, 82.9739], ['Prayagraj', 'Uttar Pradesh', 25.4358, 81.8463], ['Agra', 'Uttar Pradesh', 27.1767, 78.0081],
    ['Meerut', 'Uttar Pradesh', 28.9845, 77.7064], ['Ghaziabad', 'Uttar Pradesh', 28.6692, 77.4538], ['Gorakhpur', 'Uttar Pradesh', 26.7606, 83.3732], ['Bareilly', 'Uttar Pradesh', 28.3670, 79.4304], ['Aligarh', 'Uttar Pradesh', 27.8974, 78.0880], ['Mathura', 'Uttar Pradesh', 27.4924, 77.6737], ['Ayodhya', 'Uttar Pradesh', 26.7922, 82.1998],
    ['Patna', 'Bihar', 25.5941, 85.1376], ['Gaya', 'Bihar', 24.7914, 85.0002], ['Muzaffarpur', 'Bihar', 26.1209, 85.3647], ['Bhagalpur', 'Bihar', 25.2425, 86.9842],
    ['Bhopal', 'Madhya Pradesh', 23.2599, 77.4126], ['Indore', 'Madhya Pradesh', 22.7196, 75.8577], ['Gwalior', 'Madhya Pradesh', 26.2183, 78.1828], ['Jabalpur', 'Madhya Pradesh', 23.1815, 79.9864], ['Ujjain', 'Madhya Pradesh', 23.1765, 75.7885],
    ['Raipur', 'Chhattisgarh', 21.2514, 81.6296], ['Bilaspur', 'Chhattisgarh', 22.0797, 82.1409], ['Ranchi', 'Jharkhand', 23.3441, 85.3096], ['Jamshedpur', 'Jharkhand', 22.8046, 86.2029], ['Dhanbad', 'Jharkhand', 23.7957, 86.4304],
    ['Bhubaneswar', 'Odisha', 20.2961, 85.8245], ['Cuttack', 'Odisha', 20.4625, 85.8830], ['Puri', 'Odisha', 19.8135, 85.8312], ['Rourkela', 'Odisha', 22.2604, 84.8536],
    ['Guwahati', 'Assam', 26.1445, 91.7362], ['Dibrugarh', 'Assam', 27.4728, 94.9120], ['Shillong', 'Meghalaya', 25.5788, 91.8933], ['Imphal', 'Manipur', 24.8170, 93.9368], ['Agartala', 'Tripura', 23.8315, 91.2868], ['Aizawl', 'Mizoram', 23.7271, 92.7176], ['Kohima', 'Nagaland', 25.6751, 94.1086], ['Itanagar', 'Arunachal Pradesh', 27.0844, 93.6053], ['Gangtok', 'Sikkim', 27.3389, 88.6065],
    ['Chandigarh', 'Chandigarh', 30.7333, 76.7794], ['Ludhiana', 'Punjab', 30.9010, 75.8573], ['Amritsar', 'Punjab', 31.6340, 74.8723], ['Jalandhar', 'Punjab', 31.3260, 75.5762], ['Patiala', 'Punjab', 30.3398, 76.3869],
    ['Dehradun', 'Uttarakhand', 30.3165, 78.0322], ['Haridwar', 'Uttarakhand', 29.9457, 78.1642], ['Nainital', 'Uttarakhand', 29.3919, 79.4542], ['Shimla', 'Himachal Pradesh', 31.1048, 77.1734], ['Dharamshala', 'Himachal Pradesh', 32.2190, 76.3234],
    ['Srinagar', 'Jammu & Kashmir', 34.0837, 74.7973], ['Jammu', 'Jammu & Kashmir', 32.7266, 74.8570], ['Leh', 'Ladakh', 34.1526, 77.5771],
    ['Thiruvananthapuram', 'Kerala', 8.5241, 76.9366], ['Kochi', 'Kerala', 9.9312, 76.2673], ['Kozhikode', 'Kerala', 11.2588, 75.7804], ['Thrissur', 'Kerala', 10.5276, 76.2144],
    ['Panaji', 'Goa', 15.4909, 73.8278], ['Margao', 'Goa', 15.2832, 73.9862], ['Puducherry', 'Puducherry', 11.9416, 79.8083], ['Port Blair', 'Andaman & Nicobar', 11.6234, 92.7265],
    ['Kathmandu', 'Nepal', 27.7172, 85.3240, 'Asia/Kathmandu'], ['Dhaka', 'Bangladesh', 23.8103, 90.4125, 'Asia/Dhaka'], ['Colombo', 'Sri Lanka', 6.9271, 79.8612, 'Asia/Colombo'], ['Karachi', 'Pakistan', 24.8607, 67.0011, 'Asia/Karachi'], ['Lahore', 'Pakistan', 31.5204, 74.3587, 'Asia/Karachi'],
    ['Dubai', 'UAE', 25.2048, 55.2708, 'Asia/Dubai'], ['Singapore', 'Singapore', 1.3521, 103.8198, 'Asia/Singapore'], ['London', 'United Kingdom', 51.5074, -0.1278, 'Europe/London'], ['New York', 'USA', 40.7128, -74.0060, 'America/New_York'], ['San Francisco', 'USA', 37.7749, -122.4194, 'America/Los_Angeles'],
    ['Toronto', 'Canada', 43.6532, -79.3832, 'America/Toronto'], ['Sydney', 'Australia', -33.8688, 151.2093, 'Australia/Sydney'], ['Melbourne', 'Australia', -37.8136, 144.9631, 'Australia/Melbourne']
  ].map(([name, region, lat, lon, tzName]) => ({ name, region, lat, lon, tzName: tzName || 'Asia/Kolkata', country: tzName ? region : 'India', tz: tzName ? tzOffsetAt(tzName, 2000, 1, 1, 12, 0) : 5.5 }));

  function norm(q) { return String(q).toLowerCase().replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function searchLocal(q) {
    q = norm(q); if (!q) return [];
    return CITIES.filter((c) => norm(c.name).includes(q) || norm(c.name + ' ' + c.region).includes(q))
      .sort((a, b) => (norm(a.name).startsWith(q) ? 0 : 1) - (norm(b.name).startsWith(q) ? 0 : 1)).slice(0, 8);
  }

  // Indian Standard Time history: wartime IST+6:30 from 1 Sep 1942 to 15 Oct 1945.
  function indiaOffset(y, m, d) {
    const v = y * 10000 + m * 100 + d;
    return v >= 19420901 && v <= 19451015 ? 6.5 : 5.5;
  }
  function guessOffset(lat, lon, country) {
    if (/india/i.test(country || '') || (lat > 6 && lat < 37.5 && lon > 68 && lon < 97.5 && !country)) return 5.5;
    return Math.round(lon / 15 * 2) / 2;
  }

  // Offset to use for a chosen place at the birth date/time.
  // India keeps the panchang convention (IST, with wartime +6:30); elsewhere the tz database decides.
  function offsetFor(place, y, m, d, hh, mm) {
    if (!place) return null;
    if (/india/i.test(place.country || '')) return y ? indiaOffset(y, m, d) : 5.5;
    if (place.tzName && y) { const o = tzOffsetAt(place.tzName, y, m, d, hh, mm); if (o !== null) return o; }
    return place.tz;
  }

  // Exact IANA time zone for any coordinates (Open-Meteo, free, no key).
  async function lookupTimeZone(lat, lon) {
    const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(4) + '&longitude=' + lon.toFixed(4) + '&timezone=auto&forecast_days=1');
    if (!res.ok) throw new Error('Time zone lookup failed');
    const data = await res.json();
    return data.timezone && data.timezone !== 'GMT' ? data.timezone : null;
  }

  async function searchNominatim(q) {
    const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&q=' + encodeURIComponent(q);
    const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
    if (!res.ok) throw new Error('Place search failed (' + res.status + ')');
    const data = await res.json();
    return data.map((r) => {
      const a = r.address || {}, lat = +r.lat, lon = +r.lon;
      const name = a.city || a.town || a.village || a.hamlet || a.suburb || r.name || q;
      const region = [a.state_district || a.county, a.state, a.country].filter(Boolean).join(', ');
      return { name, region, lat, lon, country: a.country || '', tz: guessOffset(lat, lon, a.country), online: true };
    });
  }
  // Backup geocoder that also returns the time zone.
  async function searchOpenMeteo(q) {
    const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=' + encodeURIComponent(q.split(',')[0].trim()));
    if (!res.ok) throw new Error('Place search failed (' + res.status + ')');
    const data = await res.json();
    return (data.results || []).map((r) => ({ name: r.name, region: [r.admin2, r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude, country: r.country || '', tzName: r.timezone, tz: guessOffset(r.latitude, r.longitude, r.country), online: true }));
  }
  async function searchOnline(q) {
    let out = [];
    try { out = await searchNominatim(q); } catch (e) { /* fall through to backup */ }
    if (!out.length) out = await searchOpenMeteo(q);
    return out;
  }

  // Best single match for a typed place: built-in table first, then online.
  async function resolve(q) {
    const local = searchLocal(q);
    const exact = local.find((c) => norm(c.name) === norm(q) || norm(c.name + ' ' + c.region) === norm(q));
    if (exact) return exact;
    const online = await searchOnline(q);
    return online[0] || local[0] || null;
  }

  const Places = { CITIES, searchLocal, searchOnline, resolve, lookupTimeZone, tzOffsetAt, offsetFor, indiaOffset, guessOffset };
  root.Places = Places;
  if (typeof module !== 'undefined' && module.exports) module.exports = Places;
})(typeof window !== 'undefined' ? window : globalThis);
