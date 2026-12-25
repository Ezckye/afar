// What there is to say about the height of the night. See ../umbra.js for the sums, and FLOORS there for the things that one passes on the way up.
export const UMBRA = {
  text: [
    'Night is a shadow, the one that the Earth throws. You live on the ground of it, and it has an upper end. Go straight up from your city, and sooner or later you come out into the light: there the Sun rises.',
    'How far that is changes with every minute. After sunset the edge of the shadow lifts off the ground, slowly at first. In the middle of the night it is as high as it gets, and then it comes down again. When it reaches your street, that is sunrise.',
  ],
  /** Why it is so different from one night to the next, away from the tropics and in them. */
  why: 'The longer the night, the higher it is. In summer the Sun is not far below the horizon at midnight, and its light passes close over your head. In winter it is almost below your feet.',
  tropics: 'The highest nights are those when the Sun is right below your feet at midnight. In the tropics that happens twice a year, and then the first light is so far up that it is more than halfway to the Moon.',
  /** Where nights are that high: {when}, {place}, {high}. */
  highest: '{when} the night is highest {place}, because the Sun is right on the other side of the Earth. From there it is {high} to the first light.',
  /** The whole shadow, and the Moon. */
  whole: [
    'The whole shadow is a cone, 1.4 million km long. But only the first 250,000 km or so are really dark. Beyond that, light gets in that the air has bent around the Earth, and it is red like a sunset. The Moon is farther away than that. So when it goes through the shadow, it doesn’t turn black. It turns red.',
  ],
  /** For the satellites over the city: {when}, {up}, {lit}. */
  satellites: '{when} {up} satellites are above the horizon here, and the Sun shines on {lit}. The others are in the dark like the city.',
  satellitesDark: '{when} {up} satellites are above the horizon here, and not one of them is in the light.',
  satellitesLit: '{when} {up} satellites are above the horizon here, and the Sun shines on all of them.',
  goesOut: 'When you see a satellite cross the sky and go out in the middle of it, it has just flown into this shadow.',
  /** To go out and see. */
  see: [
    'You can see this shadow with your own eyes. On a clear evening, turn your back to the sunset and wait ten to twenty minutes. Low in the east a dark blue band comes up, with pink above it. The band is the shadow of the Earth, and the pink above it is air that still has sunlight.',
    'Or lie down on a beach and watch the Sun set. The moment it is gone, stand up: it is back, and sets again about ten seconds later. You have lifted your eyes above the edge of the night.',
  ],
  how: [
    'The Earth is as flat here as it really is, and the Sun as wide. The air bends sunlight around the Earth: by 34 minutes of arc on its way down to the ground, as in every almanac, and by as much again on its way out into space. The night ends here where the first of that light gets to.',
    'That first light has to pass right over the ground, somewhere behind the horizon. Mountains, haze and clouds there can hold it back. If it only gets through 5 km up, a night in late December over Shanghai is 7 percent higher.',
    'How red the light is and how much of it there is, is worked out from what clean air lets through. The lamps of the cities stand where the map of the night has light, but not one by one: the map has one dot for every km, and streets and lamps are made up to fit.',
  ],
  from: [
    ['https://en.wikipedia.org/wiki/Earth%27s_shadow', 'The shadow of the Earth', 'Wikipedia'],
    ['https://arxiv.org/pdf/2112.08966', 'How the air bends light into it', 'Study, 2021'],
    ['https://ospo.noaa.gov/operations/goes/eclipse.html', 'When satellites run on batteries', 'NOAA'],
    ['https://www.thenationalnews.com/news/uae-news/fatwa-means-late-iftar-on-top-burj-khalifa-floors', 'Three times to break the fast', 'The National'],
    ['https://science.nasa.gov/earth/earth-observatory/polar-mesospheric-clouds-northern-hemisphere-78346/', 'Clouds that shine at night', 'NASA'],
    ['https://fai.org/node/200485', 'The jump from 41 km', 'FAI'],
    ['https://www.amsmeteors.org/meteor-faq', 'How high shooting stars are', 'AMS'],
    ['https://www.esa.int/Our_Activities/Launchers/Types_of_orbits', 'Which satellites fly how high', 'ESA'],
  ],
};

/**
 * What one passes on the way up, by the keys of FLOORS: `line` is for the ride, where it stays true until the next one, and `text` for the card. {low} and {all} are how many satellites are lower than that, and how many there are.
 */
export const PASSED = {
  start: { line: 'Straight up from here, until the Sun rises.' },
  tower: {
    line: 'Higher than the tip of the Burj Khalifa in Dubai.',
    text: 'In Ramadan, whoever lives above its 80th floor breaks the fast two minutes later than people down in the street, and above the 150th three. From up there the Sun is still to be seen.',
  },
  planes: { line: 'Higher than planes fly. Three quarters of the air are below you.', text: 'If you take off to the west right after sunset, you can see the Sun come up again where it went down.' },
  jump: { line: 'Past the point where Alan Eustace jumped in 2014.', text: 'In October 2014 a helium balloon carried Eustace up here in two hours, in a pressure suit and without a capsule. The way down was faster than sound after 35 seconds.' },
  clouds: { line: 'Past the highest clouds there are. They are made of ice.', text: 'They come in summer, far north and far south. When it is dark down there, the Sun still gets to them, and so they shine at night.' },
  space: { line: 'This is space, most people say. Shooting stars burn up below you.', text: 'There is no edge up there. The air just gets thinner. But below this line wings can carry you, and above it only speed can.' },
  station: { line: 'Above the space station and the people in it.', text: 'It goes around the Earth in an hour and a half, so its crew sees sixteen sunrises a day.' },
  low: { line: 'Above the low orbits. {low} of {all} satellites are below you.', text: 'Most satellites fly lower than this. On a summer night over London or Vancouver, those overhead have sunlight even at midnight.' },
  radius: { line: 'Farther from the ground now than the ground is from the middle of the Earth.', text: 'If there were a ladder this high, you would weigh a quarter on it of what you weigh at home.' },
  gps: { line: 'Above the satellites that tell your phone where it is.', text: 'They go around twice a day, and spend up to an hour at a time in the dark.' },
  tv: { line: 'Above the TV satellites, which hang over the same place day and night.', text: 'Whatever flies here goes around once a day, and so it hangs over the same place on the equator. In the weeks around March 20 and September 23 they fly through the shadow every night, for up to 72 minutes, and run on batteries.' },
  quarter: { line: 'More than a quarter of the way to the Moon, and still night.', text: 'Nights this high only come in and near the tropics, for a few weeks a year.' },
  half: { line: 'More than halfway to the Moon, and still night.', text: 'The night only goes up this far where the Sun is right below your feet.' },
};
/** What the light says once it is there. */
export const LIGHT = {
  first: 'The first light. Only red gets through that much air.',
  bent: 'The Sun itself is still behind the Earth. The air bends its light around the edge.',
  part: 'Now a part of the Sun itself is over the edge.',
  whole: 'All of the Sun is up.',
};
