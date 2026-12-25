// What the page about jumping on other worlds says about each of them, and how it all is worked out. Every `line` is for the picture.

/** By their keys in ../jump.js: where you stand, and what there is to know. Each source is [address, what it is, whose]. */
export const WORLDS = {
  earth: {
    line: 'Home. Most of your strength goes into holding you up.',
    text: [
      'This is the jump that all the others are worked out from.',
      'In one study, 43 sports students jumped 172 times. They got between 10 and 41 centimeters off the ground, and 26 on average.',
    ],
    doors: [['https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9947475/', 'How high people jump', 'Study, 2023']],
  },
  mars: {
    line: 'Mars pulls you down with 38 percent of what you are used to.',
    text: [
      'Fine dust hangs in the air of Mars all the time, and gives the sky this color. The air itself is so thin that it would hardly slow you down.',
      'No human being has ever stood here. Whoever does could clear a fence as high as their chest from a standing start, if it weren’t for the space suit.',
    ],
    doors: [['https://science.nasa.gov/mars/facts/', 'Mars', 'NASA']],
  },
  moon: {
    line: 'That is the Earth, nearly four times as wide as our Moon.',
    text: [
      'Twelve people have walked here, and some of them jumped. In 1972, John Young saluted the flag 42 centimeters above the ground, and was off it for nearly one and a half seconds, in a space suit with a heavy backpack.',
      'You can try it without leaving the Earth. In Milan there is a shaft 17 meters tall in which people hang on an elastic rope that leaves them as light as on the Moon. They get up to 6 meters high. The European Space Agency wants to know whether hopping would keep muscles and bones strong up there.',
    ],
    doors: [
      ['https://lunarnetworks.blogspot.com/2012/04/forty-years-ago-big-ol-navy-salute.html', 'John Young’s jump', 'Lunar Networks'],
      ['https://www.esa.int/Science_Exploration/Human_and_Robotic_Exploration/The_science_of_Moon_hopping', 'The shaft in Milan', 'ESA'],
    ],
  },
  titan: {
    line: 'The haze hides the Sun and Saturn, and the stones are ice.',
    text: [
      'Titan is Saturn’s largest moon, and the only one with thick air. In 2005 the probe Huygens landed on a plain with pebbles of ice, up to 15 centimeters wide. The ground is made up after its one picture.',
      'It never gets brighter than this. The air is four times as dense as ours, and would cost you a few percent of your height. That isn’t counted here.',
    ],
    doors: [
      ['https://www.esa.int/ESA_Multimedia/Images/2005/01/First_colour_view_of_Titan_s_surface', 'The picture from Huygens', 'ESA'],
      ['https://www.planetary.org/articles/what-would-it-be-like-to-stand-on-the-surface-of-titan', 'Standing on Titan', 'The Planetary Society'],
    ],
  },
  pluto: {
    line: 'Charon, Pluto’s large moon, never leaves its place up there.',
    text: [
      'Pluto and Charon always show each other the same face. So Charon neither rises nor sets, and it is almost seven times as wide in the sky as our Moon.',
      'The Sun is so far away that it is only a very bright star, but it still gives hundreds of times as much light as our full Moon.',
    ],
    doors: [['https://science.nasa.gov/dwarf-planets/pluto/moons/charon', 'Charon', 'NASA']],
  },
  ceres: {
    line: 'The largest thing between Mars and Jupiter. There is no air.',
    text: ['Ceres is 939 kilometers wide, and its ground is about as dark as asphalt. From here on a jump gets so long that you have time to look around.'],
    doors: [['https://science.nasa.gov/ceres', 'Ceres', 'NASA']],
  },
  enceladus: {
    line: 'You stand in snow of water ice, with Saturn over the horizon.',
    text: [
      'Cracks near the south pole of this moon throw water ice far out into space. Most of it comes down again as snow, and keeps Enceladus whiter than any other world we know.',
      'Saturn is 29 degrees wide up there, as wide as 56 of our Moons next to each other, and never moves from its place. Its rings can’t be seen from here, because they are very thin and you look at them exactly from the side.',
    ],
    doors: [['https://science.nasa.gov/saturn/moons/enceladus', 'Enceladus', 'NASA']],
  },
  phobos: {
    line: 'Stickney, the largest crater on Phobos, with Mars overhead.',
    text: [
      'Phobos is a lump about 22 kilometers wide, and Mars fills 42 degrees of its sky, as much as 80 of our Moons next to each other. Somebody with 70 kilograms weighs as little here as 41 grams at home.',
      'The film shows you what Phobos would do by itself, if it were a ball. But Mars pulls as well, and Phobos turns. With both of that, 40 centimeters at home are 1,400 meters here. You are gone for 29 minutes and come down 600 meters farther east.',
    ],
    doors: [['https://science.nasa.gov/mars/moons/facts', 'The moons of Mars', 'NASA']],
  },
  deimos: {
    line: 'The smaller moon of Mars, under a thick blanket of dust.',
    text: [
      'Deimos is about 12 kilometers wide. Broken rock and dust have filled its craters, so it looks smooth.',
      'At 20 kilometers an hour, nothing ever comes back to it. A child can throw a ball that fast.',
    ],
    doors: [['https://hirise.lpl.arizona.edu/releases/deimos', 'Deimos from close by', 'University of Arizona']],
  },
  '67p': {
    line: 'Philae bounced off this comet in 2014, near this place.',
    text: [
      'In November 2014 the lander Philae touched the ground near here. It did not hold on, bounced off at 38 centimeters a second, and was in flight for 1 hour and 50 minutes, until it came down again a kilometer away.',
      'You push off much harder than that. Here, 90 centimeters a second are enough to get away for good.',
    ],
    doors: [['https://www.esa.int/Our_Activities/Space_Science/Rosetta/Three_touchdowns_for_Rosetta_s_lander', 'Three touchdowns', 'ESA']],
  },
  bennu: {
    line: 'A heap of rubble, half a kilometer wide and black as coal.',
    text: [
      'Bennu hardly pulls at all. The fastest tortoise on record ran 28 centimeters a second. Here, 20 are enough to be gone for good.',
      'In 2020, OSIRIS-REx reached down to it for a sample, and its arm sank in half a meter deep. So the ground would give way under your feet, too, and you would leave more slowly than here, in a cloud of gravel. You still wouldn’t come back.',
    ],
    doors: [
      ['https://www.nasa.gov/missions/surprise-again-asteroid-bennu-reveals-its-surface-is-like-a-plastic-ball-pit', 'Soft as a ball pit', 'NASA'],
      ['https://www.guinnessworldrecords.com/world-records/77951-fastest-tortoise', 'The fastest tortoise', 'Guinness World Records'],
    ],
  },
};

/** For the page with six of them side by side. */
export const ALL = [
  'Your legs are just as strong everywhere. What differs is how hard a world pulls you back. Here you jump on six of them at the same moment, all at one scale.',
  'After five seconds the film runs faster and faster, or you would have to wait for a very long time until everybody is back.',
];

/** With a phone. */
export const PHONE = [
  'Hold it flat against your chest with both hands, with the screen facing out. Stand still until it beeps, then jump straight up.',
  'Its motion sensor feels when your feet leave the ground and when they are back. How high you were follows from the time between. The readings stay on your phone.',
];

/** How it is worked out, and what is left out. */
export const HOW = [
  'How fast you leave the ground follows from how high you jump at home. Where you weigh less, less of your strength goes into holding you up, so more is left to push you off. But legs lose force when they have to stretch faster. So you get only a little faster than at home: 3.5 instead of 2.8 meters a second for a jump of 40 centimeters. Nobody has measured that on another world yet.',
  'From there on there is only gravity, which gets weaker on the way up. Not counted are the air, a space suit, soft ground, and that these worlds turn.',
  'You land as fast as you left, wherever you are. So even from a kilometer up, it is only as hard as jumping down from a low wall.',
  'The ground is made up. Its colors are those that people and cameras have seen, but every stone comes out of a computer. Phobos, Deimos, 67P and Bennu have their real shape as soon as you see them from higher up. In real light you would hardly see any stars next to such bright ground.',
];
export const SOURCES = [
  ['https://pubmed.ncbi.nlm.nih.gov/21775909/', 'What legs can do in a jump', 'Samozino and others, 2012'],
  ['https://pmc.ncbi.nlm.nih.gov/articles/PMC6238764', 'And measured in people', 'Study, 2018'],
  ['https://ssd.jpl.nasa.gov/planets/phys_par.html', 'Size and mass of the planets', 'NASA/JPL'],
  ['https://ssd.jpl.nasa.gov/sats/phys_par/sep.html', 'And of the moons', 'NASA/JPL'],
];

/**
 * How high a few things are that one knows, in meters, for the lines across the picture. From nps.gov/stli, toureiffel.paris and burjkhalifa.ae. A hoop
 * hangs at 10 feet.
 */
export const MARKS = [
  [3.05, 'Basketball hoop'],
  [10, 'Diving tower'],
  [93, 'Statue of Liberty'],
  [330, 'Eiffel Tower'],
  [828, 'Burj Khalifa'],
];
