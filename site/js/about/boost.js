// What there is to say about a flight that never stops speeding up. See ../boost.js for the sums, and STAGES there for what one sees on the way.
export const BOOST = {
  text: [
    'Imagine a rocket that never stops speeding up, by just as much as it takes to press you into your seat with your usual weight. Life on board would feel like life at home, for years.',
    'It never gets quite as fast as light. But the closer it comes, the shorter the way ahead gets for you, and the slower your clocks go, as seen from home. So one life is enough to get to other galaxies. At home, millions of years go by meanwhile.',
  ],
  /** Above the field for the date. */
  ask: 'Then the years on the strip are your birthdays.',
  view: 'This is what you see straight ahead. The faster you fly, the more of the sky crowds together there, and the faster its light swings when it meets you. After a year, heat becomes visible to you. After eight, microwaves do.',
  bright: 'So much light falls on the bow. At first it comes from stars. In the third year dust takes over, and in the seventh the Big Bang. From then on it outshines everything else together.',
  circles: 'On each circle, all light set out with the same wavelength. At home one needs a special eye to see it: the one in a TV that sees the remote control, or a telescope like Webb, ALMA or Planck.',
  small: 'All of this is much smaller than it looks, so the window works like a telescope that enlarges more and more. After six years, half of the sky fits into a spot the size of the Moon.',
  /** How far one gets in a life. {age} is when the last message gets home, and {edge} when there is hardly any way left. */
  life: [
    'These are the distances on a map of today. Until about the 20th year it hardly matters that the universe grows. Then it grows faster and faster than you can cross it. However long you fly, you never get farther than 16.6 billion light-years on that map.',
    'And after 23 and a half years on board, even your messages no longer get home. They set out at the speed of light, but the way back grows faster than that.',
  ],
  /** {day} is the last day on which somebody can write, {two} and {five} how far one has read after two years and after five. */
  mail: [
    'Whoever wants to write to you should do it before {day}. Whatever leaves the Earth later than 353 days after you never catches up with you, not even light.',
    'And you would read those letters slowly. After two years on board you have the ones from the first {two} days, after five years those from the first {five}.',
  ],
  back: [
    'If you want to come home, you have to slow down for as long as you have sped up, and then do the same again. In 20 years on board you get to a star 167 light-years away and back. At home, 338 years have gone by.',
    'In 40 years you could visit the middle of the Milky Way. At home it would be 59,000 years later.',
  ],
  built: [
    'No. Even a perfect engine that turned all of its fuel into light would need 170 times the weight of the ship in fuel for five years, and 30,000 times for ten.',
    'And the thin gas between the stars would hit the bow like the beam of a particle accelerator. By our own estimate, after two years that would be more than a hundred times the power of sunlight.',
  ],
  how: [
    'How far you get follows from Einstein’s formulas, in a universe that grows as the Planck satellite measured it. There are hints that dark energy gets weaker. If so, you would get farther.',
    'The dust is real. Its map was made with two satellites that measured how warm it is. Its colors come from a model that fits such measurements, and are the same everywhere here. In truth, dust is warmer next to hot stars.',
    'The stars are real too, one by one, as far as eyes and small telescopes see them. What shines behind the dust is drawn after a simple model of the Milky Way, and so is how you leave its dust behind.',
    'It is only as bright here as eyes get used to. Really, the end of this film would blind you.',
    'Others have drawn the stars and the Big Bang at such speeds before, for example Space Explorer and the University of Stuttgart. They leave the dust out. An article says in one sentence that it would light up first. We found no picture of that.',
  ],
  from: [
    ['https://math.ucr.edu/home/baez/physics/Relativity/SR/Rocket/rocket.html', 'How far such a rocket gets', 'Physics FAQ'],
    ['https://math.ucr.edu/home/baez/physics/Relativity/SR/Spaceship/spaceship.html', 'What one sees from it', 'Physics FAQ'],
    ['https://arxiv.org/abs/astro-ph/0509268', 'The same while the universe grows', 'Study, 2005'],
    ['https://arxiv.org/pdf/2311.14039', 'Which messages catch up', 'Study, 2023'],
    ['https://oikofuge.com/celestial-view-from-relativistic-starship-4/', 'The article with the sentence', 'The Oikofuge'],
    ['https://github.com/sukwon0709/space-explorer', 'A flight simulator with real stars', 'Space Explorer'],
    ['https://www.vis.uni-stuttgart.de/documentcenter/Projekte-Zusatzmaterialien/WARP/technote.pdf', 'Another one, from a university', 'Stuttgart'],
    ['https://arxiv.org/abs/astro-ph/9710327', 'The map of the dust', 'Study, 1998'],
    ['https://www.aanda.org/articles/aa/full_html/2014/11/aa23195-13/T3.html', 'How cold the dust is', 'Planck, 2014'],
    ['https://ar5iv.arxiv.org/html/1111.3680', 'The soot between the stars', 'Study, 2011'],
    ['https://arxiv.org/abs/1605.01523', 'The light of all galaxies', 'Study, 2016'],
    ['https://openstax.org/books/astronomy/pages/20-6-interstellar-matter-around-the-sun', 'The gas between the stars', 'OpenStax'],
    ['https://arxiv.org/abs/0801.4031', 'When the Sun burns out', 'Study, 2008'],
    ['https://newscenter.lbl.gov/2025/03/19/new-desi-results-strengthen-hints-that-dark-energy-may-evolve/', 'Dark energy may get weaker', 'Berkeley Lab'],
  ],
};

/** What the picture shows, as a sentence and why. {hot}, {slower} and {wide} are numbers that go on. A key like "dust/out" is for one of the ways only. */
export const SAY = {
  start: { line: 'Never stop speeding up.', why: 'The rocket presses you into your seat with just your usual weight.' },
  crowd: { line: 'The stars crowd together ahead.', why: 'You fly into their light as you run into rain.' },
  heat: { line: 'Now you see heat.', why: 'What glows there are old, cool stars that shine in infrared.' },
  soot: { line: 'Rings in all colors, from soot between the stars.', why: 'Starlight warms its flakes, and they give off heat in a few exact colors.' },
  dust: { line: 'The cold dust of the Milky Way glows.', why: 'It is at −253 °C. You fly so fast that you see even that as light.' },
  'dust/out': { line: 'The Milky Way is a ring of glowing dust.', why: 'It is at −253 °C. You fly so fast that you see even that as light.' },
  bang: { line: 'The Big Bang rises.', why: 'Its afterglow fills the whole sky as microwaves. Ahead of you it has turned into light.' },
  sun: { line: 'The Big Bang blinds you like the Sun.', why: 'It looks {hot} °C hot to you. Really it is at −270 °C.' },
  stroll: { line: 'Light is only a stroll faster than you now.', why: 'By {slower} centimeters a second, as seen from home.' },
  small: { line: 'Without a telescope, all of it is a single dot.', why: 'Half of the sky is {wide} now.' },
};

/** The same for the list in the card. */
export const SEE = {
  crowd: ['Stars crowd together', 'You fly into their light as you run into rain, so more of it comes from ahead. After a year, half of all stars are within 39 degrees of straight ahead.'],
  heat: ['Cool stars', 'The Milky Way is full of old, small stars that shine mostly in infrared. Now you see them, all together, as a glow.'],
  soot: ['Rings of soot', 'Flat molecules of carbon drift between the stars, some with fewer than a hundred atoms. Starlight warms them, and they give off infrared light in a few exact colors, around 3.3, 6.2, 7.7, 8.6, 11.3 and 12.7 micrometers. Each of these is a ring here.'],
  dust: ['Cold dust', 'Grains as fine as smoke, at −253 °C. At home it takes a telescope in space to see their glow. This is the real map of it.'],
  bang: ['The Big Bang', 'The whole sky still glows from it, at −270 °C. That is too cold for anything but a radio antenna. After six and a half years, it begins to glow red in the middle of your window.'],
  sun: ['Hotter than the Sun', 'Dot for dot, the Big Bang is as bright now as the face of the Sun, and soon it is far brighter.'],
  stroll: ['Almost as fast as light', 'After seven years, light is only faster than you by the speed of sound. After eight, it is the speed of a car, after nine that of a bicycle, and after ten 65 centimeters a second. But if you measure it on board, light still passes you at full speed.'],
};

/** Where one can go. {city} is where it starts, and {years} when one gets there. */
export const WHERE = {
  up: ['Straight up', 'Whatever is right above {city} at this hour.'],
  heart: ['To the heart of the Milky Way', 'The dust is thickest there. After {years} years you pass the black hole in the middle.'],
  out: ['Straight out of the Milky Way', 'Its disk becomes a glowing ring around the Big Bang.'],
  andromeda: ['To Andromeda', 'The next large galaxy. You pass it after {years} years.'],
};
/** How far one gets, by the keys of SIGHTS. */
export const LIFE = {
  star: 'The nearest star',
  heart: 'Milky Way’s heart',
  wide: 'Out of the Milky Way',
  andromeda: 'Andromeda',
  virgo: 'The Virgo Cluster',
  billion: 'A billion light-years',
  sun: 'The Sun burns out',
  word: 'Your last word home',
  edge: 'As far as it goes',
};
