/*
 * voice.js — turns the engine's analysis into an answer that reads like a thoughtful astrologer,
 * not a calculation dump.
 *
 * How a good astrologer answers, and what this file copies:
 *   1. Answer the actual question first, in plain words.
 *   2. Read it against the person's age and stage of life (a 15-year-old asking "when will I get a job"
 *      needs a different answer from a 30-year-old).
 *   3. Weigh the methods (Lagna, Moon, karaka, KP) against each other and say how far they agree,
 *      i.e. how confident to be — instead of listing every factor.
 *   4. Explain the one or two placements that really drive the answer, in everyday meaning,
 *      and notice contradictions (a weak planet in a good house says "opportunity, but build the skill").
 *   5. End with what to do now, one gentle remedy, and keep the jargon in a fold for the curious.
 */
(function (root) {
  'use strict';
  const J = root.Jyotish || require('./jyotish.js');
  const K = root.Knowledge || require('./knowledge.js');
  const I = root.Interpret || require('./interpret.js');
  const PH = root.Parashara || require('./parashara.js');
  const { SIGNS, DIGNITY_SCORE, houseFrom, YEAR_DAYS } = J;
  const fmt = I.fmtDate;
  const nowJD = () => Date.now() / 86400000 + 2440587.5;
  const list = (a) => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;

  // Stable "random" choice so the same question reads the same, but different questions don't sound templated.
  function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
  let rnd = Math.random;
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  /* ---------- Everyday meaning ---------- */
  const PLAIN = {
    career: 'career', business: 'business', income: 'money', marriage: 'marriage', love: 'love life', children: 'children',
    education: 'studies', higherEducation: 'higher studies', family: 'family life', mother: 'relationship with your mother',
    father: 'relationship with your father', siblings: 'siblings', health: 'health and energy', property: 'home and property',
    foreign: 'foreign travel and settling abroad', litigation: 'disputes and competition', spiritual: 'spiritual life'
  };
  // What it means when the planet in charge of a matter goes and sits in house N.
  const LINK = {
    1: 'your own personality and initiative — you will drive this yourself', 2: 'family, savings and the way you speak',
    3: 'your own effort, skills, writing and communication', 4: 'home, comfort, your roots and your schooling',
    5: 'intelligence, creativity and what you study', 6: 'service, competition and steady daily work',
    7: 'partnerships and dealing with people', 8: 'research, hidden matters and sudden turns',
    9: 'higher learning, mentors, travel and luck', 10: 'career and public standing',
    11: 'networks, friends, gains and big goals', 12: 'the house of foreign lands, big institutions and what happens behind the scenes'
  };
  // What each planet is good at, in words a student or parent would use.
  const STRENGTH = {
    Sun: 'leadership, science and responsibility', Moon: 'people, care and the arts', Mars: 'technical, hands-on problem solving',
    Mercury: 'logic, numbers and language', Jupiter: 'big ideas, teaching and theory', Venus: 'design, arts and aesthetics',
    Saturn: 'patient, detailed, practical work', Rahu: 'technology and unconventional fields', Ketu: 'research and deep focus'
  };
  const SHORT = (g) => STRENGTH[g];
  // Same placement, different meaning depending on what is being asked about.
  const IMPL_BY_TOPIC = {
    marriage: { 1: 'you will have a strong say in it', 2: 'family plays a big part in it', 4: 'home and family values sit at the centre of it', 5: 'affection and shared interests matter more than formalities', 6: 'it asks you to work through differences patiently', 8: 'it is deep and transforming, and is built on trust', 9: 'shared values, and perhaps a partner from a good or learned background, matter', 10: 'your partner may be connected with your work or public life', 11: 'it may come through friends or your social circle', 12: 'a partner from a distance or a different background is quite possible, and the marriage asks for some give-and-take with personal space' },
    love: { 12: 'feelings run deep but are often kept private', 6: 'relationships need patience and working through differences', 8: 'relationships tend to be intense and transforming' },
    income: { 1: 'your earnings depend mainly on your own effort and personality', 6: 'income comes through service and steady work, and loans need care', 8: 'money can come in sudden turns — so plan for ups and downs', 12: 'money comes in but also goes out easily — on expenses, travel or foreign links — so saving needs discipline' },
    property: { 6: 'property may involve loans or some paperwork battles', 8: 'property may come suddenly or through inheritance', 12: 'property may come in another city or abroad, or after some expense and effort' },
    children: { 6: 'it may need some patience and care', 8: 'it may come with some delay or a turn of events', 12: 'it may involve some distance or extra expense' },
    education: { 6: 'competitive exams suit you — you do well when you have something to beat', 8: 'research and deep subjects suit you more than rote learning', 12: 'studying in another city or abroad is quite possible' },
    higherEducation: { 6: 'competitive entrance exams can work for you', 8: 'research-oriented study suits you', 12: 'studying in another city or abroad is quite possible' }
  };
  // What it tends to mean in practice when a matter's ruling planet sits in house N.
  const IMPL = {
    1: 'you will shape this yourself rather than wait for it', 2: 'it is closely tied to family, money and how you speak',
    3: 'your own skills and communication will carry it', 4: 'home, comfort and your roots stay close to it',
    5: 'your education and creativity feed straight into it', 6: 'it comes through hard work, service and beating competition',
    7: 'it runs through partnerships and other people', 8: 'it brings sudden turns and suits research or depth',
    9: 'mentors, higher learning and luck help it along', 10: 'it stays bound up with your public life and reputation',
    11: 'friends, networks and big goals feed it', 12: 'it often has an international or big-organisation side — a foreign company, an MNC or a large institution, or travel built into the work'
  };

  function stage(age) {
    if (age < 13) return 'child'; if (age < 18) return 'teen'; if (age < 25) return 'young';
    if (age < 40) return 'adult'; if (age < 60) return 'mid'; return 'senior';
  }

  /* ---------- Reading the analysis like a person ---------- */
  // How far the four methods agree → how sure to be.
  function consensus(a) {
    const avg = (arr) => arr.reduce((s, x) => s + x.score, 0) / (arr.length || 1);
    const lenses = [
      ['your Lagna (ascendant)', avg(a.lag)], ['your Moon sign', avg(a.moon)],
      ['the natural significator', avg(a.kar)], ['KP', a.kp.score]
    ];
    const pos = lenses.filter((l) => l[1] > 0.4), neg = lenses.filter((l) => l[1] < -0.3);
    let level, phrase;
    if (pos.length >= 3 && !neg.length) { level = 'high'; phrase = pick(['All the methods I use point the same way here, so I would hold this with real confidence.', 'This is one of those places where the different methods agree — that is when I trust a reading most.']); }
    else if (neg.length >= 3 && !pos.length) { level = 'high'; phrase = 'The methods agree that this area asks more of you than others do — that is not a "no", it is a "work for it".'; }
    else if (pos.length && neg.length) { level = 'mixed'; phrase = `The methods pull in different directions — ${list(pos.map((l) => l[0]))} ${pos.length > 1 ? 'look' : 'looks'} supportive, while ${list(neg.map((l) => l[0]))} ${neg.length > 1 ? 'are' : 'is'} cautious. So treat this as a tendency, not a verdict: timing and effort will decide a lot.`; }
    else { level = 'moderate'; phrase = pick(['The signals are reasonably consistent, though none of them is dramatic.', 'Nothing in the chart blocks this, and nothing makes it automatic either.']); }
    return { level, phrase, pos, neg };
  }

  // The one placement that matters most for a house, told as a story, contradictions included.
  function lordStory(chart, house, what, topic) {
    const lord = chart.houses[house].lord, p = chart.planets[lord];
    const lh = houseFrom(chart.lagna.sign, p.sign), ds = DIGNITY_SCORE[p.dignity] || 0;
    const goodPlace = [1, 4, 5, 7, 9, 10, 11].includes(lh), badPlace = [6, 8, 12].includes(lh);
    let s = `The planet that runs your ${what} is ${lord}, and it sits in your ${ord(lh)} house — ${LINK[lh].split(' — ')[0]}.`;
    if (lh === house) s += ' That is its own house, which keeps this area steady and in your hands.';
    else s += ` In practice, ${(IMPL_BY_TOPIC[topic] || {})[lh] || IMPL[lh]}.`;
    if (ds >= 1.5 && goodPlace) s += ` ${lord} is also strong here (${p.dignity.toLowerCase()}), which makes this a genuine asset.`;
    else if (ds >= 1.5 && badPlace) s += ` ${lord} is strong in itself but working from a difficult corner, so results come through effort or less obvious routes rather than easily.`;
    else if (ds <= -0.75 && goodPlace) s += ` The catch: ${lord} is weak by sign (${p.dignity.toLowerCase()}) even though it is well placed. In plain words, the opportunity will be there, but the ability needs to be built deliberately.`;
    else if (ds <= -0.75 && badPlace) s += ` ${lord} is also weak by sign, so this is a softer spot in your chart — patience and steady work matter more here than luck.`;
    else if (badPlace && ![6, 8, 12].includes(house) && !(IMPL_BY_TOPIC[topic] || {})[lh]) s += ' That house is a demanding one, so expect to earn this rather than be handed it.';
    if (p.retro && !['Rahu', 'Ketu'].includes(lord)) s += ` ${lord} is retrograde too, which often means a second attempt or a change of course before it settles.`;
    if (p.combust) s += ` It is also very close to the Sun (combust), so you may need to make your own effort more visible.`;
    const ph = PH.analyse(chart), fn = ph.fn[lord], av = ph.av[lord];
    if (fn.role === 'yogakaraka') s += ` For your Lagna, Parashara counts ${lord} as a yogakaraka — the single most fortunate planet you have — which lifts this whole area.`;
    else if (fn.role === 'malefic' && lord !== chart.lagna.lord) s += ` Parashara would also note that ${lord} ${fn.note}, so it tends to deliver with some strings attached.`;
    if (av && av.name === 'Bala') s += ` It sits at the very start of its sign — an "infant" planet in Parashara's terms — so its promise matures slowly and grows with age.`;
    else if (av && av.name === 'Yuva') s += ` It is also at the strongest point of its sign (in its prime), so when it acts, it acts fully.`;
    else if (av && (av.name === 'Mrita' || av.name === 'Vriddha')) s += ` By degree it is ${av.plain} (${av.name} avastha), so its results tend to come quietly or need extra effort to bring out.`;
    return s;
  }

  // Back-to-back favourable periods are one stretch to a human, not two "alternatives".
  function windowsFor(chart, topic, from, to, n) {
    const bw = I.bestWindows(chart, topic, from, to, (n || 3) + 2), merged = [];
    for (const w of bw.good) { const last = merged[merged.length - 1]; if (last && w.start - last.end < 120) { last.end = Math.max(last.end, w.end); last.score = Math.max(last.score, w.score); } else merged.push(Object.assign({}, w)); }
    return { all: bw.all, good: merged.slice(0, n || 3) };
  }
  const ageAt = (chart, jd) => Math.floor((jd - chart.astro.jdUT) / YEAR_DAYS);
  function span(chart, w, withAge) {
    const a1 = ageAt(chart, w.start), a2 = ageAt(chart, w.end);
    return `${fmt(w.start)} – ${fmt(w.end)}` + (withAge ? ` (when you are about ${a1 === a2 ? a1 : a1 + '–' + a2})` : '');
  }
  function overlap(ws1, ws2) {
    const out = [];
    for (const a of ws1) for (const b of ws2) { const s = Math.max(a.start, b.start), e = Math.min(a.end, b.end); if (e - s > 60) out.push({ start: s, end: e, md: a.md, ad: a.ad, best: null }); }
    return out.sort((x, y) => x.start - y.start);
  }

  // What the current dasha means for this matter, in words.
  function nowFor(chart, topic) {
    const cp = I.currentPeriod(chart); if (!cp) return null;
    const s = 0.4 * I.lordPeriodScore(chart, cp.md.lord, topic) + 0.6 * I.lordPeriodScore(chart, cp.ad.lord, topic);
    return { cp, active: s >= 1.2, weak: s < 0.2 };
  }


  /* ======================================================================
   * Methods borrowed from how senior Indian astrologers actually reason
   * ====================================================================== */

  // 1. Promise → Period → Trigger. The trigger is the "double transit": Jupiter and Saturn
  //    both touching a house at once (Jupiter: its sign + 5th/7th/9th; Saturn: its sign + 3rd/7th/10th).
  //    Seen from both Lagna and Moon = strong; from one only = possible.
  const J_OFF = [0, 4, 6, 8], S_OFF = [0, 2, 6, 9];
  const touches = (fromHouse, offs, h) => offs.some((o) => ((fromHouse - 1 + o) % 12) + 1 === h);
  function doubleTransit(chart, jd, h) {
    const t = J.transitAt(chart, jd);
    const lag = touches(t.Jupiter.fromLagna, J_OFF, h) && touches(t.Saturn.fromLagna, S_OFF, h);
    const moon = touches(t.Jupiter.fromMoon, J_OFF, h) && touches(t.Saturn.fromMoon, S_OFF, h);
    return { lag, moon, both: lag && moon, any: lag || moon };
  }
  // Within a dasha window, find the stretch when the trigger is on (stepping month by month).
  function triggerIn(chart, from, to, h) {
    let best = null, cur = null;
    for (let jd = from; jd <= to; jd += 30.44) {
      const d = doubleTransit(chart, jd, h), lvl = d.both ? 2 : d.any ? 1 : 0;
      if (lvl && cur && cur.lvl === lvl) cur.end = jd;
      else { if (cur && (!best || cur.lvl > best.lvl || (cur.lvl === best.lvl && cur.end - cur.start > best.end - best.start))) best = cur; cur = lvl ? { start: jd, end: jd, lvl, d } : null; }
    }
    if (cur && (!best || cur.lvl > best.lvl || (cur.lvl === best.lvl && cur.end - cur.start > best.end - best.start))) best = cur;
    return best;
  }
  // Which houses are "loaded" in a period — used to redirect honestly when the asked-about one is not.
  const HOUSE_TOPIC = { 1: 'yourself — a fresh start or a change in direction', 2: 'money and family', 3: 'skills, effort and short travel', 4: 'home, property and peace of mind', 5: 'studies, creativity and children', 6: 'competition, exams and hard work', 7: 'relationships and partnerships', 8: 'research and deep change', 9: 'higher learning, mentors and long travel', 10: 'career and recognition', 11: 'gains, friends and goals coming true', 12: 'travel abroad and big expenses' };
  const HOUSE_TOPIC_YOUNG = { 1: 'yourself — confidence and a fresh start', 2: 'family and speaking well', 3: 'skills, hobbies and sport', 4: 'home and school life', 5: 'studies and creativity', 6: 'exams and competitions', 7: 'close friendships and teamwork', 9: 'teachers, learning and travel', 10: 'responsibility and recognition', 11: 'friends and achievements', 12: 'travel and time away from home' };
  const houseTopic = (h, age) => (age < 18 ? HOUSE_TOPIC_YOUNG : HOUSE_TOPIC)[h];
  function loadedHouses(chart, from, to) {
    const counts = Array(13).fill(0); let n = 0;
    for (let jd = from; jd <= to; jd += 30.44) { n++; for (let h = 1; h <= 12; h++) { const d = doubleTransit(chart, jd, h); counts[h] += d.both ? 1 : d.any ? 0.5 : 0; } }
    return counts.map((c, h) => ({ h, share: n ? c / n : 0 })).slice(1).filter((x) => x.share >= 0.4).sort((a, b) => b.share - a.share);
  }

  // 2. The Moon decides whether results are felt and actually show up.
  function moonState(chart) {
    const m = chart.planets.Moon, t = chart.panchang.tithiNumber || 15;
    const dark = t >= 27 || t <= 2, bright = t >= 10 && t <= 20;
    const withMalefic = ['Saturn', 'Rahu', 'Ketu'].filter((g) => chart.planets[g].sign === m.sign);
    const ds = DIGNITY_SCORE[m.dignity] || 0;
    const score = (bright ? 1 : dark ? -1 : 0) + ds * 0.5 - withMalefic.length * 0.6;
    return { weak: score <= -0.7, strong: score >= 1, dark, bright, withMalefic };
  }

  // 3. Divisional charts: D9 (inner strength, marriage) and D10 (career).
  function vargaDignity(g, sign) {
    if (!J.EXALT[g]) return 0;
    if (J.EXALT[g][0] === sign) return 2; if ((J.EXALT[g][0] + 6) % 12 === sign) return -2;
    if (J.SIGN_LORD[sign] === g) return 1.5; return 0;
  }
  function vargaNote(chart, g, which) {
    const p = chart.planets[g], d1 = DIGNITY_SCORE[p.dignity] || 0, dv = vargaDignity(g, which === 'D10' ? p.dashamsa : p.navamsa);
    const chartName = which === 'D10' ? 'career chart (D10)' : 'Navamsa (D9)';
    if (dv >= 1.5 && d1 < 1) return `The main chart undersells ${g} — in your ${chartName} it is ${dv === 2 ? 'exalted' : 'in its own sign'}, so this improves noticeably with time and maturity.`;
    if (dv <= -2 && d1 >= 0.5) return `One caution from your ${chartName}: ${g} is weak there, so things can look better on paper than they feel — choose with care rather than in a hurry.`;
    if (dv >= 1.5 && d1 >= 1) return `Your ${chartName} confirms it — ${g} is strong there too.`;
    return '';
  }

  // 4. Jaimini chara karakas: Atmakaraka (soul), Amatyakaraka (career), Darakaraka (spouse).
  function charaKarakas(chart) {
    const order = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].sort((a, b) => chart.planets[b].deg - chart.planets[a].deg);
    return { AK: order[0], AmK: order[1], DK: order[6] };
  }
  const SOUL = {
    Sun: 'learning to lead and stand in your own light without ego', Moon: 'learning emotional balance and caring for others without losing yourself',
    Mars: 'learning to use courage and energy wisely', Mercury: 'learning to use intelligence and words honestly',
    Jupiter: 'growing in wisdom, and guiding or teaching others', Venus: 'learning about love, beauty and the right kind of desire',
    Saturn: 'learning patience, duty and service through steady hard work'
  };
  const SPOUSE = {
    Sun: 'a dignified, self-respecting partner with a strong sense of status', Moon: 'a caring, emotional, family-minded partner',
    Mars: 'an energetic, direct, driven partner', Mercury: 'a communicative, witty, youthful-minded partner',
    Jupiter: 'a wise, principled, well-educated partner', Venus: 'an affectionate, refined partner who values comfort and beauty',
    Saturn: 'a mature, responsible, steady partner — sometimes older, or met later'
  };

  // 5. Check the chart against the person's past (birth-time verification) before trusting timing.
  const PAST_Q = {
    1: 'a fresh personal start — a new look, new confidence, or a big change in how you saw yourself',
    2: 'something about family or money — a family celebration, a change in family finances, or praise for how you speak',
    3: 'more independence and effort — a new skill, sport or hobby, short trips, or something important with a brother or sister',
    4: 'a change at home or school — moving house, changing school, renovating, or a big home-related change',
    5: 'a focus on studies or creativity — important exams, a prize, a new creative passion, or (if an adult) romance or children',
    6: 'competition and hard routine — exams or contests, a demanding schedule, or a rivalry you had to beat',
    7: 'an important relationship or partnership — a close bond, a partner, or a business partnership',
    9: 'travel, a teacher or a lucky break — a long journey or pilgrimage, an inspiring mentor, or good fortune',
    10: 'recognition or responsibility — a position, an award, a job change or a big responsibility',
    11: 'gains and new friends — a new friend circle, a reward, a wish coming true, or a financial gain',
    12: 'distance or expense — travelling far, living away from home, or a period of heavy expenses'
  };
  function pastQuestions(chart) {
    const now = nowJD(), birth = chart.astro.jdUT, start = Math.max(birth + 6 * YEAR_DAYS, now - 16 * YEAR_DAYS);
    const out = [], used = new Set();
    for (const md of chart.dasha.mahadashas) for (const ad of md.sub) {
      if (ad.end > now || ad.start < start || ad.end - ad.start < 150) continue;
      const sig = chart.kp.signifies[ad.lord].all.filter((h) => PAST_Q[h]);
      const loaded = sig.map((h) => ({ h, w: [ad.start + 30, (ad.start + ad.end) / 2, ad.end - 30].filter((jd) => doubleTransit(chart, jd, h).any).length })).sort((a, b) => b.w - a.w);
      const pick1 = loaded.find((x) => !used.has(x.h));
      if (!pick1) continue;
      used.add(pick1.h);
      const young = ageAt(chart, ad.end) < 18;
      const text = young && pick1.h === 7 ? 'a close friendship or an important bond with someone new' : young && pick1.h === 5 ? 'a focus on studies or creativity — important exams, a prize, or a new creative passion' : young && pick1.h === 10 ? 'recognition or responsibility — a position at school, an award, or a big responsibility' : PAST_Q[pick1.h];
      out.push({ id: `${md.lord}-${ad.lord}-${Math.round(ad.start)}`, house: pick1.h, start: ad.start, end: ad.end, period: `${md.lord}–${ad.lord}`, ageFrom: ageAt(chart, ad.start), ageTo: ageAt(chart, ad.end), text });
    }
    return out.sort((a, b) => b.start - a.start).slice(0, 5).sort((a, b) => a.start - b.start);
  }
  // answers: { id: 1 | 0.5 | 0 } (missing = don't remember)
  function pastMatch(answers) {
    const v = Object.values(answers || {}).filter((x) => typeof x === 'number');
    if (v.length < 3) return null;
    const score = v.reduce((a, b) => a + b, 0) / v.length;
    return { score, n: v.length, level: score >= 0.65 ? 'good' : score >= 0.4 ? 'fair' : 'poor' };
  }

  /* ---------- Practical advice by topic and stage of life ---------- */
  function advice(chart, topic, age, a, nextW) {
    const st = stage(age), out = [];
    const prep = nextW ? `the years before ${fmt(nextW.start).split(' ')[1]}` : 'the coming years';
    const fields = topic === 'career' || topic === 'business' ? I.careerFields(chart) : I.educationFields(chart);
    switch (topic) {
      case 'career': case 'business':
        if (st === 'child' || st === 'teen') out.push(`At your age the real work is building the foundation. Lean into subjects connected with ${SHORT(fields[0])} — they line up with where your chart points for a career — and use ${prep} to build skills, not to worry about the job itself.`);
        else if (nextW) out.push(`Use ${prep} to build the skills and contacts that period will reward — when the window opens, the people who are already prepared are the ones who move.`);
        else out.push('Keep building skills and visibility steadily; your chart rewards consistency over big leaps.');
        break;
      case 'education': case 'higherEducation':
        out.push(`Your mind works best with ${SHORT(fields[0])}${fields[1] && fields[1] !== fields[0] ? ', and also ' + SHORT(fields[1]) : ''}. Choose subjects where those strengths count and studying stops feeling like a fight.`);
        if (a.rating <= 2) out.push('Results here come from routine more than talent bursts — short daily study beats last-minute effort for your chart.');
        break;
      case 'income':
        out.push(a.rating >= 4 ? 'Money flows reasonably well for you; the bigger question is keeping it — build a habit of saving a fixed part of whatever comes in.' : 'Money builds slowly and steadily for you rather than in windfalls, so avoid shortcuts and speculative bets; steady saving will do more than chasing quick gains.');
        break;
      case 'marriage': case 'love':
        if (age < 21) out.push('This is still a few years away for you, so take this as a long-range picture rather than something to plan around now.');
        else out.push('Timing shows when the doors open; whether it works depends on choosing someone whose values match yours — no chart replaces that.');
        break;
      case 'children':
        out.push('Treat this as a broad traditional reading. For anything practical about family planning, a doctor is the right guide.');
        break;
      case 'health':
        out.push('This is only a traditional reading of energy and vitality. For any health worry, please see a doctor — that matters far more than the chart.');
        break;
      case 'foreign':
        out.push(a.rating >= 3 ? 'If going abroad is a real goal, prepare the practical side early — entrance and language tests, savings, documents — so you can move when the timing is right.' : 'Travel abroad is more likely than permanent settlement; if settling is your goal, a strong skill or qualification will be your best route.');
        break;
      case 'property':
        out.push('Start saving towards it before the window opens, so that when the right property appears you are ready to decide.');
        break;
      default: break;
    }
    return out;
  }

  function remedyLine(chart, topic) {
    const t = I.TOPICS[topic];
    const cands = [...new Set([chart.houses[t.houses[0]].lord, ...I.karakasFor(chart, topic)])];
    const sorted = cands.sort((x, y) => (DIGNITY_SCORE[chart.planets[x].dignity] || 0) - (DIGNITY_SCORE[chart.planets[y].dignity] || 0));
    const okFor = (g) => !(/spouse|wife|husband/i.test(I.lalKitabFor(chart, [g])[0].remedy) && ['marriage', 'love'].includes(topic));
    const weakest = sorted.find(okFor) || sorted[0];
    let lk = I.lalKitabFor(chart, [weakest])[0];
    if (!okFor(weakest)) lk = { remedy: 'Respect elders and keep your home and clothes clean and fragrant' };
    return `${pick(['If you follow Lal Kitab, one simple thing to try', 'A small traditional remedy, if you like these', 'One Lal Kitab upay worth trying'])}: ${lk.remedy.replace(/\.$/, '')} (this supports ${weakest}). Keep it up for 40–43 days.`;
  }

  /* ---------- Opening line ---------- */
  function yesNoOpening(a, c) {
    const r = a.rating;
    if (r >= 4) return c.level === 'mixed' ? 'Yes, I think so — though not without some twists along the way.' : pick(['Yes — this is one of the stronger areas in your chart.', 'Yes, and quite clearly.']);
    if (r === 3) return pick(['Quite likely, yes — but it is not automatic; timing and effort matter.', 'I would say yes, more likely than not — with the right timing.']);
    if (r === 2) return 'It is possible, but honestly it will not come easily — it needs patience and the right period.';
    return 'Honestly, this is one of the harder areas in your chart. That does not mean "never" — it means it is earned rather than given.';
  }

  /* ---------- Main ---------- */
  function answer(chart, question, opts) {
    opts = opts || {};
    rnd = seeded(question.trim().toLowerCase() + chart.lagna.sign + chart.moonSign);
    const q = I.parseQuestion(question, chart);
    const tech = I.answer(chart, question).text.replace(/^\*\*Question:\*\*.*\n\n/, '');
    const now = nowJD(), age = (now - chart.astro.jdUT) / YEAR_DAYS;
    const name = chart.birth.name ? chart.birth.name.split(' ')[0] : '';
    if (!q.topics.length) return { text: q.timeLabel ? periodAnswer(chart, q, age) : generalAnswer(chart, name), technical: tech };

    // "Study abroad" touches two areas: answer it as one question.
    const abroadStudy = q.topics.includes('foreign') && q.topics.some((t) => t === 'higherEducation' || t === 'education');
    const topic = abroadStudy ? 'higherEducation' : q.topics[0];
    const t = I.TOPICS[topic], what = abroadStudy ? 'studies abroad' : q.compareJobBiz ? 'career' : PLAIN[topic];
    const a = I.analyzeTopic(chart, topic), c = consensus(a);
    const from = q.from, to = q.to;
    let bw = windowsFor(chart, topic, from, to, 4);
    let good = bw.good;
    if (abroadStudy) {
      const fa = I.analyzeTopic(chart, 'foreign'), fw = windowsFor(chart, 'foreign', from, to, 6).good;
      const both = overlap(windowsFor(chart, 'higherEducation', from, to, 6).good, fw);
      good = both.length ? both : good;
      a.rating = Math.round((a.rating + fa.rating) / 2);
    }
    const first = good[0], second = good[1];
    const trig = first ? triggerIn(chart, first.start, first.end, t.cusp) : null;
    const loadedNow = q.timeLabel ? loadedHouses(chart, from, to) : [];
    const out = [];
    const tooYoung = age < t.minAge - 4;

    // 1. Direct answer
    let open = '';
    if (q.kind === 'when' || (q.timeLabel && q.kind !== 'which')) {
      if (first) {
        open = `${q.timeLabel ? `Within ${q.timeLabel}, the` : 'The'} most promising time for your ${what} is **${span(chart, first, true)}**.`;
        if (trig) open += ` The sharpest point inside it is **${fmt(trig.start)}${fmt(trig.end) !== fmt(trig.start) ? ' – ' + fmt(trig.end) : ''}**, when Jupiter and Saturn line up on it together.`;
        if (topic === 'career' && /first|get a job|get job|naukri|job kab/i.test(question) && age < 23) open += ' That fits naturally with finishing your education, so it is a realistic first-job window rather than a late one.';
        if (second && second.start - first.end < 8 * YEAR_DAYS) open += ` If that one slips, the next good stretch is ${span(chart, second, false)}.`;
      } else {
        const later = windowsFor(chart, topic, to, to + 15 * YEAR_DAYS, 1).good[0];
        open = q.timeLabel ? `${cap(q.timeLabel)} is not the strongest time for your ${what} — it looks more like a period of preparation than of results.` : `I do not see a sharply marked period for this soon.`;
        if (later) open += ` The clearer opening comes around **${span(chart, later, true)}**.`;
      }
    } else if (q.kind === 'which') {
      const isEdu = topic === 'education' || topic === 'higherEducation';
      const f = isEdu ? I.educationFields(chart) : I.careerFields(chart), dict = isEdu ? K.EDUCATION : K.CAREER;
      const main = dict[f[0]].split(', ').slice(0, 4);
      open = `If I had to point you one way, it would be towards **${list(main)}** — that is where ${f[0]}, the strongest voice in your ${isEdu ? 'learning' : 'career'} houses, takes you.`;
      if (f[1]) open += ` A good second option, from ${f[1]}: ${list(dict[f[1]].split(', ').slice(0, 3))}.`;
      if (!isEdu && (stage(age) === 'teen' || stage(age) === 'child')) open += ` For subject choices right now, that translates to ${list(K.EDUCATION[f[0]].split(', ').slice(0, 3))}.`;
    } else if (q.kind === 'compare' && q.compareJobBiz) {
      const job = I.analyzeTopic(chart, 'career'), biz = I.analyzeTopic(chart, 'business'), d = biz.total - job.total;
      open = d > 0.4 ? 'Your chart leans towards **business or working for yourself** more than a job.' : d < -0.4 ? 'Your chart leans towards **a job** — a structured career inside an organisation suits you better than running your own business.' : 'Honestly, it is close. The practical path your chart suggests is **a job first, then something of your own alongside it** once you have experience and savings.';
      if (d > 0.4 && age < 30) open += ' Even so, a few years of working for someone else first will make your own venture far safer.';
    } else if (q.kind === 'compare' && q.love) {
      const link = chart.kp.signifies[chart.kp.cusps[7].sub].all.includes(5) || chart.houses[5].lord === chart.houses[7].lord || chart.planets[chart.houses[5].lord].house === 7 || chart.planets[chart.houses[7].lord].house === 5;
      open = link ? 'Your chart leans towards a **love or self-chosen marriage** — the house of romance is linked with the house of marriage.' : 'Your chart leans towards an **arranged or family-introduced match** — romance and marriage are not strongly linked in it, though that can still turn into a match you choose happily.';
    } else {
      open = yesNoOpening(a, c);
      if (first) open += ` The time when it is most likely to come together is ${span(chart, first, true)}.`;
    }
    if (q.timeLabel && !loadedNow.some((x) => x.h === t.cusp)) {
      const alt = loadedNow.find((x) => x.h !== t.cusp && houseTopic(x.h, age));
      if (alt) open += ` To be honest with you, Jupiter and Saturn are not lining up on this area in ${q.timeLabel}. What they *are* activating then is ${houseTopic(alt.h, age)} — that is where I would put your energy in that time.`;
    }
    if (tooYoung && !['education', 'higherEducation', 'family', 'mother', 'father', 'siblings', 'health'].includes(topic)) open = `This is still some years away for you, so take this as a long-range picture. ` + open;
    out.push(open);

    // 2. What I'm seeing
    const see = [];
    if (q.kind === 'compare' && q.compareJobBiz) see.push(lordStory(chart, 10, 'career', 'career'));
    else see.push(lordStory(chart, t.houses[0], abroadStudy ? 'higher studies' : what, topic));
    if (abroadStudy) {
      const r = chart.planets.Rahu.house, l12 = chart.houses[12].lord;
      see.push([9, 12, 7, 3, 10].includes(r) ? `Rahu, the planet of foreign lands, sits in your ${ord(r)} house, which is one of the classic signs of going abroad.` : `${l12}, which rules foreign lands in your chart, sits in your ${ord(chart.planets[l12].house)} house — so abroad is linked with ${LINK[chart.planets[l12].house].split(' — ')[0]}.`);
    }
    if (topic === 'career' && q.govt) {
      const sun = chart.planets.Sun, strong = (DIGNITY_SCORE[sun.dignity] || 0) + ([1, 9, 10, 11].includes(sun.house) ? 1 : 0);
      see.push(strong >= 1.5 ? `For government work the Sun is the key, and yours is in good shape (${sun.dignity.toLowerCase()}, ${ord(sun.house)} house) — public-sector exams are worth a serious try.` : strong >= 0.5 ? 'For government work the Sun is the key; yours is average, so it is achievable, but only with very consistent exam preparation.' : 'For government work the Sun is the key, and yours is not especially strong — private-sector or independent work is likely to reward you faster.');
    }
    if (topic === 'marriage' && chart.yogas.find((y) => y.manglik)) {
      const mg = chart.yogas.find((y) => y.manglik);
      see.push(/cancel/i.test(mg.text) ? 'There is a Manglik placement, but it is cancelled in your chart, so it should not worry you.' : 'There is a Manglik placement. Traditionally families look for a matching chart; it asks for patience and mutual understanding rather than anything frightening.');
    }
    // Ashtakavarga: how many of the 8 planetary "votes" the house gets (average 28)
    const ph = PH.analyse(chart), sav = ph.ak.houseSAV(t.houses[0]);
    if (sav >= 31) see.push(`In Parashara's ashtakavarga scoring, your ${ord(t.houses[0])} house gets ${sav} points against an average of 28 — a sturdy house that holds up well even through difficult transits.`);
    else if (sav <= 24) see.push(`In Parashara's ashtakavarga scoring, your ${ord(t.houses[0])} house gets only ${sav} points against an average of 28 — so this area rewards steady effort more than luck, and good transits matter more for you here.`);
    const kb = ph.kbn.find((x) => t.houses.includes(x.house));
    if (kb) see.push(`One classical subtlety: ${kb.planet} is the natural significator of this area and also sits in its own house (karako bhava nashaya). The old texts say that can make you take the area for granted or delay it, so give it conscious attention.`);
    // Divisional-chart cross-check
    const vg = ['career', 'business'].includes(topic) || q.compareJobBiz ? vargaNote(chart, chart.houses[10].lord, 'D10')
      : ['marriage', 'love'].includes(topic) ? (vargaNote(chart, chart.houses[7].lord, 'D9') || vargaNote(chart, 'Venus', 'D9'))
        : vargaNote(chart, chart.houses[t.houses[0]].lord, 'D9');
    if (vg) see.push(vg);
    // Jaimini angle
    const ck = charaKarakas(chart);
    if (topic === 'marriage' || (topic === 'love' && q.love)) see.push(`In the Jaimini system, the planet that describes your spouse (Darakaraka) is ${ck.DK}, which points to ${SPOUSE[ck.DK]}.`);
    if (q.kind === 'which' && !['education', 'higherEducation'].includes(topic)) {
      const f = I.careerFields(chart);
      see.push(f.includes(ck.AmK) ? `Jaimini's career planet (Amatyakaraka) is also ${ck.AmK} — two separate systems agreeing, which makes me more confident in this direction.` : `Jaimini's career planet (Amatyakaraka), ${ck.AmK}, adds another angle worth keeping open: ${list(K.CAREER[ck.AmK].split(', ').slice(0, 3))}.`);
    }
    see.push(c.phrase);
    out.push(see.join(' '));

    // The three checks: promise, period, trigger
    if (q.kind === 'when' || q.kind === 'yesno' || q.timeLabel) {
      const promise = a.rating >= 4 ? 'clearly yes' : a.rating === 3 ? 'yes' : a.rating === 2 ? 'partly — it needs effort' : 'only weakly';
      const period = first ? `yes, ${fmt(first.start)} – ${fmt(first.end)}` : 'not strongly in this time frame';
      let trigger = trig ? `${trig.lvl === 2 ? 'yes, from both your Lagna and your Moon' : `yes, from your ${trig.d.lag ? 'Lagna' : 'Moon'} (one side only, so a little less certain)`}, ${fmt(trig.start)}${fmt(trig.end) !== fmt(trig.start) ? '–' + fmt(trig.end) : ''}` : first ? 'not clearly within that period, so the result may be smaller or take longer' : 'not in this time frame either';
      if (trig) {
        const tr = J.transitAt(chart, (trig.start + trig.end) / 2), bj = ph.ak.bav.Jupiter[tr.Jupiter.sign], bs = ph.ak.bav.Saturn[tr.Saturn.sign];
        const q2 = bj >= 4 && bs >= 4 ? 'and in your ashtakavarga both are passing through signs where they score well, so the trigger should deliver' : bj <= 3 && bs <= 3 ? 'though in your ashtakavarga both pass through low-scoring signs then, so expect the result in a smaller or more effortful form' : `and Parashara's ashtakavarga gives ${bj >= 4 ? 'Jupiter' : 'Saturn'} good points there, which helps`;
        trigger = trigger + ', ' + q2;
      }
      out.push(`Before timing anything, a careful astrologer checks three things.\n**Promised in your chart?** ${cap(promise)}.\n**Supported by your current period?** ${cap(period)}.\n**Triggered by Jupiter and Saturn?** ${cap(trigger)}.`);
    }
    const ms = moonState(chart);
    const conf = [];
    if (ms.weak) conf.push('Your Moon — the planet that decides how results actually show up in your life — is on the weaker side, so results may arrive a little later than the outer signs suggest. Keeping a calm, steady routine genuinely helps here.');
    if (opts.past && opts.past.level === 'good') conf.push('Your past matched what the chart showed, so I would trust these timings more than usual.');
    else if (opts.past && opts.past.level === 'poor') conf.push('Your past did not match the chart well, which usually means the birth time is a few minutes off — so hold these dates loosely until it is checked.');
    if (conf.length) out.push(conf.join(' '));

    // 3. Where you are now
    const n = nowFor(chart, topic);
    if (n) {
      const per = `${n.cp.md.lord}–${n.cp.ad.lord}`;
      const soon = first && first.start > now && first.start - now < 2 * YEAR_DAYS;
      const inside = first && first.start <= now;
      const fnMd = PH.analyse(chart).fn[n.cp.md.lord], hm = PH.dashaHarmony(chart, n.cp.md.lord, n.cp.ad.lord);
      const extra = fnMd.role === 'yogakaraka' ? ` Worth knowing: this whole ${n.cp.md.lord} period is ruled by your yogakaraka, which classical texts count among the best chapters of a life.`
        : hm.good === false && !tooYoung ? ` One more thing: ${n.cp.ad.lord} sits ${ord(hm.rel)} from ${n.cp.md.lord} in your chart — a classically awkward pairing — so expect some friction or mixed signals until ${fmt(n.cp.ad.end)}. That is a time to be patient, not to force big decisions.` : '';
      if (n.active || inside) out.push(`Right now you are in a ${per} period, which actively supports this — so if something is already in motion, this is the time to push it forward.` + extra);
      else out.push(`Right now you are in a ${per} period, which for your ${what} is more about ${tooYoung || age < t.minAge ? 'growing up into it — exactly as it should be' : 'preparation than results'}${soon ? `, but the door starts opening from ${fmt(first.start)} — not long now` : n.cp.ad.end < (first ? first.start : Infinity) ? `; it changes in ${fmt(n.cp.ad.end)}` : ''}.` + extra);
    }

    // 4. What I'd do
    const adv = advice(chart, q.compareJobBiz ? 'career' : topic, age, a, first);
    if (abroadStudy) adv.push(...advice(chart, 'foreign', age, a, first));
    if (adv.length) out.push('**What I would do:** ' + adv.join(' '));
    out.push(remedyLine(chart, topic));
    if (q.topics.length > 1 && !abroadStudy && q.kind !== 'compare') out.push(`_You also touched on ${list(q.topics.slice(1, 3).map((k) => PLAIN[k]))} — ask about ${q.topics.length > 2 ? 'them' : 'it'} separately and I will look at it properly._`);
    return { text: out.join('\n\n'), technical: tech };
  }
  function ord(n) { return n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'); }

  /* ---------- "How will 2027 be?" ---------- */
  function periodAnswer(chart, q, age) {
    const from = q.from, to = q.to, mid = (from + to) / 2;
    const areas = I.MAIN_AREAS.filter((t) => age + 1 >= I.TOPICS[t].minAge - 2);
    const ranked = areas.map((t) => { const tl = I.timeline(chart, t, from, to).sort((a, b) => b.score - a.score); return { t, s: tl[0] ? tl[0].score : -9, w: tl[0] }; }).filter((x) => x.w).sort((a, b) => b.s - a.s);
    const tr = J.transitAt(chart, mid), jup = tr.Jupiter.fromMoon, sat = tr.Saturn.fromMoon;
    const jGood = [2, 5, 7, 9, 11].includes(jup), sGood = [3, 6, 11].includes(sat), sadeSati = [12, 1, 2].includes(sat);
    const out = [];
    const mood = jGood && sGood ? 'a genuinely good year — both of the big slow planets are on your side' : jGood && !sadeSati ? 'a year with real support behind it, though some things will still need hard work' : sadeSati ? 'a year of responsibility and growing up — Saturn is pressing on your Moon (Sade Sati), so it rewards discipline more than risk' : sGood ? 'a year where effort pays, even if luck is quieter' : 'a steady, building year rather than a dramatic one';
    out.push(`${cap(q.timeLabel)} looks like **${mood}**.`);
    if (ranked.length) {
      const top = ranked.slice(0, 2), sameSpan = top.length === 2 && fmt(top[0].w.start) === fmt(top[1].w.start) && fmt(top[0].w.end) === fmt(top[1].w.end);
      const whole = top[0].w.end - top[0].w.start > 0.8 * (to - from);
      let line = sameSpan ? `The areas that light up most are **${PLAIN[top[0].t]}** and **${PLAIN[top[1].t]}**, ${whole ? 'right through the year' : `especially ${fmt(top[0].w.start)}–${fmt(top[0].w.end)}`}.`
        : `The areas that light up most are ${list(top.map((x) => `**${PLAIN[x.t]}** (strongest ${fmt(x.w.start)}–${fmt(x.w.end)})`))}.`;
      const low = ranked.filter((x) => x.t !== 'health').slice(-1)[0];
      if (ranked.length > 3 && low && !top.includes(low)) line += ` ${cap(PLAIN[low.t])} is quieter — not bad, just not where the momentum is.`;
      out.push(line);
    }
    const changes = [];
    for (const md of chart.dasha.mahadashas) for (const ad of md.sub) if (ad.start > from && ad.start < to) changes.push(`${fmt(ad.start)} (${md.lord}–${ad.lord} begins)`);
    if (changes.length) out.push(`Watch for a shift in tone around ${list(changes.slice(0, 2))} — a new sub-period starts and priorities tend to change with it.`);
    out.push(`**What I would do:** ${jGood ? 'Say yes to opportunities for learning and growth — this is when they stick.' : 'Do not wait for luck; plan the year and keep a steady routine.'} ${sadeSati ? 'Avoid big financial risks and shortcuts.' : ''}`.trim());
    return out.join('\n\n');
  }

  function generalAnswer(chart, name) {
    const ll = chart.lagna.lord, p = chart.planets[ll];
    return [`${name ? name + ', I' : 'I'} could not quite tell which part of life you are asking about, so here is the heart of your chart.`,
      `${K.LAGNA_TRAITS[chart.lagna.sign]} ${K.MOON_TRAITS[chart.moonSign]}`,
      `If I had to sum it up: your energy flows mostly into ${LINK[p.house].split(' — ')[0]}, because ${ll}, the planet that represents you, sits there. At a deeper level, your soul planet (Atmakaraka) is ${charaKarakas(chart).AK} — this life is about ${SOUL[charaKarakas(chart).AK]}.`,
      (() => { const yk = Object.entries(PH.analyse(chart).fn).find(([g, x]) => x.role === 'yogakaraka' && !['Rahu', 'Ketu'].includes(g)); return yk ? `For your Lagna, ${yk[0]} is the yogakaraka — the planet Parashara singles out as your greatest source of good fortune. Its periods and its strengths are worth planning around.` : ''; })(),
      'Ask me something specific — a career choice, a subject, a year, a decision — and I will give you a focused answer.'].filter(Boolean).join('\n\n');
  }

  const Voice = { answer, ord, pastQuestions, pastMatch, charaKarakas, moonState, doubleTransit };
  root.Voice = Voice;
  if (typeof module !== 'undefined' && module.exports) module.exports = Voice;
})(typeof window !== 'undefined' ? window : globalThis);
