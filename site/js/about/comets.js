// Comets in words: the stories of the great ones and of some that are small but special, and for each of the others what can be told from its
// name and its path. Most of what is said about single ones is from Wikipedia’s articles about them, NASA and ESA, December 2026.
import { AU } from '../astro.js';
import { distance, num, plural, upper } from '../words.js';

/* ---------- Names ---------- */

/** What the ones with a story are called. All others go by the name that is in the lists, such as C/2014 Q2 (Lovejoy). */
export const CALLED = {
  halley: 'Halley’s Comet',
  'hale-bopp': 'Hale-Bopp',
  hyakutake: 'Hyakutake',
  mcnaught: 'McNaught',
  neowise: 'NEOWISE',
  'tsuchinshan-atlas': 'Tsuchinshan-ATLAS',
  west: 'Comet West',
  'ikeya-seki': 'Ikeya-Seki',
  lovejoy: 'Comet Lovejoy',
  ison: 'ISON',
  donati: 'Donati’s Comet',
  arend: 'Arend-Roland',
  bennett: 'Comet Bennett',
  kohoutek: 'Kohoutek',
  'atlas-2025': 'ATLAS, 2025',
  lemmon: 'Lemmon',
  'panstarrs-2026': 'PANSTARRS, 2026',
  maps: 'MAPS',
  'great-1577': 'The Great Comet of 1577',
  'great-1680': 'The Great Comet of 1680',
  'great-1744': 'The Great Comet of 1744',
  'great-1811': 'The Great Comet of 1811',
  'great-1843': 'The Great Comet of 1843',
  'great-1861': 'The Great Comet of 1861',
  'great-1882': 'The Great Comet of 1882',
  'great-1910': 'The Great January Comet of 1910',
  encke: 'Encke’s Comet',
  'swift-tuttle': 'Swift-Tuttle',
  'tempel-tuttle': 'Tempel-Tuttle',
  'giacobini-zinner': 'Giacobini-Zinner',
  'pons-brooks': 'Pons-Brooks',
  honda: 'Honda-Mrkos-Pajdušáková',
  holmes: 'Comet Holmes',
  'schwassmann-wachmann': 'Schwassmann-Wachmann 1',
  biela: 'Biela’s Comet',
  lexell: 'Lexell’s Comet',
  tuttle: 'Comet Tuttle',
  thatcher: 'Comet Thatcher',
  rosetta: 'Churyumov-Gerasimenko',
  tempel: 'Tempel 1',
  wild: 'Wild 2',
  hartley: 'Hartley 2',
  borrelly: 'Comet Borrelly',
  'grigg-skjellerup': 'Grigg-Skjellerup',
  bernardinelli: 'Bernardinelli-Bernstein',
  'siding-spring': 'Siding Spring',
  iras: 'IRAS-Araki-Alcock',
  oumuamua: 'ʻOumuamua',
  borisov: 'Comet Borisov',
  '3i-atlas': '3I/ATLAS',
};
/** Other things that people may type for them. */
export const ALSO = {
  halley: ['Halley', 'Comet Halley', '1P'],
  rosetta: ['Rosetta', 'Philae', '67P', 'Comet 67P'],
  'atlas-2025': ['Comet ATLAS', 'Great Comet of 2025'],
  mcnaught: ['Great Comet of 2007'],
  'hale-bopp': ['Great Comet of 1997'],
  west: ['Great Comet of 1976'],
  'great-1577': ['Tycho’s comet'],
  'great-1680': ['Newton’s comet', 'Kirch’s comet'],
  'great-1744': ['Comet de Chéseaux'],
  'great-1811': ['Napoleon’s comet'],
  tempel: ['Deep Impact', '9P'],
  wild: ['Stardust', '81P'],
  hartley: ['103P'],
  encke: ['Encke', '2P'],
  oumuamua: ['Oumuamua', '1I'],
  borisov: ['2I', '2I/Borisov'],
  '3i-atlas': ['3I ATLAS', 'Comet 3I'],
  'schwassmann-wachmann': ['29P'],
  bernardinelli: ['UN271', 'Largest comet'],
  'pons-brooks': ['Devil comet', '12P'],
  honda: ['45P'],
  holmes: ['17P'],
};
export const called = c => CALLED[c.key] ?? c.name;

/* ---------- Their stories ---------- */

const KREUTZ = 'It is one of the Kreutz sungrazers. Long ago a very large comet broke up, and its pieces come by one after another on the same path, right past the Sun.';

/** By their key: a line for the picture, of at most 62 letters and with its name, and then a paragraph each. */
export const STORY = {
  /* ---------- Great comets ---------- */
  halley: [
    'Halley’s Comet comes back about every 76 years.',
    'The best known of them all. Edmond Halley noticed that the comets of 1531, 1607 and 1682 had moved along the same path. He said that they were one, and that it would be back in 1758. Johann Palitzsch, a farmer who loved the stars, saw it on Christmas Day of that year. Halley had died in 1742.',
    'People have written about it since at least 240 BC. Its heart is a lump of ice and dust about 15 km long, and darker than coal: it throws back only 4% of the light that falls on it.',
    'In December 2023 it was at its farthest, beyond the path of Neptune, where it crept along at less than a kilometer a second. Now it is on its way back.',
  ],
  'hale-bopp': [
    'For eighteen months, everybody could see Hale-Bopp.',
    'Alan Hale and Thomas Bopp found it on the same night in July 1995, each on his own, when it was still farther out than Jupiter.',
    'In the spring of 1997 it was brighter than every star but Sirius. In all, people could see it without a telescope for 569 days, twice as long as any comet before it. Its heart is about 60 km across, several times as large as that of Halley’s Comet.',
    'It last came by around 2215 BC, and will be back around the year 4385.',
  ],
  hyakutake: [
    'Hyakutake rushed past the Earth in March 1996.',
    'Yuji Hyakutake found it with large binoculars at the end of January 1996. Two months later it passed only 15 million km from us, 40 times as far as the Moon. It was blue-green, and every half hour it moved by the width of the full Moon.',
    'On May 1, 1996, the Ulysses spacecraft flew through its tail, more than 500 million km behind it. Nobody noticed for two years. No longer tail is known.',
    'It will be back in about 70,000 years.',
  ],
  mcnaught: [
    'In January 2007, McNaught could be seen in broad daylight.',
    'Robert McNaught found it in Australia in August 2006. Five months later it passed the Sun at 26 million km, so bright that people saw it by day. No comet had been brighter since 1965.',
    'Then it moved south, and its dust spread over the evening sky there like a huge striped fan.',
    'It takes more than 90,000 years to come back.',
  ],
  neowise: [
    'NEOWISE was the comet of July 2020.',
    'It is named after the space telescope that found it, in March 2020. All July, people in the north could see it without a telescope, with a broad golden tail of dust and a thin blue one of gas.',
    'It will be back in about 6,800 years.',
  ],
  'tsuchinshan-atlas': [
    'In October 2024, the Sun lit Tsuchinshan-ATLAS from behind.',
    'It was found twice: at the Purple Mountain Observatory in China, which is Tsuchinshan, in January 2023, and a month later by a telescope of the ATLAS network in South Africa.',
    'On October 9, 2024, it was nearly between us and the Sun. Its dust lit up like the dust in a ray of light, and for a short while it was as bright as Venus. A few evenings later it stood in the west with a tail 40 times as long as the Moon is wide.',
    'It may never come back.',
  ],
  west: [
    'Comet West was seen by day in February 1976.',
    'Richard West found it on photographs that had been taken in Chile. It passed the Sun at 29 million km, and for three days people could see it by daylight. Its heart broke into four pieces, and its dust became a wide, striped tail.',
    'Few people heard of it in time. Two years before, Kohoutek had been announced as the comet of the century and had let everybody down, so the newspapers were careful.',
  ],
  'ikeya-seki': [
    'In October 1965, Ikeya-Seki shone by day next to the Sun.',
    'Kaoru Ikeya and Tsutomu Seki found it in Japan in September 1965, 15 minutes apart. A month later it passed only 470,000 km above the surface of the Sun, not much more than the Moon is from us. It broke into three pieces and went on with a long, bright tail.',
    KREUTZ + ' The great comets of 1843 and 1882 were two others.',
  ],
  lovejoy: [
    'Lovejoy flew through the glowing gas around the Sun.',
    'Terry Lovejoy found it from Australia only 19 days before it passed 135,000 km above the surface of the Sun, through gas of more than a million degrees. Nobody expected it to come out again, but about an hour later it did.',
    'Four days after that, its heart fell apart. The tail went on without it, and at Christmas 2011 it stood tall in the morning sky of the south. From the Space Station, astronauts saw it rise over the edge of the Earth.',
    KREUTZ,
  ],
  ison: [
    'ISON was to be the comet of the century. It fell apart.',
    'Vitali Nevski and Artyom Novichonok found it in September 2012, more than a year before it was to pass 1.2 million km above the surface of the Sun. Some hoped that it would shine like the full Moon.',
    'On November 28, 2013, just before its closest moment, its heart broke up. Only a cloud of dust came out on the other side, and it was soon gone.',
  ],
  donati: [
    'Donati’s Comet was the first ever photographed.',
    'Giovanni Battista Donati found it in Florence in June 1858. That autumn it had a tail curved like a feather, and many thought that they had never seen a more beautiful one. On September 27 William Usherwood, an Englishman, took a picture of it: the first photograph of any comet.',
    'Abraham Lincoln watched it from his hotel in Jonesboro, Illinois, on the evening before one of his great debates.',
    'It will be back around the year 3600.',
  ],
  arend: [
    'In April 1957, a tail of Arend-Roland pointed at the Sun.',
    'Sylvain Arend and Georges Roland found it on photographs taken in Belgium in November 1956. For a few days in April 1957 it had a thin spike toward the Sun. That was dust it had lost before: the Earth was crossing the plane of its path, and we saw all of that dust from the edge.',
    'The Sky at Night, the British television program about the stars, began on April 24, 1957, and this comet was in its first evening.',
    'It is on its way out, and will never be back.',
  ],
  bennett: [
    'Comet Bennett stood in the mornings of spring 1970.',
    'John Bennett found it from Pretoria in South Africa in December 1969. In late March it was as bright as the brightest stars, and in April its tail was 40 times as long as the Moon is wide.',
    'Satellites saw a cloud of hydrogen around it that nobody could see from the ground. It was 20 million km wide, 14 times as wide as the Sun.',
    'The crew of Apollo 13 was to photograph it on their way to the Moon. Then one of their oxygen tanks blew up.',
  ],
  kohoutek: [
    'Kohoutek was to be the comet of the century. It wasn’t.',
    'Luboš Kohoutek found it in March 1973, when it was still so far away that it seemed it had to be a giant. The newspapers promised the comet of the century. When it came, most people hardly noticed it.',
    'The best view was from space. The crew of Skylab, the American space station, watched it on its closest day, yellow and as bright as Jupiter.',
    'It will be back in about 75,000 years.',
  ],
  'atlas-2025': [
    'In January 2025, the tail of ATLAS went on without a head.',
    'A telescope of the ATLAS network in Chile found it in April 2024. On January 13, 2025, it passed the Sun at 14 million km, and was so bright that some people saw it by day.',
    'Five days later, its heart fell apart. The evening sky of the south still had a wide, striped tail, with nothing at its end.',
  ],
  lemmon: [
    'Lemmon became 400 times brighter than expected.',
    'It was found from Mount Lemmon in Arizona in January 2025. In late October, people in the north could see it without a telescope. Its blue tail of gas looked different every night, because the wind from the Sun tore at it.',
    'On this visit the planets changed its path, so that it now takes about 1,170 years for a round, and not 1,340.',
  ],
  'panstarrs-2026': [
    'PANSTARRS came by once, in April 2026.',
    'The Pan-STARRS telescopes in Hawaii found it in September 2025. In April 2026 people could see it without a telescope, with a long, thin tail of gas.',
    'It is leaving for good, and will end up between the stars.',
  ],
  maps: [
    'MAPS fell apart hours before it got to the Sun.',
    'Alain Maury, Georges Attard, Daniel Parrott and Florian Signoret found it from Chile in January 2026, and it is named after the first letters of their last names.',
    'On April 4, 2026, it was to pass 161,000 km above the surface of the Sun. A few hours before that, it was gone.',
    KREUTZ,
  ],
  'great-1577': [
    'It was the comet of 1577 that opened up the sky.',
    'Until then, most scholars took comets for something in the air. Tycho Brahe measured this one night after night from Denmark, compared his numbers with those from other places, and found that it had to be much farther away than the Moon.',
    'A boy of five saw it as well. His mother had taken him up to a high place to look at it. He was Johannes Kepler, who later found out how the planets move.',
  ],
  'great-1680': [
    'The first comet that was found with a telescope.',
    'Gottfried Kirch saw it in Coburg in Germany on November 14, 1680. A month later it passed only 235,000 km above the surface of the Sun, and came out with a tail that made it famous.',
    'Isaac Newton used it to test his laws, and its path was bent around the Sun just as they said.',
  ],
  'great-1744': [
    'In March 1744, six tails stood up over the dawn.',
    'In February it was as bright as Venus, and people saw it by day. In early March, when it was itself still below the horizon, six tails of dust stood above the place like a fan.',
    'Charles Messier was 13 when he saw it. Later he spent his life looking for comets, and made a list of all the blurs that are not comets. It has some of the finest galaxies, star clusters and clouds of gas in the sky.',
  ],
  'great-1811': [
    'The comet of 1811 could be seen for 260 days.',
    'Honoré Flaugergues found it in France in March 1811. No other was seen for so long without a telescope until Hale-Bopp came, in 1997. The cloud around its heart was larger than the Sun.',
    'The wine of that year was so good that it was sold as comet wine for decades. In War and Peace, Pierre looks up at this comet over Moscow.',
    'It takes about 3,000 years for a round.',
  ],
  'great-1843': [
    'In 1843, a tail was twice as long as the way to the Sun.',
    'On February 27, 1843, it passed only 131,000 km above the surface of the Sun, a third of the way from us to the Moon. People saw it by day, right next to the Sun. In March its tail was 300 million km long, and no longer one was known until Hyakutake’s in 1996.',
    KREUTZ,
  ],
  'great-1861': [
    'In 1861, the Earth was inside this comet’s tail.',
    'John Tebbutt found it from Windsor, near Sydney, in May 1861. At the end of June it passed only 20 million km from us, and for about two days we were in its tail. Its light threw shadows at night, and the tail reached across half the sky.',
    'It will be back around 2267.',
  ],
  'great-1882': [
    'The comet of 1882 was perhaps the brightest ever seen.',
    'On September 17, 1882, it passed less than half a million km above the surface of the Sun, and people saw it next to the Sun in the middle of the day. Its heart broke into at least five pieces. They will come back one after another, between about 2490 and 2720.',
    'David Gill took photographs of it in Cape Town. There were so many stars in them that he saw how the whole sky could be mapped with a camera.',
    KREUTZ,
  ],
  'great-1910': [
    'Many who told of Halley in 1910 had seen this one.',
    'Miners in South Africa saw it first, before dawn on January 12, 1910. Within a few days it was brighter than Venus, and could be seen by day.',
    'Halley’s Comet came four months later and was not as bright. When people told of it in old age, many of them had really seen this one.',
  ],

  /* ---------- Those that come back ---------- */
  encke: [
    'Encke’s Comet comes back every 3.3 years.',
    'No other bright comet has such a short round. Johann Encke worked out that the comets of 1786, 1795, 1805 and 1818 were one and the same, and when it would be back. Since then it was seen on every visit but one, in 1944.',
    'On April 20, 2007, a storm from the Sun tore off its tail, and a NASA craft filmed it.',
  ],
  'swift-tuttle': [
    'Every August, dust of Swift-Tuttle falls as the Perseids.',
    'Lewis Swift and Horace Tuttle found it in July 1862, three days apart. It takes 133 years for a round, and was last here in December 1992.',
    'Its heart is 26 km across. Nothing larger is known that comes near the Earth again and again. It won’t hit us for the next 2,000 years at least.',
  ],
  'tempel-tuttle': [
    'After Tempel-Tuttle, shooting stars can fall like rain.',
    'It takes 33 years for a round, and each time it leaves a fresh trail of dust. When the Earth runs into one of those, we get a storm of Leonids, as in November 1833.',
    'On October 26, 1366, it passed only 3.4 million km from us. Only one comet is known to have come closer: Lexell’s.',
  ],
  'giacobini-zinner': [
    'Giacobini-Zinner was the first comet that a craft visited.',
    'On September 11, 1985, a craft named ICE flew through its tail, 7,800 km from its heart. That was half a year before others got to Halley’s Comet.',
    'It comes back every 6.6 years. In October 1933, its dust gave Europe up to 500 shooting stars a minute.',
  ],
  'pons-brooks': [
    'Now and then Pons-Brooks blows up, and once it had horns.',
    'Jean-Louis Pons found it in 1812, and William Brooks found it again in 1883. It takes 71 years for a round.',
    'On its last way in, between June 2023 and April 2024, it burst out 14 times, each time in a cloud of dust and gas. One of the clouds looked like two horns, and the newspapers called it the devil comet. When the Moon covered the Sun over North America on April 8, 2024, it stood in the dark sky nearby.',
  ],
  honda: [
    'Honda-Mrkos-Pajdušáková is small, and often close to us.',
    'Minoru Honda found it in Japan in December 1948, and Antonín Mrkos and Ľudmila Pajdušáková found it as well. It is only about 1.3 km across, and comes by every 5.3 years.',
    'In August 2011 it passed 9 million km from us, 23 times as far as the Moon.',
  ],
  holmes: [
    'In 2007, Holmes became half a million times brighter.',
    'It took less than two days, and nobody knows why. One evening it was a dot for large telescopes, and two nights later a star that everybody could see. No larger outburst of any comet is known. Its cloud of dust grew until it was larger than the Sun.',
    'It had burst out once before, in November 1892. That is how Edwin Holmes found it, while he was looking at the Andromeda Galaxy.',
    'Outbursts can’t be worked out in advance, so here you see it as it is without them.',
  ],
  'schwassmann-wachmann': [
    'Schwassmann-Wachmann 1 bursts out seven times a year.',
    'Its path is nearly round and just beyond that of Jupiter. So far from the Sun, water ice stays as hard as rock. Yet again and again this comet becomes many times brighter, within about two hours. Some think that it has volcanoes of ice.',
    'Arnold Schwassmann and Arno Wachmann found it in Hamburg in November 1927. Its heart is about 60 km across.',
  ],
  biela: [
    'Biela’s Comet broke in two, and never came back.',
    'Wilhelm von Biela found out in 1826 that it comes back every 6.6 years. In January 1846, there were suddenly two comets side by side. Both came back in 1852, and that was the last that anybody saw of them.',
    'On November 27, 1872, the Earth crossed their path, and thousands of shooting stars came down instead. It happened once more in 1885.',
  ],
  lexell: [
    'No comet is known to have come closer to us than Lexell’s.',
    'Charles Messier found it in June 1770. On July 1 it passed only 2.3 million km from us, six times as far as the Moon, and its cloud looked four times as wide as the Moon.',
    'Anders Lexell worked out that it went around in 5.6 years. So why had nobody seen it before? Because Jupiter had only just thrown it in, in 1767. In 1779 Jupiter threw it out again, and it was never found again.',
  ],
  tuttle: [
    'Comet Tuttle is two balls of ice, stuck together.',
    'That is what radar showed in January 2008, when it passed 38 million km from us and could just be seen without a telescope.',
    'Horace Tuttle found it in January 1858. It takes 13.6 years for a round.',
  ],
  thatcher: [
    'Every April, dust of Comet Thatcher falls as the Lyrids.',
    'A. E. Thatcher found it from New York in April 1861. It takes about 422 years for a round, so nobody who is alive has ever seen it. It will be back around 2283.',
    'Its shooting stars have been written about for longer than those of any other: people in China saw them in 687 BC.',
  ],

  /* ---------- Those that craft have been to ---------- */
  rosetta: [
    'A craft lived with Churyumov-Gerasimenko for two years.',
    'Rosetta caught up with it in August 2014 and went along, past the Sun and out again. On November 12, 2014, it sent down Philae: the first landing on a comet. Philae bounced, and came to rest in the shadow of a cliff.',
    'It looks a little like a rubber duck: two lumps, the larger one 4 km long. A ball of water of that size would weigh twice as much, so it must be full of holes.',
    'Klim Churyumov and Svetlana Gerasimenko found it on photographs taken in Almaty in September 1969. It comes by every 6.4 years.',
  ],
  tempel: [
    'In 2005, NASA shot at Tempel 1 to see what is inside.',
    'On July 4, 2005, the Deep Impact craft let a block of 370 kg crash into it at 10 km a second. A great cloud of fine dust flew up. Another craft came by in 2011 and took a picture of the hole, which is about 150 meters wide.',
    'Wilhelm Tempel found it in Marseille in April 1867. It comes by every 5.6 years.',
  ],
  wild: [
    'A craft brought dust from Wild 2 back to us.',
    'Stardust flew by on January 2, 2004, only 240 km from its heart, and caught grains of dust in a foam nearly as light as air. Two years later it dropped them over the desert of Utah. Some of the grains had been made in great heat close to the young Sun, and nobody had expected that in a ball of ice.',
    'Until 1974 it took 43 years for a round, far from here. Then it passed very close to Jupiter. Now it takes 6.4 years. Paul Wild found it in Switzerland in January 1978.',
  ],
  hartley: [
    'Lumps of ice fly around the heart of Hartley 2.',
    'The Deep Impact craft flew by on November 4, 2010, at 700 km. The comet is a peanut a little more than 2 km long. Carbon dioxide shoots out of it and takes ice along, in lumps as large as golf balls and basketballs.',
    'Its water is like that of our seas. Perhaps some of ours came from comets like this one.',
    'Malcolm Hartley found it in Australia in March 1986. It comes by every 6.5 years.',
  ],
  borrelly: [
    'Comet Borrelly has the shape of a bowling pin.',
    'Deep Space 1 flew by on September 22, 2001, at about 2,200 km, and found it 8 km long and very dark.',
    'Alphonse Borrelly found it in Marseille in December 1904. It comes by every 6.9 years.',
  ],
  'grigg-skjellerup': [
    'Grigg-Skjellerup was the second comet of the Giotto craft.',
    'Giotto had been to Halley’s Comet in 1986. On July 10, 1992, it flew by this one as well, only about 200 km from its heart. There are no pictures, because dust from Halley had broken its camera.',
    'John Grigg found it in New Zealand in 1902, and Frank Skjellerup found it again in 1922. It comes by about every five years.',
  ],
  'siding-spring': [
    'In October 2014, Siding Spring nearly hit Mars.',
    'It passed the planet at 140,000 km, about a third of the way from us to the Moon, and at 56 km a second. The craft around Mars were sent behind the planet, to be safe from its dust. One of them found that shooting stars had been pouring down there.',
    'Robert McNaught found it at Siding Spring in Australia in January 2013.',
  ],

  /* ---------- Large, near, and from far away ---------- */
  bernardinelli: [
    'Bernardinelli-Bernstein is the largest comet we know.',
    'Its heart is about 130 km across. Most comets have one of a few kilometers.',
    'Pedro Bernardinelli and Gary Bernstein found it in 2021, in pictures from the years before. In the first of them, from 2014, it was nearly as far out as Neptune.',
    'It comes in no farther than the path of Saturn, in January 2031, so nobody will see it without a telescope. It takes about three million years for a round.',
  ],
  iras: [
    'In 1983, IRAS-Araki-Alcock passed 4.7 million km from us.',
    'No comet had come so close for 200 years. A satellite named IRAS found it, and after that Genichi Araki in Japan and George Alcock in England. For a few nights it was a round glow, as wide as the full Moon, and it moved 30 degrees in a day.',
    'It takes about 970 years for a round.',
  ],
  oumuamua: [
    'ʻOumuamua was the first thing we saw from another star.',
    'Robert Weryk found it in pictures from Hawaii on October 19, 2017, when it was already on its way out. It had come from about where Vega stands in our sky, and passed the Sun at 87 km a second.',
    'It is a few hundred meters long, much longer than it is wide, and tumbles. Nobody saw a tail, but something gave it a small push: perhaps gas too thin to be seen.',
    'Its name is Hawaiian, and stands for a messenger from afar who arrives first.',
  ],
  borisov: [
    'Comet Borisov was the first comet from another star.',
    'Gennadiy Borisov found it in August 2019, with a telescope that he had built himself. It had a cloud and a tail like any comet of ours. But it came in at 32 km a second, too fast to belong to the Sun.',
    'It had a lot of carbon monoxide in it, which freezes only where it is very cold. In March 2020 a piece of it came off.',
  ],
  '3i-atlas': [
    '3I/ATLAS is from another star, and may be older than the Sun.',
    'A telescope of the ATLAS network in Chile found it on July 1, 2025. It came out of the direction of the Archer at 58 km a second, faster than the two before it.',
    'It passed the Sun at the end of October 2025, behind it as seen from here, and never came closer to us than 270 million km. It has much more carbon dioxide in it than our own comets do. Some astronomers think that it is billions of years older than the solar system.',
    'Some people hoped that somebody was on board. Everything that was measured fits a comet.',
  ],
};

/** Visits that have a story of their own, by the year. */
export const VISITS = {
  halley: {
    1986: [
      'In 1986, five spacecraft went to meet Halley’s Comet.',
      'From the ground it was the poorest show in 2,000 years, because it was on the far side of the Sun when it was at its best. But five craft flew out to it. Giotto, from Europe, went by only 596 km from its heart, and showed for the first time what is inside a comet’s cloud.',
    ],
    1910: [
      'In May 1910, the Earth went through the tail of Halley.',
      'A poisonous gas had been found in the tail, and some people bought gas masks and anti-comet pills. But a tail is so thin that nothing happened at all.',
      'Mark Twain was born two weeks after its closest day in 1835, and had said that he expected to go out with it. He died on April 21, 1910, the day after it passed the Sun.',
    ],
    2061: ['Halley’s Comet will be back in the summer of 2061.', 'This time it passes the Sun on the same side as we are, and comes closest to us a day later. It should be as bright as the brightest stars.'],
    1835: ['Mark Twain was born two weeks after this visit.', 'That was on November 30, 1835. In 1909 he said that he had come in with the comet and expected to go out with it. He did.'],
    1759: [
      'The first return of a comet that was foretold.',
      'Three French mathematicians had worked out what Jupiter and Saturn would do to it: Alexis Clairaut, Joseph Lalande and Nicole-Reine Lepaute. The planets would hold it up by 618 days, they said, and they were only a month off.',
    ],
    1066: ['This visit is stitched into the Bayeux Tapestry.', 'In the spring of 1066, people in England took it for a bad sign. In the autumn William of Normandy landed there and became king. The tapestry about it has a crowd that points up at the comet.'],
    837: ['In 837 it came closer to us than ever before or since.', 'It passed about 5 million km from the Earth, only 13 times as far as the Moon.'],
  },
  'swift-tuttle': {
    2126: ['In August 2126, Swift-Tuttle will be a sight to see.', 'It passes the Earth at 23 million km, 60 times as far as the Moon, and should be as bright as the brightest stars. There is no danger.'],
  },
  'tempel-tuttle': { 1366: ['In 1366, Tempel-Tuttle passed very close to us.'] },
};
/** The line for the picture. `when` is "on Mar 6, 2025" or "around March 2025". */
export function lineOf(c, year, when, past) {
  const own = VISITS[c.key]?.[year]?.[0] ?? STORY[c.key]?.[0];
  if (own) return own;
  const line = `${c.name} ${past ? 'passed' : 'passes'} the Sun ${when}.`;
  return line.length <= 62 ? line : `It ${past ? 'passed' : 'passes'} the Sun ${when}.`;
}

/* ---------- Which go together ---------- */

/** The great ones, the last first. */
export const GREAT = [
  'panstarrs-2026', 'lemmon', 'atlas-2025', 'tsuchinshan-atlas', 'neowise', 'mcnaught', 'hale-bopp', 'hyakutake', 'halley', 'west', 'bennett', 'ikeya-seki', 'arend', 'great-1910', 'great-1882', 'great-1861', 'donati', 'great-1843', 'great-1811',
  'great-1744', 'great-1680', 'great-1577',
];
/** Those that craft have been to, with the year. */
export const VISITED = { 'giacobini-zinner': 1985, halley: 1986, 'grigg-skjellerup': 1992, borrelly: 2001, wild: 2004, tempel: 2005, hartley: 2010, rosetta: 2014 };
/** Whose dust falls as which showers. */
export const DUST = {
  'swift-tuttle': ['perseids'],
  halley: ['etaAquariids', 'orionids'],
  'tempel-tuttle': ['leonids'],
  thatcher: ['lyrids'],
  encke: ['southernTaurids', 'northernTaurids'],
  'giacobini-zinner': ['draconids'],
  tuttle: ['ursids'],
  biela: ['andromedids'],
  iras: ['etaLyrids'],
  'grigg-skjellerup': ['piPuppids'],
};
/** And the other way around: which comet a shower is from, by its key. */
export const BEHIND = {
  ...Object.fromEntries(Object.entries(DUST).flatMap(([comet, showers]) => showers.map(key => [key, comet]))),
  juneBootids: '7p',
  capricornids: '169p',
  deltaAquariids: '2008-y12',
  phoenicids: '289p',
  julyPegasids: '1979-y1',
  etaEridanids: '1852-k1',
  aurigids: '1911-n1',
  leonisMinorids: '1739-k1',
  decemberMonocerotids: '1917-f1',
  sigmaHydrids: '2023-p1',
};
/** Those that didn’t live up to it, or didn’t live through it. */
export const FELL = ['maps', 'ison', 'lovejoy', 'kohoutek', 'biela'];
export const ODD = ['holmes', 'schwassmann-wachmann', 'bernardinelli', 'lexell', 'iras', 'siding-spring', 'pons-brooks', 'honda'];

/* ---------- What can be told of any other ---------- */

/** Searches and craft that comets are named after. */
const FINDERS = {
  SOHO: 'in pictures from SOHO, a spacecraft that has watched the Sun since 1996. Most of the comets in those pictures are found by people who look through them at home',
  STEREO: 'in pictures from STEREO, a pair of craft that watch the Sun',
  SOLWIND: 'in pictures from Solwind, a satellite that watched the Sun',
  SMM: 'in pictures from the Solar Maximum Mission, a satellite that watched the Sun',
  PANSTARRS: 'by the Pan-STARRS telescopes in Hawaii, which look for asteroids',
  LINEAR: 'by LINEAR, a search for asteroids in New Mexico',
  ATLAS: 'by ATLAS, a network of telescopes that look out for asteroids on their way to us',
  NEAT: 'by NEAT, a search for asteroids by NASA',
  LONEOS: 'by LONEOS, a search for asteroids in Arizona',
  Lemmon: 'from Mount Lemmon in Arizona, in a search for asteroids',
  Catalina: 'by the Catalina Sky Survey in Arizona, which looks for asteroids',
  Spacewatch: 'by Spacewatch, a search for asteroids in Arizona',
  NEOWISE: 'by the space telescope NEOWISE, which looked for asteroids by their warmth',
  WISE: 'by the space telescope WISE, which mapped the sky by its warmth',
  ZTF: 'by the Zwicky camera on Palomar Mountain in California, which maps the whole northern sky every few nights',
  SWAN: 'in pictures from SWAN, a camera on the SOHO spacecraft that sees hydrogen',
  ISON: 'by ISON, a network of telescopes run from Russia',
  IRAS: 'by the satellite IRAS, which mapped the sky by its warmth',
  Tsuchinshan: 'at the Purple Mountain Observatory in China, which is Tsuchinshan',
  Lulin: 'at the Lulin Observatory in Taiwan',
  'Siding Spring': 'at Siding Spring in Australia',
  'La Sagra': 'from La Sagra in Spain, in a search for asteroids',
  MASTER: 'by MASTER, a network of telescopes run from Russia',
  TESS: 'in pictures from TESS, a space telescope that looks for planets of other stars',
  Tenagra: 'at the Tenagra Observatory in Arizona',
  Skiff: null,
};
const HALVES = 'ABCDEFGHJKLMNOPQRSTUVWXY',
  MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** When it was found, from its first name: 2014 Q2 was the second one of the second half of August 2014. */
export function foundWhen(code) {
  const [, year, letter] = code.match(/^(-?\d+) ([A-Z])/) ?? [],
    n = HALVES.indexOf(letter);
  return year === undefined || n < 0 ? null : `in the ${n % 2 ? 'second' : 'first'} half of ${MONTHS[n >> 1]} ${year < 0 ? `${-year + 1} BC` : year}`;
}
/** Those that it is named after: ["Lovejoy"], ["Harrington", "Abell"]. Empty if it has no name. */
export function namesIn(name) {
  const given = name.match(/^\d+[PDI]\/(.+)$/)?.[1] ?? name.match(/\((.+)\)/)?.[1] ?? '';
  return /great|comet/i.test(given) ? [] : given.replace(/ \d+$/, '').split('-').filter(Boolean);
}
const list = names => (names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** Who found it, and when. */
function finding(c) {
  const names = namesIn(c.name),
    when = foundWhen(c.code) ?? (c.since ? `in ${c.since}` : ''),
    [first] = names,
    known = names.length === 1 && FINDERS[first],
    people = names.filter(n => !Object.hasOwn(FINDERS, n));
  if (known) return when ? `It was found ${when}, ${known}.` : `It was found ${known}.`;
  if (!names.length) return when ? `It was found ${when}, at a time when comets were not yet named after people.` : '';
  if (/^\d/.test(c.name)) return `It is named after ${list(names.map(n => (FINDERS[n] ? `${n}, a search for asteroids` : n)))}${c.since ? `, and has been followed since ${c.since}` : ''}.`;
  return people.length === names.length ? `${upper(list(names))} found it ${when}.` : `It was found ${when}, and is named after ${list(names)}.`;
}
/** How far out the planets are, in au, and the belts between them. */
const OUT = [
  [0.55, 'the path of Mercury'],
  [0.86, 'the path of Venus'],
  [1.25, 'our own path'],
  [2, 'the path of Mars'],
  [4.3, 'the asteroid belt'],
  [7.4, 'the path of Jupiter'],
  [14, 'the path of Saturn'],
  [25, 'the path of Uranus'],
  [38, 'the path of Neptune'],
];
export const reaches = au => OUT.find(([to]) => au < to)?.[1] ?? null;
export const yearsOf = c => c.path.round / 864e5 / 365.25;
/** "6.4 years", "about 420 years", "about 90,000 years". */
export const roundWords = years => (years < 100 ? `${years.toFixed(1).replace(/\.0$/, '')} years` : `about ${num(+years.toPrecision(2))} years`);

/** Groups of small ones that all came from the same comet: how close to the Sun, in au, and how tilted. */
const FAMILIES = [
  ['Kreutz', q => q < 0.012, i => i > 125 && i < 155],
  ['Meyer', q => q > 0.03 && q < 0.043, i => i > 65 && i < 80],
  ['Marsden', q => q > 0.035 && q < 0.06, i => i > 18 && i < 36],
  ['Kracht', q => q > 0.028 && q < 0.06, i => i > 7 && i <= 18],
];
export function familyOf(c) {
  const q = c.path.q / AU;
  return FAMILIES.find(([, near, tilted]) => near(q) && tilted(c.tilt))?.[0] ?? null;
}
/** Its path, in a few sentences. */
function pathWords(c) {
  const years = yearsOf(c),
    { q, e } = c.path,
    out = e < 1 ? (q * (1 + e)) / (1 - e) / AU : Infinity,
    far = reaches(out),
    wrong = c.tilt > 100 ? ' It goes around the wrong way, against the planets.' : c.tilt > 72 ? ' Its path stands nearly upright on those of the planets.' : '';
  if (years < 20) return `It takes ${roundWords(years)} for a round, and at its farthest it is ${far ? `about as far out as ${far}` : `${num(out)} times as far from the Sun as we are`}. Jupiter has pulled it onto such a small path, as it did with hundreds of others.${wrong}`;
  if (years < 200) return `It takes ${roundWords(years)} for a round. At its farthest it is ${far ? `about as far out as ${far}` : `beyond Neptune, ${num(Math.round(out))} times as far from the Sun as we are`}.${wrong}`;
  // The simplest path that fits, when there wasn't more to go by.
  if (e === 1) return `It ${c.year > new Date().getUTCFullYear() - 2 ? 'hasn’t been measured well enough yet' : 'wasn’t measured well enough'} to say how far away it came from, or whether it will be back.${wrong}`;
  if (years < 2e5) return `It takes ${roundWords(years)} for a round, so it was here only a few times since there have been people to see it.${wrong}`;
  return `It came from so far away that nobody can say when it was here before, or if it ever was. The cold edge of the solar system, where it started out, is thousands of times as far away as the Sun.${wrong}`;
}
/** What we have to say about one that has no story. */
function tellAny(c) {
  const family = c.path.q < 0.06 * AU && c.gone < Infinity ? familyOf(c) : null,
    small = c.path.q < 0.06 * AU && c.year > 1978 && c.gone < Infinity;
  return [
    finding(c),
    small
      ? `It was a small lump of ice, probably no larger than a house, and it came too close to the Sun: ${distance(Math.max(0, c.path.q - 695700))} from its surface. ${c.path.q < 0.02 * AU ? 'None of the small ones that do so come out again.' : 'It hasn’t been seen since.'}`
      : pathWords(c),
    family &&
      (family === 'Kreutz'
        ? 'It was one of the Kreutz sungrazers. Long ago a very large comet broke up, and thousands of its pieces have been seen falling into the Sun.'
        : `It belonged to the ${family} group: small pieces of one comet that broke up long ago, which come by the Sun on nearly the same path.`),
    !small && c.gone < Infinity && c.gone < Date.now() && (c.path.round < 200 * 365.25 * 864e5 ? `Nobody has seen it since ${new Date(c.gone).getUTCFullYear()}. It fell apart, or it has no ice left, and drifts around in the dark.` : 'Its heart fell apart, and it is gone.'),
  ];
}
/** The paragraphs of its page. */
export const tell = c => STORY[c.key]?.slice(1) ?? tellAny(c);

/* ---------- How it looks ---------- */

/** How bright one is, in words. The numbers are those of astronomers, where 6 is the faintest star that people see, and Venus is at -4.5. */
export const brightWords = mag =>
  mag < -7
    ? 'Brighter than anything but the Sun and the Moon'
    : mag < -4.9
      ? 'Brighter than Venus'
      : mag < -3.4
        ? 'As bright as Venus'
        : mag < -1.8
          ? 'As bright as Jupiter'
          : mag < 0.8
            ? 'As bright as the brightest stars'
            : mag < 2.8
              ? 'As bright as the stars of the Big Dipper'
              : mag < 5.6
                ? 'As bright as a faint star'
                : mag < 9.5
                  ? 'You need binoculars'
                  : mag < 13
                    ? 'You need a small telescope'
                    : mag < 17
                      ? 'You need a large telescope'
                      : 'Only observatories can see it';

/** What the tails are, for everyone who asks why there are two. */
export const TAILS = [
  'The broad one is dust. Sunlight pushes it away, and the finer a grain is, the harder it is pushed. So the dust fans out and falls behind, each grain on a path of its own.',
  'The thin blue one is gas that the Sun’s wind has caught. It points nearly straight away from the Sun, wherever the comet is going. On its way out, a comet flies tail first.',
];
export const WHAT = [
  'Lumps of ice, dust and frozen gas, most of them a few kilometers wide. Nearly all of the time they are far from the Sun, dark and frozen hard. When one comes in, its ice turns into gas and takes dust along. Then it has a cloud larger than the Earth around it, and tails that can be longer than the way from here to the Sun.',
];
export const howMany = n => `${upper(plural(n, 'comet'))}`;
