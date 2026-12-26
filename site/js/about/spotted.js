// What the page about those who could have found us says. The numbers come from ../spotted.js and from the list of stars.
/**
 * What the picture says at each stage of the film: a line, and what stands below it. A name after them is for another case and takes the place of what it says differently: `low` where the spot doesn't come up over the city, `faint` if nobody
 * there would see the Sun by eye, `since` if the light of a crossing has been there already, `always` if that has been so for longer than one can say, and `ever` if it goes on for longer than that.
 */
export const SAY = {
  midnight: { line: 'Midnight over {city}.', why: 'Who out there could know that there is an Earth?', low: { line: 'The sky on the side away from the Sun.', why: 'Over {city}, that stays too low to be seen tonight.' } },
  ring: { line: 'Opposite to the Sun is a spot as wide as the full Moon.', why: 'There is nothing special to see in it. But it is a special place.' },
  inside: { line: 'From inside it, the Earth stands right in front of the Sun.', why: 'That is where the shadow of the Earth points.' },
  dims: { line: 'Whoever lives there can see the Sun get a tiny bit dimmer.', why: 'Most planets of other stars have been found in just that way.' },
  moves: { line: 'In a year, the spot goes once around the sky.', why: 'Every star that it comes by has a day on which it can find us.' },
  round: { line: 'Once around, and it has come by {n} stars of this map.', why: 'That is about 1 in {share}.' },
  disc: { line: 'From outside, all of them lie in one thin disc.', why: 'The Earth goes around the Sun in the middle of it.' },
  groove: { line: 'The light of those days lies in it like a record’s groove.', why: 'Each turn is one year, and one light-year wide.' },
  sweeps: { line: 'It never stops going out, and comes by each star once a year.', why: 'They light up when the Earth crosses the Sun for them.' },
  few: { line: 'For all other stars, the Earth never gets in front of the Sun.', why: 'Whoever lives there would have to find us in another way.' },
  star: { line: '{star}, {ly} light-years away.', why: '' },
  faint: { line: 'From there, the Sun is only one of many stars.', why: 'And whatever planets it has are lost in its light.', faint: { line: 'From there, the Sun is too faint for eyes like ours.' } },
  dot: { line: 'And that dot in front of the Sun is the Earth.', why: 'Magnified {much} times. This light left us on {date}.' },
  dimmer: { line: 'It takes away 1 part in {part} of the sunlight.', why: 'Telescopes like ours can just about measure that.' },
  first: {
    line: 'The first light that shows it gets there around {from}.',
    why: 'From then on they could find us, until about {to}.',
    ever: { why: 'From then on they could find us, for longer than anybody can say.' },
    since: { line: 'They could have found us there since about {from}.', why: 'And it goes on until about {to}.', always: { line: 'They could have found us there for thousands of years.' }, ever: { why: 'And it goes on for longer than anybody can say.' } },
  },
  // Once somebody has turned the picture away from the star
  astray: {
    never: { line: 'From here, the Earth never gets in front of the Sun.', why: 'Whoever lives here can’t find us in this way.' },
    other: { line: 'From here, the Earth crosses the Sun as well.', why: 'But on another day than for {star}.' },
  },
};
/** The stars that the film tells about, by the end of their address. `why` is what stands below their name and their day in the film, and `more` what the card says about them. */
export const TOLD = {
  wasat: {
    why: 'Eyes can find it without any help. In 1930, Pluto was found right next to it.',
    more: 'You can see it without a telescope, in the Twins. In 1930, Clyde Tombaugh found Pluto right next to it. Planets never stray far from this strip, so that is where one had to look for a new one.',
  },
  'asellus-australis': {
    why: 'A giant, almost twelve times as wide as the Sun.',
    more: 'You can see it without a telescope, in the Crab. It has swollen up to almost twelve times the width of the Sun, and any planets that were close to it are gone.',
  },
  'wolf-359': {
    why: 'Of all of them, this one is closest: only {ly} light-years away.',
    more: 'A small red star, too faint for the eye, although only Alpha Centauri and Barnard’s Star are closer to us. Of all that can see the Earth cross, it is the closest one.',
  },
  'k2-240': {
    why: 'It has planets, and from there Mercury and Mars cross as well.',
    more: 'It has two planets that we know because they cross it for us. And for them, not only the Earth crosses the Sun but Mercury and Mars as well. From no place in space can one see more than three of our planets do that.',
  },
  ainalrami: {
    why: 'The light that gets there now left us around {left}.',
    more: 'A giant in the Archer that you can see without a telescope. It is so far away that whoever looks at us from there now sees the Earth of {left}.',
  },
  'van-maanens-star': {
    why: 'What is left of a star, with the dust of broken planets on it.',
    more: 'A star that has burnt out, hardly larger than the Earth. In 1917, Walter Adams took a picture of its light that shows iron and calcium on it. It took almost a hundred years until somebody noticed what that means: planets or asteroids have broken up there and fallen onto it.',
  },
  'teegardens-star': {
    why: 'Two of its planets are as heavy as the Earth. It can’t see us yet.',
    here: 'Two of its planets may be warm enough for water.',
    more: 'A small, calm and very old red star with three known planets. Two of them are about as heavy as the Earth and may be warm enough for liquid water. It gets into the strip just now, so its first look at us is still to come.',
  },
};
/** What the four parts of the film are called: a name, and what there is to see in it. `low` stands in for the first one where the spot doesn't come up over the city. */
export const PARTS = { spot: ['Over {city}', 'at midnight'], low: ['The spot', 'opposite to the Sun'], year: ['A year of it', 'once around the sky'], disc: ['From outside', 'in one thin disc'], there: ['From a star', '{star}'] };
export const SPOTTED = {
  text: [
    'Most planets of other stars were found because they pass in front of their star and take away a little of its light. The Earth does the same, for everybody who is in line with it and the Sun.',
    'Seen from here, those are in a spot right opposite to the Sun. In a year it goes once around the sky and comes by {n} of the {all} stars on this map. For each of them, there is one day in the year on which it could find us.',
  ],
  there: 'So this is what the Sun looks like from {star} on that day, if one could look closely enough. In truth it is a dot of light, and all there is to notice is that it gets dimmer by 1 part in {part} for {hours} hours.',
  days: 'What the spot comes by next. Choose a star, and you see the Sun from there.',
  own: 'On your birthday, {day}, the spot is closest to {star}.',
  light: {
    head: 'Why not everybody sees us at once',
    text: [
      'What they see out there is never the Earth of today. Its light is on its way for as many years as the star is light-years away, and the star moves on in the meantime. So one has to aim at where it is going to be.',
      'For Teegarden’s Star that matters a lot. Seen from the Earth, it gets into the strip in 2044, and that is the year you find in most articles. But we see it where it was 12.5 years ago, and our light needs 12.5 years to get there. So the first light that shows them the Earth in front of the Sun left us around 2017, and gets there around 2030.',
    ],
  },
  others: {
    head: 'Others have been there, or will be',
    text: [
      'Stars move, and the path of the Earth tilts a little, by 47 seconds of arc in a century. So the strip changes. Regulus, the heart of the Lion, was in it until about 1700 BC, and Ross 128, eleven light-years away and with a planet of its own, until about 1100.',
      'TRAPPIST-1, with its seven planets about as large as the Earth, gets there around the year 3500.',
    ],
  },
  life: {
    head: 'What they would find out',
    text: [
      'On such a day, a little sunlight goes through the air of the Earth on its way to them. That light says what the air is made of. For about two billion years, there has been oxygen together with methane in it, and that is hard to explain without life.',
      'It works the other way around, too. In West Virginia, a radio telescope has listened to 20 stars in the middle of this strip, because somebody there might have found us and be calling. It didn’t hear anything.',
      'And from 2014 to 2018, NASA’s Kepler looked along this strip, because after two of its wheels had failed, that was the only way to hold it steady against the push of the sunlight. So it found planets of stars from which ours can be found just as well.',
    ],
  },
  how: {
    head: 'How right is this?',
    text: [
      'The spot is as wide as the Sun looks from the Earth, which is about half a degree. The days are good to a few minutes, and for near stars the years are good to a few. For stars hundreds of light-years away, whose distance nobody knows that well, they may be off by decades.',
      'The list by Kaltenegger and Faherty from 2021 has 2,034 stars within 326 light-years for a time of 10,000 years, most of them too faint for this map. It leaves the path of the Earth as it lies today and doesn’t ask how long light takes. Without both, the numbers on this page come out the same as theirs to within a few years.',
      'The disc has no edge. It is only drawn up to 100 light-years, and its light has been going out for as long as there has been an Earth. Nobody could see it from the side, because light that goes past you doesn’t get into your eyes.',
    ],
  },
  /** Where else to go from here. */
  more: [
    ['planets', 'The planets of other stars', 'Three of four were found because they cross their star.'],
    ['born', 'The star of your birthday', 'Its light left when you were born.'],
    ['never-stop', 'Go there yourself', 'In a ship that never stops speeding up.'],
  ],
  from: [
    ['https://www.nature.com/articles/s41586-021-03596-y', 'Stars that can see us', 'Nature, 2021'],
    ['https://arxiv.org/abs/1906.07196', 'Teegarden’s Star', 'Zechmeister et al., 2019'],
    ['https://arxiv.org/abs/1709.02211', 'Which planets, from where', 'Wells et al., 2018'],
    ['https://github.com/liberfa/erfa', 'How our path tilts', 'Vondrák et al., 2011'],
    ['https://arxiv.org/abs/1912.11149', 'What our air has shown', 'Kaltenegger et al., 2020'],
    ['https://arxiv.org/abs/2002.06162', 'The search for a call', 'Sheikh et al., 2020'],
    ['https://www.jpl.nasa.gov/news/overlooked-treasure-the-first-evidence-of-exoplanets/', 'Van Maanen’s Star', 'NASA/JPL'],
  ],
};
