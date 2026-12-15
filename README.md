# Jyotish Insight

An astrology web app that combines **Lagna (Ascendant)**, **Chandra Rashi (Moon sign)**, **KP (Krishnamurti Paddhati)** and **Lal Kitab** to give specific, explained predictions and to answer any question you ask.

Enter date, time and place of birth. The app looks up the latitude and longitude, builds the full kundli and reads it the way a human astrologer would. It weighs several views against each other and shows its reasoning.

Everything runs in the browser. No server and no sign-up are needed, and no birth data leaves your device unless you turn on the optional Claude AI mode.

## Features

| Area | What you get |
|---|---|
| **Place → Lat/Long** | Type the place of birth and latitude/longitude fill in automatically: a built-in panchang-style table of 130+ Indian and world cities (works offline), then an automatic OpenStreetMap search (Open-Meteo as backup) for any town or village. The time zone is set for the birth date itself: IST for India, including wartime IST+6:30 (1942–45), and the IANA time zone database elsewhere, so daylight saving is right. |
| **Kundli** | D1 Lagna chart, Chandra chart, Navamsa (D9), Dashamsa (D10), KP Bhava Chalit and the Lal Kitab chart, drawn in North Indian style |
| **Planets** | Sidereal position, nakshatra & pada, star lord, sub lord, dignity (exalted/own/friend/enemy/debilitated), combustion, retrograde, house, KP house, navamsa |
| **Panchang** | Vara, tithi, nakshatra, yoga, karana, sunrise/sunset, gana, nadi |
| **Vimshottari Dasha** | Mahadasha → Antardasha → Pratyantar with exact dates and the KP houses each lord signifies |
| **KP** | Placidus cusps, cusp star/sub/sub-sub lords, planet significations, four-fold house significators, and a promise verdict for each life area |
| **Yogas** | Gajakesari, Budhaditya, Pancha Mahapurusha, Raja, Dhana, Viparita Raja, Chandra-Mangal, Kemadruma, Manglik (with cancellation), Kaal Sarp, Neecha Bhanga |
| **Transits** | Current Jupiter/Saturn/Rahu/Ketu from Moon and Lagna, Sade Sati and Dhaiya detection |
| **Lal Kitab** | Pakka ghar / uchcha / neecha status per planet, effect and remedy (upay) for every planet-in-house, sleeping houses and planets |
| **Predictions** | Personality, current period, and a star rating with reasoning for career, income, education, marriage, children, family, health, property and foreign. Also suitable career fields and subjects, and a 20-year timeline of important events |
| **Ask anything** | Questions in plain English (some Hinglish words too), e.g. *"When will I get a job?"*, *"Job or business?"*, *"Which subject after 10th?"*, *"Will I study abroad?"*, *"How will 2027 be for money?"*, *"Government job?"*, *"Love or arranged marriage?"*. Each answer gives a verdict, date windows, the reasoning from Lagna, Chandra, KP and dasha, and Lal Kitab remedies |
| **Claude AI (optional)** | Paste your own Anthropic API key to have Claude reason over the full computed chart, like a senior astrologer, for nuanced follow-up questions |
| **Installable** | PWA: on Android Chrome, use *Add to Home screen*. Works offline after the first visit. |

## How the "analytical mind" works

For every life area, the engine (`js/interpret.js`) does the following:

1. **Lagna view:** looks at the house sign, its lord's dignity and placement, occupants (benefic or malefic, with upachaya exceptions), Jupiter/Saturn/Mars/Rahu aspects, and combustion or retrogression.
2. **Chandra Lagna view:** repeats the same analysis from the Moon sign, then compares the two views ("outer results vs. inner ease").
3. **Karaka:** checks the natural significator's strength (Venus/Jupiter for marriage, Jupiter for children, Sun/Saturn/Mercury for career, and so on).
4. **KP promise:** takes the cusp sub-lord, finds the houses it signifies through its star lord and through itself, and checks them against favourable and obstructing house groups (e.g. marriage 2-7-11 vs 1-6-10).
5. **Timing:** scores every Mahadasha–Antardasha by its lords' KP significations, karaka role and Parashari links. It adds Jupiter (and, for major events, Saturn) transit support, then picks the strongest windows and the sharpest Pratyantar inside each one.
6. **Lal Kitab:** gives the effect and remedy for the planets that rule or occupy the area.

## Accuracy

The astronomy engine (`js/astro.js`) uses no external libraries. Its algorithms come from Meeus, *Astronomical Algorithms* (Sun, Moon), JPL Keplerian elements (Mercury–Mars) and perturbed elements for Jupiter and Saturn. Typical error compared with reference ephemerides:

- Sun, Moon: about 0.01°
- Mercury–Mars: about 0.01–0.02°
- Jupiter, Saturn: about 0.02–0.05°

Ayanamsa: Lahiri (default), KP (Krishnamurti) or Raman. KP always uses the KP ayanamsa with Placidus cusps. Rahu/Ketu can be set to mean or true node. Run `node tests/astro_ref.js` to see the checks.

The birth time matters most: the Lagna moves about 1° every 4 minutes, and KP sub-lords can change within a minute or two.

## Run locally

```bash
# any static server works
python3 -m http.server 8000
# open http://localhost:8000
```

## Project structure

```
index.html          UI
css/style.css       styles (mobile-first, dark theme)
js/astro.js         astronomy: planets, ayanamsa, ascendant, Placidus, sunrise
js/jyotish.js       chart: rashi, nakshatra, dasha, KP, panchang, yogas, Lal Kitab houses, transits
js/knowledge.js     interpretive text: rashi/nakshatra traits, careers, Lal Kitab effects & remedies
js/interpret.js     analysis engine, predictions, timing, question answering, AI context
js/places.js        city table + OpenStreetMap geocoding + time zones
js/app.js           UI wiring, chart drawing, Claude integration
sw.js, manifest.json  PWA / offline
tests/              reference & smoke tests (node)
```

## Disclaimer

Astrology is a traditional system of interpretation, not a science. Use these readings for reflection and planning, not for medical, legal or financial decisions.
