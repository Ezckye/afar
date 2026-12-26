// Turning numbers into plain language.
import { DAY } from './astro.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/** Letters that nobody sees, or that turn the rest of a line around. Joiners stay, because some scripts can't do without them. */
export const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u180e\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff9-\ufffb]/g;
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
      : km < 1e12
        ? `${(km / 1e9).toFixed(km < 1e10 ? 2 : 1)} billion km`
        : `${(km / 1e12).toFixed(2)} trillion km`;
/** How large something is, from a few meters to a thousand kilometers: "540 m", "8.7 km", "940 km". */
export const sizeIn = km => (km < 0.9995 ? `${Number((km * 1000).toPrecision(2))} m` : km < 9.95 ? `${Number(km.toFixed(1))} km` : `${num(Math.round(km))} km`);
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
  if (h % 24 === 0) return `${plural(d, 'day')}${m % 60 ? ` ${plural(m % 60, 'minute')}` : ''}`;
  const near = Math.round(m / 60);
  return `${plural(Math.floor(near / 24), 'day')}${near % 24 ? ` ${plural(near % 24, 'hour')}` : ''}`;
}
/** How far something is whose light takes so many seconds: "1.3 light-seconds", "43 light-minutes", "one light-day". */
export function lightAway(s) {
  if (s < 90) return `${s.toFixed(1)} light-seconds`;
  if (s < 7200) return `${Math.round(s / 60)} light-minutes`;
  const hours = Math.round(s / 3600);
  if (hours < 24) return `${hours} light-hours`;
  return hours === 24 ? 'one light-day' : `${(s / 86400).toFixed(1)} light-days`;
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
    year = f({ year: 'numeric' }),
    dateThen = f({ month: 'short', day: 'numeric', year: 'numeric' }),
    key = f({ year: 'numeric', month: 'numeric', day: 'numeric' }),
    hour = f({ hour: 'numeric', hourCycle: 'h23' }),
    full = f({ weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
    fullThen = f({ month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }),
    long = f({ month: 'long', day: 'numeric', year: 'numeric' }),
    short = f({ month: 'short', day: 'numeric' }),
    month = f({ month: 'long', year: 'numeric' }),
    second = f({ hour: 'numeric', minute: '2-digit', second: '2-digit' }),
    split = f({ month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 });
  const same = (a, b) => key.format(a) === key.format(b),
    distant = t => Math.abs(t - Date.now()) > 60 * DAY && year.format(t) !== year.format(Date.now()), // then the year matters
    dated = t => (distant(t) ? dateThen : date).format(t),
    h = t => parseInt(hour.format(t), 10);
  return {
    time: t => time.format(t),
    /** 0 to 23 */
    hour: h,
    full: t => (distant(t) ? fullThen : full).format(t),
    date: dated,
    long: t => long.format(t),
    /** "Dec 4" */
    short: t => short.format(t),
    month: t => month.format(t),
    /** "5:50:45 PM", and with the day and thousandths of a second */
    exact: t => second.format(t),
    finest: t => split.format(t),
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
              : dated(t);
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
    /** "12 minutes ago", "3 hours ago", "yesterday", "on Friday" */
    ago(t, now = Date.now()) {
      const minutes = Math.round((now - t) / 6e4);
      return minutes < 2 ? 'just now' : minutes < 60 ? `${minutes} minutes ago` : minutes < 1410 ? `${plural(Math.round(minutes / 60), 'hour')} ago` : this.day(t, now);
    },
    day(t, now = Date.now()) {
      return same(t, now)
        ? 'today'
        : same(t, now - DAY)
          ? 'yesterday'
          : Math.abs(t - now) < 6 * DAY
            ? `on ${week.format(t)}`
            : `on ${dated(t)}`;
    },
  };
}
export const compassWord = az =>
  ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][
    Math.round(az / 45) % 8
  ];
/** "1st", "22nd", "113th" */
export const ordinal = n => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
/** Finish a sentence, unless it already ends in "p.m." */
export const stop = text => (text.endsWith('.') ? text : text + '.');
export const upper = text => text.slice(0, 1).toUpperCase() + text.slice(1);
/** Names like "Yaogan 50-05" stay in one piece at the end of a line. */
export const whole = name => name.replace(/-/g, '\u2060-\u2060');
/** A craft and its number stay together at the end of a row: Voyager 1, Apollo 11. */
export const unbroken = text => text.replace(/\b(Voyager|Pioneer|Mariner|Apollo|Artemis|Falcon) (?=\d)/g, '$1\u00a0');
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
    .replace(/(^|[^A-Z0-9])([A-Z]{4,})(?![A-Z0-9])/g, (_, before, word) =>
      before + (CATALOGS.has(word) ? word : word[0] + word.slice(1).toLowerCase()),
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
  O3B: 'O3b',
  IM: 'Inmarsat',
  AB: 'Arabsat',
  ABS: 'ABS',
  NICO: 'New ICO',
  RASC: 'RascomStar',
  ROC: 'Taiwan',
  GREC: 'Greece',
  SAUD: 'Saudi Arabia',
  POL: 'Poland',
  POR: 'Portugal',
  IRAN: 'Iran',
  IRAQ: 'Iraq',
  EGYP: 'Egypt',
  BEL: 'Belgium',
  SWTZ: 'Switzerland',
  MALA: 'Malaysia',
  PAKI: 'Pakistan',
  RWA: 'Rwanda',
  THAI: 'Thailand',
  ALG: 'Algeria',
  KAZ: 'Kazakhstan',
  DEN: 'Denmark',
  BUL: 'Bulgaria',
  VTNM: 'Vietnam',
  MEX: 'Mexico',
  AZER: 'Azerbaijan',
  BELA: 'Belarus',
  MA: 'Morocco',
  HUN: 'Hungary',
  NIG: 'Nigeria',
  CHLE: 'Chile',
  ASRA: 'Austria',
  SWED: 'Sweden',
  CZCH: 'Czechia',
  VENZ: 'Venezuela',
  ECU: 'Ecuador',
  SAFR: 'South Africa',
  UKR: 'Ukraine',
  RP: 'Philippines',
  SVN: 'Slovenia',
  LTU: 'Lithuania',
  KWT: 'Kuwait',
  SVK: 'Slovakia',
  BOL: 'Bolivia',
  LAOS: 'Laos',
  PERU: 'Peru',
  BGD: 'Bangladesh',
  JOR: 'Jordan',
  ETH: 'Ethiopia',
  ANG: 'Angola',
  HRV: 'Croatia',
  BWA: 'Botswana',
  SLB: 'Solomon Islands',
  MNE: 'Montenegro',
  ROM: 'Romania',
  BHR: 'Bahrain',
  NKOR: 'North Korea',
  CHBZ: 'China and Brazil',
  STCT: 'Singapore and Taiwan',
  FRIT: 'France and Italy',
  TMMC: 'Turkmenistan and Monaco',
  GRSA: 'Greece and Saudi Arabia',
};
/** The satellite list is all capitals. These names have a spelling of their own. */
const OWN = {
  APRIZESAT: 'AprizeSat',
  ASIASAT: 'AsiaSat',
  BLACKCAT: 'BlackCAT',
  BLACKSKY: 'BlackSky',
  BLUEBIRD: 'BlueBird',
  CANX: 'CanX',
  CENTISPACE: 'CentiSpace',
  CHINASAT: 'ChinaSat',
  CRYOSAT: 'CryoSat',
  CUBESAT: 'CubeSat',
  DUBAISAT: 'DubaiSat',
  EARTHCARE: 'EarthCARE',
  ECHOSTAR: 'EchoStar',
  ENMAP: 'EnMAP',
  EXACTVIEW: 'exactView',
  FALCONSAT: 'FalconSat',
  FOSSASAT: 'FossaSat',
  GEOEYE: 'GeoEye',
  GHGSAT: 'GHGSat',
  HYSIS: 'HySIS',
  ICESAT: 'ICESat',
  IOT: 'IoT',
  KHALIFASAT: 'KhalifaSat',
  METOP: 'MetOp',
  MICROCARB: 'MicroCarb',
  NEOSSAT: 'NEOSSat',
  NORSAT: 'NorSat',
  NOVASAR: 'NovaSAR',
  NUSAT: 'NuSat',
  NUSTAR: 'NuSTAR',
  ONEWEB: 'OneWeb',
  SKYMED: 'SkyMed',
  SKYSAT: 'SkySat',
  SPACEMOBILE: 'SpaceMobile',
  SPHEREX: 'SPHEREx',
  STPSAT: 'STPSat',
  SWISSCUBE: 'SwissCube',
  TANDEM: 'TanDEM',
  TECHDEMOSAT: 'TechDemoSat',
  TELEOS: 'TeLEOS',
  TERRASAR: 'TerraSAR',
  VIASAT: 'ViaSat',
  WORLDVIEW: 'WorldView',
  XPOSAT: 'XPoSat',
};
/** Initials of four letters or more, which would pass for a word. */
const INITIALS = new Set(
  `
  AEHF AEPEX AISAT ALOS ALSAT ASBM ASNARO ASTROSAT BEESAT BIII BIIF BIIR BIIRM BRITE BSAT CASSIOPE CBERS
  CFOSAT CHEOPS CINEMA COSMO CSES CYGFM CYGNSS DAMPE DIRECTV EDRS ESEO EZIE FORMOSAT FORTE GCOM GEMS GLAST
  GLONASS GOES GOMX GOSAT GRACE GRUS GSAT HEAD ICEYE IGSO IMAGE INDEX INSAT IPOS IRIS IRNSS IXPE JCSAT JPSS
  KAZEOSAT KOMPSAT LAGEOS LARES LDPE LISA MATS MISR MOST MUOS NAOS NEMO NISAR NOAA OMNI OOTB ORBCOMM PACE
  PEXT PIESAT POEM PREFIRE PRISMA PROX PUNCH QUBE RADARSAT RAFS RISAT SAOCOM SARAL SBIRS SCATSAT SMAP SMEX
  SMILE SMOS SNAP SOAP SORCE SPARCS SPIP STSAT SVOM SWAS SWOT THEMIS THEOS TIMED TRACERS TRISAT TSAT TUBSAT
  UMKA UNNE UTMN UVSQ VDES VIII WFOV WNISAT XRISM
  `
    .trim()
    .split(/\s+/),
);
/** Words of three letters or fewer, which would pass for initials. */
const SHORT = new Set(
  `
  AL AN BEA BEE BOX CAL DAN ES EYE FOX GEN JAM JAY JEN KOH LAB LIA LUR NET ONE OUT PAZ PHI PUP RAY SAL SAT SKY SUE
  TEN THE TOM TUG VON XIN YAH
  `
    .trim()
    .split(/\s+/),
);
const properly = (word, at, name) => {
  if (OWN[word]) return OWN[word];
  const before = name[at - 1] ?? '',
    small = word.length < 4;
  if (before === "'" || (at && /^(OF|THE)$/.test(word))) return word.toLowerCase(); // Es'hail 1, Out of the Box
  if (word === 'NO' && name[at + 2] === '.') return 'No';
  const initials =
    !/[AEIOUY]/.test(word) ||
    (small ? !SHORT.has(word) || /\d/.test(before) : INITIALS.has(word)); // 2023-085AD
  return initials ? word : word[0] + word.slice(1).toLowerCase();
};
/** "COSMOS 2433 [GLONASS-M]" to "Cosmos 2433 (GLONASS-M)". */
export const satelliteName = s =>
  s
    .toUpperCase()
    .replace(/\[(.*?)\]/g, '($1)')
    .replace(/\s+/g, ' ')
    .replace(/[A-Z]+/g, properly);
/** Any length of time in a few letters: "3.2 ms", "28 s", "99 min", "12 hours", "104 days". */
export function brief(seconds) {
  const [much, unit] = [
    [seconds * 1e9, 'ns', 1e3],
    [seconds * 1e6, 'µs', 1e3],
    [seconds * 1e3, 'ms', 1e3],
    [seconds, 's', 100],
    [seconds / 60, 'min', 100],
    [seconds / 3600, 'hours', 48],
    [seconds / 86400, 'days', 1e4],
  ].find(([v, , most]) => v < most) ?? [seconds / 31557600, 'years'];
  return `${much < 9.95 ? much.toFixed(much < 0.0995 ? 2 : 1) : Math.round(much)} ${unit}`;
}
