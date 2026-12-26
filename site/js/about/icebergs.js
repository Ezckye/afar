// What there is to say about icebergs. Sources are in docs/sources.md.

export const ICE = [
  'They break off where the ice of Antarctica slides out over the sea and floats. About seven eighths of the ice is below the water.',
  'A current along the coast carries them around Antarctica, against the clock. The Weddell Sea sends them north, and there, in warmer water, they break up and melt. For some it takes decades to get that far.',
];
export const NAMES = [
  'The letter says in which quarter of Antarctica an iceberg was first seen, and the number counts them. When one breaks, the pieces get letters of their own: D33A and D33B were D33 once.',
  'The US National Ice Center follows every one that is at least 18 km long or covers 69 square km.',
];

/** The ones with a story, by name. The first sentence has to make sense for as long as they last. */
export const STORIES = {
  D15A: 'It broke off the West Ice Shelf in January 2016, and has stayed there ever since. When other giants melted, it became the largest iceberg on Earth without doing anything.',
  B22A: 'It broke off Thwaites Glacier in 2002, ran aground only 100 km away, and was stuck there for twenty years. In 2022 it came free.',
  A81: 'It broke off in January 2023, only 20 km from Britain’s research station Halley. In three years it drifted all the way to South Georgia.',
  A83: 'It broke off the Brunt Ice Shelf in May 2024, sixteen months after A81 had come off the same one.',
  A84: 'When it broke off in January 2025, a ship full of scientists was close by. Twelve days later they looked at the sea floor that it had covered, and found corals, sponges and giant sea spiders living there.',
  A76C: 'A piece of A76, which was the largest iceberg on Earth when it broke off in May 2021.',
  B09B: 'It broke off in 1987. In 2010 it rammed the tongue of the Mertz Glacier, and an iceberg 78 km long came off. Then it ran aground in front of a colony of penguins, who had to walk more than 60 km for their food.',
  B09G: 'A piece of an iceberg that broke off in 1987. That is one of the oldest there are.',
  C36: 'It broke off the end of the Ninnis Glacier in January 2019, and has hardly moved since.',
  D32: 'It broke off the Amery Ice Shelf in October 2022, and has drifted almost a third of the way around Antarctica since.',
  D37: 'It came from the Roi Baudouin Ice Shelf. It was first seen in February 2025.',
  D33A: 'A piece of D33, which broke up beside the Borchgrevink Ice Shelf in August 2023.',
  D33B: 'A piece of D33, which broke up beside the Borchgrevink Ice Shelf in August 2023.',
  D33D: 'A piece of D33A, which was a piece of D33.',
};

/** To compare sizes with, in square km. */
const PLACES = [
  ['the city of Paris', 105],
  ['Liechtenstein', 160],
  ['the Maldives', 298],
  ['Andorra', 468],
  ['Singapore', 719],
  ['Hong Kong', 1106],
  ['Greater London', 1572],
  ['Mauritius', 2040],
  ['Luxembourg', 2586],
  ['Samoa', 2831],
  ['the island of Mallorca', 3640],
];
/** How large that is, in words: “a little larger than Hong Kong”. */
export function compare(area) {
  const [name, size] = PLACES.reduce((best, p) => (Math.abs(Math.log(p[1] / area)) < Math.abs(Math.log(best[1] / area)) ? p : best)),
    r = area / size;
  if (r < 0.75) return `${r < 0.4 ? 'less than half' : 'about two thirds'} the size of ${name}`;
  if (r > 1.35) return `${r < 1.75 ? 'one and a half times' : r < 2.5 ? 'twice' : `${Math.round(r)} times`} the size of ${name}`;
  return `${r < 0.93 ? 'a little smaller than' : r > 1.07 ? 'a little larger than' : 'about as large as'} ${name}`;
}
