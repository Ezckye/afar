// Every planet of another star that we know, from NASA's Exoplanet Archive. A few new ones are added most weeks.
import { get, save } from '../lib.mjs';
import { parseCSV } from '../../site/js/orbits.js';

/** The archive's own table with one line for each planet, put together from the best measurements of it. */
const TAP = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync',
  COLUMNS =
    'pl_name,hostname,pl_letter,sy_snum,cb_flag,tran_flag,pl_controv_flag,discoverymethod,disc_year,disc_facility,pl_orbper,pl_orbpererr1,pl_orbsmax,pl_rade,pl_rade_reflink,pl_bmasse,pl_bmassprov,pl_orbeccen,pl_orbincl,pl_orblper,pl_tranmid,pl_tranmiderr1,pl_orbtper,pl_eqt,pl_insol,pl_nobs_jwst_tran,pl_nobs_jwst_e,pl_nobs_jwst_pc,st_spectype,st_teff,st_rad,st_mass,st_lum,sy_dist,sy_vmag,hip_name,ra,dec,pl_radelim,pl_bmasselim,pl_orbeccenlim,pl_orbincllim,pl_orblperlim,pl_eqtlim',
  LY = 3.26156, // light-years in a parsec
  /** Moments are kept in days since this one, which was in October 1995. */
  SINCE = 2450000;

/** A number with so many digits that count, or null if the archive has none. */
const sharp = (text, digits) => (text === '' || text === undefined || !Number.isFinite(+text) ? null : +(+text).toPrecision(digits));
const moment = text => (+text > SINCE - 2e4 ? +(+text - SINCE).toFixed(4) : null);
/** Some numbers only say that it is no more than that (1) or no less (-1). */
const atMost = lim => +lim > 0,
  measured = (r, name, digits) => (+r[name + 'lim'] ? null : sharp(r[name], digits));

/**
 * From the archive's table to a list of stars, nearest first, each with its planets from the inside out. See exo.js for what the numbers
 * mean. What is missing at the end of a line is left out. For some planets the table only has the most that they could weigh. `least` maps the
 * names of planets to the least that they must, which says far more.
 */
export function pack(rows, least = new Map()) {
  const methods = [],
    finders = [],
    numberOf = (list, text) => (text ? (list.includes(text) ? list.indexOf(text) : list.push(text) - 1) : null),
    trim = line => line.slice(0, line.findLastIndex(v => v !== null && v !== 0) + 1),
    stars = new Map();
  for (const r of rows) {
    if (!r.pl_name || !r.hostname) continue;
    if (!stars.has(r.hostname))
      stars.set(r.hostname, {
        far: sharp(r.sy_dist * LY || '', 5),
        line: [
          r.hostname,
          sharp(r.ra, 8),
          sharp(r.dec, 8),
          sharp(r.sy_dist * LY || '', 5),
          sharp(r.st_teff, 4),
          sharp(r.st_rad, 3),
          sharp(r.st_mass, 3),
          r.st_lum === '' ? null : sharp(10 ** r.st_lum, 3),
          r.st_spectype || null,
          sharp(r.sy_vmag, 4),
          +r.hip_name?.match(/^HIP (\d+)/)?.[1] || null,
          +r.sy_snum || 1,
        ],
        planets: [],
      });
    const open = atMost(r.pl_bmasselim), // nobody has weighed it
      weight = open ? (least.get(r.pl_name) ?? null) : r.pl_bmasse,
      flags =
        (+r.tran_flag ? 1 : 0) | // it crosses its star, as seen from here
        (+r.cb_flag ? 2 : 0) | // it goes around two suns
        (+r.pl_controv_flag ? 4 : 0) | // not everyone believes in it
        (/CALCULATED/.test(r.pl_rade_reflink) || +r.pl_radelim ? 8 : 0) | // its size is worked out from its mass
        (/^M-R/.test(r.pl_bmassprov) ? 16 : 0) | // its mass is worked out from its size
        (/^Msini$/i.test(r.pl_bmassprov) || +r.pl_bmasselim ? 32 : 0), // it has at least this mass
      own = r.pl_name === `${r.hostname} ${r.pl_letter}` ? r.pl_letter : `=${r.pl_name}`,
      looks = +r.pl_nobs_jwst_tran + +r.pl_nobs_jwst_e + +r.pl_nobs_jwst_pc;
    stars.get(r.hostname).planets.push(
      trim([
        own,
        +r.disc_year,
        numberOf(methods, r.discoverymethod),
        numberOf(finders, r.disc_facility),
        flags,
        sharp(r.pl_orbper, 10),
        sharp(r.pl_orbsmax, 4),
        atMost(r.pl_radelim) ? null : sharp(r.pl_rade, 3),
        sharp(weight ?? '', 3),
        measured(r, 'pl_orbeccen', 3),
        measured(r, 'pl_orbincl', 4),
        measured(r, 'pl_orblper', 4),
        moment(r.pl_tranmid),
        sharp(r.pl_tranmiderr1, 2),
        sharp(r.pl_orbpererr1, 2),
        moment(r.pl_orbtper),
        measured(r, 'pl_eqt', 4),
        sharp(r.pl_insol, 4),
        looks || null,
      ]),
    );
  }
  const inside = p => p[6] ?? (p[5] ? (p[5] / 365.25) ** (2 / 3) : 1e9),
    list = [...stars.values()].sort((a, b) => (a.far ?? 1e9) - (b.far ?? 1e9) || (a.line[0] < b.line[0] ? -1 : 1));
  return { methods, finders, stars: list.map(({ line, planets }) => [...line, planets.sort((a, b) => inside(a) - inside(b))]) };
}

const ask = query => get(`${TAP}?${new URLSearchParams({ query, format: 'csv' })}`, { maxAge: 5, timeout: 150e3, tries: 3 }).then(csv => [parseCSV(csv.endsWith('\n') ? csv : csv + '\n'), csv]);
/** What every paper about them says that planets weigh at least: the middle one of those numbers for each. */
async function leastWeights() {
  const [rows] = await ask('select pl_name,pl_msinie from ps where pl_msinie is not null and pl_msinielim = 0'),
    all = new Map();
  for (const { pl_name: name, pl_msinie: weight } of rows) if (+weight > 0) all.set(name, [...(all.get(name) ?? []), +weight]);
  return new Map([...all].map(([name, list]) => [name, list.sort((a, b) => a - b)[list.length >> 1]]));
}

export async function exoplanets() {
  const [rows, csv] = await ask(`select ${COLUMNS} from pscomppars`),
    least = await leastWeights().catch(e => (console.warn('exoplanets: least weights:', e.message.slice(0, 200)), new Map())),
    list = pack(rows, least),
    planets = list.stars.reduce((n, s) => n + s.at(-1).length, 0);
  if (planets < 6000) throw new Error(`only ${planets} planets: ${csv.slice(0, 200)}`);
  await save('exoplanets.json', { from: 'NASA Exoplanet Archive', at: new Date().toISOString(), ...list });
  return { planets, stars: list.stars.length, newest: list.stars.flatMap(s => s.at(-1)).reduce((y, p) => Math.max(y, p[1]), 0), weights: least.size };
}
