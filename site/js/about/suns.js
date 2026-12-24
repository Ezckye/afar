// What there is to say about each star that can stand where the Sun is. Widths, light, warmth and years are worked out in suns.js, so these texts
// only have what the numbers don't say. The star's own numbers are from the papers named with each, looked up in December 2026.

/**
 * `name` is what it is called in a sentence, `short` on a button. `line` goes on the picture once the eyes are used to its light, `first` before that,
 * and `text` into the card, with `here` where the Sun is and with `there` where it would be as warm as on the Earth. `from` is where its numbers are
 * from, and `star` its page in Afar.
 */
export const STARS = {
  hole: {
    name: 'a black hole',
    short: 'Black hole',
    line: 'A black hole as heavy as the Sun. It is noon, and night.',
    text: [
      'Squeeze the Sun until not even light can get away from it, and it is 6 kilometers wide. From here, nobody would see a thing. There would be no more days, only stars.',
      'It wouldn’t pull us in. From this far away it pulls just as hard as the Sun does, so the Earth would go on circling it in 365 days. Only there would be no light, and no warmth.',
    ],
  },
  dwarf: {
    name: 'Sirius B',
    short: 'Sirius B',
    line: 'Sirius B: as heavy as the Sun, and smaller than the Earth.',
    first: 'Sirius B, a blinding point in the middle of the day.',
    text: [
      'This is what is left of a star that has burned out. It is as heavy as the Sun, but not quite as wide as the Earth.',
      'So you would see no disk, only a point, and the edges of all shadows would be as sharp as if they had been cut out with a knife. The Sun is half a degree wide, which is why its shadows have soft edges.',
    ],
    here: 'It would give as much light as a thousand full Moons. That is far too little to keep the seas from freezing.',
    there: 'Here, a year would last 22 days. There would only be a tenth as much light as from the Sun, because most of what keeps this place warm is ultraviolet light, which eyes can’t see.',
    star: 'sirius',
    from: ['https://arxiv.org/pdf/1703.10625', 'Sirius A and B', 'Bond and others, 2017'],
  },
  trappist: {
    name: 'TRAPPIST-1',
    short: 'TRAPPIST-1',
    line: 'Noon under TRAPPIST-1: stars, and the light of a full Moon.',
    first: 'Noon under TRAPPIST-1. Wait until you can see something.',
    text: [
      'It is only a fifth wider than Jupiter, and nearly everything it gives off is heat that eyes can’t see.',
      'It has seven planets that are about as large as the Earth. All of them are at least 16 times closer to it than we are to the Sun, and some may have the right warmth for seas.',
    ],
    here: 'From as far away as the Sun, it would hardly give more light than a full Moon. So the stars would be out all day, and it would be cold enough for air to freeze.',
    there: 'So close to it, a year would last four and a half days, and the star would be five times as wide as the Sun. The ground would be as light as a bright office, and the sky as dark as ours a few minutes after sunset.',
    exo: 'trappist-1',
    from: ['https://arxiv.org/pdf/2010.01074', 'TRAPPIST-1 and its planets', 'Agol and others, 2021'],
  },
  proxima: {
    name: 'Proxima Centauri',
    short: 'Proxima',
    line: 'Noon under Proxima Centauri, like a street at night.',
    first: 'Noon under Proxima Centauri. Your eyes need a moment.',
    text: [
      'The star next door. Its surface is as hot as the wire in a halogen lamp, and that is the color of its light. Most of it is heat that eyes can’t see.',
      'Pictures often show a red sky for such stars, but it wouldn’t be red. The air throws about best what little blue there is, and that makes up for it: overhead, the sky would be gray, perhaps with a hint of green, and like sand above the horizon. After a while, eyes take yellow light for white, as they do under a lamp at home. Then the same sky looks blue.',
    ],
    here: 'From as far away as the Sun, it would give about as much light as a street lamp.',
    there: 'Here, a year would last eight days. The ground would be as light as on an overcast day, but the sky only as light as ours at sunset.',
    exo: 'proxima-centauri',
    from: ['https://arxiv.org/pdf/1704.08449', 'Proxima Centauri and its light', 'Ribas and others, 2017'],
  },
  eridani: {
    name: 'Epsilon Eridani',
    short: 'Eps. Eridani',
    line: 'Epsilon Eridani: a day like ours, but the seas would freeze.',
    text: [
      'A young, smaller sun, 10.5 light-years away. It was one of the first two stars that anybody ever searched for radio messages. That was in 1960, and there were none.',
    ],
    here: 'By day, there would be little to notice. But it gives only a third of the warmth, so the seas would freeze over.',
    there: 'Hardly anything would tell you that this is not the Sun. It would be a little wider, and a year would last 172 days.',
    star: 'epsilon-eridani',
    from: ['https://arxiv.org/pdf/1112.0447', 'Epsilon Eridani', 'Baines and Armstrong, 2012'],
  },
  sun: {
    name: 'the Sun',
    short: 'Sun',
    line: 'The Sun as it is. Now put another star in its place.',
    text: [
      'It seems large, but the tip of your little finger covers it at arm’s length. Its light is white. It only looks yellow when it stands low, and its light comes a long way through the air.',
      'The sky is blue because the air throws about blue light far more than red. Under another star it is the same air, but other light.',
    ],
  },
  alpha: {
    name: 'Alpha Centauri',
    short: 'Alpha Cen',
    line: 'Alpha Centauri has two suns. The other one is far away.',
    text: [
      'The nearest star that is much like the Sun has a companion, Toliman. The two circle each other once in 80 years, between 11 and 35 times as far apart as the Sun and the Earth.',
      'By day, Toliman would be a dazzling point in the blue sky. On nights when it is up, it would give as much light as a hundred full Moons or more, and it wouldn’t get dark. It stands here where it really is at the moment.',
    ],
    there: 'From here, it would be almost exactly as wide and as bright as the Sun. But a year would last 479 days, and then there is the second sun.',
    star: 'alpha-centauri',
    from: ['https://arxiv.org/pdf/2104.10086v1', 'Alpha Centauri, and its orbit', 'Akeson and others, 2021'],
  },
  sirius: {
    name: 'Sirius',
    short: 'Sirius',
    line: 'Sirius: 23 times as much light, and it is blue-white.',
    first: 'Sirius. Everything is too bright, and a little blue.',
    text: [
      'The brightest star of our nights is not even twice as wide as the Sun. But it is far hotter, and hot surfaces shine much more brightly.',
    ],
    here: 'The seas would boil away. To be as warm as we are now, the Earth would have to be almost as far out as Jupiter.',
    there: 'This is almost as far out as Jupiter. Sirius would only be a third as wide as the Sun here, and nearly as bright. A year would last 7.7 of ours, so each season would take almost two.',
    star: 'sirius',
    from: ['https://arxiv.org/pdf/1703.10625', 'Sirius A and B', 'Bond and others, 2017'],
  },
  altair: {
    name: 'Altair',
    short: 'Altair',
    line: 'Altair spins so fast that it is wider than it is tall.',
    first: 'Altair. Everything is too bright.',
    text: [
      'The Sun takes more than three weeks to turn once. Altair takes less than eight hours. That throws its waist out so far that it is more than a quarter wider than it is tall.',
      'The waist is farther away from the heat in the middle, so it is cooler and darker than the poles.',
    ],
    there: 'Here, a year would last 4.3 of ours, so each season would take more than twelve months.',
    star: 'altair',
    from: ['https://www.aanda.org/articles/aa/full_html/2020/01/aa36830-19/aa36830-19.html', 'Altair, a fast spinner', 'Bouchaud and others, 2020'],
  },
  pollux: {
    name: 'Pollux',
    short: 'Pollux',
    line: 'Pollux, the nearest giant, as wide as nine Suns.',
    first: 'Pollux. Everything is too bright.',
    text: [
      'The nearest giant star is only 34 light-years away. It was once white and hot. Then the hydrogen in its middle ran out, and it swelled up.',
      'It has a planet of its own, more than twice as heavy as Jupiter and a little farther out than Mars is from the Sun.',
    ],
    there: 'Here, a year would last almost ten of ours. You would be nine before your first birthday.',
    star: 'pollux',
    from: ['https://arxiv.org/abs/1712.08109', 'Giant stars, measured', 'Baines and others, 2018'],
  },
  arcturus: {
    name: 'Arcturus',
    short: 'Arcturus',
    line: 'Arcturus, as wide as 25 Suns. Here, rock would glow.',
    first: 'Arcturus at first glance: too bright, and the sky pale.',
    text: [
      'It is about as heavy as the Sun, but older, and has swollen up to 25 times its width. The Sun will come to look like this as well, on its way to becoming a giant.',
    ],
    here: 'The ground would be about 800 °C hot. The seas would be gone, and rock would glow red.',
    there: 'This is farther out than Saturn. A year would last 51 of ours, so every summer would take almost 13.',
    star: 'arcturus',
    from: ['https://arxiv.org/pdf/1109.4425.pdf', 'Arcturus', 'Ramírez and Allende Prieto, 2011'],
  },
  aldebaran: {
    name: 'Aldebaran',
    short: 'Aldebaran',
    line: 'Aldebaran, the eye of the Bull, as wide as 45 Suns.',
    first: 'Aldebaran at first glance: too bright, and the sky pale.',
    text: [
      'An orange giant, 45 times as wide as the Sun.',
      'Something like this may have happened to a real planet. There seems to be one around Aldebaran, several times as heavy as Jupiter and about as far out as Mars is from the Sun. When the star was younger, it may have been as warm there as it is on the Earth.',
    ],
    here: 'It is so wide that it takes hours to come up.',
    there: 'This is a little farther out than Uranus. A year would last 86 of ours, so few people would live to see a whole one.',
    star: 'aldebaran',
    from: ['https://ar5iv.labs.arxiv.org/html/1802.09812', 'Aldebaran and its planet', 'Farr and others, 2018'],
  },
  rigel: {
    name: 'Rigel',
    short: 'Rigel',
    line: 'Rigel: 60,000 times the light. A full Moon would make a day.',
    first: 'Rigel. There is nothing to see but light.',
    text: [
      'A blue supergiant, 74 times as wide as the Sun and twice as hot.',
    ],
    here: [
      'The Moon and the planets only pass the light of their sun on. So a full Moon would turn night into day, and Venus alone would give as much light as some twenty full Moons do now.',
      'It would not just boil the seas but turn rock into gas, and the Earth would be gone before long.',
    ],
    there: 'This is more than ten times as far out as Neptune, and still as warm as at home. A year would last 1,280 of ours, so most people would only ever know one season.',
    star: 'rigel',
    from: ['https://www.arxiv.org/pdf/1201.0843', 'How large and bright Rigel is, and how it swells and shrinks', 'Moravveji and others, 2012'],
  },
  old: {
    name: 'the Sun of the far future',
    short: 'Old Sun',
    line: 'The Sun in 7.7 billion years. It fills half of the sky.',
    first: 'The Sun in 7.7 billion years, at first glance.',
    text: [
      'Once the hydrogen in its middle has run out, the Sun will swell up twice. The first time will be in 7.6 billion years. It will then reach farther out than where the Earth is today, and probably swallow it.',
      'This is the second time, some 130 million years later. It is 149 times as wide as today, and has lost almost half of its weight to space.',
    ],
    there: 'This is as far out as Pluto gets at times. So for a while, it will be as warm there as it is here today.',
    world: 'sun',
    from: ['https://arxiv.org/pdf/0801.4031', 'The distant future of the Sun and Earth', 'Schröder and Smith, 2008'],
  },
  betelgeuse: {
    name: 'Betelgeuse',
    short: 'Betelgeuse',
    line: 'Betelgeuse, 295 times as far away. Any closer is too hot.',
    text: [
      'In the Sun’s place it would have swallowed us: its edge would lie beyond Mars and the asteroids. So this is how it looks from where it would be as warm as it is here.',
      'That far out, a year would last 1,200 of ours. And one day it would be over: Betelgeuse will explode, though probably not within 100,000 years.',
    ],
    star: 'betelgeuse',
    from: ['https://uhra.herts.ac.uk/id/eprint/8636/1/Joyce_2020_ApJ_902_63.pdf', 'Betelgeuse', 'Joyce and others, 2020'],
  },
};

/** Why the picture changes by itself after a few seconds. */
export const EYES = 'Nothing about the light changes in those seconds, only your eyes do. They get used to more or less of it, and they take off most of the color that everything has in common. Here that takes nine seconds. Really it takes minutes.';

/** How much of it is true. */
export const HOW = [
  'Real are your sky, the way of the Sun across it, and the width, the light and the heat of each star, as measured. The Moon and the planets only shine as brightly as they would in its light.',
  'The colors of the sky are worked out, not painted. The light of each star is followed through the air at 81 different wavelengths, and what arrives is turned into a color the way eyes do it. For the two red dwarfs it starts from detailed spectra, because molecules in them swallow large parts of their light. How green their skies would be depends on the spectrum. With other published ones, there would be less of that.',
  'Our own sky is deeper blue in Afar than it really is. The stranger the light of a star, the less of that is added, so strange colors are shown as they are. The star itself is drawn as through dark glass, and its surface is made up from how hot and how large it is. Nobody could look into any of them.',
  'The temperature is what the Earth would come to if its clouds and its air stayed the same. They wouldn’t.',
  'The Earth turns as it always does here. A real planet as close to a star as the warm places near the two red dwarfs probably always shows it the same side. Its sun would stand still in the sky.',
];
/** Where that is from, for all of them: its address, what it is, and who made it. */
export const SOURCES = [
  ['https://arxiv.org/pdf/2101.06254', 'The colors of stars', 'Harre and Heller, 2021'],
  ['https://archive.stsci.edu/prepds/muscles', 'The light of Proxima Centauri, as measured', 'MUSCLES survey'],
  ['https://github.com/VirtualPlanetaryLaboratory/atmos', 'The light of TRAPPIST-1', 'Virtual Planetary Laboratory'],
  ['https://research.nvidia.com/labs/rtr/publication/wyman2013simple/', 'How eyes see each wavelength', 'Wyman and others, 2013'],
  ['https://petapixel.com/2015/01/23/outdoor-photos-look-stars-planets-sun-moon', 'The idea, as a film of one place', 'Roscosmos, 2015'],
];
