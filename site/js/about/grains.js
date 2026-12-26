// What the page about the grains of light says. A word in {braces} is filled in by app/cards/grains.js.
export const SAY = {
  many: { line: '{n} grains of light a second.', why: 'So many come from {it} {into}.' },
  few: { line: 'One grain of light every {gap}.', why: 'More don’t come from {it} {into}.' },
  never: { line: 'One grain of light every {gap}.', why: 'That is how long you would wait for light from {it}, {how}.' },
};
/** Each one: its name, in a sentence, and what to know about its light. */
export const NAMES = {
  sirius: ['Sirius', 'Sirius', 'The brightest star at night. Its light has been on its way for 8.6 years.'],
  andromeda: ['Andromeda Galaxy', 'the Andromeda Galaxy', 'The farthest that most people can see without help. These grains are 2.5 million years old.'],
  proxima: ['Proxima Centauri', 'Proxima Centauri', 'The nearest star, but a hundred times too faint for the eye. Its light needs 4.2 years.'],
  quasar: ['Quasar 3C 273', 'the quasar 3C 273', 'Hot gas around a black hole. Its light has been on its way for more than two billion years.'],
  pluto: ['Pluto', 'Pluto', 'This light left the Sun, bounced off Pluto’s ice and came all the way back, in more than nine hours.'],
  faintest: ['Faintest galaxies', 'the faintest galaxies that Hubble saw', 'Each is about ten billion times too faint for the eye. Hubble looked for 23 days.'],
};
/** Each one: its button, the line below, and how it goes on after "come from Pluto". */
export const INTO = {
  eye: ['Your eye', '7 mm wide', 'into your eye', 'with your bare eye'],
  garden: ['Telescope', '20 cm wide', 'into a telescope for the garden', 'through a telescope for the garden'],
  hubble: ['Hubble', '2.4 m wide', 'into the Hubble telescope', 'with Hubble'],
  elt: ['ELT', '39 m wide', 'into the largest telescope, which is being built in Chile', 'with the largest telescope'],
};
export const GRAINS = {
  text: [
    'Light can’t be divided forever. It comes in grains, called photons. In daylight there are so many that nobody notices. From far away they arrive one by one, like the first drops of rain.',
    'An eye that is used to the dark can notice a flash of a few grains, perhaps even a single one. But it forgets each of them after about a tenth of a second. A camera adds them up for as long as it likes. That is how telescopes see what no eye ever will.',
  ],
  how: {
    head: 'What is real here',
    text: [
      'How many grains there are is worked out from how bright each thing has been measured to be, in green light, without the air in between. When each one arrives is up to chance, here as out there.',
      'Where they land is only roughly right, and spread out so that you can see it. In your eye they fade here after two seconds, which is much slower than they really do. Above 3,000 a second, not all are drawn, and above 40 not all can be heard.',
      'Of the grains that get into an eye, most are lost before they reach a cell that could notice them.',
    ],
  },
  more: [
    ['your-eyes/orion', 'What you would see there', 'Hubble’s photos next to your own eyes.'],
    ['my-heart', 'A star that beats like you', 'Tap along with your pulse.'],
    ['moon-mirror', 'A mirror on the Moon', 'See yourself more than two seconds late.'],
  ],
  from: [
    ['https://astroweb.case.edu/ssm/ASTR620/mags.html', 'Case Western Reserve', 'Grains per second'],
    ['https://pmc.ncbi.nlm.nih.gov/articles/PMC4960318', 'Tinsley and others', 'Eyes and single grains'],
    ['https://esahubble.org/news/heic1214/', 'ESA/Hubble', 'The faintest galaxies'],
  ],
};
