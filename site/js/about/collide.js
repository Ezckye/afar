// Pairs of galaxies that are colliding: what is known about them, and the way that they may have come. Loaded late, by app/know.js.

import { farDrag, farPull } from '../collide.js';

/**
 * How each pair moves, worked out for Afar from nothing but its shape: thousands of made-up collisions were compared with the outline of the real one, and the
 * best were improved step by step. In units of `scale` seconds of arc. The second galaxy is at `at`, seen from the first, which is at `ra` and `dec`: to the
 * right, up and toward us. `turn` says how far that is turned from west and north. `by` is how fast it goes, `mass`, `wide` and `lie` are the mass, the size
 * and the turn and tilt of both disks. See collide.js.
 */
const NUMBERS = {
  rose: { photo: 'heic1107a', ra: 35.36973, dec: 39.37554, far: 339, scale: 84.34, turn: -32.7, at: [-0.0201, -0.9567, -1.0745], by: [0.4053, -0.9928, -0.8621], mass: [1.0934, 0.3122], wide: [0.7731, 0.2848], lie: [[107.4, 149.1], [120.8, 98.5]], light: 3.23, second: 1.73, arms: [1, 3], begin: -2.67, frame: [0.131, -0.25, 0.568, 0.753] },
  mice: { photo: 'heic0206h', ra: 191.54225, dec: 30.73129, far: 325, scale: 109.26, turn: 6.1, at: [-0.1328, -0.2853, -1.699], by: [0.5136, 0.6222, -1.3349], mass: [1.8663, 1.3339], wide: [0.698, 0.6493], lie: [[188.2, 89.7], [171.7, 97.9]], light: 2.7, second: 0.7, arms: [1, 3], begin: -3.66, ago: 175, frame: [-0.028, 0.05, 0.75, 0.399] },
  antennae: { photo: 'heic0615c', ra: 180.4712, dec: -18.8678, far: 72, scale: 77.47, turn: 0, at: [-0.0833, -0.8663, -3.5456], by: [-0.6635, 0.4297, -0.6135], mass: [1.638, 1.5328], wide: [1.0515, 1.8484], lie: [[-61.4, 112], [38.5, 155.8]], light: 2, second: 0.97, arms: [1, 3], begin: -8.93, ago: 260, frame: [1.208, -0.459, 4.402, 1.955] },
  penguin: { photo: 'heic1311a', ra: 144.43383, dec: 2.76087, far: 338, scale: 55.66, turn: 3, at: [-0.2971, -0.866, 0.2467], by: [-0.2757, -1.4368, -0.1421], mass: [0.4061, 0.4954], wide: [1.5044, 0.9945], lie: [[-120.3, 43.1], [-205.3, 60.8]], light: 3.23, second: 0.71, plain: [0, 1], arms: [1, 3], begin: -6.5, frame: [0.268, -0.046, 0.808, 0.723] },
  'arp-256': { photo: 'heic1805a', ra: 4.70858, dec: -10.36163, far: 364, scale: 47.95, turn: 8.9, at: [-0.416, -1.0993, 0.1121], by: [-1.1429, -0.76, -0.4671], mass: [0.7354, 0.7015], wide: [0.7809, 0.6459], lie: [[34.1, 200], [136, 155.3]], light: 0.91, second: 1.18, arms: [1, 3], begin: -4.17, frame: [-0.093, 0.001, 1.028, 0.846] },
  'arp-272': { photo: 'heic0810ap', ra: 241.34728, dec: 17.75723, far: 491, scale: 34.61, turn: -33.6, at: [0.5609, -0.0085, -0.1342], by: [-0.1679, -2.0784, -2.0109], mass: [2.1473, 0.3208], wide: [0.7677, 0.5481], lie: [[141, 46.8], [34.4, -42.8]], light: 1.72, second: 0.72, arms: [1, 3], begin: -1.73, frame: [0.087, -0.013, 0.628, 0.54] },
  mayall: { photo: 'heic0810ae', ra: 165.97286, dec: 40.84992, far: 491, scale: 17.8, turn: 0.3, at: [0.6378, 0.031, -0.782], by: [-0.4329, 0.589, -1.4434], mass: [1.4588, 0.4612], wide: [0.948, 1.1074], lie: [[94.8, 121.2], [-180.5, 153.6]], light: 1.57, second: 0.8, arms: [1, 3], begin: -5.9, frame: [-0.043, -0.022, 0.971, 0.601] },
  'ngc-6786': { photo: 'heic0810am', ra: 287.72467, dec: 73.41007, far: 351, scale: 51.1, turn: -65.7, at: [-1.4146, -0.3286, -0.4883], by: [-0.2122, -0.707, -0.5146], mass: [0.9404, 0.6014], wide: [0.7251, 0.6523], lie: [[116.8, 136.6], [98.7, 112.2]], light: 2.47, second: 0.84, arms: [1, 3], begin: -5.2, frame: [-0.126, 0.025, 1.174, 0.497] },
  'arp-302': { photo: 'heic0810af', ra: 224.25288, dec: 24.61761, far: 487, scale: 72.35, turn: -0.4, at: [0.0585, -0.5422, 0.0771], by: [2.9913, -1.3882, -0.7742], mass: [0.6911, 2.6873], wide: [0.5051, 0.3585], lie: [[170.1, 119.4], [-145, 143.5]], light: 4.64, second: 1.74, arms: [1, 3], begin: -0.95, frame: [-0.074, -0.157, 0.311, 0.501] },
  'cgcg-436-030': { photo: 'heic0810bg', ra: 20.01116, dec: 14.36157, far: 418, scale: 29.86, turn: -116, at: [1.1013, -1.431, -2.0468], by: [0.395, 0.1183, -0.4035], mass: [0.9835, 0.5722], wide: [0.7051, 0.5967], lie: [[-136.5, 121.3], [-156.8, 136.4]], light: 1.31, second: 0.79, arms: [1, 3], begin: -7.74, frame: [0.102, -0.197, 0.935, 1.239] },
};

/** What is known about each of them. `line` is what happened, in one sentence, and `short` its name under a small picture. */
const WORDS = [
  {
    ...{ key: 'rose', name: 'The Rose', short: 'Rose', who: 'UGC 1810 and UGC 1813', where: 'Andromeda' },
    line: 'The small one flew past, and the large one opened up.',
    text: [
      'Astronomers know them as Arp 273. The large galaxy is the flower, and the small one below it is the stem. The photo was published for Hubble’s 21st birthday in space.',
      'The outer arm doesn’t wind around the middle any more. It has come loose, like a ring that has slipped to one side. That happens when a small galaxy dives deep into a large one, but misses its middle.',
      'How much heavier is the large one? Hubble’s astronomers say about five times. The way that Afar found from the shape alone works with three and a half.',
    ],
    from: ['https://esahubble.org/news/heic1107/', 'Hubble’s birthday photo', 'ESA'],
  },
  {
    ...{ key: 'mice', name: 'The Mice', short: 'Mice', who: 'NGC 4676, two galaxies', where: 'Coma Berenices' },
    line: 'Each of them pulled a long tail out of the other.',
    text: [
      'They are called the Mice because of their tails. When they flew past each other, the near side of each was pulled harder than its middle, and its middle harder than its far side. So both sides were drawn out, and the far one became a tail.',
      'One tail looks as straight as a ruler. It is curved, and we only see it from its edge. Let the film run and watch it turn.',
      'In the end they will probably be one large, nearly round galaxy.',
    ],
    from: ['https://science.nasa.gov/asset/hubble/the-mice-ngc-4676-colliding-galaxies-with-tails-of-stars-and-gas', 'The Mice, by Hubble', 'NASA'],
    timed: true,
  },
  {
    ...{ key: 'antennae', name: 'The Antennae', short: 'Antennae', who: 'NGC 4038 and NGC 4039', where: 'Corvus' },
    line: 'Two spirals, drawn out into two long tails.',
    text: [
      'Two thin tails reach out of this wreck like the feelers of an insect. Each of them was once the rim of a spiral galaxy.',
      'Hubble’s astronomers call them the nearest and youngest pair of colliding galaxies. Where gas runs into gas, stars are being born by the billions.',
      'When they first met is not settled. Different teams found 260 and 600 million years ago. The film goes by the first number.',
    ],
    from: ['https://esahubble.org/news/heic0615/', 'The Antennae, by Hubble', 'ESA'],
    timed: true,
  },
  {
    ...{ key: 'penguin', name: 'The Penguin and the Egg', short: 'Penguin', who: 'NGC 2936 and NGC 2937', where: 'Hydra' },
    line: 'It was a spiral, until the round one came too close.',
    text: [
      'The Penguin was an ordinary spiral galaxy. The pull of its neighbor has bent it into a bird, and what was its middle is now the eye. The Egg is a ball of old stars, and looks as if nothing had happened.',
      'The way that Afar found was worked out from the shape alone, and it says that they were closest 30 million years ago. The team of the Webb telescope says 25 to 75 million years. It is good to see that they agree.',
    ],
    from: ['https://science.nasa.gov/missions/webb/vivid-portrait-of-interacting-galaxies-marks-webbs-second-anniversary', 'The same two, by Webb', 'NASA'],
  },
  {
    ...{ key: 'arp-256', name: 'Arp 256', short: 'Arp 256', who: 'Two spirals', where: 'Cetus' },
    line: 'Two spirals, and the first arms that have come loose.',
    text: [
      'This is how it begins. The middles of both are still far from each other, but the pull has already drawn long arms out of the upper one.',
      'It has also stirred up the gas in both, and wherever that gathers, new stars light up. They are the blue spots in the photo.',
    ],
    from: ['https://esahubble.org/news/heic1805/', 'Crash in progress', 'ESA'],
  },
  {
    ...{ key: 'arp-272', name: 'Arp 272', short: 'Arp 272', who: 'NGC 6050 and IC 1179', where: 'Hercules' },
    line: 'Two spirals, at the moment when their arms touch.',
    text: [
      'Both belong to the Hercules cluster, where galaxies come past each other all the time. These two are just now as close as they get, and their arms already run into each other.',
      'Their shape is hardly disturbed yet, because the stars need time to answer. The long tails come later.',
    ],
    from: ['https://esahubble.org/images/heic0810ap/', 'Arp 272, by Hubble', 'ESA'],
  },
  {
    ...{ key: 'mayall', name: 'Mayall’s Object', short: 'Mayall’s', who: 'Arp 148', where: 'Ursa Major' },
    line: 'One of them went right through the other, and left a ring.',
    text: [
      'The ring was a disk full of stars. Then another galaxy went through it. For a moment there was much more pull in the middle, and everything fell inward. Then the intruder was gone, it all swung back out, and that wave is the ring.',
      'The long streak next to it is the intruder.',
    ],
    from: ['https://esahubble.org/images/heic0810ae/', 'Arp 148, by Hubble', 'ESA'],
  },
  {
    ...{ key: 'ngc-6786', name: 'NGC 6786', short: 'NGC 6786', who: 'And its neighbor', where: 'Draco' },
    line: 'They have met before, and they will meet again.',
    text: [
      'Both still look calm, but look at their arms: they have opened up, and they reach toward each other. The pull of the first meeting has done that.',
      'One day the large one will probably swallow the small one. A star of the large one exploded in 2004, and was seen from here.',
    ],
    from: ['https://esahubble.org/images/heic0810am/', 'NGC 6786, by Hubble', 'ESA'],
  },
  {
    ...{ key: 'arp-302', name: 'The Exclamation Point', short: 'Arp 302', who: 'Arp 302, or VV 340', where: 'Boötes' },
    line: 'One from the side, one from above, and they only just met.',
    text: [
      'We see one of them from its edge and the other one from above, and together they make an exclamation point.',
      'Hardly anything has happened to them so far. The X-ray telescope Chandra found that the one on its edge hides a black hole that is growing quickly.',
    ],
    from: ['https://chandra.cfa.harvard.edu/photo/2011/vv340/', 'A cosmic exclamation point', 'Chandra'],
  },
  {
    ...{ key: 'cgcg-436-030', name: 'CGCG 436-030', short: 'Curled tail', who: 'Two spirals', where: 'Pisces' },
    line: 'A tail that curls around the whole galaxy.',
    text: [
      'It has no name but its number in a catalog. Its tail winds around it as if it wanted to close the circle, and the other galaxy below it is trailing stars far behind.',
      'The bright star between them belongs to our own Galaxy. It just happens to be in the way.',
    ],
    from: ['https://esahubble.org/images/heic0810bg/', 'CGCG 436-030, by Hubble', 'ESA'],
  },
];
export const PAIRS = WORDS.filter(({ key }) => NUMBERS[key]).map(p => ({ ...p, ...NUMBERS[p.key] }));

/**
 * Our own Galaxy and Andromeda: where that is, which way both turn, and how fast it comes, all as measured. How fast it goes to the side is not known well, so
 * there are three speeds. A unit is 15 kiloparsecs, and a mass of 1 that of 100 billion Suns.
 */
const HERE = {
  ...{ here: true, kpc: 15, kms: 169.4, pull: farPull, drag: farDrag, begin: 0, stays: 8, arms: [1, 3], sun: 1 },
  ...{ at: [37.944, 7.628, 34.122], mass: [10, 13], wide: [1.2, 1.8], lie: [[0.8677, 0.1981, -0.456], [0.0839, 0.8019, -0.5915]] },
  name: 'Our Galaxy and Andromeda',
};
export const OURS = [
  {
    ...{ key: 'andromeda', way: 'Soon', by: [-0.4216, -0.0031, -0.5303], near: 10, lasts: 86 },
    line: 'They meet in four billion years, and in six they are one.',
    text: 'If Andromeda moves to the side by only 25 kilometers a second, the two come within 100,000 light-years of each other, about as much as our Galaxy is wide. That is close enough. Both are torn open, fall back, and stay together.',
  },
  {
    ...{ key: 'andromeda-later', way: 'Later', by: [-0.3389, 0.118, -0.6493], near: 17, lasts: 108 },
    line: 'They miss each other, turn around, and come back.',
    text: 'If it moves to the side by 57 kilometers a second, which was measured in 2019, they pass each other at more than three times the width of our Galaxy. Not much happens to their stars. But their dark matter slows both down, so they turn around before long and come back.',
  },
  {
    ...{ key: 'andromeda-never', way: 'Never', by: [-0.2536, 0.2429, -0.7721], near: 32, lasts: 116 },
    line: 'They pass each other, and each goes on alone.',
    text: 'If it moves to the side by 90 kilometers a second, which can’t be ruled out, they pass each other so far apart that nothing holds them. Andromeda is a wonderful sight for a while, and then it gets smaller again.',
  },
].map(p => ({ ...HERE, ...p }));
/** What the page says about all three, and about the view from the Earth. */
export const COMING = [
  'Andromeda is the nearest large galaxy, 2.5 million light-years away, and it comes toward us by 110 kilometers every second. What nobody knows is whether it will hit.',
];
export const SEEN = [
  'So this is how our night sky could change. Today Andromeda is a faint spot, wider than the Moon, but so dim that you need a dark place to find it. In four billion years it could fill half the sky.',
  'Nobody will see it from the Earth, though. In about a billion years the Sun will have made it too hot here to live.',
];
export const HOW_OURS = [
  'Where Andromeda is, how fast it comes closer and which way both galaxies turn, all of that has been measured. The hard part is how it moves to the side. Seen from here, that is as little as if something on the Moon moved by 10 centimeters in a year.',
  'So nobody knows yet which of the three it will be. In 2025 one team followed 100,000 ways that all agree with the measurements. In half of them, the two are not one within the next ten billion years. In 2026 another team used newer numbers, and in nine out of ten they are.',
  'The way of the Sun is one of many, too. It goes around our Galaxy about 17 times until then, and nobody can say on which side it will be. The disks turn more slowly here until the two are close, because 17 turns in a few seconds would only be a blur.',
  'The small galaxies around both are left out, and nothing here is as bright as it looks. It is shown like in a photo that has collected light for hours. The single stars in the sky over the Earth are made up.',
];
export const SOURCES_OURS = [
  ['https://esahubble.org/news/heic2508/', 'No certainty of a crash', 'ESA, 2025'],
  ['https://arxiv.org/abs/2408.00064', 'The study of 2025', 'Sawala and others'],
  ['https://arxiv.org/pdf/2603.22863', 'The study of 2026', 'Wu and others'],
  ['https://ar5iv.labs.arxiv.org/html/1805.04079', 'How Andromeda moves', 'van der Marel and others, 2019'],
  ['https://arxiv.org/abs/1205.6865v1', 'Where the Sun may end up', 'van der Marel and others, 2012'],
];

/** What the page says about two that the visitor puts together. */
export const YOURS = {
  ...{ name: 'Your own collision', short: 'Your own', ra: 279.5, dec: 18, far: 75 },
  line: 'You say how they meet.',
  text: [
    'Most of what happens depends on something that one would not expect: which way they turn. If a disk turns the same way as the other galaxy flies past, its stars go along with it for a while. They are pulled for longer, and long tails come out.',
    'If it turns against that, each star is passed quickly, and much less happens to it.',
  ],
};
/** Its switches: the question, and for each word in the address what the button says. */
export const SWITCHES = [
  ['The other one is', { equal: 'As heavy', half: 'Half of it', small: 'Small' }],
  ['It flies', { through: 'Through', near: 'Close by', far: 'Far off' }],
  ['They turn', { along: 'With it', against: 'Against it', mixed: 'One each' }],
];

/** What the page says that shows all of them. */
export const ALL = [
  'Galaxies are so large, and so close to each other, that many of them collide. That takes hundreds of millions of years. All we ever get to see is one moment of it.',
  'From that one moment Afar has worked out, star by star, how these pairs came together, and what may become of them.',
];
/** How all of it was found, and what is not true about it. */
export const HOW = [
  'There is one photo of each pair, and there are the laws of gravity. So about a thousand made-up collisions were worked out for each of them and looked at from all sides. The best were changed again and again, 100,000 times in all, until their shape was as close to the photo as it would get.',
  'That way fits, but others may fit as well. A photo doesn’t say how far one galaxy is behind the other. And everything after today is a guess.',
  'Each star is moved by the pull of both galaxies, up to 190,000 of them. What is missing is their pull on each other, and the gas. In 1972 Alar and Jüri Toomre found that this is enough to get such tails and bridges, and the Mice and the Antennae were among the first that they tried.',
  'How long it takes follows from how bright the galaxies are: the brighter, the heavier, and the faster everything goes. That can easily be wrong by half. The arms before the meeting and the blue young stars are only painted on.',
];
export const TIMED = 'For this pair, the time since they were closest is from a study with much larger calculations.';
export const SOURCES = [
  ['https://articles.adsabs.harvard.edu/pdf/1972ApJ...178..623T', 'Galactic bridges and tails', 'Toomre and Toomre, 1972'],
  ['https://arxiv.org/abs/1604.00435v1', 'Where the search began', 'Holincheck and others, 2016'],
  ['https://arxiv.org/pdf/1305.5865', 'The time since they met', 'Privon and others, 2013'],
];
