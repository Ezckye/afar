// What there is to say about gravitational waves, and where it comes from. The numbers of each wave are in data/waves.json, and the sums in ../ripples.js.

/** For the first page. `many` is how many have been caught. */
export const INTRO = many => [
  'When two black holes meet, space itself shakes. The shaking runs through the universe at the speed of light, and nothing can stop it: no star, no planet, no wall. So it went through you as well. For a moment you were a little taller and slimmer, then a little shorter and wider, again and again, and you didn’t notice anything.',
  `Since 2015 there are detectors that do. They have caught ${many} of these waves so far, and here you can watch every one of them go through you.`,
];

/** Those with a story: what they go by, what they are in a few words, and what is special about them. */
export const STORIES = {
  GW150914: {
    title: 'The first one ever caught',
    line: 'Two black holes became one, and the mirrors of LIGO moved.',
    text: [
      'It came unannounced, days before the detectors were to begin their first real run. For a moment, the two black holes behind it gave off fifty times more power than all stars that we can see in the universe together. Not as light, but as waves in space itself.',
      'Albert Einstein had worked out in 1916 that there must be such waves. It took almost a hundred years to catch one.',
    ],
  },
  GW170817: {
    title: 'The one with a flash',
    line: 'Two neutron stars, and light from the same place.',
    text: [
      'Two neutron stars ran into each other, each a little heavier than the Sun and only about 20 km wide. Their wave could be followed for 100 seconds before that. And 1.7 seconds after it came a flash of gamma rays.',
      'Within hours, telescopes found a new point of light in the galaxy NGC 4993, and about 70 observatories turned to it. A collision like this one throws heavy elements such as gold and platinum out into space. It is the only wave so far whose origin has surely been seen as well.',
    ],
  },
  GW190814: {
    title: 'The riddle',
    line: 'A black hole met something, and nobody knows what.',
    text: [
      'A black hole of 23 Suns met something of 2.6 Suns, nine times lighter. That is heavier than any neutron star was thought to be, and lighter than any black hole that was known. Nobody can say which of the two it was.',
      'Because one of them was so light, the pair took its time. That is why there are so many waves of the same strength before the end.',
    ],
  },
  GW230529_181500: {
    title: 'The one in the gap',
    line: 'Heavier than neutron stars, lighter than black holes.',
    text: [
      'Most likely, this was a neutron star that met something of 2.5 to 4.5 Suns. Between the heaviest neutron stars and the lightest black holes there had seemed to be nothing, and this one lies right in that gap.',
      'Only one detector was listening at that moment, in Livingston. So nobody knows from where it came.',
    ],
  },
  GW231123_135430: {
    title: 'The giants',
    line: 'When it came, no heavier pair had ever been caught.',
    text: [
      'Two black holes of about 140 and 100 Suns made one of more than 225. Stars as we know them can’t leave black holes behind that are so heavy. Perhaps each of the two had been made by smaller ones that had met before.',
      'The heavier the pair, the lower the tone and the longer the waves. That is why this one is over after a few turns, and why each of them is more than half as long as the Earth is wide.',
    ],
  },
  GW250114_082203: {
    title: 'The clearest',
    line: 'Much like the first one, but heard three times as clearly.',
    text: [
      'Its black holes were about as heavy as those of the very first wave, and about as far away. But the detectors had become so much better in ten years that it stood out three times as clearly.',
      'So it could be used to test something that Stephen Hawking had worked out: when two black holes become one, its surface can’t be smaller than theirs were together. It wasn’t.',
    ],
  },
  GW250207_115645: {
    title: 'The strongest',
    line: 'Like the first one, but less than half as far away.',
    text: [
      'Black holes like those of the very first wave, but less than half as far away. When it came, only one other wave had ever been heard more clearly, and none had moved the Earth, and you, as much.',
    ],
  },
  GW250830_102418: {
    title: 'The one we can point at',
    line: 'The detectors alone traced it to a small patch of the sky.',
    text: [
      'Usually, detectors can only tell very roughly from where a wave came. This one could be traced to a patch of the sky as large as about 15 full Moons. For most others it would be hundreds or thousands of them.',
    ],
  },
};

/** The ones that nobody notices. */
export const UNNOTICED = [
  'Somewhere in the universe, two black holes become one every two to ten minutes. Almost all of them are too far away for the detectors, but every one of these waves goes through you as well. While you have been reading this card, another one may well have gone through you.',
  'And while the detectors are switched off, nobody hears even the loud ones. From November 2025 on, that was planned to last until January 13, 2027.',
];

/** How close one would have to be. */
export const HEARD = [
  'Yes, from close by. In 2026 a physicist worked out from how far away you could hear one, because it would shake the bones of your head. For the very first wave, that is about 0.7 times the distance to the Sun. It would be a short, rising sound out of nowhere.',
  'But you would be next to two black holes that are each about 30 times as heavy as the Sun. The waves would be the least of your worries.',
];

/** What is real here. `many` is for how many waves the side is known from which they came. */
export const HOW = many => [
  'The list, the masses and the distances come from the catalogs of LIGO, Virgo and KAGRA. The moments are known to about a tenth of a second. The thousandths on the clock are only there to show how slowly the film goes. Distances can easily be a third off.',
  'Afar works out the shape of each wave by itself, from the two masses: a slow dance, a rising tone, and an end like a bell that has been struck. For eight waves it was compared with the shapes that scientists have published, and it agrees with them by 97 to 99.9 percent.',
  'On the picture, the waves are as long as they really are next to the Earth. But they are slower, and very much stronger, or there would be nothing to see. The lines are not there either. They only show how space moves, and everything in it moves along: the air, the ground, and you.',
  'How the pair was turned toward us is hardly ever known. Afar draws it as if we had looked at it from right above, where such a wave is strongest. So all numbers for how much it stretched you are the most that it can have been.',
  `From where a wave came is known well enough for only ${many} of them. For all others, Afar has chosen a side from which it looks good, and says so.`,
];
export const SOURCES = [
  ['https://gwosc.org/eventapi/html/GWTC/', 'The catalogs of all waves', 'LIGO, Virgo and KAGRA'],
  ['https://ligo.org/?p=211', 'The first one', 'LIGO'],
  ['https://www.ligo.caltech.edu/news/ligo20171016', 'The one with a flash', 'LIGO'],
  ['https://messenger.eso.org/public/news/eso1733', 'What telescopes saw of it', 'ESO'],
  ['https://ligo.org/detections/GW190814', 'The riddle', 'LIGO'],
  ['https://www.ligo.caltech.edu/news/ligo20240405', 'The one in the gap', 'LIGO'],
  ['https://ligo.org/?p=4077', 'The giants', 'LIGO'],
  ['https://www.mpg.de/25343549/clearest-gravitational-wave-signal', 'The clearest', 'Max Planck Society'],
  ['https://ligo.org/?p=4558', 'The strongest', 'LIGO'],
  ['https://www.aei.mpg.de/1537519/490-signals-in-total-new-ligo-virgo-kagra-gravitational-wave-catalog-completes-analysis-of-fourth-observing-run', 'The newest catalog', 'Max Planck Society'],
  ['https://arxiv.org/abs/1712.00688', 'How many go by unnoticed', 'Smith and Thrane, 2018'],
  ['https://arxiv.org/abs/2612.12380', 'From where you could hear one', 'Steinmetz, 2026'],
  ['https://arxiv.org/pdf/0710.0158', 'How two black holes come closer', 'Boyle and others, 2007'],
  ['https://ar5iv.labs.arxiv.org/html/1810.00040', 'How the sound ends', 'McWilliams, 2019'],
];
