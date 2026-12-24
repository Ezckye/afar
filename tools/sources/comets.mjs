// Every comet whose path is known. The list and the paths are from JPL. How bright the ones of these years are, and the latest paths of those that
// come back, are from the Minor Planet Center. Those with a story also get the exact paths of their great visits, from JPL's Horizons service.
import { get, lastCopy, save } from '../lib.mjs';
import { fromJulian, pathAt } from '../horizons.mjs';
import { DAY } from '../../site/js/astro.js';
import { codeOf } from '../../site/js/comets.js';

const LIST = 'https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=full_name,epoch,q,e,i,w,om,tp,first_obs,last_obs,M1,K1&full-prec=1&sb-kind=c',
  /** The same list twice. While one of the files is being made again, it can be empty. */
  BRIGHT = [
    ['https://www.minorplanetcenter.net/Extended_Files/cometels.json.gz', { as: 'json', maxAge: 20, tries: 2 }, readBright],
    ['https://www.minorplanetcenter.net/iau/MPCORB/CometEls.txt', { maxAge: 20 }, readLines],
  ];

/**
 * Comets with a story, by the name they have in the address of their page. `at` are the visits that we show, as days on which they were about
 * closest to the Sun, in today's calendar: the first is the one to open with. `m` is how bright they are one au from the Sun and from us, and `n`
 * how fast they wake up on their way in, chosen so that they come out as bright as people saw them. `look` is how strong their two tails are,
 * how many days the dust keeps shining, and how much it falls into streaks. Several names in `des` are tried one after the other.
 */
const GREAT = {
  halley: { des: '1P', at: ['1986-02-09', '1910-04-20', '2061-07-28', '1835-11-16', '1759-03-13', '1066-03-27', '0837-03-04'], m: 3.2, n: 3.2, look: { dust: 0.7, gas: 1, span: 100 } },
  'hale-bopp': { des: 'C/1995 O1', at: ['1997-04-01'], m: -1.1, n: 3, look: { dust: 1, gas: 1, span: 120 } },
  hyakutake: { des: 'C/1996 B2', at: ['1996-05-01'], m: 5, n: 3.6, look: { dust: 0.3, gas: 1.4, span: 60 } },
  mcnaught: { des: 'C/2006 P1', at: ['2007-01-12'], m: 4.4, n: 4, look: { dust: 1.3, gas: 0.4, span: 30, rays: 0.9 } },
  neowise: { des: 'C/2020 F3', at: ['2020-07-03'], m: 5.9, n: 4, look: { dust: 1, gas: 1, span: 50, rays: 0.5 } },
  'tsuchinshan-atlas': { des: 'C/2023 A3', at: ['2024-09-27'], m: 5.3, n: 3.2, look: { dust: 1, gas: 0.5, span: 80 } },
  west: { des: ['C/1975 V1-A', 'C/1975 V1'], at: ['1976-02-25'], m: 4.6, n: 3.6, look: { dust: 1.2, gas: 0.6, span: 40, rays: 0.7 } },
  'ikeya-seki': { des: ['C/1965 S1-A', 'C/1965 S1'], at: ['1965-10-21'], m: 5, n: 3, look: { dust: 1, gas: 0.3, span: 40, rays: 0.5 } },
  lovejoy: { des: 'C/2011 W3', at: ['2011-12-16'], m: 7, n: 2, look: { dust: 1, gas: 0.2, span: 20 }, gone: '2011-12-20' },
  ison: { des: 'C/2012 S1', at: ['2013-11-28'], m: 7, n: 2.7, look: { dust: 0.6, gas: 0.8, span: 40 }, gone: '2013-11-28T18:00Z' },
  donati: { des: 'C/1858 L1', at: ['1858-09-30'], m: 3.9, n: 4, look: { dust: 1, gas: 0.6, span: 60 } },
  arend: { des: 'C/1956 R1', at: ['1957-04-08'], m: 4.4, n: 4, look: { dust: 1, gas: 0.6, span: 90 } },
  bennett: { des: 'C/1969 Y1', at: ['1970-03-20'], m: 3.6, n: 4, look: { dust: 1, gas: 0.6, span: 60 } },
  kohoutek: { des: 'C/1973 E1', at: ['1973-12-28'], m: 5.7, n: 3.6, look: { dust: 0.7, gas: 0.6, span: 60 } },
  'atlas-2025': { des: 'C/2024 G3', at: ['2025-01-13'], m: 4.9, n: 3.4, look: { dust: 1.2, gas: 0.2, span: 25, rays: 0.7 }, gone: '2025-01-18' },
  lemmon: { des: 'C/2025 A6', at: ['2025-11-08'], m: 6.8, n: 4, look: { dust: 0.5, gas: 1.2, span: 60 } },
  'panstarrs-2026': { des: 'C/2025 R3', at: ['2026-04-19'], m: 6.5, n: 4, look: { dust: 0.6, gas: 1.1, span: 50 } },
  maps: { des: 'C/2026 A1', at: ['2026-04-04'], m: 11, n: 3, look: { dust: 0.8, gas: 0.1, span: 20 }, gone: '2026-04-04T10:00Z' },
  'great-1577': { des: 'C/1577 V1', at: ['1577-11-06'], m: 1.4, n: 3.2, look: { dust: 1.1, gas: 0.5, span: 50, rays: 0.4 } },
  'great-1680': { des: 'C/1680 V1', at: ['1680-12-18'], m: 5.2, n: 3, look: { dust: 1.2, gas: 0.4, span: 40 } },
  'great-1744': { des: 'C/1743 X1', at: ['1744-03-01'], m: 0.6, n: 4, look: { dust: 1.3, gas: 0.3, span: 40, rays: 1 } },
  'great-1811': { des: 'C/1811 F1', at: ['1811-09-12'], m: -1, n: 3.6, look: { dust: 0.8, gas: 0.9, span: 120 } },
  'great-1843': { des: 'C/1843 D1', at: ['1843-02-27'], m: 3, n: 2.5, look: { dust: 1.1, gas: 0.3, span: 40 } },
  'great-1861': { des: 'C/1861 J1', at: ['1861-06-12'], m: 4.2, n: 4, look: { dust: 1, gas: 0.7, span: 70, rays: 0.6 } },
  'great-1882': { des: ['C/1882 R1-B', 'C/1882 R1-A', 'C/1882 R1'], at: ['1882-09-17'], m: 0.5, n: 3.3, look: { dust: 1.1, gas: 0.2, span: 50 } },
  'great-1910': { des: 'C/1910 A1', at: ['1910-01-17'], m: 4.4, n: 3.4, look: { dust: 1.2, gas: 0.3, span: 30 } },
  encke: { des: '2P', at: ['2027-02-10', '2023-10-22', '2030-06-07'], m: 11.5, n: 6, look: { dust: 0.1, gas: 1, span: 80 } },
  'swift-tuttle': { des: '109P', at: ['1992-12-12', '2126-07-12', '1862-08-23'], m: 4.2, n: 5, look: { dust: 0.6, gas: 0.8, span: 90 } },
  'tempel-tuttle': { des: '55P', at: ['1998-02-28', '2031-05-20', '1866-01-12', '1366-10-26'], m: 9, n: 8, look: { dust: 0.2, gas: 0.8, span: 60 } },
  'giacobini-zinner': { des: '21P', at: ['1985-09-05', '2025-03-25', '2018-09-10'], m: 9, n: 6, look: { dust: 0.4, gas: 0.7, span: 90 } },
  'pons-brooks': { des: '12P', at: ['2024-04-21', '2095-08-10', '1954-05-22'], m: 4.4, n: 6, look: { dust: 0.5, gas: 1, span: 90 } },
  honda: { des: '45P', at: ['2027-08-31', '2017-01-01', '2011-09-28'], m: 13.5, n: 8, look: { dust: 0.2, gas: 1, span: 60 } },
  holmes: { des: '17P', at: ['2007-05-04', '2028-01-31', '1892-06-13'], m: 10, n: 6, look: { dust: 0.5, gas: 0.2, span: 200 } },
  'schwassmann-wachmann': { des: '29P', at: ['2019-03-07'], m: 4, n: 4, look: { dust: 0.6, gas: 0.1, span: 300 } },
  biela: { des: ['3D', '3D-A'], at: ['1846-02-11', '1852-09-23', '1832-11-26'], m: 7, n: 4, look: { dust: 0.4, gas: 0.6, span: 80 }, gone: '1852-10-15' },
  lexell: { des: 'D/1770 L1', at: ['1770-08-14'], m: 10.5, n: 4, look: { dust: 0.2, gas: 0.6, span: 60 }, gone: '1779-07-27' },
  tuttle: { des: '8P', at: ['2008-01-27', '2035-04-18', '2021-08-27'], m: 8, n: 8, look: { dust: 0.1, gas: 1, span: 60 } },
  thatcher: { des: 'C/1861 G1', at: ['1861-06-03'], m: 5.2, n: 4, look: { dust: 0.4, gas: 0.8, span: 60 } },
  rosetta: { des: '67P', at: ['2015-08-13', '2028-04-09', '2021-11-02'], m: 10, n: 4, look: { dust: 0.7, gas: 0.4, span: 200 } },
  tempel: { des: '9P', at: ['2005-07-05', '2028-02-12', '2011-01-12'], m: 5.5, n: 10, look: { dust: 0.5, gas: 0.3, span: 150 } },
  wild: { des: '81P', at: ['2003-09-25', '2029-05-14', '2010-02-22'], m: 7, n: 6, look: { dust: 0.5, gas: 0.4, span: 150 } },
  hartley: { des: '103P', at: ['2010-10-28', '2030-04-05', '2023-10-12'], m: 8.5, n: 8, look: { dust: 0.2, gas: 0.8, span: 80 } },
  borrelly: { des: '19P', at: ['2001-09-14', '2028-12-11', '2022-02-01'], m: 4.5, n: 10, look: { dust: 0.5, gas: 0.4, span: 120 } },
  'grigg-skjellerup': { des: '26P', at: ['1992-07-22', '2023-12-25', '2029-04-06'], m: 12, n: 16, look: { dust: 0.1, gas: 0.6, span: 60 } },
  bernardinelli: { des: 'C/2014 UN271', at: ['2031-01-22'], m: 2.5, n: 3.2, look: { dust: 0.8, gas: 0.1, span: 900 } },
  'siding-spring': { des: 'C/2013 A1', at: ['2014-10-25'], m: 8.2, n: 2.4, look: { dust: 0.7, gas: 0.5, span: 120 } },
  iras: { des: 'C/1983 H1', at: ['1983-05-21'], m: 9.5, n: 4, look: { dust: 0.1, gas: 0.7, span: 40 } },
  oumuamua: { des: ['1I', 'A/2017 U1'], at: ['2017-09-09'], m: 23, n: 2, look: { dust: 0, gas: 0, span: 30 } },
  borisov: { des: ['2I', 'C/2019 Q4'], at: ['2019-12-08'], m: 11, n: 4, look: { dust: 0.6, gas: 0.3, span: 150 } },
  '3i-atlas': { des: ['3I', 'C/2025 N1'], at: ['2025-10-29'], m: 8.3, n: 4, look: { dust: 0.6, gas: 0.6, span: 100 } },
};
/** Others that fell apart, and when they were last seen as one thing. */
const FELL = { '1999 S4': '2000-07-27', '2010 X1': '2011-10-01', '2019 Y4': '2020-05-31', '2024 S1': '2024-10-28' };
const day = ms => Math.round((ms / DAY) * 1e4) / 1e4,
  number = (x, digits) => +(+x).toPrecision(digits),
  /** A path in the order that the page reads: how close in au, the shape, three angles, and the day when it is closest to the Sun, since 1970. */
  path = ({ q, e, i, w, node, tp }) => [number(q, 7), +(+e).toFixed(7), +(+i).toFixed(4), +(+w).toFixed(4), +(+node).toFixed(4), day(tp)],
  /** Days are kept as numbers, with a fraction if the text has a time. */
  dayOf = text => (text ? day(Date.parse(text.replace(/\?\?/g, '01'))) : null);

/** With the right marks. The one in the Hawaiian name is a letter of its own. */
const tidy = name => name.replace(/[`'](?=Oumuamua)/, 'ʻ').replace(/[`']/g, '’');
/** An A in front means that it was taken for a comet, and is a rock. The first visitor from another star is worth an exception. */
const isRock = (name, code) => /^A\//.test(name) && !/I$/.test(code);
/** JPL's list: every comet with a path, by its code. Of one that is known only in pieces, the first. */
export function readList({ fields, data }) {
  const out = new Map(),
    pieces = new Map();
  for (const row of data) {
    const r = Object.fromEntries(fields.map((f, i) => [f, row[i]])),
      name = r.full_name.trim(),
      { code, piece } = codeOf(name);
    if (!code || r.q === null || r.tp === null || isRock(name, code)) continue;
    const c = {
      name: tidy(piece ? name.replace(`-${piece}`, '') : name),
      q: +r.q,
      e: +r.e,
      i: +r.i,
      w: +r.w,
      node: +r.om,
      tp: fromJulian(+r.tp),
      first: r.first_obs ?? null,
      last: r.last_obs ?? null,
      m: r.M1 == null ? null : +r.M1,
      n: r.K1 ? +(r.K1 / 2.5).toFixed(2) : null, // JPL counts this in another way
    };
    if (!piece) out.set(code, c);
    else if (!pieces.has(code)) pieces.set(code, c);
  }
  for (const [code, c] of pieces) if (!out.has(code)) out.set(code, c);
  return out;
}
/** The Minor Planet Center's list: how bright each is, and its path these days. */
export function readBright(list) {
  const out = new Map();
  for (const r of list) {
    const { code, piece } = codeOf(r.Designation_and_name);
    if (!code || piece || isRock(r.Designation_and_name, code)) continue;
    const whole = Math.floor(r.Day_of_perihelion);
    out.set(code, {
      name: tidy(r.Designation_and_name),
      q: r.Perihelion_dist,
      e: r.e,
      i: r.i,
      w: r.Peri,
      node: r.Node,
      tp: Date.UTC(r.Year_of_perihelion, r.Month_of_perihelion - 1, whole) + (r.Day_of_perihelion - whole) * DAY,
      m: r.H ?? null,
      n: r.G ?? null,
    });
  }
  return out;
}
/** The same from lines of text, where each number has its place. See https://docs.minorplanetcenter.net/mpc-ops-docs/orbits/comet-orbit-format/ */
export function readLines(text) {
  const number = (line, from, to) => (line.slice(from - 1, to).trim() ? +line.slice(from - 1, to) : null);
  return readBright(
    text
      .split('\n')
      .filter(line => line.length > 102)
      .map(line => ({
        Year_of_perihelion: number(line, 15, 18),
        Month_of_perihelion: number(line, 20, 21),
        Day_of_perihelion: number(line, 23, 29),
        Perihelion_dist: number(line, 31, 39),
        e: number(line, 42, 49),
        Peri: number(line, 52, 59),
        Node: number(line, 62, 69),
        i: number(line, 72, 79),
        H: number(line, 92, 95),
        G: number(line, 97, 100),
        Designation_and_name: line.slice(102, 158).trim(),
      })),
  );
}
async function brightHere() {
  for (const [url, options, read] of BRIGHT) {
    try {
      const out = read(await get(url, options));
      if (out.size >= 500) return out;
      throw new Error(`only ${out.size} comets from ${url}`);
    } catch (e) {
      console.warn(`  ${e.message}`);
    }
  }
  return new Map(); // JPL has something for most of them too
}

/**
 * One line for each: name, path (six numbers), how bright and how fast it wakes up, the year since when it is known if its name doesn't say so,
 * and the day since when it is gone.
 */
export function gather(list, bright, great = {}) {
  const rows = [];
  for (const code of new Set([...list.keys(), ...bright.keys()])) {
    const [a, b] = [list.get(code), bright.get(code)],
      returns = (a ?? b).e < 1 && ((a ?? b).q / (1 - (a ?? b).e)) ** 1.5 < 200,
      p = returns ? (b ?? a) : (a ?? b),
      name = a?.name.includes('/') && (a.name.includes('(') || /^\d/.test(a.name)) ? a.name : (b?.name ?? a.name),
      lost = /^\d*D\//.test(name) || /^\d+D/.test(name),
      year = +(code.match(/^-?\d+(?= )/)?.[0] ?? 0),
      // Satellites that watch the Sun have found thousands of small ones since 1979. They melt away there, except for a few, and those got numbers.
      melts = year > 1978 && p.q < 0.06,
      gone = FELL[code] ? dayOf(FELL[code]) : lost ? dayOf(a?.last ?? null) : melts ? day(p.tp) : null,
      since = /^\d/.test(name) && a?.first ? +a.first.slice(0, 4) : null,
      { m = null, n = null } = [b, a].find(x => x && x.m !== null && x.m !== undefined) ?? {},
      row = [name, ...path(p), m, m === null ? null : (n ?? 4), since, gone];
    while (row.length > 7 && row.at(-1) === null) row.pop();
    rows.push(row);
  }
  rows.sort((x, y) => x[6] - y[6]);
  return { fields: ['name', 'q', 'e', 'i', 'w', 'node', 'day', 'm', 'n', 'since', 'gone'], comets: rows, great };
}

const RARELY = 24 * 9.5; // hours. What is over does not change, and copies are kept for ten days
/** The path on each of the visits that we show. A page can do without one or two of them. */
async function visits() {
  const out = {},
    before = (await lastCopy('comets.json'))?.great ?? {};
  for (const [key, { des, at, m, n, look, gone }] of Object.entries(GREAT)) {
    const paths = [];
    for (const [i, when] of at.entries()) {
      const ms = Date.parse(when),
        year = new Date(ms).getUTCFullYear();
      let found = null,
        why = '';
      for (const name of [des].flat()) {
        // A comet that comes back has a path of its own for every visit or two, so ask for the one that was made for this.
        for (const which of /^\d/.test(name) ? [`CAP<${year + 1};NOFRAG;`, 'CAP;NOFRAG;'] : ['', 'CAP;']) {
          if (found) continue;
          try {
            const p = await pathAt(`DES=${name};${which}`, ms, { maxAge: RARELY });
            if (Math.abs(p.tp - ms) < 25 * DAY) found = p;
            else why = `closest on ${new Date(p.tp).toISOString().slice(0, 10)} and not on ${when}`;
          } catch (e) {
            why = e.message;
          }
        }
      }
      if (found) {
        paths.push(path(found));
        console.log(`  ${key}: ${found.name}, ${new Date(found.tp).toISOString().slice(0, 16)}, ${paths.at(-1).join(' ')}`);
      } else {
        const kept = before[key]?.paths.find(p => Math.abs(p[5] - ms / DAY) < 25);
        console.warn(`  ${key}, ${when}: ${why}${kept ? '. Using the last one.' : ''}`);
        if (kept) paths.push(kept);
        else if (!i) break;
      }
    }
    if (paths.length) out[key] = { code: codeOf([des].flat()[0]).code, paths, m, n, look, ...(gone && { gone: dayOf(gone) }) };
  }
  return out;
}

export async function comets(now = Date.now()) {
  const list = readList(await get(LIST, { as: 'json', maxAge: 20 }));
  if (list.size < 3000) throw new Error(`only ${list.size} comets`);
  const out = { from: 'JPL and the Minor Planet Center', at: new Date(now).toISOString(), ...gather(list, await brightHere(), await visits()) },
    bright = out.comets.filter(c => (c[7] ?? null) !== null).length;
  if (bright < 1000) throw new Error(`only ${bright} comets with their brightness`);
  await save('comets.json', out);
  return { comets: out.comets.length, bright, great: Object.keys(out.great).length };
}
