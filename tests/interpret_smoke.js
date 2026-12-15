require('../js/astro.js'); const J=require('../js/jyotish.js'); require('../js/knowledge.js'); const I=require('../js/interpret.js');
const c = J.buildChart({year:2010,month:8,day:15,hour:10,minute:30,tz:5.5,lat:18.5204,lon:73.8567,place:'Pune'});
const r = I.fullReport(c);
console.log(r.personality,'\n'); console.log(r.current.text,'\n');
console.log(r.areas.career.text,'\n'); console.log(r.areas.marriage.text.slice(0,1500),'\n');
console.log('EVENTS', r.events.map(e=>e.title+' '+I.fmtDate(e.start)).join(' | '));
for (const q of ['When will I get married?','Which career suits me?','Will I study abroad?','How will 2027 be?','Will I get a government job?','Should I do business or job?','When will I buy a house?','Love marriage or arranged?','What should I study after 10th?'])
  { const a=I.answer(c,q); console.log('\n====',q,'→',a.topic); console.log(a.text.split('\n\n').slice(0,3).join('\n')); }
console.log(I.llmContext(c,r).length);
