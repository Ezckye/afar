// What the way out from a photo in the grass says. The numbers come from ../outward.js and from the picture itself.
/**
 * What the picture says at each stage: a line, and what stands below it. A name after them is for another case and takes the place of what it says differently: `example` if the photo isn't the visitor's own, `snow` in Antarctica, `lone`
 * far from any town, `dark` where the Sun doesn't come up on that day, and `alone` if the satellites are not here.
 */
export const SAY = {
  you: { line: 'You are here.', why: 'And now straight up.', example: { why: 'With a photo of your own, this would be you.' } },
  park: {
    line: 'Your photo, in the grass of a park in {place}.',
    why: 'The park is made up, and so are the streets around it.',
    example: { line: 'A photo, in the grass of a park in {place}.' },
    lone: { line: 'A photo, in the grass near {place}.', why: 'This meadow is made up.' },
    snow: { line: 'A photo, in the snow of Antarctica.', why: 'This snow is made up.' },
  },
  town: { line: 'You are only a dot now, and soon not even that.', why: 'From 2 km up, nobody could make you out anymore.' },
  high: {
    line: 'And this is the real {place}.',
    why: 'Put together from photos that satellites have taken.',
    lone: { line: 'And this is the real ground below you.' },
    snow: { line: 'And this is the real ground below you.' },
  },
  space: { line: 'You are in space now.', why: 'It begins only 100 km up. By car, that would take an hour.' },
  station: {
    line: 'The Space Station flies below you.',
    why: 'At noon of this day, it is {station} away from {place}.',
    alone: { why: 'It goes around the Earth once in an hour and a half.' },
  },
  swarm: { line: 'Every dot around the Earth is a satellite.', why: '{satellites} of them work up there.' },
  moon: { line: 'The Moon is {moon} away on this day.', why: 'Nobody has ever been much farther from home than that.' },
  sun: {
    line: 'The light on your photo left the Sun {sunlight} ago.',
    why: 'The planets stand where they really are at that moment.',
    example: { line: 'The light on the photo left the Sun {sunlight} ago.' },
    dark: { line: 'Sunlight takes {sunlight} to get to the Earth.' },
  },
  planets: { line: 'All eight planets, where they are on this day.', why: 'The distances are true. The planets themselves are drawn larger.' },
  voyager: { line: 'Nothing that we built is farther away than Voyager 1.', why: 'What it sends takes {voyager} to get home.' },
  star: { line: 'We see the next star as it was in {star}.', why: 'Voyager 1 would need some 75,000 years to get that far.' },
  stars: { line: 'Most stars that you see at night are in this picture.', why: 'Radio from the Earth hasn’t come to its edge yet.' },
  galaxy: { line: 'The Milky Way, with more than a hundred billion suns.', why: 'Nobody has ever seen it from outside. This is worked out.' },
  andromeda: { line: 'Andromeda’s light is two and a half million years old.', why: 'It is about the farthest thing that eyes can see by themselves.' },
  dots: { line: 'Now every dot is a galaxy.', why: 'Each one stands where telescopes have found it.' },
  walls: { line: 'They gather in walls and threads.', why: 'Where it is dark, nobody has looked yet, or dust is in the way.' },
  quasars: { line: 'The blue dots are quasars, each brighter than a whole galaxy.', why: 'It is hot gas that shines there, on its way into a giant black hole.' },
  edge: { line: 'This is the edge of all that can be seen.', why: 'From farther away, no light has had the time to get here.' },
  back: { line: 'And in the middle of all that:', why: '' },
  again: { line: 'You.', why: '{place}, {date}.', example: { line: 'One photo in the grass.', why: 'Take one of your own, and it will be you.' } },
};
/** What each stop is called, on the bar and in the card, and what there is to see. */
export const STOPS = {
  you: ['Your photo', 'As large as a postcard.'],
  park: ['The park', 'With a picnic next to it.'],
  town: ['The streets', 'As high as the tallest towers.'],
  high: ['The city', 'As high as planes fly.'],
  station: ['Space', 'Above the Space Station.'],
  swarm: ['Satellites', 'All of them that work.'],
  moon: ['The Moon', 'With its path around us.'],
  sun: ['The Sun', 'With the nearest planets.'],
  planets: ['The planets', 'As far as Neptune.'],
  voyager: ['Voyager 1', 'Far beyond them.'],
  star: ['The next stars', 'Those around the Sun.'],
  stars: ['The night’s stars', 'Those that eyes can see.'],
  galaxy: ['The Milky Way', 'All of it, from outside.'],
  andromeda: ['Andromeda', 'And our other neighbors.'],
  walls: ['The galaxies', 'As far as they have been mapped.'],
  quasars: ['The quasars', 'Even farther out, in blue.'],
  edge: ['The edge', 'Of all that can be seen.'],
};
/** Some of them are something else far from any town, and in Antarctica. */
export const WILD = {
  lone: { park: ['The meadow', 'With your photo in it.'], town: ['The land', 'As high as the tallest towers.'], high: ['High up', 'As high as planes fly.'] },
  snow: { park: ['The snow', 'With your photo in it.'], town: ['The ice', 'As high as the tallest towers.'], high: ['High up', 'As high as planes fly.'] },
};
export const OUTWARD = {
  text: {
    park: 'Your photo lies in the grass of a park in {place}. From there you go straight up, faster and faster, until all that can be seen is in the picture. And then all the way back to you.',
    lone: 'Your photo lies in the grass near {place}. From there you go straight up, faster and faster, until all that can be seen is in the picture. And then all the way back to you.',
    snow: 'Your photo lies in the snow of Antarctica. From there you go straight up, faster and faster, until all that can be seen is in the picture. And then all the way back to you.',
  },
  honest: 'Your photo stays on this device. So does the clip, until you send it to somebody.',
  hand: 'You can also go by hand: zoom to get farther away or closer, and pull at the picture to see it from the side.',
  real: [
    'From 11.5 km up, all of it is real. The shapes on the ground are from Landsat photos of 2001 and their colors from 2004, so whatever was built since is missing. The satellites, the Moon, the planets and Voyager 1 are where they are at noon on {date}, and stars and galaxies are where they were measured.',
    'Below that, everything around your photo is made up: {made}. There is no free map of the whole Earth on which you could make out a single house. Between 700 meters and 11.5 km up, the real ground takes over, first its colors and then its shapes.',
  ],
  how: [
    'Every second, you get about two and a half times as far away. From the Moon on, you are faster than light, which nothing can be.',
    'The clouds are from the last day of which satellites have a whole picture. They only begin to show from about 220 km up, or on many days you wouldn’t see your city at all.',
    'It is noon in the film, so that the Sun is as high as it gets over {place} on this day.',
  ],
  /** What is made up, by where the photo lies. */
  made: { park: 'the grass, the picnic, the trees, the streets and the roofs', lone: 'the grass and the trees', snow: 'every bit of that snow' },
  before: 'In 1977, Charles and Ray Eames went this way in their film “Powers of Ten”. It begins with a picnic in a park in Chicago.',
  bow: 'The blanket next to your photo is a bow to them.',
  /** Where else to go from here. */
  more: [
    ['postcard', 'Send it by Voyager 1', 'A photo of yours, sent home at 160 bits a second.'],
    ['galaxies', 'Look around out there', 'The map of the galaxies, with the way out from the Earth.'],
    ['my-photo', 'Your own photo of the stars', 'Afar tells you which ones they are.'],
  ],
  from: [
    ['https://www.earthdata.nasa.gov/gibs', 'The ground and the clouds', 'NASA'],
    ['https://en.wikipedia.org/wiki/Naked_eye', 'How small a thing eyes can see', 'Wikipedia'],
    ['https://www.nasa.gov/news-release/nasas-artemis-ii-crew-eclipses-record-for-farthest-human-spaceflight', 'The farthest that people have been', 'NASA'],
    ['https://en.wikipedia.org/wiki/Powers_of_Ten_(film_series)', '“Powers of Ten”', 'Wikipedia'],
  ],
};
