// How far, how long ago, how bright: numbers about the sky in words.
import { num } from '../words.js';

/** Two figures are as many as we can be sure of. */
export const roughly = x =>
  x < 1 ? `${+x.toPrecision(1)}` : x < 10 ? `${+x.toPrecision(2)}` : num(+x.toPrecision(2));

/** "8.6 light-years", "About 860 light-years", "About 2.5 million light-years". */
export function lightYears(ly) {
  if (ly < 20) return `${ly.toFixed(1)} light-years`;
  if (ly < 100) return `${num(ly)} light-years`;
  if (ly < 1e6) return `About ${num(+ly.toPrecision(2))} light-years`;
  return `About ${ly < 1e9 ? `${roughly(ly / 1e6)} million` : `${roughly(ly / 1e9)} billion`} light-years`;
}

/** Something from every year, for the nearest stars. Their light is as old as we are. */
const YEARS = `
1944 of the D-Day landings
1945 the Second World War ended
1946 the first photo of Earth was taken from space
1947 an airplane first flew faster than sound
1948 the great telescope on Palomar Mountain opened
1949 George Orwell’s 1984 came out
1950 the first rocket left Cape Canaveral
1951 a nuclear reactor first made electricity
1952 Elizabeth II became queen
1953 Everest was first climbed
1954 the first silicon solar cell was shown
1955 Disneyland opened
1956 the first telephone cable crossed the Atlantic
1957 Sputnik became the first satellite
1958 NASA was founded
1959 we first saw the far side of the Moon
1960 the first laser was switched on
1961 the first person flew in space
1962 television first crossed the ocean by satellite
1963 the first woman flew in space
1964 the Beatles came to America
1965 of the first spacewalk
1966 a craft first landed softly on the Moon
1967 the first pulsar was found
1968 people first flew around the Moon
1969 people first walked on the Moon
1970 of Apollo 13
1971 the first space station was launched
1972 of the last Apollo landing
1973 the first call was made on a mobile phone
1974 a message was sent to the stars from Arecibo
1975 an American and a Soviet craft met in orbit
1976 the Vikings landed on Mars
1977 the Voyagers were launched
1978 the first GPS satellite was launched
1979 the Voyagers reached Jupiter
1980 Voyager 1 passed Saturn
1981 the Space Shuttle first flew
1982 the first CDs went on sale
1983 Pioneer 10 crossed the orbit of Neptune
1984 an astronaut first floated free with a jet pack
1985 the wreck of the Titanic was found
1986 Halley’s comet last came by
1987 a star was seen to explode in the galaxy next door
1988 the first glass-fiber cable crossed the Atlantic
1989 the Berlin Wall fell
1990 the Hubble telescope was launched
1991 the World Wide Web opened
1992 the first planets of another star were found
1993 Hubble’s blurry sight was repaired
1994 a comet crashed into Jupiter
1995 a planet was first found around a star like the Sun
1996 Dolly the sheep was born
1997 the first rover drove on Mars
1998 the Space Station was begun
1999 a total eclipse crossed Europe
2000 people moved into the Space Station
2001 Wikipedia began
2002 euro coins came into use
2003 the human genome was read to the end
2004 Spirit and Opportunity landed on Mars
2005 a probe landed on Titan
2006 Pluto stopped being counted as a planet
2007 the first iPhone came out
2008 the Large Hadron Collider was switched on
2009 the Kepler telescope was launched
2010 a craft first brought back dust from an asteroid
2011 the Space Shuttle flew for the last time
2012 the Curiosity rover landed on Mars
2013 a meteor burst over Chelyabinsk
2014 a probe first landed on a comet
2015 New Horizons passed Pluto
2016 gravitational waves were first announced
2017 the first visitor from another star was seen
2018 the Parker probe set off for the Sun
2019 of the first picture of a black hole
2020 the pandemic began
2021 the Webb telescope was launched
2022 a craft knocked an asteroid off course
2023 India landed near the Moon’s south pole
2024 a total eclipse crossed North America
`;
/** What a year is remembered for, to follow "the year": "Voyager 1 passed Saturn". Undefined before 1944 and after 2024. */
export const thatYear = year => YEARS.match(new RegExp(`^${year} (.+)$`, 'm'))?.[1];

/** Things that happened, to give older light a face. Years; negative ones are BC. */
const HISTORY = [
  [-9500, 'soon after the last ice age'],
  [-3200, 'when writing was new'],
  [-2560, 'when the Great Pyramid of Egypt was being built'],
  [-1200, 'when the Trojan War is said to have been fought'],
  [-750, 'when Rome was a village'],
  [-440, 'when Athens was building the Parthenon'],
  [-210, 'when the Great Wall of China was begun'],
  [-10, 'when Augustus ruled Rome'],
  [100, 'when the Roman Empire was near its largest'],
  [476, 'when Rome fell'],
  [800, 'when Charlemagne ruled much of Europe'],
  [1000, 'when Vikings reached America'],
  [1215, 'in the time of Genghis Khan'],
  [1350, 'in the time of the Black Death'],
  [1440, 'when Gutenberg was building his printing press'],
  [1492, 'when Columbus sailed'],
  [1512, 'when Michelangelo was painting the Sistine Chapel'],
  [1600, 'when Shakespeare was writing Hamlet'],
  [1610, 'when Galileo first turned a telescope to the sky'],
  [1642, 'when Newton was born'],
  [1687, 'when Newton explained gravity'],
  [1720, 'when Bach was composing'],
  [1776, 'at the time of the American Revolution'],
  [1804, 'when Beethoven was writing symphonies'],
  [1825, 'when the first railways opened'],
  [1840, 'when the first photographs were being taken'],
  [1859, 'when Darwin wrote On the Origin of Species'],
  [1876, 'when the telephone was invented'],
  [1889, 'when the Eiffel Tower opened'],
  [1903, 'when the Wright brothers first flew'],
  [1915, 'when Einstein finished his theory of gravity'],
  [1927, 'when the first talking films came out'],
  [1941, 'during the Second World War'],
];
/** And long before that. Years ago, up to and including the number. */
const BEFORE = [
  [28000, 'during the last ice age'],
  [45000, 'when mammoths and Neanderthals were still around'],
  [110000, 'when people were first leaving Africa'],
  [350000, 'when our species was young'],
  [1.1e6, 'when our ancestors were learning to use fire'],
  [3.4e6, 'when the first people made stone tools'],
  [8e6, 'about when our ancestors and the chimpanzees’ parted ways'],
  [21e6, 'when apes were spreading'],
  [36e6, 'when grass was new to the plains'],
  [51e6, 'when the ancestors of whales took to the sea'],
  [63e6, 'soon after the dinosaurs died out'],
  [82e6, 'when Tyrannosaurus and its cousins lived'],
  [135e6, 'when the first flowers bloomed'],
  [200e6, 'when dinosaurs ruled'],
  [245e6, 'when the first dinosaurs lived'],
  [300e6, 'before there were dinosaurs'],
  [365e6, 'when the forests that became our coal were growing'],
  [420e6, 'when the first animals crawled onto land'],
  [545e6, 'when nearly all life was still in the sea'],
  [1.2e9, 'before there were animals'],
  [4e9, 'when all life on Earth was single cells'],
  [4.6e9, 'when the Earth was young'],
  [14e9, 'before there was a Sun or an Earth'],
];

const near = (value, step) => Math.round(value / step) * step;
/** What year it is, with the days so far as a fraction. */
export const thisMoment = (date = new Date()) => {
  const year = date.getUTCFullYear(),
    first = Date.UTC(year, 0, 1);
  return year + (date - first) / (Date.UTC(year + 1, 0, 1) - first);
};
/** When the light we see now set out: "In 1990, the year …", "Around 1160", "About 25,000 years ago". */
export function lightLeft(ly, now = thisMoment()) {
  if (ly > 12000) {
    const [, then] = BEFORE.find(b => ly <= b[0]) ?? [];
    const ago = ly < 1e6 ? num(+ly.toPrecision(2)) : lightYears(ly).slice(6).replace(' light-years', '');
    return `About ${ago} years ago${then ? `, ${then}` : ''}`;
  }
  const left = now - ly;
  if (ly < 80) {
    const year = Math.floor(left),
      then = thatYear(year);
    return `In ${year}${then ? `, the year ${then}` : ''}`;
  }
  const bc = +Math.abs(left).toPrecision(2),
    when = left < 0 ? `Around ${bc < 1e4 ? bc : num(bc)} BC` : `Around ${near(left, ly < 300 ? 5 : ly < 900 ? 10 : 50)}`;
  // Distances are known to a percent or two at best, so only something that happened that close to the date will do.
  const [off, what] = HISTORY.map(h => [Math.abs(h[0] - left), h[1]]).reduce((a, b) => (b[0] < a[0] ? b : a));
  return off <= ly * 0.02 ? `${when}, ${what}` : when;
}

const TIMES = ['', '', 'Twice', 'Three times', 'Four times', 'Five times', 'Six times', 'Seven times', 'Eight times', 'Nine times', 'Ten times'];
/** How big something looks, next to the Moon, which is half a degree or 31 arcminutes wide. */
export function besideMoon(arcminutes) {
  const moons = arcminutes / 31;
  if (moons > 10) return `${num(+moons.toPrecision(2))} times as wide as the Moon`;
  if (moons >= 1.75) return `${TIMES[Math.round(moons)]} as wide as the Moon`;
  if (moons >= 1.25) return 'One and a half times as wide as the Moon';
  if (moons >= 0.8) return 'About as wide as the Moon';
  if (moons >= 0.4) return 'About half as wide as the Moon';
  if (moons >= 0.28) return 'A third as wide as the Moon';
  if (moons >= 0.18) return 'A quarter as wide as the Moon';
  return `A ${ordinal(1 / moons)} as wide as the Moon`;
}
const ordinal = x =>
  x < 7.5 ? 'sixth' : x < 9 ? 'eighth' : x < 15 ? 'tenth' : x < 25 ? 'twentieth' : x < 40 ? 'thirtieth' : x < 75 ? 'fiftieth' : 'hundredth';
