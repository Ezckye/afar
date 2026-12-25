// What there is to say about stars that explode: over the visitor's city one day, and the ones that people really saw. See ../burst.js for the sums, and tools/make-bursts.py for where
// the curves of their light come from.
export const BURST = {
  /** What happens in it, by its kind. */
  kinds: {
    giant: 'When the fuel in the middle of a star this heavy runs out, its core falls in on itself in less than a second, and the rest is blown into space.',
    dwarf: 'Next to an ordinary star there is a white dwarf, the small and heavy rest of a star that has burned out. If too much gas falls onto it, all of it burns up at once, and nothing is left.',
  },
  names: { giant: 'A core that falls in', blue: 'A core that falls in', bare: 'A core that falls in', dwarf: 'A white dwarf burns up', nova: 'A layer of gas explodes' },
  /** By what a star of its kind is known to end like that, or perhaps: {name}, {power}. */
  yes: '{name} gives as much light as {power} Suns. Only a heavy star can do that, and one that heavy does not end quietly.',
  perhaps: '{name} is close to the limit. It may end like this, or shrink to a white dwarf without any explosion. Nobody can tell yet.',
  /** The light on its way: {ly}, {year}. */
  way: 'Its light is on the way for about {ly} years. So if you saw this tonight, the star would have been gone since about {year}.',
  /** The first sign. {n} */
  neutrinos: 'The first sign would not be the light. Hours before, neutrinos from the core get here, particles that go through nearly everything. About {n} of them would go through you, and you would not feel a thing. But detectors deep underground would, and send an alarm around the world.',
  sharp: 'All of this light comes from a single point. So the shadows it throws are sharper than any from the Sun or the Moon.',
  danger: [
    'No. To do us harm, a star would have to explode within about 160 light-years. The only one known to do so one day that is as close as that is IK Pegasi. It has about 1.9 billion years to go, and will be far away by then.',
  ],
  how: [
    'How the light rises and fades is taken from a star of the same kind that exploded in another galaxy or next to ours, and that telescopes watched for years. For red giants that is one of 1999. Its first days are an estimate, and so is what comes after a year and a half: from there on, it fades like the one of 1987.',
    'Not all stars of a kind explode alike. Some were ten times brighter than others.',
    'The veil and the rays around the point are not in the sky. They come about in the eye when a light is that bright. Here they are drawn the way they look to most people, not measured.',
    'It is as dark here as far outside of a city. But this star would be hard to miss in any street.',
  ],
  all: [
    'Stars like the Sun end quietly. Only the heavy ones explode, those with more than about eight times its mass. They are rare, but they shine so brightly that we see them from far away. So among the stars that you see without a telescope, about every thirtieth is one of them, and among the brightest ones about every fourth.',
    'None of them is known to be about to do it. In our whole galaxy it happens once or twice in a hundred years, and mostly behind dust, where nobody sees it. The last one that people surely saw was that of 1604.',
    'How heavy a single star is can hardly be measured. The rings here go by how much light it gives. For the ones with a published mass, that comes out right.',
  ],
  from: [
    ['https://www.astronomy.com/science/when-betelgeuse-goes-supernova-what-will-it-look-like-from-earth/', 'What Betelgeuse will look like', 'Astronomy'],
    ['https://arxiv.org/html/2507.15966', 'What is known of Betelgeuse', 'Study, 2025'],
    ['https://github.com/astrocatalogs/supernovae', 'How other stars faded', 'Open catalog'],
    ['https://news.fnal.gov/2020/10/if-betelgeuse-goes-boom-how-dune-would-respond-to-a-nearby-supernova/', 'Neutrinos come first', 'Fermilab'],
    ['https://www.scientificamerican.com/article/is-earth-safe-from-a-nearby-supernova/', 'How close is too close', 'Sci. American'],
    ['https://arxiv.org/abs/2009.03438', 'How often it happens', 'Study, 2020'],
  ],
};

/** The stars with a page of their own: what is known of each, and what the sky has lost when it is over. */
export const STAR = {
  betelgeuse: {
    text: ['Betelgeuse is near the end of its life. It is 10 to 20 times as heavy as the Sun, and so wide that it would swallow Mars. Most likely it will explode within the next 100,000 years. Nobody can tell when, and tonight is possible, only not likely.'],
    end: 'Orion has lost its shoulder.',
    how: 'How far away it is, is hard to measure: studies say between 410 and 720 light-years. Here it is 724, as in the study that this was compared with. At 410, it would be three times as bright.',
  },
  antares: {
    text: ['Antares is the heart of the Scorpion, and as heavy as 11 to 16 Suns. It is a red giant like Betelgeuse and will end the same way, but probably not for another million years.'],
    end: 'The Scorpion has lost its heart.',
  },
  spica: {
    text: ['Spica is two blue stars that circle each other every four days. The larger one is as heavy as 10 or 11 Suns. In some million years it will swell up, turn red and explode. It is one of the closest stars that will.'],
    end: 'The Virgin has lost her ear of wheat.',
  },
  rigel: {
    text: [
      'Rigel is a blue giant, 21 times as heavy as the Sun. Blue giants are smaller than red ones, and when one of them exploded in 1987, it was a good deal fainter than others. This is how Rigel would look if it did the same.',
      'If it swells up and turns red before, as Betelgeuse has, it would get about as bright as the Moon when half of it is lit.',
    ],
    end: 'Orion has lost its foot.',
    from: ['https://en.wikipedia.org/wiki/Rigel', 'What will become of Rigel', 'Wikipedia'],
  },
  regor: {
    text: ['Regor has already blown its outer layers into space, so that its hot core lies bare. That core still has the mass of 8 or 9 Suns. Next to it is a star of about 28 Suns, and one day both of them will explode.'],
    end: 'The Ship’s Sails have lost their brightest star.',
    from: ['https://en.wikipedia.org/wiki/Gamma_Velorum', 'What is known of Regor', 'Wikipedia'],
  },
  'ik-pegasi': {
    text: [
      'IK Pegasi is hard to make out in the sky, and yet it is the closest star that is known to end like this. An ordinary star and a white dwarf circle each other there. When the ordinary one swells up, its gas will pour onto the white dwarf until that burns up all at once.',
      'That is about 1.9 billion years away, and the two will have moved far away from us by then. This is how it would look from where they are now.',
    ],
    end: 'And nobody would miss it.',
    from: ['https://en.wikipedia.org/wiki/IK_Pegasi', 'What is known of IK Pegasi', 'Wikipedia'],
  },
  't-crb': {
    text: [
      'This one is not the end of a star. A white dwarf takes gas from the red giant next to it, and about every 80 years that layer of gas explodes. The star itself survives and starts all over again.',
      'It did so in May 1866 and in February 1946, and 80 years after that is 2026. For a night or two it is about as bright as the North Star, and a week later it is gone from the eye.',
    ],
    end: 'Gone again, for 80 years.',
    from: ['https://en.wikipedia.org/wiki/T_Coronae_Borealis', 'What is known of it', 'Wikipedia'],
  },
};

/**
 * The ones that people saw. `notes` is what they wrote about it, each with its date by the calendar of that time: `on` for the best hour of a day, `at` for a certain moment, and neither for
 * the moment with which the page opens. With `noon` it was seen by day.
 */
export const TOLD = {
  1006: {
    text: [
      'No other star in all the books was as bright as this one: about 16 times as bright as Venus. Ali ibn Ridwan, who saw it in Cairo as a young man and later became a famous doctor, gave it a little more than a quarter of the light of the Moon. From what is left of it, it was more like a hundredth.',
      'Monks saw it from St. Gallen in Switzerland, too. There it stood in the farthest south, only a few degrees above the horizon, and they could follow it for three months.',
    ],
    left: 'It was a white dwarf that burned up, 7,200 light-years away. A round shell of hot gas is left of it, about 65 light-years across. Radio telescopes found it in 1965.',
    notes: [
      { on: [1006, 4, 30], line: 'A new star, low in the south.', small: 'A day later, China sees it, too. People there can make things out by its light.' },
      { line: 'The brightest star in all the books.', small: 'Ali ibn Ridwan of Cairo compares it to the Moon.' },
      { on: [1006, 8, 28], line: 'It sinks into the evening light.', small: 'In a few days, it will be up only while the Sun is.' },
      { on: [1006, 11, 26], line: 'China finds it again, before sunrise.', small: 'It has been hidden by the Sun for almost three months.' },
      { on: [1007, 8, 25], line: 'Almost lost in the evening light.', small: 'A few weeks later, China can’t find it anymore.' },
    ],
    from: [
      ['https://arxiv.org/pdf/astro-ph/0301603', 'What the old books say', 'Study, 2003'],
      ['https://arxiv.org/html/2509.04127v1', 'Reports from Cairo', 'Study, 2025'],
      ['https://en.wikipedia.org/wiki/SN_1006', 'All that is known of it', 'Wikipedia'],
    ],
  },
  1054: {
    text: [
      'China’s astronomers watched the sky every night, because anything new in it could be a sign for the emperor. On July 4, 1054, they found a guest star before sunrise. It was reddish white, and for 23 days it could even be seen by day.',
      'Japan saw it as well, and so did a doctor in Constantinople. From Western Europe, no report is known that is beyond doubt.',
    ],
    left: 'What is left is the Crab Nebula, 6,500 light-years away. It is 11 light-years across, and still grows by 1,500 km every second. The core of the star is in its middle and turns 30 times a second.',
    notes: [
      { line: 'A guest star, before sunrise.', small: 'So China calls a star that comes and goes again.' },
      { on: [1054, 7, 16], noon: true, line: 'It can be seen by day, like Venus.', small: 'For 23 days, with rays in all directions.' },
      { on: [1054, 8, 27], line: 'They congratulate the emperor.', small: 'To his astronomer, it means that there is a person of great worth.' },
      { on: [1055, 1, 10], line: 'It is still there half a year later.', small: 'Nobody wrote down how fast it faded.' },
      { on: [1056, 4, 6], line: 'The guest has left.', small: '642 days after it came, there is nothing to see anymore.' },
    ],
    from: [
      ['https://arxiv.org/pdf/astro-ph/0301603', 'What the old books say', 'Study, 2003'],
      ['https://en.wikipedia.org/wiki/SN_1054', 'All that is known of it', 'Wikipedia'],
      ['https://en.wikipedia.org/wiki/Crab_Nebula', 'The Crab Nebula', 'Wikipedia'],
    ],
  },
  1181: {
    text: [
      'It was the faintest of the old ones, no brighter than Vega. South China saw it on August 6, 1181, and Japan a day later. In Cairo, a poet put it into a poem. Even the astronomers were surprised by it, he writes.',
    ],
    left: 'For a long time, nobody knew what was left of it. In 2013, the amateur astronomer Dana Patchick found a round cloud in pictures from a space telescope, 7,500 light-years away. In its middle is one of the hottest stars known, at about 200,000 °C. Two white dwarfs seem to have run into each other there, and the explosion was too weak to destroy all of it.',
    notes: [
      { line: 'A new star in Cassiopeia.', small: 'South China sees it first.' },
      { on: [1181, 10, 6], line: 'Japan can still see it.', small: 'Two months have gone by.' },
      { on: [1182, 1, 10], line: 'In Cairo, it gets into a poem.', small: 'It is in praise of Saladin, and says that the star stands still.' },
      { on: [1182, 2, 6], line: 'Gone, after 185 days.', small: 'What is left of it will be found in 2013.' },
    ],
    from: [
      ['https://ar5iv.labs.arxiv.org/html/2105.12384', 'What was found in its place', 'Study, 2021'],
      ['https://arxiv.org/html/2509.04127v1', 'The poem from Cairo', 'Study, 2025'],
      ['https://en.wikipedia.org/wiki/SN_1181', 'All that is known of it', 'Wikipedia'],
    ],
  },
  1572: {
    text: [
      'Tycho Brahe was walking home before dinner when he saw a star right overhead that had never been there. He didn’t trust his eyes. So he asked his servants, and then some people who were passing by. They could see it, too.',
      'For 16 months he measured where it stood and how bright it was. It never moved against the other stars, so it had to be farther away than the Moon. Until then, scholars in Europe had been sure that nothing ever changes among the stars.',
    ],
    left: 'It was a white dwarf that burned up, 8,000 to 9,800 light-years away. In 2008, astronomers saw its light a second time. It had bounced off dust, and got here 436 years after the rest.',
    notes: [
      { line: 'A star that has never been there.', small: 'Tycho Brahe sees it right overhead, on his way to dinner.' },
      { on: [1572, 11, 20], noon: true, line: 'On clear days, it shows at noon.', small: 'It is as bright as Venus. By night, it shines through clouds.' },
      { on: [1572, 12, 14], line: 'As bright as Jupiter, by now.', small: 'It has begun to fade.' },
      { on: [1573, 1, 15], line: 'A little fainter than Jupiter.', small: 'And red by now, like Aldebaran.' },
      { on: [1573, 3, 1], line: 'Like the brightest stars.', small: 'It is still red, he writes.' },
      { on: [1573, 4, 30], line: 'Like the stars of the Big Dipper.', small: 'It has turned white again.' },
      { on: [1573, 7, 31], line: 'One star among many.', small: 'Of the third magnitude.' },
      { on: [1573, 10, 31], line: 'Getting hard to find.', small: 'Of the fourth magnitude.' },
      { on: [1574, 2, 14], line: 'Barely there.', small: 'Of the sixth magnitude, the last one that eyes can see.' },
      { on: [1574, 3, 20], line: 'Gone, after 16 months.', small: 'Something has changed up there, after all.' },
    ],
    from: [
      ['https://arxiv.org/pdf/2309.10120', 'What he wrote, month by month', 'Study, 2023'],
      ['https://jila.colorado.edu/~ajsh/courses/astr1120_03/text/chapter6/tycho.htm', 'How he found it', 'In his own words'],
      ['https://arxiv.org/pdf/astro-ph/0309009', 'Its brightness and color', 'Study, 2003'],
      ['https://www.ipmu.jp/en/node/7535', 'Its light, a second time', 'Japan, 2008'],
      ['https://en.wikipedia.org/wiki/SN_1572', 'All that is known of it', 'Wikipedia'],
    ],
  },
  1604: {
    text: [
      'In October 1604, Mars passed Jupiter less than two degrees away, and Saturn was close by. Whoever looked at that on October 9 found a fourth light next to them.',
      'Johannes Kepler saw it for the first time on October 17, from Prague. He followed it for a year with nothing but his eyes, and wrote a book about it. Astronomers in Korea put down how bright it was nearly every night.',
    ],
    left: 'It was a white dwarf that burned up, at most 20,000 light-years away. It is the last star of our own galaxy that people have surely seen explode.',
    notes: [
      { on: [1604, 10, 9], line: 'Italy sees a new star.', small: 'As red as Mars, and right next to Mars, Jupiter and Saturn.' },
      { on: [1604, 10, 15], line: 'As bright as Jupiter, after six days.', small: 'And it looks like Jupiter, too, no longer red.' },
      { line: 'Kepler sees it, too.', small: 'Low in the evening sky over Prague, between Jupiter and Saturn.' },
      { on: [1604, 11, 5], line: 'At its brightest, for Korea.', small: 'Soon it will be too close to the Sun.' },
      { on: [1605, 1, 3], line: 'Back again, before sunrise.', small: 'Meanwhile it has lost most of its light.' },
      { on: [1605, 4, 21], line: 'One star among many.', small: 'About as bright as Sabik, which is still there.' },
      { on: [1605, 8, 13], line: 'Getting hard to find.', small: 'As faint as the fainter stars of the Little Dipper.' },
      { on: [1605, 10, 8], line: 'The last time that anybody sees it.', small: 'No star of our galaxy has been seen to explode since then.' },
    ],
    from: [
      ['https://arxiv.org/pdf/1612.07399', 'All reports, day by day', 'Study, 2016'],
      ['https://www.nasa.gov/history/420-years-ago-astronomer-johannes-kepler-observes-a-supernova/', 'Kepler and the star', 'NASA'],
      ['https://en.wikipedia.org/wiki/Kepler%27s_Supernova', 'All that is known of it', 'Wikipedia'],
    ],
  },
  1987: {
    text: [
      'On the night of February 24, 1987, Ian Shelton took a photo of a small galaxy next to ours, through a telescope in Chile. There was a bright star on it that hadn’t been there the night before. He walked outside, looked up and saw it. Oscar Duhalde had seen it from the same mountain that night, too.',
      'It was the brightest one since 1604, and the first of which something else than light was caught: 25 neutrinos, in Japan, America and Russia, two to three hours before the light.',
    ],
    left: 'It was a blue giant, 168,000 light-years away. In 2024, the Webb telescope found signs of what has become of its core: a neutron star.',
    notes: [
      { at: [1987, 2, 23, 7.6], line: 'Nobody notices a thing.', small: 'But 25 neutrinos are caught, in Japan, America and Russia.' },
      { line: 'A star that wasn’t there yesterday.', small: 'Ian Shelton finds it on a photo. Then he walks outside and looks up.' },
      { on: [1987, 5, 20], line: 'At its best, after three months.', small: 'Most others are past their best by then.' },
      { on: [1987, 12, 10], line: 'Too faint for the eye now.', small: 'Telescopes keep watching what is left of it.' },
    ],
    from: [
      ['https://content.time.com/time/subscriber/article/0,33009,963820,00.html', 'The night it was found', 'Time, 1987'],
      ['https://en.wikipedia.org/wiki/SN_1987A', 'All that is known of it', 'Wikipedia'],
    ],
  },
};
