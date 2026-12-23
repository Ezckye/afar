// What to say about the moons of other planets, and the places on them. Sizes, distances and times to go around come from js/moons.js.

/** `line` is for lists. `unseen` is about the plain gray parts of a map: nobody has photographed those yet. */
export const MOONS = {
  phobos: {
    line: 'A dark lump, slowly falling toward Mars',
    text: [
      'A lump of dark rock and rubble that races around Mars three times a day. That is faster than Mars turns, so it rises in the west and sets in the east. Every century it comes 1.8 meters closer. Within 50 million years it will crash, or break up into a ring.',
    ],
    facts: [
      ['Size', '26 by 23 by 18 km'],
      ['Found by', 'Asaph Hall in 1877'],
      ['You would weigh', 'Less than an apple does on Earth'],
    ],
  },
  deimos: {
    line: 'The little one, buried in dust',
    text: [
      'The smaller moon of Mars, so deep in dust that its craters are half buried. It goes around almost as slowly as Mars turns, so from the ground it hangs in the sky for more than two days before it sets.',
    ],
    facts: [
      ['Size', '16 by 12 by 10 km'],
      ['Found by', 'Asaph Hall in 1877, six nights before Phobos'],
    ],
  },
  io: {
    line: 'The most volcanic world we know',
    text: [
      'The most volcanic world we know. Jupiter and the other moons pull it back and forth, so hard that the ground rises and falls by up to 100 meters. That keeps it molten inside, and hundreds of volcanoes let the heat out. The yellow, orange and white are sulfur. Lava has buried every crater.',
    ],
    facts: [
      ['Temperature', '−130 °C, but over 1,000 °C in the lava'],
      ['Found by', 'Galileo Galilei in 1610'],
      ['You would weigh', '18% of what you do here'],
    ],
  },
  europa: {
    line: 'An ocean under cracked ice',
    text: [
      'A shell of ice, crossed by cracks thousands of kilometers long and with hardly a crater on it. Under it lies an ocean with about twice as much water as all of Earth’s. That makes it one of the best places to look for life. The craft Europa Clipper gets here in 2030.',
    ],
    facts: [
      ['Temperature', '−160 °C at the equator'],
      ['Found by', 'Galileo Galilei in 1610'],
      ['You would weigh', '13% of what you do here'],
    ],
  },
  ganymede: {
    line: 'The biggest moon of all',
    text: [
      'The biggest moon of all, bigger than the planet Mercury, and the only one with a magnetic field of its own. That gives it auroras. The dark ground is about four billion years old. The pale ground is ice that was pulled apart into grooves. In the 2030s Europe’s Juice will circle it, the first craft to orbit any moon but ours.',
    ],
    facts: [
      ['Temperature', '−180 to −110 °C by day'],
      ['Found by', 'Galileo Galilei in 1610'],
      ['You would weigh', '15% of what you do here'],
    ],
  },
  callisto: {
    line: 'Nothing but craters',
    text: [
      'The most heavily cratered world of all. Nothing has renewed its ground for four billion years: no volcanoes, no moving ice. Each bright spot is clean ice, dug up when something hit. It is almost as big as Mercury, and may have an ocean deep inside.',
    ],
    facts: [
      ['Temperature', '−140 °C on average'],
      ['Found by', 'Galileo Galilei in 1610'],
      ['You would weigh', '13% of what you do here'],
    ],
  },
  mimas: {
    line: 'The one that looks like the Death Star',
    text: [
      'One of its craters is a third as wide as the moon itself, which makes it look like the Death Star in “Star Wars”. The first photos came in 1980, three years after the film. In 2024 astronomers worked out from tiny wobbles in its path that it hides an ocean under its ice.',
    ],
    facts: [['Found by', 'William Herschel in 1789']],
  },
  enceladus: {
    line: 'Geysers from a hidden ocean',
    text: [
      'The whitest world we know, because fresh ice keeps snowing down on it. The ice comes out of four long cracks near the south pole, the “tiger stripes”, where water from a hidden ocean shoots far out into space. The craft Cassini flew through the spray, and found salt and most of the ingredients for life.',
    ],
    facts: [
      ['Temperature', '−200 °C'],
      ['Found by', 'William Herschel in 1789'],
      ['You would weigh', '1% of what you do here'],
    ],
  },
  tethys: {
    line: 'Almost pure ice, with one huge crater',
    text: [
      'A ball of almost pure water ice, light enough to float. One crater is two fifths as wide as the moon itself, and a canyon runs nearly from pole to pole.',
    ],
    facts: [
      ['Temperature', '−187 °C'],
      ['Found by', 'Giovanni Cassini in 1684'],
    ],
  },
  dione: {
    line: 'Streaked with cliffs of ice',
    text: [
      'Bright streaks run across one side of it. They were a riddle until the craft Cassini came close, and saw cliffs of clean ice, some of them hundreds of meters high, where the ground has cracked.',
    ],
    facts: [
      ['Temperature', '−186 °C'],
      ['Found by', 'Giovanni Cassini in 1684'],
    ],
  },
  rhea: {
    line: 'Saturn’s second-biggest moon',
    text: [
      'Saturn’s second-biggest moon, a frozen mix of three parts ice and one part rock, with craters on top of craters. The craft Cassini found the faintest trace of air around it, made of oxygen and carbon dioxide.',
    ],
    facts: [
      ['Temperature', '−174 °C in the Sun, −220 °C in the shade'],
      ['Found by', 'Giovanni Cassini in 1672'],
      ['You would weigh', '3% of what you do here'],
    ],
  },
  titan: {
    line: 'Thick orange air, and lakes of methane',
    text: [
      'The only moon with thick air, and the only other world with rain, rivers and lakes. They are liquid methane, because water here is as hard as rock. The probe Huygens landed in 2005. A drone the size of a car, Dragonfly, should get here in 2034.',
      'Orange haze hides the ground from human eyes. It thins out here as you come closer, to show what the craft Cassini saw in infrared light.',
    ],
    facts: [
      ['Temperature', '−180 °C'],
      ['Air pressure', '1.5 times Earth’s'],
      ['Found by', 'Christiaan Huygens in 1655'],
      ['You would weigh', '14% of what you do here'],
    ],
  },
  iapetus: {
    line: 'Half black, half white',
    text: [
      'One half is as dark as coal, and the other as bright as snow. Giovanni Cassini, who found it, could only see it on one side of Saturn. Dark dust from another moon lands on the front. The dust warms up in the Sun and the ice under it evaporates, which leaves the ground there darker still. A ridge about 10 km high runs along the equator, like the seam of a walnut.',
    ],
    facts: [
      ['Temperature', '−143 °C on the dark side, −173 °C on the bright side'],
      ['Found by', 'Giovanni Cassini in 1671'],
      ['You would weigh', '2% of what you do here'],
    ],
  },
  miranda: {
    line: 'Patched together from odd pieces',
    text: [
      'It looks as if someone took it apart and put it back together in a hurry. Ovals of ridges as wide as a country lie right next to old, cratered ground. One of its cliffs may be the tallest anywhere.',
    ],
    facts: [
      ['Found by', 'Gerard Kuiper in 1948'],
      ['You would weigh', 'Less than 1% of what you do here'],
    ],
  },
  ariel: {
    line: 'The brightest moon of Uranus',
    text: [
      'The brightest of Uranus’s moons, with the youngest ground. Its ice was pulled apart into long, deep valleys. Something once flowed over their floors and left them smooth.',
    ],
    facts: [['Found by', 'William Lassell in 1851']],
  },
  umbriel: {
    line: 'The darkest, with one bright ring',
    text: [
      'The darkest of Uranus’s big moons, old and full of craters. Nobody knows what darkened it. One thing stands out: a bright ring on the floor of a crater near the equator, perhaps frozen carbon dioxide.',
    ],
    facts: [['Found by', 'William Lassell in 1851, the same night as Ariel']],
  },
  titania: {
    line: 'The biggest moon of Uranus',
    text: [
      'The biggest moon of Uranus, not quite half as wide as ours. Canyons cross it, one of them 1,500 km long. The water inside swelled as it froze, and split the ground.',
    ],
    facts: [['Found by', 'William Herschel in 1787, six years after he found Uranus']],
  },
  oberon: {
    line: 'Old, reddish and far out',
    text: [
      'The outermost of Uranus’s big moons, reddish and covered in old craters. Some have a floor of something dark that welled up from below. A mountain at least 6 km high sticks out at the edge of the pictures.',
    ],
    facts: [['Found by', 'William Herschel in 1787, the same night as Titania']],
  },
  triton: {
    line: 'It goes around backwards',
    text: [
      'It goes around Neptune backwards, the only big moon that does. So it was probably a dwarf planet like Pluto, which came too close and was caught. At −235 °C the ground is frozen nitrogen. Even so, the craft Voyager 2 saw geysers here, which shoot dark dust 8 km up.',
    ],
    facts: [
      ['Temperature', '−235 °C'],
      ['Found by', 'William Lassell in 1846, 17 days after Neptune'],
      ['You would weigh', '8% of what you do here'],
    ],
    unseen: 'The plain gray part has never been photographed. Voyager 2 is the only craft that ever came by, on August 25, 1989.',
  },
  charon: {
    line: 'Half as wide as Pluto itself',
    text: [
      'Half as wide as Pluto, and so heavy that the two swing around a point in the space between them. A belt of canyons, twice as deep as the Grand Canyon in places, runs across its middle. The red-brown north pole is stained by gas that escapes from Pluto.',
    ],
    facts: [
      ['Temperature', '−220 °C'],
      ['Found by', 'James Christy in 1978'],
      ['You would weigh', '3% of what you do here'],
    ],
    unseen: 'The plain gray part, in the far south, has never been photographed. It was dark when New Horizons flew by on July 14, 2015, and the Sun won’t be back there for the rest of this century.',
  },
};

const STRIPE = 'One of the four “tiger stripes”, cracks about 130 km long where water from the ocean below shoots out into space.';
const CORONA = 'An oval of ridges and grooves hundreds of kilometers wide. Warm ice probably rose from below here, long ago.';
const SEAM = 'A part of the ridge that runs along the equator like the seam of a walnut. It is about 10 km high.';

/** The places on them with a story. */
export const MOON_SIGHTS = {
  phobos: {
    Stickney:
      'A crater nearly half as wide as Phobos itself. It is named after Angeline Stickney. When her husband Asaph Hall wanted to give up his search for moons of Mars, she sent him back to the telescope.',
    Hall: 'Named after Asaph Hall, who found both moons of Mars within a week in August 1877.',
    Gulliver:
      'Many places here have names from “Gulliver’s Travels”. In that book, in 1726, Jonathan Swift wrote that Mars has two small moons. It was a lucky guess, 151 years before anyone saw them.',
    'Kepler Dorsum': 'A ridge named after Johannes Kepler. In 1610 he misread a riddle from Galileo, and concluded that Mars has two moons. He was right by accident.',
    Limtoc: 'A small crater inside the big one, Stickney.',
  },
  deimos: {
    Voltaire: 'Named after the French writer. In a story from 1752 he gave Mars two moons, 125 years before anyone saw them.',
    Swift: 'Named after Jonathan Swift, who wrote in “Gulliver’s Travels” that Mars has two moons, 151 years before anyone saw them.',
  },
  io: {
    'Loki Patera': 'A lake of lava about 200 km wide, the biggest we know. Every year or two its crust sinks, wave after wave, and fresh lava takes its place.',
    Pele: 'Its plume rose 300 km. In March 1979 Linda Morabito saw it stick out over the edge of Io in a photo from Voyager 1, the first erupting volcano ever seen on another world. The fallout painted a red ring around it.',
    Prometheus: 'Its plume has been there nearly every time a craft has looked, since 1979. The lava under it keeps creeping westward, and takes the plume along.',
    'Tvashtar Paterae': 'A row of volcanoes near the north pole. In 2007 New Horizons flew past on its way to Pluto, and saw a plume about 300 km high here.',
    'Boösaule Montes': 'The highest mountain on Io is among these, about 17 km from foot to top. That is twice Everest. Mountains here are blocks of ground pushed up by the weight of new lava.',
    Amirani: 'A flow of lava more than 300 km long, the longest we have seen moving.',
    'Pillan Patera': 'In 1997 an eruption here covered an area as big as Arizona in dark ash within a few months.',
    Surt: 'In 2001 a telescope in Hawaii saw this volcano erupt with nearly as much heat as all the rest of Io together. It was the most powerful eruption on record.',
  },
  europa: {
    'Conamara Chaos': 'Blocks of ice that broke apart, drifted like icebergs, and froze in again. It is one of the best signs of water below.',
    Pwyll: 'One of the youngest craters here. Its bright rays of clean ice reach out for more than 1,000 km.',
    'Thera Macula': 'The ground has sunk here and broken up. There may be a lake inside the ice, only a few kilometers down.',
    'Cilicia Flexus': 'A crack that grew in arcs. Each arc is the work of a single day on Europa, 85 hours long, as Jupiter’s pull rose and fell.',
    Tyre: 'Rings around the spot where something hit, probably so hard that it broke through the ice.',
    'Agenor Linea': 'A bright, white band nearly 1,500 km long. Most lines on Europa are brown, and nobody quite knows why this one is not.',
  },
  ganymede: {
    'Galileo Regio': 'The largest piece of old, dark ground. It is named after Galileo Galilei, who found Jupiter’s four big moons in January 1610. They were the first moons ever seen around another planet.',
    'Uruk Sulcus': 'Pale ground, grooved like a plowed field, where the ice was pulled apart.',
    Osiris: 'A young crater with bright rays of clean ice.',
    'Enki Catena': 'Thirteen craters in a row. Jupiter had torn a comet to pieces, and they hit one after another.',
    Gilgamesh: 'The middle of a giant impact in the far south, with rings of cliffs all around.',
    'Memphis Facula': 'The pale ghost of a crater. The ice under it was soft, and its walls sank back until it was flat.',
  },
  callisto: {
    Valhalla: 'The biggest bullseye anywhere. Something hit here billions of years ago, and rings of ridges reach out for 1,900 km from the bright middle.',
    Asgard: 'The second-biggest set of rings on Callisto, around an old impact.',
    'Gipul Catena': 'A row of craters more than 600 km long. Jupiter probably tore a comet to pieces, and they hit one after another.',
    Doh: 'A crater with a dome of ice in the middle, among the rings of Asgard.',
  },
  mimas: {
    Herschel: 'A third as wide as Mimas itself, with walls 5 km high and a mountain in the middle almost as tall as Everest. A slightly harder hit would have broken the moon to pieces.',
    Arthur: 'Craters here are named after the people around King Arthur, except for the biggest, Herschel.',
  },
  enceladus: {
    'Baghdad Sulcus': `${STRIPE} This one runs right past the south pole.`,
    'Damascus Sulcus': `${STRIPE} This one is among the warmest: about −80 °C, where the ground around it is at −200 °C.`,
    'Cairo Sulcus': STRIPE,
    'Alexandria Sulcus': STRIPE,
    'Ali Baba': 'Places here are named after people and cities in the “Arabian Nights”.',
    Aladdin: 'Places here are named after people and cities in the “Arabian Nights”.',
  },
  tethys: {
    Odysseus: 'A crater two fifths as wide as Tethys itself. The ice has sunk back since, so its floor now curves like the rest of the moon.',
    'Ithaca Chasma': 'A canyon up to 5 km deep and 100 km wide. It runs nearly from the north pole to the south pole, for about 2,000 km.',
    Penelope: 'Places here are named after people in the “Odyssey”. Penelope waited twenty years for her husband Odysseus. Here they lie a third of the way around the moon from each other.',
  },
  dione: {
    'Padua Chasmata': 'Cliffs of clean, bright ice where the ground has cracked. From far away they looked like wisps of cloud.',
    'Eurotas Chasmata': 'Cliffs of clean, bright ice where the ground has cracked. From far away they looked like wisps of cloud.',
    Evander: 'The biggest crater on Dione, in the far south.',
    'Janiculum Dorsa': 'A ridge about 800 km long. The ground has sagged under its weight, so it was soft and warm when the ridge grew. There may have been an ocean below.',
  },
  rhea: {
    Inktomi: 'A young crater with bright rays of fresh ice. Astronomers call it “the Splat”.',
    Tirawa: 'An impact crater so big that it bends with the curve of the moon.',
  },
  titan: {
    'Kraken Mare': 'The biggest sea on Titan, larger than the Caspian Sea and probably more than 300 meters deep. It is liquid methane and ethane.',
    'Ligeia Mare': 'The second-biggest sea, larger than Lake Superior. Cassini’s radar looked right through it and found the bottom 160 meters down.',
    'Ontario Lacus': 'The biggest lake in the south, a little smaller than Lake Ontario.',
    'Shangri-La': 'A dark region of sand dunes. The sand is not rock but something like soot, which falls out of the haze.',
    Selk: 'The goal of Dragonfly, a drone that should land on the dunes south of it in 2034 and hop closer. Water once melted here, and may have mixed with the stuff that life is made of.',
    Xanadu: 'A bright region as big as Australia, with mountains and rivers of methane. In 1994 Hubble saw it through the haze, before anyone knew what was there.',
    Menrva: 'The biggest crater on Titan. There are few of them, because rain, rivers and sand wear them away.',
    Belet: 'A sea of dunes near the equator, dark with sand that fell out of the haze.',
    Adiri: 'Bright, hilly ground. Huygens came down near its edge, and saw channels where rivers run down from the hills.',
    'Doom Mons': 'It may be a volcano that erupted ice and slush. Mountains here are named after those in the books of J. R. R. Tolkien.',
    'Mithrim Montes': 'The highest mountains on Titan, a little more than 3 km high.',
    'Vid Flumina': 'A river of methane with many arms, more than 400 km long, that runs into Ligeia Mare. Parts of it lie in canyons hundreds of meters deep.',
  },
  iapetus: {
    'Toledo Montes': SEAM,
    'Carcassone Montes': SEAM,
    'Cassini Regio': 'The dark half. It is always in front as Iapetus goes around, so it catches the dust.',
    'Roncevaux Terra': 'Bright, icy ground. Places here have names from the “Song of Roland”, a French poem that is 900 years old.',
    Engelier: 'A giant crater. The hit that made it also wiped out part of an older one next to it, Gerin.',
    Turgis: 'One of the biggest craters on Iapetus, at the edge of the dark half.',
  },
  miranda: {
    'Verona Rupes': 'A cliff of ice between 5 and 20 km high. Nobody has measured it well, but it may be the tallest anywhere. Miranda pulls so weakly that a fall from the top could take 12 minutes.',
    'Inverness Corona': 'A patch of ridges and grooves with sharp corners, nicknamed “the Chevron”.',
    'Arden Corona': CORONA,
    'Elsinore Corona': CORONA,
    Prospero: 'Craters here are named after people in Shakespeare’s “The Tempest”. Miranda is the daughter of Prospero.',
  },
  ariel: {
    'Kachina Chasmata': 'The biggest canyons on Ariel, more than 600 km long.',
    'Sprite Vallis': 'A valley with a smooth floor. Something flowed over it, probably slush from below.',
    Yangoor: 'The biggest crater we know of on Ariel. Ridges that formed later have wiped out a part of it.',
  },
  umbriel: {
    Wunda: 'The one bright thing on this dark moon: a ring on the floor of the crater. It may be frozen carbon dioxide that collected in the cold.',
    Wokolo: 'The biggest crater we know of on Umbriel.',
    Vuver: 'A crater with a bright mountain in the middle.',
  },
  titania: {
    'Messina Chasmata': 'A canyon 1,500 km long, from near the equator almost to the south pole.',
    Gertrude: 'The biggest crater seen on any moon of Uranus. It is named after Hamlet’s mother.',
    'Rousillon Rupes': 'A line of cliffs about 400 km long, where one side of the ground has dropped.',
  },
  oberon: {
    Hamlet: 'Its floor is covered with something dark that welled up from below. Craters here are named after heroes of Shakespeare’s plays.',
    'Mommur Chasma': 'A canyon more than 500 km long.',
    Macbeth: 'A crater named after the hero of Shakespeare’s play, like all of them here.',
  },
  triton: {
    'Uhlanga Regio': 'The bright cap of frozen nitrogen in the south. The dark streaks on it are dust from geysers, blown away by the wind.',
    'Bubembe Regio': 'Pits and ridges that look like the skin of a melon. Nobody has seen ground like it on any other world.',
    Mahilani: 'A geyser that was erupting when Voyager 2 flew past in 1989. Dark dust rose 8 km straight up, then drifted away on the thin wind.',
    Hili: 'A geyser that was erupting when Voyager 2 flew past in 1989.',
    'Ruach Planitia': 'A flat plain with a wall around it, like a frozen lake. Water ice and ammonia probably flooded it.',
    'Leviathan Patera': 'Probably the mouth of a volcano that erupted slush, and flooded the plains around it.',
    Mazomba: 'The biggest impact crater we know of on Triton. There are few, so the ground must be young.',
  },
  charon: {
    'Argo Chasma': 'A canyon on the edge of what New Horizons could see, perhaps 9 km deep.',
    'Mandjet Chasma': 'Part of a belt of canyons that runs across the middle of Charon for more than 1,600 km. The ocean inside froze and swelled, and split the ground.',
    'Kubrick Mons': 'A mountain that stands in a hole, like a castle in its moat. Nobody quite knows how it came about. It is named after Stanley Kubrick, who made the film “2001: A Space Odyssey”.',
    Dorothy: 'The biggest crater on Charon, at the edge of the red pole. It is named after the girl in “The Wizard of Oz”.',
    Nemo: 'Named after the captain of the submarine in “Twenty Thousand Leagues Under the Seas”.',
  },
};
