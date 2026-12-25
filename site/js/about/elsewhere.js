// What there is to say about the night sky of other places. What an eye could count there is worked out in ../elsewhere.js, so these texts only have what those numbers
// don't say. Looked up in December 2026.

/** `name` is on the button, `title` over the card and `line` in lists. `text` is the story, `how` says what is known and what is made up, and `from` is where that is from. */
export const SKIES = {
  home: {
    name: 'Home',
    title: 'Your own sky',
    line: 'The night over your city, without any city lights.',
    text: [
      'This is what you could see tonight if every lamp in the city were out. Each of these stars is a sun, and nearly all of them are our neighbors: they are less than 3,000 light-years away, while our Galaxy is 100,000 wide.',
      'So it is only the place that makes our night look like this. Pick another one, and the Earth goes there, together with the Sun, the Moon and all the planets.',
    ],
    how: ['These are the real stars, where they really are. How faint a star an eye can still see depends on how dark the sky behind it is, and that was worked out by Bradley Schaefer in 1990.'],
    from: [],
  },
  cluster: {
    name: 'Star cluster',
    title: 'The Earth in a star cluster',
    line: 'In the middle of M13, among hundreds of thousands of stars.',
    text: [
      'M13 is a ball of hundreds of thousands of stars, the best known one of its kind in the north. From here it is a faint smudge in Hercules. This is your sky if the Earth were in the middle of it.',
      'Our nights would be over: with so many suns so close by, it would never be darker than under a bright Moon. The faintest stars would drown in that light, and there would still be eight times as many as we see.',
      'In 1974, a radio telescope at Arecibo sent a message to M13. It has another 24,000 years to go.',
      'Isaac Asimov thought of such a sky in 1941. In his story “Nightfall”, people in a giant cluster have six suns, and see the night only once in 2,049 years. It comes with 30,000 stars.',
    ],
    how: [
      'Where each star stands is made up. How many there are of each kind, how bright those are and how closely they crowd toward the middle is known from measurements of M13. In 2014, two astronomers worked out the sky inside of a cluster like this one, and also came to about 10,000 stars as bright as the brightest ones of ours.',
      'The real M13 stands somewhere else in the sky. Here, we go toward it wherever your city sees it best.',
      'Would there be planets? The stars of M13 have only a thirtieth of the iron of our Sun, so perhaps not many. One is known in another cluster like it: it is more than twice as heavy as Jupiter, and 13 billion years old.',
    ],
    from: [
      ['https://people.smp.uq.edu.au/HolgerBaumgardt/globular/fits/ngc6205.html', 'M13 in numbers', 'Baumgardt'],
      ['https://heasarc.gsfc.nasa.gov/W3Browse/catalog/globclust.html', 'All clusters like it', 'Harris'],
      ['https://www.astronomy.com/science/july-2014-life-inside-a-globular-cluster/', 'Life inside a cluster', 'Astronomy'],
      ['https://www.yorku.ca/professor/jeremywebb/globular-cluster-vr/', 'Inside one, in VR', 'York University'],
      ['https://science.nasa.gov/missions/hubble/oldest-known-planet-identified/', 'The oldest planet', 'NASA'],
      ['https://as.cornell.edu/news/google-celebrates-arecibo-message-extraterrestrials', 'The message to M13', 'Cornell'],
      ['https://en.wikipedia.org/wiki/Nightfall_(Asimov_novelette_and_novel)', 'Asimov’s “Nightfall”', 'Wikipedia'],
    ],
  },
  outside: {
    name: 'Outside',
    title: 'The Earth outside the Milky Way',
    line: 'Our whole Galaxy in the sky, and hardly a star.',
    text: [
      'What we call stars are the closest neighbors of the Sun. Fly out of the disk of our Galaxy, and they go out one after the other. After 6,000 light-years, about one in ten is left.',
      'From 60,000 light-years above it, the whole Milky Way would fill the sky, as wide as 150 full Moons in a row. All of its light together would be about as bright as Venus, but spread over a quarter of the sky. So it would be huge and faint: except for its middle, no brighter than the band of the Milky Way is to us.',
      'A few stars really go there. The black hole in the middle of our Galaxy has thrown one of them out, S5-HVS1, at 1,700 kilometers a second. It will never come back.',
    ],
    how: [
      'On the way you pass the real stars, nearly all of them at their measured distance. The ones farther out are made up, after a model by John Bahcall and Raymond Soneira of how many there are of each kind, and how they thin out.',
      'Nobody has ever seen our Galaxy from outside. Its arms and the bar in its middle are put together from what can be measured from in here, and how brightly it shines is known: at our distance from the middle, about 24 Suns from each square of 3.3 by 3.3 light-years.',
    ],
    from: [
      ['https://ar5iv.labs.arxiv.org/html/astro-ph/0608193', 'How bright it is', 'Flynn, 2006'],
      ['https://adsabs.harvard.edu/pdf/1980ApJS...44...73B', 'Where its stars are', 'Bahcall, 1980'],
      ['https://www.cmu.edu/news/stories/archives/2019/november/runaway-star-ejected-from-galactic-heart-of-darkness.html', 'A star thrown out', 'Carnegie Mellon'],
      ['https://www.centauri-dreams.org/2015/06/05/the-view-from-outside-the-galaxy/', 'What it would look like', 'Centauri Dreams'],
    ],
  },
  center: {
    name: 'The center',
    title: 'The Earth at the center of the Milky Way',
    line: 'One light-year from its black hole, where no night gets dark.',
    text: [
      'Nowhere in our Galaxy do the stars stand closer together than around the black hole in its middle. One light-year from there, their light would keep every night as light as dusk, and you could read a book by it at midnight.',
      'Dozens of them would be brighter than our full Moon, each only a point. By noon thousands would still be there, in the blue sky.',
      'The black hole itself would be a dark dot, as wide as a tennis ball looks from ten kilometers away. It wouldn’t swallow us: together with the Sun and all planets, the Earth would go around it once in about 7,600 years.',
    ],
    how: [
      'How many stars there are is known from their weight and from their light, which reaches us as heat rays, because dust hides them from our eyes. Where each of them stands is made up. So is how bright each of the young blue ones is, but not how brightly they shine together.',
      'Left out are the gas that glows there, a ring of dust farther out, and that other stars would come so close now and then that the planets would not stay on their paths forever.',
    ],
    from: [
      ['https://arxiv.org/pdf/1701.03817', 'The stars around it', 'Schödel, 2018'],
      ['https://arxiv.org/pdf/1006.0064', 'The whole center', 'Genzel, 2010'],
    ],
  },
  void: {
    name: 'The void',
    title: 'The Earth where there are no galaxies',
    line: '50 million light-years into the emptiness next door.',
    text: [
      'Next to our Galaxy begins the Local Void, a region with almost nothing in it. It is at least 150 million light-years wide, and this is 50 million light-years into it.',
      'Not one star and not one galaxy could be seen with bare eyes. Every light in the night would belong to the Sun: the planets, the Moon, a comet now and then, and the satellites that we launch.',
      'We are lucky to have so many neighbors. An astronomer once said of an even larger void that, in the middle of it, we would not have known before the 1960s that there are any other galaxies.',
    ],
    how: [
      'The galaxies are the real ones, from the same map as in “The galaxies around us”. The brightest one would be about twelve times too faint for bare eyes, and the closest one that is on the map more than 25 million light-years away.',
      'The void isn’t quite empty. One small galaxy is known for certain to be in there all by itself, KK 246, and perhaps 15 others.',
    ],
    from: [
      ['https://arxiv.org/abs/0705.4139v2', 'The Local Void', 'Tully, 2008'],
      ['https://www.ifa.hawaii.edu/2019/07/astronomers-map-vast-void-in-our-cosmic-neighborhood/', 'A map of it', 'Hawaii, 2019'],
      ['https://esahubble.org/images/potw2020a/', 'The galaxy in there', 'ESA/Hubble'],
      ['https://asd.gsfc.nasa.gov/blueshift/?p=5659', 'A larger void', 'NASA'],
    ],
  },
};
/** Where the limit of an eye is from, for all of them. */
export const EYES = ['https://ui.adsabs.harvard.edu/abs/1990PASP..102..212S/abstract', 'What an eye can see', 'Schaefer, 1990'];
