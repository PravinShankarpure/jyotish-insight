/*
 * knowledge.js — interpretive text used by the analysis engine.
 * Written as traditional Jyotish / Lal Kitab guidance in plain language.
 */
(function (root) {
  'use strict';
  const K = {};

  K.LAGNA_TRAITS = [
    'Aries Lagna: direct, energetic and quick to act. You like to lead and start things; patience and finishing what you start are your growth areas.',
    'Taurus Lagna: steady, practical and loyal. You value security, comfort and beauty; you build slowly but solidly. Stubbornness can slow change.',
    'Gemini Lagna: curious, talkative and adaptable. You learn fast and enjoy variety; focusing on one goal at a time brings the biggest results.',
    'Cancer Lagna: caring, intuitive and protective of family. Home and emotional security matter deeply; moods can swing with circumstances.',
    'Leo Lagna: confident, generous and dignified. You want to shine and be respected; leadership comes naturally, pride needs watching.',
    'Virgo Lagna: analytical, precise and helpful. You notice details others miss and like to improve things; avoid over-worrying and self-criticism.',
    'Libra Lagna: balanced, diplomatic and fair. You work best with partners and value harmony and aesthetics; decisiveness is the lesson.',
    'Scorpio Lagna: intense, determined and private. You dig deep, research well and transform through crises; trust is earned slowly with you.',
    'Sagittarius Lagna: optimistic, principled and freedom-loving. Learning, travel and higher purpose drive you; avoid over-promising.',
    'Capricorn Lagna: disciplined, ambitious and responsible. Success comes steadily through effort and grows with age; allow yourself rest.',
    'Aquarius Lagna: independent, inventive and humanitarian. You think differently and like systems and networks; emotional expression is a growth area.',
    'Pisces Lagna: compassionate, imaginative and spiritual. You sense what others feel and are creative; clear boundaries protect your energy.'
  ];
  K.MOON_TRAITS = [
    'Moon in Aries (Mesha rashi): emotionally quick and courageous, impatient when blocked; you recover from setbacks fast.',
    'Moon in Taurus (Vrishabha rashi, exalted): emotionally stable, content and sensual; strong memory and a calm mind are your assets.',
    'Moon in Gemini (Mithuna rashi): a restless, curious mind that needs conversation and learning; prone to overthinking.',
    'Moon in Cancer (Karka rashi, own sign): deeply caring, attached to family and home; very intuitive, sensitive to atmosphere.',
    'Moon in Leo (Simha rashi): warm-hearted and proud; needs appreciation; generous with loved ones.',
    'Moon in Virgo (Kanya rashi): practical, service-minded and analytical feelings; worry is the main thing to manage.',
    'Moon in Libra (Tula rashi): seeks harmony and companionship; artistic taste; dislikes conflict and may postpone decisions.',
    'Moon in Scorpio (Vrishchika rashi, debilitated): intense emotions, strong intuition and secrecy; transformation through emotional tests.',
    'Moon in Sagittarius (Dhanu rashi): optimistic, philosophical and honest; needs freedom and meaning.',
    'Moon in Capricorn (Makara rashi): emotionally reserved, responsible and goal-oriented; matures into great strength.',
    'Moon in Aquarius (Kumbha rashi): detached yet humanitarian; thinks in ideas and groups; values friendship.',
    'Moon in Pisces (Meena rashi): dreamy, compassionate and spiritual; very empathetic, needs quiet time to recharge.'
  ];
  K.NAKSHATRA_TRAITS = [
    'Ashwini (Ketu): quick, pioneering, healing ability; acts fast.', 'Bharani (Venus): strong willpower, bears responsibility, creative intensity.',
    'Krittika (Sun): sharp, truthful, critical eye; leadership with discipline.', 'Rohini (Moon): charming, artistic, growth-oriented; loves comfort.',
    'Mrigashira (Mars): seeker, curious, researching mind; restless.', 'Ardra (Rahu): intellectual storms, transformation through effort; technical ability.',
    'Punarvasu (Jupiter): returns to goodness, optimistic, resilient and generous.', 'Pushya (Saturn): nurturing, disciplined, most auspicious for growth.',
    'Ashlesha (Mercury): perceptive, strategic, persuasive; guard against suspicion.', 'Magha (Ketu): ancestral pride, leadership, tradition and authority.',
    'Purva Phalguni (Venus): enjoyment, creativity, romance and rest.', 'Uttara Phalguni (Sun): reliable friend, contracts, steady support and service.',
    'Hasta (Moon): skilful hands, humour, practical intelligence.', 'Chitra (Mars): designer, builder, aesthetic brilliance.',
    'Swati (Rahu): independent, business-minded, flexible like the wind.', 'Vishakha (Jupiter): goal-focused, ambitious, achieves through persistence.',
    'Anuradha (Saturn): devoted friend, organiser, success abroad or in groups.', 'Jyeshtha (Mercury): protective, senior responsibility, sharp intellect.',
    'Mula (Ketu): gets to the root, research, upheaval then rebuilding.', 'Purva Ashadha (Venus): invincible spirit, persuasive, purifying.',
    'Uttara Ashadha (Sun): lasting victory, ethics, leadership that endures.', 'Shravana (Moon): listening, learning, teaching and connecting.',
    'Dhanishta (Mars): rhythm, wealth, music and teamwork.', 'Shatabhisha (Rahu): healer, scientist, secretive researcher.',
    'Purva Bhadrapada (Jupiter): idealistic fire, intense convictions.', 'Uttara Bhadrapada (Saturn): depth, patience, wisdom and self-control.',
    'Revati (Mercury): gentle guide, protective, completes journeys.'
  ];

  // Careers by planet
  K.CAREER = {
    Sun: 'government or administrative roles, management and leadership, politics, medicine (especially general physician/cardiology), civil services',
    Moon: 'hospitality, nursing and care work, food and dairy, public relations, psychology, import-export, anything that serves the public',
    Mars: 'engineering, defence/police, surgery, sports, real estate and construction, technical/mechanical work, manufacturing',
    Mercury: 'IT and software, commerce and accounting, writing, journalism, communication, analytics, banking, teaching mathematics',
    Jupiter: 'teaching and academia, law and judiciary, finance and advisory, banking, consulting, spiritual or counselling roles',
    Venus: 'arts, design, fashion, media, entertainment, hospitality, luxury goods, beauty, architecture/interiors',
    Saturn: 'industry, infrastructure, mining/oil, research, law, operations, large organisations and long-term service roles',
    Rahu: 'technology, AI/computers, aviation, foreign companies, media, research in new fields, unconventional or fast-growing sectors',
    Ketu: 'research, coding, data science, alternative healing, spiritual work, investigation, niche technical expertise'
  };
  K.EDUCATION = {
    Sun: 'medicine, political science, administration, physics',
    Moon: 'psychology, nursing, hospitality, literature, life sciences',
    Mars: 'engineering, surgery, sports science, mechanical or civil fields',
    Mercury: 'mathematics, commerce, computer science, languages, journalism',
    Jupiter: 'law, finance, economics, philosophy, teaching, management',
    Venus: 'fine arts, design, music, fashion, architecture, media',
    Saturn: 'technical subjects, history, geology, agriculture, research',
    Rahu: 'computer science, foreign languages, aviation, electronics, AI',
    Ketu: 'research, mathematics, programming, astrology/occult, medicine (diagnostics)'
  };

  K.HOUSE_MEANING = ['', 'self, body, personality', 'wealth, family, speech', 'courage, siblings, short travel, skills', 'home, mother, property, schooling, peace of mind',
    'intelligence, children, romance, creativity, past merit', 'service, competition, loans, illness, enemies', 'marriage, partners, business, public dealings',
    'sudden events, longevity, inheritance, research, secrets', 'fortune, father, guru, higher learning, dharma, long travel', 'career, status, action, reputation',
    'gains, income, friends, fulfilment of desires', 'expenses, foreign lands, sleep, spirituality, losses'];

  K.PLANET_NATURE = {
    Sun: 'authority, father, self-confidence, government', Moon: 'mind, mother, emotions, public', Mars: 'energy, courage, siblings, property, conflict',
    Mercury: 'intellect, speech, trade, learning', Jupiter: 'wisdom, children, wealth, teachers, blessings', Venus: 'love, marriage, comfort, arts, vehicles',
    Saturn: 'discipline, delay, hard work, longevity, service', Rahu: 'ambition, foreign, technology, sudden rise, obsession', Ketu: 'detachment, research, spirituality, sudden breaks'
  };

  // Lal Kitab: [effect, remedy] per planet per house (1..12)
  K.LAL_KITAB = {
    Sun: [null,
      ['Self-confident, government favour and good health; ego can create friction.', 'Offer water to the rising Sun; avoid taking things for free.'],
      ['Family authority and earnings through own effort; disputes over family property possible.', 'Donate coconut or almonds at a temple; keep good relations in the family.'],
      ['Courage, support from siblings and good fortune from self-effort.', 'Respect your mother and elders; keep your word.'],
      ['Comforts, inheritance and property; mind can be restless.', 'Help visually challenged people; donate food to the needy.'],
      ['Sharp intelligence; recognition and good children.', 'Offer jaggery at a temple; avoid shortcuts and dishonest means.'],
      ['Wins over competitors; strong administration.', 'Keep Ganga-jal at home; feed jaggery to cows or monkeys.'],
      ['Ego clashes can delay marriage or strain partnerships.', 'Before meals, offer a small portion of food to fire; be humble with your partner.'],
      ['Long life but sudden ups and downs; strain with authorities.', 'Drop a copper coin in flowing water.'],
      ['Fortunate, generous, supported by father and teachers.', 'Keep silver items at home; do not accept silver as a gift.'],
      ['Status, authority and possible government work.', 'Drop a copper coin in a river; avoid wearing too much black or blue.'],
      ['Gains through influential people; long life.', 'Keep vegetarian food habits and avoid alcohol.'],
      ['Expenses and foreign connections; sleep can be disturbed.', 'Keep an open courtyard or open space at home; help others without expecting return.']
    ],
    Moon: [null,
      ['Caring, popular and sensitive; moods fluctuate.', 'Wear silver; respect and serve your mother.'],
      ['Wealth through family and sweet speech.', 'Keep a square piece of silver; avoid harsh words.'],
      ['Good learning and long life; spends on others.', 'Offer milk or rice to young girls on happy occasions.'],
      ['Very strong: peace of mind, happy home and mother\'s blessings.', 'Serve your mother and elderly women; do not sell milk.'],
      ['Intelligent but emotional about children and investments.', 'Speak gently; avoid greed and speculation.'],
      ['Worries and an unsettled mind at times.', 'Serve your parents; avoid drinking milk at night.'],
      ['Attractive; marriage happiness depends on family harmony.', 'Keep relations with mother and spouse respectful; never sell milk or water.'],
      ['Emotional tests; concern for elders.', 'Water a peepal tree; take blessings of elders.'],
      ['Religious, fond of travel, fortunate.', 'Keep silver at home; serve the needy.'],
      ['Career linked to the public, with ups and downs.', 'Avoid alcohol, especially at night; keep river water at home.'],
      ['Gains through mother and women; generous.', 'Donate milk on Mondays; wear silver.'],
      ['Expenses, light sleep, spiritual bent.', 'Keep a glass of water by your bed at night and pour it on a plant in the morning.']
    ],
    Mars: [null,
      ['Energetic, brave and a leader; short temper.', 'Never lie; share sweets on Tuesdays.'],
      ['Earns through property; speech can be harsh.', 'Help your siblings and in-laws; offer sweets at a temple.'],
      ['Courageous, prosperous, siblings supportive.', 'Wear a silver ring; respect your brothers.'],
      ['Restless home life and anger at home.', 'Pour milk at the roots of a banyan tree.'],
      ['Brave children; impulsive investments.', 'Plant a neem tree; maintain good character.'],
      ['Victory over enemies and good health.', 'Share sweets on happy occasions; respect maternal relatives.'],
      ['Strong-willed partnership; arguments with spouse.', 'Keep a solid piece of silver; offer sweets at a temple.'],
      ['Sudden events and accidents need care.', 'Feed sweet rotis to dogs; donate on Tuesdays.'],
      ['Fortune through brothers; courage in principles.', 'Respect your elder brother and his family.'],
      ['Excellent for career, property and leadership.', 'Do not sell ancestral property; donate red lentils.'],
      ['Gains through property and business.', 'Keep a pot of honey at home.'],
      ['Wasted energy and expenses.', 'Eat something sweet before leaving home; offer sweets at a Hanuman temple.']
    ],
    Mercury: [null,
      ['Witty, business-minded and youthful.', 'Avoid gossip and keep good company.'],
      ['Eloquent; earns through intellect and trade.', 'Keep good relations with sisters and daughters.'],
      ['Good communicator; misunderstandings with siblings.', 'Feed birds; donate green items.'],
      ['Good education and comforts.', 'Wear a silver chain.'],
      ['Sharp intellect; intelligent children.', 'Serve cows; keep promises.'],
      ['Analytical; wins disputes; good in business.', 'Keep green plants at home; respect your daughters/sisters.'],
      ['Good for business partnerships and contracts.', 'Avoid speculation; keep good relations with in-laws.'],
      ['Nervous strain; watch your words.', 'Donate green moong dal; put a copper coin in flowing water.'],
      ['Learning, religion and fortune through intellect.', 'Respect teachers; avoid wearing green on Wednesdays if things go wrong.'],
      ['Career in trade, writing or communication.', 'Avoid alcohol and non-vegetarian food.'],
      ['Gains through business and friends.', 'Avoid deceitful associates; wear copper.'],
      ['Anxiety and wasteful expenses.', 'Put a copper coin in flowing water; avoid gossip and lies.']
    ],
    Jupiter: [null,
      ['Wise, respected and healthy.', 'Apply a saffron or turmeric tilak; serve teachers.'],
      ['Wealth, family happiness and respect.', 'Donate at a temple; respect elders.'],
      ['Courage with wisdom; supportive siblings.', 'Respect and serve young girls on festivals.'],
      ['Very fortunate: comforts and property.', 'Respect elders; do not build a temple inside the house.'],
      ['Good children and education.', 'Serve teachers and priests; avoid accepting charity.'],
      ['Service-minded; watch debts.', 'Feed cows; donate yellow items on Thursdays.'],
      ['Good-natured spouse; blessed partnerships.', 'Respect your father and gurus.'],
      ['Hidden knowledge and inheritance.', 'Water a peepal tree; donate at a temple.'],
      ['Highly fortunate and religious; father supportive.', 'Visit temples regularly; avoid alcohol.'],
      ['Career needs honesty and patience.', 'Apply a saffron tilak; float almonds in a river.'],
      ['Gains; manage family property carefully.', 'Keep turmeric or gold; serve your father.'],
      ['Spiritual, charitable, spends on good causes.', 'Do selfless service; avoid lies and gossip.']
    ],
    Venus: [null,
      ['Attractive and artistic; romantic nature.', 'Feed cows; keep your clothes and home clean.'],
      ['Wealth, good food and family happiness.', 'Give food to cows.'],
      ['Artistic communication; enjoys life.', 'Respect your partner.'],
      ['Vehicles, comfort and luxury at home.', 'Keep your home clean and fragrant.'],
      ['Romance, creativity and talented children.', 'Maintain good character; feed cows.'],
      ['Relationship ups and downs.', 'Keep your partner happy and respected; donate white items.'],
      ['Happy marriage and good partnerships.', 'Feed a cow regularly.'],
      ['Delays in relationships.', 'Avoid accepting charity; drop copper coins in flowing water.'],
      ['Fortune and wealth.', 'Keep silver; respect your spouse.'],
      ['Career in arts or luxury fields.', 'Avoid alcohol; keep cordial relations at work.'],
      ['Gains through partners and women.', 'Donate white clothes.'],
      ['Comforts, pleasures and spiritual balance.', 'Keep your spouse happy; donate blue flowers at a temple.']
    ],
    Saturn: [null,
      ['Hardworking; results come with delay.', 'Avoid alcohol and non-vegetarian food; offer mustard oil on Saturdays.'],
      ['Wealth through hard work; blunt speech.', 'Feed crows; visit a Shani temple on Saturdays.'],
      ['Strong willpower and long life.', 'Feed dogs.'],
      ['Property matters need care.', 'Serve elderly people; donate black gram.'],
      ['Delays or breaks in education/children.', 'Offer almonds at a temple; be patient and disciplined.'],
      ['Victory through hard work.', 'Feed a black dog; avoid buying leather goods on Saturdays.'],
      ['Stable marriage; wealth through business.', 'Keep honesty in partnerships; serve a black cow.'],
      ['Long life with obstacles.', 'Keep a square piece of silver; avoid alcohol.'],
      ['Fortune through effort; travel.', 'Help labourers and the needy.'],
      ['Ambitious; career rises through perseverance.', 'Avoid alcohol and non-vegetarian food; visit a temple.'],
      ['Wealth through service or industry.', 'Donate mustard oil on Saturdays.'],
      ['Expenses; foreign links.', 'Keep integrity; feed crows and dogs.']
    ],
    Rahu: [null,
      ['Unconventional personality; confusion at times.', 'Wear silver around the neck.'],
      ['Financial fluctuations.', 'Keep a solid silver ball; respect your mother.'],
      ['Bold, successful, enjoys travel.', 'Do not keep broken electrical items at home.'],
      ['Restless home atmosphere.', 'Offer barley or a coconut in flowing water.'],
      ['Unexpected issues with studies or children.', 'Keep a silver elephant at home.'],
      ['Defeats enemies.', 'Feed dogs; keep a brown dog if possible.'],
      ['Sudden events in marriage or partnerships.', 'Offer a coconut in flowing water.'],
      ['Sudden events and hidden worries.', 'Drop coal in flowing water.'],
      ['Tests in faith and fortune.', 'Apply a saffron tilak; keep the family united.'],
      ['Career ups and downs; political skill.', 'Cover your head in places of worship; donate to the blind.'],
      ['Gains through unconventional means.', 'Wear iron or silver.'],
      ['Expenses and sleep issues.', 'Eat in the kitchen; keep fennel (saunf) under your pillow.']
    ],
    Ketu: [null,
      ['Spiritual, intuitive; concern for children.', 'Feed dogs; donate a black-and-white blanket.'],
      ['Travel; family matters need attention.', 'Apply a saffron tilak.'],
      ['Sibling issues; travel.', 'Use saffron; feed dogs.'],
      ['Mother\'s blessings; inner peace with effort.', 'Wear silver; keep or feed a dog.'],
      ['Matters of children need care.', 'Donate milk and sugar.'],
      ['Victory and travels.', 'Feed dogs.'],
      ['Spouse or partner\'s health needs care.', 'Avoid false promises; feed dogs.'],
      ['Health tests for family.', 'Donate a black-and-white blanket; feed dogs.'],
      ['Fortune; obedient children.', 'Keep gold; respect elders.'],
      ['Career fluctuations.', 'Keep silver in your pocket; avoid lies.'],
      ['Gains and fulfilled desires.', 'Feed dogs.'],
      ['Spiritual progress and comforts.', 'Avoid cruelty to animals; meditate.']
    ]
  };

  root.Knowledge = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
