// What there is to say about an aurora over one's own city, and about the nights on which people far from the poles really saw one. See ../lights.js for the sums, and
// tools/make-lights.py for how far the light of each storm came.
export const LIGHTS = {
  text: ['Electrons from far out rush down along the lines of the Earth’s magnetic field and make the air glow: green about 100 to 200 km up, and red above that, up to 400 km and more. On most nights that happens around the magnetic poles. A storm from the Sun pushes it toward the equator, and the stronger the storm, the farther it comes.'],
  /** Over a place where there are auroras all the time, and over one that lies even closer to the pole than they do. */
  ordinary: 'There is always a ring of light around the magnetic pole, brighter on some nights and fainter on others. {place} lies right below it, so an ordinary night will do.',
  inside: 'There is always a ring of light around the magnetic pole. {place} lies inside of it, so close to the pole that most of the light stands on the side of the equator.',
  /** What it is like to look at. */
  more: ['With the eye alone, most of it looks pale, because our eyes hardly see colors in the dark. A camera collects light for seconds and shows more of the green and the red. The rays all run along the same lines, so they seem to come together in one point high up, like the rails of a track.'],
  /** The other end of the line over the city. */
  twin: 'The electrons run along the line to both of its ends. So whenever there is an aurora, there is another one at the other end, on the other half of the Earth. On eighteen flights, two planes once went along under both ends at the same moments, one from Alaska and one from New Zealand. Sometimes the two lights were exact copies of each other.',
  both: 'On September 16, 1770, an aurora was seen from both halves of the Earth: in northern China, and from James Cook’s ship south of Java.',
  how: [
    'How the lines run is measured. It is the field of today, from the model that scientists all over the world use, and for the old storms that of their year.',
    'How strong a storm it takes comes from a study of 2025, which compared storms with how far from the poles people saw their light overhead. For two storms out of three it is right to within a quarter. The faint red light can come farther still: in May 2024 it stood overhead where this asks for about 700 nanoteslas, and the storm had 412.',
    'How far each of the old storms came is worked out from diaries, ships’ logs and newspapers. For the same storm, studies can be five degrees apart.',
    'How the curtains wind and how such a night goes is made up, the way they usually do. Nobody recorded those of the old storms. How bright the light is, is a rough guess: some great auroras were as bright as a full Moon.',
    'It is as dark here as far outside of the city. Between the lamps of a city, only the brightest parts would be left.',
  ],
  from: [
    ['https://pubs.usgs.gov/publication/70270107', 'How far a storm’s light comes', 'USGS, 2025'],
    ['https://www.ncei.noaa.gov/products/international-geomagnetic-reference-field', 'The Earth’s magnetic field', 'IGRF-14'],
    ['https://www.spaceweatherlive.com/en/auroral-activity/top-50-geomagnetic-storms.html', 'The strongest since 1957', 'Kyoto'],
    ['https://pubs.usgs.gov/publication/70222571', 'How rare great storms are', 'USGS, 2021'],
    ['https://www.gi.alaska.edu/alaska-science-forum/auroras-north-and-south', 'A plane at each end', 'Alaska'],
    ['https://arxiv.org/pdf/1711.00690', 'Seen from both halves', '1770'],
  ],
};

/** What happened in each of the storms, what people saw at the place where one can stand here, and in one line for the picture. */
export const TOLD = {
  1770: {
    line: 'Red light over half of the northern sky.',
    text: [
      'On nine nights in September 1770, people in Japan and China saw the sky glow red. There are 111 reports of it. The Sun had a group of spots that was twice as large as that of 1859.',
      'Nothing measured this storm. From how far its light came, it must have been about as strong as that of 1859, which is the strongest in the books.',
    ],
    saw: [
      'A diary from Kyoto says that red clouds covered half of the northern sky and reached up into the Milky Way. A painting from that night shows them as stripes that spread out like rays.',
      'From that painting and the diary, two researchers worked out how high the light must have been: between 200 and 500 km.',
    ],
    from: [
      ['https://arxiv.org/pdf/1711.00690', 'Nine nights in 1770', 'Study'],
      ['https://www.soken.ac.jp/en/news/2017/20171003.html', 'The painting, worked out', 'Sokendai'],
      ['https://www.smithsonianmag.com/smart-news/modeling-ancient-solar-storm-180965132/', 'The diary from Kyoto', 'Smithsonian'],
    ],
  },
  1859: {
    line: 'Blood red, over a third of the sky.',
    text: [
      'On September 1, 1859, two people in England saw a flash on the Sun, the first flare on record. The cloud that came with it took only 17.6 hours to get here. Most take days. It is the strongest storm that anybody has measured.',
      'Telegraph lines threw sparks and gave people shocks. Two operators in Boston and Portland switched off their batteries and went on talking for two hours, on the current from the sky alone.',
    ],
    saw: [
      'In Santiago the light came up in the south at about 1 AM, pink at first and then blood red. Between 2 and 2:30 AM it covered a third of the sky, and one of those who watched saw it reach past the point overhead. It was as light as under the Moon.',
      'In Valparaíso people compared it to a red cloak of fire. By 5 AM it was over.',
    ],
    from: [
      ['https://arxiv.org/pdf/2008.13180', 'The reports from Chile', 'Study, 2020'],
      ['https://en.wikipedia.org/wiki/Carrington_event', 'The storm of 1859', 'Wikipedia'],
    ],
  },
  1872: {
    line: 'A bright arc, almost right overhead.',
    text: [
      'No other aurora in the books has stood overhead so close to the magnetic equator. It was seen from Bombay, Aden, Khartoum and Mauritius.',
      'The telegraph cable between Ireland and Newfoundland, which worked with a few dozen volts, carried up to 2,000. In Japan it was so light that people could count the trees on the mountains.',
    ],
    saw: [
      'At about 2 AM on February 5, the Italian consul saw a bright arc in Shanghai, almost 50 degrees long and very close to the point overhead. To somebody else it looked like a faint explosion, far away. By 2:30 it was gone.',
      'An hour later the light had reached Jacobabad, in today’s Pakistan, and there it was as bright as a full Moon. A blue dome stood a little below the point overhead and turned deep violet.',
    ],
    from: [
      ['https://arxiv.org/pdf/2501.00176', 'Shanghai and Jacobabad', 'Study, 2025'],
      ['https://iopscience.iop.org/article/10.3847/1538-4357/acc6cc', 'The whole storm', 'Study, 2023'],
      ['https://www.sidc.be/article/great-geomagnetic-storm-4-february-1872', 'What it did to the cables', 'SIDC'],
    ],
  },
  1909: {
    line: 'A red glow, a third of the way up.',
    text: ['It lasted only a few hours, but for those it was as strong as the storm of 1989. Telegraph lines were disturbed in many parts of the world. In Sydney nearly the whole sky was red, and in the south of Queensland the rays went up almost to the point overhead.'],
    saw: ['From Matsuyama, in the southwest of Japan, a red light stood in the north from 1:40 to 1:57 AM. It reached 30 degrees above the horizon.'],
    from: [
      ['https://academic.oup.com/mnras/article/484/3/4083/5211085', 'The reports of that night', 'Study, 2019'],
      ['https://pubs.usgs.gov/publication/70204991', 'How strong it was', 'USGS'],
    ],
  },
  1989: {
    line: 'Red rays, as soon as the Sun was down.',
    text: [
      'It was the strongest storm since people began to keep count, in 1957. At 2:45 in the morning of March 13, the power went out in all of Quebec. Six million people were without it for up to nine hours.',
      'In Amarillo, Texas, the fire department drove out that evening, because the glow looked like a wildfire. Some people were afraid that a nuclear war had begun.',
    ],
    saw: ['As the Sun went down over New Orleans, brilliant red rays stood in the sky. Local TV and radio stations broke into their programs to say what it was.'],
    from: [
      ['https://www.space.com/24983-auroras-1989-great-solar-storm.html', 'What people saw', 'Space.com'],
      ['https://www.scientificamerican.com/article/geomagnetic-storm-march-13-1989-extreme-space-weather/', 'The night in Quebec', 'Sci. American'],
      ['https://arxiv.org/pdf/2010.00452', 'How far its light came', 'Study, 2020'],
    ],
  },
  2024: {
    line: 'Faint and pink, over the mountains.',
    text: ['It was the strongest storm since November 2003. People saw its light with the naked eye as close to the magnetic equator as Namibia and northern India, and a camera caught it from Guatemala. In Mexico it was seen in 18 of the 32 states.'],
    saw: ['Chirimoyos lies in the mountains east of Mazatlán, right at the Tropic of Cancer. The light was pink there and could be seen with the naked eye, up to 60 degrees high. The report doesn’t give the hour, so here it is 9:30 PM, when it was dark.'],
    from: [
      ['https://arxiv.org/pdf/2407.07665', 'Reports from all over the world', 'Study, 2024'],
      ['https://www.space.com/stargazing/aurora-borealis/northern-lights-in-mexico-low-latitudes-may-be-more-vulnerable-than-expected-to-geomagnetic-storms', 'Northern lights in Mexico', 'Space.com'],
    ],
  },
};
