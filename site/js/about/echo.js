// What there is to say about calling the Moon and everybody farther away: what came back from there when people really tried, and how true ours is.

/** About each of them: `text` for the card, and `doors` to where it comes from. */
export const CALLS = {
  moon: {
    text: [
      'On July 24, 1954, the engineer James Trexler said something into a microphone in Maryland. Two and a half seconds later he heard it again. It had been to the Moon and back, and no voice had ever come from so far away.',
      'When Houston spoke to the astronauts of Apollo, their microphones picked it up as well and sent it back. So Houston sometimes heard itself, about 2.6 seconds late.',
      'Radio amateurs still talk to each other by way of the Moon. And the composer Pauline Oliveros once let her audience line up and speak to it, one after the other.',
    ],
    doors: [
      ['https://aps.org/publications/apsnews/201207/physicshistory.cfm', 'The first voice from the Moon', 'APS'],
      ['https://arxiv.org/abs/0903.3367v1', 'The echo in the Apollo tapes', 'arXiv'],
      ['https://en.wikipedia.org/wiki/Earth%E2%80%93Moon%E2%80%93Earth_communication', 'Talking by way of the Moon', 'Wikipedia'],
      ['https://www.kunstradio.at/VR_TON/texte/4.html', 'Pauline Oliveros on her piece', 'Kunstradio'],
    ],
  },
  webb: {
    text: [
      'Webb stays about four times as far away as the Moon, on the side of the Earth where the Sun is not. It would not throw your voice back. But engineers do something like this with their spacecraft: they send up a tone, the craft sends it back at once, and the time that takes tells them how far away it is, to about a meter.',
    ],
    doors: [['https://science.nasa.gov/learn/basics-of-space-flight/chapter18-1', 'How a craft is measured', 'NASA']],
  },
  venus: {
    text: [
      'The first planet that ever answered. On March 10, 1961, an antenna in California sent a signal to Venus and heard it again about six and a half minutes later.',
      'It showed that the distances between the planets were not quite what everyone had thought. Without it, the first probe that reached Venus might have missed it by more than 160,000 kilometers.',
    ],
    doors: [
      ['https://www.nasa.gov/directorates/heo/scan/images/history/March1961.html', 'The echo of March 1961', 'NASA'],
      ['https://www.smithsonianmag.com/air-space-magazine/To-Venus-180967714/', 'Where exactly is Venus?', 'Smithsonian'],
    ],
  },
  mars: {
    text: [
      'Mars first answered early in 1963, when it was close. The signal of an antenna in California was back after eleven minutes.',
      'How long you wait depends on where the two planets are. When they stand side by side it takes about six minutes, and when the Sun is between them, up to 45.',
    ],
    doors: [['https://paperspast.natlib.govt.nz/newspapers/CHP19630223.2.103', 'In the paper of February 23, 1963', 'Papers Past']],
  },
  sun: {
    text: ['People have done even this. On April 7, 1959, scientists at Stanford sent radio waves to the Sun, and they came back. It took more than 16 minutes.'],
    doors: [['https://physicstoday.aip.org/news/solar-radar', 'Radar and the Sun', 'Physics Today']],
  },
  mercury: {
    text: [
      'The antenna in California heard a first, weak answer in 1963. A few years later, such echoes settled an old question. Everyone had believed that Mercury always keeps the same side to the Sun. The echoes showed that it turns, once in 59 days.',
    ],
    doors: [
      ['https://ntrs.nasa.gov/citations/19930013289', 'Thirty years of radar at Goldstone', 'NASA'],
      ['https://openstax.org/books/astronomy/pages/9-5-mercury', 'How Mercury turns', 'OpenStax'],
    ],
  },
  jupiter: {
    text: [
      'Jupiter itself gives nothing back. Its air has no ground below it, and swallows the signal. But its moons do answer. Ganymede was the first, in 1974.',
      'So think of this as the echo that you would hear if Jupiter had a ground at its clouds.',
    ],
    doors: [['https://ntrs.nasa.gov/citations/19930013289', 'Thirty years of radar at Goldstone', 'NASA']],
  },
  saturn: {
    text: [
      'Saturn swallows radio waves like Jupiter, but its rings throw them back. They did it for the first time around New Year 1973, after two and a quarter hours.',
      'In 1989, its moon Titan answered as well. The signal left from California and was caught by the 27 dishes of the Very Large Array in New Mexico.',
    ],
    doors: [
      ['https://ntrs.nasa.gov/citations/19930013289', 'Thirty years of radar at Goldstone', 'NASA'],
      ['https://www.jpl.nasa.gov/news/radar-astronomy-used-to-research-titan/', 'Echoes from Titan', 'JPL'],
    ],
  },
  uranus: {
    text: ['As far as we know, nobody has ever heard an echo from here. The farthest ones came from Saturn, its rings and its moons. In 1986, Voyager 2 flew past Uranus, and it is still the only craft that has been there.'],
    doors: [['https://science.nasa.gov/mission/voyager/voyager-2', 'Voyager 2', 'NASA']],
  },
  neptune: {
    text: ['When Voyager 2 flew past Neptune in August 1989, its pictures were on their way for four hours. If anything had gone wrong there, nobody would have known until long after it was over.'],
    doors: [['https://www.jpl.nasa.gov/news/30-years-ago-voyager-2s-historic-neptune-flyby/', 'Voyager 2 at Neptune', 'JPL']],
  },
  pluto: {
    text: ['On July 14, 2015, New Horizons flew past Pluto. It was so busy looking that it didn’t call home for 21 hours. Then its signal still had to cross all that way, before anybody knew that it was well.'],
    doors: [['https://hub.jhu.edu/2015/07/15/new-horizons-phones-home', 'New Horizons calls home', 'Johns Hopkins']],
  },
  voyager2: {
    text: [
      'Only one antenna in the world can still talk to Voyager 2: a dish in Australia, 70 meters wide. Neptune turned the craft toward the south, and from the northern half of the Earth it can’t be reached.',
      'It can’t speak. But it can send back a tone that it receives, and that is how its distance is measured.',
    ],
    doors: [
      ['https://www.jpl.nasa.gov/news/nasa-contacts-voyager-2-using-upgraded-deep-space-network-dish/', 'The one dish that can reach it', 'JPL'],
      ['https://science.nasa.gov/learn/basics-of-space-flight/chapter18-1', 'How a craft is measured', 'NASA'],
    ],
  },
  voyager1: {
    text: [
      'Nothing that people have made is farther away. On November 18, 2026, Voyager 1 was one light-day from us for the first time: a signal takes 24 hours to get there, and the answer another 24.',
      'So whoever asks it something waits for two days. Your echo does the same. It is kept on this device, and once it is back, it waits for you here.',
    ],
    doors: [['https://www.jpl.nasa.gov/news/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/', 'One light-day from home', 'JPL']],
  },
};

export const HOW = [
  'Nothing is really sent. Afar has no antenna. Your voice stays on this device, in this browser, and nobody else can hear it.',
  'The time is real. It is worked out for this moment, from where you are to the near side of the one you call and back, while both of them move. If it is below your horizon, the call leaves from an antenna on the other side of the Earth, because radio does not go through the ground.',
  'We tried it on the recordings of Apollo 17, in which Houston hears itself. On three days, the echo was measured to be 2.62, 2.57 and 2.53 seconds late. We get 2.56, 2.52 and 2.48. The rest is probably the line between Houston and the antenna in California.',
  'The bars are your own voice, a hundred of them for every second. To the Moon and to Webb they are as long as the sound really is: one second of it is 300,000 kilometers long. Farther out, it is drawn much larger than it is.',
  'The hiss and the thin, wavering sound are made up. That is roughly how voices from the Moon sound to radio amateurs. The two tones before and after you speak are those with which Houston switched its transmitters on and off. And “HI” in Morse code was all that the first satellite of the radio amateurs had to say, in 1961.',
];
export const SOURCES = [
  ['https://en.wikipedia.org/wiki/Quindar_tones', 'The tones of Apollo', 'Wikipedia'],
  ['https://en.wikipedia.org/wiki/OSCAR_1', 'The satellite that said HI', 'Wikipedia'],
];
