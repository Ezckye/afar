// What there is to say about each world that can stand where the Moon is. Sizes, weights and brightness are worked out in swap.js from NASA's fact
// sheets, so these texts only have what the numbers don't say. Looked up on NASA's pages about each of them in December 2026.

/** `line` goes on the picture, and `text` into the card. */
export const WORLDS = {
  moon: {
    line: 'The Moon as it is. Now put something else in its place.',
    text: [
      'It looks large, but a pea at arm’s length covers it. Its ground sends back only a tenth of the sunlight, and even so a full Moon is bright enough to walk by.',
      'Its pull moves the sea. Twice a day it also lifts the solid ground under your feet, by up to 20 centimeters.',
    ],
  },
  pluto: {
    line: 'Pluto is smaller than the Moon, and twice as bright.',
    text: [
      'Two thirds as wide as the Moon, but frost of nitrogen and methane makes its ground bright. So a full Pluto would give twice the light.',
      'It wouldn’t stay like that. All of this is only frozen because Pluto is about −230 °C cold. This close to the Sun, it would turn to gas and be lost to space.',
    ],
  },
  io: {
    line: 'Io, a moon of Jupiter: just as wide, and yellow with sulfur.',
    text: [
      'Nothing else on this list looks so much like the Moon, except that Io is yellow, and more than five times as bright.',
      'It really does go around something at about this distance: Jupiter is 422,000 km away from it. Jupiter’s pull kneads it so hard that there are hundreds of volcanoes. Our pull is far too weak for that, so they would die down.',
    ],
  },
  mercury: {
    line: 'Mercury is gray and full of craters, like the Moon.',
    text: [
      'It could pass for the Moon’s big sister: gray, without air, and full of craters.',
      'Its metal core reaches 85% of the way up to the ground. So it is only 1.4 times as wide as the Moon but more than four times as heavy, and the sea would rise higher.',
    ],
  },
  titan: {
    line: 'Titan, a moon of Saturn: nothing to see but orange haze.',
    text: [
      'Its air is thicker than ours, and so full of haze that nobody would ever have seen its ground from here. There would be no face in it, only a plain orange disk.',
      'Below the haze, it rains methane, and rivers of it run into lakes. All that needs −179 °C. This close to the Sun, the lakes would dry up.',
    ],
  },
  mars: {
    line: 'Mars: its ice caps and dust storms without a telescope.',
    text: [
      'You would see dark plains, white poles, and now and then a storm that hides half of it in dust. A full Mars would give five times as much light as a full Moon, and a warmer one.',
      'It turns about as fast as we do. So if you look up at the same hour every night, it would show you nearly the same side as the night before.',
    ],
  },
  venus: {
    line: 'Venus: a blank white disk, and light enough to read by.',
    text: [
      'Clouds cover all of it, and they send most of the sunlight back. So there would be little to look at but the glare.',
      'Below them is bare rock at 464 °C. Nobody can see it from outside, so it had to be mapped with radar.',
    ],
  },
  earth: {
    line: 'A second Earth. On its dark side, the lights of cities.',
    text: [
      'This is how people on the Moon see us: nearly four times as wide as we see the Moon, and fifty times as bright.',
      'It turns just as we do. So when it stands straight above you, the middle of its disk is the place on the far side of the world from you.',
    ],
  },
  neptune: {
    line: 'Neptune: blue nights, as light as under dark storm clouds.',
    text: [
      'It would be so bright that you could work in the garden at midnight, in blue light.',
      'Neptune really has a moon that sees it about like this. Triton goes around it at a distance of 355,000 km, and backwards.',
    ],
  },
  uranus: {
    line: 'Uranus lies on its side: first one pole, then the other.',
    text: [
      'Its axis lies almost flat. So on its way around us, it would turn one pole toward us, and two weeks later the other one.',
      'It has rings too. But they are very dark, and most are only a few kilometers wide, so from here nobody would see them.',
    ],
  },
  saturn: {
    line: 'Saturn: four fists at arm’s length to cover its rings.',
    text: [
      'Its axis points almost to the same spot of the sky as ours, so the rings lie the way our equator does. Within a month, they would open wide, close to a thin line, and open again from the other side.',
      'One of its own moons has this view. Dione goes around Saturn at nearly the same distance, in less than three days.',
    ],
  },
  jupiter: {
    line: 'Jupiter in place of the Moon, forty times as wide.',
    text: [
      'Forty full Moons would fit side by side across it. It turns in less than ten hours, so in one long night you could watch all of its clouds go by, with the Great Red Spot among them.',
      'Its moon Io goes around it only a little farther out than this. For anyone on Io, this is just the sky.',
    ],
  },
  hole: {
    line: 'A black hole as heavy as the Moon. There is nothing to see.',
    text: [
      'Squeeze the Moon until not even light can get away from it, and it is a fifth of a millimeter wide. From here, nobody would see a thing.',
      'There would be no more moonlight. But the tides would come and go as ever, because it pulls just as hard as the Moon.',
    ],
  },
};

/** How much of it is true. Each has a name and a few sentences. */
export const HOW = [
  'Real are your sky at this moment, the place where the Moon stands in it, how far away it is, and which side of it the Sun lights up. So are the size of each world, its map, the way its axis points and how fast it turns.',
  'The light on the land is worked out from how large it is and how much of the sunlight it sends back. The hills are made up.',
  'It couldn’t stay. Jupiter is 318 times as heavy as the Earth. It wouldn’t go around us, but we around it, once in a day and a half.',
];
/** Where that is from: its address, what it is, and who made it. */
export const SOURCES = [
  ['https://nssdc.gsfc.nasa.gov/planetary/factsheet/index.html', 'Planetary fact sheets', 'NASA'],
  ['https://openstax.org/books/astronomy/pages/4-6-ocean-tides-and-the-moon', 'Tides in water and rock', 'OpenStax'],
  ['https://petapixel.com/2013/04/21/what-landscape-photos-would-look-like-if-the-moon-was-replaced-by-planets', 'The idea, in pictures', 'Ron Miller, 2013'],
];
