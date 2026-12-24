// Asteroids that pass the Earth, in words: the stories of the great passes, of those that hit, and of the ones that stayed for a while as a
// second moon. For each of the others, what can be told from its numbers. Most of what is said about single ones is from Wikipedia’s articles
// about them and its lists of predicted impacts, as of December 2026, and the numbers are from NASA’s Jet Propulsion Laboratory.
import { asWideAs, wideWords, widthOf } from './rocks.js';
import { LUNAR, STILL, cameFrom } from '../flybys.js';
import { distance, lasting, num, ordinal, plural, upper } from '../words.js';

/** By their number or first name: a line for the picture, and then a paragraph each. {date} is the day of the pass, where the reader is. */
export const STORY = {
  /* ---------- Great passes ---------- */
  99942: [
    'Apophis passes closer than TV satellites on {date}.',
    'It gets as close as 31,600 km above the ground, and for a few hours it is a star that moves. People in Europe, Africa and western Asia will see it with their own eyes, on the evening of a Friday the 13th. Something as large comes so close only about once in 800 years.',
    'The Earth bends its path so much that its year grows from 324 days to 423. Our pull may also change the way it turns. Two craft are to be there: Ramses, from Europe, and OSIRIS-APEX, from NASA.',
    'It won’t hit us, and nobody has to worry about it for at least 100 years.',
  ],
  '2024 YR4': [
    '2024 YR4 misses us on {date}, and then the Moon.',
    'For a few weeks in early 2025, there seemed to be a chance of up to 3.1% that it would hit the Earth on this very day, more than for any other before it. Every night at the telescope made its path more exact, until that danger was gone.',
    'Then it looked as if it could hit the Moon instead. In February 2026, the Webb telescope measured it once more: it will miss the Moon as well, by about 21,000 km.',
  ],
  137108: [
    'A rock about a kilometer wide passes on {date}.',
    'It is between 800 meters and 1.8 km wide. Binoculars will show it as a faint star that moves against the others.',
    'When it was new, in 1999, its path was not well known yet, and for a while there was a chance of 1 in 10 million that it would hit us in 2039. That is long gone.',
  ],
  153814: [
    'A huge rock passes closer than the Moon on {date}.',
    'It comes to within two thirds of the way to the Moon, and binoculars will show it moving among the stars. It is about 930 meters wide.',
    'It was found in November 2001, so people have more than 26 years to get ready for it.',
  ],
  '2026 JH2': [
    '2026 JH2 was found eight days before it passed.',
    'It came to within a quarter of the way to the Moon. It is 15 to 35 meters wide, about as large as the one that blew up over Chelyabinsk in Russia in 2013, and turns around once in 21 minutes. For one evening, a small telescope in a garden was enough to see it.',
  ],
  '2025 UC11': [
    '2025 UC11 came lower than the Space Station, and got away.',
    'It flew only about 230 km above the South Pacific, not far from the spot in the sea that is farthest from any land, and on into space. No other has ever been followed so close that didn’t come down.',
    'It is less than a meter wide, so in the air it would only have made a bright shooting star. It was found seven hours before.',
  ],
  '2024 MK': [
    '2024 MK was found only 13 days before it passed us.',
    'It is about 150 meters wide, a little more than the Great Pyramid is high, and came to within three quarters of the way to the Moon.',
  ],
  '2023 BU': [
    '2023 BU came ten times closer than TV satellites.',
    'It flew only 3,600 km above the southern tip of South America. It is no more than 3 to 8 meters wide, and would have burned up in the air.',
    'Gennadiy Borisov had found it six days before, the same amateur astronomer who found the first comet that came from another star. The Earth bent its path so much that its year grew from 359 days to 425.',
  ],
  '2020 VT4': [
    'Nobody knew about 2020 VT4 until 15 hours after it had passed.',
    'It flew about 370 km above the South Pacific, lower than the Space Station, and was only found on its way out. It is 5 to 10 meters wide.',
    'The Earth threw it onto another path. Its year was 550 days long before, and has been 316 days since.',
  ],
  '2019 OK': [
    '2019 OK was large, and found only a day before it passed.',
    'It came almost straight at us, so for days it hardly moved against the stars, and it was close to the full Moon, which dazzles the telescopes. A small observatory in Brazil found it the day before. It passed at a fifth of the distance to the Moon, nearly 25 km a second fast.',
    'It is 57 to 130 meters wide.',
  ],
  367943: [
    'Duende came closer than TV satellites on {date}.',
    'It had been found a year before, so everybody could get ready. It crossed the sky of Indonesia as a faint star, for those who had binoculars. It is a long rock of about 20 by 40 meters. The Earth bent its path so much that its year went from 368 days to 317.',
    'Just 16 hours earlier, another one that nobody had seen coming had blown up over Chelyabinsk in Russia, and broken thousands of windows. It came from somewhere else. That both came on one day was chance.',
  ],
  308635: [
    'A rock 360 meters wide came by closer than the Moon in 2011.',
    'It had been known for almost six years by then. Large dishes sent radar waves to it and made pictures from the echoes: a dark ball, nearly round.',
    'In November 2075 it comes back, even closer: at about 237,000 km.',
  ],

  /* ---------- Those that hit ---------- */
  '2008 TC3': [
    '2008 TC3 was the first that anybody saw before it hit.',
    'It was found at night in Arizona, and by the next morning its end had been worked out: 20 hours after the first look, it would burn up over the desert in the north of Sudan. It did, right on time.',
    'It had been about 4 meters wide. Near a lonely railway stop called Station Six, people from the University of Khartoum walked side by side across the sand, and picked up some 600 pieces, 10.5 kg in all.',
  ],
  '2014 AA': [
    '2014 AA was the first find of 2014, and gone a day later.',
    'It was found in Arizona on New Year’s Day, and seen for 70 minutes. Some 21 hours later it burned up over the middle of the Atlantic, where nobody saw it. Only the stations that listen for nuclear tests heard it, as far away as Bolivia. It had been 2 to 4 meters wide.',
  ],
  '2018 LA': [
    '2018 LA was a piece of Vesta, and it fell on Botswana.',
    'It was found eight hours before. Three weeks later, a first piece of it turned up in the bush, near a watering hole called Motopi Pan, and about 23 more after that. They are of the same stuff as Vesta, one of the largest asteroids. Something must have knocked it off there some 23 million years ago.',
  ],
  '2019 MO': [
    'Only afterward did people notice what 2019 MO had been.',
    'A telescope on Mauna Loa in Hawaii saw it four times within half an hour, too little to tell where it was going. Hours later, a weather satellite saw a flash over the sea south of Puerto Rico, as strong as several thousand tons of TNT. The two belonged together.',
    'It had been a few meters wide.',
  ],
  '2022 EB5': [
    '2022 EB5 was found two hours before it burned up.',
    'Krisztián Sárneczky found it in Hungary, and the same evening it came down near Jan Mayen, an island in the far north, 18 km a second fast. It was about 2 meters wide, and set free as much energy as some 4,000 tons of TNT, high up in the air.',
  ],
  '2022 WJ1': [
    '2022 WJ1 lit up the night near Toronto.',
    'It was found three and a half hours before. People as far away as Maryland and New York saw it flash in the middle of the night. It had been less than a meter wide, and most of what was left of it fell into Lake Ontario.',
  ],
  '2023 CX1': [
    'An art student found the first piece of 2023 CX1.',
    'It came down over the north of France, just when and where that had been worked out almost seven hours before. It had been about a meter wide. The first piece, a stone of 95 grams, was picked up by an art student in the village of Saint-Pierre-le-Viger.',
    'Krisztián Sárneczky in Hungary had found it, after 2022 EB5 the year before.',
  ],
  '2024 BX1': [
    '2024 BX1 turned once in 2.6 seconds, and fell near Berlin.',
    'It was no larger than a beach ball, and yet Krisztián Sárneczky found it, less than three hours before it came down. Two of the others were also found by this one observer in Hungary.',
    'About 200 pieces were picked up in the fields west of Berlin, 1.8 kg in all. They are of a rare kind called aubrite, pale inside like ordinary stones.',
  ],
  '2024 RW1': [
    'The flash of 2024 RW1 shone through the clouds of a typhoon.',
    'Typhoon Yagi lay over the Philippines when it came down near Luzon in the middle of the night, 11 hours after it was found. It was so bright that people saw it even so. It had been 1 to 2.5 meters wide.',
  ],
  '2024 UQ': [
    'Nobody noticed in time where 2024 UQ was going.',
    'A telescope in Hawaii had seen it, but by the time somebody noticed that it moved, it had burned up over the Pacific, far off the coast of California. A weather satellite saw the flash. It had been about a meter wide.',
  ],
  '2024 XA1': [
    '2024 XA1 crossed the sky of Siberia on a winter night.',
    'It was found in Arizona and announced in time, so people in Yakutia knew when to look up: at a quarter past one at night, in the cold. Many saw it. It had been about a meter wide. If pieces of it came down, they lie somewhere in the forest.',
  ],
  '2026 RW1': [
    '2026 RW1 burned up over the sea between Bali and Australia.',
    'It was found in Arizona some seven hours before. It had been about 80 cm wide, and nothing was damaged.',
  ],

  /* ---------- Second moons ---------- */
  '2006 RH120': [
    'For a year, the Earth had a second moon: 2006 RH120.',
    'It is only 2 to 3 meters wide. From July 2006 to July 2007 it went around the Earth four times, about three months for each round, most of the time farther out than the Moon. It was the first rock that people saw the Earth catch.',
    'Then it went back to its path around the Sun. In 2028 it comes near us again.',
  ],
  '2020 CD3': [
    '2020 CD3 went around us for years before anybody noticed.',
    'It is 1 to 2 meters wide, no larger than a small car. The Earth caught it in 2016 or 2017, and it went around and around on loops that never closed. In April 2019 it came to within 13,100 km of the middle of the Earth, and nobody saw it. It was found in February 2020, just as it was about to leave. In May it was gone.',
  ],
  '2024 PT5': [
    '2024 PT5 was called a second moon, but never went around us.',
    'The Earth held it for not quite two months, from September 29 to November 25, 2024. It only came by on a bend like a horseshoe, and left again. It is about 11 meters wide, and probably a piece of our own Moon, which something knocked off long ago.',
  ],
  '2026 QQ8': [
    'In 2026 the Earth had a second moon, only 1.4 meters wide.',
    'It is about as wide as a car is high. The Earth held it from about April until December 7, 2026. Krisztián Sárneczky found it in August, when it was closest. Since then it has been on its way back to a path of its own around the Sun.',
  ],
};

/** How wide they are, in km: one number, or two if nobody knows better. */
const WIDE = {
  137108: [0.8, 1.8],
  153814: [0.93],
  308635: [0.36],
  '2024 MK': [0.15],
  '2026 JH2': [0.015, 0.035],
  '2025 UC11': [0.0004, 0.0009],
  '2023 BU': [0.003, 0.008],
  '2020 VT4': [0.005, 0.01],
  '2019 OK': [0.057, 0.13],
  '2008 TC3': [0.004],
  '2014 AA': [0.002, 0.004],
  '2018 LA': [0.002, 0.005],
  '2019 MO': [0.004, 0.009],
  '2022 EB5': [0.0014, 0.0032],
  '2022 WJ1': [0.0004, 0.0009],
  '2023 CX1': [0.0008, 0.0017],
  '2024 BX1': [0.00044],
  '2024 RW1': [0.001, 0.0025],
  '2024 UQ': [0.001],
  '2024 XA1': [0.001],
  '2026 RW1': [0.0008],
  '2006 RH120': [0.002, 0.003],
  '2020 CD3': [0.001, 0.002],
  '2024 PT5': [0.011],
  '2026 QQ8': [0.0014],
};
/** The smallest and the largest that it can be, in km, and whether that is measured or only a guess from how bright it is. */
export function sizeOf({ des, number, first, h, wide }) {
  const [from, to = from] = WIDE[des] ?? [];
  if (from) return { from, to, guess: false };
  const size = widthOf({ number, first, wide, H: h ?? null }, null, 'near');
  return size && { from: size.from, to: size.to, guess: !size.is };
}
/** "2.5 to 6.6 meters" */
export const sizeWords = size => wideWords(size.from === size.to ? { is: size.from } : size);

/** Those that hit: where they were seen to come down, in how many hours after somebody had found them, and which way to say it on the picture. */
export const FELL = {
  '2008 TC3': ['the north of Sudan', 20.1],
  '2014 AA': ['the Atlantic', 21],
  '2018 LA': ['Botswana', 8.4],
  '2019 MO': ['the Caribbean Sea', 11.6],
  '2022 EB5': ['the sea near Jan Mayen', 2],
  '2022 WJ1': ['Lake Ontario', 3.6],
  '2023 CX1': ['the north of France', 6.7],
  '2024 BX1': ['the west of Berlin', 2.7],
  '2024 RW1': ['the sea near Luzon', 10.9],
  '2024 UQ': ['the Pacific', 1.8],
  '2024 XA1': ['Yakutia', 10.3],
  '2026 RW1': ['the Indian Ocean', 7.4],
};

/* ---------- Any of them ---------- */

const HALVES = 'ABCDEFGHJKLMNOPQRSTUVWXY',
  ORDER = 'ABCDEFGHJKLMNOPQRSTUVWXYZ',
  MONTHS = 'January February March April May June July August September October November December'.split(' ');
/**
 * Every new one gets a code first. "2026 XN5" is the 138th find of the first half of December 2026: each half of a month has a letter, the
 * finds go from A to Z without I, and the number says how often the letters have been used up. Null if it isn’t one of these.
 */
export function readCode(code) {
  const [, year, half, letter, times] = /^(\d{4}) ([A-HJ-Y])([A-HJ-Z])(\d*)$/.exec(code) ?? [];
  if (!year) return null;
  const at = HALVES.indexOf(half);
  return { nth: ORDER.indexOf(letter) + 1 + 25 * (+times || 0), half: at % 2 ? 'second' : 'first', month: MONTHS[at >> 1], year: +year };
}
/** "the 138th find in the first half of December 2026" */
export function codeWords(code) {
  const c = readCode(code);
  return c && `the ${c.nth === 1 ? 'first' : ordinal(c.nth)} find in the ${c.half} half of ${c.month} ${c.year}`;
}

/** How far away that is, next to something one knows. */
export const closeness = km =>
  km < STILL ? 'closer than TV satellites' : Math.abs(km / LUNAR - 1) < 0.1 ? 'about as far away as the Moon' : `at ${moons(km)} the distance to the Moon`;
const SHARES = [
  [1 / 10, 'a tenth of'],
  [1 / 5, 'a fifth of'],
  [1 / 4, 'a quarter of'],
  [1 / 3, 'a third of'],
  [2 / 5, 'two fifths of'],
  [1 / 2, 'half'],
  [3 / 5, 'three fifths of'],
  [2 / 3, 'two thirds of'],
  [3 / 4, 'three quarters of'],
  [4 / 5, 'four fifths of'],
];
/** "0.17 times", "a third of", "1.4 times", "8 times" */
export function moons(km) {
  const x = km / LUNAR,
    [, words] = SHARES.find(([share]) => Math.abs(x / share - 1) < 0.05) ?? [];
  return words ?? `${x < 0.1 ? x.toFixed(2) : x < 9.95 ? +x.toFixed(1) : Math.round(x)} times`;
}
const DAY = 864e5;
/** How long before or after its pass it was first seen. `today` is the day of the pass in Greenwich, as is `seen`. */
function firstSeen(pass) {
  const { at, seen, first } = pass;
  if (!seen) {
    const code = readCode(first);
    return code ? `It has been known since ${code.year}.` : '';
  }
  const days = Math.round((Date.parse(new Date(at).toISOString().slice(0, 10)) - Date.parse(seen)) / DAY),
    many = n => (n === 1 ? 'a day' : plural(n, 'day'));
  if (days > 400) return `It was first seen in ${seen.slice(0, 4)}.`;
  if (days > 0) return `It was first seen ${many(days)} before its pass.`;
  if (days === 0) return 'It was first seen on the very day of its pass.';
  return `It was first seen ${many(-days)} after it had passed.${cameFrom(pass) < 60 ? ' It came from the direction of the Sun, where no telescope can look.' : cameFrom(pass) < 90 ? ' It came out of the daytime sky, where no telescope can look.' : ''}`;
}
/** The paragraphs about one that has no story. `now` is the time by the real clock. */
export function tell(pass, now) {
  const { at, km, v, least, most, vague, moon } = pass,
    size = sizeOf(pass),
    past = at < now,
    sure = !(vague > 6) && most < km * 1.3;
  return [
    `${size ? `${upper(asWideAs(Math.sqrt(size.from * size.to)).replace(/^as wide as/, 'about as wide as'))}, this rock ` : 'This rock '}${past ? 'passed' : 'will pass'} ${closeness(km)}. ${firstSeen(pass)}`,
    !sure &&
      `It was only seen for a short while, so its path is not well known. ${vague > 6 ? `It may pass up to ${lasting(vague * 3600)} earlier or later` : 'It will pass about then'}${most > km * 1.3 ? `, and it may be as far away as ${distance(most)}` : ''}. It won’t come closer than ${distance(least)}.`,
    v < 3 && 'It is one of the slowest there are. Rocks as slow as that go around the Sun on a path much like our own, so they need a long time to get past us.',
    moon && moon.km < 1.5e5 && `On its way it also ${past ? 'came' : 'comes'} within ${num(Math.round(moon.km / 100) * 100)} km of the Moon.`,
  ].filter(Boolean);
}
/** A line for the picture. `date` is the day of its pass. */
export const sayOf = (pass, date, past) => {
  const story = STORY[pass.des]?.[0];
  return story ? story.replace('{date}', date) : `${pass.name || pass.first} ${past ? 'passed' : 'passes'} ${closeness(pass.km)} on ${date}.`;
};
