// What to say about eclipses. When, where and how long are worked out in eclipses.js, so here is only what no sum can tell.

/** What happens, for each kind. The first word says what is covered. */
export const KINDS = {
  'sun total':
    'The Moon slides right in front of the Sun, and its shadow races across the ground. Inside it, day turns to dusk and the corona comes out: a halo of thin, hot gas around the Sun that is always there, but lost in the glare.',
  'sun ring':
    'The Moon slides right in front of the Sun, but it is too far away to cover all of it. A ring of sunlight stays around it, and even that is too bright for the sky to go dark.',
  'sun partial': 'The Moon’s full shadow misses Earth this time. From the right places you can see the Moon take a bite out of the Sun.',
  'moon total':
    'The full Moon goes right through Earth’s shadow. The only sunlight that still reaches it has come through the air around our planet: the light of every sunrise and sunset at once. That is why it turns red.',
  'moon partial':
    'Only part of the full Moon goes through Earth’s shadow. The dark edge is always curved, and that is one way the ancient Greeks knew that Earth is round.',
};

/** What sets one apart, by its day. */
export const STORIES = {
  '1919-05-29':
    'This one made Einstein famous. Astronomers in Sobral, Brazil, and on the island of Príncipe photographed the stars around the dark Sun, and found them shifted. The Sun’s gravity had bent their light, as he had said it would.',
  '2024-04-08': 'The shadow crossed Mexico, the United States and Canada. NASA counted 31.6 million people who live in its path.',
  '2026-03-03': 'It was the last total eclipse of the Moon until New Year’s Eve of 2028.',
  '2026-08-12':
    'It was the first total eclipse on the mainland of Europe since 1999. The shadow came down past Greenland and Iceland and reached Spain late in the day, with the Sun low in the west.',
  '2027-02-06': 'The path begins in Chile, crosses Argentina and the South Atlantic, and ends at sunset in West Africa.',
  '2027-08-02':
    'No other total eclipse left in this century lasts as long. The shadow comes in over the Strait of Gibraltar, follows the coast of North Africa and passes over Luxor and Mecca.',
  '2028-01-26': 'The ring lasts longest over the north of Brazil. Then the path crosses the Atlantic and ends in Spain, shortly before sunset.',
  '2028-07-22': 'The last total eclipse over Sydney was in 1857, and the next after this one comes in 2858.',
  '2028-12-31': 'It comes on the night of New Year’s Eve, with the second full Moon of that month. The last time that happened was in 2009.',
  '2186-07-16': 'This is the longest of all, in the ten thousand years from 4000 BC to 6000 AD.',
};

/** Some go by a name of their own. */
export const NICKNAMES = { '1919-05-29': 'Einstein’s eclipse', '2186-07-16': 'The longest eclipse' };

/** Where to go for each one, in a few words. */
export const WHERE = {
  '1919-05-29': 'Brazil and the middle of Africa',
  '2024-04-08': 'Mexico, the United States and Canada',
  '2026-03-03': 'Seen from Asia, Australia and the Americas',
  '2026-08-12': 'Greenland, Iceland and Spain',
  '2027-02-06': 'Chile, Argentina and West Africa',
  '2027-08-02': 'Spain, North Africa and Arabia',
  '2028-01-12': 'Seen from the Americas and Europe',
  '2028-01-26': 'Ecuador, Brazil and Spain',
  '2028-07-06': 'Seen from Africa, Asia and Australia',
  '2028-07-22': 'Australia and New Zealand',
  '2028-12-31': 'Seen from Europe, Asia and Australia',
  '2029-06-26': 'Seen from the Americas, Europe and Africa',
  '2029-12-20': 'Seen from Europe, Africa and Asia',
  '2030-06-01': 'Greece, Turkey, Russia and Japan',
  '2030-11-25': 'Namibia, South Africa and Australia',
  '2186-07-16': 'Colombia, Venezuela and Guyana',
};
/** Others worth seeing, long ago or far ahead. */
export const FAMOUS = ['2026-08-12', '2026-03-03', '2024-04-08', '1919-05-29', '2186-07-16'];

/** The city to stand in first, if not the one that our sum picks. */
export const STAND = {
  '1919-05-29': 'Sobral',
  '2024-04-08': 'Cleveland',
  '2027-02-06': 'Sekondi', // the Sun is setting there
  '2027-08-02': 'Tangier',
  '2028-01-26': 'Funchal',
  '2030-06-01': 'Istanbul',
};
