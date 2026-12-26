// What there is to say about a Sun that goes out. See ../sunless.js for the sums.
export const SUNLESS = {
  /** What each of the three films is about: over a city, from outside, and without the pull of the Sun. */
  text: {
    here: [
      'If the Sun went out this second, nothing would change for eight minutes. Its last light would still be on the way here, and nothing can bring the news any faster.',
      'What comes then is over within seconds, and lasts forever. You see it from {city}, in the middle of the day, with the Sun, the Moon, the planets and the stars where they really are at that moment.',
    ],
    outside: [
      'This is the Sun from outside. The ball around it is its last light, on the way out. All that it has gone past lies in the dark.',
      'First it gets to the planets, one after the other. Then there is nothing for years. And then it comes to other stars. If there is somebody who looks up at our Sun, it goes out in their sky as well.',
    ],
    gone: [
      'This time the Sun is gone altogether, and with it the pull that keeps the planets on their paths. Such news travels as fast as light too. Until it gets here, the Earth goes on around a Sun that isn’t there anymore.',
      'From then on, every planet goes straight on, the way it was going at that moment. Nothing pulls them back, so they don’t slow down either.',
    ],
  },
  eyes: 'When it gets dark, eyes begin to get used to it. In the first second only Venus or Jupiter would be bright enough for them. After that, more and more stars come out, and for the Milky Way it takes a quarter of an hour. The line shows how faint a star may be for you to see it.',
  /** {sooner} is a list of the planets that are up at that moment. */
  later: 'The Moon and the planets don’t shine by themselves. They give back sunlight, and the last of it has to get to them first, and then from there to you. So they go dark later than the Sun.',
  night: 'Where it is night at that moment, the first sign of it is the Moon. It goes out {moon} seconds after the Sun does over {city}.',
  wind: 'One thing would go on for days: auroras. They come from the wind that blows from the Sun, and that takes about four days to get here.',
  cold: [
    'Within days, or a week at most, it would freeze everywhere, and ice would begin to cover the seas. A year later it would be about −73 °C.',
    'In a climate model with a ten-thousandth of today’s sunlight, the last open water was gone after 14 years. Ice keeps warm what is below it, so the deep sea would stay liquid for much longer. For how long, the sources don’t agree: one says a thousand years, another one a million.',
    'In the end it would be about −240 °C, and the air itself would lie on the ground as snow, some 10 meters deep. Only at hot springs on the sea floor could life go on, because their warmth comes from inside the Earth.',
  ],
  can: [
    'No. The Sun has no switch. If the fire in its middle stopped today, it would still shine for some 30 million years, because it would slowly shrink, and that makes heat too.',
    'We would know after eight minutes all the same. That fire also makes neutrinos, which come straight out of it, and detectors on Earth count them every day.',
  ],
  how: {
    here: [
      'When each light goes out follows from how far that light has to go. How fast eyes get used to the dark, and what they can see by then, comes from measurements.',
      'For the moment itself you look closer, as if through binoculars with a dark filter, and see the Sun as large as it is. (Never do that without the filter.) In the wide picture, the Sun and the Moon are drawn larger than they would look.',
      'After such a bright Sun, real eyes would hardly see its corona. The picture shows what a camera would. A small part of its light is its own, because it is that hot, and would take longer to go out. That is left out.',
      'The lamps of the city come on, but they hide fewer stars here than they really would.',
    ],
    outside: [
      'Nobody could watch it like this. To see a planet go dark, you would have to wait until the light from there has come to where you are. Here you see everything at the moment when it happens.',
      'The stars stand where they are today. The nearest ones move a little within a hundred years, but you wouldn’t notice it here.',
    ],
    gone: [
      'A mass can’t just vanish. Einstein’s equations don’t allow it, so strictly speaking they can’t say either what would happen then. But changes of gravity do travel as fast as light. In 2017, the waves from two stars that ran into each other came here within two seconds of their light, after 130 million years.',
      'The planets pull on each other too. That is left out here, because all of them together have only a 750th of the mass of the Sun.',
    ],
  },
  before: 'Others have thought about this before: there are articles about what would become of the Earth, and in Universe Sandbox one can delete the Sun and watch the planets leave. We found nothing that shows it over one’s own city.',
  /** {to} and {half} are constellations. */
  where: 'It depends on the day. On this one, the Earth is on its way toward {to}. Half a year later it would be toward {half}. For one light-year, we would need about 10,000 years.',
  galaxies: 'In the end, the fastest planet is the farthest out, and the slowest is the last. It can’t be otherwise, because all of them were let go at about the same time. Galaxies look just like that, from wherever one looks: the farther away, the faster. That is how we know that they all were close together once.',
  /** The last word says which of the films needs it. Without one, all of them do. */
  from: [
    ['https://experts.caltech.edu/news/caltech-question-month-if-sun-ceased-exist-right-now-how-long-would-mankind-survive-would', 'How fast it would get cold', 'Caltech', 'here outside'],
    ['https://pure.mpg.de/pubman/item/item_993665_7/component/file_1618274/ClimDyn-35-2010-887.pdf', 'How fast ice would cover the seas', 'Study, 2010', 'here outside'],
    ['https://news.umich.edu/?p=2755', 'How long the sea would stay liquid', 'University of Michigan', 'here outside'],
    ['https://sites.google.com/view/sourcesrogueearth', 'An Earth without a Sun', 'Kurzgesagt', 'here outside'],
    ['https://www.astro.sunysb.edu/fwalter/AST101/k-h.html', 'How long the Sun would shine on', 'Stony Brook', 'here outside'],
    ['https://www.te.com/en/products/connectors/lighting-connectors/street-lighting-controls/intersection/ansi-street-lighting-photocells.html', 'When street lamps come on', 'TE Connectivity', 'here'],
    ['https://arxiv.org/abs/1405.4209', 'What eyes can just see', 'Study, 2014', 'here outside'],
    ['https://www.webvision.pitt.edu/book/part-viii-psychophysics-of-vision/light-and-dark-adaptation/', 'How eyes get used to the dark', 'Webvision', 'here'],
    ['https://arxiv.org/abs/1710.05834v2', 'How fast gravity travels', 'Study, 2017', 'gone'],
    ['https://en.wikipedia.org/wiki/New_Horizons', 'The way of New Horizons', 'Wikipedia', 'gone'],
    ['https://universesandbox.com/blog/?p=4408', 'Delete the Sun yourself', 'Universe Sandbox'],
  ],
};

/** What the picture shows, as a sentence and why. A list means: one of these, see cards/sunless.js. */
export const SAY = {
  here: {
    ready: { line: 'The Sun is at its highest over {city} {day}.', why: 'Everything is as it always is. Press the button, and it stops shining, all of it at once.' },
    way: { line: 'The Sun is off. You can’t know it yet.', why: 'Its last light is still on the way to you, for another {left}.' },
    now: { line: 'It goes dark from the middle outward.', why: 'The middle of the Sun is closer to you than its edge, by 2.3 seconds of light.' },
    corona: { line: 'For some seconds, its corona is left.', why: 'That thin gas only passes on the light of the Sun. So it goes out too, from the inside, as fast as light.' },
    black: { line: 'Dark, in the middle of the day.', why: '{shining}' },
    stars: { line: 'Stars come out. They were there all the time.', why: '{shining}' },
    milky: {
      heart: { line: 'Behind the dark Sun: the heart of the Milky Way.', why: 'At this time of year the Sun stands in front of it, and nobody on Earth gets to see it.' },
      band: { line: 'Behind the dark Sun: the Milky Way.', why: 'This is the side that looks away from its heart. At this time of year the Sun hides it from all of us.' },
      stars: { line: 'The dark Sun stands in front of {behind}.', why: 'At this time of year it hides these stars from everybody on Earth.' },
    },
    used: { line: 'Now your eyes see all that they ever can.', why: 'That took them 40 minutes. In the first second, a star had to be {better} times as bright for you to see it.' },
    night: { line: 'The same stars come up as on any other evening.', why: 'Only the Moon and the planets are missing. They have no light of their own.' },
    /** Where the Sun doesn't set at that time of year. */
    always: { line: 'Here the Sun would have shone all night.', why: 'At this time of year, nobody sees stars from {city}. Now there is nothing else.' },
    morning: { line: 'The Sun would have come up at {time}.', why: 'It didn’t. From now on every day is a night, and each is colder than the last.' },
    whole: { line: 'One whole day without the Sun.', why: 'From now on every day is a night, and each is colder than the last.' },
  },
  outside: {
    start: { line: 'The Sun goes dark. Its last light is on the way.', why: 'Nothing is faster. Wherever it hasn’t come yet, nobody can know.' },
    mercury: { line: 'Mercury is the first to go dark.', why: 'That is after {after}.' },
    venus: { line: 'Then Venus.', why: 'After {after}. {still}' },
    earth: { line: 'Now it is night on all of the Earth.', why: 'After {after}. For everybody on the day side, the Sun goes out at the same moment.' },
    mars: { line: 'Mars.', why: 'After {after}. {still}' },
    jupiter: { line: 'Jupiter, and all of its moons.', why: 'After {after}. {still}' },
    saturn: { line: 'Saturn, and its rings.', why: 'After {after}. {still}' },
    uranus: { line: 'Uranus.', why: 'After {after}. {still}' },
    neptune: { line: 'Neptune is the last planet to go dark.', why: 'After {after}. {still}' },
    voyager: { line: 'Now it goes past Voyager 1.', why: 'After one day. Nothing that people have made is farther away. From here on, there is nothing for years.' },
    proxima: { line: 'After four years, it gets to the nearest star.', why: 'From Proxima Centauri, the Sun was one of the brightest stars in the sky.' },
    sirius: { line: 'After almost nine years, Sirius.', why: 'There the Sun was about as bright as the stars of the Big Dipper are here.' },
    altair: { line: 'After 17 years, Altair.', why: 'There the Sun was one star of many, as bright as the faintest one of the Big Dipper.' },
    vega: { line: 'After 25 years, Vega.', why: 'There the Sun was one of the stars that any city hides.' },
    arcturus: { line: 'After 37 years, Arcturus.', why: 'There it took a dark night to find the Sun at all.' },
    unseen: { line: 'From here on, nobody misses it.', why: 'Farther away than 70 light-years, the Sun is too faint for eyes like ours.' },
  },
  gone: {
    start: { line: 'The Sun is gone, and its pull with it.', why: 'The Earth goes on around it, as if nothing had happened. It can’t know yet.' },
    earth: { line: 'After eight minutes, the Earth is let go.', why: 'From now on it goes straight on. We wouldn’t feel a thing.' },
    neptune: { line: 'Now Neptune knows it too.', why: 'After {after}. Nothing holds the planets together anymore.' },
    line: { line: 'Each of them goes straight on.', why: 'The Earth at {speed} km a second, as fast as ever. Nothing is left that could slow it down.' },
    'past-mars': { line: 'We cross the path of Mars.', why: 'After {after}. Mars has long left it.' },
    'past-jupiter': { line: 'We cross the path of Jupiter.', why: 'After {after}. The spacecraft New Horizons took 13 months, because the Sun pulled it back all the way.' },
    'past-saturn': { line: 'We cross the path of Saturn.', why: 'After {after}. Mercury is far ahead of us. The closer to the Sun a planet was, the faster it was.' },
    'past-uranus': { line: 'We cross the path of Uranus.', why: 'After {after}, on our way toward {to}.' },
    'past-neptune': { line: 'We cross the path of Neptune, the last planet.', why: 'After {after}. Farther out there are only small worlds, such as Pluto.' },
    moon: { line: 'The Moon comes along.', why: 'The Earth holds it, and that pull is still there. Every planet keeps its moons.' },
    round: { line: 'Now they stand in the opposite order.', why: 'Mercury is the farthest out, and Neptune comes last. The faster, the farther: galaxies are like that too, seen from any of them.' },
  },
};

/** What there is to see, for the list on the card: its name, and a word on it. */
export const SEE = {
  here: {
    way: ['Nothing', 'The light that falls on you left the Sun before you pressed the button.'],
    now: ['A ring', 'The middle of the Sun is closer to you than its edge. So the dark begins there, and the edge follows 2.3 seconds later.'],
    corona: ['The corona', 'Thin, hot gas around the Sun. Otherwise you only see it in a total eclipse.'],
    black: ['The dark', 'Street lamps come on by themselves, and satellites are gone from the sky.'],
    stars: ['Stars', 'The brightest ones first. Your eyes get better with every minute.'],
    milky: ['Behind the Sun', 'What it stands in front of at this time of year, and hides from us.'],
    used: ['Eyes at their best', 'After 40 minutes in the dark they don’t get any better.'],
    night: ['The night', 'It looks like any other, without the Moon and the planets.'],
    morning: ['No morning', 'The time at which the Sun would have come up.'],
    /** The last two where the Sun doesn't set at that time of year. */
    always: ['A night', 'At this time of year, there is none here.'],
    whole: ['A whole day', 'The Sun would have gone all the way around the sky.'],
  },
  outside: {
    mercury: ['Mercury'],
    venus: ['Venus'],
    earth: ['The Earth'],
    mars: ['Mars'],
    jupiter: ['Jupiter'],
    saturn: ['Saturn'],
    uranus: ['Uranus'],
    neptune: ['Neptune'],
    voyager: ['Voyager 1', 'The farthest thing that people have ever made.'],
    proxima: ['Proxima Centauri', 'From there, the Sun looks as bright as Procyon does from here.'],
    sirius: ['Sirius', 'Its Sun is as bright as the stars of our Big Dipper.'],
    altair: ['Altair', 'Its Sun is as bright as the faintest star of our Big Dipper.'],
    vega: ['Vega', 'Its Sun is as faint as stars that our cities hide.'],
    arcturus: ['Arcturus', 'Its Sun can only be seen on a dark night.'],
    unseen: ['Everything beyond', 'From there, eyes like ours never could see the Sun.'],
  },
  gone: {
    earth: ['The Earth is let go', 'Until then it still goes around where the Sun was.'],
    neptune: ['Neptune is let go', 'It is the last one to know.'],
    'past-mars': ['Past the path of Mars'],
    'past-jupiter': ['Past the path of Jupiter'],
    'past-saturn': ['Past the path of Saturn'],
    'past-uranus': ['Past the path of Uranus'],
    'past-neptune': ['Past the path of Neptune'],
    moon: ['The Moon', 'It stays with the Earth. Every planet keeps its moons.'],
    round: ['The opposite order', 'The fastest planet is the farthest out, and the slowest is the last.'],
  },
};
