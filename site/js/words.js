// Turning numbers into plain language.
import { DAY } from './astro.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n0 = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
export const num = x => n0.format(x);
export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
const SMALL = [
  'No',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
];
export const count = (n, one, many = one + 's') => `${SMALL[n] ?? num(n)} ${n === 1 ? one : many}`;
export const distance = km =>
  km < 1e6
    ? `${num(km < 1e4 ? Math.round(km) : Math.round(km / 100) * 100)} km`
    : km < 1e9
      ? `${(km / 1e6).toFixed(km < 1e7 ? 1 : 0)} million km`
      : `${(km / 1e9).toFixed(km < 1e10 ? 2 : 1)} billion km`;
/** How long light takes: "21 minutes", "1 day 28 minutes". */
export function lasting(s) {
  if (s < 1) return 'under a second';
  if (s < 90) return plural(Math.round(s), 'second');
  const m = Math.round(s / 60);
  if (m < 90) return plural(m, 'minute');
  const h = Math.floor(m / 60);
  if (h < 24) return `${plural(h, 'hour')}${m % 60 ? ` ${plural(m % 60, 'minute')}` : ''}`;
  const d = Math.floor(h / 24);
  if (d >= 3) return plural(Math.round(m / 1440), 'day');
  return `${plural(d, 'day')}${h % 24 ? ` ${plural(h % 24, 'hour')}` : m % 60 ? ` ${plural(m % 60, 'minute')}` : ''}`;
}
export function rate(b) {
  return b <= 0
    ? null
    : b < 1000
      ? `${num(b)} bits a second`
      : b < 1e6
        ? `${num(b / 1e3)} kilobits a second`
        : `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0)} megabits a second`;
}
/** dBm to words. A radio signal from deep space is almost nothing. */
export function faint(dbm) {
  if (!Number.isFinite(dbm) || dbm > -60 || dbm < -250) return null;
  const w = 10 ** ((dbm - 30) / 10),
    e = Math.floor(-Math.log10(w) / 3 + 1e-9),
    names = [
      '',
      'a thousandth',
      'a millionth',
      'a billionth',
      'a trillionth',
      'a quadrillionth',
      'a quintillionth',
      'a sextillionth',
      'a septillionth',
    ];
  return names[e] ? `about ${names[e]} of a watt` : null;
}
export function clockIn(tz) {
  const f = o => {
    try {
      return new Intl.DateTimeFormat(undefined, { ...o, timeZone: tz || undefined });
    } catch {
      return new Intl.DateTimeFormat(undefined, o);
    }
  };
  const time = f({ hour: 'numeric', minute: '2-digit' }),
    week = f({ weekday: 'long' }),
    date = f({ weekday: 'short', month: 'short', day: 'numeric' }),
    key = f({ year: 'numeric', month: 'numeric', day: 'numeric' }),
    hour = f({ hour: 'numeric', hourCycle: 'h23' }),
    full = f({ weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
    long = f({ month: 'long', day: 'numeric', year: 'numeric' });
  const same = (a, b) => key.format(a) === key.format(b),
    h = t => parseInt(hour.format(t), 10);
  return {
    time: t => time.format(t),
    full: t => full.format(t),
    date: t => date.format(t),
    long: t => long.format(t),
    /** "tonight at 6:06 PM", "tomorrow at …", "Friday at …" */
    soon(t, now = Date.now()) {
      const day = same(t, now)
        ? h(t) >= 18
          ? 'tonight'
          : h(t) < 12 && h(now) < 12
            ? 'this morning'
            : 'today'
        : same(t, now + DAY)
          ? h(t) < 5 && h(now) >= 12
            ? 'tonight'
            : 'tomorrow'
          : same(t, now - DAY)
            ? 'yesterday'
            : Math.abs(t - now) < 6 * DAY
              ? week.format(t)
              : date.format(t);
      return `${day} at ${time.format(t)}`;
    },
    /** "Friday morning" */
    part(t, now = Date.now()) {
      const p = h(t) < 5 ? 'night' : h(t) < 12 ? 'morning' : h(t) < 18 ? 'afternoon' : 'evening',
        d = same(t, now)
          ? p === 'evening' || p === 'night'
            ? 'tonight'
            : `this ${p}`
          : same(t, now + DAY)
            ? `tomorrow ${p}`
            : same(t, now - DAY)
              ? `yesterday ${p}`
              : `${week.format(t)} ${p}`;
      return d;
    },
    day(t, now = Date.now()) {
      return same(t, now)
        ? 'today'
        : same(t, now - DAY)
          ? 'yesterday'
          : Math.abs(t - now) < 6 * DAY
            ? `on ${week.format(t)}`
            : `on ${date.format(t)}`;
    },
  };
}
export const compassWord = az =>
  ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][
    Math.round(az / 45) % 8
  ];
/** Finish a sentence, unless it already ends in "p.m." */
export const stop = text => (text.endsWith('.') ? text : text + '.');
export const upper = text => text[0].toUpperCase() + text.slice(1);
/** "high in the south", "a third of the way up, in the west" */
export function placeInSky({ az, el }) {
  const height = heightWord(el);
  if (height === 'almost overhead') return height;
  return `${height}${height.startsWith('a third') ? ',' : ''} in the ${compassWord(az)}`;
}
export const heightWord = el =>
  el > 72
    ? 'almost overhead'
    : el > 52
      ? 'high'
      : el > 38
        ? 'halfway up'
        : el > 24
          ? 'a third of the way up'
          : 'low';

const LOOKING = {
  Galaxy: 'a galaxy',
  'Clusters of Galaxies': 'a cluster of galaxies',
  Star: 'a star',
  'Stellar Cluster': 'a star cluster',
  ISM: 'a cloud of gas and dust',
  'Extrasolar Planetary System': 'a planet around another star',
  Calibration: 'a calibration spot',
  Unidentified: 'something nobody has identified yet',
};
const BETTER = [
  [/exoplanet/i, 'a planet around another star'],
  [/brown dwarf/i, 'a brown dwarf, a star that never lit'],
  [/quasar/i, 'a quasar'],
  [/supernova/i, 'an exploded star'],
  [/debris disk/i, 'a disk of dust around a star'],
  [/protostar|young stell/i, 'a star being born'],
  [/planetary nebula/i, 'a dying star’s shell'],
  [/spiral gal/i, 'a spiral galaxy'],
  [/elliptical gal/i, 'an elliptical galaxy'],
  [/dwarf gal/i, 'a dwarf galaxy'],
  [/irregular gal/i, 'an irregular galaxy'],
  [/active galactic/i, 'a galaxy with a feeding black hole'],
  [/cluster/i, null],
];
export const subject = v => {
  if (/comet/i.test(v.keywords ?? '')) return 'a comet';
  if (v.category === 'Solar System') return 'a small world circling the Sun';
  if (v.category !== 'Calibration') for (const [re, w] of BETTER) if (w && re.test(v.keywords ?? '')) return w;
  return LOOKING[v.category] ?? 'a spot of sky';
};
export const bodyIn = target => {
  const t = target.toLowerCase();
  return (
    ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].find(p => t.includes(p)) ??
    {
      ganymede: 'jupiter',
      europa: 'jupiter',
      io: 'jupiter',
      callisto: 'jupiter',
      titan: 'saturn',
      enceladus: 'saturn',
      triton: 'neptune',
      charon: 'pluto',
    }[t.match(/ganymede|europa|callisto|titan|enceladus|triton|charon|\bio\b/)?.[0]]
  );
};
const CATALOGS = new Set([
  'SDSS',
  'DESI',
  'WISE',
  'ULAS',
  'MACS',
  'MACSJ',
  'SMDG',
  'NIRCAM',
  'MIRI',
  'CEERS',
  'JADES',
]);
/** Observers name their targets for computers: "HYDRA-II", "HD118203", "NGC_4068". Make those readable. */
export const tidyTarget = t =>
  t
    .replace(/[-_](OFFSET|BKG|BACKGROUND|SKY|OFF|IFP?).*$/i, '')
    .replace(/_+/g, ' ')
    .replace(/^([A-Z]{1,4})-?(\d)/, '$1 $2')
    .replace(/(?<![A-Z0-9])[A-Z]{4,}(?![A-Z0-9])/g, word =>
      CATALOGS.has(word) ? word : word[0] + word.slice(1).toLowerCase(),
    )
    .trim();
export const OWNER = {
  US: 'United States',
  PRC: 'China',
  CIS: 'Russia',
  UK: 'United Kingdom',
  JPN: 'Japan',
  IND: 'India',
  FR: 'France',
  GER: 'Germany',
  CA: 'Canada',
  IT: 'Italy',
  ESA: 'European Space Agency',
  ISS: 'International',
  SES: 'SES',
  ITSO: 'Intelsat',
  EUTE: 'Eutelsat',
  SKOR: 'South Korea',
  AUS: 'Australia',
  BRAZ: 'Brazil',
  SPN: 'Spain',
  UAE: 'United Arab Emirates',
  TURK: 'Turkey',
  FIN: 'Finland',
  ARGN: 'Argentina',
  NETH: 'Netherlands',
  GLOB: 'Globalstar',
  ORB: 'Orbcomm',
  EUME: 'EUMETSAT',
  ISRA: 'Israel',
  INDO: 'Indonesia',
  NZ: 'New Zealand',
  NOR: 'Norway',
  SING: 'Singapore',
  TWN: 'Taiwan',
  LUXE: 'Luxembourg',
  AC: 'AsiaSat',
};
export const titleCase = s =>
  s
    .toLowerCase()
    .replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase())
    .replace(
      /\b(Iss|Noaa|Goes|Usa|Gps|Sbas|Jcsat|Ses|Nvs|Irnss|Css|Hst|Xmm|Tess|Cxo|Aqua|Bd|Prn|Ii|Iii|Iv|Vi|Vii|Viii|Bii|Biif|Biii)\b/g,
      m => m.toUpperCase(),
    );
