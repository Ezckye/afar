// What there is to say about the famous photos of space, and about what eyes would see instead. See ../eyes.js for the sums and for how long Hubble looked.
export const EYES = {
  /** {times}, {even} and {far} are numbers: how much more light falls into an eye there, after how long the camera has as much, and how far away it is. */
  text: [
    'You stand right in front of {it}, so close that the photo would fill your view. At the same moment, your eyes and Hubble’s camera begin to look.',
    'Each second, {times} times as much of this light falls into one of your eyes as into the camera, which is {far} light-years away. But an eye starts over about ten times a second. A camera adds up everything, for hours. After {even}, it has caught up.',
  ],
  light: 'This is how much of the light each of them has. On both sides, ten times as much is always equally far.',
  closer: [
    'Coming closer doesn’t help. A cloud looks larger then, but never brighter, because its light spreads over more of your view.',
    'No telescope changes that either. It makes a cloud larger, not brighter. So this is also the most that anybody could ever see through an eyepiece.',
  ],
  colors: 'Your eyes have two kinds of cells. Those for the day see colors, but they need light. Those for the night are about a thousand times more sensitive, but know no colors, see no fine details, and are blind to deep red.',
  bright: 'Each bar goes from how bright the thing is on average to its brightest spot. One step to the right is ten times as bright. Colors only begin about where the light of a full Moon ends.',
  /** {glimmer} is when the brightest spot shows up. */
  dark: 'Whoever comes straight from the light sees almost nothing at first. Here the brightest spot shows up after {glimmer}. It takes about 40 minutes until eyes are as good as they get. One look at a bright phone, and they start over.',
  /** {dots} is how many million dots the photo has. */
  long: 'On your screen, the photo looks finished after a minute. But the real one has {dots} million dots, and each of them needs its own light. Look closer, and you see what Hubble was still waiting for.',
  how: [
    'How bright these things are has been measured with telescopes. Dust on the way from there to here is taken away, because nobody up there would have to look through it. Between the spots that were measured, the brightness follows the photo.',
    'What eyes can just see follows a formula that fits measurements with young, trained people from 1946. We ask for 1.6 times as much, as in real life. The pupils are 7 millimeters wide. When we get older, they no longer open that far, and all of this gets darker.',
    'Your own eyes are not used to the dark right now, so everything is much brighter here than it would be there. But what eyes there can just see, you can just see here.',
    'The dots of light are strewn over the finished photo, which comes in full size from ESA’s server once you look closer. Hubble really looked through one filter after another, and at one part after the other. How many dots there are each second is right to within three times as many, or a third.',
    'Only stars that belong there are in front of it. Most stars on such photos just lie in the same direction, much closer to us or much farther away. At the Pillars, nobody can tell them apart on the photo alone, so all of them are there.',
    'Others have put such photos next to the view through a telescope before, and ViewSpace lets you choose how long Hubble looks. We found nothing that puts you right in front, with measured brightness.',
  ],
  from: [
    ['https://arxiv.org/abs/1405.4209', 'What eyes can just see', 'Study, 2014'],
    ['https://www.webvision.pitt.edu/book/part-viii-psychophysics-of-vision/light-and-dark-adaptation/', 'How eyes get used to the dark', 'Webvision'],
    ['https://pmc.ncbi.nlm.nih.gov/articles/PMC1819465', 'And how fast', 'Study, 2006'],
    ['https://ncbi.nlm.nih.gov/books/NBK11559/pdf/Bookshelf_NBK11559.pdf', 'For how long they add up light', 'Webvision'],
    ['https://skyandtelescope.org/astronomy-resources/astronomy-questions-answers/telescope-never-increases-an-objects-surface-brightness/', 'Why no telescope makes it brighter', 'Sky & Telescope'],
    ['https://viewspace.org/interactives/unveiling_invisible_universe/gathering_light/hubble_ultra_deep_field', 'Choose how long Hubble looks', 'ViewSpace'],
    ['https://www.stelvision.com/astro/telescope-simulator/', 'The view through a telescope', 'Stelvision'],
  ],
};

/** What the picture shows, as a sentence and why. "way" is while we are still on the way there. */
export const SAY = {
  way: { line: 'To {it}.', why: '{far} light-years from here. In our sky, the photo is {moon}.' },
  dark: {
    start: { line: 'Both begin to look.', why: 'Your eyes, right in front of {it}. And Hubble, {far} light-years away.' },
    ahead: { line: 'Your eyes are ahead.', why: 'Each second, {times} times as much of this light falls into one of your eyes as into Hubble’s camera.' },
    again: { line: 'Now your eyes start over. Hubble doesn’t.', why: 'An eye adds up light for about a tenth of a second. A camera goes on for hours.' },
    even: { line: 'Hubble has caught up.', why: 'It took {even} until its camera had as much light as your eye ever has at a time.' },
    still: { line: 'Your eyes still see what they saw at first.', why: 'Hubble goes on. The closer one looks at its photo, the more light it takes.' },
  },
  light: {
    start: { line: 'You come straight from the light.', why: 'Right in front of you is {it}. Hubble begins to look at the same moment.' },
    blind: { line: 'You see almost nothing.', why: 'Light has used up what your eyes need for the dark. They are making it anew.' },
    glimmer: { line: 'There is a first glimmer.', why: 'It took {glimmer} in the dark. From now on, your eyes get better by the minute.' },
    best: { line: 'Now your eyes are as good as they get.', why: 'That took 40 minutes. One look at a bright phone, and they start over.' },
  },
  done: { line: '{took} later, this is the famous photo.', why: 'And this is what you see: {sees}.' },
};

/**
 * What each of them is. `it` is its name in a sentence, `short` the one on its button, `sees` what eyes make of it, `more` why it looks like that to them, `colors` where those of the photo come from, `dots` how many
 * millions of them the largest copy of the photo has, `credit` who made it, and `from` who has measured how bright the thing is, and how long Hubble looked.
 */
export const THINGS = {
  pillars: {
    it: 'the Pillars of Creation',
    short: 'Pillars',
    sees: 'dark towers in a gray haze',
    more: 'The haze is gas that glows in the light of young stars. It is about as bright as the ground under a full Moon. The towers are so dense that they hide it.',
    colors: 'Blue is the light of oxygen, green that of hydrogen and nitrogen, and red that of sulfur. Hubble caught each of them alone, through its own filter. To an eye, only the oxygen would be green. All the others are deep red.',
    dots: 48,
    credit: 'NASA, ESA/Hubble and the Hubble Heritage Team',
    from: [
      ['https://science.nasa.gov/asset/hubble/2014-hubble-wfc3uvis-image-of-m16/', 'How long Hubble looked', 'NASA'],
      ['https://arxiv.org/abs/2002.05313', 'How bright the haze is', 'Study, 2020'],
      ['https://arxiv.org/abs/1504.03323', 'The dust in front of it', 'Study, 2015'],
    ],
  },
  orion: {
    it: 'the Orion Nebula',
    short: 'Orion',
    sees: 'a gray cloud full of stars, with a touch of green at its heart',
    more: 'At its heart, it is bright enough to wake the cells for the day. The green there is oxygen. People who look through large telescopes at home see it, too.',
    colors: 'Hubble used five filters, from blue light to infrared, which no eye sees. One of them lets only the red light of hydrogen pass.',
    dots: 324,
    credit: 'NASA, ESA, M. Robberto (Space Telescope Science Institute/ESA) and the Hubble Space Telescope Orion Treasury Project Team',
    from: [
      ['https://esahubble.org/news/heic0601/', 'How Hubble took it', 'ESA'],
      ['https://arxiv.org/abs/1304.4866', 'How long it looked', 'Study, 2013'],
      ['https://arxiv.org/abs/1507.00006', 'How bright the cloud is', 'Study, 2015'],
      ['https://arxiv.org/abs/0909.0538', 'The same with radio waves', 'Study, 2009'],
    ],
  },
  'cats-eye': {
    it: 'the Cat’s Eye Nebula',
    short: 'Cat’s Eye',
    sees: 'a green eye, and all around it hardly anything',
    more: 'Its middle is by far the brightest thing here, about like a street under its lamps at night. So your eyes see its true color: the green of oxygen. The shells around it are thousands of times fainter.',
    colors: 'Hubble used three filters: two for oxygen, one for hydrogen and nitrogen. Which color stands for which light was decided later, at a computer.',
    dots: 2,
    credit: 'ESA, NASA, HEIC and The Hubble Heritage Team (STScI/AURA)',
    from: [
      ['https://science.nasa.gov/asset/hubble/the-cats-eye-nebula-dying-star-creates-fantasy-like-sculpture-of-gas-and-dust', 'How long Hubble looked', 'NASA'],
      ['https://arxiv.org/abs/astro-ph/0302434', 'How bright it is', 'Study, 2004'],
    ],
  },
  ring: {
    it: 'the Ring Nebula',
    short: 'Ring',
    sees: 'a gray ring with a hint of green',
    more: 'Most of what you see is oxygen. The red rim is gone, because the cells for the night don’t see such deep red.',
    colors: 'The deep blue in the middle is helium, the blue-green ring is oxygen and hydrogen, and the red rim is nitrogen and sulfur. Hubble used seven filters.',
    dots: 10,
    credit: 'NASA, ESA, and C. Robert O’Dell (Vanderbilt University)',
    from: [
      ['https://science.nasa.gov/asset/hubble/hubble-captures-a-ring', 'What the colors are', 'NASA'],
      ['https://arxiv.org/abs/1301.6636', 'How long Hubble looked', 'Study, 2013'],
      ['https://articles.adsabs.harvard.edu/pdf/1994AJ....108.1860L', 'How bright the ring is', 'Study, 1994'],
    ],
  },
  butterfly: {
    it: 'the Butterfly Nebula',
    short: 'Butterfly',
    sees: 'a pale ghost with two wings',
    more: 'A dying star has blown these wings. It is one of the hottest that we know, more than 200,000 °C on its surface, and dust hides it.',
    colors: 'Hubble used six filters for the light of oxygen, helium, hydrogen, nitrogen and sulfur. The reddish rims are mostly nitrogen, in the coolest gas of the photo.',
    dots: 14,
    credit: 'NASA, ESA and the Hubble SM4 ERO Team',
    from: [
      ['https://science.nasa.gov/asset/hubble/butterfly-emerges-from-stellar-demise-in-planetary-nebula-ngc-6302', 'How long Hubble looked', 'NASA'],
      ['https://arxiv.org/abs/astro-ph/0208094', 'How bright the wings are', 'Study, 2002'],
    ],
  },
  crab: {
    it: 'the Crab Nebula',
    short: 'Crab',
    sees: 'a gray cloud, and none of its colors',
    more: 'What glows in the middle is no gas. It is electrons, almost as fast as light, that circle in a magnetic field. The star that drives them turns 30 times a second.',
    colors: 'They are almost the wrong way round. What is red in the photo is the green light of oxygen. What is blue is another light of oxygen, a red one. And green is sulfur, which is deep red.',
    dots: 15,
    credit: 'NASA, ESA and Allison Loll/Jeff Hester (Arizona State University). Acknowledgement: Davide De Martin (ESA/Hubble)',
    from: [
      ['https://esahubble.org/images/heic0515a/', 'What the colors are', 'ESA'],
      ['https://www.stsci.edu/hst-program-info/download/hst/list/8222/', 'How long Hubble looked', 'STScI'],
      ['https://articles.adsabs.harvard.edu/pdf/1987AJ.....94..964D', 'How bright the cloud is', 'Study, 1987'],
    ],
  },
  veil: {
    it: 'the Veil Nebula',
    short: 'Veil',
    sees: 'thin gray threads, almost nothing',
    more: 'This is what is left of a star that exploded thousands of years ago. The threads are thin sheets of gas that we see from the side. They are the faintest thing here.',
    colors: 'Red is hydrogen, green is sulfur, and blue is oxygen.',
    dots: 76,
    credit: 'NASA, ESA, Hubble Heritage Team',
    from: [
      ['https://science.nasa.gov/asset/hubble/veil-nebula-supernova-remnant', 'What the colors are', 'NASA'],
      ['https://archive.stsci.edu/prepds/heritage/veil/', 'How long Hubble looked', 'STScI'],
      ['https://arxiv.org/abs/2010.12911', 'How bright the threads are', 'Study, 2020'],
    ],
  },
  whirlpool: {
    it: 'the Whirlpool Galaxy',
    short: 'Whirlpool',
    sees: 'a gray spiral, as faint as the Milky Way',
    more: 'Billions of suns, and still it is so faint. That is no wonder: we live inside such a galaxy ourselves, and all that we see of it is the Milky Way.',
    colors: 'They are almost true. Hubble used filters for blue, green and infrared light, and one for the red light of hydrogen, which marks the places where stars are born.',
    dots: 91,
    credit: 'NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)',
    from: [
      ['https://science.nasa.gov/asset/hubble/out-of-this-whirl-the-whirlpool-galaxy-m51-and-companion-galaxy/', 'How long Hubble looked', 'NASA'],
      ['https://arxiv.org/abs/1107.4827', 'How bright the galaxy is', 'Study, 2011'],
      ['https://clarkvision.com/visastro/appendix-e.html', 'The same in tables', 'Roger N. Clark'],
    ],
  },
  sombrero: {
    it: 'the Sombrero Galaxy',
    short: 'Sombrero',
    sees: 'a dim glow with a dark rim across it',
    more: 'Its stars stand so close together in the middle that this part catches the eye. The rim is dust, which hides what is behind it.',
    colors: 'They are almost true, because Hubble used filters for blue, green and red light.',
    dots: 74,
    credit: 'NASA/ESA and The Hubble Heritage Team (STScI/AURA)',
    from: [
      ['https://science.nasa.gov/asset/hubble/the-majestic-sombrero-galaxy-m104/', 'How long Hubble looked', 'NASA'],
      ['https://arxiv.org/abs/1107.1238', 'How bright the galaxy is', 'Study, 2011'],
    ],
  },
};
