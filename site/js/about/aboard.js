// What there is to say about standing on Apophis while the Earth passes. See ../aboard.js for the sums.
export const ABOARD = {
  text: [
    'On April 13, 2029, the asteroid Apophis passes the Earth closer than the satellites that TV comes from. It is nearly half a kilometer long, and something as large comes this close only once in several thousand years. From its ground, this is what you would see.',
    'It can’t hit us, not then and not for at least a hundred years.',
  ],
  /** Their day may be another one than the official one. */
  clocks: 'By the clocks of {city}, it is closest on {day}, at {hour}.',
  /** {weigh}, {leave} and {more} are numbers. */
  stand: [
    'You would hardly stand there at all. If you weigh 70 kilos at home, you weigh {weigh} here, less than a paper clip. Push yourself off at {leave}, slower than anybody walks, and you never come down again.',
    'When it is closest, the Earth pulls at you {more} times as strongly as the ground under your feet. You wouldn’t feel it, and it couldn’t lift you off. Apophis falls the same way, just as fast as you do.',
  ],
  back: [
    'Apophis turns, so the sky goes around it, once in about 27 hours. But the Earth passes so fast that for some hours it goes the other way through that sky. So it comes up on the right, rolls along the horizon to the left while it grows, stops there, and then follows the stars again.',
    'That is why it stays up for {up} hours, longer than a whole turn of Apophis takes.',
  ],
  moon: 'Apophis flies on and passes the Moon as well, {after} hours after the Earth and at {past}. That is a quarter of the way from us to the Moon, so for some hours it looks four times as wide as at home, and wider than the Earth.',
  changes: 'The pass changes Apophis. The Earth pulls harder at its near end than at its far end, and that twists it. Afterwards it tumbles in a new way, and its year is {year} days long instead of {before}. Here and there some gravel may slide, say researchers who have worked it out, and the ground may tremble a little.',
  how: [
    'The way of Apophis past the Earth is known to within a few kilometers. It comes from NASA.',
    'How it turns meanwhile isn’t known that well. Astronomers worked it out from how its light goes up and down, last in 2026. We took their numbers on to that day and added the pull of the Earth. By their own account that may be off by some 20 degrees. Then the same view is to be had from a place some 60 meters away.',
    'We went through its whole shape for this place: level ground, where the Earth touches the horizon just when it is closest. From other places it passes high above you, or it never comes up while it is near.',
    'That shape comes from its light as well, so it shows the broad lines and no single hill. How the ground leans and bends here follows it. The stones are made up. That there are many, and what color they have, is what one expects from its light, which is like that of the asteroid Itokawa. Nobody has seen the ground yet.',
    'The clouds on the Earth are those of today. No camera could show all of this in one picture: the lights of the cities and the ground at night are much brighter here than next to a sunlit Earth.',
  ],
  from: [
    ['https://ssd.jpl.nasa.gov/horizons/', 'Its way past the Earth', 'NASA, Horizons'],
    ['https://arxiv.org/html/2604.24566v1', 'How it tumbles', 'Study, 2026'],
    ['https://astro.troja.mff.cuni.cz/davok/papers/apophis_Icarus2014.pdf', 'Its shape', 'Study, 2014'],
    ['https://arxiv.org/pdf/2301.13063', 'What the pass does to its ground', 'Study, 2023'],
    ['https://www.esa.int/Space_Safety/Planetary_Defence/RAMSES_ESA_s_mission_to_asteroid_Apophis', 'Ramses, which is to be there', 'ESA'],
    ['https://svs.gsfc.nasa.gov/5651', 'The same pass from outside', 'NASA'],
  ],
};

/** What the picture shows, as a sentence and why. See stagesFor() in ../aboard.js. */
export const SAY = {
  rise: { line: 'The Earth rises over Apophis.', why: 'It will, on April 13, 2029. You see a thin crescent, because the Sun stands right above it.' },
  night: { line: 'What you see is its night side.', why: 'The dots are the lights of cities. The Earth is {wide} times as wide as the full Moon, and it is coming closer.' },
  yours: { line: 'There is {city}, at {clock}.', why: '{seen}' },
  rolls: { line: 'Now it rolls along the horizon.', why: 'It passes so fast that it goes the other way, against the stars.' },
  close: { line: 'Closer than this it won’t come.', why: '{far} away, it is {wide} times as wide as the full Moon. You feel nothing of its pull.' },
  day: { line: 'You have passed it, and see its day side.', why: 'The Sun is behind you now. People down there can’t see you anymore, because it is day.' },
  sinks: { line: 'It sinks halfway into the ground.', why: 'There the Earth stops, turns around once more, and comes back up.' },
  again: { line: 'And up it comes again.', why: 'It is farther away now, and goes with the stars once more. So it stays up for {up} hours in all.' },
  shadows: { line: 'The shadows grow long.', why: 'Behind you, the Sun is about to set.' },
  down: { line: 'The Sun has set for your feet.', why: 'The shadow of the ground climbs up on you. It takes an hour and a half until it gets to your head.' },
  full: { line: 'Now a full Earth lights the ground.', why: 'It gives {moons} times as much light as the full Moon gives us.' },
  moon: { line: 'And then the Moon comes by.', why: 'Apophis passes it as well, so close that it looks four times as wide as at home.' },
};
/** What people in that city see: Apophis by night, high enough and bright enough, or not. */
export const SEEN = {
  eyes: 'Whoever looks up there sees you as a faint star, {high}° above the horizon.',
  dark: 'Where it is really dark, people see you there as a faint star, {high}° above the horizon.',
  binoculars: 'Whoever looks up there with binoculars sees you as a faint star, {high}° above the horizon.',
  day: 'You stand {high}° above its horizon, but it is day there, and nobody can see you.',
  dusk: 'You stand {high}° above its horizon, but it isn’t dark enough there to see you.',
};
/** The same for the list of what happens when: [name, more]. */
export const SEE = {
  rise: ['The Earth rises', 'As a thin crescent, right below the Sun.'],
  night: ['Its night side', 'With the lights of its cities.'],
  yours: ['{city}', 'Then it can be seen best from here.'],
  rolls: ['It rolls along', 'To the left, along the horizon.'],
  close: ['Closest', '{far} from the ground of the Earth.'],
  day: ['Its day side', 'You have passed it.'],
  sinks: ['It sinks in', 'Halfway into the ground, and no deeper.'],
  again: ['It comes up again', 'And goes with the stars once more.'],
  shadows: ['Long shadows', 'The Sun goes down behind you.'],
  down: ['The Sun sets', 'First for your feet, and then for your head.'],
  full: ['A full Earth', 'It lights the ground at night.'],
  moon: ['The Moon', 'Four times as wide as at home.'],
};
