// What to say about the Sun, the Moon and the planets. The moons of other planets are in moons.js.
import { MOONS } from './moons.js';

export const WORLDS = {
  ...MOONS,
  sun: {
    text: [
      'Our star, an ordinary one, about 4.6 billion years old and halfway through its life. Every second it turns four million tons of itself into light.',
      'You see the latest satellite photo, in ultraviolet light. The dark patches are holes in its atmosphere, where fast wind pours out.',
    ],
    facts: [
      ['Width', '1.39 million km, 109 Earths'],
      ['Weight', '333,000 Earths'],
      ['Surface', '5,500 °C'],
      ['At the center', '15 million °C'],
      ['Turns once in', '25 days at the equator, 35 near the poles'],
    ],
  },
  earth: {
    text: [
      'The only world we know of with life, and with rain, rivers and oceans of water on its surface.',
      'It is wearing yesterday’s real clouds. The lights on the night side are cities.',
    ],
    facts: [
      ['Width', '12,756 km'],
      ['Goes around the Sun in', '365¼ days, at 30 km a second'],
      ['Tilted by', '23.4 degrees, which gives us seasons'],
      ['Moons', 'One'],
    ],
  },
  moon: {
    line: 'Ours, and the only one people have walked on',
    text: [
      'It probably formed when something the size of Mars hit the young Earth. Twelve people have walked on it, between 1969 and 1972. The dark plains are old lava.',
      'It always shows us the same face, and moves away by 3.8 cm a year.',
    ],
    facts: [
      ['Width', '3,475 km, a quarter of Earth'],
      ['Temperature', '120 °C by day, −130 °C at night'],
      ['Goes around Earth in', '27.3 days'],
      ['You would weigh', 'A sixth of what you do here'],
    ],
  },
  mercury: {
    text: ['The smallest planet and the fastest, gray and cratered like the Moon. It has almost no air to hold the heat, so it swings from oven to freezer. There is ice in craters near its poles, where the Sun never shines.'],
    facts: [
      ['Width', '4,879 km, a little more than the Moon'],
      ['Year', '88 days'],
      ['From sunrise to sunrise', '176 days, two of its years'],
      ['Temperature', '430 °C by day, −180 °C at night'],
      ['You would weigh', '38% of what you do here'],
      ['Moons', 'None'],
    ],
  },
  venus: {
    text: ['Almost as big as Earth, and nothing like it. Its thick air traps so much heat that lead would melt, under clouds of sulfuric acid that never part. It turns backwards, so slowly that a day is longer than a year. Craft that landed lasted about two hours at most.'],
    facts: [
      ['Width', '12,104 km, 95% of Earth'],
      ['Year', '225 days'],
      ['Turns once in', '243 days'],
      ['Temperature', '465 °C, day and night'],
      ['Air pressure', '92 times Earth’s'],
      ['Moons', 'None'],
    ],
  },
  mars: {
    text: ['A cold desert, red with rust. Billions of years ago it had rivers and lakes, and the rovers there are looking for signs that something lived in them. It has the tallest volcano known, Olympus Mons, more than twice as high as Everest.'],
    facts: [
      ['Width', '6,792 km, half of Earth'],
      ['Day', '24 hours 37 minutes'],
      ['Year', '687 days'],
      ['Temperature', '−63 °C on average'],
      ['You would weigh', '38% of what you do here'],
    ],
  },
  jupiter: {
    text: ['Heavier than all the other planets together, and nearly all gas. Its stripes are clouds of ammonia, torn along by winds. The Great Red Spot is a storm wider than Earth that has blown for at least 190 years, and is shrinking.'],
    facts: [
      ['Width', '142,984 km, 11 Earths'],
      ['Weight', '318 Earths'],
      ['Day', '9 hours 56 minutes, the shortest of all'],
      ['Year', '11.9 years'],
      ['Temperature', '−110 °C at the cloud tops'],
      ['Moons', '101 known, four of them big'],
    ],
  },
  saturn: {
    text: ['A ball of gas so light that it would float, if there were an ocean big enough. Its rings are chunks of ice, from grains to boulders. They are 280,000 km wide, and in most places only about ten meters thick.'],
    facts: [
      ['Width', '120,536 km, 9 Earths'],
      ['Day', '10 hours 34 minutes'],
      ['Year', '29.5 years'],
      ['Temperature', '−140 °C at the cloud tops'],
      ['Moons', '285 known, more than all other planets have together'],
    ],
  },
  uranus: {
    text: ['It rolls around the Sun on its side, perhaps since something huge ran into it. Each pole has 42 years of light, then 42 years of dark. William Herschel found it in 1781, the first planet that people had not known since ancient times. Only one craft has been there, Voyager 2.'],
    facts: [
      ['Width', '51,118 km, 4 Earths'],
      ['Day', '17 hours 14 minutes'],
      ['Year', '84 years'],
      ['Temperature', '−195 °C, and down to −224 °C'],
      ['Rings', '13, dark and thin'],
    ],
  },
  neptune: {
    text: ['The farthest planet, found in 1846 because its pull made Uranus stray from its path. The winds are the fastest of any planet, up to 2,000 km an hour. Its big moon Triton goes around it backwards, so it was probably captured. Only one craft has been there, Voyager 2.', 'The famous pictures show it deep blue, because they were stretched to bring out its clouds. To your eyes it would be about as pale as Uranus.'],
    facts: [
      ['Width', '49,528 km, 4 Earths'],
      ['Day', '16 hours 6 minutes'],
      ['Year', '165 years'],
      ['Temperature', '−200 °C'],
      ['Moons', '16 known'],
    ],
  },
  pluto: {
    text: ['A dwarf planet smaller than our Moon, with mountains of water ice and a glacier of frozen nitrogen in the shape of a heart. It was found in 1930, and called a planet until 2006. Its biggest moon, Charon, is half as wide as Pluto itself, and the two always show each other the same face. The heart is on the side that faces away.'],
    facts: [
      ['Width', '2,377 km, two thirds of the Moon'],
      ['Day', '6 days 9 hours'],
      ['Year', '248 years'],
      ['Temperature', '−230 °C'],
      ['Moons', 'Five: Charon, Nix, Hydra, Kerberos and Styx'],
    ],
  },
};
