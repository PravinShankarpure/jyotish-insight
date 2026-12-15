require('../js/astro.js'); const J = require('../js/jyotish.js');
// Sample: 15 Aug 2010, 10:30 IST, Pune
const c = J.buildChart({year:2010,month:8,day:15,hour:10,minute:30,tz:5.5,lat:18.5204,lon:73.8567});
console.log('Lagna', c.lagna.signName, J.dms(c.lagna.deg), c.lagna.nakshatra.name, 'Moon sign', c.moonSignName);
for (const g in c.planets){const p=c.planets[g];console.log(g.padEnd(8),p.signName.padEnd(12),J.dms(p.deg).padEnd(12),p.nakshatra.name.padEnd(18),'H'+p.house,'KP-H'+p.kpHouse,p.kp.star+'/'+p.kp.sub,p.dignity,p.retro?'R':'',p.combust?'C':'');}
console.log(c.panchang);
console.log('Balance', c.dasha.balance);
console.log(c.yogas.map(y=>y.name));
console.log('KP cusps', c.kp.cusps.slice(1).map(x=>x.signName.slice(0,3)+' '+x.deg.toFixed(1)+' '+x.sub).join(' | '));
console.log('Transits', c.transits.sadeSati, c.transits.planets.Saturn.signName);
