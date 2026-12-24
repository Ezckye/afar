// Asteroids in words: what kinds there are, the stories of the best known, and for each of the others what can be told from its numbers.
// Most of what is said about single ones is from Wikipedia’s articles about them, NASA, ESA and the Planetary Society, December 2026.
import { wideFrom, yearsOf } from '../rocks.js';
import { DEG } from '../math.js';
import { lasting, num, plural, upper } from '../words.js';

/* ---------- Names ---------- */

/** The list is written with the letters of an old typewriter. These have others. */
const SPELLED = {
  Besixdouze: 'Bésixdouze',
  Steins: 'Šteins',
  "G!kun||'homdima": 'Gǃkúnǁʼhòmdímà',
  '|=Kagara': 'ǂKá̦gára',
  'Ka`epaoka`awela': 'Kaʻepaokaʻāwela',
  "'Aylo'chaxnim": 'ꞌAylóꞌchaxnim',
};
/** The name of an asteroid as it is written. For one of them, the list had the name of its moon for a while. */
export const spelled = (name, number) => (number === 152830 ? 'Dinkinesh' : (SPELLED[name] ?? name.replace(/`/g, 'ʻ')));

/** Names that were given so lately that our list may not have them, and first names of some that have none. */
export const LATELY = { 98943: 'Torifune', 614689: '2020 XL5', 706765: '2010 TK7' };
/** Those whose names stand on the picture, by number. */
export const ON_PICTURE = [
  1, 2, 4, 10, 16, 433, 99942, 101955, 162173, 588, 617, 624, 153, 944, 2060, 10199, 20461, 90377, 136199, 136108, 136472, 50000, 134340, 486958,
];

/* ---------- The kinds ---------- */

/** What each kind is called, in a line, at length, and on the picture. `members` are some that have a story. */
export const KIND = {
  belt: {
    name: 'The asteroid belt',
    short: 'Between Mars and Jupiter.',
    text: [
      'Nearly all asteroids go around the Sun between Mars and Jupiter. They are what is left of the stuff that planets were made of. Jupiter pulled it about so much that it never became one, and threw nearly all of it out long ago.',
      'What is left is not much. All of it together weighs about 3% of what the Moon does, and two fifths of that is Ceres.',
      'It looks crowded because every dot is drawn about a million times too large. Really they are nearly a million km apart. Pioneer 10 was the first craft to go through, in 1972, and none has ever hit one by accident.',
    ],
    say: 'The belt weighs about 3% of what the Moon does.',
    members: [1, 4, 2, 10, 3, 16, 216, 90, 130, 24],
  },
  near: {
    name: 'Near-Earth asteroids',
    short: 'Their paths come close to ours.',
    text: [
      'These come closer to the Sun than 1.3 times as far as the Earth is. Most of them used to be in the belt, until the pull of Jupiter changed their paths.',
    ],
    say: 'These come close to the path of the Earth, or cross it.',
    members: [99942, 101955, '1950 DA', 65803, 469219, 433, 367943, 3200, 1566, 3753, 163693],
  },
  hilda: {
    name: 'Hildas',
    short: 'Three rounds for two of Jupiter’s.',
    text: [
      'The Hildas go around the Sun three times while Jupiter goes around twice. Whenever one of them is farthest out, Jupiter is somewhere else, and so it never gets too close.',
      'Together they make a triangle, which turns with Jupiter, although each of them goes its own way. Turn along with Jupiter to see it stand still.',
      'They are as dark as the hearts of comets, and named after the first one that was found, in 1875.',
    ],
    say: 'Together they make a triangle that turns with Jupiter.',
    members: [153],
  },
  ahead: {
    name: 'Trojans',
    short: 'On Jupiter’s own path, before and behind it.',
    text: [
      'There are two places on Jupiter’s own path, a sixth of a round before it and a sixth behind it, where the pull of Jupiter and the pull of the Sun keep things in place. Two crowds of asteroids go along with it there.',
      'They are named after the heroes of the Trojan War, with the Greeks before Jupiter and the Trojans behind it. Only Hektor and Patroclus are in the wrong camp, because they got their names before anyone had thought of that.',
      'Nobody has seen any of them up close yet. The craft Lucy will get to the first, Eurybates, in August 2027, and then to four more places.',
    ],
    say: 'Two crowds share Jupiter’s path, and never meet it.',
    members: [588, 624, 617, 3548],
  },
  between: {
    name: 'Among the giant planets',
    short: 'On paths that will not last.',
    text: [
      'Most of these are called centaurs, after the creatures that were half man and half horse, because they are half asteroid and half comet. They came in from beyond Neptune, and some have begun to give off gas.',
      'They can’t stay. The giant planets pull at them, and within a few million years they are thrown out, hit something, or come in to the Sun as comets.',
    ],
    say: 'In a few million years, all of these will be gone from here.',
    members: [2060, 10199, 944, 20461],
  },
  beyond: {
    name: 'Beyond Neptune',
    short: 'Dark worlds of ice. Pluto is one of them.',
    text: [
      'Out here, everything is made of ice and rock, and very cold. Most of what we know of is in the Kuiper belt, from 30 to about 55 times as far from the Sun as the Earth. Pluto was found there in 1930, and for a long time it seemed to be alone. The next one was found in 1992.',
      'We only see the largest and the nearest of them. Some go so far out that one round takes thousands of years.',
    ],
    say: 'Out here, one round takes centuries.',
    members: [134340, 136199, 136108, 136472, 50000, 90377, 90482, 15760, 486958],
  },
};
/** More about those near the Earth, with how many are on the list of those to be watched. */
export const watched = risks =>
  `${num(risks)} of them are watched more closely than the others, because they are at least about 140 meters wide, and their paths come within 7.5 million km of ours. But NASA knows of none as large as that with a real chance of hitting us in the next 100 years.`;

/** Rings that are nearly empty, once all paths are drawn round: how far from the Sun, and rounds for each of Jupiter’s, also in fewer words. */
export const GAPS = [
  [2.502, '3 rounds for 1', '3 for 1'],
  [2.825, '5 rounds for 2', '5 for 2'],
  [2.958, '7 rounds for 3', '7 for 3'],
  [3.279, '2 rounds for 1', '2 for 1'],
];
export const ROUND =
  'Each dark ring is where something would go around in step with Jupiter, such as three times for each of its rounds. It would be pulled at the same places every time, until its path became so long that it met Mars or the Earth. Daniel Kirkwood found the gaps in 1866. The planets are not drawn at their places here.';
export const TURNING = 'Jupiter stands still now, and everything else moves the way it would see it.';
/** The same in one line, for the picture. */
export const ROUND_SAYS = 'In every dark ring, asteroids would go around in step with Jupiter.',
  TURNING_SAYS = 'Jupiter stands still. So do the crowds that go along with it.';

/* ---------- How they were found ---------- */

/** From which year on to say it, while the years go by. */
export const MOMENTS = [
  [1801, 'Giuseppe Piazzi finds the first on New Year’s Day.'],
  [1808, 'For 38 years, nobody finds a fifth.'],
  [1845.9, 'A retired postmaster finds the next.'],
  [1847, 'From now on, there are new ones nearly every year.'],
  [1868.5, 'Many are looking now, star by star.'],
  [1891.9, 'Max Wolf finds them on photographs.'],
  [1906.1, 'Some go along with Jupiter.'],
  [1932.3, 'Some cross the path of the Earth.'],
  [1945, 'In 1945, nobody finds any.'],
  [1946, 'Telescopes and photographs get better.'],
  [1977.8, 'Chiron, out beyond Saturn.'],
  [1990, 'From here on, everything moves.'],
  [1992.66, 'The first one beyond Neptune since Pluto.'],
  [1994, 'New ones light up where it is midnight on Earth.'],
  [1998.2, 'Robots look for them now, night after night.'],
  [2001.5, 'LINEAR, in New Mexico, finds most of them.'],
  [2005, 'Then the Catalina Sky Survey, in Arizona.'],
  [2008, 'The far side of the Sun is out of sight, so none light up there.'],
  [2010.05, 'A telescope in space looks sideways, past the Sun.'],
  [2011.1, 'Pan-STARRS joins in, on a volcano in Hawaii.'],
  [2016.2, 'All the large ones near the belt are long known.'],
  [2019, 'What is new now is mostly small, or far away.'],
  [2025.3, 'The Rubin Observatory opens its eye, in Chile.'],
];
export const momentAt = year => MOMENTS.findLast(([from]) => from <= year)?.[1] ?? '';

/* ---------- The best known ---------- */

/**
 * By number, or by first name for those that have none yet: a line for lists, what to say at length, and what to say on the picture. Whoever is
 * not here gets words made from its numbers.
 */
export const NOTABLE = {
  1: [
    'The first that was found, and the largest.',
    'Giuseppe Piazzi found Ceres in Palermo on New Year’s Day of 1801. For half a century it was counted as a planet, and since 2006 it is a dwarf planet. It is 939 km across, about a quarter as wide as the Moon, and holds two fifths of all that there is in the belt.',
    'The craft Dawn went around it from 2015 to 2018, and saw shining white spots in one of its craters. They are salt, left behind by salty water that came up from below.',
  ],
  2: [
    'The metal palladium is named after it.',
    'Pallas was the second to be found, in March 1802, by the doctor and astronomer Heinrich Olbers. The metal palladium, found soon after, is named after it.',
    'Its path is tilted by 35 degrees, so it crosses the belt twice in each round and is far above or below it the rest of the time. That makes its collisions hard ones, and its face is so full of craters that astronomers called it the golf ball asteroid.',
  ],
  3: [
    'The third, found in 1804.',
    'Karl Harding found Juno on September 1, 1804. It is about 254 km across. Many of the ordinary stony meteorites that fall on Earth may once have been a part of it.',
  ],
  4: [
    'The brightest. Some of our meteorites are pieces of it.',
    'Vesta is the brightest of all asteroids. When it is closest, you can just make it out on a dark night without a telescope.',
    'Something once hit it so hard that the crater is nearly as wide as Vesta itself, with a mountain in the middle that rises about 22 km. Pieces of Vesta have come down on Earth: about one in 16 of all meteorites is from there.',
  ],
  5: [
    'Found after 38 years without a new one.',
    'After Vesta, in 1807, nobody found another asteroid for 38 years. Karl Hencke, who had worked for the post office, began to look in 1830 and kept at it for 15 years. On December 8, 1845 he found Astraea. Since 1847, new ones were found in every year but 1945.',
  ],
  10: [
    'Broken to pieces once, and round again.',
    'Hygiea is the fourth largest, 433 km across, and nearly as round as a planet. Two or three billion years ago something smashed it to pieces, and most of them fell back together into a ball. Over 7,000 smaller ones are still on paths close to it.',
  ],
  16: [
    'A world full of metal. A craft gets there in 2029.',
    'Psyche is about 222 km across and has far more metal in it than others. It was long thought to be the bare iron heart of a planet that lost its rock, but newer measurements make that less likely.',
    'Nobody has ever seen a world like it. The craft that is named after it left the Earth in October 2023, and should get there in August 2029.',
  ],
  21: [
    'Found by a painter from his balcony in Paris.',
    'The painter Hermann Goldschmidt found Lutetia in November 1852, from the balcony of his apartment in Paris. Lutetia is what the Romans called the city. In July 2010 the craft Rosetta flew past it on its way to a comet, and saw an old, battered world about 100 km across.',
  ],
  24: [
    'The first one with ice on its face.',
    'In October 2009, astronomers found frozen water on Themis, for the first time on any asteroid. It seems to cover nearly all of it. In the Sun it can’t last long, so new ice must keep coming up from below, or be dug up by small hits. Themis is about 200 km across.',
  ],
  87: [
    'The first that was known to have two moons.',
    'Sylvia is about 270 km across, and the first asteroid that was found to have two moons. They are called Romulus and Remus, after the twins who founded Rome, whose mother was Rhea Silvia.',
  ],
  90: [
    'Not one asteroid but two, going around each other.',
    'Antiope is not one asteroid but two of nearly the same size, about 86 km each. They go around each other every 16 and a half hours, and from the middle of one to the middle of the other it is only 171 km. For 134 years nobody knew, until one of the largest telescopes on Earth saw them apart in August 2000.',
  ],
  130: [
    'With three moons, more than any other.',
    'Elektra has three moons, and no other asteroid is known to have that many. The third one was found in 2021, on pictures that had been taken seven years before. Around 650 asteroids and other small worlds are known to have a moon, and only a few have more than one.',
  ],
  153: [
    'The first of its kind.',
    'Johann Palisa found Hilda in 1875. Over 6,000 others do as it does, and go around the Sun three times for two rounds of Jupiter. All of them are called Hildas.',
  ],
  216: [
    'Shaped like a dog’s bone.',
    'Kleopatra is about 270 km long and looks like a bone for a dog. It has two moons, which are named after Cleopatra’s twins, Alexhelios and Cleoselene.',
  ],
  243: [
    'The first that was found to have a moon.',
    'When the craft Galileo flew past Ida in August 1993, on its way to Jupiter, its pictures showed a second, much smaller world next to it, only 1.4 km across. Nobody had known that an asteroid could have a moon. It is called Dactyl.',
  ],
  253: [
    'Black as coal, and in no hurry.',
    'Mathilde is one of the darkest things around the Sun, and one of the slowest to turn: a day there takes over 17 of ours. The craft NEAR flew past it in 1997. It is about 66 km long.',
  ],
  323: [
    'The first that was found on a photograph.',
    'Max Wolf let his telescope follow the stars for hours, with a photographic plate in it. The stars became dots, and anything that moved left a short line. That is how he found Brucia, three days before Christmas of 1891, and over 200 others after it. It is named after Catherine Wolfe Bruce, who paid for his telescope.',
  ],
  433: [
    'The first that a craft went around, and landed on.',
    'Eros, found in 1898, was the first asteroid that was known to come near the Earth. It is 34 km long and 11 wide.',
    'In 2000 the craft NEAR Shoemaker became the first to go into orbit around an asteroid. A year later it came down on Eros, softly enough to go on sending. It is still there.',
  ],
  482: [
    'Named after a dog.',
    'Max Wolf named Petrina and the next one that he found, Seppina, after two dogs. That would be frowned upon today. Since a cat had the same honor in 1971, the astronomers’ union asks people not to name asteroids after their pets.',
  ],
  588: [
    'The first of the Trojans.',
    'Max Wolf found Achilles in February 1906. It goes around the Sun on Jupiter’s own path, about a sixth of a round before it, and was the first thing ever seen to do so. It is about 133 km across.',
  ],
  617: [
    'Two in one, in the wrong camp.',
    'Patroclus is really two, each a little over 100 km across, which go around each other in a little more than four days. In Homer’s tale he was a Greek, but here he is in the camp of the Trojans. The craft Lucy is to fly past both in March 2033, as the last stop of its trip.',
  ],
  624: [
    'The largest of the Trojans.',
    'Hektor is about 400 km long and half as wide, the largest of all that go along with Jupiter. It may be two that came to rest against each other, and it has a little moon. In Homer’s tale he fought for Troy, but here he is in the camp of the Greeks.',
  ],
  719: [
    'Lost for 89 years.',
    'Johann Palisa found Albert in October 1911, and then it was lost, because nobody had seen it for long enough to know its path. In 2000 somebody found a new asteroid that turned out to be Albert. It was the last one with a number that was still missing.',
  ],
  846: [
    'A day there takes more than two months.',
    'Hardly anything turns as slowly as Lipperta. One turn takes about 68 days.',
  ],
  944: [
    'From the belt to Saturn and back.',
    'Walter Baade found Hidalgo in 1920. Nothing like it had been seen before. It comes in nearly to the path of Mars and goes out as far as Saturn, on a path that is tilted by more than 40 degrees. It may be an old comet that has run out of ice.',
  ],
  951: [
    'The first that a craft ever flew past.',
    'Until October 1991, no one had ever seen an asteroid as more than a dot. Then the craft Galileo flew past Gaspra, 1,600 km away, on its way to Jupiter. It saw a rock 18 km long, covered with small craters.',
  ],
  1036: [
    'The largest that comes near the Earth.',
    'At about 35 km across, Ganymed is the largest of all asteroids that come near the Earth. But its path always stays at least 51 million km away from ours. It has nothing to do with Jupiter’s moon Ganymede, apart from being named after the same boy.',
  ],
  1125: [
    'The second one with that name. The first got lost.',
    'In 1928 the student Zhang Yuzhe found an asteroid from near Chicago and named it after his country, China. Then it was lost. In 1957, back in Nanjing, he found another one, and with his consent it got the name.',
    'The first one turned up again in 1986. It is called Zhongguo now, which is Chinese for China.',
  ],
  1566: [
    'Closer to the Sun than Mercury.',
    'Every 13 months Icarus gets closer to the Sun than Mercury ever does. In 1967, students at MIT were asked what to do if it were about to hit the Earth. Their answer was to send six Moon rockets, each with a huge hydrogen bomb. It has never been on its way to us, and will next pass in June 2043, 8.8 million km away.',
  ],
  1620: [
    'Long and thin.',
    'Geographos is 5 km long and only 2 km wide. When its shape was seen by radar in 1994, nothing longer for its width was known. It is named after the National Geographic Society, which supported the great survey of the sky from Palomar Mountain, where it was found.',
  ],
  1862: [
    'The first that was seen to cross our path.',
    'Karl Reinmuth found Apollo in April 1932, and it was the first asteroid that was known to cross the path of the Earth. Then it was lost for 41 years. All others that do the same are called Apollos after it. In 2005, radar found a little moon next to it, about 80 meters wide.',
  ],
  2060: [
    'Asteroid and comet at once.',
    'Charles Kowal found Chiron in 1977, between Saturn and Uranus, where nobody had expected anything. In 1988 it became brighter, and a year later there was a cloud of gas around it, like around a comet. So it is in two lists, as asteroid 2060 and as comet 95P.',
    'It has rings, too, and they seem to be changing even as we watch.',
  ],
  2309: [
    'Named after a cat.',
    'Mr. Spock is named after a cat. The cat belonged to the astronomer who found the asteroid in 1971, and was itself named after the science officer of the starship Enterprise. Some people were not amused, and since then the astronomers’ union asks not to use the names of pets.',
  ],
  2867: [
    'Cut like a diamond.',
    'The craft Rosetta flew past Šteins in September 2008, 800 km away, and saw a small world of about 5 km that is shaped like a cut diamond. It is named after the Latvian astronomer Kārlis Šteins.',
  ],
  3200: [
    'Where December’s shooting stars come from.',
    'The shooting stars that we see around December 14 every year, the Geminids, are grains and pebbles from Phaethon. At its closest it is only 21 million km from the Sun and gets about 750 °C hot. Then sodium boils out of it and trails behind it like the tail of a comet.',
    'It was the first asteroid that was found by a satellite, in 1983.',
  ],
  3548: [
    'The first Trojan that anyone will see up close.',
    'Eurybates is about 68 km across and has a tiny moon called Queta. In August 2027 the craft Lucy will fly past, and it will be the first of Jupiter’s Trojans that anyone has seen as more than a dot.',
  ],
  3552: [
    'It turned out to be a comet.',
    'Don Quixote comes in close to the path of the Earth and goes out beyond Jupiter. It is 18 km across, very large for one that comes so near. It was long taken for a comet that had died, until the Spitzer telescope saw that it still has a faint tail.',
  ],
  3753: [
    'Not a second moon, whatever people say.',
    'Cruithne is sometimes called the Earth’s second moon, but it goes around the Sun. It takes almost exactly a year, like the Earth, and so it seems from here to go around and around in a loop shaped like a bean. It never comes closer than about 12 million km.',
  ],
  3789: [
    'Found, named, lost, and found again.',
    'Zhang Yuzhe found it in 1928 and named it China. Then it was lost for 58 years, and the name went to another one. When it turned up in 1986 it was called Zhongguo, which is Chinese for China.',
  ],
  4179: [
    'It tumbles instead of turning.',
    'Toutatis turns around two axes at once, so that from its ground the Sun would come up and go down at no fixed time or place. It is about 4.8 km long. China’s craft Chang’e 2, which had finished its work at the Moon, flew past it in December 2012, only 3.2 km away.',
  ],
  4769: [
    'The first whose shape was seen by radar.',
    'In August 1989, the great radio telescope at Arecibo sent radar pulses to Castalia. From the echoes, people could work out the shape of an asteroid for the first time: two lumps, each about 800 meters wide, which touch each other.',
  ],
  5261: [
    'A Trojan of Mars.',
    'Eureka goes along with Mars, about a sixth of a round behind it, as the Trojans do with Jupiter. When it was found in 1990, it was the first at any planet but Jupiter.',
  ],
  5535: [
    'Named after Anne Frank.',
    'It was found in March 1942. In June of that year Anne Frank, who was in Amsterdam, was given a diary for her birthday. It is named after her. In 2002 the craft Stardust flew past it.',
  ],
  9007: ['Agent 007.', 'Look at the last three digits of its number. That is why it is named after James Bond.'],
  10199: [
    'It has rings.',
    'In June 2013 Chariklo passed in front of a star. The star went dark for a moment, as everyone had expected, but it also blinked twice before and twice after that. So Chariklo has two rings, and it was the first small world on which any were found. It is about 250 km across, the largest of its kind.',
  ],
  11885: [
    'The first near us that a computer found.',
    'Until September 1990, people had found all asteroids that come near the Earth by looking at pictures. Summanus was the first that a computer noticed.',
  ],
  13579: ['Look at its number.', 'Every digit of its number is odd, and they go up in order. So it is called Allodd.'],
  15760: [
    'The first beyond Neptune since Pluto.',
    'For a long time, nobody knew whether there was anything beyond Neptune but Pluto and its moon. On August 30, 1992, David Jewitt and Jane Luu found this faint dot, from a mountain in Hawaii. Within twenty years, over a thousand others followed.',
    'The two wanted to call it Smiley, but there already was an asteroid of that name.',
  ],
  19383: ['A rock, of course.', 'Somebody named a rock after the Rolling Stones. It had to happen.'],
  20461: [
    'Read its name backward.',
    'Dioretsa is “asteroid” backward, because it goes around the Sun the wrong way, against nearly everything else. Its path is like that of a comet. It takes it from the belt to far beyond Neptune, and back again after 117 years.',
  ],
  24680: ['Look at its number.', 'Every digit of its number is even, up to the zero. So it is called Alleven.'],
  25143: [
    'The first of which a piece was brought back.',
    'The Japanese craft Hayabusa landed on Itokawa in November 2005 and came home in June 2010 with more than 1,500 grains of its dust. They were the first that anyone had brought from an asteroid.',
    'Itokawa is about half a km long, and it is not one rock but a heap of rubble that barely holds together. It is named after the father of Japan’s rockets, Hideo Itokawa.',
  ],
  25924: [
    'With the answer to everything in its name.',
    'It was first called 2001 DA42. Douglas Adams died in 2001, DA are his initials, and 42 is the answer to the great question of life, the universe and everything. No other asteroid would do.',
  ],
  46610: [
    'Home of the Little Prince.',
    'The Little Prince lives on asteroid B 612. Programmers often count in sixteens instead of tens, with letters for the digits above 9, and then 46610 is written B612. The name is French for “B six twelve”. It is about 2 km across, a little larger than in the book.',
  ],
  50000: [
    'Its rings are where no rings should be.',
    'Quaoar is about half as wide as Pluto. In 2023 it turned out to have two thin rings, so far out that everything in them should have clumped together into moons long ago. Nobody knows for sure why it doesn’t. It is named after the god who made the world, as the Tongva say, the first people of Los Angeles.',
  ],
  52246: [
    'The craft Lucy flew past it in 2025.',
    'The craft Lucy flew past in April 2025, and saw two lumps with a neck between them, 8 km long. Lucy, the craft, is named after a woman who lived over three million years ago. The asteroid is named after Donald Johanson, who found her bones.',
  ],
  54509: [
    'Sunlight makes it spin faster and faster.',
    'YORP is only as wide as a football field, and a day there lasts 12 minutes. Each year it gets a tiny bit shorter. The sunlight that it takes in leaves as heat, and because of its crooked shape, that heat turns it like a very weak rocket. It was the first on which anyone could see this happen.',
  ],
  65803: [
    'We hit its moon, and it worked.',
    'Didymos is 765 meters wide and has a moon of 150 meters, Dimorphos. On September 26, 2022, NASA’s craft DART hit that moon on purpose, at 6 km a second, to find out whether people could push an asteroid. They can: Dimorphos now goes around in 33 minutes less than before.',
    'The European craft Hera has been there since November 2026, and found a crater as wide as the little moon itself. Neither of the two was ever a danger to us.',
  ],
  69230: [
    'Lost for 66 years, and then there were two.',
    'In October 1937, two days after Karl Reinmuth had found it, Hermes flew past the Earth at only twice the distance of the Moon. Then it was lost for 66 years. When it was found again in 2003, radar showed that it is two, each more than 500 meters wide.',
  ],
  90377: [
    'So far out that a round takes 11,400 years.',
    'Even at its closest, Sedna is 76 times as far from the Sun as the Earth, much farther than Neptune. It will be there in 2076. Then it goes out again, more than ten times as far, and one round takes about 11,400 years. When it was last this close, the last ice age had just ended.',
    'Nobody knows how it got onto such a path. It is about 1,000 km across, and one of the reddest things around the Sun.',
  ],
  90482: [
    'Pluto’s opposite.',
    'Orcus goes around the Sun in the same time as Pluto, on a path of the same shape, but always on the other side. When Pluto is closest to the Sun, Orcus is farthest away. It is about 910 km across and has a large moon, Vanth.',
  ],
  98943: [
    'A craft flew past it in July 2026.',
    'The Japanese craft Hayabusa2, which had brought samples from Ryugu, flew past Torifune on July 5, 2026, less than a km from its middle and at 5 km a second. It saw a snowman of rock, two lumps that rest against each other, 840 meters long. In a Japanese tale, Torifune is the ship of a god.',
  ],
  99942: [
    'In 2029 it passes closer than TV satellites.',
    'On April 13, 2029, Apophis will pass about 32,000 km above the ground, closer than the satellites that send us TV. In Europe, Africa and western Asia, people will see it cross the sky with their own eyes. It is some 400 meters wide, and nothing as large has ever been known beforehand to come so close.',
    'It won’t hit us. For a few days in 2004 it looked as if there was a chance of 1 in 37, but it has been measured so well since that nobody has to worry for at least 100 years. Two craft are to meet it: Ramses, from Europe, and OSIRIS-APEX, from NASA.',
  ],
  101955: [
    'A craft brought home 122 grams of it.',
    'In October 2020 the craft OSIRIS-REx touched Bennu, and in September 2023 it dropped 122 grams of dust and pebbles over Utah. There are minerals in them that salty water left behind, and many of the building blocks of life.',
    'Bennu is about 490 meters wide. The chance that it hits the Earth before the year 2300 is 1 in 1,750, and the likeliest day is September 24, 2182. A boy in third grade found the name, after a bird from Egypt.',
  ],
  134340: [
    'It was the ninth planet for 76 years.',
    'Clyde Tombaugh found Pluto in 1930, and until 2006 it was the ninth planet. By then so many others were known out there, one of them heavier than Pluto, that all of them became dwarf planets. That is how it got this number.',
  ],
  136108: [
    'Shaped like an egg, because it spins so fast.',
    'A day on Haumea takes less than four hours. It spins so fast that it is stretched into the shape of an egg, about 2,100 km long and only 1,000 thick. It has two moons and a ring. Haumea is a goddess of Hawaii, and her moons are named after two of her daughters.',
  ],
  136199: [
    'It cost Pluto its place among the planets.',
    'When Eris was found in 2005, it seemed to be larger than Pluto. It is a little smaller, but a quarter heavier. So was it the tenth planet, or was Pluto not a planet either? In 2006 astronomers voted, and both became dwarf planets. It is named after the goddess of strife.',
  ],
  136472: [
    'Found just after Easter.',
    'It was found a few days after Easter of 2005, and its finders called it the Easter Bunny. So its real name, too, comes from Easter Island, where Makemake is the god who made people. It is about 1,430 km across, covered with frozen methane, and has a small dark moon.',
  ],
  152830: [
    'Small, and with a double moon.',
    'Dinkinesh was the first stop of the craft Lucy, on November 1, 2023. It is only 740 meters wide, but it has a moon, and the moon is two balls that touch each other. Nobody had ever seen anything like it. Dinkinesh is what they call the bones of Lucy in Ethiopia: you are wonderful.',
  ],
  162173: [
    'Like a spinning top. A craft brought some of it home.',
    'Ryugu is a heap of rubble about 900 meters wide, shaped like a spinning top. The Japanese craft Hayabusa2 landed on it twice in 2019, and in December 2020 it brought home 5.4 grams. In them were amino acids, and all five letters that genes are written with. It is named after the palace of a dragon under the sea.',
  ],
  163693: [
    'It never gets out as far as we are.',
    'The whole path of Atira lies inside that of the Earth. So it is always close to the Sun in our sky, and very hard to find. It is about 4.8 km across, and has a moon of 1 km.',
  ],
  274301: [
    'Named after the encyclopedia.',
    'It was found in Ukraine in 2008, and in 2013 it was named after Wikipedia. It is about a km across.',
  ],
  367943: [
    'It came closer than TV satellites in 2013.',
    'On February 15, 2013, Duende passed 27,700 km above the ground, just as had been worked out a year before. It is about 30 meters wide.',
    'On the very same day, 16 hours earlier, another one that nobody had seen coming blew up over Chelyabinsk in Russia, and broke thousands of windows. It came from somewhere else. That both came on one day was chance.',
  ],
  469219: [
    'It keeps us company. A Chinese craft is there.',
    'Kamoʻoalewa goes around the Sun in step with the Earth, and so it seems to circle us, though it is always far beyond the Moon. It is only about 20 meters wide.',
    'China’s craft Tianwen-2 got there in July 2026 and took its first sample on December 5. It should bring some of it home by the end of 2027. The name is from a Hawaiian chant.',
  ],
  486958: [
    'The farthest thing a craft has ever visited.',
    'On New Year’s Day of 2019 the craft New Horizons, three and a half years after Pluto, flew past Arrokoth. Nothing farther away has ever been seen up close. It is 35 km long: two flat lumps that touched very gently, over four billion years ago, and stayed that way.',
  ],
  514107: [
    'Against the traffic, on Jupiter’s own path.',
    'It goes around the Sun on nearly the same path as Jupiter, but the other way. Twice in every round the two come toward each other, and each time they miss, probably since a million years or more. The name is Hawaiian and means something like “Jupiter’s mischief-maker”.',
  ],
  594913: [
    'Closer to the Sun than Venus, always.',
    'It was the first whose whole path lies inside that of Venus. A year there is 151 days. From the Earth, it can only be seen for a short time after sunset or before sunrise. The name means “Venus girl”, in the language of the Luiseño people, on whose land the telescope stands that found it, on Palomar Mountain.',
  ],
  614689: [
    'Always a sixth of a round ahead of us.',
    'This one goes around the Sun on the Earth’s own path, about a sixth of a round ahead of us, as the Trojans do with Jupiter. Only two like that are known. It is about 1.2 km across and will stay for some 4,000 years.',
  ],
  706765: [
    'The first Trojan of the Earth.',
    'It goes around the Sun with the Earth, about a sixth of a round ahead of us. When it was found in 2010, by a telescope in space, it was the first of its kind. It is about 300 meters wide.',
  ],
  '1950 DA': [
    'It spins too fast for its own gravity.',
    'It is more than a km wide and turns once in 2 hours and 7 minutes. That is too fast for its gravity to hold loose stones, and yet it seems to be a heap of them. They must stick to each other, the way fine dust does.',
    'It was seen for 17 days in 1950 and then lost for 50 years. Now its path is known so well that we can look 850 years ahead. There is a chance of 1 in 3,000 that it hits the Earth on March 16, 2880, but most likely it will pass many millions of km away.',
  ],
  '2024 YR4': [
    'For a few weeks, it looked dangerous.',
    'It was found two days after Christmas of 2024, and in February 2025 there was a chance of 3.1% that it would hit the Earth on December 22, 2032. No other had ever had such a high one. A few more nights at the telescope, and the danger was gone.',
    'For another year it looked as if it could hit the Moon. Then the Webb telescope measured it again, in February 2026: it will miss the Moon by about 21,000 km. It is about 60 meters wide.',
  ],
  '2008 TC3': [
    'It is gone. It hit the Earth.',
    'This one is not there any more. It was found on October 6, 2008, and 20 hours later it burned up in the air over Sudan, just where and when it had been worked out. It was the first that anybody saw before it hit. It was only about 4 meters wide, and nobody was hurt.',
  ],
  '2010 RF12': [
    'The one that is most likely to hit us. It is tiny.',
    'Of all asteroids that are known, this one has the best chance of hitting the Earth: 1 in 10, on September 5, 2095. But it is only about 7 meters wide, and would burst high up in the air.',
  ],
  '2014 RC': [
    'It spins once in 16 seconds.',
    'Hardly anything else around the Sun spins as fast: once in 16 seconds. Anything loose would fly off, so it must be a single rock. It is about 12 meters wide, and on September 7, 2014 it passed about 40,000 km from the Earth.',
  ],
};
/** What we wrote about one of them, or null. */
export const storyOf = who => NOTABLE[who.number] ?? NOTABLE[who.first] ?? null;

/** After whom or what others are named. */
export const NAMED = {
  1034: 'Mozart, the composer',
  1772: 'Yuri Gagarin, the first person in space',
  1814: 'Johann Sebastian Bach, the composer',
  1815: 'Ludwig van Beethoven, the composer',
  2001: 'Albert Einstein, the physicist',
  2675: 'J. R. R. Tolkien, who wrote The Lord of the Rings',
  2709: 'Carl Sagan, the astronomer who told the world about it',
  2991: 'Bilbo Baggins, the hobbit',
  3000: 'Leonardo da Vinci',
  3834: 'Frank Zappa, the musician',
  4147: 'John Lennon, one of the four Beatles',
  4148: 'Paul McCartney, one of the four Beatles',
  4149: 'George Harrison, one of the four Beatles',
  4150: 'Ringo Starr, one of the four Beatles',
  4923: 'Arthur C. Clarke, the writer of science fiction',
  5020: 'Isaac Asimov, the writer of science fiction',
  5049: 'Sherlock Holmes, the detective',
  6469: 'Neil Armstrong, the first person on the Moon',
  6470: 'Buzz Aldrin, the second person on the Moon',
  6471: 'Michael Collins, who waited in orbit while two others walked on the Moon',
  7000: 'Marie Curie, the physicist and chemist',
  7672: 'Stephen Hawking, the physicist',
  8000: 'Isaac Newton, the physicist',
  8749: 'the Beatles',
  9777: 'the starship Enterprise, or the space shuttle of that name',
  9793: 'Linus Torvalds, who started Linux',
  10160: 'Totoro, the spirit of the forest in a film by Hayao Miyazaki',
  10204: 'Alan Turing, one of the founders of computer science',
  12818: 'Tom Hanks, the actor',
  13070: 'Sean Connery, the actor',
  13681: 'Monty Python’s Flying Circus',
  17059: 'Elvis Presley, the singer',
  17473: 'Freddie Mercury, the singer',
  18610: 'Arthur Dent, who hitchhiked through the Galaxy',
  26858: 'Mister Rogers, the neighbor of every child in America',
  29401: 'Asterix the Gaul',
  29402: 'Obelix the Gaul',
  43844: 'J. K. Rowling, who wrote Harry Potter',
  127005: 'Terry Pratchett, who wrote about a flat world on a turtle',
  284996: 'Rosa Parks, who would not give up her seat',
  316201: 'Malala Yousafzai, who fights for the right to go to school',
  342843: 'David Bowie, the singer',
};

/** What to look at, on the card about all of them: a title, and the numbers or first names. */
export const VISITS = [99942, 469219, 101955, 4, 10199, 65803, 20461, 90377, '2024 YR4'];
export const MORE = [
  ['Seen up close by a craft', [951, 243, 253, 433, 5535, 25143, 2867, 21, 4179, 162173, 486958, 152830, 52246, 98943, 1, 16]],
  ['Strange ones', [216, 90, 130, 24, 594913, 514107, 3753, 54509, 3200, 846, '2014 RC', '2010 RF12', '2008 TC3', 136108]],
  ['With a story in their name', [46610, 25924, 2309, 482, 9007, 13579, 24680, 19383, 1125, 21, 274301, 15760]],
  ['Named after people you know', [2001, 8749, 17473, 342843, 7000, 7672, 1772, 6469, 26858, 316201, 2675, 10160]],
];

/* ---------- Any of them ---------- */

/** Things that are so many km long, high or wide. */
const AS_WIDE = [
  [0.0045, 'a car is long'],
  [0.012, 'a bus is long'],
  [0.024, 'a tennis court is long'],
  [0.05, 'an Olympic pool is long'],
  [0.07, 'a jumbo jet is long'],
  [0.105, 'a football field is long'],
  [0.14, 'the Great Pyramid is high'],
  [0.23, 'the Great Pyramid is wide'],
  [0.33, 'the Eiffel Tower is high'],
  [0.45, 'the Empire State Building is high'],
  [0.83, 'the tallest building on Earth is high'],
  [1.28, 'the Golden Gate Bridge is from tower to tower'],
  [2.7, 'the Golden Gate Bridge is long'],
  [4, 'Central Park is long'],
  [8.8, 'Mount Everest is high'],
  [14, 'the Strait of Gibraltar is at its narrowest'],
  [21.6, 'Manhattan is long'],
  [33, 'the English Channel is at its narrowest'],
  [42.2, 'a marathon is long'],
  [82, 'the Panama Canal is long'],
  [150, 'the island of Hawaii is'],
  [220, 'Switzerland is from north to south'],
  [344, 'the way from London to Paris'],
  [486, 'Ireland is from north to south'],
  [1000, 'France is from north to south'],
];

/** 1 to 2 figures: "44 cm", "35 meters", "1.4 km", "230 km". */
const wideText = km => {
  const [x, unit] = km < 0.00095 ? [km * 1e5, 'cm'] : km < 0.95 ? [km * 1000, 'meters'] : [km, 'km'],
    n = x < 10 ? +x.toPrecision(x < 1.95 ? 2 : 1) : num(+x.toPrecision(2));
  return `${n} ${n === 1 && unit === 'meters' ? 'meter' : unit}`;
};
/** How wide those in our stories are, in km, and a better way to say it if one number won’t do. The list is behind for some, and has none for others. */
const WIDE = {
  1: [939],
  2: [511],
  3: [254],
  4: [525],
  10: [433],
  16: [222],
  87: [271],
  90: [86, 'Two of about 86 km each'],
  216: [120, 'About 270 km long, 80 thick'],
  243: [31, 'About 56 km long, 21 thick'],
  323: [33],
  433: [17, 'About 34 km long, 11 thick'],
  588: [133],
  617: [113, 'Two, of about 113 and 104 km'],
  624: [250, 'About 400 km long, 200 thick'],
  719: [2.5],
  1036: [35],
  1566: [1.4],
  1620: [2.5, 'About 5 km long, 2 thick'],
  1862: [1.5],
  2060: [196],
  2867: [5],
  3200: [5.8],
  3548: [68],
  3552: [18],
  3753: [5],
  4179: [2.45, 'About 4.8 km long, 2 thick'],
  4769: [1.4, 'About 1.8 km long, 0.8 thick'],
  5535: [4.5],
  10199: [250],
  20461: [14],
  25143: [0.33, 'About 535 meters long, 209 thick'],
  46610: [2.1],
  50000: [1098],
  52246: [4.6, 'About 8 km long, 3.5 thick'],
  54509: [0.113],
  65803: [0.765],
  69230: [0.6, 'Two, of about 600 and 540 meters'],
  90377: [1000],
  90482: [910],
  98943: [0.54, 'About 840 meters long, 340 thick'],
  99942: [0.37, 'About 450 meters long, 170 thick'],
  101955: [0.49],
  134340: [2377],
  136108: [1544, 'About 2,100 km long, 1,000 thick'],
  136199: [2326],
  136472: [1430],
  152830: [0.74],
  162173: [0.9],
  163693: [4.8],
  274301: [0.95],
  367943: [0.03],
  469219: [0.02],
  486958: [18, 'About 35 km long, 14 thick'],
  514107: [3],
  594913: [1.7],
  614689: [1.2],
  706765: [0.3],
  '2024 YR4': [0.06],
  '2008 TC3': [0.004],
  '2010 RF12': [0.007],
  '2014 RC': [0.012],
};
/** What share of the light each kind throws back, from the darkest that are common to the lightest. */
const LIGHT = { near: [0.05, 0.35], hilda: [0.03, 0.1], ahead: [0.03, 0.1], behind: [0.03, 0.1], between: [0.03, 0.12], beyond: [0.04, 0.25] };
/** How wide it is, in km: `from` and `to`, or `is` if somebody has measured it. Null if there is nothing to go by. */
export function widthOf(who, path, group) {
  const [is, said] = WIDE[who.number] ?? WIDE[who.first] ?? [who.wide];
  if (is) return { is, from: is, to: is, said };
  if (who.H === null) return null;
  const [dark, bright] = LIGHT[group] ?? (path.a < 2.5 ? [0.06, 0.4] : path.a < 2.82 ? [0.05, 0.3] : [0.04, 0.2]);
  return { is: null, from: wideFrom(who.H, bright), to: wideFrom(who.H, dark) };
}
/** The width of one of those in our stories, by its number or first name, in words. Empty if it is not in our table. */
export const widthKnown = who => (WIDE[who] ? wideWords({ is: WIDE[who][0] }) : '');
/** "33 km", "1 to 2.4 km", "800 meters to 1.9 km" */
export function wideWords({ is, from, to }) {
  if (is) return is < 10 ? wideText(is) : `${num(is < 100 || is > 999 ? Math.round(is) : +is.toPrecision(3))} km`;
  const [a, b] = [wideText(from), wideText(to)],
    [x, unit] = a.split(' ');
  return a === b ? a : b.split(' ')[1].startsWith(unit) ? `${x} to ${b}` : `${a} to ${b}`;
}
/** "as wide as a bus is long" */
export function asWideAs(km) {
  if (km > 1250) return `${Math.round((km / 3474.8) * 100)}% as wide as the Moon`;
  const far = ([size]) => Math.abs(Math.log(size / km));
  return `as wide as ${AS_WIDE.reduce((a, b) => (far(b) < far(a) ? b : a))[1]}`;
}

/**
 * What would come of a jump, as hard as people can: 3 meters a second, which is half a meter high on Earth. The pull of the ground follows from
 * the size, if it is made of the usual stuff, twice as heavy as water.
 */
export function jump(km) {
  const G = 6.674e-11,
    R = km * 500,
    M = (4 / 3) * Math.PI * R ** 3 * 2000,
    share = (9 * R) / (2 * G * M); // of what it would take to get away for good
  if (share >= 1) return 'You would never come down';
  const a = R / (2 * (1 - share)),
    E = Math.acos(2 * share - 1),
    seconds = 2 * Math.sqrt(a ** 3 / (G * M)) * (Math.PI - E + Math.sin(E)),
    high = (R * share) / (1 - share);
  return `Up ${wideText(high / 1000)}, and down after ${lasting(seconds)}`;
}

/** What it is, as a sentence without its end. */
function whatItIs(group, { a, e }) {
  const near = a * (1 - e),
    far = a * (1 + e);
  if (group === 'near')
    return far < 0.983
      ? 'The whole path of this rock lies inside that of the Earth'
      : near < 1.017
        ? 'This rock crosses the path of the Earth'
        : 'This rock comes near the path of the Earth, but doesn’t cross it';
  if (group === 'hilda') return 'This is one of the Hildas, which go around the Sun three times for two rounds of Jupiter';
  if (group === 'ahead') return 'This is one of the Trojans that go along with Jupiter, a sixth of a round ahead of it';
  if (group === 'behind') return 'This is one of the Trojans that go along with Jupiter, a sixth of a round behind it';
  if (group === 'between') return 'This is something between an asteroid and a comet, among the giant planets';
  if (group === 'beyond') return 'This is a world of ice and rock, far out beyond the planets';
  if (Math.abs(a - 1.5237) < 0.005) return 'This rock shares the path of Mars';
  if (a < 1.78) return 'This rock goes around near the path of Mars';
  if (a > 4.05) return 'This rock goes around between the asteroid belt and Jupiter';
  const where = a < 2.06 ? 'at the inner edge' : a < 2.5 ? 'in the inner part' : a < 2.82 ? 'in the middle' : a < 3.28 ? 'in the outer part' : 'at the outer edge';
  return `This is a rock ${where} of the asteroid belt`;
}
/** "4.6 years", "233 days", "11,400 years" */
export const yearWords = a => {
  const y = yearsOf(a);
  return y < 1.95 ? `${Math.round(y * 365.25)} days` : y < 20 ? `${+y.toFixed(1)} years` : `${num(y < 1000 ? Math.round(y) : +y.toPrecision(3))} years`;
};
const times = x => (x < 10 ? `${+x.toFixed(x < 1.05 && x > 0.95 ? 2 : 1)}` : num(Math.round(x)));
/** "2.1 to 3 times as far", counted from the Sun, with the Earth as 1. */
export function rangeWords({ a, e }) {
  const [near, far] = [times(a * (1 - e)), times(a * (1 + e))];
  return near === far ? `${near} times` : `${near} to ${far} times`;
}
/** What is unlike most others, the strangest first. */
function strange(who, { a, e, i }, kind) {
  const near = a * (1 - e),
    far = a * (1 + e),
    tilt = Math.round(i * DEG);
  return [
    i > Math.PI / 2 && 'It goes the wrong way around, against nearly everything else. Only about one asteroid in ten thousand does that.',
    far > 200 && `At its farthest, it is ${num(+(far / 30).toPrecision(2))} times as far out as Neptune.`,
    e > 0.9 && far <= 200 && 'Its path is as long and thin as that of a comet.',
    near < 0.38 && 'Once in every round, it gets closer to the Sun than Mercury.',
    near >= 0.38 && near < 0.7 && kind === 'near' && far > 0.983 && 'Once in every round, it gets closer to the Sun than Venus.',
    kind === 'belt' && a > 1.6 && near < 1.66 && 'It also crosses the path of Mars.',
    (kind === 'belt' || kind === 'near') && far > 4.95 && 'At its farthest, it gets out as far as Jupiter.',
    kind === 'beyond' && a > 39 && a < 39.9 && 'It goes around twice while Neptune goes around three times, just as Pluto does.',
    who.spin > 200 && `It hardly turns at all: one turn takes ${lasting(who.spin * 3600)}.`,
    who.spin && who.spin < 0.5 && `It spins so fast that one turn takes only ${lasting(who.spin * 3600)}.`,
    i <= Math.PI / 2 && tilt >= 30 && `Its path is tilted by ${tilt} degrees, so most of the time it is far above or below the planets.`,
    who.light && who.light < 0.035 && 'It is blacker than coal.',
    who.light && who.light > 0.45 && 'It throws back about half of the light that falls on it, far more than most.',
    e < 0.015 && 'Its path is almost a perfect circle.',
    i * DEG < 0.3 && 'Its path is hardly tilted at all against that of the Earth.',
  ].filter(Boolean);
}

/** The list has more than one way of writing these. */
const SURVEYS = {
  CSS: 'the Catalina Sky Survey',
  'Mt. Lemmon Survey': 'the Mount Lemmon Survey',
  'Mount Lemmon Survey': 'the Mount Lemmon Survey',
  'Siding Spring Survey': 'the Siding Spring Survey',
  'Sloan Digital Sky Survey': 'the Sloan Digital Sky Survey',
};
/** "G. Piazzi", "M. E. Brown, C. A. Trujillo and D. L. Rabinowitz", from the way the list has them, "Piazzi, G." */
export function people(who) {
  if (SURVEYS[who]) return SURVEYS[who];
  const out = [];
  for (const part of who.split(', ')) {
    if (/^(?:\p{Lu}\p{L}?\.[- ]?)+$/u.test(part) && out.length) out.push(`${part.trim()} ${out.pop()}`);
    else out.push(part);
  }
  return out.length > 1 ? `${out.slice(0, -1).join(', ')} and ${out.at(-1)}` : out[0];
}
const MONTHS = 'January February March April May June July August September October November December'.split(' '),
  /** The list goes by the days in Greenwich. */
  dayOf = ms => new Date(ms).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
/** "on March 28, 1802", "in the first half of May 1999", if only that is known */
export function whenFound(who) {
  if (who.exactly || !who.half) return `on ${dayOf(who.day)}`;
  const d = new Date(who.half);
  return `in the ${d.getUTCDate() < 16 ? 'first' : 'second'} half of ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Those that are not there any more. They were found hours before they came down, and most burned up in the air. */
export const GONE = {
  '2008 TC3': ['October 7, 2008', 'over Sudan'],
  '2014 AA': ['January 2, 2014', 'over the Atlantic Ocean'],
  '2018 LA': ['June 2, 2018', 'over Botswana'],
  '2019 MO': ['June 22, 2019', 'over the Caribbean Sea'],
  '2022 EB5': ['March 11, 2022', 'near Jan Mayen, an island in the north'],
  '2022 WJ1': ['November 19, 2022', 'over Ontario, Canada'],
  '2023 CX1': ['February 13, 2023', 'over the north of France'],
  '2024 BX1': ['January 21, 2024', 'near Berlin'],
  '2024 RW1': ['September 4, 2024', 'near the Philippines'],
  '2024 UQ': ['October 22, 2024', 'over the Pacific Ocean'],
  '2024 XA1': ['December 3, 2024', 'over Siberia'],
  '2026 RW1': ['September 6, 2026', 'over the Indian Ocean'],
};

/** Whether its path is so poorly known that it can be somewhere else by now: 'gone', 'lost', 'vague' or null. */
export const lostness = who =>
  GONE[who.first] ? 'gone' : who.number || who.times > 1 ? null : who.arc <= 20 ? 'lost' : who.arc <= 70 ? 'vague' : null;

/** A date without a year in it means nothing here, so these stand alone. */
function seen(who) {
  const how = lostness(who);
  if (how === 'gone' && !storyOf(who)) {
    const [day, where] = GONE[who.first];
    return `It is not there any more. On ${day}, only hours after someone had found it, it burned up in the air ${where}.`;
  }
  if (how === 'lost')
    return `It was only seen for ${who.arc < 1.5 ? 'a day' : plural(who.arc, 'day')}, and that is too short to work out a good path. Nobody knows where it is now. The dot is only a guess.`;
  if (how === 'vague') return `It was only seen for ${plural(who.arc, 'day')}, so its path is a rough one, and it may be somewhere else by now.`;
  return '';
}

/**
 * Everything there is to say about one of them: `text` and `found`, a paragraph each, and `facts`, pairs of words. `who` is what the list says,
 * as from `whoIs`, `path` its path, and `kind` one of the KINDs, or 'behind'.
 */
export function describe(who, path, kind) {
  const story = storyOf(who),
    wide = widthOf(who, path, kind),
    how = lostness(who),
    odd = strange(who, path, kind),
    named = NAMED[who.number],
    size = wide && `${wide.is ? 'about ' : ''}${wideWords(wide)}`,
    middle = wide && (wide.is ?? Math.sqrt(wide.from * wide.to)),
    year = who.number === 90377 ? '11,400 years' : yearWords(path.a), // this one’s changes with the year, if it is counted from the Sun
    around = `It goes around the Sun once in ${year}, ${rangeWords(path)} as far out as the Earth.`;
  const text = story
    ? [...story.slice(1), how === 'gone' ? '' : around]
    : [
        `${whatItIs(kind, path)}.${named ? ` It is named after ${named}.` : ''}`,
        wide && `${wide.is ? 'It is' : 'To judge by its brightness, it is'} ${size} wide, roughly ${asWideAs(middle)}.`,
        `${around}${odd.length ? ` ${odd.slice(0, 2).join(' ')}` : ''}`,
      ];
  text.push(seen(who));
  // Some are named only by their place. Capitals are the name of a telescope or a project.
  const same = who.place === who.who,
    by = who.who && !(same && !/^[A-Z\d-]+$/.test(who.who)) ? ` by ${people(who.who)}` : '',
    at = who.place && !(same && by) ? ` at ${who.place}` : '',
    found = [`It was found ${whenFound(who)}${by}${at}.`];
  if (!who.number && how !== 'gone') found.push('It will get a number once its path is known well enough, and then whoever found it may suggest a name.');
  else if (who.number && !who.name) found.push('It has a number but no name yet. Whoever found it may suggest one.');
  return {
    text: text.filter(Boolean),
    found,
    facts: [
      ['Width', wide && (wide.said ?? upper(size))],
      ['If you jumped there', wide && jump(middle)],
      ['Its ground', who.light && groundWords(who.light)],
      ['One turn takes', who.spin && lasting(who.spin * 3600)],
      ...(how === 'gone'
        ? []
        : [
            ['One round takes', year],
            ['Distance from the Sun', `${rangeWords(path)} the Earth’s`],
            ['Tilt of its path', tiltWords(path.i * DEG)],
          ]),
      ['Number', who.number ? String(who.number) : 'None yet'],
      ['First called', who.first && who.first !== who.name ? who.first : ''],
      ['Followed for', who.times > 1 ? `${num(who.times)} seasons, last in ${who.last}` : who.arc ? plural(who.arc, 'day') : ''],
    ],
  };
}
const tiltWords = deg => `${deg < 10 ? deg.toFixed(1) : Math.round(deg)}°`,
  groundWords = light =>
    light < 0.05 ? 'Black as coal' : light < 0.1 ? 'Dark as asphalt' : light < 0.2 ? 'Gray, like the Moon' : light < 0.35 ? 'Light gray, like old concrete' : light < 0.6 ? 'Light, like desert sand' : 'White, like snow';

/** How it looks from here: `brightness` is counted the way astronomers do, where 6 is the faintest star that people see. */
export const seenWith = brightness =>
  brightness < 6
    ? 'You can see it on a dark night'
    : brightness < 9.5
      ? 'You can see it with binoculars'
      : brightness < 13
        ? 'A small telescope shows it'
        : brightness < 16.5
          ? 'A large telescope in a garden shows it'
          : brightness < 24.5
            ? 'Only observatories can see it'
            : 'Too faint for any telescope';
/** How bright it is from here, from its distance to the Sun and to us in au and the angle between the two, as seen from it. */
export function brightnessOf(H, sun, earth, angle) {
  const t = Math.tan(angle / 2),
    [a, b] = [Math.exp(-3.33 * t ** 0.63), Math.exp(-1.87 * t ** 1.22)];
  return H + 5 * Math.log10(sun * earth) - 2.5 * Math.log10(0.85 * a + 0.15 * b);
}

/** Who found the most, from pairs of a name and a number: the same pairs in words, the most first. */
export function finders(top) {
  const sums = new Map();
  for (const [who, n] of top) {
    const name = people(who).replace(/^the /, '');
    sums.set(name, (sums.get(name) ?? 0) + n);
  }
  return [...sums].sort((a, b) => b[1] - a[1]).map(([name, n]) => [name, num(n)]);
}
