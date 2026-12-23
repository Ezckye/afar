// Great storms of the past, to watch again in the photographs of their days. Their paths are in data/cyclones.json. Sources are in the README.
/** `days` has a line for the photograph of a day. The satellites pass over around half past one in the afternoon, wherever they are. */
export const GREAT = [
  {
    key: 'melissa-2025',
    name: 'Melissa',
    season: 2025,
    place: 'Jamaica',
    line: 'The strongest hurricane ever recorded in Jamaica.',
    text: [
      'For days it hardly moved, over the warm water of the Caribbean, and it kept growing. Its winds reached 305 km/h. In the Atlantic, only one other hurricane has ever had winds like that: Allen, in 1980.',
      'A sensor that was dropped into it from a plane met a gust of 406 km/h, the strongest ever measured that way.',
    ],
    days: { '2025-10-28': 'It has just come ashore in Jamaica.', '2025-10-29': 'It has crossed Cuba in the night.' },
  },
  {
    key: 'ragasa-2025',
    name: 'Ragasa',
    season: 2025,
    place: 'Philippines and China',
    line: 'More than two million people had to leave their homes in Guangdong.',
    text: [
      'It crossed the small islands north of Luzon at full strength. Hong Kong raised its highest warning while the storm was still 120 km away, farther out than ever before.',
      'In Taiwan, its rain broke a lake that a landslide had made in the mountains two months earlier, and the flood killed at least 18 people.',
    ],
    days: { '2025-09-22': 'At its strongest, close to the islands north of Luzon.', '2025-09-24': 'It has passed Hong Kong. In a few hours it comes ashore.' },
  },
  {
    key: 'milton-2024',
    name: 'Milton',
    season: 2024,
    place: 'Florida',
    line: 'In 17 hours, its winds grew by 145 km/h.',
    text: [
      'On October 7, 2024, it turned from a hurricane like many others into one of the strongest that the Atlantic has ever seen, with an eye only 7 km wide.',
      'It had lost some of that by the time it reached Florida, but it brought at least 46 tornadoes, more than the state had ever had in one day.',
    ],
    days: { '2024-10-07': 'No storm in the Gulf of Mexico has ever grown faster than this one today.', '2024-10-09': 'Tonight it comes ashore in Florida.' },
  },
  {
    key: 'bebinca-2024',
    name: 'Bebinca',
    season: 2024,
    place: 'Shanghai',
    line: 'The strongest typhoon to reach Shanghai since 1949.',
    text: [
      'It came ashore at Lingang, on the edge of the city, at half past seven in the morning of September 16, 2024. About 414,000 people had been moved to safety, and every flight was canceled.',
      'Strong typhoons rarely hit Shanghai itself. Most of them come ashore farther south.',
    ],
    days: { '2024-09-15': 'Tomorrow morning it reaches Shanghai.', '2024-09-16': 'Six hours ago it came ashore in Shanghai.' },
  },
  {
    key: 'otis-2023',
    name: 'Otis',
    season: 2023,
    place: 'Acapulco, Mexico',
    line: 'Nobody saw it coming.',
    text: [
      'The first forecasts said that it would stay a weak storm. Then its winds grew by 165 km/h in 21 hours, and it hit the city of Acapulco in the middle of the night with 260 km/h.',
      'No hurricane this strong had ever been recorded coming ashore from the Pacific.',
    ],
    days: { '2023-10-24': 'In ten hours it hits Acapulco, as strong as they get.' },
  },
  {
    key: 'freddy-2023',
    name: 'Freddy',
    season: 2023,
    place: 'across the Indian Ocean',
    line: 'The storm that lasted longest: 36 days.',
    text: [
      'It formed close to Australia, crossed the whole Indian Ocean, and hit Madagascar and Mozambique. Then it went back out to sea, gathered strength, and hit Mozambique again.',
      'Most storms weaken for good at some point. This one suddenly grew stronger six times. Its last rain brought floods and mudslides to Malawi, and killed more than a thousand people there.',
    ],
    days: {
      '2023-02-21': 'After crossing the whole ocean, it reaches Madagascar.',
      '2023-02-24': 'It comes ashore in Mozambique.',
      '2023-03-11': 'It has turned around, and hits Mozambique a second time.',
    },
  },
  {
    key: 'dorian-2019',
    name: 'Dorian',
    season: 2019,
    place: 'Bahamas',
    line: 'It stopped over an island, and stayed there for a day.',
    text: [
      'It came ashore in the Bahamas with winds of 295 km/h, the strongest that those islands had ever recorded. Then it all but stopped, with Grand Bahama under it.',
      'The sea rose by as much as 7 meters. A year later, 245 people were still missing.',
    ],
    days: { '2019-09-01': 'It has just reached the Bahamas.', '2019-09-02': 'It has all but stopped, with Grand Bahama under it.', '2019-09-03': 'It has hardly moved since yesterday.' },
  },
  {
    key: 'irma-2017',
    name: 'Irma',
    season: 2017,
    place: 'Caribbean and Florida',
    line: 'For 60 hours, it was as strong as they get.',
    text: [
      'It went straight over the small island of Barbuda, and left nineteen out of twenty buildings there damaged or destroyed. Then it followed the coast of Cuba, and turned north to Florida.',
      'It had company. From September 6 to 9, two more hurricanes turned beside it: Jose out in the Atlantic, and Katia in the Gulf of Mexico.',
    ],
    days: { '2017-09-06': 'This morning it went over Barbuda.', '2017-09-08': 'Three hurricanes at once: Jose is behind it, and Katia is in the Gulf.', '2017-09-10': 'It reaches Florida.' },
  },
  {
    key: 'katrina-2005',
    name: 'Katrina',
    season: 2005,
    place: 'New Orleans',
    line: 'The water broke the walls that kept the sea out of New Orleans.',
    text: [
      'In the Gulf of Mexico it grew to winds of 280 km/h. By the time it came ashore it had weakened, but it pushed the sea ahead of it. In Mississippi the water rose by about 8 meters.',
      'The levees of New Orleans broke in more than fifty places, and four fifths of the city went under water. Engineers later found that many of them had been badly designed.',
    ],
    days: { '2005-08-25': 'It is about to cross Florida.', '2005-08-28': 'At its strongest, in the Gulf of Mexico.', '2005-08-29': 'This morning it came ashore, and New Orleans is flooding.' },
  },
];

export const STORMS = [
  'They grow over warm sea. Damp air rises, more air rushes in from all sides to take its place, and because the Earth turns, it starts to go around: against the clock north of the equator, and with it in the south.',
  'Over the Atlantic they are called hurricanes, near Asia typhoons, and in the south and in the Indian Ocean cyclones. It is all the same kind of storm.',
];
/** What each step of the scale does where it comes ashore, from a tropical storm (0) to category 5. */
export const MEANS = [
  'Strong enough to have a name.',
  'It breaks branches and takes tiles off roofs.',
  'It damages roofs badly and uproots trees, and the power may be out for days.',
  'It can take the roof off a well-built house. There may be no power or water for days or weeks.',
  'It can tear off roofs and outer walls, and brings down most trees and power poles.',
  'It destroys a large part of all houses in its way.',
];
