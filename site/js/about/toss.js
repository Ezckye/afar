// What there is to say about throwing a snowball very hard, and where it comes from. The sums are in ../toss.js.

/** For the first page. */
export const INTRO = [
  'The longest throw of a baseball that was ever measured went 136 meters. Here you can throw farther: to another continent, around the whole Earth, or to the Moon. Take hold of the snowball, pull it back, and let go.',
  'Everything that pulls on it is real. The Earth turns on while the ball is in the air, and the Moon is where it is right now.',
];

/** What can come of a throw, by the way that it ends. "home" is one that comes back to where it was thrown. */
export const KINDS = {
  lands: {
    title: 'It comes down again',
    text: [
      'Every throw is a piece of a long oval around the middle of the Earth. This one ends early, because the ground is in the way.',
      'That is also how the first American got into space. In 1961, a rocket threw Alan Shepard 187 km high, and a quarter of an hour later he was down again, almost 500 km away. Getting up there is the easy part. To stay, one has to go sideways, and much faster.',
    ],
  },
  round: {
    title: 'It goes around the Earth',
    text: [
      'It falls the whole time, like any other ball. But it goes sideways so fast that the ground curves away below it just as quickly. That is all there is to an orbit, and it is why the space station doesn’t come down.',
      'It does come back to the point where you let go of it. Only you are not there anymore: while it was away, the Earth has turned, and has taken your city along.',
    ],
  },
  home: {
    title: 'Back onto your own roof',
    text: [
      'A ball that is thrown straight up doesn’t come down where it left. The ground goes east all the time, and high up there the ball falls behind. So one has to throw it a little to the east as well.',
      'On its way it gets some 3,400 km high, eight times as high as the space station, and takes 40 minutes. By then, the roof has moved on by 10 degrees with the rest of the Earth.',
    ],
  },
  moon: {
    title: 'It hits the Moon',
    text: [
      'Every hour, the Moon moves on by about its own width. So one has to throw at the place where it will be days from now, and almost hard enough to get away from the Earth for good.',
      'The first thing from the Earth that got there came in the same way. On September 13, 1959, the spacecraft Luna 2 simply ran into it.',
      'A snowball hits the ground there so fast that the blow alone makes about as much heat as it takes to turn all of the snow into steam. What stays is a very small crater.',
    ],
  },
  sun: {
    title: 'It falls into the Sun',
    text: [
      'That is much harder than getting out of the Solar System. The Earth goes around the Sun at 30 km a second, and so does everything on it. Only what loses nearly all of that speed falls into the Sun.',
      'No spacecraft can do that in one go. The Parker Solar Probe flew past Venus seven times to lose a part of it, and now it comes within about 6 million km of the Sun.',
    ],
  },
  out: {
    title: 'It leaves the Solar System',
    text: [
      'The Sun goes on pulling at it, but less and less, and a ball that is this fast never comes to a stop. It helps to throw it the way that the Earth is going, because that speed comes for free.',
      'Hardly anything has ever left the Earth this fast. New Horizons holds the record, with 16.2 km a second in 2006. It is one of five spacecraft on their way out, with Pioneer 10 and 11 and Voyager 1 and 2. All of them swung by Jupiter to get faster.',
    ],
  },
  circles: {
    title: 'It goes around the Sun',
    text: [
      'That was hard enough to get away from the Earth, but not from the Sun. So now it is a very small planet, with a year of its own.',
      'This has really happened. In January 1959, Luna 1 was meant to hit the Moon. Its rocket burned a little too long, it missed by some 6,000 km, and it has been going around the Sun ever since, once in 450 days.',
    ],
  },
  still: {
    title: 'It is still up there',
    text: [
      'It goes so far out that one lap takes days or weeks, and out there the Moon and the Sun pull it this way and that. Some of these throws come down in the end, some hit the Moon, and some get away.',
      'After 40 days, this page stops counting.',
    ],
  },
};

/** What there is to do by hand: what it is called, and how to go about it. The Moon, the Sun and the way out move across the sky, so the card says where they are. */
export const FEATS_OF = {
  space: ['Into space', 'Higher than 100 km. That takes less than you think.'],
  abroad: ['Another country', 'On land, and close to a city there.'],
  antipode: ['The other side of the Earth', 'At least 18,000 km away.'],
  around: ['All the way around', 'Pull it past the thin ring.'],
  moon: ['The Moon', 'Pull it as far as it goes.'],
  away: ['Away from the Earth', 'Pull it as far as it goes, but not at the Moon.'],
  home: ['Your own roof', 'With the sliders: very steep, and a little to the east. Closer than 100 km counts.'],
  out: ['Out of the Solar System', 'With the sliders: more than 17 km a second, the way that the Earth is going.'],
  sun: ['Into the Sun', 'With the sliders: some 32 km a second, against the way that the Earth is going.'],
};

export const FALLS = [
  'It does. Isaac Newton explained that with a throw like yours. He pictured a stone that is thrown from a very high mountain, harder and harder. It comes down farther and farther away, until it falls all the way around the Earth and comes back to the mountain from behind.',
  'The Moon does the same. It falls all the time, and always misses. Newton’s drawing of these throws is on its way to the stars by now: it is one of the pictures on the Golden Records of the two Voyagers.',
];

export const HOW = [
  'The pull of the Earth, the Moon and the Sun is real, with each of them where it is at that moment, and so is the turning of the ground. The other planets are left out. That would change a flight of many years a little.',
  'There is no air here. In the real one, a snowball would fall to pieces before it had left your street. This one doesn’t melt either, it flies over all mountains, and it is drawn far too large, or you would never see it.',
  'And at the Moon, Afar helps you. 2 meters a second too hard or too softly, out of 11,000, and nothing would hit it. So a throw that goes about the right way is turned until it does.',
];

/** Each: address, name, and who says it. */
export const SOURCES = [
  ['https://en.wikipedia.org/wiki/Newton%27s_cannonball', 'Newton’s throw from a mountain', 'Wikipedia'],
  ['https://science.nasa.gov/image-detail/page-of-book-newton-system-of-the-world-31297500982-o', 'His page on the Golden Record', 'NASA'],
  ['https://www.guinnessworldrecords.com/world-records/64701-longest-baseball-throw-male', 'The longest throw', 'Guinness'],
  ['https://www.guinnessworldrecords.com/world-records/fastest-baseball-pitch-(male)', 'The fastest pitch', 'Guinness'],
  ['https://nasa.gov/mission/mercury-redstone-3-freedom-7/', 'Alan Shepard’s flight', 'NASA'],
  ['https://www.nasa.gov/feature/60-years-ago-luna-2-makes-impact-in-moon-race', 'Luna 2 hits the Moon', 'NASA'],
  ['https://en.wikipedia.org/wiki/Luna_1', 'Luna 1 misses it', 'Wikipedia'],
  ['https://www.nasa.gov/solar-system/its-surprisingly-hard-to-go-to-the-sun/', 'Why the Sun is so hard to reach', 'NASA'],
  ['https://science.nasa.gov/science-research/heliophysics/nasas-parker-solar-probe-makes-history-with-closest-pass-to-sun/', 'The closest to the Sun', 'NASA'],
  ['https://guinnessworldrecords.com/world-records/fastest-earth-departure-speed', 'The fastest departure', 'Guinness'],
  ['https://en.wikipedia.org/wiki/List_of_artificial_objects_leaving_the_Solar_System', 'Who is leaving the Solar System', 'Wikipedia'],
];
