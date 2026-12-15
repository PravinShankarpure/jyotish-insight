// node tests/voice_smoke.js — human-voice answers across many charts and questions must not crash or leak "undefined"
for (const f of ['astro', 'jyotish', 'parashara', 'knowledge', 'interpret']) require('../js/' + f + '.js');
const J = require('../js/jyotish.js'), V = require('../js/voice.js');
const Qs = ['When will I get a job?', 'Which career suits me?', 'Job or business?', 'What should I study after 10th?', 'Will I study abroad?', 'When will I get married?', 'Love or arranged marriage?', 'When will I buy a house?', 'How will next year be?', 'Will I get a government job?', 'How is my money in the next 5 years?', 'When will I have children?', 'How is my health?', 'Will 2029 be good for career?', 'hello', 'Will I settle in Canada?'];
let n = 0, bad = 0, seed = 7; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
for (let i = 0; i < 40; i++) {
  const c = J.buildChart({ year: 1955 + Math.floor(r() * 65), month: 1 + Math.floor(r() * 12), day: 1 + Math.floor(r() * 28), hour: Math.floor(r() * 24), minute: Math.floor(r() * 60), tz: 5.5, lat: 8 + r() * 25, lon: 70 + r() * 20, gender: r() > .5 ? 'female' : 'male' });
  for (const q of Qs) { n++; const a = V.answer(c, q); if (/undefined|NaN|null/.test(a.text) || a.text.length < 80) { bad++; console.log('BAD', q, a.text.slice(0, 300)); } }
}
console.log(`voice smoke: ${n - bad}/${n} answers clean`); if (bad) process.exit(1);
