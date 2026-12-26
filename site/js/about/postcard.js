// What there is to say about a photo that Voyager 1 sends home. See ../postcard.js for the sums.
/**
 * Where the small black marks are in the pictures of Voyager 1's camera for faraway things: line, dot, line, dot, and so on, counted from 1. Some lie just outside of the picture. These are the nominal places for camera
 * number 7 in getres.f of VICAR, the image software of NASA's Jet Propulsion Laboratory, https://github.com/NASA-AMMOS/VICAR, Apache License 2.0, rounded to whole dots.
 */
// prettier-ignore
export const MARKS = [
  4, 11, -1, 51, 1, 126, 0, 204, -2, 281, -2, 361, -2, 440, -2, 518, 3, 596, 6, 674, 7, 748, 16, 795, 14, 21, 21, 92, 19, 167, 19, 244, 19, 321, 20, 400, 21, 479, 22,
  557, 24, 635, 28, 712, 25, 785, 51, 5, 49, 54, 48, 128, 47, 204, 47, 282, 48, 360, 48, 439, 49, 518, 51, 596, 53, 674, 57, 750, 62, 800, 87, 26, 86, 89, 86, 165, 86,
  242, 86, 321, 86, 399, 87, 478, 88, 557, 89, 635, 92, 713, 95, 778, 125, 4, 125, 51, 131, 751, 134, 799, 163, 23, 163, 88, 164, 164, 164, 242, 164, 321, 165, 399, 165,
  478, 166, 557, 167, 636, 168, 713, 170, 779, 203, 1, 203, 50, 208, 752, 210, 800, 242, 21, 242, 87, 243, 164, 243, 242, 243, 321, 244, 400, 244, 478, 244, 557, 245,
  636, 246, 714, 248, 780, 282, 0, 282, 49, 286, 752, 288, 801, 321, 21, 322, 87, 322, 164, 322, 243, 323, 321, 323, 400, 323, 479, 323, 558, 324, 636, 324, 714, 326,
  781, 361, 0, 361, 49, 364, 752, 366, 802, 400, 20, 401, 87, 401, 165, 402, 243, 402, 322, 402, 401, 402, 479, 402, 558, 403, 637, 403, 714, 404, 781, 440, 0, 440, 49,
  443, 753, 444, 802, 479, 21, 480, 87, 480, 165, 480, 244, 480, 322, 481, 401, 481, 480, 481, 559, 481, 637, 482, 714, 483, 781, 518, 0, 518, 49, 522, 753, 523, 801,
  557, 21, 558, 88, 559, 166, 559, 244, 559, 323, 559, 402, 559, 481, 560, 559, 560, 637, 561, 715, 561, 780, 595, 1, 596, 50, 600, 752, 601, 800, 634, 22, 635, 88, 636,
  166, 637, 245, 637, 324, 637, 402, 638, 481, 638, 559, 638, 637, 639, 714, 638, 779, 670, 2, 672, 51, 677, 751, 677, 799, 708, 24, 711, 89, 713, 167, 714, 245, 714,
  324, 715, 403, 715, 481, 715, 560, 716, 637, 716, 713, 714, 777, 742, 1, 746, 52, 749, 128, 751, 206, 752, 285, 753, 363, 753, 442, 753, 520, 754, 598, 753, 674, 752,
  749, 752, 798, 778, 18, 775, 91, 778, 167, 779, 245, 780, 324, 781, 403, 781, 481, 782, 559, 781, 636, 781, 711, 787, 781, 788, 8, 796, 54, 797, 129, 799, 206, 801,
  284, 802, 363, 802, 441, 803, 520, 803, 597, 802, 673, 804, 746, 798, 791, 127, 596,
];

export const POSTCARD = {
  text: [
    'Nothing that people have built is as far away as Voyager 1, and it still calls home. But it only whispers: 160 bits a second. Its cameras have been off since February 14, 1990. Say it had one more photo to send, and that it was yours.',
    'The photo is made the way its cameras made them: 800 lines of 800 dots, and for each dot one of 256 shades of gray. That is 5.1 million bits. They need {whole} to leave, and then each of them is {trip} on its way.',
  ],
  honest: 'Nothing is really sent. Your photo stays on this device.',
  faint: [
    'The transmitter of Voyager 1 has 18 watts, about as much as the light in a fridge. Its dish points at us. By the time the ray gets here it is wider than the way from the Earth to the Sun, and a dish of 70 meters catches {photons} photons for every bit, if all goes well. That is enough to tell a one from a zero.',
    'To get your photo up there first would take longer than to get it back. Commands for Voyager 1 go up at 16 bits a second. That makes 3 days and 17 hours, and one more day on the way.',
  ],
  before: [
    'In 1979, at Jupiter, Voyager 1 sent 115,200 bits a second. A photo took 48 seconds. Since then it has got more than 30 times as far away, and a signal from 30 times as far is 900 times as faint.',
    'From Uranus on, the Voyagers sent only how much each dot differs from the one before. That saved six out of ten bits. {packed}',
  ],
  /** For the photo that is being sent: {less} percent, and {time}. */
  packed: 'This photo would get {less} percent shorter that way, and be out in {time}.',
  cameras: 'Could Voyager 1 take another photo? In principle, says NASA, but nobody plans to. The program for its cameras was deleted to save memory, the computers down here that could read their pictures are gone, and after so many years in the cold nobody knows whether they would still work. It is so dark out there that there is little to see. The antennas may be able to hear Voyager 1 until about 2036.',
  marks: 'The small black dots are not dirt. The camera had them on its glass, 202 of them, so that one could tell how much it bent its pictures. On finished pictures they have been painted over. Here they are where they were in the camera of Voyager 1 for faraway things.',
  how: [
    'How far away Voyager 1 is, and where the Earth will be a day later, comes from NASA’s tables. How fast it sends changes from day to day: 160 bits a second is what it uses when nothing special is going on. For that, NASA often has to put several dishes together.',
    'The ray is as long as it is drawn. Its width is made up. In truth, all dots fly in one single row, one behind the other, and nobody could see them: radio has no color, and it doesn’t shine on its way.',
    'A real signal carries more than the photo: extra bits with which the computers down here mend mistakes, and all that the instruments have measured. We left that out. In the last seconds before the first dot gets here, the picture is slower than it really goes, and all the rest of the way it is much faster.',
  ],
  /** For whoever has seen the film, and wants to know what else there is. */
  others: {
    film: ['The way home', 'All thirty-three hours in eighty seconds.'],
    live: ['Send it in real time', 'A second is a second. It takes {all}, also with this page closed.'],
    long: ['How long is a photo?', 'The same photo as a ray, from a laser of today to the first probe at Mars.'],
  },
  from: [
    ['https://voyager.gsfc.nasa.gov/Library/DeepCommo_Chapter3--141029.pdf', 'How the Voyagers talk to us', 'NASA'],
    ['https://pds-rings.seti.org/voyager/iss/inst_cat_wa2.html', 'Their cameras', 'NASA'],
    ['https://github.com/NASA-AMMOS/VICAR', 'Where the black marks are', 'NASA'],
    ['https://science.nasa.gov/mission/voyager/frequently-asked-questions/', 'Could the cameras be used again?', 'NASA'],
    ['https://science.nasa.gov/solar-system/10-things-you-might-not-know-about-voyagers-famous-pale-blue-dot-photo/', 'Its last photos', 'NASA'],
    ['https://ssd.jpl.nasa.gov/horizons/', 'Where it is', 'NASA, Horizons'],
  ],
};

/** What the picture shows, as a sentence and why. See stagesOf() in ../postcard.js. The words in braces are numbers that go on. */
export const SAY = {
  send: { line: 'Dot by dot, 20 a second. It has 640,000 of them.', why: 'Voyager 1 is {times} times as far away as the Sun. This is how fast it can send.' },
  more: { line: 'Each dot flies off at the speed of light.', why: 'One behind the other, they make a ray of radio.' },
  line: { line: 'One line of dots is 12 million km long.', why: 'That is 31 times the way to the Moon. {lines} of 800 lines have left.' },
  lines: { line: 'Laid out flat, the lines become a picture.', why: 'In truth they fly in a single row. {lines} of 800 have left.' },
  hour: { line: 'After {time}, {lines} of 800 lines have left.', why: 'The first one is {front} away by now.' },
  whole: { line: 'All of it has left. Now it is a ray 9.6 billion km long.', why: 'That is longer than the path of Neptune is wide. Only its width is made up.' },
  alone: { line: 'For {alone} hours, your photo is neither here nor there.', why: 'Voyager 1 has sent it, and on the Earth nobody hears anything yet.' },
  planets: { line: 'It comes in over the paths of the planets.', why: 'The first dot is nearer to the Sun than Neptune. It will be here in {left}.' },
  close: { line: 'The first dot will be here in {left}.', why: 'It is nearer to the Sun than Jupiter by now, and {station} is listening.' },
  first: { line: 'The first dot is longer than the Earth is wide.', why: 'You see it 30 times slower than it goes. The stripes are its eight bits.' },
  stations: { line: '{station} hears it, after {km}.', why: 'A dish 70 meters wide catches some {photons} photons for every bit.' },
  grows: { line: 'It comes in line by line: {here} of 800.', why: '{shift}' },
  home: { line: 'Here it is, after {all}.', why: 'In 1979, from Jupiter, Voyager 1 needed 48 seconds for a photo.' },
};
/** For `grows`: whether another station takes over while the photo comes in. */
export const SHIFTS = { same: '{station} hears all of it.', before: 'The Earth turns, and {next} takes over in {soon}.', after: 'The Earth has turned, and {station} has taken over from {first}.' };
/** The same for the list of what happens when: [name, more]. */
export const SEE = {
  send: ['The first dot leaves', 'And 19 more in the same second.'],
  line: ['The first line has left', '12 million km of radio.'],
  hour: ['After an hour', '90 lines have left.'],
  whole: ['All of it has left', 'A ray 9.6 billion km long.'],
  alone: ['Neither here nor there', 'It is between Voyager 1 and us.'],
  planets: ['Past Neptune', 'It comes in over the paths of the planets.'],
  first: ['The first dot is here', '{station} hears it.'],
  grows: ['Line by line', 'For {whole}.'],
  home: ['All of it is here', '{all} after the first dot left.'],
};

// --- For real --------------------------------------------------------------------------------------------------------------------------------------
/** What the card says while nothing is sped up. */
export const REAL = {
  ready: [
    'This is the same photo, but a second is a second here. Press the button, and its first dot leaves Voyager 1 at that moment. It gets here {first}. The last one gets here {home}.',
    'You don’t have to wait for it on this page. Close it, work, sleep. This browser remembers when you have sent it, and whenever you come back, your photo is where it would really be by then.',
  ],
  under: ['Your photo is where it would really be if Voyager 1 had sent it when you pressed the button. You can close this page and come back. Pull the strip below to see where it will be later.'],
  here: ['Voyager 1 would have needed exactly that long: {whole} to send it, and one day for the way. It is yours to keep.'],
  honest: 'Nothing is really sent. Your photo stays on this device, and this browser keeps it until you throw it away.',
  lost: 'This browser keeps nothing, perhaps because the window is private. Your photo is on its way for as long as this page is open.',
};
/** The same as SAY, by how far it has got. See phaseAt() in ../postcard.js. */
export const WAITS = {
  ready: { line: 'Send it now, and it gets here {first}.', why: 'That is its first dot. The last one gets here {home}.' },
  off: { line: '{dots} of 640,000 dots have left.', why: 'You can close this page. This browser remembers when you sent it.', lost: 'Leave this page open. This browser keeps nothing, so it would forget your photo.' },
  leaves: { line: '{lines} of 800 lines have left.', why: 'The first dot gets here {first}, in {left}.' },
  flies: { line: 'Your photo is neither here nor there.', why: 'All of it has left. The first dot gets here {first}, in {left}.' },
  comes: { line: 'It comes in line by line: {here} of 800.', why: 'All of it is here {home}, in {rest}.' },
  here: { line: 'Here it is, after {all}.', why: 'It left {sent}. Keep it as a postcard.' },
};

// --- How long it is as a ray -------------------------------------------------------------------------------------------------------------------------
/** By who sends it, see SENDERS in ../postcard.js: its name on the picture, on the strip and on the card, the sentence and why, and how long that is for the card. */
export const LONG = {
  start: { line: 'On its way home, a photo is a ray. How long is yours?', why: 'Light and radio fly at the same speed. So it depends on how fast one sends.' },
  psyche: {
    short: 'By laser',
    tick: 'Laser',
    name: 'Psyche, by laser',
    line: 'By laser it is 5,750 km long, less than half the Earth.',
    why: 'In December 2023, NASA’s Psyche sent 267 million bits a second.',
    text: '5,750 km. The Earth is more than twice as wide.',
  },
  webb: {
    short: 'From Webb',
    tick: 'Webb',
    name: 'The Webb telescope',
    line: 'From the Webb telescope, four Earths in a row.',
    why: 'It sends 28 million bits a second. Your photo would leave in 0.2 seconds.',
    text: '54,800 km, or four Earths in a row.',
  },
  mars: {
    short: 'From Mars',
    tick: 'Mars',
    name: 'A probe at Mars',
    line: 'From Mars, two thirds of the way to the Moon.',
    why: 'Mars Reconnaissance Orbiter sends up to 6 million bits a second.',
    text: '256,000 km, two thirds of the way to the Moon. The probe is Mars Reconnaissance Orbiter, at its best.',
  },
  jupiter: {
    short: 'From Jupiter in 1979',
    tick: 'Jupiter 1979',
    name: 'Voyager 1 at Jupiter',
    line: 'From Voyager 1 at Jupiter, 37 times the way to the Moon.',
    why: 'That was in 1979. A photo took 48 seconds.',
    text: '14.4 million km, 37 times the way to the Moon. In 1979.',
  },
  neptune: {
    short: 'From Neptune in 1989',
    tick: 'Neptune 1989',
    name: 'Voyager 2 at Neptune',
    line: 'From Voyager 2 at Neptune, almost half the way to the Sun.',
    why: 'That was in 1989, with 21,600 bits a second. It makes 4 minutes.',
    text: '71 million km, almost half the way to the Sun. In 1989.',
  },
  pluto: {
    short: 'From Pluto in 2015',
    tick: 'Pluto 2015',
    name: 'New Horizons at Pluto',
    line: 'From Pluto, as far as from the Sun to Jupiter.',
    why: 'In 2015, New Horizons sent some 2,000 bits a second. It makes 43 minutes.',
    text: '767 million km, as far as from the Sun to Jupiter. In 2015.',
  },
  today: {
    short: 'From Voyager 1 today',
    tick: 'Voyager 1 today',
    name: 'Voyager 1 today',
    line: 'From Voyager 1 today, longer than Neptune’s path is wide.',
    why: 'With 160 bits a second, your photo needs almost 9 hours to leave.',
    text: '9.6 billion km, longer than the path of Neptune is wide.',
  },
  mariner: {
    short: 'From Mars in 1965',
    tick: 'Mars 1965',
    name: 'Mariner 4 at Mars',
    line: 'From Mariner 4 in 1965, {times} the way to Voyager 1.',
    why: 'It sent the first photos from Mars, 8 bits a second. Yours would need a week.',
    text: '184 billion km, {times} as far as Voyager 1 is today. In 1965.',
  },
};
export const RAY = {
  text: [
    'A photo on its way is a ray of light or radio, and a ray has a length. In a second it gets 299,792 km far. So a photo that takes a second to send is 299,792 km long, more than three quarters of the way to the Moon. The slower one sends, the longer it gets.',
    'This is always the same photo, yours: 800 lines of 800 dots, or 5.1 million bits. Only who sends it changes. The farther away somebody is, the fainter we hear them, and the slower they have to speak. A laser is so much faster than radio because its light spreads far less.',
  ],
  how: [
    'Each photo is as long as it is drawn. Its width is made up: in truth, all dots fly in one single row. To compare them, they lie one behind the other, on the way from the Earth to Voyager 1.',
    'These are the best days of each of them. For Voyager 1 at Jupiter it is the 48 seconds that a photo really took, with everything that had to go along with it. For the others it is the number of bits by how many they sent in a second. Mariner 4 itself took smaller photos, of 40,000 dots, and each of them needed more than eight hours.',
  ],
  from: [
    ['https://www.jpl.nasa.gov/news/nasas-tech-demo-streams-first-video-from-deep-space-via-laser/', 'A film by laser, from Psyche', 'NASA, 2023'],
    ['https://science.nasa.gov/asset/webb/webb-and-the-deep-space-network', 'How Webb talks to us', 'NASA'],
    ['https://www.jpl.nasa.gov/news/nasa-mars-orbiter-speeds-past-data-milestone/', 'Six million bits a second from Mars', 'NASA'],
    ['https://voyager.gsfc.nasa.gov/Library/DeepCommo_Chapter3--141029.pdf', 'The Voyagers at the planets', 'NASA'],
    ['https://www.planetary.org/articles/01300800-talking-to-pluto-is-hard', 'Talking to Pluto is hard', 'The Planetary Society'],
    ['https://www.jpl.nasa.gov/news/nasa-finalizes-plans-for-processing-pictures-from-mariner-iv/', 'The first photos from Mars', 'NASA, 1965'],
  ],
};
