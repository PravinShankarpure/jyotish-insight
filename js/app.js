/* app.js — UI wiring for Jyotish Insight */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { SIGNS, RASHI, dms } = Jyotish;
  const fmtDate = Interpret.fmtDate;
  let chart = null, report = null, aiHistory = [];

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function md(text) {
    text = String(text).replace(/^#{1,4}\s*(.+)$/gm, '**$1**').replace(/^\s*[-*]\s+/gm, '• ');
    return esc(text).split(/\n{2,}/).map((p) => '<p>' + p.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1<em>$2</em>').replace(/\n/g, '<br>') + '</p>').join('');
  }

  /* ---------------- Place search ---------------- */
  const placeEl = $('place'), listEl = $('placeList');
  let suggestions = [], selIdx = -1, chosen = null, onlineTimer = null, searchSeq = 0;
  function showSuggestions(items, emptyMsg) {
    suggestions = items; selIdx = -1;
    if (!items.length) { listEl.innerHTML = emptyMsg ? `<li class="muted">${esc(emptyMsg)}</li>` : ''; listEl.classList.toggle('hidden', !emptyMsg); return; }
    listEl.innerHTML = items.map((c, i) => `<li data-i="${i}">${esc(c.name)}<small>${esc(c.region)} · ${c.lat.toFixed(3)}, ${c.lon.toFixed(3)}</small></li>`).join('');
    listEl.classList.remove('hidden');
  }
  function birthParts() {
    const [y, m, d] = ($('dob').value || '').split('-').map(Number);
    const [hh, mm] = ($('tob').value || '').split(':').map(Number);
    return [y, m, d, hh || 0, mm || 0];
  }
  function updateTZ() {
    if (!chosen) return;
    const o = Places.offsetFor(chosen, ...birthParts());
    if (o !== null && o !== undefined) $('tz').value = o;
  }
  async function choosePlace(c, silent) {
    chosen = Object.assign({}, c);
    placeEl.value = c.name + (c.region ? ', ' + c.region : '');
    placeEl.dataset.resolved = placeEl.value;
    $('lat').value = c.lat.toFixed(4); $('lon').value = c.lon.toFixed(4);
    $('tz').dataset.country = c.country || ''; $('tz').dataset.tzName = c.tzName || '';
    listEl.classList.add('hidden');
    updateTZ();
    const msg = $('formMsg');
    msg.textContent = silent ? `Using ${placeEl.value}: ${c.lat.toFixed(4)}°, ${c.lon.toFixed(4)}°.` : '';
    if (!/india/i.test(chosen.country) && !chosen.tzName && c.online) {
      try {
        const tzName = await Places.lookupTimeZone(c.lat, c.lon);
        if (tzName && chosen && chosen.lat === c.lat) { chosen.tzName = tzName; $('tz').dataset.tzName = tzName; updateTZ(); }
      } catch (e) { /* keep the longitude estimate */ }
      if (!chosen.tzName) msg.textContent = 'Time zone estimated from longitude — please check it (and daylight saving) for this place.';
    }
  }
  async function onlineSuggest(q) {
    const seq = ++searchSeq;
    showSuggestions([], 'Searching OpenStreetMap…');
    try { const r = await Places.searchOnline(q); if (seq === searchSeq) showSuggestions(r, 'No match found. Try adding the district or state.'); }
    catch (err) { if (seq === searchSeq) showSuggestions([], 'Online search unavailable — enter latitude/longitude manually.'); }
  }
  placeEl.addEventListener('input', () => {
    clearTimeout(onlineTimer); searchSeq++;
    const q = placeEl.value.trim(), local = Places.searchLocal(q);
    showSuggestions(local, '');
    // Not in the built-in table: look it up online automatically once the user pauses typing.
    if (!local.length && q.length >= 3) onlineTimer = setTimeout(() => onlineSuggest(q), 800);
  });
  placeEl.addEventListener('keydown', (e) => {
    if (listEl.classList.contains('hidden') || !suggestions.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : -1) + suggestions.length) % suggestions.length; [...listEl.children].forEach((li, i) => li.classList.toggle('sel', i === selIdx)); }
    if (e.key === 'Enter' && selIdx >= 0) { e.preventDefault(); choosePlace(suggestions[selIdx]); }
  });
  listEl.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) choosePlace(suggestions[+li.dataset.i]); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.full')) listEl.classList.add('hidden'); });
  $('onlineSearch').addEventListener('click', () => {
    const q = placeEl.value.trim(); if (!q) { placeEl.focus(); return; }
    clearTimeout(onlineTimer); onlineSuggest(q);
  });
  // Typing coordinates by hand keeps them: the place text then counts as resolved.
  ['lat', 'lon'].forEach((id) => $(id).addEventListener('input', () => { placeEl.dataset.resolved = placeEl.value; }));
  $('dob').addEventListener('change', updateTZ);
  $('tob').addEventListener('change', updateTZ);

  // Make sure lat/long match the typed place before computing.
  async function ensurePlace() {
    const q = placeEl.value.trim();
    const have = $('lat').value !== '' && $('lon').value !== '';
    if (have && placeEl.dataset.resolved === placeEl.value) return true;
    if (!q) return have;
    $('formMsg').textContent = 'Finding latitude and longitude for ' + q + '…';
    try {
      const c = await Places.resolve(q);
      if (!c) { $('formMsg').textContent = 'Could not find "' + q + '". Add the district or state, or enter latitude/longitude manually.'; return false; }
      await choosePlace(c, true);
      return true;
    } catch (err) {
      $('formMsg').textContent = have ? '' : 'Place lookup is offline — enter latitude/longitude manually.';
      return have;
    }
  }

  /* ---------------- Profiles ---------------- */
  function refreshProfiles() {
    const ps = store.get('ji_profiles', []);
    $('savedProfiles').innerHTML = '<option value="">Saved profiles…</option>' + ps.map((p, i) => `<option value="${i}">${esc(p.name || 'Unnamed')} — ${esc(p.dob)}</option>`).join('');
  }
  $('savedProfiles').addEventListener('change', (e) => {
    const p = store.get('ji_profiles', [])[e.target.value]; if (!p) return;
    for (const k of ['name', 'gender', 'dob', 'tob', 'place', 'lat', 'lon', 'tz', 'ayanamsa', 'nodeType']) if (p[k] !== undefined) $(k).value = p[k];
    $('tz').dataset.country = p.country || ''; $('tz').dataset.tzName = p.tzName || '';
    placeEl.dataset.resolved = placeEl.value;
    chosen = { lat: +p.lat, lon: +p.lon, tz: +p.tz, country: p.country || '', tzName: p.tzName || '' };
  });
  function saveProfile(p) {
    const ps = store.get('ji_profiles', []).filter((x) => !(x.name === p.name && x.dob === p.dob && x.tob === p.tob));
    ps.unshift(p); store.set('ji_profiles', ps.slice(0, 15)); refreshProfiles();
  }

  /* ---------------- Generate ---------------- */
  $('birthForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!(await ensurePlace())) return;
    const [y, m, d] = $('dob').value.split('-').map(Number);
    const [hh, mm, ss] = $('tob').value.split(':').map(Number);
    const lat = parseFloat($('lat').value), lon = parseFloat($('lon').value), tz = parseFloat($('tz').value);
    if (![y, m, d, hh, mm, lat, lon, tz].every(Number.isFinite)) { $('formMsg').textContent = 'Please fill date, time and a place (latitude/longitude).'; return; }
    if (Math.abs(lat) > 66) { $('formMsg').textContent = 'Placidus houses are unreliable beyond 66° latitude; results may be approximate.'; }
    const birth = { year: y, month: m, day: d, hour: hh, minute: mm, second: ss || 0, tz, lat, lon, place: placeEl.value, name: $('name').value.trim(), gender: $('gender').value, ayanamsa: $('ayanamsa').value, nodeType: $('nodeType').value };
    try {
      chart = Jyotish.buildChart(birth);
      report = Interpret.fullReport(chart);
    } catch (err) { console.error(err); $('formMsg').textContent = 'Could not compute the chart: ' + err.message; return; }
    saveProfile({ name: birth.name, gender: birth.gender, dob: $('dob').value, tob: $('tob').value, place: placeEl.value, lat, lon, tz, ayanamsa: birth.ayanamsa, nodeType: birth.nodeType, country: $('tz').dataset.country || '', tzName: $('tz').dataset.tzName || '' });
    aiHistory = [];
    renderAll();
    $('inputCard').classList.add('hidden'); $('results').classList.remove('hidden'); $('newChartBtn').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('newChartBtn').addEventListener('click', () => { $('inputCard').classList.remove('hidden'); $('results').classList.add('hidden'); $('newChartBtn').classList.add('hidden'); });

  $('tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tab]'); if (!b) return;
    [...$('tabs').children].forEach((x) => x.classList.toggle('active', x === b));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('hidden', t.id !== 'tab-' + b.dataset.tab));
  });

  function renderAll() {
    renderSummary(); renderPredictions(); renderCharts(); renderPlanets(); renderDasha(); renderKP(); renderLalKitab(); renderPanchang(); renderAsk();
  }

  function renderSummary() {
    const c = chart, P = c.planets, cp = report.current, b = c.birth;
    $('summary').innerHTML = `<div>
      <div class="who">${esc(b.name || 'Your chart')}</div>
      <div class="muted">${String(b.day).padStart(2, '0')}-${String(b.month).padStart(2, '0')}-${b.year}, ${String(b.hour).padStart(2, '0')}:${String(b.minute).padStart(2, '0')} · ${esc(b.place || '')} (${b.lat.toFixed(2)}°, ${b.lon.toFixed(2)}°)</div>
      <div class="badges">
        <span class="badge">Lagna <b>${c.lagna.signName}</b> (${c.lagna.rashi})</span>
        <span class="badge">Chandra Rashi <b>${c.moonSignName}</b> (${c.moonRashi})</span>
        <span class="badge">Nakshatra <b>${P.Moon.nakshatra.name}</b> pada ${P.Moon.nakshatra.pada}</span>
        <span class="badge">Surya Rashi <b>${SIGNS[c.sunSign]}</b></span>
        ${cp ? `<span class="badge">Dasha <b>${cp.md.lord}–${cp.ad.lord}</b></span>` : ''}
        ${c.transits.sadeSati ? '<span class="badge"><b>Sade Sati</b> active</span>' : ''}
      </div></div>
      <div class="chartBox" style="max-width:220px">${northChart(houseMap((p) => p.house), c.lagna.sign, true)}</div>`;
  }

  function stars(n) { return '★'.repeat(n) + '☆'.repeat(5 - n); }
  function renderPredictions() {
    const r = report;
    let h = `<h2>Life predictions</h2><h3>Personality</h3><div class="prose">${md(r.personality)}</div>`;
    if (r.current) h += `<h3>Current period</h3><div class="prose">${md(r.current.text)}</div>`;
    h += `<h3>Yogas in your chart</h3><ul>${chart.yogas.map((y) => `<li><strong class="${y.good ? 'good' : 'bad'}">${esc(y.name)}</strong> — ${esc(y.text)}</li>`).join('') || '<li>No major classical yoga detected.</li>'}</ul>`;
    h += '<h3>Life areas</h3>';
    for (const k of Interpret.MAIN_AREAS) {
      const a = r.areas[k];
      h += `<details class="area"${k === 'career' ? ' open' : ''}><summary><span class="t">${esc(a.analysis.label)}</span><span class="stars">${stars(a.analysis.rating)}</span></summary><div class="prose">${md(a.text)}</div></details>`;
    }
    h += `<h3>Important upcoming events (next 20 years)</h3><ul class="timeline">${r.events.map((e) => `<li><div class="when">${fmtDate(e.start)} – ${fmtDate(e.end)}</div><strong>${esc(e.title)}</strong><div class="muted">${esc(e.why)}</div></li>`).join('') || '<li>No strongly marked windows found.</li>'}</ul>`;
    h += `<h3>Planets that need support (Lal Kitab)</h3><ul>${r.weakest.map((x) => `<li><strong>${x.planet}</strong> in house ${x.house} (${esc(x.status)}): ${esc(x.effect)} <em>Remedy:</em> ${esc(x.remedy)}</li>`).join('')}</ul>`;
    h += '<p class="muted">Tip: open the Ask tab for a focused answer to any specific question. Use the browser\'s Print option to save this report as PDF.</p>';
    $('tab-predictions').innerHTML = h;
  }

  /* ---------------- North Indian chart ---------------- */
  function houseMap(fn) { const m = {}; for (const g in chart.planets) { const h = fn(chart.planets[g]); (m[h] = m[h] || []).push(chart.planets[g]); } return m; }
  const HC = { 1: [200, 95], 2: [100, 42], 3: [42, 100], 4: [100, 200], 5: [42, 300], 6: [100, 358], 7: [200, 305], 8: [300, 358], 9: [358, 300], 10: [300, 200], 11: [358, 100], 12: [300, 42] };
  const SN = { 1: [200, 178], 2: [100, 82], 3: [82, 100], 4: [178, 200], 5: [82, 300], 6: [100, 318], 7: [200, 222], 8: [300, 318], 9: [318, 300], 10: [222, 200], 11: [318, 100], 12: [300, 82] };
  function northChart(map, firstSign, showAsc, signForHouse) {
    let s = '<svg viewBox="0 0 400 400" role="img"><rect class="frame" x="1" y="1" width="398" height="398" rx="6"/>' +
      '<line class="ln" x1="0" y1="0" x2="400" y2="400"/><line class="ln" x1="400" y1="0" x2="0" y2="400"/>' +
      '<polygon class="ln" fill="none" points="200,0 400,200 200,400 0,200"/>';
    for (let h = 1; h <= 12; h++) {
      const sign = signForHouse ? signForHouse(h) : (firstSign + h - 1) % 12;
      s += `<text class="sn" x="${SN[h][0]}" y="${SN[h][1]}" text-anchor="middle" dominant-baseline="middle">${sign + 1}</text>`;
      const items = (map[h] || []).map((p) => p.abbr + (p.retro && !['Rahu', 'Ketu'].includes(p.name) ? '*' : ''));
      if (showAsc && h === 1) items.unshift('Asc');
      const per = h === 1 || h === 4 || h === 7 || h === 10 ? 3 : 2;
      const rows = []; for (let i = 0; i < items.length; i += per) rows.push(items.slice(i, i + per));
      const y0 = HC[h][1] - (rows.length - 1) * 9;
      rows.forEach((r, i) => { s += `<text class="pl" x="${HC[h][0]}" y="${y0 + i * 18}" text-anchor="middle" dominant-baseline="middle">${r.map((t) => t === 'Asc' ? '<tspan class="asc" fill="#ff8a3d">Asc</tspan>' : t).join(' ')}</text>`; });
    }
    return s + '</svg>';
  }
  function renderCharts() {
    const c = chart;
    const boxes = [
      ['Lagna chart (D1 Rashi)', northChart(houseMap((p) => p.house), c.lagna.sign, true), 'Houses counted from the Ascendant.'],
      ['Chandra chart (Moon as Lagna)', northChart(houseMap((p) => p.houseFromMoon), c.moonSign, false), 'Houses counted from the Moon sign.'],
      ['Navamsa (D9)', northChart(houseMap((p) => ((p.navamsa - c.lagna.navamsa + 12) % 12) + 1), c.lagna.navamsa, true), 'Marriage, dharma and inner strength of planets.'],
      ['Dashamsa (D10)', northChart(houseMap((p) => ((p.dashamsa - c.lagna.dashamsa + 12) % 12) + 1), c.lagna.dashamsa, true), 'Career and public life.'],
      ['KP Bhava chalit (Placidus)', northChart(houseMap((p) => p.kpHouse), 0, true, (h) => c.kp.cusps[h].sign), 'Planets by KP cusps; numbers are cusp signs.'],
      ['Lal Kitab chart', northChart(houseMap((p) => p.house), 0, false), 'House 1 is always Aries (Kaal Purush); planets by house.']
    ];
    $('tab-charts').innerHTML = '<h2>Charts</h2><p class="muted">North Indian style. Numbers are signs (1 = Aries … 12 = Pisces). * = retrograde.</p><div class="charts">' +
      boxes.map(([t, svg, n]) => `<div class="chartBox"><h3>${t}</h3>${svg}<p class="muted">${n}</p></div>`).join('') + '</div>';
  }

  function renderPlanets() {
    const c = chart, rows = [['Lagna', c.lagna.signName, c.lagna.deg, c.lagna.nakshatra, c.lagna.kp, '', 1, '—', '']].concat(
      Object.values(c.planets).map((p) => [p.name + (p.retro && !['Rahu', 'Ketu'].includes(p.name) ? ' (R)' : '') + (p.combust ? ' (C)' : ''), p.signName, p.deg, p.nakshatra, p.kp, p.dignity, p.house, p.kpHouse, SIGNS[p.navamsa]]));
    const ph = Parashara.analyse(c), role = (g) => (ph.fn[g] ? ph.fn[g].role : ''), avs = (g) => (ph.av[g] ? ph.av[g].name : '—');
    $('tab-planets').innerHTML = `<h2>Planetary positions</h2><p class="muted">Sidereal (${c.birth.ayanamsa === 'kp' ? 'KP' : c.birth.ayanamsa === 'raman' ? 'Raman' : 'Lahiri'} ayanamsa ${dms(c.ayanamsaValue)}). KP lords use KP ayanamsa ${dms(c.kpAyanamsa)}.</p>
    <div class="scroll"><table><thead><tr><th>Graha</th><th>Rashi</th><th>Degree</th><th>Nakshatra / pada</th><th>Star lord</th><th>Sub lord</th><th>Dignity</th><th>House</th><th>KP bhava</th><th>Navamsa</th><th>Role for Lagna</th><th>Avastha</th></tr></thead><tbody>` +
      rows.map((r) => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${dms(r[2])}</td><td>${r[3].name} ${r[3].pada}</td><td>${r[4].star}</td><td>${r[4].sub}</td><td class="${/Exalt|Own|Moola/.test(r[5]) ? 'good' : /Debil|Enemy/.test(r[5]) ? 'bad' : ''}">${r[5]}</td><td>${r[6]}</td><td>${r[7]}</td><td>${r[8]}</td><td class="${role(r[0].split(' ')[0]) === 'yogakaraka' || role(r[0].split(' ')[0]) === 'benefic' ? 'good' : role(r[0].split(' ')[0]) === 'malefic' ? 'bad' : ''}">${role(r[0].split(' ')[0]) || '—'}</td><td>${r[0] === 'Lagna' ? '—' : avs(r[0].split(' ')[0])}</td></tr>`).join('') + '</tbody></table></div>' +
      `<h3>Houses (whole sign from Lagna)</h3><div class="scroll"><table><thead><tr><th>House</th><th>Sign</th><th>Lord</th><th>Lord placed in</th><th>Occupants</th><th>Aspected by</th></tr></thead><tbody>` +
      c.houses.slice(1).map((h) => `<tr><td>${h.house}</td><td>${h.signName}</td><td>${h.lord}</td><td>${c.planets[h.lord].house}</td><td>${h.occupants.join(', ') || '—'}</td><td>${h.aspectedBy.join(', ') || '—'}</td></tr>`).join('') + '</tbody></table></div>' +
      `<h3>Ashtakavarga (Parashara)</h3><p class="muted">Benefic points per house from all seven planets (total always 337; average 28). 30+ is strong, 25 or less needs effort. Roles above follow BPHS ch. 34; avasthas (planet's "age" by degree) ch. 45.</p><div class="scroll"><table><thead><tr><th>Planet</th>${Array.from({ length: 12 }, (_, i) => `<th>H${i + 1}</th>`).join('')}</tr></thead><tbody>` +
      ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].map((g) => `<tr><td>${g}</td>${Array.from({ length: 12 }, (_, i) => `<td>${ph.ak.bav[g][(c.lagna.sign + i) % 12]}</td>`).join('')}</tr>`).join('') +
      `<tr><td><strong>Total</strong></td>${Array.from({ length: 12 }, (_, i) => { const v = ph.ak.houseSAV(i + 1); return `<td class="${v >= 30 ? 'good' : v <= 25 ? 'bad' : ''}"><strong>${v}</strong></td>`; }).join('')}</tr></tbody></table></div>`;
  }

  function renderDasha() {
    const now = Date.now() / 86400000 + 2440587.5, b = chart.dasha.balance;
    let h = `<h2>Vimshottari Dasha</h2><p class="muted">Balance at birth: ${b.lord} ${Math.floor(b.years)} y ${Math.floor((b.years % 1) * 12)} m. Tap a Mahadasha to see Antardashas.</p>`;
    for (const md of chart.dasha.mahadashas) {
      if (md.end < chart.astro.jdUT) continue;
      const cur = now >= md.start && now < md.end;
      h += `<details class="dashaMd${cur ? ' current' : ''}"${cur ? ' open' : ''}><summary><strong>${md.lord} Mahadasha</strong><span>${fmtDate(Math.max(md.start, chart.astro.jdUT))} – ${fmtDate(md.end)}</span></summary><div class="scroll"><table><thead><tr><th>Antardasha</th><th>From</th><th>To</th><th>Signifies (KP)</th></tr></thead><tbody>` +
        md.sub.filter((a) => a.end > chart.astro.jdUT).map((a) => `<tr class="${now >= a.start && now < a.end ? 'current' : ''}"><td>${md.lord}–${a.lord}</td><td>${fmtDate(a.start)}</td><td>${fmtDate(a.end)}</td><td>${chart.kp.signifies[a.lord].all.join(', ')}</td></tr>`).join('') + '</tbody></table></div></details>';
    }
    $('tab-dasha').innerHTML = h;
  }

  function renderKP() {
    const k = chart.kp;
    let h = `<h2>KP (Krishnamurti Paddhati)</h2><p class="muted">Placidus cusps with KP ayanamsa. The cusp sub-lord decides whether a house's matters are promised.</p>
    <div class="scroll"><table><thead><tr><th>Cusp</th><th>Sign</th><th>Degree</th><th>Sign lord</th><th>Star lord</th><th>Sub lord</th><th>Sub-sub</th></tr></thead><tbody>` +
      k.cusps.slice(1).map((c) => `<tr><td>${c.house}</td><td>${c.signName}</td><td>${dms(c.deg)}</td><td>${c.sign}</td><td>${c.star}</td><td><strong>${c.sub}</strong></td><td>${c.subsub}</td></tr>`).join('') + '</tbody></table></div>';
    h += `<h3>Planet significations</h3><div class="scroll"><table><thead><tr><th>Planet</th><th>Star lord</th><th>Houses via star lord</th><th>Houses by itself</th></tr></thead><tbody>` +
      Object.entries(k.signifies).map(([g, s]) => `<tr><td>${g}</td><td>${chart.planets[g].kp.star}</td><td><strong>${s.viaStar.join(', ')}</strong></td><td>${s.own.join(', ')}</td></tr>`).join('') + '</tbody></table></div>';
    h += `<h3>House significators</h3><div class="scroll"><table><thead><tr><th>House</th><th>A: in star of occupants</th><th>B: occupants</th><th>C: in star of owner</th><th>D: owner</th></tr></thead><tbody>` +
      k.significators.slice(1).map((s, i) => `<tr><td>${i + 1}</td><td>${s.A.join(', ') || '—'}</td><td>${s.B.join(', ') || '—'}</td><td>${s.C.join(', ') || '—'}</td><td>${s.D.join(', ')}</td></tr>`).join('') + '</tbody></table></div>';
    h += '<h3>KP promise by life area</h3><ul>' + Interpret.MAIN_AREAS.map((t) => `<li><strong>${Interpret.TOPICS[t].label}:</strong> ${esc(report.areas[t].analysis.kp.text)}</li>`).join('') + '</ul>';
    $('tab-kp').innerHTML = h;
  }

  function renderLalKitab() {
    const lk = chart.lalKitab;
    let h = '<h2>Lal Kitab</h2><p class="muted">Lal Kitab reads the chart with house 1 fixed as Aries. Each planet\'s house gives its effect and a simple remedy (upay). Do remedies one at a time, for 40–43 days, and never two for the same planet together.</p>';
    h += `<div class="scroll"><table><thead><tr><th>Planet</th><th>House</th><th>Status</th><th>Effect</th><th>Remedy</th></tr></thead><tbody>` +
      Object.entries(lk.planets).map(([g, x]) => { const e = Knowledge.LAL_KITAB[g][x.house]; return `<tr><td><strong>${g}</strong></td><td>${x.house}</td><td class="${/Uchcha|Pakka/.test(x.status) ? 'good' : /Neecha/.test(x.status) ? 'bad' : ''}">${x.status}</td><td>${esc(e[0])}</td><td>${esc(e[1])}</td></tr>`; }).join('') + '</tbody></table></div>';
    h += `<p><strong class="gold">Sleeping houses:</strong> ${lk.sleepingHouses.join(', ') || 'none'} — these houses wake up when a planet transits or is activated by remedy.</p>`;
    h += `<p><strong class="gold">Sleeping planets:</strong> ${lk.sleepingPlanets.join(', ') || 'none'} — they give their results only after being awakened.</p>`;
    $('tab-lalkitab').innerHTML = h;
  }

  function renderPanchang() {
    const p = chart.panchang;
    const rows = [['Vara (weekday)', p.vara], ['Tithi', p.tithi], ['Nakshatra', p.nakshatra], ['Yoga', p.yoga], ['Karana', p.karana], ['Sunrise', p.sunrise], ['Sunset', p.sunset], ['Born during', p.bornInDay === null ? '—' : p.bornInDay ? 'Day' : 'Night'], ['Gana', p.gana], ['Nadi', p.nadi], ['Ayanamsa', dms(chart.ayanamsaValue)], ['Latitude / Longitude', `${chart.birth.lat.toFixed(4)}°, ${chart.birth.lon.toFixed(4)}°`], ['Time zone', 'UTC' + (chart.birth.tz >= 0 ? '+' : '') + chart.birth.tz]];
    $('tab-panchang').innerHTML = '<h2>Janma Panchang</h2><table><tbody>' + rows.map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join('') + '</tbody></table>';
  }

  /* ---------------- Ask ---------------- */
  const CHIPS = ['Which career suits me?', 'When will I get a job?', 'Job or business?', 'What should I study after 10th?', 'Will I study abroad?', 'When will I get married?', 'Love or arranged marriage?', 'When will I buy a house?', 'How will next year be?', 'Will I get a government job?', 'How is my money in the next 5 years?', 'When will I have children?'];
  /* ---------------- Check the chart against the past ---------------- */
  const pastKey = () => 'ji_past_' + [chart.birth.year, chart.birth.month, chart.birth.day, chart.birth.hour, chart.birth.minute, chart.birth.lat.toFixed(2), chart.birth.lon.toFixed(2)].join('_');
  function pastState() { return Voice.pastMatch(store.get(pastKey(), {})); }
  function renderPast() {
    const qs = Voice.pastQuestions(chart), ans = store.get(pastKey(), {});
    if (qs.length < 3) { $('pastBox').classList.add('hidden'); return; }
    $('pastBox').classList.remove('hidden');
    const opts = [['Yes', 1], ['Partly', 0.5], ['No', 0], ["Don't remember", null]];
    $('pastList').innerHTML = qs.map((q) => `<div class="pastQ" data-id="${q.id}"><div><strong>${fmtDate(q.start)} – ${fmtDate(q.end)}</strong> <span class="muted">(age ${q.ageFrom === q.ageTo ? q.ageFrom : q.ageFrom + '–' + q.ageTo})</span></div><div>Did this period bring ${esc(q.text)}?</div><div class="pastBtns">${opts.map(([l, v]) => `<button type="button" data-v="${v}" class="${ans[q.id] === v || (v === null && q.id in ans && ans[q.id] === null) ? 'on' : ''}">${l}</button>`).join('')}</div></div>`).join('');
    const m = pastState();
    $('pastBadge').textContent = m ? `— ${m.level === 'good' ? 'matches well ✓' : m.level === 'fair' ? 'partly matches' : 'does not match well'}` : '';
    $('pastResult').className = 'msg ' + (m ? (m.level === 'poor' ? 'bad' : 'good') : '');
    $('pastResult').textContent = !m ? 'Answer at least three to see how well the chart fits your life.'
      : m.level === 'good' ? 'Your past fits the chart well, so the timings in your answers can be trusted more.'
        : m.level === 'fair' ? 'The chart fits your past reasonably. Timings are usable, but give them a margin of a few months.'
          : 'The chart does not fit your past well. The birth time may be a few minutes off — check the birth certificate or hospital record, then try again.';
  }
  $('pastList').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    const id = b.closest('.pastQ').dataset.id, ans = store.get(pastKey(), {});
    ans[id] = b.dataset.v === 'null' ? null : +b.dataset.v; store.set(pastKey(), ans); renderPast();
  });

  function renderAsk() {
    renderPast();
    $('chips').innerHTML = CHIPS.map((q) => `<button type="button">${esc(q)}</button>`).join('');
    $('chat').innerHTML = `<div class="bubble a"><div class="src">Jyotish Insight</div>${md('Namaste' + (chart.birth.name ? ' ' + chart.birth.name : '') + '! Your chart is ready. ' + report.personality + '\n\nAsk me anything specific — career, studies, money, marriage, children, property, travel abroad, or a particular year.')}</div>`;
    const s = store.get('ji_ai', {}); $('apiKey').value = s.key || ''; $('model').value = s.model || 'claude-sonnet-5-5'; $('aiOn').checked = !!s.on && !!s.key;
  }
  $('chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { $('question').value = b.textContent; ask(); } });
  $('askForm').addEventListener('submit', (e) => { e.preventDefault(); ask(); });
  $('question').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } });
  ['apiKey', 'model', 'aiOn'].forEach((id) => $(id).addEventListener('change', () => store.set('ji_ai', { key: $('apiKey').value.trim(), model: $('model').value, on: $('aiOn').checked })));

  function bubble(cls, src, html) {
    const d = document.createElement('div'); d.className = 'bubble ' + cls; d.innerHTML = (src ? `<div class="src">${src}</div>` : '') + html;
    $('chat').appendChild(d); d.scrollIntoView({ behavior: 'smooth', block: 'start' }); return d;
  }
  async function ask() {
    const q = $('question').value.trim(); if (!q || !chart) return;
    $('question').value = '';
    bubble('q', '', esc(q));
    const engine = Interpret.answer(chart, q), human = Voice.answer(chart, q, { past: pastState() });
    const why = `<details class="why"><summary>The astrology behind this</summary>${md(human.technical)}</details>`;
    const useAI = $('aiOn').checked && $('apiKey').value.trim();
    if (!useAI) { bubble('a', 'Jyotish Insight · Lagna + Chandra + KP + Lal Kitab', md(human.text) + why); return; }
    const wait = bubble('a', 'Claude · deep analysis', '<span class="typing">Analysing your chart…</span>');
    try {
      const text = await askClaude(q, human.text + '\n\nTECHNICAL WORKING:\n' + engine.text);
      wait.innerHTML = '<div class="src">Claude · deep analysis</div>' + md(text);
    } catch (err) {
      wait.innerHTML = '<div class="src">Claude unavailable — showing the built-in reading</div>' + `<p class="bad">${esc(err.message)}</p>` + md(human.text) + why;
    }
  }

  const SYSTEM = `You are a senior Vedic astrologer with decades of practice in Parashari Jyotish, Chandra Lagna analysis, Krishnamurti Paddhati (KP) and Lal Kitab. Talk to the person the way a wise, warm family astrologer talks across the table: plainly, personally, and with judgement, never like a report generator.
How to think:
- Work out what they are really asking and why, and read it against their age and stage of life (a 16-year-old asking about a job needs different guidance from a 35-year-old).
- Weigh Lagna, Moon sign, karaka, KP cusp sub-lord, dasha and Jupiter/Saturn transits against each other. Pick the one or two factors that truly decide the answer; do not list everything. Where the methods disagree, say so and say how confident you are.
- Notice contradictions and explain what they mean in life (for example, a weak planet in a good house: the opportunity comes, but the skill must be built).
- Time events the way senior Indian astrologers do: (1) is it PROMISED in the natal chart, (2) does the running dasha/antardasha ACTIVATE it, (3) do Jupiter and Saturn TRIGGER it together (double transit on the relevant house). A signal seen from both Lagna and Moon is strong; from one only is "possible". Give the year or months, not just a vague range.
- If the asked-about house is not activated in the period they name, say so honestly and point them to what IS activated then.
- Cross-check the divisional chart before answering: Navamsa (D9) for marriage and inner strength, Dashamsa (D10) for career.
- Apply Parashara (BPHS): functional benefic/malefic and yogakaraka by Lagna (ch. 34), the planet's avastha or 'age' by degree (ch. 45), sarvashtakavarga points for house strength and for whether a transit delivers (ch. 66-72), karako bhava nashaya, and the main/sub-period lords' mutual position (6/8/12 from each other = friction).
- Use the Jaimini angle where it helps: Atmakaraka (soul lesson), Amatyakaraka (career), Darakaraka (spouse).
- Treat the Moon as the judge of whether results are felt; a weak Moon means results arrive later or feel muted.
- If the person's past-event check shows a poor match, tell them the birth time may be off and to hold dates loosely.
- Your reading should leave them empowered, never afraid: name difficulties along with what they can do about them.
How to answer:
- First sentence: the direct answer in everyday words, with dates from the dasha list (and their approximate age) when timing is asked.
- Then a short, flowing explanation in plain language. Technical terms only in brackets, if at all. No bullet-point dumps.
- Then what you would actually do in their place, and at most one or two simple, harmless Lal Kitab or traditional remedies.
- About 200-350 words. Use **bold** only for the key verdict and dates.
Rules: use ONLY the computed chart data provided; never invent positions or dates. The built-in draft is a starting point — correct it if you disagree and say why. Never give medical diagnoses, death predictions, or definitive financial/legal advice; suggest a qualified professional for those. Be honest about difficulties, but never frightening. Answer in the language the user writes in.`;
  async function askClaude(q, draft) {
    const key = $('apiKey').value.trim(), model = $('model').value;
    const ck = Voice.charaKarakas(chart), ms = Voice.moonState(chart), pm = pastState();
    const ctx = Interpret.llmContext(chart, report) + `\nJAIMINI: Atmakaraka ${ck.AK}, Amatyakaraka ${ck.AmK}, Darakaraka ${ck.DK}.\nMOON CONDITION: ${ms.weak ? 'weak' : ms.strong ? 'strong' : 'average'}.\nPARASHARA: functional roles ${Object.entries(Parashara.analyse(chart).fn).map(([g, x]) => g + ' ' + x.role).join(', ')}; avasthas ${Object.entries(Parashara.analyse(chart).av).filter(([, x]) => x).map(([g, x]) => g + ' ' + x.name).join(', ')}; sarvashtakavarga by house ${Array.from({ length: 12 }, (_, i) => 'H' + (i + 1) + ' ' + Parashara.analyse(chart).ak.houseSAV(i + 1)).join(', ')}; karako bhava nashaya ${Parashara.analyse(chart).kbn.map((x) => x.planet + ' in ' + x.house).join(', ') || 'none'}.\nPAST-EVENT CHECK: ${pm ? pm.level + ' match (' + pm.n + ' events)' : 'not done'}.\nNAVAMSA/D10 SIGNS: ${Object.values(chart.planets).map((p) => p.name + ' D9 ' + SIGNS[p.navamsa] + ' / D10 ' + SIGNS[p.dashamsa]).join('; ')}`;
    const messages = aiHistory.slice(-6).concat([{ role: 'user', content: `COMPUTED CHART:\n${ctx}\n\nBUILT-IN DRAFT ANSWER:\n${draft}\n\nQUESTION: ${q}` }]);
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model, max_tokens: 1500, system: SYSTEM, messages })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data.error && data.error.message) || 'API error ' + res.status);
    const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    aiHistory.push({ role: 'user', content: q }, { role: 'assistant', content: text });
    return text;
  }

  /* ---------------- Init ---------------- */
  refreshProfiles();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__ji = { get chart() { return chart; }, get report() { return report; } };
})();
