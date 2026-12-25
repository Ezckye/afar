// What there is to say about what goes through us. How much of each there is right now is worked out in ../through.js, so these texts only have what those numbers don't
// say. Looked up in December 2026.

/** `name` is on the button, `title` over the card and `line` in lists. `text` is the story, `how` says what is known and what is made up, and `from` is where that is from. */
export const KINDS = {
  all: {
    name: 'All at once',
    title: 'What goes through you right now',
    line: 'Seven kinds of things, each from where it really comes from.',
    text: [
      'You look solid, and so does the ground. But most of what flies around in space hardly notices either. While you read this sentence, hundreds of trillions of particles go through you.',
      'So here you are made of glass, and so is the Earth. Each kind comes from its true direction over your city at this very moment: from the Sun, out of the air, out of the ground, from the stars of the Swan, and out of yourself.',
    ],
    how: ['Next to each other like this, they are only a small sample. On its own page, each kind says how many there are.'],
    from: [],
  },
  sun: {
    name: 'The Sun',
    title: 'The Sun shines through you',
    line: 'By day from above, and at night through the whole Earth.',
    text: [
      'In the middle of the Sun, hydrogen turns into helium. That is what makes it shine, and it also makes neutrinos, particles that hardly notice anything in their way. The light needs tens of thousands of years to find its way out of the Sun. The neutrinos are out after two seconds, and here after eight minutes.',
      'So the Sun shines at night, too. It stands below your feet then, and its neutrinos come up through the Earth. About once a week, one of them bumps into something in you. All the others fly on.',
      'There is a photo of the Sun in this light. It was taken inside of an old mine in Japan, by day and by night, and took 500 days. The same detector counts 3 percent more of them at night, because the Earth turns some of them into a kind that it sees better.',
    ],
    how: [
      'How many there are is known from how brightly the Sun shines, and has been counted: 65 billion a second for each square centimeter. How much of you is in their way was measured on this figure, which is 1.70 meters tall.',
      'In many places you can read that you catch only one in your whole life. But a detector in Italy that also sees the weakest ones has counted about 190 a day in 100 tonnes. In 70 kilograms, that makes one a week.',
      'The lines are slow, or there would be nothing to see. In truth, they cross the whole Earth in 43 thousandths of a second. The colors of the inside are made up, but how large each part is has been measured with earthquakes.',
    ],
    from: [
      ['https://arxiv.org/pdf/2105.13858', 'All kinds, counted', 'Borexino, 2021'],
      ['https://science.nasa.gov/image-article/apod-1998-june-05-neutrinos-in-the-sun/', 'The photo of the Sun', 'NASA'],
      ['https://physics.aps.org/articles/v7/24', 'Brighter at night', 'APS, 2014'],
      ['https://www.princeton.edu/news/2014/09/17/neutrino-experiment-reaches-sun-has-princeton-roots', 'Out of the Sun', 'Princeton'],
    ],
  },
  rays: {
    name: 'Cosmic rays',
    title: 'Rain from exploded stars',
    line: 'Muons, one by one, as often as they really come.',
    text: [
      'Somewhere in our Galaxy, a star blew up long ago, and flung single particles into space, nearly as fast as light. When one of them hits our air, about 15 kilometers up, it bursts into a shower of new ones. What reaches the ground are mostly muons, which are like electrons, but 200 times as heavy.',
      'They shouldn’t get here at all. A muon lives for two millionths of a second, time enough for 700 meters. But time goes by more slowly for whoever is that fast, just as Einstein said. So they make it, and you can see that he was right by counting them.',
      'They go through you, through the house and deep into the ground. Most come from high above, so more of them hit you when you lie down. It has always been like this, and is not considered a danger.',
    ],
    how: [
      'At sea level, about one comes down on each square centimeter in a minute. Higher up there are more of them, and Afar leaves that out. When each one comes is left to chance, and so is its direction, but there are as many as there should be, and most of them come from above.',
      'Each line is one muon. It stays for half a second, or you would miss it.',
    ],
    from: [
      ['https://ccwww.kek.jp/pdg/2001/cosmicrayrpp.pdf', 'How many there are', 'Particle Data Group'],
      ['https://abc.lbl.gov/cosmic/SKliewer/Cosmic_Rays/Muons.htm', 'What muons are', 'Berkeley Lab'],
      ['https://www.nasa.gov/missions/fermi/nasas-fermi-proves-supernova-remnants-produce-cosmic-rays/', 'Out of exploded stars', 'NASA, 2013'],
      ['https://livescience.com/physics-mathematics/how-many-cosmic-particles-are-passing-through-your-body-at-any-moment', 'Through a body', 'Live Science'],
    ],
  },
  satellites: {
    name: 'Satellites',
    title: 'Satellites that call you',
    line: 'Every one that could tell your phone where it is.',
    text: [
      'Each of these satellites calls out all the time what time it is and where it is, to more than a third of the Earth at once. Your phone listens to at least four of them. From how late each call arrives, it works out where you are.',
      'They send with about as much power as a few old light bulbs need, from 20,000 kilometers away or more. Of that, a ten-thousandth of a trillionth of a watt reaches a phone. It is a small wonder that this works.',
      'This is the only one of the seven that doesn’t go through you. A few centimeters of you are enough to swallow these waves, and so is the ground. That is why only the satellites above your horizon count.',
    ],
    how: ['The satellites are where they really are. Some of them are only held in reserve, and may be silent. The lines are slow: in truth, each call is here after about a tenth of a second.'],
    from: [
      ['https://link.springer.com/doi/10.1007/s00190-017-1082-2', 'How strongly they send', 'Steigenberger, 2018'],
      ['https://www.e-education.psu.edu/geog862/node/1861', 'What arrives of it', 'Penn State'],
      ['https://emf-portal.org/en/cms/page/home/effects/radio-frequency', 'How far waves get into us', 'EMF-Portal'],
    ],
  },
  earth: {
    name: 'The Earth',
    title: 'The Earth shines, too',
    line: 'Every stone sends out neutrinos, and most come from the side.',
    text: [
      'There is a little uranium, thorium and radioactive potassium in every rock. When one of these atoms decays, it sends out neutrinos, and they come up through the ground everywhere.',
      'Most don’t come from straight below. In the crust under our feet, all three are far more common than farther down, and along the horizon there is the most crust to look through. Two out of three come from less than 30 degrees below it.',
      'The same decays heat the Earth from inside. Nearly half of all the heat that comes out of it is theirs, and the rest is left from when it was made. Together they push the continents around, and feed the volcanoes. The first of these neutrinos were counted in 2005, in the same old mine that has the photo of the Sun.',
    ],
    how: [
      'Afar takes the same ground for everybody: 35 kilometers of continent on top of the mantle, with as much of the three in each as geologists think there is. On an island far out in the ocean there would be fewer of them. The result lies between what detectors in Japan and in Italy have counted.',
      'Strictly speaking, these are antineutrinos, and so are most of your own. Afar calls all of them neutrinos.',
    ],
    from: [
      ['https://newscenter.lbl.gov/2005/07/27/first-measurement-of-geoneutrinos-at-kamland/', 'The first ones', 'Berkeley Lab, 2005'],
      ['https://arxiv.org/pdf/hep-ph/0406001', 'Where they come from', 'Fields, 2004'],
      ['https://arxiv.org/pdf/2209.13746', 'The heat of the Earth', 'Bellini, 2022'],
    ],
  },
  bang: {
    name: 'The Big Bang',
    title: 'Left over from the Big Bang',
    line: 'Neutrinos that have been on their way for 13.8 billion years.',
    text: [
      'When the universe was one second old, everything in it was so hot and so close together that even neutrinos got stuck. Then there was room enough, and they have been flying ever since. Of all that is known to go through you, nothing has been on its way for longer.',
      'Every cubic centimeter of space has more than 300 of them, here and everywhere else. So 23 million are in you at any moment, wherever you go.',
      'Nobody has ever caught one. They have so little energy left that they hardly do anything at all. What gives them away is how they shaped the oldest light in the universe.',
    ],
    how: ['How many there are follows from that oldest light, which has been measured very well. How fast they fly depends on how heavy they are, and nobody knows that yet. So their pace in this picture is made up, and it shows only a few of them.'],
    from: [
      ['https://neutrinos.fnal.gov/sources/big-bang-neutrinos/', 'What is known of them', 'Fermilab'],
      ['https://en.wikipedia.org/wiki/Cosmic_neutrino_background', 'How many there are', 'Wikipedia'],
    ],
  },
  dark: {
    name: 'Dark matter',
    title: 'A wind of dark matter',
    line: 'If it is made of particles, they come from the Swan.',
    text: [
      'Galaxies hold together as if there were far more in them than anybody can see. This dark matter makes up 85 percent of all matter, and nobody knows what it is. Many think that it is made of particles that go through everything.',
      'If so, they fly every which way around our Galaxy. But the Sun carries us through them at about 250 kilometers a second, and that makes a wind, as on a bicycle. It blows out of the Swan, from close to its brightest star, Deneb.',
      'There isn’t much of it. In 80 years, a fifth of a milligram would go through you, about as much as three grains of salt.',
      'The most sensitive trap for it so far is a tank with 10 tonnes of liquid xenon, nearly a mile below South Dakota. After 417 days, it hadn’t caught any.',
    ],
    how: ['How much of it there is around us follows from how the stars move, and the direction from how the Sun does. How heavy each particle is, nobody knows, so nobody knows how many there are. The lines only show where they would come from, and how much they would be scattered.'],
    from: [
      ['https://arxiv.org/abs/2012.11477', 'How much there is here', 'de Salas, 2021'],
      ['https://arxiv.org/pdf/2008.12587', 'The wind from the Swan', 'Vahsen, 2020'],
      ['https://newscenter.lbl.gov/2025/12/08/lz-sets-a-worlds-best-in-the-hunt-for-galactic-dark-matter/', 'The empty trap', 'Berkeley Lab, 2025'],
    ],
  },
  you: {
    name: 'You',
    title: 'You shine, too',
    line: 'About 7,000 neutrinos a second, out of your own body.',
    text: [
      'Every banana, every potato and every glass of milk has potassium in it, and so do you. One in 8,500 of its atoms is radioactive and has been since before there was an Earth. In you, about 4,200 of them decay each second, and 3,100 atoms of a kind of carbon that cosmic rays make in the air. Each time, a neutrino flies off.',
      'Nothing stops them, no wall and no planet. Those that left you on the day you were born are as many light-years away by now as you are years old.',
      'Whoever sits a meter away from you gets about 250 of yours each second, and you get as many of theirs.',
    ],
    how: ['These numbers are for a body of 70 kilograms. Each line is one neutrino, as often as they come, and stays for a sixth of a second. Where in you it begins and where it goes are left to chance.'],
    from: [
      ['https://hps.org/ate_faq/faqradbods/', 'What decays in a body', 'Health Physics Society'],
      ['https://www.symmetrymagazine.org/article/the-particle-physics-of-you', 'The particle physics of you', 'Symmetry'],
    ],
  },
};
