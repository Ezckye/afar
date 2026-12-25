// What to say about places on the ground: craters, seas and mountains on other worlds, the craft that landed on them, and what to look
// for from above on this one. The names and sizes come from data/names.json, and cities from data/places.json.
import { MOON_SIGHTS } from './moons.js';
import { describe as describeVolcano } from './volcanoes.js';

/** What each kind of place is, and a sentence for the ones we have nothing more to say about. `many` is for names that mean several. */
const KINDS = {
  AA: ['Crater', 'A crater {km} km wide.'],
  AL: ['Pale marking', 'A pale marking {km} km across.'],
  AR: ['Bright arc', 'A bright marking in the shape of an arc, {km} km across.'],
  CA: ['Row of craters', 'A row of small craters {km} km long.'],
  CB: ['Hollows', 'Pits with steep sides, {km} km from end to end.'],
  CH: ['Broken ground', 'A jumble of hills and blocks {km} km across, left when the ground gave way.'],
  CM: ['Canyon', 'A canyon with steep walls, {km} km long.'],
  CO: ['Hills', 'A group of small hills {km} km across.'],
  CR: ['Rings of ridges', 'A huge oval of ridges and grooves, {km} km across.'],
  DO: ['Ridge', 'A low ridge {km} km long.'],
  ER: ['Volcano', 'A volcano that has been seen erupting.'],
  FA: ['Bright patch', 'A patch of bright ground {km} km across.'],
  FE: ['Curved ridge', 'A low ridge that bends back and forth, {km} km long.'],
  FL: ['Old flows', 'Ground covered by old flows, {km} km across.'],
  FM: ['River', 'A channel cut by a river of liquid methane, {km} km long.'],
  FO: ['Long trough', 'A long, narrow trough where the ground pulled apart, {km} km from end to end.'],
  FT: ['Strait', 'A narrow stretch of liquid methane, {km} km long.'],
  IN: ['Island', 'An island in a sea of liquid methane, {km} km across.'],
  LA: ['Landslide', 'What a landslide left behind, {km} km across.'],
  LB: ['Maze of valleys', 'Valleys that cross each other like streets, {km} km from end to end.'],
  LC: ['Lake', 'A small plain {km} km across.'],
  LG: ['Rings', 'Rings of ridges around an old impact, {km} km across.'],
  LI: ['Long line', 'A long line on the ground, {km} km from end to end.'],
  LN: ['Tongue of high ground', 'A high plain in the shape of a tongue, {km} km long.'],
  LU: ['Dry lake', 'The bed of a lake that has dried up, {km} km across.'],
  MA: ['Dark patch', 'A patch of dark ground {km} km across.'],
  ME: ['Sea', 'A wide plain {km} km across.'],
  MN: ['Table mountain', 'A mountain with a flat top and steep sides, {km} km across.'],
  MO: ['Mountain', 'A mountain {km} km wide at its foot.'],
  OC: ['Ocean', 'A plain {km} km across.'],
  PA: ['Marsh', 'A rough plain {km} km across.'],
  PE: ['Volcano', 'The sunken mouth of an old volcano, {km} km across.'],
  PL: ['Low plain', 'A low plain {km} km across.'],
  PM: ['High plain', 'A high plain {km} km across.'],
  PR: ['Cape', 'A headland {km} km long that juts out into a plain.'],
  PU: ['Geyser', 'A place where gas and dust shoot up from below the ice.'],
  RE: ['Region', 'A region {km} km across that looks different from the ground around it.'],
  RI: ['Narrow channel', 'A long, narrow channel, {km} km from end to end.'],
  RU: ['Cliff', 'A cliff {km} km long.'],
  SC: ['Ragged cliff', 'A ragged cliff {km} km long.'],
  SE: ['Winding ridge', 'A ridge that winds like a snake, {km} km long.'],
  SF: ['Crater', 'A crater {km} km wide.'],
  SI: ['Bay', 'A plain {km} km across, at the edge of a bigger one.'],
  SU: ['Grooves', 'Grooves and ridges side by side, {km} km from end to end.'],
  TA: ['Highland', 'A wide stretch of high ground, {km} km across.'],
  TH: ['Dome', 'A small mountain in the shape of a dome, {km} km across.'],
  UN: ['Sand dunes', 'A field of sand dunes {km} km across.'],
  VA: ['Valley', 'A valley {km} km long.'],
  VI: ['Streak', 'A streak of color {km} km long.'],
  VS: ['Vast plain', 'A vast low plain, {km} km from end to end.'],
};
const MANY = {
  CA: ['Rows of craters', 'Rows of small craters, {km} km long.'],
  CM: ['Canyons', 'Canyons with steep walls, {km} km from end to end.'],
  DO: ['Ridges', 'Low ridges, {km} km from end to end.'],
  FA: ['Bright patches', 'Patches of bright ground, {km} km from end to end.'],
  FO: ['Long troughs', 'Long, narrow troughs where the ground pulled apart, {km} km from end to end.'],
  MN: ['Table mountains', 'Hills with flat tops and steep sides, {km} km from end to end.'],
  MO: ['Mountains', 'A range of mountains {km} km long.'],
  PE: ['Volcanoes', 'The sunken mouths of old volcanoes, {km} km from end to end.'],
  RI: ['Narrow channels', 'Long, narrow channels, {km} km from end to end.'],
  RU: ['Cliffs', 'Cliffs, {km} km from end to end.'],
  TH: ['Domes', 'Small mountains in the shape of domes, {km} km from end to end.'],
  VA: ['Valleys', 'Valleys, {km} km from end to end.'],
};
const SEVERAL = /\b(Montes|Valles|Rupēs|Dorsa|Fossae|Rimae|Catenae|Tholi|Mensae|Paterae|Chasmata|Faculae)\b/;
/** Some words mean something else on another world. */
const LOCALLY = {
  moon: {
    LC: ['Small lava plain', 'A small plain of dark lava, {km} km across.'],
    ME: ['Lava plain', 'A wide plain of dark lava, {km} km across. People once took these for real seas.'],
    PA: ['Lava plain', 'A rough plain of dark lava, {km} km across.'],
    RI: ['Narrow channel', 'A long, narrow channel, {km} km from end to end. Some of these were cut by lava, and some opened as the ground sank.'],
    SI: ['Lava plain', 'A plain of dark lava at the edge of a bigger one, {km} km across.'],
  },
  io: {
    FL: ['Lava', 'Ground covered by lava, {km} km across.'],
    PE: ['Volcano', 'The mouth of a volcano, {km} km across.'],
    TH: ['Volcano', 'A small volcano {km} km across.'],
  },
  titan: {
    AL: ['Region', 'A wide region that looks lighter or darker than the ground around it.'],
    LC: ['Methane lake', 'A lake of liquid methane and ethane, {km} km across.'],
    ME: ['Methane sea', 'A sea of liquid methane and ethane, {km} km across.'],
    SI: ['Methane bay', 'A bay in a sea of liquid methane, {km} km across.'],
  },
};

/** What the Latin names of the seas on the Moon mean. Those with a story say so there. */
const MEANS = {
  'Mare Anguis': 'The Serpent Sea',
  'Mare Spumans': 'The Foaming Sea',
  'Mare Undarum': 'The Sea of Waves',
  'Mare Vaporum': 'The Sea of Vapors',
  'Lacus Aestatis': 'The Summer Lake',
  'Lacus Autumni': 'The Autumn Lake',
  'Lacus Bonitatis': 'The Lake of Goodness',
  'Lacus Doloris': 'The Lake of Sorrow',
  'Lacus Excellentiae': 'The Lake of Excellence',
  'Lacus Felicitatis': 'The Lake of Happiness',
  'Lacus Gaudii': 'The Lake of Joy',
  'Lacus Hiemalis': 'The Winter Lake',
  'Lacus Lenitatis': 'The Lake of Softness',
  'Lacus Luxuriae': 'The Lake of Luxury',
  'Lacus Mortis': 'The Lake of Death',
  'Lacus Oblivionis': 'The Lake of Forgetting',
  'Lacus Odii': 'The Lake of Hatred',
  'Lacus Perseverantiae': 'The Lake of Perseverance',
  'Lacus Solitudinis': 'The Lake of Solitude',
  'Lacus Somniorum': 'The Lake of Dreams',
  'Lacus Spei': 'The Lake of Hope',
  'Lacus Temporis': 'The Lake of Time',
  'Lacus Timoris': 'The Lake of Fear',
  'Lacus Veris': 'The Spring Lake',
  'Palus Epidemiarum': 'The Marsh of Epidemics',
  'Palus Putredinis': 'The Marsh of Decay',
  'Palus Somni': 'The Marsh of Sleep',
  'Sinus Aestuum': 'The Seething Bay',
  'Sinus Amoris': 'The Bay of Love',
  'Sinus Asperitatis': 'The Bay of Roughness',
  'Sinus Concordiae': 'The Bay of Harmony',
  'Sinus Fidei': 'The Bay of Trust',
  'Sinus Honoris': 'The Bay of Honor',
  'Sinus Roris': 'The Bay of Dew',
  'Sinus Successus': 'The Bay of Success',
};

/** The places with a story. */
export const SIGHTS = {
  ...MOON_SIGHTS,
  moon: {
    Tycho:
      'One of the youngest of the big craters. Something hit here about 108 million years ago, when dinosaurs lived on Earth, and threw out bright rays of rock. Some are 1,500 km long.',
    Copernicus: 'A crater nearly 4 km deep, with walls like a staircase and mountains in the middle. It is about 800 million years old.',
    'Mare Tranquillitatis': 'The Sea of Tranquility. In its southwest corner, on July 20, 1969, people walked on the Moon for the first time.',
    'Mare Imbrium':
      'The Sea of Rains. Something huge hit here 3.9 billion years ago. Lava later filled the hole, and the mountains around it are the rim.',
    'Montes Apenninus':
      'Mountains more than 5 km high, on the rim of the giant impact that made the Sea of Rains. They did not grow slowly like mountains on Earth. They rose in minutes.',
    'Mare Orientale':
      'The Eastern Sea, the middle of a bullseye 930 km wide: rings of mountains around one giant impact. It lies right on the edge of the side we see, so from Earth we only ever glimpse its rim.',
    Shackleton:
      'The Moon’s south pole is on its rim. The Sun has not shone on its floor for more than a billion years, so ice may have collected there. That is why everyone wants to land nearby.',
    'Vallis Schröteri': 'The widest winding valley on the Moon, up to 10 km across. Lava cut it.',
    'Rupes Recta':
      'The Straight Wall. Along a line more than 100 km long, the ground on one side dropped by about 300 meters. When the Sun is low it looks like a stroke of a pen.',
    'Oceanus Procellarum': 'The Ocean of Storms, the biggest of the dark plains, 2,600 km from end to end. All of them are old lava. People once took them for real seas.',
    'Mare Serenitatis': 'The Sea of Serenity. The last people on the Moon, the crew of Apollo 17, landed at its edge in 1972.',
    'Mare Crisium': 'The Sea of Crises, an oval plain with mountains all around. You can pick it out with your own eyes, near the edge of the full Moon.',
    'Mare Fecunditatis': 'The Sea of Fertility. In 1970 the Soviet craft Luna 16 scooped up soil here and flew it home, the first robot to do that.',
    'Mare Nectaris': 'The Sea of Nectar. The cliff to its southwest, Rupes Altai, is a piece of the rim of the giant crater it lies in.',
    'Mare Nubium': 'The Sea of Clouds. A straight cliff more than 100 km long, Rupes Recta, runs across its eastern part.',
    'Mare Humorum': 'The Sea of Moisture, a round plain of lava with the cracked crater Gassendi on its northern shore.',
    'Mare Cognitum': 'The Known Sea. It got its name in 1964, after Ranger 7 sent back the first close-up photos of the Moon on its way to crash here.',
    'Mare Frigoris': 'The Sea of Cold, a strip of lava 1,400 km long across the far north.',
    'Mare Insularum': 'The Sea of Islands. The great crater Copernicus stands at its eastern end.',
    'Mare Moscoviense': 'The Sea of Moscow, one of the few dark plains on the far side. Nobody knew of it until the Soviet craft Luna 3 flew around the Moon in 1959.',
    'Mare Ingenii': 'The Sea of Cleverness, on the far side. Pale swirls cross it, where the ground is magnetic.',
    'Mare Smythii': 'Smyth’s Sea, named after an English astronomer. It lies right on the edge of the side we see.',
    'Mare Marginis': 'The Sea of the Edge, at the rim of the side we see.',
    'Mare Australe': 'The Southern Sea: many small plains of lava side by side, in and between old craters.',
    'Mare Humboldtianum': 'Humboldt’s Sea, named after the explorer Alexander von Humboldt.',
    'Sinus Iridum': 'The Bay of Rainbows: half of a crater, whose other half sank under the lava of the Sea of Rains.',
    'Sinus Medii': 'The Central Bay. It is the middle of the side we see, so from here Earth is always overhead.',
    'Sinus Lunicus': 'The Bay of Luna. In 1959 Luna 2 hit the ground near here, the first thing people ever sent to another world.',
    Plato: 'A crater with a floor of smooth, dark lava. Even small binoculars show it.',
    Aristarchus: 'The brightest of the big craters on the side we see. You can even make it out on the dark part of a crescent Moon, lit only by light from Earth.',
    Kepler: 'A young crater with bright rays, named after Johannes Kepler, who worked out how the planets move.',
    Clavius: 'One of the biggest craters on the side we see. The film “2001” has a base here. In 2020 a telescope on an airplane found water in its soil.',
    Grimaldi: 'A crater filled with lava, one of the darkest places on the Moon.',
    Gassendi: 'A crater on the shore of the Sea of Moisture, with a floor full of cracks.',
    Theophilus: 'A deep crater with walls like a staircase and a group of mountains in the middle.',
    Langrenus: 'A big crater near the eastern edge, with bright walls and two mountains in the middle.',
    Petavius: 'A big crater with a great crack, which runs from the mountains in its middle straight to the wall.',
    Ptolemaeus: 'An old crater, worn down by billions of years of smaller hits, near the middle of the side we see.',
    Alphonsus: 'In 1965 Ranger 9 crashed here on purpose, while people watched its pictures live on television.',
    Eratosthenes: 'A crater named after the Greek scholar who first measured the size of Earth.',
    Shoemaker: 'Named after Gene Shoemaker, who worked out how craters are made. In 1999 a craft that carried some of his ashes was crashed here.',
    Cabeus: 'In 2009 NASA crashed an empty rocket into its dark floor on purpose, and found water ice in the dust that flew up.',
    Tsiolkovskiy: 'A crater with a black floor of lava, on the far side. It stood out on the very first photos of that side, in 1959.',
    Apollo: 'One of the biggest craters on the far side, named in honor of the Apollo missions. In 2024 Chang’e 6 landed in it and brought home the first rocks from that side.',
    'Von Kármán': 'In 2019 China’s Chang’e 4 came down here, the first landing on the far side.',
    Daedalus: 'Near the middle of the far side, where the whole Moon blocks the radio noise from Earth. Astronomers dream of a radio telescope here.',
    Korolev: 'A giant crater on the far side, named after Sergei Korolev, who led the Soviet space program in secret.',
    Hertzsprung: 'One of the biggest craters on the far side, with a second ring inside the first.',
    Schrödinger: 'A giant crater near the south pole. The rocks thrown out of it cut two canyons as deep as the Grand Canyon, in about ten minutes.',
    'Vallis Schrödinger': 'A canyon as deep as the Grand Canyon, cut in minutes by rocks thrown out of the crater Schrödinger.',
    'Vallis Planck': 'A canyon as deep as the Grand Canyon, cut in minutes by rocks thrown out of the crater Schrödinger.',
    Aitken: 'It lies on the northern rim of the Moon’s biggest crater, which is 2,500 km wide and reaches all the way to the south pole.',
    'Giordano Bruno': 'One of the freshest craters of its size. Its bright rays have had little time to fade.',
    'Rima Hadley': 'A winding channel cut by running lava. The crew of Apollo 15 drove along its edge in 1971, in the first car on the Moon.',
    'Mons Huygens': 'The tallest mountain on the Moon, about 5.5 km from its foot to its top.',
    'Mons Hadley': 'A mountain more than 4 km high. Apollo 15 landed near its foot.',
    'Mons Rümker': 'A cluster of old volcanoes. China’s Chang’e 5 landed on the plain nearby in 2020, and brought home the youngest Moon rocks anyone had seen.',
    'Mons Mouton': 'A mountain with a flat top near the south pole, named after Melba Mouton, a NASA mathematician.',
    'Montes Alpes': 'The lunar Alps. A straight valley, Vallis Alpes, cuts right through them.',
    'Vallis Alpes': 'A valley through the lunar Alps, nearly as straight as a road and up to 10 km wide.',
    'Rupes Altai': 'A curved cliff, part of the rim of the giant crater that holds the Sea of Nectar.',
    'Catena Davy': 'A row of small craters in a straight line. Something broke into pieces on its way in, and they hit one after the other.',
    Messier: 'Something hit here at such a low angle that it left an oval crater. It probably bounced on and made the second one, Messier A.',
    'Reiner Gamma': 'A pale swirl on flat ground, as if painted there. The ground is magnetic, which may keep the solar wind from darkening it.',
  },
  mars: {
    'Olympus Mons': 'The tallest volcano known, about 22 km high, two and a half times Everest. It is so wide that, standing on it, you could not see its foot.',
    'Valles Marineris': 'A crack in the planet, nearly 4,000 km long and up to 7 km deep. On Earth it would reach from New York to Los Angeles.',
    Gale: 'Once a lake. Curiosity landed here in 2012, and is climbing the mountain in the middle, Aeolis Mons.',
    Jezero: 'A river once ran into a lake here and left a delta. Perseverance has been searching the old mud for signs of life since 2021.',
    'Planum Boreum': 'The northern ice cap: water ice up to 3 km thick, with a coat of dry ice in winter. Canyons spiral through it.',
    'Hellas Planitia': 'A giant impact crater more than 7 km deep. The bottom is the lowest place on Mars, and has its thickest air.',
    'Noctis Labyrinthus': 'The Labyrinth of the Night, a maze of canyons where the ground pulled apart.',
    'Cydonia Mensae': 'In a photo from 1976, one of these hills looked like a face. Sharper photos showed a hill.',
    'Planum Australe': 'The southern ice cap. Part of it is dry ice that stays frozen all summer.',
    'Tharsis Montes': 'Three giant volcanoes in a row: Arsia Mons, Pavonis Mons and Ascraeus Mons.',
    'Ascraeus Mons': 'The second-tallest volcano on Mars, 18 km high.',
    'Pavonis Mons': 'A volcano 14 km high, right on the equator.',
    'Arsia Mons': 'A volcano nearly 18 km high. For months every year, a cloud of ice streams from its side each morning, up to 1,800 km long.',
    'Elysium Mons': 'A volcano about 13 km high, which stands by itself on a plain.',
    'Alba Mons': 'The widest volcano of all. Its lava reaches more than 2,000 km, yet it is less than 7 km high.',
    'Argyre Planitia': 'The floor of a giant impact crater, about four billion years old.',
    'Isidis Planitia': 'The floor of a huge old crater. Britain’s little lander Beagle 2 has sat here in silence since Christmas Day 2003.',
    'Utopia Planitia': 'The floor of one of the biggest impact craters known, 3,300 km across. Viking 2 and China’s rover Zhurong landed here. In Star Trek, the Enterprise is built above it.',
    'Chryse Planitia': 'The Plains of Gold, where giant floods once drained. Viking 1 landed here in 1976, the first craft to go on working on Mars.',
    'Acidalia Planitia': 'A dark plain in the north. In the film “The Martian”, the stranded astronaut lives here.',
    'Amazonis Planitia': 'One of the smoothest places known in the solar system, covered in young lava.',
    'Arcadia Planitia': 'A smooth plain with ice just under the ground, and so a likely place for people to land one day.',
    'Elysium Planitia': 'A plain of young lava near the equator. InSight listened to marsquakes here from 2018 to 2022.',
    'Cerberus Fossae': 'Cracks in the ground where many of the marsquakes felt by InSight began.',
    'Vastitas Borealis': 'The great northern plain, the lowest and flattest part of Mars. It may once have been the floor of an ocean.',
    'Meridiani Planum': 'In 2004 the rover Opportunity found that this ground had once been soaked with water. It drove 45 km across the plain in 14 years.',
    'Syrtis Major Planum': 'The first marking anyone drew on another planet: Christiaan Huygens sketched it in 1659. It is a low volcano, and the wind keeps its dark sand clear of dust.',
    'Aeolis Mons': 'Also called Mount Sharp, more than 5 km high. Its layers recorded how Mars dried out. Curiosity has been reading them from the bottom up since 2014.',
    Gusev: 'The rover Spirit landed here in 2004, hoping for an old lake bed, and found lava. Later, up in the hills, it found signs of hot springs.',
    Eberswalde: 'It holds one of the best-preserved river deltas on Mars, so a river must have run here for a long time.',
    Korolev: 'A crater filled with water ice nearly 2 km thick, which never melts. Cold air settles over it and keeps it frozen.',
    Galle: 'Hills inside this crater draw a smiling face.',
    'Ares Vallis': 'A channel cut by gigantic floods. Pathfinder and its small rover Sojourner landed at its mouth in 1997.',
    'Kasei Valles': 'One of the biggest channels on Mars, cut by floods of water, and maybe of lava too.',
    'Olympia Undae': 'The biggest field of sand dunes on Mars, curled around the northern ice.',
  },
  mercury: {
    'Caloris Planitia': 'One of the biggest impacts known, 1,500 km wide. The shock ran right through the planet and broke up the ground on the other side.',
    Hokusai: 'A young crater whose bright rays reach a third of the way around the planet. It is named after the Japanese artist who drew the Great Wave.',
    Rembrandt: 'A giant impact crater that nobody had seen until MESSENGER flew past in 2008.',
    'Enterprise Rupes': 'A cliff more than 800 km long. Mercury has shrunk as it cooled, and its crust has wrinkled like an old apple.',
    'Pantheon Fossae': 'Hundreds of cracks that spread out from one point, like the legs of a spider.',
    Kuiper: 'A bright young crater, named after Gerard Kuiper, who studied the planets and died just before the first craft got here.',
    Rachmaninoff: 'A crater with two rings. Its floor is the lowest ground on Mercury.',
    Beethoven: 'One of the biggest craters in the solar system. Mercury’s craters are named after artists, writers and composers.',
    Prokofiev: 'Near the north pole. Part of its floor never sees the Sun, and there is ice there, on a planet hot enough to melt lead.',
    'Borealis Planitia': 'A plain of lava that covers the far north, and 6% of the planet.',
    'Discovery Rupes': 'A cliff up to 2 km high, pushed up as the planet cooled and shrank.',
  },
  pluto: {
    'Sputnik Planitia': 'The left half of Pluto’s heart, a plain of frozen nitrogen 1,000 km wide. It slowly turns over like thick soup, which wipes out every crater.',
    'Tombaugh Regio': 'Pluto’s heart. It is named after Clyde Tombaugh, who found Pluto in 1930, when he was 24.',
    'Tenzing Montes': 'Mountains of water ice up to 6 km high, the tallest on Pluto. They are named after Tenzing Norgay, one of the first two people on top of Everest.',
    'Wright Mons': 'About 4 km high and 150 km wide. It may be a volcano that erupted ice.',
    Burney: 'Named after Venetia Burney, who suggested the name Pluto over breakfast in 1930, when she was eleven.',
    'Tartarus Dorsa': 'Blades of frozen methane, hundreds of meters tall.',
    'Hillary Montes': 'Mountains of water ice named after Edmund Hillary, one of the first two people on top of Everest.',
    'Al-Idrisi Montes': 'Blocks of water ice the size of mountains, jammed together on the shore of a frozen plain.',
    'Piccard Mons': 'A wide mountain with a deep hole in the top. It may be a volcano that erupted ice.',
  },
};

/** Craft that came down on another world and worked there: name, place, day (in world time) and story. Coordinates: see THIRD-PARTY.txt. */
export const LANDINGS = {
  moon: [
    ['Apollo 11', 0.6742, 23.4731, '1969-07-20', 'Neil Armstrong and Buzz Aldrin walked here for two and a half hours, while Michael Collins circled above. The bottom half of their lander is still here.'],
    ['Apollo 12', -3.0128, -23.4219, '1969-11-19', 'Pete Conrad and Alan Bean landed within walking distance of Surveyor 3, took off its camera and brought it home.'],
    ['Apollo 14', -3.6459, -17.4719, '1971-02-05', 'Alan Shepard and Edgar Mitchell pulled a cart uphill to look for the rim of a crater. Before he left, Shepard hit two golf balls.'],
    ['Apollo 15', 26.1324, 3.6333, '1971-07-30', 'David Scott and James Irwin brought the first car, and drove 28 km between mountains and a channel cut by lava.'],
    ['Apollo 16', -8.9734, 15.5011, '1972-04-21', 'John Young and Charles Duke were the first people in the Moon’s highlands. They expected volcanoes, and found rock smashed by impacts.'],
    ['Apollo 17', 20.1911, 30.7723, '1972-12-11', 'Eugene Cernan and Harrison Schmitt, a geologist, stayed for three days. Nobody has walked on the Moon since.'],
    ['Luna 2', 30, 0, '1959-09-13', 'The first thing people ever sent to another world. It hit the ground at 12,000 km an hour. Where exactly is not known.'],
    ['Luna 9', 7.13, -64.37, '1966-02-03', 'The first soft landing on the Moon, and the first photos from its ground. Some had feared that a craft would sink into deep dust.'],
    ['Luna 16', -0.5137, 56.3638, '1970-09-20', 'The first robot to bring home soil from another world: 101 grams of it.'],
    ['Lunokhod 1', 38.2376, -35.0016, '1970-11-17', 'The first rover on another world. A crew in the Soviet Union drove it for ten months. Scientists still bounce lasers off its mirror.'],
    ['Luna 20', 3.7863, 56.6242, '1972-02-21', 'A Soviet robot that drilled into the highlands and flew a little of the soil home.'],
    ['Lunokhod 2', 25.9994, 30.4076, '1973-01-15', 'A Soviet rover that drove 39 km in four months, a record for another world that stood for 41 years.'],
    ['Luna 24', 12.7142, 62.2129, '1976-08-18', 'It drilled two meters down and brought the soil home. After it, nothing landed softly on the Moon for 37 years.'],
    ['Surveyor 1', -2.4745, -43.3398, '1966-06-02', 'America’s first soft landing on another world. It sent back 11,000 photos.'],
    ['Surveyor 3', -3.0162, -23.418, '1967-04-20', 'It dug trenches in the soil. Two and a half years later the crew of Apollo 12 came to visit.'],
    ['Surveyor 5', 1.4551, 23.1943, '1967-09-11', 'The first craft to test what the soil of another world is made of.'],
    ['Surveyor 6', 0.4742, -1.4275, '1967-11-10', 'It fired its engines again and hopped 2.5 meters to the side, the first takeoff from the Moon.'],
    ['Surveyor 7', -40.9812, -11.5127, '1968-01-10', 'The last of the Surveyors came down among the rocks thrown out by the crater Tycho.'],
    ['Chang’e 3', 44.1214, -19.5117, '2013-12-14', 'China’s first landing, and the first by anyone in 37 years. It brought a rover, Yutu, the Jade Rabbit.'],
    ['Chang’e 4', -45.4561, 177.5885, '2019-01-03', 'The first landing on the far side. Earth never rises here, so a second craft beyond the Moon passes the signals on.'],
    ['Chang’e 5', 43.0576, -51.9161, '2020-12-01', 'It brought home 1.7 kg of young lava, the first Moon rocks in 44 years.'],
    ['Chang’e 6', -41.6385, -153.9852, '2024-06-01', 'It brought home the first rocks from the far side, almost 2 kg of them.'],
    ['Chandrayaan-3', -69.3741, 32.32, '2023-08-23', 'India’s first landing, and the first of anyone so far south. Its rover Pragyan drove about 100 meters.'],
    ['SLIM', -13.316, 25.251, '2024-01-19', 'Japan’s first landing, 55 meters from its target. It ended up on its nose, and still woke up after three freezing nights.'],
    ['Odysseus', -80.13, 1.44, '2024-02-22', 'The first landing by a private company. It broke a leg, tipped over, and worked for a week lying down.'],
    ['Blue Ghost', 18.562, 61.81, '2025-03-02', 'The first private craft to land upright and finish its whole job. It filmed Earth covering the Sun, as seen from the Moon.'],
    ['Athena', -84.7906, 29.1957, '2025-03-06', 'It landed closer to the south pole than any craft before it, but on its side in a small crater. Its batteries ran out within a day.'],
  ],
  mars: [
    ['Curiosity', -4.5895, 137.4417, '2012-08-06', 'A rover the size of a car, lowered from a hovering crane. This is where it touched down. It has been climbing the mountain to the south ever since.', 'curiosity'],
    ['Perseverance', 18.4457, 77.4508, '2021-02-18', 'It brought the small helicopter Ingenuity, the first aircraft to fly on another world. This is where it touched down.', 'perseverance'],
    ['Viking 1', 22.269, -47.951, '1976-07-20', 'The first craft to go on working on Mars. It was built for 90 days and lasted six years. Its test for life gave an answer that people still argue about.'],
    ['Viking 2', 47.668, 134.28, '1976-09-03', 'It photographed frost on the ground, and worked for three and a half years.'],
    ['Pathfinder', 19.095, -33.253, '1997-07-04', 'It bounced to a stop inside airbags, then let out Sojourner, the first rover on Mars, no bigger than a microwave oven.'],
    ['Beagle 2', 11.5265, 90.4295, '2003-12-25', 'A small British lander that never called home. Eleven years later it was found in photos taken from orbit: it had landed safely, but not unfolded all the way.'],
    ['Spirit', -14.5692, 175.4729, '2004-01-04', 'Built for 90 days, it drove for more than five years, until it got stuck in soft sand.'],
    ['Opportunity', -1.9462, -5.5266, '2004-01-25', 'Built for 90 days, it drove 45 km in 14 years, until a dust storm in 2018 shut out the Sun.'],
    ['Phoenix', 68.22, -125.75, '2008-05-25', 'It landed in the far north, dug a few centimeters down, and touched water ice.'],
    ['InSight', 4.5024, 135.6234, '2018-11-26', 'It stood still and listened. In four years it felt more than 1,300 marsquakes, which showed what Mars is like inside.'],
    ['Zhurong', 25.066, 109.925, '2021-05-14', 'China’s first rover on Mars. It drove almost 2 km in a year, then never woke from its winter sleep.'],
  ],
  titan: [
    ['Huygens', -10.3, 167.7, '2005-01-14', 'The farthest landing ever. For two and a half hours Huygens hung from its parachutes and photographed channels cut by methane rain. Then it sat on damp sand among round pebbles of ice, and called for more than an hour.'],
  ],
};

/** What to look for from orbit: name, place, width in km, what it is, and its story. */
export const EARTH = [
  ['Richat Structure', 21.12, -11.4, 45, 'Rings of rock in Mauritania', 'Astronauts call it the Eye of the Sahara. It is a dome of rock that wind and rain have worn down in rings.'],
  ['Mount Everest', 27.988, 86.925, 60, 'Mountain in Nepal and China', 'The highest place on Earth, 8,849 meters above the sea, and still rising a few millimeters a year.'],
  ['Grand Canyon', 36.15, -112.2, 160, 'Canyon in the United States', 'The Colorado River cut it, 446 km long and more than a kilometer and a half deep.'],
  ['Nile Delta', 30.9, 31.1, 260, 'River delta in Egypt', 'Green where the river spreads out, and desert where it doesn’t. At night it is one of the brightest shapes on Earth.'],
  ['Great Barrier Reef', -18.3, 147.4, 420, 'Coral reef in Australia', 'The biggest thing ever built by living creatures, more than 2,000 km long.'],
  ['Lake Baikal', 53.5, 108, 640, 'Lake in Russia', 'The deepest lake in the world, at 1,642 meters. It holds about a fifth of all the fresh water in lakes and rivers.'],
  ['Bahamas', 24.4, -77.6, 330, 'Islands in the Atlantic', 'The pale water is only a few meters deep. The dark tongue in the middle drops to almost 2 km.'],
  ['Salar de Uyuni', -20.13, -67.5, 140, 'Salt flat in Bolivia', 'The biggest salt flat in the world. After rain, it becomes a mirror 100 km wide.'],
  ['Manicouagan', 51.38, -68.7, 80, 'Crater lake in Canada', 'A lake in the shape of a ring, left by something about 5 km wide that hit here 214 million years ago.'],
  ['Aral Sea', 45, 59.6, 350, 'Dry lake in Kazakhstan and Uzbekistan', 'Once the fourth-biggest lake in the world. Its rivers were led away to water cotton, and most of it dried up.'],
  ['Meeting of the Waters', -3.14, -59.9, 70, 'Rivers in Brazil', 'A dark river, the Rio Negro, and the pale Amazon run side by side for kilometers before they mix.'],
  ['Namib Sand Sea', -24.7, 15.3, 330, 'Desert in Namibia', 'Dunes up to 300 meters high, right beside a cold ocean.'],
  ['Okavango Delta', -19.3, 22.9, 180, 'River delta in Botswana', 'A river that never reaches the sea. It spreads out in the desert, feeds elephants and lions, and dries up.'],
  ['Vatnajökull', 64.4, -16.8, 140, 'Ice cap in Iceland', 'Ice up to a kilometer thick, with active volcanoes under it.'],
  ['Strait of Gibraltar', 35.97, -5.6, 90, 'Between Spain and Morocco', 'Fourteen kilometers of water between Europe and Africa.'],
  ['Dead Sea', 31.5, 35.48, 90, 'Lake in Israel, Jordan and the West Bank', 'Its shore is the lowest dry land on Earth, more than 430 meters below the sea, and it sinks by about a meter a year.'],
  ['Mount Fuji', 35.36, 138.73, 50, 'Volcano in Japan', 'The highest mountain in Japan, 3,776 meters. Its last eruption began in December 1707 and threw ash all the way to Tokyo.', 283030],
  ['Kilimanjaro', -3.07, 37.35, 70, 'Volcano in Tanzania', 'The highest mountain in Africa, 5,895 meters. There is still a little ice on top, close to the equator.'],
  ['Mount Etna', 37.75, 14.99, 50, 'Volcano in Italy', 'The most active volcano in Europe. People have written about its eruptions for more than 2,500 years.', 211060],
  ['Hawaii', 19.6, -155.5, 150, 'Island in the Pacific', 'Five volcanoes that grew together. Measured from the sea floor, Mauna Kea is taller than Everest.'],
  ['Ganges Delta', 22.1, 89.6, 380, 'River delta in Bangladesh and India', 'The biggest river delta in the world. Its coast is a flooded forest where tigers live.'],
  ['Lena Delta', 72.6, 126.6, 330, 'River delta in Russia', 'It lies frozen for more than half of the year, then blooms.'],
  ['Mississippi Delta', 29.3, -89.4, 150, 'River delta in the United States', 'The river has built it like the foot of a bird, out into the Gulf.'],
  ['Lake Chad', 13.1, 14.3, 200, 'Lake in Africa', 'It shrank by about nine tenths between the 1960s and the 1980s, and has come back only a little. Thousands of years ago it was one of the biggest lakes on Earth.'],
  ['Caspian Sea', 41.9, 50.7, 1200, 'Lake between Europe and Asia', 'The biggest lake in the world. No river leads out of it.'],
  ['Tibetan Plateau', 33, 88, 1900, 'Highland in Asia', 'The roof of the world, on average more than 4,500 meters high. India is still pushing it up.'],
  ['Taklamakan', 38.9, 82.5, 900, 'Desert in China', 'A sea of moving sand. The Silk Road went around it on both sides.'],
  ['Patagonian Ice Field', -49.3, -73.4, 330, 'Glaciers in Chile and Argentina', 'The biggest ice in the southern half of the world, outside Antarctica.'],
  ['Lake Eyre', -28.4, 137.3, 170, 'Salt lake in Australia', 'Most of the time it is a white crust of salt. A few times in a century it fills, and birds arrive in millions.'],
  ['Betsiboka Estuary', -15.9, 46.3, 90, 'River mouth in Madagascar', 'The river runs red with soil, washed off hills that lost their forests.'],
  ['Ross Ice Shelf', -81.5, -175, 950, 'Floating ice in Antarctica', 'A slab of floating ice as big as France, and hundreds of meters thick.'],
  ['South Pole', -90, 0, 900, 'The bottom of the world', 'People live here all year. The Sun is up for six months, then down for six.'],
  ['Greenland', 72.5, -40, 1900, 'Island in the Arctic', 'Ice up to 3 km thick covers most of it. If all of it melted, the sea would rise by about 7 meters.'],
  ['Chicxulub', 21.3, -89.5, 200, 'Buried crater in Mexico', 'Hardly anything shows on the ground, but 66 million years ago something 10 km wide hit here. It ended the time of the dinosaurs.'],
  ['Great Salt Lake', 41.15, -112.6, 150, 'Salt lake in the United States', 'A railway runs across it. The water north of the tracks is saltier, and turns pink.'],
  ['Three Gorges Dam', 30.823, 111.003, 60, 'Dam in China', 'The most powerful power station in the world. The lake behind it is 600 km long.'],
  ['Suez Canal', 30.5, 32.35, 180, 'Canal in Egypt', 'It has saved ships the trip around Africa since 1869.'],
  ['Panama Canal', 9.12, -79.75, 90, 'Canal in Panama', 'Locks lift ships 26 meters up to a lake, and let them down into the other ocean.'],
  ['Galápagos', -0.5, -91, 260, 'Islands of Ecuador', 'Volcanoes far out in the Pacific. The animals here helped Charles Darwin understand evolution.'],
  ['Yellowstone', 44.5, -110.6, 110, 'Volcano in the United States', 'Half of all the geysers in the world. The volcano under them has had three giant eruptions, the last 640,000 years ago.'],
  ['Cape Canaveral', 28.52, -80.62, 60, 'Launch site in the United States', 'Everyone who has been to the Moon left Earth from here.'],
  ['Baikonur', 45.965, 63.305, 90, 'Launch site in Kazakhstan', 'Sputnik, the first satellite, and Yuri Gagarin, the first person in space, left from here.'],
  ['Starbase', 25.997, -97.157, 40, 'Launch site in Texas', 'SpaceX builds and launches Starship here, the biggest rocket ever flown.'],
  ['Jiuquan', 40.96, 100.29, 90, 'Launch site in China', 'China’s astronauts leave for their space station from here, in the Gobi Desert.'],
  ['Kourou', 5.24, -52.77, 60, 'Launch site in French Guiana', 'Europe’s rockets leave from here, near the equator, where Earth’s spin gives them the most help. The Webb telescope did too.'],
];

/** How countries are written in the middle of a sentence, where our list of cities writes them another way. */
const COUNTRY = {
  'United States of America': 'the United States',
  'Hong Kong S.A.R.': 'Hong Kong',
  'Macau S.A.R': 'Macau',
  'Federated States of Micronesia': 'Micronesia',
  'Guinea Bissau': 'Guinea-Bissau',
  'Sao Tome and Principe': 'São Tomé and Príncipe',
  Curacao: 'Curaçao',
  eSwatini: 'Eswatini',
};
/** The name of a country in the middle of a sentence. */
export const inside = country =>
  COUNTRY[country] ??
  country.replace(/^The /, 'the ').replace(/^(?=United |Philip|Nether|Domini(can)? ?R|Central A|Mald|Solo|Marsh|Como|Seych|Vati|.* Islands$)/, 'the ');
const round = people =>
  people >= 9.95e6 ? `${Math.round(people / 1e6)} million` : people >= 1e6 ? `${+(people / 1e6).toFixed(1)} million` : (+people.toPrecision(2)).toLocaleString('en');

/**
 * What a landmark is, in a word or two, and what there is to say about it. A landmark has a name and a `world`, and either `people` (a
 * city, or a small town in a wide land if it is 0), `landed` (the day a craft came down), a `near` (a small crater named after its neighbor), a `number` (a volcano), or a kind of
 * place as its `code`.
 */
export function describe(m) {
  const { world, name, code, km, near, landed, people, country, region, what, text } = m;
  if (landed) return { what: 'Landing site', text: [text] };
  if (people !== undefined) {
    const place = [region !== name && region.replace(/^(?=North.* Territor)/, 'the '), country !== name && inside(country)].filter(Boolean).join(', ');
    if (!people) {
      const kind = country === 'Antarctica' ? 'station' : 'town';
      return { what: `${kind === 'town' ? 'Town' : 'Station'} in ${inside(country)}`, text: [`A ${kind} in ${place}, far from any bigger one.`] };
    }
    return {
      what: place ? `City in ${inside(country)}` : 'City',
      text: [`${place ? `A city in ${place}. ` : ''}About ${round(people)} people live in and around it.`],
    };
  }
  if (what) return { what, text: [text] };
  if (m.number) return describeVolcano(m);
  const wide = km && (km < 10 ? km : Math.round(km)).toLocaleString('en');
  if (near)
    return {
      what: 'Small crater',
      text: [`A crater ${wide} km wide. The small ones have no names of their own. They borrow one from a neighbor, ${near} in this case, and add a letter.`],
    };
  const [kind, plain] = LOCALLY[world]?.[code] ?? (SEVERAL.test(name) ? MANY[code] : null) ?? KINDS[code] ?? KINDS.AA,
    story = SIGHTS[world]?.[name],
    means = world === 'moon' && MEANS[name];
  return { what: kind, text: [story ?? `${means ? `${means}. ` : ''}${wide ? plain.replace('{km}', wide) : `${kind}.`}`] };
}
/** The big crater that a small one is named after: Tycho for Tycho A, and Gerard for Gerard Q Inner. */
export const neighborOf = name => name.replace(/ \p{Lu}{1,2}( (Inner|Outer))?$/u, '');
/** What a sea on the Moon is called in English, for those who look for it that way. */
export const inEnglish = ({ world, code, name }) =>
  world === 'moon' && /^(ME|OC|SI|LC|PA)$/.test(code) ? (MEANS[name] ?? SIGHTS.moon[name])?.match(/^(?:The )?([^.,:]+)/)[1] : null;
