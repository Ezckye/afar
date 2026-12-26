// What the page about every full Moon of a life says. A word in {braces} is filled in by app/cards/fulls.js. What is under `landing` is said instead for as long as nobody has told us a birthday: then it begins with the first landing.

/** The film and its parts. */
export const SAY = {
  wait: { line: 'Every full Moon of your life.', why: 'One moment: how each of them stood over {city}.', landing: { line: 'Every full Moon since people were there.' } },
  first: {
    line: 'The first full Moon of your life.',
    why: 'It was full on {first}. This is how it stood over {city}.',
    landing: { line: 'The first full Moon with footprints on it.', why: 'It was full on {first}. Tell us your birthday, and it begins with yours.' },
  },
  turns: { line: 'A month later, a little different.', why: 'It nods and sways on its way around us. Keep an eye on the Sea of Crises.' },
  breathes: { line: 'It breathes, too.', why: 'When it is close, it is up to {percent} percent wider than when it is far. The ring is its average size.' },
  rocks: { line: 'And it leans with the seasons.', why: 'To one side in March, to the other in September. That is us: the axis of the Earth is tilted, and we lean with it.' },
  gather: { line: 'Put them side by side, and this is a life.', why: 'From the middle outward, one a month. Each gap is ten more years.', landing: { line: 'Put them side by side.' } },
  sofar: { line: '{n} so far.', why: 'The last one was on {last}.', landing: { line: '{n} since the first landing.' } },
  largest: { line: 'The widest and the narrowest of them.', why: 'Side by side, anybody sees it. In the sky, months apart, hardly anybody does.' },
  red: { line: '{dark} of them went dark over {city}.', why: 'They went through the shadow of the Earth. The red is the light of all sunrises and sunsets.', partly: { line: 'The Earth’s shadow touched {dark} of them.', why: 'That is how many could be seen over {city}.' } },
  clouds: {
    line: 'Clouds hid about {hidden} of them.',
    why: 'So says the weather archive for {city}. For a single night it can be wrong.',
    some: { line: 'Clouds hid about {share} in ten of them.' },
    none: { line: 'What the weather was like, nobody has told us yet.', why: 'The archive hasn’t answered.' },
  },
  room: {
    line: 'There is room for many more.',
    why: 'The 1,000th comes in {thousandth}. In India, families celebrate whoever has seen it.',
    landing: { line: 'The 1,000th is still to come.', why: 'It will be full in {thousandth}.' },
    past: { line: 'You are past the 1,000th.', why: 'It was full in {thousandth}. In India, families celebrate whoever has seen it.' },
  },
  next: { line: 'The next one is on {next}.', why: 'Over {city} it stands highest at {time}, {high} degrees up.', low: { why: 'In {city} it doesn’t come up. Look at it from somewhere else.' } },
};
/** One of them, by what is special about it. The first one that fits is said. */
export const ONE = {
  next: 'The next one. Over {city} it stands highest at {time}, {high} degrees up.',
  thousandth: 'The 1,000th full Moon of your life, at {age}.',
  ahead: 'Number {i}, at {age}. It is still to come.',
  first: 'The first full Moon of your life.',
  dark: 'Over {city}, all of it went into the shadow of the Earth.',
  partly: 'Over {city}, the shadow of the Earth reached {deep} percent of the way across it.',
  widest: 'The widest one of your life so far: {km} km away.',
  narrowest: 'The narrowest one of your life so far: {km} km away.',
  birthday: 'A full Moon on your birthday. You turned {years}.',
  blue: 'A blue Moon: the second one in that month. Number {i} of your life.',
  low: 'In {city} it stayed below the ground. Number {i} of your life.',
  usual: 'Number {i} of your life. You were {age}.',
  landing: {
    thousandth: 'The 1,000th full Moon since the first landing.',
    ahead: 'Number {i} since the first landing. It is still to come.',
    first: 'The first full Moon after the first landing.',
    widest: 'The widest one since the first landing: {km} km away.',
    narrowest: 'The narrowest one since the first landing: {km} km away.',
    blue: 'A blue Moon: the second one in that month. Number {i} since the first landing.',
    low: 'In {city} it stayed below the ground. Number {i} since the first landing.',
    usual: 'Number {i} since the first landing.',
  },
  /** From below, over the city. */
  under: 'That night over {city}. It stood highest at {best}.',
  shadow: 'That night over {city}. It was darkest at {best}.',
  coming: 'That night over {city}. It will stand highest at {best}.',
};
/** What is written on the picture. */
export const MARKS = { sea: 'Sea of Crises', ring: 'Its average size', last: 'The last one', thousandth: 'The 1,000th' };
/** The buttons, by what they go to. */
export const PICKS = { all: 'All so far', first: 'The first', widest: 'The widest', dark: 'In shadow', birthday: 'Your birthday', next: 'The next', thousandth: 'The 1,000th' };

export const FULLS = {
  text: [
    'No two full Moons are quite the same. Each comes a little closer or stays farther away, shows a little more of one side or the other, and leans with the seasons. Here are all of them since {start}, each one as it stood over {city}.',
    'The first one is in the middle. The others follow outward, one a month, and every ten years there is a gap, like a ring in a tree. Press any of them.',
  ],
  ask: 'Tell us the day you were born, and the picture is yours. It stays in this browser and is sent nowhere.',
  moves: {
    head: 'Why no two are the same',
    text: [
      'The path of the Moon is not a circle. When it is full at the near end of it, it is up to {percent} percent wider than at the far end, as seen from {city}.',
      'It turns at an even pace, but it doesn’t go around us at one. So we get to see a little more of its left side, then a little more of its right side, and because its path is tilted, also what is behind its top and its bottom. All in all, that is 59 percent of the Moon, not half.',
      'The leaning is ours. When the full Moon stands highest, its north is where the path of the Earth has its north, and the axis of the Earth is tilted against that by 23 degrees. In June and December this doesn’t show, in March and September all of it does.',
    ],
  },
  weather: {
    head: 'Which ones could be seen',
    text: [
      'Nobody kept a list of the clear nights of {city}. But there is a weather model that was run again over all the years since 1940, fed with everything that was measured at the time. Where it has thick clouds in the lower six kilometers around the time when the Moon stood highest, we say that they hid it.',
      'It only knows squares of 25 kilometers, so take the number for all of them seriously, but not every single night. We ask it for whole decades at once. So it learns which city this is about, and at most in which decade you were born.',
    ],
  },
  many: {
    head: 'A thousand of them',
    text: ['A thousand full Moons are 80 years and 10 months. In India, many families celebrate whoever has seen that many, usually a little before their 81st birthday.'],
  },
  how: {
    head: 'How it is worked out',
    text: [
      'When each Moon is full, how far away it is, how it is turned, and where the shadow of the Earth falls: all of it is calculated for that very night and this very place. The Moon itself is one map from NASA’s lunar orbiter, lit from where the Sun stood.',
      'A Moon in the shadow is much darker than the others. To be seen next to them at all, it is exposed for longer here, as on a photo: up to about 2,000 times.',
    ],
  },
  more: [
    ['tonight', 'What is up tonight', 'The Moon, the planets and the Space Station over your city.'],
    ['my-stars', 'The constellation of your life', 'Stars that sent off their light on days that matter to you.'],
    ['swap', 'Another Moon', 'What if Jupiter or Saturn hung in its place?'],
    ['eclipse/next', 'The next eclipses', 'When the Moon goes dark again, and where to stand.'],
  ],
  from: [
    ['https://svs.gsfc.nasa.gov/5588', 'Moon phase and libration, 2026', 'NASA, to compare'],
    ['https://astropixels.com/ephemeris/moon/fullperigee2001.html', 'Full Moon at perigee', 'Fred Espenak'],
    ['https://open-meteo.com/en/docs/historical-weather-api', 'The weather archive', 'Open-Meteo, ERA5'],
    ['https://en.wikipedia.org/wiki/Sahasra_Purna_Chandrodayam', 'A thousand full Moons', 'The custom'],
  ],
};
