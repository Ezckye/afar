// The galaxies around us: what there is to say about our own, about the clusters, walls and voids that they form, about each kind of them, and about
// the way out from the Earth. Everything was looked up in December 2026.

export const GROUPS = { home: 'At home', cluster: 'Clusters', wall: 'Walls and chains', void: 'Voids', far: 'The farthest' };

/**
 * Places with a name. Where each is: either `of` one of its galaxies, and then it is where all those are that belong to that one, or `ra`, `dec` and how
 * `far` away, or its redshift `z`, or simply `at`. Lengths are in millions of light-years. `size` is from its middle to its edge, and `back` how many times
 * that we stand away from it. `flat` is for a sheet: what it is flat against, and how thick it is. `long` is for a chain: where it runs to, and half its length.
 * It has its name on the picture while we see so much of space as its `range` says, and the higher its `rank`, the sooner. `quiet` ones only while they are open.
 */
export const PLACES = [
  {
    key: 'milky-way',
    name: 'The Milky Way',
    also: ['Our own galaxy', 'Home galaxy'],
    kind: 'home',
    at: [-0.0014587, -0.0232173, -0.0128609],
    size: 0.052,
    back: 2.9,
    range: [0.1, 1],
    quiet: true,
    line: 'Our own galaxy, the way nobody has ever seen it.',
    story: [
      'A disk of stars about 100,000 light-years wide, with a bar across its middle. Between 100 and 400 billion suns go around in it. Ours is some 27,000 light-years from the middle and needs more than 200 million years for one round.',
      'No camera has ever been outside of it. Voyager 1, the farthest craft, has not even come a thousandth of the way to the nearest star.',
      'So this is drawn from measurements. Radio telescopes found out how far away some 200 places are in which stars are being born, and those lie along four arms. The far side is mostly hidden from us. There the arms go on the way they most likely do, and single clouds are made up everywhere.',
    ],
    sources: [
      ['https://arxiv.org/abs/1910.03357', 'The arms: Reid and others, 2019'],
      ['https://science.nasa.gov/universe/stories/quick-reads/how-big-is-our-galaxy-the-milky-way/', 'Its size: NASA'],
    ],
  },
  {
    key: 'local-group',
    name: 'The Local Group',
    kind: 'home',
    ra: 10.68,
    dec: 41.27,
    far: 1.25,
    size: 2.9,
    back: 3,
    range: [2, 20],
    quiet: true,
    line: 'Two large galaxies, a middling one, and many small ones.',
    story: [
      'Our neighborhood, nearly 10 million light-years wide. Two large galaxies rule it, Andromeda and the Milky Way. Triangulum comes third. All the others are small, and most of them go around one of those two.',
      'Space grows, and far galaxies drift away from us with it. In here, gravity is stronger, and Andromeda is even coming closer. Whether the two will merge within the next 10 billion years is a toss-up.',
    ],
    sources: [
      ['https://imagine.gsfc.nasa.gov/features/cosmic/local_group_info.html', 'NASA'],
      ['https://science.nasa.gov/missions/hubble/apocalypse-when-hubble-casts-doubt-on-certainty-of-galactic-collision/', 'Andromeda and we: NASA, 2025'],
    ],
  },
  {
    key: 'laniakea',
    name: 'Laniakea',
    also: ['Local supercluster', 'Our supercluster', 'Great Attractor'],
    kind: 'home',
    ra: 202.5,
    dec: -47.8,
    far: 232,
    size: 262,
    back: 3.4,
    range: [250, 1500],
    quiet: true,
    line: 'Everything in here drifts toward one place, and so do we.',
    story: [
      'The region that we belong to, about 500 million light-years wide, with some 100,000 galaxies. We are near its edge. In 2014, astronomers looked at how thousands of galaxies move, and asked where each of them is drawn to. Those that drift the same way count as one region.',
      'The name is Hawaiian for “immense heaven”. It honors the Polynesian navigators, who found their way across the ocean by the stars.',
      'The ball that is lit up here is only a rough picture. The real border is ragged.',
    ],
    sources: [
      ['https://public.nrao.edu/news/supercluster-gbt/', 'NRAO, 2014'],
      ['https://www.arxiv.org/abs/1409.0880', 'Tully and others, 2014'],
    ],
  },

  {
    key: 'virgo',
    name: 'Virgo Cluster',
    kind: 'cluster',
    of: 'M 87',
    range: [20, 500],
    rank: 4,
    line: 'The nearest large cluster, with over 2,000 galaxies.',
    story: [
      'The nearest large cluster to us. More than 2,000 galaxies are known in it, most of them small. In its middle sits M 87, a giant ball of stars around a black hole as heavy as 6.5 billion suns, the first one that was ever photographed.',
      'Across all that space, it pulls at our own galaxy, too.',
    ],
    sources: [
      ['https://esahubble.org/news/heic0815/', 'ESA/Hubble'],
      ['https://www.ifa.hawaii.edu/2019/07/astronomers-map-vast-void-in-our-cosmic-neighborhood/', 'Its pull: University of Hawaii'],
    ],
  },
  {
    key: 'fornax',
    name: 'Fornax Cluster',
    kind: 'cluster',
    of: 'NGC 1399',
    range: [20, 260],
    line: 'Small and close. The giant in its middle eats its neighbors.',
    story: [
      'Nearly 60 large galaxies, and about as many dwarfs. In the middle is NGC 1399, which has grown by swallowing smaller ones. A very faint bridge of light leads from it to its neighbor NGC 1387, because it is pulling gas out of that one.',
      'The brightest of them isn’t in the middle at all. NGC 1316 is at the edge of the cluster, and a strong source of radio waves.',
    ],
    sources: [['https://www.eso.org/public/news/eso1612/', 'ESO']],
  },
  {
    key: 'centaurus',
    name: 'Centaurus Cluster',
    kind: 'cluster',
    of: 'NGC 4696',
    range: [40, 500],
    line: 'Its brightest galaxy is wrapped in threads of dust.',
    story: [
      'Hundreds of galaxies, held together by gravity. The brightest, NGC 4696, is full of dark threads of dust and gas, each about 200 light-years wide, which curl inward to the black hole in its middle.',
    ],
    sources: [['https://esahubble.org/news/heic1621/', 'ESA/Hubble']],
  },
  {
    key: 'hydra',
    name: 'Hydra Cluster',
    kind: 'cluster',
    of: 'NGC 3311',
    range: [40, 500],
    line: 'One of three large clusters within 200 million light-years.',
    story: [
      'Three large galaxies stand out near its middle, each about 150,000 light-years wide: two yellow balls of old stars, NGC 3311 and NGC 3309, and a blue spiral, NGC 3312.',
      'It holds about as many galaxies as the Virgo Cluster. A chain of smaller clusters goes along with it, some 100 million light-years long.',
    ],
    sources: [
      ['https://science.nasa.gov/image-article/apod-2026-june-5-the-hydra-cluster-of-galaxies/', 'NASA'],
      ['https://imagine.gsfc.nasa.gov/features/cosmic/nearest_superclusters_info.html', 'The chain: NASA'],
    ],
  },
  {
    key: 'norma',
    name: 'Norma Cluster',
    also: ['Great Attractor', 'Abell 3627'],
    kind: 'cluster',
    of: 'ESO 137-6',
    range: [40, 600],
    line: 'Where the Great Attractor is, hidden behind the Milky Way.',
    story: [
      'A very heavy cluster, and yet few people know it. From here, it is behind the disk of our own galaxy, where bright stars and dust get in the way. Infrared light and radio waves come through.',
      'We and all the galaxies around us are drawn toward this part of the sky. What does that is called the Great Attractor, and this cluster is close to the middle of it.',
    ],
    sources: [
      ['https://science.nasa.gov/missions/hubble/hubble-focuses-on-the-great-attractor/', 'NASA'],
      ['https://public.nrao.edu/news/supercluster-gbt/', 'Where we drift to: NRAO'],
    ],
  },
  {
    key: 'perseus',
    name: 'Perseus Cluster',
    kind: 'cluster',
    of: 'NGC 1275',
    range: [40, 900],
    rank: 2,
    line: 'The black hole in its middle hums, far too low to hear.',
    story: [
      'One of the heaviest clusters within 500 million light-years, full of gas so hot that it glows in X-rays. The black hole in its middle blows bubbles into that gas. Each of them sends out a wave of pressure, and that is what sound is.',
      'In 2003 the Chandra telescope saw the ripples. The note is a B flat, 57 octaves below middle C, a million billion times lower than anything you can hear. It may have sounded for 2.5 billion years.',
    ],
    sources: [
      ['https://chandra.harvard.edu/press/03_releases/press_090903.html', 'The note: Chandra, 2003'],
      ['https://imagine.gsfc.nasa.gov/features/cosmic/nearest_superclusters_info.html', 'How heavy: NASA'],
    ],
  },
  {
    key: 'coma',
    name: 'Coma Cluster',
    also: ['Dark matter'],
    kind: 'cluster',
    of: 'NGC 4889',
    range: [40, 1200],
    rank: 3,
    line: 'Here somebody first saw that most of the matter is dark.',
    story: [
      'Thousands of galaxies in a ball more than 20 million light-years wide, one of the densest crowds that are known. In its middle, most are smooth balls of old stars. The spirals are farther out.',
      'In the 1930s, Fritz Zwicky saw that the galaxies in here move too fast. All that shines is far too little to hold them. Something else had to be there, something that nobody can see, and Zwicky called it dark matter. What it is, nobody knows.',
    ],
    sources: [
      ['https://esahubble.org/news/heic0813/', 'ESA/Hubble'],
      ['https://science.nasa.gov/universe/overview/building-blocks/', 'Dark matter: NASA'],
    ],
  },
  {
    key: 'hercules',
    name: 'Hercules Cluster',
    kind: 'cluster',
    of: 'NGC 6041',
    range: [40, 700],
    line: 'Still young. Several small clusters are falling together.',
    story: [
      'Clusters that have settled down have a giant ball of old stars in their middle, or two. This one has none. It is irregular, full of spirals in which new stars are being born, and many of its galaxies come in pairs that are about to merge.',
      'It seems to be made of at least three smaller ones that are just coming together. When the universe was young, others looked like this, too.',
    ],
    sources: [['https://www.eso.org/public/news/eso1211/', 'ESO']],
  },
  {
    key: 'ophiuchus',
    name: 'Ophiuchus Cluster',
    kind: 'cluster',
    ra: 258.1,
    dec: -23.2,
    far: 426.4,
    size: 13,
    range: [40, 600],
    line: 'Where the most powerful explosion was found.',
    story: [
      'The black hole in its middle once threw out so much that it left a huge hollow in the hot gas around it. That took five times as much energy as the strongest explosion that was known until then. It was found in 2020, with X-rays and radio waves together.',
      'From here, it is close to the middle of the Milky Way in the sky. Dust hides much of it, so this map has only a few of its galaxies.',
    ],
    sources: [['https://chandra.cfa.harvard.edu/photo/2020/ophiuchus/', 'Chandra, 2020']],
  },
  {
    key: 'shapley',
    name: 'Shapley Supercluster',
    kind: 'cluster',
    of: 'ESO 444-25',
    size: 60,
    back: 4,
    range: [150, 2000],
    rank: 2,
    line: 'Nothing within a billion light-years of us is heavier.',
    story: [
      'More than 8,000 galaxies in several clusters, together over ten million billion times as heavy as the Sun. Within about a billion light-years, nothing else comes close.',
      'Harlow Shapley came across it in the 1930s, as a part of the sky in the constellation Centaurus with far too many galaxies.',
    ],
    sources: [['https://sci.esa.int/web/planck/-/57952-shapley-supercluster', 'ESA']],
  },

  {
    key: 'perseus-pisces',
    name: 'Perseus–Pisces Chain',
    also: ['Perseus-Pisces Supercluster'],
    kind: 'wall',
    ra: 29.2,
    dec: 37.7,
    far: 219,
    size: 44,
    long: { ra: 117, dec: 9, half: 128 },
    back: 7,
    range: [150, 1100],
    line: 'A chain of clusters, 300 million light-years long.',
    story: [
      'One of the clearest chains in the whole map. The Perseus Cluster is at one end of it, and from there it goes on through several smaller ones. Next to it is a void about 100 million light-years wide.',
      'On the largest scale, everything looks like this. Galaxies form threads and sheets, and clusters are where those meet.',
    ],
    sources: [
      ['https://imagine.gsfc.nasa.gov/features/cosmic/nearest_superclusters_info.html', 'NASA'],
      ['https://imagine.gsfc.nasa.gov/features/cosmic/sheets_voids_info.html', 'Threads and sheets: NASA'],
    ],
  },
  {
    key: 'great-wall',
    name: 'The Great Wall',
    also: ['CfA2 Great Wall', 'Coma Wall'],
    kind: 'wall',
    ra: 193.4,
    dec: 30.7,
    far: 318,
    size: 240,
    flat: { ra: 182, dec: 46, thick: 62 },
    back: 3.2,
    range: [260, 1800],
    rank: 2,
    line: 'The first wall that anybody found, in 1989.',
    story: [
      'A sheet of galaxies, about 500 million light-years long and 300 million wide, but only some 15 million thick. The Coma Cluster is a part of it.',
      'Margaret Geller and John Huchra found it in 1989, while they measured one strip of the sky after the other. It was the largest thing known, until the Sloan Great Wall was found.',
    ],
    sources: [['https://imagine.gsfc.nasa.gov/features/cosmic/sheets_voids_info.html', 'NASA']],
  },
  {
    key: 'sloan-great-wall',
    name: 'Sloan Great Wall',
    kind: 'wall',
    ra: 182.9,
    dec: 3.3,
    far: 1020,
    size: 150,
    long: { ra: 84, dec: 2, half: 640 },
    back: 11,
    range: [900, 6000],
    rank: 3,
    line: 'More than a billion light-years of galaxies in a row.',
    story: [
      'It is 1.37 billion light-years long. Light needs longer to get from one end to the other than there have been animals on Earth. It was found in 2003, in the first maps of the Sloan survey, which is where most of the galaxies on this map are from.',
      'Strictly speaking, it isn’t one thing. Its parts are too far from each other for gravity to hold them together.',
    ],
    sources: [
      ['https://arxiv.org/abs/astro-ph/0310571', 'Gott and others, 2003'],
      ['https://imagine.gsfc.nasa.gov/features/cosmic/sheets_voids_info.html', 'NASA'],
    ],
  },

  {
    key: 'local-void',
    name: 'Local Void',
    kind: 'void',
    ra: 330.3,
    dec: 40.6,
    far: 113,
    size: 98,
    back: 4,
    range: [90, 600],
    line: 'There is hardly anything in here, and it begins next door.',
    story: [
      'A region with hardly any galaxies. It begins only some three million light-years from us and is about 200 million wide. As there is so little in it, nothing over there pulls at us, while everything on the other side does. So we drift away from it, at more than 200 km a second.',
      'Part of it is behind the Milky Way, where it is hard to look. The ball only shows roughly where it is.',
    ],
    sources: [
      ['https://ar5iv.labs.arxiv.org/html/1905.08329', 'Tully and others, 2019'],
      ['https://www.ifa.hawaii.edu/2019/07/astronomers-map-vast-void-in-our-cosmic-neighborhood/', 'University of Hawaii'],
    ],
  },
  {
    key: 'bootes-void',
    name: 'Boötes Void',
    also: ['Bootes Void', 'Great Void', 'The Great Nothing'],
    kind: 'void',
    ra: 220.5,
    dec: 46,
    far: 730,
    size: 146,
    back: 4,
    range: [400, 3000],
    rank: 1,
    line: 'A hole in the map, about 300 million light-years wide.',
    story: [
      'In 1981, Robert Kirshner and others were measuring galaxies in small patches of the sky. At this distance, in the constellation Boötes, they found next to nothing.',
      'It isn’t quite empty. On this map, the inner two thirds of it hold about a fifth as many galaxies as usual. Voids like this one fill most of space, and all that shines is crowded into the walls between them.',
    ],
    sources: [
      ['https://www.osti.gov/biblio/6269433', 'Kirshner and others, 1987'],
      ['https://imagine.gsfc.nasa.gov/features/cosmic/sheets_voids_info.html', 'How much of space is empty: NASA'],
    ],
  },

  {
    key: '3c-273',
    to: '@3c-273',
    name: '3C 273',
    kind: 'far',
    line: 'The first quasar that anybody recognized.',
    story: [
      'In 1963, Maarten Schmidt took apart the light of what looked like a star, and found that it is about two and a half billion light-years away. To look that bright from here, it has to outshine whole galaxies.',
      'It is a black hole that swallows gas, and the gas gets so hot that it glows. From a few tens of light-years away, it would look as bright as our Sun. It also shoots out a jet, some 300,000 light-years long.',
    ],
    sources: [['https://science.nasa.gov/missions/hubble/nasas-hubble-takes-the-closest-ever-look-at-a-quasar/', 'NASA']],
  },
  {
    key: 'mom-z14',
    name: 'MoM-z14',
    also: ['Farthest galaxy', 'Most distant galaxy'],
    kind: 'far',
    ra: 150.09333,
    dec: 2.27311,
    z: 14.44,
    size: 7000,
    back: 5,
    range: [9000, 80000],
    rank: 4,
    line: 'As of 2026, the farthest galaxy that is known.',
    story: [
      'Its light set out when the universe was only 280 million years old, and has been on its way for 13.5 billion years. Space has grown so much in the meantime that the galaxy is now almost 34 billion light-years away.',
      'The Webb telescope found it in 2025. It is one of many early galaxies that are surprisingly bright. There are about a hundred times as many of those as anybody had predicted.',
    ],
    sources: [
      ['https://science.nasa.gov/missions/webb/nasa-webb-pushes-boundaries-of-observable-universe-closer-to-big-bang', 'NASA, 2026'],
      ['https://arxiv.org/abs/2505.11263', 'Naidu and others, 2025'],
    ],
  },
  {
    key: 'oldest-light',
    name: 'The oldest light',
    also: ['Cosmic microwave background', 'Edge of the observable universe', 'Big Bang'],
    kind: 'far',
    at: [-0.0014587, -0.0232173, -0.0128609],
    size: 45280,
    back: 3.3,
    range: [30000, 1e6],
    quiet: true,
    line: 'As far as anybody can see, in every direction.',
    story: [
      'For its first 380,000 years, the universe was so hot that light couldn’t get through it, like in a fog. Then it cleared, everywhere at once. That light still reaches us, from all sides, as faint microwaves less than 3 degrees above absolute zero.',
      'The places that it comes from are about 45 billion light-years away by now. That isn’t the end of space. From any other place you would see just as far, only other things.',
      'This light is a tiny bit warmer in some spots than in others, by one part in 100,000. Out of those differences grew every cluster, wall and void on this map.',
    ],
    sources: [
      ['https://www.esa.int/Science_Exploration/Space_Science/Planck/Planck_and_the_cosmic_microwave_background', 'ESA'],
      ['https://www.astronomy.com/science/size-of-the-universe/', 'How far we can see: Astronomy'],
    ],
  },
];

/** Galaxies that many people know, for those who don't know where to begin: what they are called in the address, and a line. */
export const FAMOUS = [
  ['andromeda-galaxy', 'Andromeda Galaxy', 'The largest one near us'],
  ['triangulum', 'Triangulum', 'The third-largest of our group'],
  ['large-magellanic-cloud', 'Large Magellanic Cloud', 'Goes along with our own'],
  ['small-magellanic-cloud', 'Small Magellanic Cloud', 'Its smaller companion'],
  ['cigar-galaxy', 'Cigar Galaxy', 'Makes stars at a furious pace'],
  ['bodes-galaxy', 'Bode’s Galaxy', 'A neat spiral, right beside the Cigar'],
  ['centaurus-a', 'Centaurus A', 'A ball of stars that swallowed a spiral'],
  ['whirlpool', 'Whirlpool', 'With a small one at the end of its arm'],
  ['pinwheel', 'Pinwheel', 'Very large, and seen from straight above'],
  ['sombrero', 'Sombrero', 'With a broad brim of dust'],
  ['m-87', 'M 87', 'A giant, with the black hole that was photographed'],
];

/** The kinds, in the order of galaxies.js: what they are called, and what that means. */
export const KIND = {
  unknown: ['Galaxy', 'What shape it has isn’t in the lists that this map is made from.'],
  elliptical: ['Elliptical galaxy', 'A smooth ball of old stars, with hardly any gas left to make new ones. Most of them probably grew when others collided.'],
  lenticular: ['Lens-shaped galaxy', 'A disk like that of a spiral, but without arms. Most of its stars are old, and few new ones are added.'],
  Sa: ['Tightly wound spiral galaxy', 'A large bulge of old stars, with smooth arms wrapped closely around it.'],
  Sb: ['Spiral galaxy', 'Billions of stars in a turning disk, around a bulge of older ones. New stars light up along the arms.'],
  Sc: ['Open spiral galaxy', 'A small bulge and wide open arms, full of young blue stars and glowing gas.'],
  Sd: ['Ragged spiral galaxy', 'There is hardly any bulge, and the arms fall apart into patches of young stars.'],
  irregular: ['Irregular galaxy', 'It has no neat shape. Often that is because another galaxy came too close.'],
  peculiar: ['Disturbed galaxy', 'Something has pulled it out of shape, most likely the gravity of another galaxy.'],
  spheroidal: ['Dwarf galaxy', 'A faint and loose cloud of old stars. Its gas is gone, so there won’t be any new ones.'],
  'dwarf irregular': ['Dwarf galaxy', 'Small and ragged, but with gas that still turns into new stars.'],
  globular: ['Globular cluster', 'Not a galaxy, but a ball of old stars that goes around one.'],
  quasar: ['Quasar', 'A black hole in the middle of a galaxy that is swallowing gas. The gas gets so hot that it outshines all the stars around it.'],
  golden: ['Galaxy of old stars', 'Its light is golden. Blue stars don’t live long, so this one hasn’t made many new stars for a long time.'],
  blue: ['Galaxy of young stars', 'Its light is bluish, which comes from young and hot stars. New ones are still being born in it.'],
  mixed: ['Galaxy', 'Its light is a mixture of golden old stars and blue young ones, a little like that of our own.'],
};
export const BAR = 'A bar of stars goes across its middle, as in our own.';
/** How anybody knows how far away it is. */
export const HOW = {
  measured: 'From stars or supernovae in it, or from how fast it turns. All of those tell how bright something really is, and the farther away it is, the fainter it looks. Depending on the way, that can be off by a twentieth or by a fifth.',
  group: 'From the average of all galaxies that belong together here, because they move around each other.',
  redshift: 'From how much its light was stretched on the way. The longer light travels through space that grows, the redder it gets.',
};

/** The way out from the Earth: [seconds from the start, from how many km, the mark on the strip, what the picture says]. */
export const ZOOM = [
  [0, 2.3e4, 'Earth', 'The Earth, in its swarm of satellites.'],
  [4, 9.5e5, 'Moon', 'The path of the Moon. Nobody has ever been much farther out.'],
  [9, 5e8, 'Sun', 'The Sun. Its light takes eight minutes to get to us.'],
  [13, 1.35e10, 'Planets', 'All the planets, and room for much more in between.'],
  [17, 7e13, 'Next star', 'The next stars. Their light is on its way for years.'],
  [21, 8e14, '', 'Most stars are too faint to be seen from the Earth.'],
  [25, 1.2e16, '', 'Most of the stars that you can see at night are in here.'],
  [31, 1.55e18, 'Milky Way', 'The Milky Way. More than a hundred billion suns.'],
  [36.5, 8.5e19, 'Andromeda', 'Andromeda. Its light takes two and a half million years.'],
  [42, 2.2e21, 'Virgo', 'Now every dot is a galaxy, many with billions of suns.'],
  [46.5, 9e21, '', 'They form walls and chains, with empty space in between.'],
  [51, 4.6e22, '', 'Where it is dark, nobody has looked, or dust is in the way.'],
  [55, 2.4e23, 'Quasars', 'In blue, quasars. Each of them outshines a whole galaxy.'],
  [60, 1.41e24, 'The edge', 'All that can be seen from here. The rim is the oldest light.'],
];

/** Where to cut the slice: how far to the north of us, what is there, and a line. */
export const CUTS = [
  [0, 'Through our own place', 'Everything on the same level as we are.'],
  [59, 'Through the Sloan Great Wall', 'It runs across the left side.'],
  [161, 'Through the Coma Cluster', 'With the Great Wall that it is a part of.'],
  [525, 'Through the Boötes Void', 'The large hole on the left.'],
];

/**
 * The flight from one galaxy with a photo to the next, the nearest first: its name as in an address, and what the picture says about it, in at most 62
 * characters. These facts are from what ESA and NASA wrote about the photos.
 */
export const UP_CLOSE = [
  ['bodes-galaxy', 'Its arms wind all the way down to its middle.'],
  ['southern-pinwheel', 'Where it glows pink, stars are being born.'],
  ['pinwheel', 'Its disk is far wider than that of our own galaxy.'],
  ['whirlpool', 'Its small neighbor may be why its arms stand out so well.'],
  ['ngc-1073', 'A bar of stars goes across it, as in our own galaxy.'],
  ['ngc-4414', 'No long arms, only many short pieces of them.'],
  ['ngc-1300', 'Its arms begin at the two ends of a straight bar of stars.'],
  ['ngc-1672', 'Curtains of dust make the stars behind them look redder.'],
  ['ngc-3982', 'Not even half as wide as our own galaxy.'],
  ['ngc-2775', 'Smooth in the middle, with a dusty ring of stars around it.'],
  ['ngc-3370', 'Stars that pulse in it told how far away it is.'],
  ['superman-galaxy', 'With the bar in its middle, its arms make an S.'],
  ['ngc-922', 'A smaller galaxy went right through it long ago.'],
  ['ngc-4622', 'It turns the other way than its arms made everybody think.'],
  ['ngc-5335', 'It has a bar and patches of new stars, but no real arms.'],
  ['ugc-2885', 'More than twice as wide as our own galaxy.'],
  ['lindsay-shapley-ring', 'A small galaxy went through it and left this ring of stars.'],
  ['ngc-4921', 'Few stars are born in it, so it looks like a ghost.'],
  ['ugc-12158', 'What we see of it is 400 million years old.'],
  ['ngc-2008', 'The farthest on this flight, with its arms wide open.'],
];
/** How the photo of a galaxy became something to fly around. */
export const LAID = [
  'From our side you see the photo as it is. Nobody has ever seen any of these galaxies from anywhere else, so all other sides are worked out.',
  'A galaxy like this is a thin, round disk that leans. How much it leans was measured, so the photo can be laid into the disk. The dust lies in the thinnest layer, young stars around it in a thicker one, and the old stars in the middle form a ball. How thick all that is comes from galaxies that we happen to see from the side.',
  'Which side is nearer to us is read from the dust. On the near side it lies in front of the bright middle and looks darker. Where it is hard to tell, this can be wrong, and then everything leans the other way.',
  'Where the photo ends before the galaxy does, a smooth glow goes on for a bit. Stars of our own galaxy that stand in front of it are dimmed, and its neighbors in the same photo are taken out.',
];

export const HONESTLY = [
  'Where the galaxies are is measured. For nearly all of them, that comes from how much their light was stretched on its way to us. Distances are those of today, after space has grown while the light was traveling. How fast it grows is known to a few percent, so other maps have everything a little closer or farther.',
  'Galaxies in a cluster also race around each other. That stretches their light, too, and makes some of them seem too near and others too far. Without a correction, every cluster would be a long finger that points at us. Here those that belong together were found and put back into a ball. How deep in it each one sits is made up.',
  'Dark wedges are where nobody has looked yet, or where the dust of our own galaxy is in the way. The straight edges and thin strips are the borders of what the surveys covered. And the farther out, the brighter a galaxy has to be to get on the map. That it gets thinner doesn’t mean that there are fewer.',
  'Galaxies in crowded places are drawn brighter than they are, and the colors are stronger than you would see them. Gold stands for old stars and blue for young ones.',
  'Up close, how large a galaxy is and how it leans is measured. Almost 200 of them look the way they do in Hubble’s photos. The arms of all others are drawn like those of their kind. For the real ones, see the photo on the page of each. Which side of it is the near one, nobody knows for most.',
];
/** Where the photos are from. Who made each of them is said next to it. */
export const PHOTOS = [
  ['https://esahubble.org/images/', 'The photos: ESA/Hubble', 'CC BY 4.0'],
  ['https://science.nasa.gov/mission/hubble/science/universe-uncovered/hubble-galaxies/', 'Disks, arms and balls of old stars: NASA', ''],
];
export const SOURCES = [
  ['https://arxiv.org/abs/1108.0669', 'The near ones: 2MASS Redshift Survey', 'Huchra and others, 2012'],
  ['https://www.sdss.org/', 'The great map: Sloan Digital Sky Survey', ''],
];
