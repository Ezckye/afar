// The planets of other stars, in words: what each of them is like, how it was found, and the stories of those that are worth a trip. For
// most of them all that we have is a few numbers, so the words are made from those.
import { JUPITER, YEAR, chanceOf, crossingTime, densityOf, inZone, share, wobbleOf } from '../exo.js';
import { lightLeft, lightYears, roughly } from './light.js';
import { lasting, num, upper } from '../words.js';

/** The names that people all over the world have voted for, by the archive's name of the star and the planet's letter. From the International Astronomical Union. */
export const NAMES = Object.fromEntries(
  `
14 And b Spe
18 Del b Arion
47 UMa b Taphao Thong
47 UMa c Taphao Kaew
51 Peg b Dimidium
55 Cnc b Galileo
55 Cnc c Brahe
55 Cnc d Lipperhey
55 Cnc e Janssen
55 Cnc f Harriot
eps Eri b Ægir
eps Tau b Amateru
gam Cep b Tadmor
HD 104985 b Meztli
HD 149026 b Smertrios
iot Dra b Hypatia
HD 160691 b Quijote
HD 160691 c Dulcinea
HD 160691 d Rocinante
HD 160691 e Sancho
HD 62509 b Thestias
ups And b Saffar
ups And c Samh
ups And d Majriti
xi Aql b Fortitudo
PSR B1257+12 b Draugr
PSR B1257+12 c Poltergeist
PSR B1257+12 d Phobetor
HD 82886 b Arber
HD 28678 b Tassili
HD 131496 b Madriu
HD 48265 b Naqaỹa
WASP-39 b Bocaprins
HD 38283 b Yanyan
HAT-P-14 b Sissi
HD 152581 b Ganja
HD 148427 b Tondra
HD 49674 b Eburonia
HD 73534 b Drukyul
HD 63765 b Yvaga
HD 206610 b Naron
HD 23079 b Guarani
HD 179949 b Mastika
WASP-21 b Bendida
HD 30856 b Nakanbé
HD 136418 b Awasis
HD 164604 b Caleuche
HD 173416 b Wangshu
HD 93083 b Melquíades
HD 221287 b Pipitea
WASP-17 b Ditsö̀
WASP-15 b Asye
HD 75898 b Veles
BD-17 63 b Finlay
HD 168746 b Onasilos
XO-5 b Makropulos
HAT-P-29 b Surt
WASP-6 b Boinayel
HD 6434 b Eyeke
HD 52265 b Cayahuanca
XO-4 b Hämarik
HD 16175 b Abol
HAT-P-38 b Hiisi
HD 8574 b Bélisama
HD 208487 b Mintome
HD 32518 b Neri
HD 181720 b Toge
HAT-P-42 b Iolaus
WASP-22 b Koyopa’
HD 1502 b Indépendance
HD 98219 b Ixbalanqué
HD 212771 b Victoriapeak
HAT-P-2 b Magor
HD 109246 b Fold
HD 86081 b Santamasa
HD 117618 b Noifasui
HD 175541 b Kavian
HD 231701 b Babylonia
HAT-P-36 b Bran
HAT-P-9 b Alef
HD 102195 b Lete
HD 145457 b Chura
WASP-80 b Wadirum
HD 83443 b Buru
HD 118203 b Staburags
HD 192263 b Beirut
TrES-3 b Umbäässa
HAT-P-40 b Vytis
HD 45350 b Peitruss
HD 153950 b Trimobe
HD 20868 b Baiduri
HAT-P-34 b Ġgantija
WASP-72 b Cuptor
HD 224693 b Xólotl
WASP-161 b Isli
HD 7199 b Hairu
HD 18742 b Bagan
HD 100777 b Laligurans
HAT-P-6 b Nachtwacht
HD 137388 b Kererū
HD 4208 b Xolotlan
HD 43197 b Equiano
HD 68988 b Albmi
HD 99109 b Perwana
HAT-P-23 b Jebus
WASP-79 b Pollera
HD 108147 b Tumearandu
HD 156411 b Sumajmajta
WASP-34 b Haik
HD 102117 b Leklsullun
BD+14 4559 b Pirx
HD 45652 b Viriato
HIP 12961 b Aumatex
XO-1 b Negoiu
HAT-P-3 b Teberda
HD 181342 b Dopere
WASP-60 b Vlasina
WASP-32 b Viculus
HAT-P-5 b Kráľomoc
WASP-38 b Iztok
WASP-62 b Krotoa
8 UMi b Halla
HD 149143 b Riosar
HD 205739 b Samagiya
HD 102956 b Isagel
HD 130322 b Eiger
HD 218566 b Ugarit
HD 100655 b Sazum
WASP-71 b Tanzanite
WASP-50 b Maeping
WASP-64 b Agouto
HD 96063 b Ramajay
HD 192699 b Khomsa
WASP-52 b Göktürk
HAT-P-15 b Tryzub
HIP 79431 b Barajeel
WASP-13 b Cruinlagh
HD 17156 b Mulchatna
HD 63454 b Ibirapitá
HD 85390 b Madalitso
HAT-P-21 b Bambaruush
GJ 367 b Tahay
GJ 436 b Awohali
GJ 486 b Su
GJ 1214 b Enaiposha
GJ 3470 b Phailinsiam
HAT-P-12 b Puli
HAT-P-26 b Guataubá
HATS-72 b Zembretta
HD 95086 b Levantes
HIP 65426 b Najsakopajk
L 168-9 b Qingluan
LHS 3844 b Kua’kua
LTT 9779 b Cuancoá
WASP-19 b Banksia
WASP-43 b Astrolábos
WASP-63 b Regoč
WASP-69 b Makombé
WASP-121 b Tylos
WASP-166 b Catalineta
WD 0806-661 b Ahra
HD 81688 b Arkas
`
    .trim()
    .split('\n')
    .map(line => line.match(/^(.+ [b-h]) (.+)$/).slice(1)),
);

/** Systems with a name on the map, the most important first. */
export const ON_MAP = [
  'trappist-1', 'kepler-16', '51-pegasi', 'proxima-centauri', 'kepler-90', 'hr-8799', 'wasp-12', 'psr-b1257+12', 'kelt-9', '55-cancri', 'kepler-452', 'wasp-76', 'kepler-51', 'k2-18',
  'hd-189733', 'corot-7', 'sweeps-11', 'kepler-444', 'toi-1338', 'psr-j1719-1438', 'ogle-2005-blg-390l', 'beta-pictoris', 'wd-1856+534', 'pollux', 'wasp-17', 'kepler-1625', 'barnards-star', 'gj-1214',
]; // prettier-ignore

/** How to find something that nobody can see, for each of the ways in exo.js. */
export const WAYS_SAID = {
  transit: ['It crosses its star', 'From here we see the star get a little dimmer whenever the planet passes in front of it. That only works if its path happens to line up with us: for a world like ours, one time in 200.'],
  wobble: ['It makes its star sway', 'A planet pulls at its star, so the star comes toward us and goes away again. Jupiter moves the Sun like that at 12 meters a second, faster than anyone can run. The Earth moves it at 9 centimeters.'],
  lens: ['It bends light', 'A star passes in front of another one, far behind it, and its gravity makes that one shine brighter for a while. If it has a planet, there is one more flash. This happens once and never again, but it finds planets halfway across the Galaxy.'],
  photo: ['It is in a photograph', 'Only planets that are large, young and far from their star can be seen next to it. They still glow from their birth.'],
  other: ['It disturbs something', 'It pulls at a neighbor that we can see, or its star ticks like a clock, and the ticks come a little early or late.'],
};

/** What the map can show: the name of the choice, the title of the page, and what these are. */
export const MAPS = {
  all: [
    'All of them',
    'planets of other stars',
    'Every dot is a star that has planets of its own, at its real distance from us. Before 1992 nobody knew a single one. Pick a dot, and fly there.',
  ],
  seas: [
    'Rocky worlds that could have seas',
    'rocky worlds that could have seas',
    'They are made of rock, as far as anyone can tell, and just far enough from their star that water would neither boil away nor freeze. That doesn’t mean that there is any. Most of them belong to small red stars, which flare up often and may have blown their air away.',
  ],
  suns: ['Planets with two suns', 'planets with two suns', 'They go around two suns at once, like Tatooine in Star Wars.'],
  full: ['Families of five or more', 'planets in families of five or more', 'Where we know of five, there may well be more. The outer ones are hard to find: someone would have to wait for years until they come around once.'],
  photo: [
    'Planets in photographs',
    'planets in photographs',
    'These have been seen as a dot of light of their own, next to their star. Nearly all of them are young giants, far from any sun and still warm from their birth. Most are near, because from farther away their light would be lost in that of their star.',
  ],
};

/** What happened while they were being found: from which year on, and what to say. */
export const MILESTONES = [
  [1991, 'Nobody has ever found a planet of another star.'],
  [1992, 'The first ones turn up around a dead star.'],
  [1995, 'The first around a star like the Sun.'],
  [1999, 'For the first time, one is seen crossing its star.'],
  [2004, 'The first photograph of one.'],
  [2009, 'The Kepler telescope begins to stare at one patch of sky.'],
  [2014, 'Kepler’s harvest comes in, hundreds at a time.'],
  [2018, 'TESS begins to search the whole sky.'],
  [2022, 'More than five thousand are known.'],
  [2025, 'More than six thousand.'],
];

/** Worth the trip, and why. */
export const TRIPS = [
  ['trappist-1', 'Seven worlds about as large as ours, huddled around a tiny red star.'],
  ['proxima-centauri/b', 'The nearest planet beyond our own system.'],
  ['kepler-16/b', 'Two suns in one sky, as in Star Wars.'],
  ['hd-189733/b', 'Deep blue, but not from water. The wind there carries grains of glass.'],
  ['55-cancri/e', 'Seas of lava, and a year that is over in 18 hours.'],
  ['kelt-9/b', 'Hotter than most stars.'],
  ['wasp-76/b', 'Where it may rain iron.'],
  ['k2-18/b', 'Did Webb find a sign of life there? Hardly.'],
  ['kepler-90', 'Eight planets, as many as we have.'],
  ['hr-8799', 'A family of giants that has been photographed.'],
  ['wasp-12/b', 'It is falling into its star.'],
  ['kepler-51', 'Planets as light as cotton candy.'],
  ['psr-b1257+12', 'The first that were ever found, around the ruin of a star.'],
  ['psr-j1719-1438/b', 'Once a star, and now perhaps a diamond.'],
];

/** What the picture is called when we are at one of these. For the others see headline. */
const SAY = {
  'trappist-1': 'Seven worlds, all about as large as ours.',
  'trappist-1/e': 'Does it have air? Webb is trying to find out.',
  'proxima-centauri': 'The nearest star has planets.',
  'proxima-centauri/b': 'Our nearest neighbor.',
  '51-pegasi': 'This is where it all began.',
  '51-pegasi/b': 'This is where it all began.',
  'kepler-16': 'One planet, two suns.',
  'kepler-16/b': 'Here, two suns set every evening.',
  'kepler-90': 'Eight planets, as many as we have.',
  'kepler-90/i': 'A computer found it. People had missed it.',
  'hr-8799': 'All four of these have been photographed.',
  '55-cancri/e': 'A sea of lava, and a year of 18 hours.',
  'hd-189733/b': 'Blue, but not from water.',
  'hd-209458/b': 'The first world on which we found air.',
  'kelt-9/b': 'Hotter than most stars.',
  'wasp-12/b': 'It is falling into its star.',
  'wasp-17/b': 'It goes around the wrong way.',
  'wasp-43/b': '1,250 °C by day, and 600 °C by night.',
  'wasp-76/b': 'It may rain iron here.',
  'wasp-103/b': 'Its star pulls it out of shape.',
  'wasp-107/b': 'Clouds of fine sand.',
  'wasp-121/b': 'Three layers of wind, one above the other.',
  'wasp-127/b': 'Winds of 33,000 km an hour.',
  'tres-2/b': 'Darker than coal.',
  'hd-80606/b': 'Once in 111 days it dives past its star.',
  'k2-18/b': 'A sign of life? Hardly.',
  'k2-22/b': 'It is falling apart.',
  'k2-141/b': 'Here it rains stones.',
  'kepler-1520/b': 'It is falling apart.',
  'bd+05-4868-a/b': 'It loses a mountain with every turn.',
  'kepler-7/b': 'The first map of clouds on another star’s planet.',
  'kepler-36': 'Every 97 days they almost meet.',
  'kepler-37/b': 'Hardly larger than our Moon.',
  'kepler-51': 'As light as cotton candy.',
  'kepler-444': 'Older than the Earth will ever be.',
  'kepler-1625/b': 'Does it have a moon? Nobody is sure.',
  'hd-110067': 'Six planets that keep time.',
  'hat-p-7/b': 'Its clouds may be made of rubies.',
  'gj-9827/d': 'A world of steam.',
  'gliese-436/b': 'It has a tail, like a comet.',
  'gliese-367/b': 'A ball of iron.',
  'lhs-1140/b': 'Perhaps one round sea, in a world of ice.',
  'lhs-3844/b': 'Bare, dark rock.',
  'ltt-9779/b': 'A mirror, larger than the Earth.',
  'ltt-1445-a': 'Three red suns.',
  'luytens-star/b': 'In 2030, a message from us arrives here.',
  'pds-70': 'These planets are still being made.',
  'beta-pictoris/b': 'A day here lasts eight hours.',
  'psr-b1257+12': 'The first ever found, around the ruin of a star.',
  'psr-j1719-1438/b': 'This was once a star.',
  'psr-j2322-2650/b': 'Clouds of soot, and perhaps diamonds below.',
  'psr-b1620-26/b': 'Almost as old as the universe.',
  'ogle-2005-blg-390l/b': 'One of the coldest worlds that we know.',
  'wd-1856+534/b': 'The planet lives on. Its star is dead.',
  '8-ursae-minoris/b': 'It should have been swallowed long ago.',
  'coconuts-2/b': 'A year here lasts more than a million of ours.',
  'toi-1338/b': 'Found on the third day of a summer job.',
  'toi-6894/b': 'Too large for so small a star.',
  '2m1207/b': 'The first planet ever photographed.',
  'gliese-504/b': 'To our eyes it would be dull magenta.',
};

/** The stories of those that are known for something, and of whole systems. */
const STORY = {
  'trappist-1': [
    'Seven worlds, all about as large as the Earth, around a star that is hardly wider than Jupiter. All of them are closer to it than Mercury is to the Sun, and so close to each other that from one of them its neighbor can look larger than our Moon does. They keep time, too: while the innermost goes around 24 times, the others do so 15, 9, 6, 4, 3 and 2 times, almost exactly.',
    'The Webb telescope is looking for air on them, one after the other. The first two seem to have little or none, and the third has none like ours. For the rest, nobody knows yet.',
  ],
  'trappist-1/b': ['Webb measured how warm its day side is: about 230 °C. That is what bare, dark rock would be, without any air to carry the warmth around.'],
  'trappist-1/e': ['Of all the places where people hope to find a second Earth, this is the one that Webb can study best, and it has been back again and again to see whether there is any air. So far nobody can say.'],
  'proxima-centauri': [
    'No other star is as close to the Sun, and it has planets. One of them weighs little more than the Earth and gets two-thirds of our light. Another one, much lighter, goes around closer in.',
    'But Proxima is a restless little star. It flares up many times a day, and nobody knows whether air and water could last so close to it.',
  ],
  'proxima-centauri/b': ['The nearest planet beyond our own system. At the speed of Voyager 1, the trip would take 75,000 years.'],
  '51-pegasi': ['In October 1995, Michel Mayor and Didier Queloz announced that this star has a planet. It was the first one found around a star like the Sun. In 2019 they received the Nobel Prize for it.'],
  '51-pegasi/b': ['Nobody had expected anything like it: a giant that is seven times closer to its star than Mercury is to the Sun, and goes around it in four days. When it was found, in 1995, planets of other stars went from a dream to a science.'],
  'kepler-90': ['No other star is known to have as many planets as the Sun does. And they are sorted like ours: small ones close in, giants farther out. But all of it is squeezed together. The outermost is about as far from its star as we are from the Sun.'],
  'kepler-90/i': ['A computer found it. In 2017, Christopher Shallue and Andrew Vanderburg showed a neural network 15,000 signals, so that it could learn what the shadow of a planet looks like. Then it went through old measurements again, and there was one that people had missed.'],
  'kepler-16': ['Two suns in one sky, like Tatooine’s in Star Wars. An orange star and a small red one circle each other, and the planet goes around both. When it was found in 2011, nobody had ever seen such a world for certain.'],
  'kepler-16/b': ['About as large as Saturn, and probably half rock and half gas. No two evenings are alike there, because the two suns keep changing places. Sometimes one sets behind the other.'],
  'hr-8799': ['The first family of planets that was ever photographed, in 2008. What we see of these four giants is not light from their star. They are only a few tens of millions of years old, and still glow from their own birth.'],
  '55-cancri': ['Five planets, around a star much like the Sun that you can just see with the naked eye. A second, red star belongs to it, a thousand times as far out as we are from the Sun.'],
  '55-cancri/e': ['It almost touches its star: a year there is over in 18 hours. Webb found its day side to be about 1,540 °C. That is hot enough to melt rock, but cooler than bare rock would be, so there may be some air, made of gas that keeps bubbling out of a sea of lava.'],
  'psr-b1257+12': [
    'The first planets that were ever found beyond our own system, in 1992, and in the last place where anyone expected them. Their star is dead. It exploded long ago, and what is left is a ball as large as a city that turns 161 times a second and ticks like a clock. Alex Wolszczan and Dale Frail noticed that the ticks came now a little early, now a little late.',
    'No planet could have lived through the explosion. These probably came together afterward, from the ruins.',
  ],
  'psr-b1257+12/b': ['The lightest planet that we know. It weighs less than two of our Moons.'],
  'kepler-444': ['Five of the oldest planets that we know, all smaller than the Earth. Their star is 11.2 billion years old. When the Earth was born, they were already older than the Earth is today.'],
  'hd-110067': ['Six planets that keep time. While each of them goes around twice, the one inside it goes around three times, and for the outer ones it is three times and four. They must have moved like this since they were born, more than a billion years ago, because any great disturbance would have broken the rhythm.'],
  'kepler-36': ['Two very different worlds on almost the same path: a ball of rock, and a larger one with a deep air. Every 97 days the inner one overtakes the other, and they come within five times the distance to our Moon. Then the larger one stands in the sky of the smaller one, three times as wide as the full Moon.'],
  'kepler-51': ['Planets as light as cotton candy. Three of them are about as large as Saturn, and yet weigh only a few times as much as the Earth. Their star is young, about 500 million years old, and it is blowing the air of the inner one away. In a billion years there will be much less of it.'],
  'pds-70': ['Planets that are still being made. Around this young star lies a wide disk of gas and dust with a gap in it, and in the gap two giants are gathering what is left. One of them has a disk of its own, with enough in it for three moons like ours.'],
  'toi-700': ['A quiet red star with four planets. Two of them are about as large as the Earth, and get about as much light as we do.'],
  'kepler-11': ['When it was found in 2011, nobody knew of a system so full: six planets, and five of them closer to their star than Mercury is to the Sun.'],
  'kepler-47': ['The first pair of suns that turned out to have a whole family of planets. All three of them go around both suns.'],
  'upsilon-andromedae': ['In 1999 this became the first star like the Sun that was known to have more than one planet. You can see it with the naked eye.'],
  'barnards-star': ['People have looked for planets here for a century, because no single star is nearer, and more than once they thought that they had found one. Now there are four. All of them are smaller than the Earth, and much too close to their star to be anything like home.'],
  'teegardens-star': ['One of our nearest neighbors, and so faint that nobody noticed it before 2003. It has three planets. By what little we know, the innermost is more like the Earth than any other world on this map: about as large, and with about as much light.'],
  'epsilon-eridani': ['The nearest star like the Sun of which we are sure that it has a planet. It is young, less than a billion years old, and still surrounded by rings of dust and rubble, much as the Sun once was.'],
  'tau-ceti': ['Of all stars that are much like the Sun and stand alone, this is the nearest. For years it was said to have four planets or more, and writers sent many a spaceship there. In 2025 the best instrument for it looked again, and could not find them. Perhaps they are only spots on the star.'],
  '16-cygni-b': ['Two stars very much like the Sun belong together here, and only this one is known to have a planet. Its path is long and narrow, perhaps because the other sun keeps pulling at it.'],
  'hd-219134': ['The nearest planets that we can see crossing their star. You can find the star itself with the naked eye, not far from the W of Cassiopeia.'],
  'gliese-876': ['The first red dwarf that was found to have a planet, in 1998. Three of its planets keep time: while the outermost goes around once, the one inside it goes around twice, and the next one four times. Three of Jupiter’s moons do the same.'],
  'k2-138': ['Volunteers found these. In 2017 anyone could go through the measurements of the Kepler telescope on a website, and several people noticed the shadows of planets. It was the first system with many planets that was found by the public.'],
  'kepler-62': ['Two of these five planets, e and f, are where water could be liquid. One gets a third more light than we do, and the other half as much. When they were found in 2013, no smaller planets were known in such a place. Each may be covered by a single deep ocean.'],
  'kepler-138': ['Two of these planets, c and d, may be made of water to a large part: half of all their room, by one estimate. Not seas with a shore, but thousands of kilometers of water and steam.'],
  'beta-pictoris': ['A star so young that a wide disk of dust and rubble still surrounds it: it has existed for about 20 million years. Its third planet turned up in 2026. It had been in pictures for eleven years, but it is so faint that nobody had noticed.'],
  'beta-pictoris/b': ['The first planet of another star whose day was measured. It lasts eight hours, so its equator turns at almost 100,000 km an hour, faster than on any planet of ours.'],
  'gamma-cephei/b': ['The first planet of another star that anyone caught sight of, in 1988, seven years before the famous one of 51 Pegasi. But the astronomers were not sure enough, and took it back. In 2002 it turned out that they had been right.'],
  'gliese-581': ['Once this was the most famous star with planets, because two of them, d and g, seemed to be just right for life. In 2014 it turned out that neither exists. What had looked like planets were spots on the star.'],
  'hd-189733/b': ['The first planet of another star whose color was measured, and it is a deep blue. But that is no ocean. The air is over 1,000 °C hot and full of tiny grains of glass, which scatter blue light, and the wind drives them along at 7,000 km an hour.'],
  'hd-209458/b': ['The first planet that was seen crossing its star, in 1999, and the first world of another star on which we found air. In 2001, the Hubble telescope saw traces of sodium in the light that had passed through its edge.'],
  'kelt-9/b': ['The hottest planet that we know. Its day side is about 4,300 °C, hotter than most stars. There even hydrogen falls apart into atoms. The wind carries them to the night side, where they join again.'],
  'wasp-12/b': ['It is falling into its star. Every year, its own year gets 29 thousandths of a second shorter, and in about three million years it will be torn apart.'],
  'wasp-17/b': ['It goes around the wrong way. A star and its planets come from the same spinning cloud, so all of them should turn the same way, and this was the first one found that does not. High in its air, Webb found tiny crystals of quartz.'],
  'wasp-39/b': ['In 2022, Webb saw carbon dioxide in its air, the first time that anyone had found it for certain on a planet of another star. There is also sulfur dioxide, which the light of its star makes there, much as sunlight makes ozone here.'],
  'wasp-43/b': ['Webb made a map of its weather. The day side is about 1,250 °C, under a clear sky. The night side is about 600 °C, under thick clouds, and between them the wind blows at 8,000 km an hour.'],
  'wasp-76/b': ['On its day side it is more than 2,400 °C, so hot that iron turns into vapor. The wind carries it over to the night side, where it is cooler, and there it may rain drops of iron.'],
  'wasp-96/b': ['The first planet of another star that the Webb telescope showed to the world, in July 2022. In its air were water vapor, haze and clouds.'],
  'wasp-103/b': ['Its star is so close, and pulls so hard, that this planet is not round. It has the shape of a rugby ball. It was the first planet on which anyone could measure that, in 2022.'],
  'wasp-107/b': ['Almost as wide as Jupiter, and only a tenth as heavy: hardly any other planet is so puffed up. In its air, Webb found clouds of fine sand, and a gas that smells of struck matches.'],
  'wasp-121/b': ['The first planet of another star whose air was mapped at all heights. There are three layers of wind, one above the other. The lowest blows from the hot side to the cool one, and above it a jet stream reaches around half of the planet.'],
  'wasp-127/b': ['Nowhere has anyone measured a faster wind of its kind: 33,000 km an hour, in a belt around the whole planet. The fastest wind in our own system, on Neptune, does 1,800.'],
  'tres-2/b': ['The darkest planet that we know. It throws back less than one percent of the light that falls on it. Coal throws back more. And yet it is not quite black: at about 1,000 °C it glows, faintly red.'],
  'hd-80606/b': ['For most of its year it is almost as far from its star as we are from the Sun. Then it falls in, swings around the star thirty times closer, and is flung out again. In those six hours its air heats up from about 500 to 1,200 °C.'],
  'hd-20782/b': ['No other planet is known to have a path as long and narrow as this one. It moves like a comet: out to more than twice our distance from the Sun, and then in, until it almost touches its star.'],
  'hd-20794/f': ['Its path takes it from as close as Venus is to the Sun out to twice our distance, and back again. If it has seas, they may freeze and thaw every year.'],
  'k2-18/b': ['In 2023 and in 2025, astronomers reported hints of a gas in its air that on Earth only living things make. Others took the same measurements and found nothing to be sure of. It may have a deep ocean under a sky of hydrogen, or no surface at all.'],
  'k2-22/b': ['It is falling apart. The heat of its star turns its rock into vapor, and the dust that forms from it streams away. Most of it flies ahead of the planet, and not behind it as with a comet.'],
  'k2-141/b': ['By what computers say, there is an ocean of lava on it, 100 km deep. On the day side it is 3,000 °C, and rock boils away. Winds of 5,000 km an hour carry the vapor to the night side, where it falls down again as rain and snow of stone.'],
  'kepler-1520/b': ['It is falling apart. Its star is so close that rock turns into vapor and streams away in a tail of dust, like that of a comet. On some days there is so much that it hides more than one percent of the star, on others hardly any. In 200 million years at most, nothing will be left.'],
  'bd+05-4868-a/b': ['It is falling apart, faster than any other that we know. With every turn it loses about as much rock as there is in Mount Everest, and the dust draws out into a tail up to 9 million km long. In a million years or two it will be gone.'],
  'gj-1214/b': ['For more than ten years, astronomers have tried to look into its air, and all they ever saw was the top of a thick haze. Below it there may be mostly carbon dioxide, as on Venus. Even Webb could not tell for certain.'],
  'gj-9827/d': ['A world of steam. In 2024 Webb found that its air is almost nothing but hot water vapor. Nobody had ever seen that anywhere.'],
  'gliese-436/b': ['It has a tail, like a comet. Its star keeps blowing hydrogen off it, in a cloud 50 times as large as the star itself. We can’t see that, but Hubble could, in ultraviolet light. Even so, it can’t have lost more than about a tenth of its air in all its time.'],
  'gliese-367/b': ['A ball of iron with a thin shell of rock, like Mercury. Between a half and two-thirds of it is iron. Perhaps other bodies struck it when it was young and knocked the rest away.'],
  'gliese-504/b': ['It still glows a little from its birth. If you flew there you would see it in a dull, dark magenta. In 2013 a telescope in Hawaii took its photograph.'],
  'lhs-1140/b': ['One of the best places to look for a sea. Between a tenth and a fifth of it may be water. Then it is probably a ball of ice with one round sea in it, 4,000 km wide, that always faces its sun. Webb is trying to find out if it has air.'],
  'lhs-3844/b': ['Dark, bare rock, much like the plains of the Moon. The Spitzer telescope measured 770 °C on the day side, and no warmth on the night side at all. So there is no air to speak of that could carry the heat across.'],
  'lhs-475/b': ['The first planet that the Webb telescope confirmed, in January 2023. It is as large as the Earth to within one percent. Whether it has any air, even Webb could not say.'],
  'ltt-9779/b': ['A mirror in space. It throws back 80 percent of the light that falls on it, more than any planet of ours, even Venus with its white clouds. Its own clouds must be made of glass and metal, because it is about 2,000 °C hot.'],
  'ltt-1445-a': ['Three red suns belong together here. These planets go around one of them, and the other two, which circle each other, shine brightly in their night sky.'],
  'luytens-star/b': ['In 2017 people sent a message here, with short pieces of music and some lessons in counting, from a radio antenna in the north of Norway. It arrives in 2030. If anyone answers at once, we will hear from them in 2042.'],
  'ross-128/b': ['It weighs little more than the Earth, and its star is calmer than most red dwarfs, without the flares that make life hard elsewhere. Among the mild worlds that we know, only Proxima’s is closer.'],
  'toi-561/b': ['Nobody thought that it could have kept any air: it is far too close to its star. But in 2025 Webb found that its day side is 1,800 °C, and bare rock would be 2,700. Something must carry the heat away. Most likely that is a thick air, above a sea of lava. Its star is twice as old as the Sun.'],
  'toi-849/b': ['Perhaps we see the bare heart of a giant here. It is smaller than Neptune, and weighs more than twice as much. It may once have been a planet like Jupiter that lost nearly all of its gas, or one that never managed to gather any.'],
  'toi-6894/b': ['By all that we know, it should not be there. Its star has only a fifth of the Sun’s mass, and so small a star should not have had enough left over to make a giant. No smaller one is known that has a giant crossing it.'],
  'toi-1338/b': ['In the summer of 2019, Wolf Cukier was 17 years old and had just started to help out at NASA, looking through measurements of double stars. On the third day there was a dip in the light that did not belong there. It was this planet, passing in front of one of its two suns.'],
  'kepler-7/b': ['The first planet of another star with a map of its clouds, made in 2013. On the west of its day side they are high and bright, and in the east the sky is clear. The whole planet is so light that it would float on water.'],
  'kepler-10/b': ['The first world of rock that the Kepler telescope found, in January 2011. A year there is over in 20 hours, and the ground on its day side must be molten.'],
  'kepler-22/b': ['The first planet that the Kepler telescope found where water could be liquid, in December 2011. Its star is much like the Sun, and its year is not much shorter than ours. But it is twice as wide as the Earth, so what we see may be clouds all the way down.'],
  'kepler-37/b': ['The smallest planet that we know. To measure something so small, astronomers first had to know exactly how large its star is. They found out by listening to it, in a way: sound makes the whole star tremble, and its tone tells its size.'],
  'kepler-78/b': ['It was the first planet that was found to be as large as the Earth and just as dense, so it must be made of the same things: rock and iron. But a year there lasts 8½ hours, and the day side is a sea of lava. How it got there is a riddle: its star was larger when it was young, and the place where the planet is now was inside it.'],
  'kepler-186/f': ['The first planet as large as the Earth that was found at a distance where water could be liquid, in 2014. It is at the cold edge of that zone. At noon, its red sun is only as bright as ours is an hour before sunset.'],
  'kepler-442/b': ['One of the better places for life on this map, as far as anyone can tell from here: a little larger than the Earth, with two-thirds of our light, and a calm orange star that will shine for a very long time.'],
  'kepler-452/b': ['When it was found in 2015, it was called the older cousin of the Earth: a year of 385 days, around a star much like the Sun that is 1.5 billion years older. But Kepler only saw it cross its star four times, and by now not everyone believes in it.'],
  'kepler-1649/c': ['A computer had put it among the false alarms. In 2020 people went through those again by hand, and there it was. Of all that the Kepler telescope found, none is closer to the Earth in both size and warmth.'],
  'kepler-1625/b': ['If a planet of another star has a moon that we can see, it may be this one. In 2018 the Hubble telescope saw a hint of one as large as Neptune. Others went through the same measurements and found that they could do without it.'],
  'hat-p-7/b': ['The first giant beyond our own system on which anyone saw the weather change. Its brightest spot wanders, because the wind around its middle blows now harder, now more gently, and pushes the clouds about. They are probably made of what rubies and sapphires are made of.'],
  '14-herculis/c': ['One of the coldest planets that were ever photographed: about −3 °C. Webb saw it in 2025. The two giants here go around on paths that cross each other like an X. Perhaps there was once a third one, and it was thrown out.'],
  'hip-65426/b': ['The first planet of another star that the Webb telescope photographed, in 2022.'],
  'twa-7/b': ['The lightest planet that was ever photographed, about as heavy as Saturn. Webb found it in 2025, between the rings of dust around a star that is only some six million years old.'],
  'epsilon-indi-a/b': ['Most planets in photographs are young and hot. This one is old and cold, at about 2 °C, and the Webb telescope saw it anyway, in 2024. It helped that it is so near.'],
  'coconuts-2/b': ['It is more than 6,000 times as far from its star as we are from the Sun, so far that one turn takes more than a million years. When it was last where it is now, nobody like us was on Earth to see it.'],
  '2m1207/b': ['The first planet that was ever photographed, in 2004, with the Very Large Telescope in Chile. Next to a small, failed star there was a faint red dot, and a year later it was certain that the two belong together.'],
  'wd-1856+534/b': ['Its star is dead. It swelled up, burned out, and shrank to a ball hardly larger than the Earth, and now a planet seven times as wide goes around it. Anything so close would have been swallowed back then. So it must have come in from farther out, when all was over.'],
  'psr-j1719-1438/b': ['This was once a star. The pulsar next to it stripped it, and less than a thousandth is left: carbon and oxygen, pressed together more tightly than platinum. Such a thing must be a crystal, and much like a diamond, as heavy as Jupiter.'],
  'psr-j2322-2650/b': ['In 2025 Webb looked at its air, and nobody could explain what was there: helium and carbon, with clouds of soot, and no water at all. Its pulsar pulls it into the shape of a lemon. Deep inside, the carbon may turn into diamonds.'],
  'psr-b1620-26/b': ['The oldest planet that we know, about 13 billion years: almost as old as the universe. It lives in a crowded cluster of stars, and goes around two dead ones at once, a pulsar and a white dwarf. Some call it Methuselah.'],
  'm62h/b': ['About as heavy as three Jupiters, and as dense as lead. It is probably no planet by birth, but the heart of a star that lost the rest to the pulsar next to it.'],
  'ogle-2005-blg-390l/b': ['One of the coldest worlds that we know, about −220 °C. In 2006, 73 people in 12 countries announced it together. Someone always had to be watching, in some part of the world where it was night. Some call it Hoth, after the ice planet in Star Wars.'],
  'ogle-2003-blg-235l/b': ['The first planet that gave itself away by bending light, in 2003.'],
  'sweeps-11/b': ['One of the two farthest planets that we know, near the middle of the Galaxy. In 2006 the Hubble telescope stared at 180,000 stars there for a week, and a few of them grew dim now and then.'],
  '8-ursae-minoris/b': ['It should be gone. Its star has already swelled up once into a red giant, and then it must have reached far beyond where the planet is. Perhaps there were two stars once, which became one, and that saved it.'],
  'corot-7/b': ['The first planet of another star that was shown to be made of rock, in 2009. That does not make it a second Earth. It almost touches its sun, and the ground on its day side must be melted.'],
};

// --- Numbers in words ----------------------------------------------------------------------------------------------------

const lower = text => text[0].toLowerCase() + text.slice(1),
  andList = list => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`),
  /** One of these, and always the same one for the same planet. */
  pick = (p, what, list) => list[Math.floor(chanceOf(p.name + what) * list.length)];
const PARTS = [
  [1 / 50, 'a fiftieth'], [1 / 30, 'a thirtieth'], [1 / 20, 'a twentieth'], [1 / 15, 'a fifteenth'], [0.1, 'a tenth'], [1 / 8, 'an eighth'], [1 / 6, 'a sixth'], [0.2, 'a fifth'], [0.25, 'a quarter'],
  [1 / 3, 'a third'], [0.4, 'two-fifths'], [0.5, 'half'], [0.6, 'three-fifths'], [2 / 3, 'two-thirds'], [0.75, 'three-quarters'], [0.8, 'four-fifths'], [0.9, 'nine-tenths'],
]; // prettier-ignore
const closest = (list, x) => list.reduce((a, b) => (Math.abs(Math.log(b[0] / x)) < Math.abs(Math.log(a[0] / x)) ? b : a));
const SMALL = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
  /** "seven", "2,100" */
  said = n => SMALL[n] ?? num(n);
/** "a third" */
const part = x => (x < 1 / 60 ? `one part in ${num(+(1 / x).toPrecision(2))}` : closest(PARTS, x)[1]);
const TIMES = { 1.5: 'one and a half times', 2: 'twice', 3: 'three times', 4: 'four times', 5: 'five times', 6: 'six times', 7: 'seven times', 8: 'eight times', 9: 'nine times', 10: 'ten times' };
/** "2.3 times", "twice", "140 times" */
const times = x => {
  const n = x < 9.95 ? +x.toFixed(1) : +x.toPrecision(2);
  return TIMES[n] ?? `${n < 10 ? n : num(n)} times`;
};
/** Something compared with something else: "half as wide as Jupiter", "about as wide as Jupiter", "twice as wide as Jupiter". */
const than = (x, how, what) => (x > 0.94 && x < 1.06 ? `about as ${how} as ${what}` : x < 1 ? `${part(x)} as ${how} as ${what}` : `${times(x)} as ${how} as ${what}`);

/** Worlds that people know the size of, in times the Earth. */
const BALLS = [[0.273, 'our Moon'], [0.383, 'Mercury'], [0.532, 'Mars'], [3.93, 'Neptune'], [9.14, 'Saturn'], [JUPITER.size, 'Jupiter']]; // prettier-ignore
/** "about as large as Neptune", "a little larger than the Earth", "1.4 times as wide as Jupiter". */
function large(size) {
  const [x, name] = closest(BALLS, size);
  if (Math.abs(Math.log(size / x)) < 0.05) return `about as large as ${name}`;
  if (size > 0.87 && size < 0.95) return 'a little smaller than the Earth';
  if (size >= 0.95 && size < 1.05) return 'as large as the Earth';
  if (size >= 1.05 && size < 1.16) return 'a little larger than the Earth';
  return size < 8 ? than(size, 'wide', 'the Earth') : than(size / JUPITER.size, 'wide', 'Jupiter');
}
/** "as much as the Earth", "a third as much as Jupiter". */
const heavy = (w, giant) => (w < (giant ? 45 : 80) ? than(w, 'much', 'the Earth') : than(w / JUPITER.weight, 'much', 'Jupiter'));

/** What is as dense as that, in times as heavy as water. */
const STUFF = [
  [0.05, 'cotton candy'], [0.1, 'foam rubber'], [0.16, 'balsa wood'], [0.24, 'cork'], [0.45, 'dry pine'], [0.69, 'Saturn, which would float on water'], [1, 'water'], [1.33, 'Jupiter'], [1.64, 'Neptune'],
  [2.1, 'bricks'], [2.7, 'granite'], [3.4, 'the Moon'], [3.95, 'Mars'], [5.5, 'the Earth'], [7.9, 'iron'], [11.3, 'lead'], [19.3, 'gold'],
]; // prettier-ignore
const dense = d => (d > 24 ? 'denser than anything on Earth' : `about as dense as ${closest(STUFF, d)[1]}`);

/** Two figures: "0.92", "1.4", "2,100". */
const figure = x => (x < 1 ? `${+x.toPrecision(2)}` : roughly(x));
/** "−220 °C", "1,250 °C". Never more exact than we can be. */
export function celsius(kelvin) {
  const c = kelvin - 273.15,
    step = Math.abs(c) >= 1000 ? 50 : 10;
  return `${num(Math.round(c / step) * step || 0).replace('-', '−')} °C`;
}
/** How long a year is: "19 hours", "4.2 days", "12 years". */
export function yearly(days) {
  if (days < 1.6) return `${+(days * 24).toFixed(days < 0.4 ? 1 : 0)} hours`;
  if (days < 1000) return `${+days.toFixed(days < 10 ? 1 : 0)} days`;
  const years = days / YEAR;
  return `${years < 1e5 ? roughly(years) : `${roughly(years / 1e6)} million`} years`;
}

// --- What kind of world it is --------------------------------------------------------------------------------------------

/** In a few words, for a list. */
export function called(p) {
  const { kind, heat, days, wide, size, molten, weight, better } = p;
  if (better?.kind) return 'The heart of a dead star';
  if (!size && !weight) return kind === 'giant' ? 'Probably a giant of gas' : 'Nobody knows what it is like';
  if (kind === 'failed') return 'A brown dwarf, a failed star';
  if (kind === 'giant') return heat > 1000 && days < 10 ? 'A hot giant of gas' : weight > 2.5 * JUPITER.weight ? 'A heavy giant of gas' : 'A giant of gas';
  if (kind === 'cloudy') return wide > 3.3 ? 'A world like Neptune' : 'A small Neptune';
  if (molten) return 'Rock and lava';
  return wide < 0.5 ? 'A small ball of rock' : 'A world of rock';
}

/** The same with its size, and what else there is to know before going there. */
export const inShort = p =>
  `${called(p)}${p.size && !p.better?.kind ? `, ${large(p.wide)}` : ''}.${p.kind === 'rocky' && inZone(p) ? ' Water could be liquid there.' : ''}${p.doubted ? ' Not everyone believes that it is there.' : ''}`;

/** What it is, how large, and how heavy. */
function whatItIs(p) {
  const { kind, size, weight, sizeKnown, weightKnown, least, wide, better } = p,
    d = densityOf(p),
    name = { rocky: wide < 0.5 ? 'A small ball of rock' : 'A world of rock', cloudy: wide > 3.3 ? 'A world like Neptune' : 'Something between the Earth and Neptune', giant: 'A giant of gas', failed: 'Almost a star' }[kind],
    weighs = weight && `It weighs ${least ? `at least ${heavy(weight, kind === 'giant').replace(/^about /, '')}` : heavy(weight, kind === 'giant')}`,
    unweighed = pick(p, 'weight', ['Nobody has weighed it yet.', 'How heavy it is, nobody knows yet.', 'Nobody has been able to weigh it.']);
  if (better?.kind) return `${weighs}. How large it is we can only guess, but it can’t be wide, or it would have been torn apart.`;
  if (better) return `${name}, ${large(wide)}${better.size ? ' or so. More than that nobody can say' : `. It weighs about ${heavy(weight)}`}.`;
  if (sizeKnown && weightKnown && !least) {
    const usual = kind === 'rocky' && size / weight ** 0.27,
      so = !usual
        ? `That makes it ${dense(d)}.`
        : d > 24
          ? '' // the numbers can't both be right
          : usual < 0.9
            ? 'That is a lot for its size, so much of it must be iron.'
            : usual < 1.07
              ? 'That is just what a ball of rock with a heart of iron should weigh, and the Earth is one.'
              : 'That is a little light for rock and iron. Perhaps there is a lot of water.';
    return `${name}, ${large(size)}. ${weighs}. ${so}`.trim();
  }
  if (sizeKnown) return `${name}, ${large(size)}. ${weighs && least ? `${weighs}.` : unweighed}`;
  if (weight && (weightKnown || least)) {
    // From its weight alone we can tell what it must be, but not how large it is.
    const must = { rocky: 'so it is probably made of rock', cloudy: 'so it probably has a deep, thick air', giant: 'so it must be a giant of gas', failed: 'and that is too much for a planet' }[kind];
    return `${weighs}, ${must}. ${p.how === 'Imaging' ? `By its light it should be ${large(wide)}.` : `Nobody has seen how large it is. Others like it are ${large(wide)}.`}`;
  }
  if (size) return `${name}, ${large(size)} by our best guess. ${unweighed}`;
  return 'We know that it is there, and little else. Nobody has measured how large it is, or how heavy.';
}

/** What it means to be a world of this kind. */
function whatItMeans(p) {
  const { kind, heat, days, wide, size, weight, molten, locked, better, system: s } = p,
    red = s.star.kelvin < 3900 && !s.star.dead;
  if (better?.kind || (!size && !weight)) return '';
  if (kind === 'failed') return 'Things as heavy as this are called brown dwarfs. Deep inside, they burn for a while, but never hot enough to become a star.';
  if (kind === 'giant') {
    if (inZone(p)) return 'Water could be liquid at this distance. There is no ground on such a planet, but it may have moons, and a large one could have seas.';
    if (heat > 1000 && days < 12)
      return pick(p, 'giant', [
        'So much gas can only gather far out, where it is cold. This planet probably moved in later.',
        'It must have come from farther out, because this close to a star there is never enough gas to make a giant.',
        'Giants so close to their star are rare. We know so many of them because nothing is easier to find.',
      ]);
    return pick(p, 'giant', ['Like Jupiter, it is nearly all hydrogen and helium, and there is no ground to stand on.', 'There is no ground on it. The air only gets thicker and hotter on the way down.', 'Whoever fell into it would never land, only sink into thicker and hotter air.']);
  }
  if (kind === 'cloudy')
    return wide > 3.3
      ? pick(p, 'cloudy', ['It probably has no ground to stand on, only air that gets thicker and hotter on the way down.', 'Under its deep air of hydrogen there is probably hot, dense ice and rock, as in Neptune.', 'If it is like Neptune, there is a small heart of rock, and a very deep air around it.'])
      : pick(p, 'cloudy', [
          'Most of the planets that we find are of about this size, and yet the Sun has none like it.',
          'What is under its clouds, nobody knows: a hot, deep sea, or rock beneath a thick air of hydrogen.',
          'Our own system has nothing like it. It may be a world of rock with a very thick air, or one that is half water.',
          'It is probably wrapped in a deep air of hydrogen or steam, far too thick for anyone to see the ground.',
        ]);
  if (molten) return `${locked ? 'On the side that faces its sun' : 'By day'} it is hot enough to melt rock, so there may be seas of lava.`;
  if (inZone(p))
    return red
      ? pick(p, 'zone', ['With the right air, water could be liquid there. But small red stars often flare up, and that may have blown the air away.', 'If it has kept its air through the flares of its red star, there could be seas.'])
      : 'With the right air, water could be liquid there. Whether it has any, nobody knows.';
  if (heat > 400) return pick(p, 'hot', ['Any sea would have boiled away long ago.', 'It is much too hot for water, and probably has little air left.', 'So close to its star, any water is gone.']);
  if (heat > 290) return 'It is a little too warm for seas. It may be much like Venus.';
  if (heat && heat < 215) return 'If there is any water, it is frozen hard.';
  return '';
}

/** What the sun of that place looks like. */
export function itsSun(p) {
  const { system: s, au } = p,
    { star, pair } = s;
  if (p.lost) return '';
  if (pair) {
    const dead = pair.suns.filter(sun => sun.dead).length;
    if (dead === 2) return 'Two dead suns stand in its sky, and give it hardly any light.';
    if (dead) return 'Two suns stand in its sky. One of them is a white dwarf, the small, hot heart of a star that has burned out.';
    return `Two suns stand in its sky. The larger one looks ${than(pair.suns[0].radius / au, 'wide', 'ours')}.`;
  }
  if (s.two) return 'Two suns stand in its sky.';
  if (star.dead === 'pulsar') return 'Its sun is a pulsar: a dead star, no larger than a city, that sends out hardly any light, but deadly rays.';
  if (star.dead) return 'Its sun is a white dwarf, the small, hot heart of a star that has burned out.';
  const wide = star.radius / au,
    hue = star.kelvin < 3900 ? 'red' : star.kelvin < 5200 ? 'orange' : star.kelvin < 7200 ? 'white' : 'blue-white';
  if (wide < 0.05) return 'From there, its sun is only a very bright star.';
  return `Its ${hue} sun looks ${than(wide, 'wide', 'ours')}.`;
}

/** How long a year is there, and what that means for someone who is 30. */
function itsYear(p) {
  const { days, daysKnown, lost } = p;
  if (lost) return '';
  const year = `A year there lasts ${daysKnown ? '' : 'about '}${yearly(days)}`,
    years = days / YEAR,
    age = (30 * YEAR) / days;
  if (days < 300) return `${year}. If you are 30 here, you would be ${said(+age.toPrecision(2))} there.`;
  if (years < 1.4) return `${year}, much like ours.`;
  if (years < 29) return `${year}. If you are 30 here, you would be ${said(Math.max(1, Math.floor(age)))} there.`;
  if (years < 90) return `${year}. Few people ever see one end.`;
  return `${year}. It was last where it is now ${lower(lightLeft(years))}.`;
}

/** What is as hot or as cold as that, in kelvins: the first that it reaches. */
const WARM = [
  [3400, 'hotter than any lava, and hotter than many a star'],
  [2500, 'about as hot as the wire in a light bulb'],
  [1811, 'hot enough to melt iron'],
  [1358, 'hot enough to melt copper'],
  [1235, 'hot enough to melt silver'],
  [933, 'hot enough to melt aluminum'],
  [601, 'hot enough to melt lead'],
  [500, 'as hot as an oven'],
  [373, 'hotter than boiling water'],
  [331, 'hotter than any desert on Earth'],
  [300, 'as warm as a desert by day'],
  [280, 'as mild as a day in spring'],
  [262, 'as cold as a day in winter'],
  [225, 'as cold as Siberia in winter'],
  [184, 'as cold as the South Pole in winter'],
  [120, 'colder than any place on Earth'],
  [77, 'so cold that natural gas would be liquid'],
  [63, 'so cold that our air would be liquid'],
  [0, 'so cold that our air would freeze'],
];
function itsWarmth(p) {
  const { heat, heatKnown, how, kind, system: s } = p;
  if (!heat || s.star.dead) return '';
  const like = WARM.find(([k]) => heat >= k)[1];
  if (how === 'Imaging') return heatKnown && heat > 400 ? `It still glows from its birth, at about ${celsius(heat)}.` : '';
  if (kind !== 'rocky') return `Its air is about ${celsius(heat)}, ${like}.`;
  return heat > 215 && heat < 305
    ? `Without any air to keep the warmth in, it would be about ${celsius(heat)} there. The Earth would be at −18 °C.`
    : `Without any air to keep the warmth in, it would be about ${celsius(heat)} there, ${like}.`;
}
/** What else is odd about its path. */
function itsPath(p) {
  const { ecc, eccKnown, locked, kind, molten } = p,
    out = [];
  if (eccKnown && ecc >= 0.25) {
    const far = (1 + ecc) / (1 - ecc);
    out.push(`Its path is ${ecc > 0.6 ? 'very long and narrow, like that of a comet' : 'stretched'}: at its farthest it is ${times(far)} as far from its sun as at its nearest.`);
  }
  if (locked && kind === 'rocky' && !molten) out.push('Most likely the same side always faces its sun, so half of it has day forever, and the other half night.');
  else if (locked && kind !== 'rocky') out.push(pick(p, 'side', ['One side of it has day forever, and the other night.', 'It always turns the same side to its sun.', 'The same side of it always faces its sun.']));
  return out.join(' ');
}

// --- How it was found ----------------------------------------------------------------------------------------------------

/** Who found it, by what the archive calls them: the words that follow "Found in 2016". */
const FOUND_BY = Object.fromEntries(
  `
Kepler = by the Kepler space telescope
K2 = by the Kepler space telescope, on its second mission
Transiting Exoplanet Survey Satellite (TESS) = by the TESS satellite
CoRoT = by the French CoRoT satellite
CHaracterising ExOPlanets Satellite (CHEOPS) = by the CHEOPS satellite
European Space Agency (ESA) Gaia Satellite = by the Gaia satellite
Hubble Space Telescope = by the Hubble telescope
Spitzer Space Telescope = by the Spitzer space telescope
James Webb Space Telescope (JWST) = by the Webb telescope
Wide-field Infrared Survey Explorer (WISE) Sat = by the WISE satellite
Multiple Observatories = by several observatories together
Multiple Facilities = with several telescopes together
La Silla Observatory = at La Silla in Chile
European Southern Observatory = at the European Southern Observatory in Chile
Paranal Observatory = with the Very Large Telescope in Chile
Las Campanas Observatory = at Las Campanas in Chile
Cerro Tololo Inter-American Observatory = at Cerro Tololo in Chile
SPECULOOS Southern Observatory = by the robotic telescopes of SPECULOOS in Chile
Next-Generation Transit Survey (NGTS) = by the robotic telescopes of NGTS in Chile
Atacama Large Millimeter Array (ALMA) = with ALMA, the radio dishes high in the Chilean desert
Leoncito Astronomical Complex = at El Leoncito in Argentina
W. M. Keck Observatory = with the Keck telescopes in Hawaii
Gemini Observatory = with the Gemini telescopes in Hawaii and Chile
Subaru Telescope = with the Subaru telescope in Hawaii
Mauna Kea Observatory = on Mauna Kea in Hawaii
NASA Infrared Telescope Facility (IRTF) = on Mauna Kea in Hawaii
United Kingdom Infrared Telescope = on Mauna Kea in Hawaii
Haleakala Observatory = on Haleakalā in Hawaii
KMTNet = by KMTNet, three telescopes in Chile, South Africa and Australia
OGLE = by the OGLE survey, from Las Campanas in Chile
MOA = by the MOA survey, from New Zealand
University of Canterbury Mt John Observatory = at Mount John in New Zealand
SuperWASP = by the cameras of SuperWASP, on La Palma and in South Africa
SuperWASP-South = by the cameras of SuperWASP in South Africa
WASP-South = by the cameras of SuperWASP in South Africa
SuperWASP-North = by the cameras of SuperWASP on La Palma
HATSouth = by the small telescopes of HATSouth, in Chile, Namibia and Australia
HATNet = by the small telescopes of HATNet, in Arizona and Hawaii
KELT = by KELT, two telescopes hardly larger than a camera lens
KELT-North = by KELT-North, a telescope in Arizona hardly larger than a camera lens
KELT-South = by KELT-South, a telescope in South Africa hardly larger than a camera lens
Qatar = by the cameras of the Qatar survey
XO = by the small telescopes of XO in Hawaii
TrES = by the small telescopes of the TrES survey
MEarth Project = by the small telescopes of MEarth
Haute-Provence Observatory = at the Haute-Provence Observatory in France
Roque de los Muchachos Observatory = at the Roque de los Muchachos on La Palma
Teide Observatory = on Mount Teide in Tenerife
Calar Alto Observatory = at Calar Alto in Spain
Thueringer Landessternwarte Tautenburg = at Tautenburg in Germany
Lick Observatory = at the Lick Observatory in California
Palomar Observatory = on Palomar Mountain in California
Zwicky Transient Facility = by the Zwicky survey on Palomar Mountain
Acton Sky Portal Observatory = at a private observatory in Massachusetts
McDonald Observatory = at the McDonald Observatory in Texas
Fred Lawrence Whipple Observatory = on Mount Hopkins in Arizona
Lowell Observatory = at the Lowell Observatory in Arizona
Large Binocular Telescope Observatory = with the Large Binocular Telescope in Arizona
Kitt Peak National Observatory = on Kitt Peak in Arizona
Winer Observatory = at the Winer Observatory in Arizona
Apache Point Observatory = at Apache Point in New Mexico
Okayama Astrophysical Observatory = at Okayama in Japan
Bohyunsan Optical Astronomical Observatory = on Bohyunsan in South Korea
Xinglong Station = at Xinglong in China
Yunnan Astronomical Observatory = at the Yunnan Observatory in China
Anglo-Australian Telescope = with the Anglo-Australian Telescope
Parkes Observatory = with the radio dish at Parkes in Australia
Arecibo Observatory = with the great radio dish of Arecibo in Puerto Rico
South African Radio Astronomy Observatory (SAR = with the radio dishes of MeerKAT in South Africa
Infrared Survey Facility = with an infrared telescope in South Africa
Very Long Baseline Array = with the VLBA, ten radio dishes from Hawaii to the Caribbean
The 2 (Two) Micron All Sky Survey (2MASS) = by 2MASS, a survey of the whole sky
KOINet = by KOINet, telescopes all around the world
`
    .trim()
    .split('\n')
    .map(line => line.split(' = ')),
);
export const foundBy = by => (!by ? '' : (FOUND_BY[by] ?? `by ${by.replace(/ \(.*/, '')}`));

/** How fast that is, in meters a second. */
const PACE = [
  [0.09, 'a tortoise'], [0.5, 'someone strolling'], [1.4, 'someone walking'], [3, 'someone jogging'], [6, 'someone running'], [10, 'a sprinter'], [17, 'a racing cyclist'], [28, 'a car on a highway'],
  [55, 'a falling skydiver'], [85, 'a high-speed train'], [250, 'an airliner'], [340, 'sound'], [900, 'a rifle bullet'],
]; // prettier-ignore
const pace = v => (v > 1500 ? '' : `, about as fast as ${closest(PACE, v)[1]}`);
/** "1.3 percent", "84 parts in a million" */
export const percent = x => (x >= 1 ? `${+x.toFixed(1)} percent` : x >= 0.095 ? `${x.toFixed(1)} percent` : x >= 0.0095 ? `${x.toFixed(2)} percent` : `${+(x * 1e4).toPrecision(1)} parts in a million`);

function howFound(p) {
  const { year, by, how, days, doubted, webb } = p,
    first = `Found in ${year}${by ? ` ${foundBy(by)}` : ''}`,
    out = [];
  switch (how) {
    case 'Transit': {
      if (p.better?.size) return [`${first}. Dust hides a part of its star whenever it passes in front of it.`];
      const dim = share(p) ** 2 * 100;
      out.push(`${first}. ${p.daysKnown && !p.lost ? `Every ${yearly(days)} it passes in front of its star` : 'It passed in front of its star'}, and for about ${lasting(Math.round(crossingTime(p) / 6e5) * 600)} ${dim > 60 ? 'hides more than half of it' : `the star is ${percent(dim)} dimmer`}.`);
      break;
    }
    case 'Radial Velocity': {
      const v = wobbleOf(p);
      out.push(`${first}. Nobody has seen it. But it makes its star sway toward us and away again${v ? `, at ${v < 0.95 ? `${Math.round(v * 100)} centimeters` : v < 1000 ? `${roughly(v)} meters` : `${roughly(v / 1000)} km`} a second${pace(v)}` : ''}.`);
      if (p.crosses) out.push('Later it turned out that it also passes in front of its star.');
      break;
    }
    case 'Microlensing':
      out.push(`${first}. Its star passed in front of one far behind it, and for a few weeks its gravity made that one look brighter. The planet added a flash of its own. That happens only once.`);
      break;
    case 'Imaging':
      out.push(`Found in ${year}, in a photograph${by ? ` taken ${foundBy(by)}` : ''}. In it the planet is only a dot of light next to its star.`);
      break;
    case 'Transit Timing Variations':
      out.push(`${first}. It gave itself away by pulling at a neighbor. That one passes in front of the star now a little early, now a little late.`);
      break;
    case 'Eclipse Timing Variations':
      out.push(`${first}. Two stars hide each other here, as regular as a clock. This planet pulls at them, so that they are now a little early, now a little late.`);
      break;
    case 'Orbital Brightness Modulation':
      out.push(`${first}. It doesn’t cross its star, but it shines in its light, and the light of both together goes up and down as the planet turns its bright side toward us and away.`);
      break;
    case 'Astrometry':
      out.push(`${first}. It pulls its star around in a tiny circle on the sky, and that has been measured.`);
      break;
    case 'Pulsar Timing':
      out.push(`${first}. Its star is a pulsar and ticks like a clock. The ticks come a little early or late, depending on where the planet is.`);
      break;
    case 'Pulsation Timing Variations':
      out.push(`${first}. Its star swells and shrinks in a steady beat. This planet moves it back and forth, so the beat reaches us a little early or late.`);
      break;
    default:
      out.push(`${first}, by the way it stirs up the gas around its young star.`);
  }
  if (doubted) out.push('Not everyone believes that it is really there.');
  if (webb) out.push(webb === 1 ? 'The Webb telescope has looked at it once.' : `The Webb telescope has looked at it ${webb === 2 ? 'twice' : `${num(webb)} times`}.`);
  return out;
}

/** What the picture is made from. */
const basis = p =>
  p.key === 'hd-189733/b'
    ? 'Its color was measured. What its clouds look like is our guess.'
    : p.how === 'Imaging'
      ? 'In the photograph it is a dot. What it looks like from close by is our guess, from its size and its warmth.'
      : p.better
        ? 'Nobody has seen it from close by. This is our guess.'
        : 'Nobody has seen it from close by. Its colors are our guess, from its size and its warmth.';

/** What to say about a planet: { text, found, facts, basis }. */
export function describePlanet(p) {
  const own = STORY[p.key] ?? [],
    told = own.join(' '),
    { system: s, size, weight, sizeKnown, weightKnown, least, better } = p,
    first = whatItIs(p),
    means = own.length ? '' : whatItMeans(p),
    // What the story has told already is not said again.
    there = [
      /\byear\b|\bdays\b/.test(told) ? '' : itsYear(p),
      itsSun(p),
      /°C/.test(told) ? '' : itsWarmth(p),
      /path|day side|round sea/.test(told) ? '' : itsPath(p),
    ].filter(Boolean),
    pull = sizeKnown && weightKnown && !least && !better ? weight / size ** 2 : null,
    d = densityOf(p);
  return {
    text: [...own, `${first}${means ? ` ${means}` : ''}`, there.join(' ')].filter(Boolean),
    found: howFound(p),
    basis: basis(p),
    facts: [
      p.given && ['Also called', p.given],
      ['Width', size ? `${sizeKnown ? '' : 'About '}${size < 8 ? `${figure(size)} × the Earth` : `${figure(size / JUPITER.size)} × Jupiter`}` : 'Not known'],
      ['Weight', weight ? `${least ? 'At least ' : weightKnown ? '' : 'About '}${weight < (p.kind === 'giant' ? 45 : 80) ? `${figure(weight)} × the Earth` : `${figure(weight / JUPITER.weight)} × Jupiter`}` : 'Not known'],
      d && d < 24 && ['Density', `${figure(d)} × water`],
      pull && d < 24 && ['You would weigh', pull > 0.95 && pull < 1.05 ? 'As much as here' : `${figure(pull)} × as much${p.kind === 'rocky' ? '' : ', on its clouds'}`],
      !p.lost && ['Its year', `${p.daysKnown ? '' : 'About '}${yearly(p.days)}`],
      !p.lost && ['From its star', `${figure(p.au)} × our distance from the Sun`],
      p.light && !p.lost && p.light > 0.0005 && ['Light there', p.light > 0.95 && p.light < 1.05 ? 'As much as here' : p.light < 0.095 ? `1 part in ${num(+(1 / p.light).toPrecision(2))} of ours` : `${figure(p.light)} × ours`],
      s.ly && ['From us', lightYears(s.ly)],
    ],
  };
}

// --- Whole systems -------------------------------------------------------------------------------------------------------

/** "a red dwarf", "a star much like the Sun" */
export function sunCalled({ kelvin, radius, mass, dead }) {
  if (dead === 'pulsar') return 'a pulsar';
  if (dead) return 'a white dwarf';
  if (kelvin < 2400) return radius > 0.5 ? 'a red star' : 'a brown dwarf';
  const hue = kelvin < 3900 ? 'red' : kelvin < 5200 ? 'orange' : kelvin < 6000 ? 'yellow' : kelvin < 7300 ? 'white' : 'blue-white';
  if (radius > 5) return `${hue === 'orange' ? 'an' : 'a'} ${hue} giant`;
  if (hue === 'red') return radius < 0.75 ? 'a red dwarf' : 'a red star';
  if (radius > 2.2) return `${hue === 'orange' ? 'an' : 'a'} ${hue} star that has begun to swell`;
  if (hue === 'orange') return 'an orange dwarf';
  if (kelvin > 5300 && kelvin < 6250 && (mass ?? radius) > 0.85 && (mass ?? radius) < 1.2 && radius < 1.6) return 'a star much like the Sun';
  return `a ${hue} star`;
}
/** What it means to have such a sun. */
function sunMeans({ kelvin, radius, light, dead }) {
  if (dead === 'pulsar') return 'A pulsar is what is left of a heavy star that has exploded: a ball no larger than a city, and heavier than the Sun.';
  if (dead) return 'It once was a star like the Sun. When its fuel ran out it shrank to about the size of the Earth, and it has been cooling ever since.';
  if (radius > 5) return 'It was once much like the Sun, or a little heavier. Now its fuel is running out, and it has swollen. In a few billion years the Sun will do the same.';
  if (kelvin < 2400) return 'It was never heavy enough to burn like a star.';
  if (kelvin < 3900) return 'Three out of four stars are like this: small, dim, and so sparing that they will go on shining for hundreds of billions of years.';
  if (kelvin < 5200) return 'It is smaller and cooler than the Sun, and will shine for much longer.';
  if (kelvin < 6250) return light > 1.7 ? 'It is somewhat larger and brighter than the Sun.' : light < 0.6 ? 'It is somewhat smaller and dimmer than the Sun.' : '';
  if (kelvin < 7300) return 'It is hotter than the Sun and will not last as long.';
  return 'It is much hotter than the Sun, and will burn out after a billion years or so.';
}

/** Two numbers that say how two neighbors keep time, such as [3, 2], if they do. */
const BEATS = [[2, 1], [3, 2], [4, 3], [5, 4], [5, 3], [6, 5]]; // prettier-ignore
export function beatOf(a, b) {
  if (!a.daysKnown || !b.daysKnown) return null;
  const r = b.days / a.days;
  return BEATS.find(([n, m]) => Math.abs(r / (n / m) - 1) < 0.006) ?? null;
}
const TURNS = ['', 'once', 'twice', 'three times', 'four times', 'five times', 'six times'];
function rhythm(s) {
  const { planets } = s,
    beats = planets.slice(1).map((p, i) => beatOf(planets[i], p)),
    who = new Set(beats.flatMap((beat, i) => (beat ? [i, i + 1] : [])));
  if (who.size > 2) return `${who.size === planets.length ? 'All' : upper(said(who.size))} of them keep time with their neighbors, almost exactly: ${andList(beats.flatMap((b, i) => (b ? [`${said(b[0])} turns of ${planets[i].letter} are ${b[1] === 1 ? 'one' : said(b[1])} of ${planets[i + 1].letter}`] : [])).slice(0, 3))}.`;
  const i = beats.findIndex(Boolean);
  if (i >= 0 && planets[i].letter && planets[i + 1].letter) return `While ${planets[i + 1].letter} goes around ${TURNS[beats[i][1]]}, ${planets[i].letter} goes around ${TURNS[beats[i][0]]}, almost exactly.`;
  return '';
}
/** How far out the last of them gets, compared with home. */
function reach(s) {
  const known = s.planets.filter(p => !p.lost);
  if (!known.length) return '';
  const last = Math.max(...known.map(p => p.au * (1 + p.ecc))),
    one = s.planets.length === 1,
    who = one ? 'It is' : s.planets.length === 2 ? 'Both are' : 'All of them are',
    their = `${one ? 'its' : 'their'} ${s.two ? 'suns' : 'star'}`;
  if (last < 0.387 / 4) return `${who} at least four times closer to ${their} than Mercury is to the Sun.`;
  if (last < 0.387) return `${who} closer to ${their} than Mercury is to the Sun.`;
  if (last < 0.983) return `${who} closer to ${their} than we are to the Sun.`;
  const like = [[1, 'as far out as the Earth'], [1.52, 'as far out as Mars'], [5.2, 'as far out as Jupiter'], [9.5, 'as far out as Saturn'], [19.2, 'as far out as Uranus'], [30, 'as far out as Neptune']],
    [au, name] = closest(like, last);
  if (Math.abs(Math.log(last / au)) < 0.2) return `${one ? 'It is' : 'The outermost is'} about ${name}.`;
  return `${one ? 'It is' : 'The outermost is'} ${times(last)} as far out as the Earth.`;
}
/** What to say about a star and all of its planets: { text, sun, facts }. */
export function describeSystem(s) {
  const { star, planets, pair } = s,
    own = STORY[s.key] ?? [],
    told = own.join(' '),
    n = planets.length,
    sun = sunCalled(star),
    more = (star.suns ?? 1) - (s.two ? 2 : 1),
    around = s.two ? 'two suns that circle each other' : sun,
    years = [...new Set(planets.map(p => p.year))].sort((a, b) => a - b);
  return {
    text: [
      ...own,
      [
        own.length ? '' : `${n === 1 ? 'One planet that we know of goes' : `${upper(said(n))} planets that we know of go`} around ${around}.`,
        /Mercury|Earth is from|we are from/.test(told) ? '' : reach(s),
        /keep time/.test(told) ? '' : rhythm(s),
      ].filter(Boolean).join(' '),
    ].filter(Boolean),
    sun: [
      pair
        ? `Two suns circle each other here every ${yearly(pair.days)}: ${sunCalled(pair.suns[0])}, and ${sunCalled(pair.suns[1])}.`
        : s.two
          ? `Two suns circle each other here. The picture shows only the larger one, ${sun}, because our list says nothing more about the other.`
          : `${upper(sun)}. ${sunMeans(star)}`.trim(),
      more > 0 ? `${more === 1 ? 'Another star belongs' : `${upper(said(more))} other stars belong`} to it, farther out than this picture reaches.` : '',
    ].filter(Boolean),
    facts: [
      s.ly ? ['From us', lightYears(s.ly)] : ['From us', 'Nobody has measured it'],
      s.ly && ['Light left it', lightLeft(s.ly)],
      star.dead !== 'pulsar' && ['Its star’s width', `${star.sure ? '' : 'About '}${star.radius < 0.03 ? `${figure(star.radius * 109.2)} × the Earth` : `${figure(star.radius)} × the Sun`}`],
      star.mass && ['Its weight', `${star.sure ? '' : 'About '}${figure(star.mass)} × the Sun`],
      star.dead !== 'pulsar' && ['Its surface', `${star.sure ? '' : 'About '}${celsius(star.kelvin)}`],
      ['Planets found in', years.length > 4 ? `${years[0]} to ${years.at(-1)}` : years.join(', ')],
    ],
  };
}

// --- One line for the picture --------------------------------------------------------------------------------------------

/** What to say when one of our own planets is next to it. */
export const nextTo = (p, guest) => {
  const x = p.wide / (guest === 'earth' ? 1 : JUPITER.size),
    name = guest === 'earth' ? 'the Earth' : 'Jupiter',
    room = x ** 3;
  if (x > 0.94 && x < 1.06) return `${p.sizeKnown ? 'It' : 'It probably'} is as large as ${name}.`;
  return room > 3 ? `${upper(name)} would fit into it ${times(room)} over.` : `It is ${p.sizeKnown ? '' : 'probably '}${than(x, 'wide', name)}.`;
};
/** The most remarkable thing about it, in a few words. */
export function headline(thing) {
  const own = SAY[thing.key] ?? (thing.planets?.length === 1 && SAY[thing.planets[0].key]);
  if (own) return own;
  if (thing.planets) {
    const { planets, star, two } = thing,
      n = planets.length,
      seas = planets.filter(p => p.kind === 'rocky' && inZone(p) && !p.doubted).length,
      last = Math.max(...planets.map(p => p.au * (1 + p.ecc)));
    if (two) return n === 1 ? 'One planet, two suns.' : `${upper(said(n))} planets, two suns.`;
    if (star.dead) return n === 1 ? 'The star is dead. The planet goes on.' : 'The star is dead. The planets go on.';
    if (seas) return n === 1 ? 'Its planet may have seas.' : `Water could be liquid on ${said(seas)} of them.`;
    if (n > 4) return `${upper(said(n))} planets around one star.`;
    if (n > 1 && last < 0.387) return 'All of this would fit inside the path of Mercury.';
    if (star.radius > 8) return 'A star that is running out of fuel.';
    if (n > 1) return `${upper(said(n))} planets that we know of. There may be more.`;
    const [p] = planets;
    return pick(thing, 'line', [
      'One planet that we know of. There may be more.',
      p.kind === 'giant' && last < 0.1 ? 'A giant, very close to its star.' : `Its planet needs ${yearly(p.days)} to go around.`,
      last < 0.387 / 4 && 'At least four times closer than Mercury is to the Sun.',
    ].filter(Boolean));
  }
  const p = thing,
    { heat, days, wide, kind, ecc, system: s } = p,
    d = densityOf(p),
    size = wide / JUPITER.size;
  if (days < 1 && p.daysKnown) return `A year here lasts ${yearly(days)}.`;
  if (kind === 'rocky' && inZone(p)) return 'Water could be liquid here.';
  if (s.two) return 'Two suns stand in this sky.';
  if (p.how === 'Imaging' && kind !== 'failed') return 'This one has been photographed.';
  if (kind === 'failed') return 'Too heavy for a planet, too light for a star.';
  if (heat > 2300) return `${heat > 2800 ? 'Hotter than' : 'As hot as'} the wire in a light bulb.`;
  if (ecc > 0.6 && p.eccKnown) return 'It dives past its star like a comet.';
  if (d && d < 0.3) return `About as dense as ${closest(STUFF, d)[1]}.`;
  if (kind === 'giant' && p.sizeKnown && size > 1.6) return `${upper(times(size))} as wide as Jupiter.`;
  if (kind === 'rocky' && p.sizeKnown && wide > 0.94 && wide < 1.06) return 'As large as the Earth.';
  if (kind === 'giant' && inZone(p)) return 'If it has moons, they could have seas.';
  if (kind === 'rocky' && p.sizeKnown && wide < 0.55) return `Hardly larger than ${wide < 0.32 ? 'our Moon' : wide < 0.42 ? 'Mercury' : 'Mars'}.`;
  if (heat > 1360) return `Hot enough to melt ${heat > 1811 ? 'iron' : 'copper'}.`;
  if (days > 100 * YEAR) return `A year here lasts ${yearly(days)}.`;
  if (heat && heat < 77 && !s.star.dead) return 'So cold that our air would be liquid.';
  const sun = s.star.radius / p.au,
    age = +((30 * YEAR) / days).toPrecision(2);
  return pick(p, 'line', [
    `A year here lasts ${yearly(days)}.`,
    sun > 3 && !s.star.dead && `Its sun looks ${times(sun)} as wide as ours.`,
    age > 90 && `Whoever is 30 on Earth would be ${num(age)} here.`,
    p.locked && kind === 'rocky' && 'One half has day forever, and the other night.',
    age > 90 && age < 1000 && 'Here you could have a birthday every few weeks.',
  ].filter(Boolean));
}
/** The extremes among all of them: [planet or system, what it holds the record for, and by how much]. */
export function records(list) {
  const all = list.planets.filter(p => !p.doubted && p.kind !== 'failed' && !p.better),
    most = (of, only = () => true) => all.filter(only).reduce((a, b) => (of(b) > of(a) ? b : a)),
    hot = most(p => p.heat ?? 0, p => p.heatKnown),
    small = most(p => -p.size, p => p.sizeKnown),
    wide = most(p => p.size, p => p.sizeKnown),
    airy = most(p => -densityOf(p), p => densityOf(p)),
    quick = most(p => -p.days, p => p.daysKnown),
    slow = most(p => p.days, p => !p.lost),
    far = most(p => p.system.ly ?? 0),
    stretched = most(p => p.ecc, p => p.eccKnown),
    faint = most(p => -wobbleOf(p), p => p.how === 'Radial Velocity' && p.weight),
    seen = most(p => p.webb),
    full = list.systems.reduce((a, b) => (b.planets.length > a.planets.length ? b : a));
  return [
    [hot, 'Hottest', `About ${celsius(hot.heat)}, day and night taken together.`],
    [small, 'Smallest', `${upper(large(small.size))}.`],
    [wide, 'Largest', `${upper(large(wide.size))}.`],
    [airy, 'Lightest for its size', `${upper(dense(densityOf(airy)))}.`],
    [quick, 'Shortest year', `${upper(yearly(quick.days))}.`],
    [slow, 'Longest year', `About ${yearly(slow.days)}.`],
    [stretched, 'Most stretched path', `At its farthest it is ${times((1 + stretched.ecc) / (1 - stretched.ecc))} as far from its star as at its nearest.`],
    [far, 'Farthest from us', `${lightYears(far.system.ly)}.`],
    [full, 'Most planets', `${upper(said(full.planets.length))}.`],
    [faint, 'Hardest to feel', `It moves its star by ${Math.round(wobbleOf(faint) * 100)} centimeters a second${pace(wobbleOf(faint))}.`],
    [seen, 'Most looked at by Webb', `${upper(times(seen.webb))}.`],
  ];
}
/** Whether there is something of its own to tell about it. */
export const knownFor = ({ key }) => key in STORY || key in SAY;
/** Everything that has a story. For the tests. */
export const TOLD = [...new Set([...Object.keys(STORY).filter(key => STORY[key]), ...Object.keys(SAY), ...TRIPS.map(([key]) => key), ...ON_MAP])];
