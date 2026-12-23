// What there is to say about the plates of the Earth's crust. `at` is where the name of a large one goes: latitude, longitude.
export const PLATES = {
  PA: {
    at: [8, -150],
    text: [
      'The largest of all, and nearly all of it is sea floor. Near Hawaii it slides over a hot spot in the rock below, which has made one island after another. That is why they stand in a row, and why the oldest are at the northwestern end.',
    ],
  },
  NA: {
    at: [48, -100],
    text: [
      'It reaches from the middle of the Atlantic to the far east of Siberia. In Iceland its edge comes out of the sea: the valley of Thingvellir lies between it and the Eurasian Plate, and has grown 70 meters wider since lava last covered its floor.',
    ],
  },
  EU: {
    at: [56, 62],
    text: ['It carries most of Europe and the north of Asia. India, Arabia and much of the Far East ride on plates of their own, and push against it from the south and east.'],
  },
  AF: {
    at: [8, 8],
    text: ['It is slowly coming apart. A crack runs down the East African Rift, and everything east of it is leaving on the Somali Plate, about as fast as toenails grow.'],
  },
  AN: {
    at: [-78, 60],
    text: ['A ridge on the sea floor goes nearly all the way around it. New rock wells up there and pushes the other plates away to the north.'],
  },
  AU: {
    at: [-26, 134],
    text: ['No other continent moves as fast: 7 cm a year, to the northeast. Its maps were drawn for where it was in 1994. By 2020 they were 1.8 meters off, so the whole country got new coordinates.'],
  },
  SA: {
    at: [-12, -56],
    text: ['The Nazca Plate dives under its western edge. That folds the rock up into the Andes and feeds their volcanoes, and it caused the strongest earthquake ever recorded, in Chile in 1960.'],
  },
  SO: {
    at: [-8, 50],
    text: ['It is breaking away from the rest of Africa along the East African Rift. If that goes on for millions of years, the sea will flow into the gap. It may also stop before then: nobody can tell.'],
  },
  NZ: {
    at: [-18, -92],
    text: ['Sea floor on its way under South America. The great earthquakes of Chile and Peru strike where it goes down.'],
  },
  IN: {
    at: [18, 78],
    text: ['It raced north by 9 meters a century, until it hit Asia 40 to 50 million years ago. It is still pushing. What crumpled up in between is the Himalayas, and they still rise by more than 1 cm a year.'],
  },
  SU: {
    at: [4, 109],
    text: ['It carries Southeast Asia, from the south of Thailand to Bali. Along the Sunda Trench the sea floor sinks under it, which feeds the volcanoes of Sumatra and Java.'],
  },
  PS: {
    at: [19, 133],
    text: ['Along most of its edges, one plate sinks under another. Its northern tip pushes into Japan close to Mount Fuji, where three plates meet.'],
  },
  AM: {
    at: [46, 122],
    text: ['It carries the northeast of China, Korea and part of Japan. At its northwestern end the land is splitting open, and in the crack lies Lake Baikal, the deepest lake on Earth.'],
  },
  AR: {
    at: [24, 46],
    text: ['It was a piece of Africa until about 25 million years ago. The Red Sea is the gap between them. On its other side it pushes up the Zagros Mountains of Iran.'],
  },
  OK: {
    at: [55, 150],
    text: ['It carries Kamchatka, Sakhalin and the north of Japan. The Pacific Plate dives under it, which caused the great earthquakes of 1952, 2011 and 2025. Some say that it is only the far end of the North American Plate.'],
  },
  CA: {
    at: [15, -74],
    text: ['The floor of the Atlantic sinks under its eastern edge and feeds a row of 17 active volcanoes, like the one on Montserrat. Most geologists think that the plate was made in the Pacific and slid in between the Americas.'],
  },
  CO: {
    at: [8, -94],
    text: ['It sinks under Mexico and Central America. An earthquake there wrecked parts of Mexico City in 1985, from more than 350 km away: the city stands on the soft bed of an old lake, which shook like jelly.'],
  },
  YA: {
    at: [28, 113],
    text: ['It carries most of southern China. More than 200 million years ago it crashed into the north, and the two have been one land since. The Sichuan earthquake of 2008 struck on its western edge.'],
  },
  SC: {
    at: [-58, -48],
    text: ['It lies between South America and Antarctica. It is thought to have formed when the two parted and the sea between them, Drake Passage, opened.'],
  },
  CL: { at: [5, 143] },
  JF: {
    text: ['The last bit of a huge plate that has gone under North America. In 1700 its edge broke all at once. No one there wrote it down, but in Japan a tsunami arrived that no earthquake seemed to explain.'],
  },
  AT: { text: ['It carries most of Turkey, and moves west by about 2 cm a year. It slides along two long cracks, one in the north and one in the east. The earthquakes of 2023 struck on the eastern one.'] },
  TO: { text: ['At its northern end the Pacific Plate goes down under it, 24 cm a year. Nowhere on Earth do two plates move faster.'] },
  EA: { text: ['It is only 5 million years old, and it spins. Caught between two larger plates that part on both sides of it, it turns by 15 degrees every million years.'] },
  BU: { text: ['The Indian Plate dives under it. That is where the great earthquake of 2004 struck, off the coast of Sumatra.'] },
  MA: { text: ['The Pacific Plate dives under it, and has pulled the sea floor down into the deepest place in all the oceans, the Mariana Trench.'] },
};
/** What they do to each other, as in plates.js. */
export const MOVES = ['They move apart', 'They slide past each other', 'They push together'];
