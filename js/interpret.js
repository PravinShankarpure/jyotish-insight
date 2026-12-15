/*
 * interpret.js — the analysis engine.
 * Combines four lenses for every life area and explains its reasoning:
 *   1. Lagna (Parashari) — house, lord, occupants, aspects, karaka from the Ascendant
 *   2. Chandra Lagna — the same reading from the Moon sign
 *   3. KP — cusp sub-lord promise and dasha-lord significations for timing
 *   4. Lal Kitab — planet-in-house effects and practical remedies
 * Then times events with Vimshottari dasha + Jupiter/Saturn transits.
 */
(function (root) {
  'use strict';
  const J = root.Jyotish || require('./jyotish.js');
  const K = root.Knowledge || require('./knowledge.js');
  const Astro = root.Astro || require('./astro.js');
  const PH = root.Parashara || require('./parashara.js');
  const { SIGNS, SIGN_LORD, DIGNITY_SCORE, houseFrom, YEAR_DAYS } = J;

  const TOPICS = {
    career: { label: 'Career & profession', houses: [10], helpers: [6, 11, 2], karakas: ['Sun', 'Saturn', 'Mercury'], cusp: 10, pos: [2, 6, 10, 11], neg: [5, 8, 12], minAge: 18, maxAge: 65,
      kw: ['career', 'job', 'naukri', 'profession', 'work', 'promotion', 'office', 'boss', 'employment', 'occupation', 'field', 'role', 'appraisal', 'salary hike', 'interview', 'placement', 'government job', 'govt', 'sarkari', 'upsc', 'civil service', 'resign', 'switch'] },
    business: { label: 'Business & self-employment', houses: [7, 10], helpers: [11, 3], karakas: ['Mercury', 'Jupiter'], cusp: 7, pos: [2, 7, 10, 11], neg: [6, 8, 12], minAge: 20, maxAge: 70,
      kw: ['business', 'startup', 'own company', 'entrepreneur', 'partnership', 'shop', 'dhandha', 'vyapar', 'self employed', 'self-employed', 'venture'] },
    income: { label: 'Income & wealth', houses: [2, 11], helpers: [9, 5], karakas: ['Jupiter', 'Venus'], cusp: 11, pos: [2, 6, 11], neg: [5, 8, 12], minAge: 16, maxAge: 90,
      kw: ['money', 'income', 'wealth', 'rich', 'finance', 'financial', 'paisa', 'dhan', 'savings', 'earn', 'earning', 'profit', 'investment', 'invest', 'stock', 'lottery', 'debt', 'loan', 'karz'] },
    marriage: { label: 'Marriage & partnership', houses: [7], helpers: [2, 11], karakas: ['Venus'], cusp: 7, pos: [2, 7, 11], neg: [1, 6, 10], minAge: 21, maxAge: 50,
      kw: ['marriage', 'marry', 'married', 'wedding', 'spouse', 'wife', 'husband', 'shaadi', 'shadi', 'vivah', 'life partner', 'engagement', 'match', 'divorce', 'rishta'] },
    love: { label: 'Love & relationships', houses: [5, 7], helpers: [11], karakas: ['Venus', 'Moon'], cusp: 5, pos: [5, 7, 11], neg: [1, 6, 10, 12], minAge: 16, maxAge: 60,
      kw: ['love', 'relationship', 'boyfriend', 'girlfriend', 'crush', 'romance', 'affair', 'pyaar', 'prem', 'love marriage', 'breakup', 'dating'] },
    children: { label: 'Children', houses: [5], helpers: [2, 11, 9], karakas: ['Jupiter'], cusp: 5, pos: [2, 5, 11], neg: [1, 4, 10], minAge: 23, maxAge: 48,
      kw: ['child', 'children', 'kid', 'kids', 'baby', 'son', 'daughter', 'progeny', 'santan', 'bachche', 'bacha', 'pregnan', 'conceive'] },
    education: { label: 'Education & learning', houses: [4, 5, 9], helpers: [2, 11], karakas: ['Mercury', 'Jupiter'], cusp: 4, pos: [4, 9, 11], neg: [3, 8, 12], minAge: 4, maxAge: 30,
      kw: ['education', 'study', 'studies', 'exam', 'exams', 'college', 'school', 'degree', 'padhai', 'shiksha', 'marks', 'board', 'jee', 'neet', 'admission', 'course', 'subject', 'stream', 'university', 'masters', 'phd', 'mba', 'olympiad', 'competitive'] },
    higherEducation: { label: 'Higher education', houses: [9, 5], helpers: [4, 11], karakas: ['Jupiter', 'Mercury'], cusp: 9, pos: [4, 9, 11], neg: [3, 8, 12], minAge: 16, maxAge: 35,
      kw: ['higher education', 'higher studies', 'masters', 'phd', 'abroad study', 'study abroad', 'postgraduate', 'mba', 'research'] },
    family: { label: 'Family & home life', houses: [2, 4], helpers: [11, 9], karakas: ['Moon', 'Jupiter'], cusp: 4, pos: [2, 4, 11], neg: [6, 8, 12], minAge: 0, maxAge: 90,
      kw: ['family', 'parents', 'home life', 'parivar', 'ghar', 'household', 'relatives', 'in-laws', 'in laws'] },
    mother: { label: 'Mother', houses: [4], helpers: [], karakas: ['Moon'], cusp: 4, pos: [4, 11], neg: [3, 6, 8], minAge: 0, maxAge: 90, kw: ['mother', 'mom', 'mummy', 'maa', 'mata'] },
    father: { label: 'Father', houses: [9], helpers: [10], karakas: ['Sun'], cusp: 9, pos: [9, 10, 11], neg: [8, 4, 2], minAge: 0, maxAge: 90, kw: ['father', 'dad', 'papa', 'pita'] },
    siblings: { label: 'Siblings', houses: [3, 11], helpers: [], karakas: ['Mars'], cusp: 3, pos: [3, 11], neg: [2, 8, 12], minAge: 0, maxAge: 90, kw: ['brother', 'sister', 'sibling', 'bhai', 'behen', 'didi'] },
    health: { label: 'Health & vitality', houses: [1], helpers: [5, 11], karakas: ['Sun', 'Moon'], cusp: 1, pos: [1, 5, 11], neg: [6, 8, 12], minAge: 0, maxAge: 100,
      kw: ['health', 'illness', 'disease', 'sick', 'hospital', 'surgery', 'swasthya', 'fitness', 'stress', 'sleep', 'energy'] },
    property: { label: 'Property, home & vehicles', houses: [4], helpers: [11, 2], karakas: ['Mars', 'Venus'], cusp: 4, pos: [4, 11, 12], neg: [3, 5, 10], minAge: 22, maxAge: 80,
      kw: ['property', 'house', 'flat', 'apartment', 'land', 'plot', 'real estate', 'makaan', 'zameen', 'vehicle', 'car', 'bike', 'gaadi'] },
    foreign: { label: 'Foreign travel & settlement', houses: [12, 9], helpers: [3, 7], karakas: ['Rahu', 'Saturn'], cusp: 12, pos: [3, 9, 12], neg: [2, 4, 11], minAge: 14, maxAge: 70,
      kw: ['foreign', 'abroad', 'overseas', 'videsh', 'usa', 'america', 'uk', 'canada', 'australia', 'germany', 'europe', 'visa', 'immigrat', 'settle', 'travel', 'relocat', 'pr '] },
    litigation: { label: 'Disputes & competition', houses: [6], helpers: [11, 3], karakas: ['Mars', 'Saturn'], cusp: 6, pos: [3, 6, 11], neg: [5, 8, 12], minAge: 18, maxAge: 90,
      kw: ['court', 'case', 'legal', 'litigation', 'dispute', 'enemy', 'enemies', 'competition', 'competitor', 'rival', 'police'] },
    spiritual: { label: 'Spiritual growth', houses: [9, 12], helpers: [5], karakas: ['Jupiter', 'Ketu'], cusp: 12, pos: [5, 9, 12], neg: [2, 6, 11], minAge: 10, maxAge: 100,
      kw: ['spiritual', 'meditation', 'god', 'moksha', 'religion', 'dharma', 'pilgrimage', 'guru', 'karma'] }
  };
  const MAIN_AREAS = ['career', 'income', 'education', 'marriage', 'children', 'family', 'health', 'property', 'foreign'];

  const fmtDate = (jd) => { const f = Astro.fromJulianDay(jd); return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][f.month - 1]} ${f.year}`; };
  const yearOf = (jd) => Astro.fromJulianDay(jd).year;
  const nowJD = () => Date.now() / 86400000 + 2440587.5;
  const list = (arr) => arr.length <= 1 ? (arr[0] || '') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
  const ord = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

  /* ---------- Parashari house strength from a reference sign ---------- */
  function houseStrength(chart, h, refSign, refLabel) {
    const P = chart.planets, reasons = [];
    const sign = (refSign + h - 1) % 12, lord = SIGN_LORD[sign], lp = P[lord];
    const lordHouse = houseFrom(refSign, lp.sign);
    let score = 0;
    const ds = DIGNITY_SCORE[lp.dignity] || 0; score += ds;
    const dPhrase = { Exalted: 'exalted', Moolatrikona: 'in its moolatrikona sign', 'Own sign': 'in its own sign', Friendly: 'in a friendly sign', Neutral: 'in a neutral sign', Enemy: 'in an inimical sign', Debilitated: 'debilitated' }[lp.dignity];
    let place = 0;
    if ([1, 4, 7, 10, 5, 9].includes(lordHouse)) place = 1; else if ([2, 11].includes(lordHouse)) place = 0.5; else if ([6, 8, 12].includes(lordHouse)) place = [6, 8, 12].includes(h) ? 0.5 : -1;
    score += place;
    reasons.push(`${ord(h)} lord ${lord} is ${dPhrase} in the ${ord(lordHouse)} ${refLabel === 'Moon' ? 'from the Moon' : 'house'}${place > 0 ? ' (well placed)' : place < 0 ? ' (a dusthana, so results need effort)' : ''}`);
    if (lp.combust) { score -= 0.5; reasons.push(`${lord} is combust (too close to the Sun), weakening its delivery`); }
    if (lp.retro && !['Rahu', 'Ketu'].includes(lord)) reasons.push(`${lord} is retrograde: results come after reconsideration or a second attempt`);
    const occ = J.SIGNS.length && Object.values(P).filter((p) => p.sign === sign).map((p) => p.name);
    const upachaya = [3, 6, 10, 11].includes(h);
    for (const g of occ) {
      if (g === lord) continue;
      if (J.NATURAL_BENEFIC[g]) { score += 0.75 * J.NATURAL_BENEFIC[g] + 0.25 * (DIGNITY_SCORE[P[g].dignity] || 0); reasons.push(`${g} occupies it, adding ${K.PLANET_NATURE[g].split(',')[0]} support`); }
      else if (J.NATURAL_MALEFIC[g]) {
        if (upachaya) { score += 0.5; reasons.push(`${g} in this upachaya house gives drive and gradual growth`); }
        else { score -= 0.6 * J.NATURAL_MALEFIC[g]; reasons.push(`${g} occupies it, bringing pressure or delays`); }
      }
    }
    // aspects (whole-sign) onto this house
    for (const g of Object.keys(P)) {
      const ph = houseFrom(refSign, P[g].sign); if (ph === h) continue;
      const offs = { Mars: [4, 7, 8], Jupiter: [5, 7, 9], Saturn: [3, 7, 10], Rahu: [5, 7, 9], Ketu: [5, 7, 9] }[g] || [7];
      if (!offs.some((o) => ((ph - 1 + o - 1) % 12) + 1 === h)) continue;
      if (g === 'Jupiter') { score += 0.8; reasons.push('Jupiter aspects it — a protective blessing'); }
      else if (g === 'Venus') score += 0.3;
      else if (g === 'Mercury') score += 0.15;
      else if (['Saturn', 'Mars', 'Rahu'].includes(g) && !upachaya) { score -= 0.35; reasons.push(`${g} aspects it, adding friction`); }
    }
    return { score, reasons, lord, sign };
  }

  function karakaStrength(chart, g) {
    const p = chart.planets[g]; let s = DIGNITY_SCORE[p.dignity] || 0; const r = [];
    if ([1, 4, 7, 10, 5, 9].includes(p.house)) s += 0.5; else if ([6, 8, 12].includes(p.house)) s -= 0.5;
    if (p.combust) s -= 0.5;
    r.push(`${g} (${p.dignity.toLowerCase()}, ${ord(p.house)} house${p.combust ? ', combust' : ''}${p.retro && !['Rahu', 'Ketu'].includes(g) ? ', retrograde' : ''})`);
    return { score: s, reasons: r };
  }

  /* ---------- KP ---------- */
  function kpPromise(chart, cusp, pos, neg) {
    const kp = chart.kp, csl = kp.cusps[cusp].sub, sig = kp.signifies[csl];
    const star = chart.planets[csl].kp.star;
    const pS = sig.viaStar.filter((h) => pos.includes(h)), nS = sig.viaStar.filter((h) => neg.includes(h));
    const pO = sig.own.filter((h) => pos.includes(h) && !pS.includes(h)), nO = sig.own.filter((h) => neg.includes(h) && !nS.includes(h));
    const score = 1.0 * pS.length - 0.8 * nS.length + 0.5 * pO.length - 0.4 * nO.length;
    const verdict = score >= 1.5 ? 'clearly promised' : score >= 0.5 ? 'promised, with some conditions or delay' : score > -0.5 ? 'mixed — needs supportive dasha' : 'weak or delayed';
    const text = `KP: the ${ord(cusp)} cusp sub-lord is ${csl}. Through its star-lord ${star} it signifies houses ${sig.viaStar.join(', ') || '—'}, and by its own position/ownership ${sig.own.join(', ') || '—'}. ` +
      `Favourable houses for this matter are ${pos.join(', ')}; obstructing houses are ${neg.join(', ')}. Verdict: ${verdict}.`;
    return { csl, star, score, verdict, text, posHits: [...pS, ...pO], negHits: [...nS, ...nO] };
  }

  function lordPeriodScore(chart, lord, topic) {
    const t = TOPICS[topic], sig = chart.kp.signifies[lord];
    let s = 0;
    for (const h of sig.viaStar) { if (t.pos.includes(h)) s += 1; if (t.neg.includes(h)) s -= 0.7; }
    for (const h of sig.own) { if (sig.viaStar.includes(h)) continue; if (t.pos.includes(h)) s += 0.5; if (t.neg.includes(h)) s -= 0.3; }
    if (karakasFor(chart, topic).includes(lord)) s += 0.5;
    // BPHS ch. 34: functional nature by Lagna; ch. 45: a planet's "age" scales what it can deliver
    const ph = PH.analyse(chart), fn = ph.fn[lord];
    s += { yogakaraka: 0.8, benefic: 0.3, mixed: 0, neutral: 0, malefic: -0.4 }[fn.role] || 0;
    const av = ph.av[lord]; if (av && s > 0) s *= 0.75 + 0.25 * Math.max(av.share, 0.2) / 1;
    // Parashari link: lord rules / occupies / aspects main house from Lagna
    const P = chart.planets[lord];
    for (const h of t.houses) {
      if (chart.houses[h].lord === lord) s += 0.6;
      if (P.house === h) s += 0.5;
    }
    return s;
  }

  function karakasFor(chart, topic) {
    const t = TOPICS[topic];
    if (topic === 'marriage') { const g = chart.birth.gender; return g === 'female' ? ['Jupiter'] : g === 'male' ? ['Venus'] : ['Venus', 'Jupiter']; }
    return t.karakas;
  }

  function jupiterSupports(chart, jd, house) {
    const tr = J.transitAt(chart, jd).Jupiter;
    const hits = (from) => [0, 4, 6, 8].some((o) => ((from - 1 + o) % 12) + 1 === house);
    return hits(tr.fromLagna) || hits(tr.fromMoon);
  }
  function saturnSupports(chart, jd, house) {
    const tr = J.transitAt(chart, jd).Saturn;
    const hits = (from) => [0, 2, 6, 9].some((o) => ((from - 1 + o) % 12) + 1 === house);
    return hits(tr.fromLagna) || hits(tr.fromMoon);
  }

  /* ---------- Timing ---------- */
  function timeline(chart, topic, fromJD, toJD) {
    const t = TOPICS[topic], birth = chart.astro.jdUT;
    const minJD = birth + t.minAge * YEAR_DAYS, maxJD = birth + t.maxAge * YEAR_DAYS;
    const a = Math.max(fromJD, minJD), b = Math.min(toJD, maxJD);
    const out = [];
    if (a >= b) return out;
    const mdCache = {};
    for (const md of chart.dasha.mahadashas) {
      if (md.end < a || md.start > b) continue;
      const mdS = mdCache[md.lord] ?? (mdCache[md.lord] = lordPeriodScore(chart, md.lord, topic));
      for (const ad of md.sub) {
        if (ad.end < a || ad.start > b) continue;
        const adS = lordPeriodScore(chart, ad.lord, topic);
        const mid = (Math.max(ad.start, a) + Math.min(ad.end, b)) / 2;
        let tr = 0; const trNotes = [];
        if (jupiterSupports(chart, mid, t.cusp)) { tr += 0.6; trNotes.push(`Jupiter's transit touches the ${ord(t.cusp)} house`); }
        if (['marriage', 'children', 'property', 'career'].includes(topic) && saturnSupports(chart, mid, t.cusp)) { tr += 0.3; trNotes.push(`Saturn's transit also activates the ${ord(t.cusp)} house (double transit)`); }
        const harm = PH.dashaHarmony(chart, md.lord, ad.lord);
        const score = 0.4 * mdS + 0.6 * adS + tr + (harm.good === false ? -0.3 : harm.good ? 0.1 : 0);
        // best pratyantar inside
        let best = null;
        for (const pd of ad.sub || []) {
          if (pd.end < a || pd.start > b) continue;
          const ps = lordPeriodScore(chart, pd.lord, topic);
          if (!best || ps > best.score) best = { lord: pd.lord, start: Math.max(pd.start, a), end: Math.min(pd.end, b), score: ps };
        }
        out.push({ md: md.lord, ad: ad.lord, start: Math.max(ad.start, a), end: Math.min(ad.end, b), score, mdS, adS, transit: trNotes, best });
      }
    }
    return out;
  }
  function bestWindows(chart, topic, fromJD, toJD, n) {
    const tl = timeline(chart, topic, fromJD, toJD);
    const good = tl.filter((w) => w.score >= 1.2 && w.end - w.start >= 45).sort((x, y) => y.score - x.score).slice(0, n || 4).sort((x, y) => x.start - y.start);
    return { all: tl, good };
  }
  function explainWindow(chart, w, topic) {
    const t = TOPICS[topic], s = chart.kp.signifies;
    const hits = (g) => s[g].all.filter((h) => t.pos.includes(h));
    const parts = [`${w.md}–${w.ad} period (${fmtDate(w.start)} to ${fmtDate(w.end)})`];
    const why = [];
    if (hits(w.ad).length) why.push(`${w.ad} signifies houses ${hits(w.ad).join(', ')}`);
    if (hits(w.md).length && w.md !== w.ad) why.push(`${w.md} signifies ${hits(w.md).join(', ')}`);
    why.push(...w.transit);
    let txt = parts[0] + (why.length ? ': ' + why.join('; ') : '');
    if (w.best && w.best.score > 0.8) txt += `. Sharpest sub-window: ${w.best.lord} pratyantar, ${fmtDate(w.best.start)}–${fmtDate(w.best.end)}`;
    return txt + '.';
  }

  /* ---------- Topic analysis ---------- */
  function analyzeTopic(chart, topic) {
    const t = TOPICS[topic];
    const lag = t.houses.map((h) => houseStrength(chart, h, chart.lagna.sign, 'Lagna'));
    const moon = t.houses.map((h) => houseStrength(chart, h, chart.moonSign, 'Moon'));
    const kar = karakasFor(chart, topic).map((g) => karakaStrength(chart, g));
    const kp = kpPromise(chart, t.cusp, t.pos, t.neg);
    const avg = (arr) => arr.reduce((s, x) => s + x.score, 0) / (arr.length || 1);
    const total = 0.35 * avg(lag) + 0.2 * avg(moon) + 0.2 * avg(kar) + 0.25 * kp.score;
    const rating = total >= 1.6 ? 5 : total >= 0.9 ? 4 : total >= 0.25 ? 3 : total >= -0.4 ? 2 : 1;
    const label = ['', 'Challenging — needs sustained effort', 'Mixed — results after effort and right timing', 'Moderate to good', 'Strong', 'Excellent'][rating];
    return { topic, label: t.label, rating, ratingLabel: label, total, lag, moon, kar, kp };
  }

  function careerFields(chart) {
    const P = chart.planets, w = {};
    const add = (g, x) => { w[g] = (w[g] || 0) + x; };
    add(chart.houses[10].lord, 3);
    chart.houses[10].occupants.forEach((g) => add(g, 2));
    chart.houses[10].aspectedBy.forEach((g) => add(g, 0.5));
    add(SIGN_LORD[chart.lagna.dashamsa], 2);
    add(SIGN_LORD[(chart.moonSign + 9) % 12], 1);
    Object.values(P).filter((p) => p.houseFromMoon === 10).forEach((p) => add(p.name, 1));
    add(chart.kp.cusps[10].sub, 1.5);
    for (const g in w) w[g] *= 1 + 0.15 * (DIGNITY_SCORE[P[g].dignity] || 0);
    return Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
  }
  function educationFields(chart) {
    const w = {}; const add = (g, x) => { w[g] = (w[g] || 0) + x; };
    add(chart.houses[5].lord, 2.5); chart.houses[5].occupants.forEach((g) => add(g, 2));
    add(chart.houses[4].lord, 1); add(chart.houses[9].lord, 1); chart.houses[4].occupants.forEach((g) => add(g, 1));
    add(chart.kp.cusps[4].sub, 1); add('Mercury', 0.5 + 0.3 * (DIGNITY_SCORE[chart.planets.Mercury.dignity] || 0));
    return Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
  }

  function lalKitabFor(chart, planets) {
    return planets.map((g) => {
      const h = chart.planets[g].house, e = K.LAL_KITAB[g][h];
      return { planet: g, house: h, status: chart.lalKitab.planets[g].status, effect: e[0], remedy: e[1] };
    });
  }
  function weakestPlanets(chart, n) {
    const P = chart.planets;
    const s = (g) => (DIGNITY_SCORE[P[g].dignity] || 0) + ([6, 8, 12].includes(P[g].house) ? -1 : 0) + (P[g].combust ? -0.5 : 0) + (chart.lalKitab.planets[g].status.startsWith('Neecha') ? -1 : 0);
    return Object.keys(P).sort((a, b) => s(a) - s(b)).slice(0, n || 3);
  }

  /* ---------- Narrative writer ---------- */
  function narrateTopic(chart, topic, opts) {
    opts = opts || {};
    const a = analyzeTopic(chart, topic), t = TOPICS[topic];
    const lines = [];
    const h = t.houses[0];
    lines.push(`**${a.label}: ${'★'.repeat(a.rating)}${'☆'.repeat(5 - a.rating)} (${a.ratingLabel})**`);
    const L = a.lag[0];
    lines.push(`From your Lagna (${chart.lagna.signName}), the ${ord(h)} house falls in ${SIGNS[L.sign]}. ${capital(L.reasons.slice(0, 4).join('; '))}.`);
    const M = a.moon[0];
    lines.push(`From your Moon sign (${chart.moonSignName}, Chandra Lagna), the ${ord(h)} house is ${SIGNS[M.sign]}: ${M.reasons[0]}${M.score >= L.score + 0.75 ? ' — this view is stronger, so your mind and circumstances naturally support this area' : M.score <= L.score - 0.75 ? ' — weaker than the Lagna view, so emotional ease comes later than outer results' : ''}.`);
    lines.push(`Karaka (significator): ${a.kar.map((k) => k.reasons[0]).join(', ')}.`);
    lines.push(a.kp.text);
    if (topic === 'career') {
      const f = careerFields(chart);
      lines.push(`Most suitable fields (from 10th lord, 10th-house planets, D10 and the 10th cusp sub-lord — ${list(f)}): ${f.map((g) => K.CAREER[g]).join('; ')}.`);
      const jobVsBiz = analyzeTopic(chart, 'business').total - a.total;
      lines.push(jobVsBiz > 0.4 ? 'Business/self-employment indicators are stronger than service indicators — consider your own venture or a partnership after gaining experience.' : jobVsBiz < -0.4 ? 'Service/employment indicators are stronger than business ones — a structured career in an organisation suits you better.' : 'Job and business indicators are balanced — a job first, then an independent line alongside it, works well.');
    }
    if (topic === 'education') {
      const f = educationFields(chart);
      lines.push(`Subjects that suit your mind (${list(f)}): ${f.map((g) => K.EDUCATION[g]).join('; ')}.`);
      const hi = analyzeTopic(chart, 'higherEducation');
      lines.push(`Higher education: ${hi.kp.verdict} (9th cusp sub-lord ${hi.kp.csl}).`);
    }
    if (topic === 'marriage') {
      const mg = chart.yogas.find((y) => y.manglik);
      if (mg) lines.push(`${mg.name}: ${mg.text}`);
      const d9 = SIGNS[chart.lagna.navamsa], d9l = SIGN_LORD[chart.lagna.navamsa];
      lines.push(`Navamsa (D9) Lagna is ${d9}, ruled by ${d9l}; Venus is in ${SIGNS[chart.planets.Venus.navamsa]} in D9${chart.planets.Venus.navamsa === J.EXALT.Venus[0] ? ' (vargottama-level strength)' : ''}. ${spouseNature(chart)}`);
    }
    if (topic === 'children') lines.push(`Jupiter (putra karaka) is ${chart.planets.Jupiter.dignity.toLowerCase()} in the ${ord(chart.planets.Jupiter.house)} house; the 5th lord is ${chart.houses[5].lord}.`);
    if (topic === 'foreign') {
      const r = chart.planets.Rahu.house;
      lines.push(`Rahu is in the ${ord(r)} house${[9, 12, 7, 3, 10].includes(r) ? ', a strong foreign indicator' : ''}; the 12th lord ${chart.houses[12].lord} is in the ${ord(chart.planets[chart.houses[12].lord].house)}.`);
    }
    if (topic === 'health') lines.push('This is a traditional reading of vitality only — for any health concern, please rely on a doctor.');
    // timing
    const birth = chart.astro.jdUT, start = opts.fromJD || Math.max(nowJD(), birth), end = opts.toJD || start + 25 * YEAR_DAYS;
    const bw = bestWindows(chart, topic, start, end, 4);
    if (bw.good.length) lines.push('**Timing (Vimshottari + transits):** ' + bw.good.map((w) => explainWindow(chart, w, topic)).join(' '));
    else lines.push(`**Timing:** no strongly activated period in the window ${fmtDate(start)}–${fmtDate(end)}${bw.all.length ? '; the best available is ' + explainWindow(chart, bw.all.sort((x, y) => y.score - x.score)[0], topic) : ' (outside the usual age range for this matter)'}.`);
    // Lal Kitab
    const lkPlanets = [...new Set([chart.houses[h].lord, ...chart.houses[h].occupants, ...karakasFor(chart, topic)])].slice(0, 3);
    const lk = lalKitabFor(chart, lkPlanets);
    lines.push('**Lal Kitab:** ' + lk.map((x) => `${x.planet} in house ${x.house} (${x.status}) — ${x.effect} Remedy: ${x.remedy}`).join(' '));
    return { analysis: a, text: lines.join('\n\n'), windows: bw.good };
  }
  function capital(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
  function spouseNature(chart) {
    const s7 = chart.houses[7].sign, occ = chart.houses[7].occupants;
    const el = ['fiery, energetic', 'grounded, practical', 'communicative, intellectual', 'emotional, nurturing'][s7 % 4];
    return `The 7th house sign ${SIGNS[s7]} suggests ${/^[aeiou]/.test(el) ? 'an' : 'a'} ${el} partner${occ.length ? `, coloured by ${list(occ)} in the 7th (${occ.map((g) => K.PLANET_NATURE[g].split(',')[0]).join(', ')})` : ''}.`;
  }

  /* ---------- Overview report ---------- */
  function personality(chart) {
    const P = chart.planets, ll = chart.lagna.lord;
    return [
      K.LAGNA_TRAITS[chart.lagna.sign],
      `Your Lagna lord ${ll} sits in the ${ord(P[ll].house)} house (${K.HOUSE_MEANING[P[ll].house]}), so much of your life energy flows into these matters.`,
      K.MOON_TRAITS[chart.moonSign],
      `Janma Nakshatra (pada ${P.Moon.nakshatra.pada}) — ${K.NAKSHATRA_TRAITS[P.Moon.nakshatra.index]}`
    ].join(' ');
  }

  function currentPeriod(chart, jd) {
    jd = jd || nowJD();
    const ch = J.dashaAt(chart.dasha, jd);
    if (!ch.length) return null;
    const [md, ad, pd] = ch;
    const sig = (g) => chart.kp.signifies[g].all;
    const themes = (g) => sig(g).map((h) => K.HOUSE_MEANING[h].split(',')[0]).slice(0, 4);
    const tr = chart.transits;
    const lines = [
      `You are running **${md.lord} Mahadasha** (${fmtDate(md.start)} – ${fmtDate(md.end)}), **${ad.lord} Antardasha** (until ${fmtDate(ad.end)})${pd ? `, ${pd.lord} Pratyantar (until ${fmtDate(pd.end)})` : ''}.`,
      md.lord === ad.lord ? `${md.lord} signifies houses ${sig(md.lord).join(', ')} (${themes(md.lord).join(', ')}), and with the same planet running both levels these themes are doubly in focus now.`
        : `${md.lord} signifies houses ${sig(md.lord).join(', ')} (${themes(md.lord).join(', ')}); ${ad.lord} signifies ${sig(ad.lord).join(', ')} (${themes(ad.lord).join(', ')}). These areas are in focus now.`
    ];
    const ageNow = (jd - chart.astro.jdUT) / YEAR_DAYS;
    const ranked = MAIN_AREAS.filter((t) => ageNow >= TOPICS[t].minAge - 2 && ageNow <= TOPICS[t].maxAge).map((t) => ({ t, s: 0.4 * lordPeriodScore(chart, md.lord, t) + 0.6 * lordPeriodScore(chart, ad.lord, t) })).sort((a, b) => b.s - a.s);
    lines.push(`Most activated life areas right now: ${ranked.slice(0, 3).map((x) => TOPICS[x.t].label.toLowerCase()).join(', ')}. Less supported: ${ranked.slice(-2).map((x) => TOPICS[x.t].label.toLowerCase()).join(', ')}.`);
    const j = tr.planets.Jupiter, s = tr.planets.Saturn;
    lines.push(`Transits: Jupiter is in ${j.signName}, ${ord(j.fromMoon)} from your Moon (${[2, 5, 7, 9, 11].includes(j.fromMoon) ? 'favourable — growth and support' : 'neutral to testing — progress needs effort'}). Saturn is in ${s.signName}, ${ord(s.fromMoon)} from your Moon (${[3, 6, 11].includes(s.fromMoon) ? 'favourable — hard work pays off' : 'demanding — discipline and patience needed'}).`);
    if (tr.sadeSati) lines.push(`Sade Sati is active: ${tr.sadeSati}. Expect responsibility, restructuring and maturity; avoid shortcuts.`);
    if (tr.dhaiya) lines.push(`${tr.dhaiya} is active — slow down big risks.`);
    return { md, ad, pd, text: lines.join(' ') };
  }

  function lifeEvents(chart, years) {
    const birth = chart.astro.jdUT, start = Math.max(nowJD(), birth), end = start + (years || 20) * YEAR_DAYS;
    const evs = [];
    const map = { career: 'Career rise / new job', business: 'Business opportunity', income: 'Financial gains', marriage: 'Marriage / commitment', children: 'Childbirth / family expansion', education: 'Educational success', higherEducation: 'Higher studies', property: 'Property or vehicle purchase', foreign: 'Foreign travel / relocation' };
    for (const t of Object.keys(map)) {
      const bw = bestWindows(chart, t, start, end, 2);
      for (const w of bw.good) evs.push({ topic: t, title: map[t], start: w.start, end: w.end, score: w.score, why: explainWindow(chart, w, t) });
    }
    return evs.sort((a, b) => a.start - b.start);
  }

  function fullReport(chart) {
    const areas = {};
    for (const t of MAIN_AREAS) areas[t] = narrateTopic(chart, t);
    return { personality: personality(chart), current: currentPeriod(chart), areas, events: lifeEvents(chart, 20), weakest: lalKitabFor(chart, weakestPlanets(chart, 3)) };
  }

  /* ---------- Question answering ---------- */
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function parseQuestion(q, chart) {
    const s = ' ' + q.toLowerCase().replace(/[?!.,]/g, ' ') + ' ';
    const scores = {};
    for (const [k, t] of Object.entries(TOPICS)) for (const w of t.kw) if (s.includes(w.startsWith(' ') ? w : (w.length <= 3 ? ' ' + w + ' ' : w))) scores[k] = (scores[k] || 0) + w.length;
    let topics = Object.entries(scores).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    if (topics.includes('higherEducation') && topics.includes('foreign') && /abroad|foreign/.test(s)) topics = ['higherEducation', 'foreign', ...topics.filter((x) => !['higherEducation', 'foreign'].includes(x))];
    const now = nowJD(), thisYear = yearOf(now), birth = chart.astro.jdUT;
    let from = Math.max(now, birth), to = from + 25 * YEAR_DAYS, timeLabel = null;
    const yr = s.match(/\b(19|20)\d{2}\b/g);
    const jdOfYear = (y, m) => Astro.julianDay(y, m || 1, 1, 0);
    if (/next year/.test(s)) { from = jdOfYear(thisYear + 1); to = jdOfYear(thisYear + 2); timeLabel = String(thisYear + 1); }
    else if (/this year/.test(s)) { from = now; to = jdOfYear(thisYear + 1); timeLabel = String(thisYear); }
    else if (/next (\d+|two|three|five|ten) years/.test(s)) { const m = s.match(/next (\d+|two|three|five|ten) years/)[1]; const n = { two: 2, three: 3, five: 5, ten: 10 }[m] || +m; to = now + n * YEAR_DAYS; timeLabel = `the next ${n} years`; }
    else if (/next (few )?months|coming months|next 6 months|six months/.test(s)) { to = now + 0.5 * YEAR_DAYS; timeLabel = 'the next six months'; }
    else if (yr && yr.length >= 2) { from = jdOfYear(+yr[0]); to = jdOfYear(+yr[1] + 1); timeLabel = `${yr[0]}–${yr[1]}`; }
    else if (yr) { from = jdOfYear(+yr[0]); to = jdOfYear(+yr[0] + 1); const mi = MONTHS.findIndex((m) => s.includes(' ' + m)); if (mi >= 0) { from = jdOfYear(+yr[0], mi + 1); to = from + 31; } timeLabel = yr[0] + (mi >= 0 ? ` (${MONTHS[mi]})` : ''); }
    const age = s.match(/(?:before|by|until|till|age|at)\s+(?:the age of\s+)?(\d{2})\b/);
    if (age && !yr) { to = birth + (+age[1]) * YEAR_DAYS; timeLabel = `before age ${age[1]}`; }
    const after = s.match(/after\s+(?:age\s+)?(\d{2})\b/);
    if (after && !yr) { from = Math.max(from, birth + (+after[1]) * YEAR_DAYS); timeLabel = `after age ${after[1]}`; }
    const kind = /\bwhen\b|kab|which year|what year|what age|timing/.test(s) ? 'when'
      : /\b(which|what) (field|career|subject|stream|course|line|kind|type|profession)|what should i (do|study|become|choose)/.test(s) ? 'which'
      : /^\s*(will|would|can|could|shall|should|is|am|are|do|does|did|has|have|kya)\b/.test(s) || /\b(will|can) i\b/.test(s) ? 'yesno'
      : /\bhow\b|remed|upay|improve|solution|fix/.test(s) ? 'how' : 'general';
    const love = /love marriage|arranged/.test(s);
    const compareJobBiz = /(job|service|naukri)\b.*\b(or|vs|versus)\b.*\b(business|startup|vyapar)|(business|startup|vyapar)\b.*\b(or|vs|versus)\b.*\b(job|service|naukri)/.test(s);
    if (love && topics.includes('love')) topics = ['marriage', ...topics.filter((x) => x !== 'marriage')];
    const govt = /government|govt|sarkari|upsc|civil service|ias|ips/.test(s);
    return { topics, from, to, timeLabel, kind: compareJobBiz || (love && /\bor\b|vs/.test(s)) ? 'compare' : kind, love, govt, compareJobBiz, raw: q };
  }

  function answer(chart, question) {
    const q = parseQuestion(question, chart);
    const out = [];
    if (!q.topics.length) {
      // general / period question
      if (q.timeLabel) return yearForecast(chart, q);
      const cp = currentPeriod(chart);
      return { topic: null, text: `I could not tie your question to one specific life area, so here is the overall picture.\n\n${personality(chart)}\n\n${cp ? cp.text : ''}\n\nTip: ask about a specific area — e.g. "When will I get a job?", "Which career suits me?", "Will I study abroad?", "How will 2027 be for money?".` };
    }
    const topic = q.topics[0], t = TOPICS[topic];
    const a = analyzeTopic(chart, topic);
    const bw = bestWindows(chart, topic, q.from, q.to, 3);
    const inWindow = bw.good.length > 0;
    const verdictWord = a.rating >= 4 ? 'Yes — the chart clearly supports this' : a.rating === 3 ? 'Likely, with effort and the right timing' : a.rating === 2 ? 'Possible, but it needs patience and the right period' : 'This is a tougher area for you; it is achievable with sustained effort and remedies';
    out.push(`**Question:** ${question.trim()}`);
    // Direct answer first
    if (q.kind === 'when' || q.timeLabel) {
      if (inWindow) {
        const first = bw.good[0];
        out.push(`**Answer:** The strongest window${q.timeLabel ? ` within ${q.timeLabel}` : ''} is **${fmtDate(first.start)} – ${fmtDate(first.end)}** (${first.md}–${first.ad} period)${first.best && first.best.score > 0.8 ? `, especially ${fmtDate(first.best.start)}–${fmtDate(first.best.end)}` : ''}.${bw.good.length > 1 ? ` Other supportive windows: ${bw.good.slice(1).map((w) => `${fmtDate(w.start)}–${fmtDate(w.end)} (${w.md}–${w.ad})`).join('; ')}.` : ''}`);
      } else {
        const best = bw.all.sort((x, y) => y.score - x.score)[0];
        out.push(`**Answer:** ${q.timeLabel ? `During ${q.timeLabel} the` : 'The'} dasha periods do not strongly activate ${t.label.toLowerCase()}${best ? `; the relatively best part is ${fmtDate(best.start)}–${fmtDate(best.end)} (${best.md}–${best.ad})` : ''}. ${q.timeLabel ? 'Expect groundwork and preparation rather than the final result in this time.' : ''}`);
        const later = bestWindows(chart, topic, q.to, q.to + 15 * YEAR_DAYS, 1).good[0];
        if (later) out.push(`The next clearly favourable window after that is **${fmtDate(later.start)} – ${fmtDate(later.end)}** (${later.md}–${later.ad}).`);
      }
    } else if (q.kind === 'which') {
      const f = topic === 'education' || topic === 'higherEducation' ? educationFields(chart) : careerFields(chart);
      const dict = topic === 'education' || topic === 'higherEducation' ? K.EDUCATION : K.CAREER;
      out.push(`**Answer:** The planets that shape this choice for you are ${list(f)}. Best-matching directions: ${f.map((g) => `**${g}** → ${dict[g]}`).join('; ')}. The first one carries the most weight.`);
    } else if (q.kind === 'compare' && q.compareJobBiz) {
      const job = analyzeTopic(chart, 'career'), biz = analyzeTopic(chart, 'business'), d = biz.total - job.total;
      out.push(`**Answer:** ${d > 0.4 ? '**Business / self-employment** is favoured over a job.' : d < -0.4 ? '**A job / service career** is favoured over business.' : 'Both are balanced — **start with a job, then build a business on the side** once you have experience and capital.'} Service score ${job.rating}/5 (10th cusp sub-lord ${job.kp.csl}: ${job.kp.verdict}); business score ${biz.rating}/5 (7th cusp sub-lord ${biz.kp.csl}: ${biz.kp.verdict}).`);
    } else if (q.kind === 'compare') {
      out.push(`**Answer:** See the 5th–7th house assessment below. Marriage itself is ${a.kp.verdict} for you.`);
    } else {
      out.push(`**Answer:** ${verdictWord}.${inWindow ? ` The most supportive time is ${fmtDate(bw.good[0].start)}–${fmtDate(bw.good[0].end)}.` : ''}`);
    }
    // Specific nuances
    if (topic === 'career' && q.govt) {
      const sun = chart.planets.Sun, sunS = DIGNITY_SCORE[sun.dignity] + ([1, 10, 9, 11].includes(sun.house) ? 1 : 0) + (chart.kp.signifies[chart.kp.cusps[10].sub].all.includes(10) ? 0.5 : 0) + (chart.kp.cusps[10].sub === 'Sun' || chart.kp.cusps[10].star === 'Sun' ? 1 : 0);
      out.push(`Government service depends mostly on the Sun and the 10th house: your Sun is ${sun.dignity.toLowerCase()} in the ${ord(sun.house)} house${sun.house === 10 || sun.house === 1 ? ', a classic government/authority placement' : ''}. ${sunS >= 1.5 ? 'This is a good indication for government or public-sector success.' : sunS >= 0.5 ? 'Government work is possible; competitive exams need consistent preparation during the favourable dasha.' : 'The private sector or independent work is likely to reward you faster than government service.'}`);
    }
    if ((topic === 'marriage' || topic === 'love') && q.love) {
      const link = chart.kp.signifies[chart.kp.cusps[7].sub].all.includes(5) || chart.houses[5].lord === chart.houses[7].lord || chart.planets[chart.houses[5].lord].house === 7 || chart.planets[chart.houses[7].lord].house === 5;
      out.push(link ? 'There is a 5th–7th house link (romance connecting to marriage), which traditionally points to a love or self-chosen marriage.' : 'There is no strong 5th–7th house link, which traditionally points more towards an arranged or family-introduced match.');
    }
    // Reasoning
    out.push('**Why (analysis):**');
    out.push(`• Lagna view: ${a.lag.map((x) => x.reasons.slice(0, 3).join('; ')).join(' | ')}.`);
    out.push(`• Chandra Lagna view: ${a.moon.map((x) => x.reasons[0]).join(' | ')}.`);
    out.push(`• Karaka: ${a.kar.map((x) => x.reasons[0]).join(', ')}.`);
    out.push(`• ${a.kp.text}`);
    if (inWindow) out.push(`• Timing logic: ${bw.good.slice(0, 2).map((w) => explainWindow(chart, w, topic)).join(' ')}`);
    const cp = currentPeriod(chart);
    if (cp) out.push(`• Right now: ${cp.md.lord}–${cp.ad.lord} period; for this matter it is ${0.4 * lordPeriodScore(chart, cp.md.lord, topic) + 0.6 * lordPeriodScore(chart, cp.ad.lord, topic) >= 1.2 ? 'an active, supportive phase' : 'a preparatory phase'}.`);
    // Remedy
    const lkP = [...new Set([chart.houses[t.houses[0]].lord, ...karakasFor(chart, topic)])].slice(0, 2);
    out.push('**Lal Kitab remedies:** ' + lalKitabFor(chart, lkP).map((x) => `${x.planet} (house ${x.house}): ${x.remedy}`).join(' '));
    if (q.topics.length > 1) out.push(`_Your question also touches ${q.topics.slice(1, 3).map((k) => TOPICS[k].label.toLowerCase()).join(' and ')} — ask separately for a focused reading._`);
    return { topic, text: out.join('\n\n'), windows: bw.good, parsed: q };
  }

  function yearForecast(chart, q) {
    const from = q.from, to = q.to, out = [`**Forecast for ${q.timeLabel}**`];
    const periods = [];
    for (const md of chart.dasha.mahadashas) for (const ad of md.sub) if (ad.end > from && ad.start < to) periods.push({ md: md.lord, ad: ad.lord, start: Math.max(ad.start, from), end: Math.min(ad.end, to) });
    out.push(`Dasha periods: ${periods.map((p) => `${p.md}–${p.ad} (${fmtDate(p.start)}–${fmtDate(p.end)})`).join('; ')}.`);
    const mid = (from + to) / 2, tr = J.transitAt(chart, mid);
    out.push(`Jupiter transits the ${ord(tr.Jupiter.fromMoon)} from your Moon (${[2, 5, 7, 9, 11].includes(tr.Jupiter.fromMoon) ? 'supportive' : 'neutral/testing'}); Saturn the ${ord(tr.Saturn.fromMoon)} (${[3, 6, 11].includes(tr.Saturn.fromMoon) ? 'rewarding' : [12, 1, 2].includes(tr.Saturn.fromMoon) ? 'Sade Sati — responsibility and restructuring' : 'demanding'}).`);
    const ranked = MAIN_AREAS.filter((t) => timeline(chart, t, from, to).length).map((t) => { const tl = timeline(chart, t, from, to); const best = tl.sort((a, b) => b.score - a.score)[0]; return { t, s: best ? best.score : -9, best }; }).sort((a, b) => b.s - a.s);
    out.push('**Most favoured areas:** ' + ranked.slice(0, 3).filter((x) => x.best).map((x) => `${TOPICS[x.t].label} (peak ${fmtDate(x.best.start)}–${fmtDate(x.best.end)})`).join('; ') + '.');
    out.push('**Needs care:** ' + ranked.slice(-2).map((x) => TOPICS[x.t].label).join(', ') + '.');
    return { topic: null, text: out.join('\n\n') };
  }

  /* ---------- Compact summary for an AI model ---------- */
  function llmContext(chart, report) {
    const P = chart.planets, b = chart.birth;
    const pl = Object.values(P).map((p) => `${p.name}: ${p.signName} ${J.dms(p.deg)}${p.retro && !['Rahu', 'Ketu'].includes(p.name) ? ' R' : ''}, house ${p.house} (KP bhava ${p.kpHouse}), ${p.nakshatra.name} pada ${p.nakshatra.pada}, star-lord ${p.kp.star}, sub-lord ${p.kp.sub}, ${p.dignity}${p.combust ? ', combust' : ''}, D9 ${SIGNS[p.navamsa]}`).join('\n');
    const cusps = chart.kp.cusps.slice(1).map((c) => `H${c.house} ${c.signName} ${J.dms(c.deg)} sign-lord ${c.sign} star ${c.star} sub ${c.subsub ? c.sub : c.sub}`).join('\n');
    const sig = Object.entries(chart.kp.signifies).map(([g, s]) => `${g}: via star ${s.viaStar.join(',')}; own ${s.own.join(',')}`).join('\n');
    const das = chart.dasha.mahadashas.filter((m) => m.end > chart.astro.jdUT).slice(0, 9).map((m) => `${m.lord} MD ${fmtDate(m.start)}–${fmtDate(m.end)}: ` + m.sub.map((a) => `${a.lord} ${fmtDate(a.start)}`).join(', ')).join('\n');
    const areas = report ? Object.values(report.areas).map((x) => `${x.analysis.label}: ${x.analysis.rating}/5, KP ${x.analysis.kp.verdict}; windows ${x.windows.map((w) => `${w.md}-${w.ad} ${fmtDate(w.start)}-${fmtDate(w.end)}`).join('; ')}`).join('\n') : '';
    const lk = Object.entries(chart.lalKitab.planets).map(([g, x]) => `${g} H${x.house} ${x.status}`).join(', ');
    return `BIRTH: ${b.year}-${b.month}-${b.day} ${b.hour}:${String(b.minute).padStart(2, '0')} (UTC${b.tz >= 0 ? '+' : ''}${b.tz}), ${b.place || ''} lat ${b.lat.toFixed(4)} lon ${b.lon.toFixed(4)}${b.gender ? ', ' + b.gender : ''}. Today: ${new Date().toISOString().slice(0, 10)}.
AYANAMSA Lahiri ${J.dms(chart.ayanamsaValue)}; KP ${J.dms(chart.kpAyanamsa)}.
LAGNA: ${chart.lagna.signName} ${J.dms(chart.lagna.deg)} (${chart.lagna.nakshatra.name}), lord ${chart.lagna.lord}. MOON SIGN: ${chart.moonSignName}. D9 Lagna ${SIGNS[chart.lagna.navamsa]}, D10 Lagna ${SIGNS[chart.lagna.dashamsa]}.
PANCHANG: ${chart.panchang.vara}, ${chart.panchang.tithi}, ${chart.panchang.nakshatra}, yoga ${chart.panchang.yoga}, karana ${chart.panchang.karana}.
PLANETS:\n${pl}
KP CUSPS (Placidus):\n${cusps}
KP SIGNIFICATIONS:\n${sig}
VIMSHOTTARI:\n${das}
YOGAS: ${chart.yogas.map((y) => y.name).join('; ')}
TRANSITS NOW: ${Object.entries(chart.transits.planets).map(([g, x]) => `${g} ${x.signName} (${x.fromMoon} from Moon)`).join(', ')}${chart.transits.sadeSati ? '; Sade Sati ' + chart.transits.sadeSati : ''}
LAL KITAB: ${lk}; sleeping houses ${chart.lalKitab.sleepingHouses.join(',') || 'none'}
RULE-ENGINE SUMMARY:\n${areas}`;
  }

  const Interpret = { TOPICS, MAIN_AREAS, lordPeriodScore, karakasFor, lalKitabFor, analyzeTopic, narrateTopic, fullReport, answer, parseQuestion, currentPeriod, lifeEvents, personality, careerFields, educationFields, llmContext, fmtDate, timeline, bestWindows };
  root.Interpret = Interpret;
  if (typeof module !== 'undefined' && module.exports) module.exports = Interpret;
})(typeof window !== 'undefined' ? window : globalThis);
