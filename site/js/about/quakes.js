// What there is to say about great earthquakes, about their waves, and about what those waves told us of the inside of the Earth.
//
// Times, places, depths and magnitudes are from the US Geological Survey's catalog.

/** Great ones to play again, latest first. `deep` is in km. */
export const GREAT = [
  {
    id: 'kamchatka-2025',
    ms: 1753831492483,
    mag: 8.8,
    lat: 52.4948,
    lon: 160.2395,
    deep: 35,
    name: 'Kamchatka, Russia',
    off: 'just off the coast of Kamchatka, Russia',
    line: 'As strong as only two others since 1900, and five were stronger.',
    text: ['It broke the same stretch of sea floor as the giant of 1952. Only five stronger earthquakes have been recorded since 1900.'],
  },
  {
    id: 'japan-2011',
    ms: 1299822384120,
    mag: 9.1,
    lat: 38.297,
    lon: 142.373,
    deep: 29,
    name: 'Tohoku, Japan',
    off: 'under the sea east of Honshu, Japan',
    line: 'The strongest ever recorded in Japan.',
    text: [
      'The strongest ever recorded in Japan. Under the sea, two pieces of the Earth’s crust slid past each other by 30 meters and more, and the tsunami that this set off did most of the harm.',
      'Stations on the coast jumped 4 meters to the east. So much rock moved closer to the middle of the Earth that it has turned a little faster since: the day is 1.8 millionths of a second shorter.',
    ],
  },
  {
    id: 'chile-2010',
    ms: 1267252451530,
    mag: 8.8,
    lat: -36.122,
    lon: -72.898,
    deep: 22.9,
    name: 'Maule, Chile',
    off: 'off the coast of Maule, Chile',
    line: 'It moved a whole city 3 meters to the west.',
    text: ['It moved the city of Concepción 3 meters to the west. Even Buenos Aires, on the other side of the continent, ended up 2.5 cm from where it was.'],
  },
  {
    id: 'sumatra-2004',
    ms: 1104022733450,
    mag: 9.1,
    lat: 3.295,
    lon: 95.982,
    deep: 30,
    name: 'Sumatra, Indonesia',
    off: 'off the west coast of Sumatra, Indonesia',
    line: 'The ground moved by more than a centimeter everywhere on Earth.',
    text: [
      'The crust tore open along 1,200 km or more, all the way up to the Andaman Islands, and that took about ten minutes. The tsunami crossed the whole Indian Ocean.',
      'Its slow waves lifted and lowered the ground by more than a centimeter everywhere on Earth. Nobody felt it, because it took minutes.',
    ],
  },
  {
    id: 'bolivia-1994',
    ms: 771121996230,
    mag: 8.2,
    lat: -13.841,
    lon: -67.553,
    deep: 631.3,
    name: 'Deep under Bolivia',
    off: 'deep under the north of Bolivia',
    line: '631 km down. People felt it in Toronto.',
    text: [
      'It struck 631 km down. So far below, rock is hot and soft enough to flow, and should not be able to snap. How it still does is a riddle that this earthquake is famous for.',
      'It did little harm, but its waves came straight up from so deep that people felt it in Minneapolis, Omaha and Toronto.',
    ],
  },
  {
    id: 'alaska-1964',
    ms: -181859024000,
    mag: 9.2,
    lat: 60.908,
    lon: -147.339,
    deep: 25,
    name: 'Prince William Sound, Alaska',
    off: 'under Prince William Sound, Alaska',
    line: 'Water moved in wells all over the United States.',
    text: ['The second strongest ever recorded. As its waves passed, the water in wells moved in 47 of the 50 states.'],
  },
  {
    id: 'chile-1960',
    ms: -303281320000,
    mag: 9.5,
    lat: -38.143,
    lon: -73.407,
    deep: 25,
    name: 'Valdivia, Chile',
    off: 'near Valdivia, Chile',
    line: 'The strongest ever recorded. The Earth rang like a bell.',
    text: [
      'The strongest earthquake ever recorded. The whole Earth rang like a bell for days afterwards.',
      'The crust broke along a thousand kilometers of coast. The tsunami crossed the Pacific and struck Hawaii, and then Japan.',
    ],
  },
  {
    id: 'kamchatka-1952',
    ms: -541407690000,
    mag: 9,
    lat: 52.623,
    lon: 159.779,
    deep: 21.6,
    name: 'Kamchatka, Russia, in 1952',
    off: 'off the coast of Kamchatka, in what was the Soviet Union',
    line: 'A disaster that was kept quiet.',
    text: ['Waves 15 meters high and more swept away the town of Severo-Kurilsk. Little of that was in the news: Soviet censors kept it quiet, and how many died is still not known for sure.'],
  },
];

/** The three kinds of wave, in the order they come. */
export const WAVES = {
  push: ['P waves', 'The first to come. They push and pull at the rock, the way sound does in air, and nothing stops them: not even the liquid core.'],
  shear: ['S waves', 'Slower and stronger. They shake the rock from side to side. A liquid can’t be shaken like that, so they end where the core begins.'],
  slow: ['Surface waves', 'The slowest and the largest. They stay near the ground, and go around the whole Earth in about three hours.'],
};

/** What is down there, from the top. */
export const LAYERS = [
  ['The crust', '35 km', 'The thin line along the edge. It is this thin. Under the sea it is thinner still, and the deepest hole ever drilled went down 12 km.'],
  ['The mantle', '2,890 km', 'Hot rock. It is solid, and yet over millions of years it flows. Waves go faster the deeper they get, and that is why their paths bend.'],
  ['The outer core', '5,150 km', 'Melted iron, always on the move. Its currents make the magnetic field that turns compass needles. S waves can’t get in.'],
  ['The inner core', '6,371 km', 'A ball of solid iron, about as hot as the face of the Sun. The weight of everything above keeps it from melting.'],
];
export const SHADOW = [
  'Look at the ground from 104 to 143 degrees around the Earth from the earthquake. The core bends the waves away from there, so almost nothing arrives. Shadows like that are how we know that there is a core at all.',
  'Almost nothing: in 1929, a few faint waves did turn up in the shadow after an earthquake near New Zealand. Inge Lehmann, in Copenhagen, worked out what had thrown them there: a solid ball inside the liquid one.',
];
