// Every asteroid that is known, more than a million and a half of them: its path, when and by whom it was found, and its size if anyone has
// measured it. The orbits and the finders come from the Minor Planet Center, the sizes from NASA's Jet Propulsion Laboratory.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA, get, lines, keep, kept, save } from '../lib.mjs';
import { DAY, planet } from '../../site/js/astro.js';
import { RAD, DEG } from '../../site/js/math.js';
import { CARD, FIRST, GROUPS, PATH, codeOf, nameOf, pack, readCard, rnd, whenOf, writeCard } from '../../site/js/rocks.js';

const MPC = 'https://minorplanetcenter.net/iau',
  ORBITS = `${MPC}/MPCORB/MPCORB.DAT.gz`,
  FINDS = `${MPC}/lists/NumberedMPs.txt`,
  SIZES =
    'https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=pdes,diameter,albedo,rot_per&sb-kind=a&sb-cdata=' +
    encodeURIComponent('{"OR":["diameter|DF","rot_per|DF"]}');
export const FILES = ['asteroids.json', 'asteroids.bin', 'asteroid-ids.bin', 'asteroid-index.bin', 'asteroid-names.json', 'asteroid-orbits-header.txt'];
/** The lists are long, and change little from one week to the next. */
const OFTEN = 6.5 * 24;

/* ---------- Reading the lists ---------- */

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  digit = c => DIGITS.indexOf(c);

/** Dates are squeezed into five characters, such as K2669 for 9 June 2026: K for 20, then the year, month and day. */
export const unpackDate = s => Date.UTC(digit(s[0]) * 100 + +s.slice(1, 3), digit(s[3]) - 1, digit(s[4]));
/** So are numbers, once they have six digits: A0345 is 100345, and from 620000 on they start with a ~ and count with 62 digits. 0 if there is none. */
export function unpackNumber(s) {
  if (s[0] === '~') return 620000 + [...s.slice(1, 5)].reduce((n, c) => n * 62 + digit(c), 0);
  return s.slice(5).trim() ? 0 : digit(s[0]) * 1e4 + +s.slice(1, 5);
}

/**
 * One line of the list of orbits. See https://docs.minorplanetcenter.net/mpc-ops-docs/orbits/minor-planet-orbit-format/ for its columns.
 * `mean` is where it is on its path at the date `epoch`, and `arc` for how many days it was followed, if that was only once.
 */
export function readOrbit(l) {
  const n = (from, to) => (l.slice(from, to).trim() ? +l.slice(from, to) : NaN),
    text = l.slice(166, 194).trim(),
    name = text.replace(/^\(\d+\)\s*/, ''),
    flags = parseInt(l.slice(161, 165), 16) || 0,
    times = n(123, 126) || 1;
  return {
    number: unpackNumber(l.slice(0, 7)),
    code: codeOf(name),
    name: codeOf(name) ? '' : name,
    H: n(8, 13),
    epoch: unpackDate(l.slice(20, 25)),
    mean: n(26, 35),
    peri: n(37, 46),
    node: n(48, 57),
    i: n(59, 68),
    e: n(70, 79),
    a: n(92, 103),
    times,
    arc: times === 1 && l.slice(132, 136) === 'days' ? n(127, 131) : 0,
    last: +l.slice(194, 198) || 0,
    kind: flags & 63,
    risk: !!(flags & 32768),
  };
}

/** One line of the list of who found what: `at` is the day, in days since the first. */
export function readFind(l) {
  const [, number] = l.match(/^\s*\((\d+)\)/) ?? [],
    [, y, m, d] = l.slice(41, 51).match(/^(\d{4}) (\d\d) (\d\d)$/) ?? [];
  if (!number || !y) return null;
  const place = l.slice(53, 78).replace(/\s\d+\s*$/, '').trim(); // a number may stand between the two
  return { number: +number, code: codeOf(l.slice(29, 40).trim()), at: (Date.UTC(+y, +m - 1, +d) - FIRST) / DAY, place, who: l.slice(78).trim() };
}

/** Where Jupiter is, as an angle around the Sun, in degrees. */
function jupiterAt(ms) {
  const [x, y, z] = planet('jupiter', ms),
    c = Math.cos(23.4392911 * RAD),
    s = Math.sin(23.4392911 * RAD);
  return Math.atan2(y * c + z * s, x) * DEG;
}
/** The kind that a path belongs to, as a number in GROUPS. `mean` is for the date on which Jupiter is at the angle `jupiter`. */
export function groupOf({ a, e, kind, node, peri, mean }, jupiter) {
  const trojan = kind === 9 || (!kind && a > 5.05 && a < 5.4 && e < 0.3),
    ahead = ((((node + peri + mean - jupiter) % 360) + 360) % 360) < 180;
  return GROUPS.indexOf(
    a * (1 - e) < 1.3
      ? 'near'
      : trojan
        ? ahead
          ? 'ahead'
          : 'behind'
        : kind === 8 || (!kind && a > 3.7 && a < 4.2 && e < 0.3)
          ? 'hilda'
          : a > 30.1
            ? 'beyond'
            : a > 5.5
              ? 'between'
              : 'belt',
  );
}

/* ---------- Putting them together ---------- */

/** Marks for how bright it is, from 0 for the brightest to 15. They decide how large its dot is. */
const sizeOf = H => (Number.isFinite(H) ? Math.max(0, Math.min(15, Math.floor(H) - 5)) : 15);

/**
 * All files, from the lines of both lists and the answer about sizes: { file name: contents }. `only` picks some, for the small copy that is kept
 * with the code. What is counted is always all of them. Those with names come first, by number, then the others of the rare kinds, then
 * everything else in no order at all, so that however much of the file has arrived, it is a fair picture of the whole.
 */
export async function gather({ orbits, finds, sizes, at, only = () => true }) {
  const found = new Map(), // by number
    finders = ['\t'], // place and name, the first for when we don't know
    finderAt = new Map([['\t', 0]]);
  for await (const l of finds) {
    const f = readFind(l);
    if (!f) continue;
    const key = `${f.place}\t${f.who}`;
    if (!finderAt.has(key)) finderAt.set(key, finders.push(key) - 1);
    found.set(f.number, [f.at, finderAt.get(key), f.code]);
  }
  const measured = new Map();
  for (const [name, wide, light, day] of sizes?.data ?? []) measured.set(name, [+wide || 0, +light || 0, +day || 0]);

  const header = [],
    all = [];
  let begun = false,
    epoch = 0;
  for await (const l of orbits) {
    if (!begun) {
      if (/^-{20,}/.test(l)) begun = true;
      else header.push(l);
      continue;
    }
    if (l.length < 190) continue; // empty lines stand between its parts
    const o = readOrbit(l);
    if (!(o.a > 0 && o.e >= 0 && o.e < 1) || !Number.isFinite(o.mean)) continue;
    epoch = Math.max(epoch, o.epoch);
    all.push(o);
  }
  if (!all.length) throw new Error('no asteroids in the list of orbits');

  const jupiter = jupiterAt(epoch),
    months = [], // how many were found in each month since January 1801
    groups = GROUPS.map(() => 0),
    count = test => all.reduce((n, o) => n + !!test(o), 0);
  let latest = 0;
  all.forEach((o, i) => {
    o.mean += ((0.9856076686 / (o.a * Math.sqrt(o.a))) * (epoch - o.epoch)) / DAY; // everything as it is on one and the same day
    o.group = groupOf(o, jupiter);
    const [day, finder, code] = found.get(o.number) ?? [];
    o.code ||= code ?? 0;
    o.finder = finder ?? 0;
    o.exactly = day !== undefined;
    const half = !o.exactly && whenOf(o.code);
    o.half = half ? (half[1] - half[0]) / DAY : 0;
    // They are numbered more or less in the order in which they were found, so without a date it is as old as the one before it.
    o.found = o.exactly ? day : half ? (half[0] - FIRST) / DAY : latest;
    latest = o.found;
    const d = new Date(FIRST + o.found * DAY),
      month = (d.getUTCFullYear() - 1801) * 12 + d.getUTCMonth();
    months[month] = (months[month] ?? 0) + 1;
    groups[o.group]++;
    [o.wide, o.light, o.day] = measured.get(o.number ? String(o.number) : nameOf(o.code)) ?? [];
    o.lot = o.name ? o.number : rnd(i, 9); // the same every time
  });

  const rank = o => (o.name ? 0 : o.group ? 1 : 2),
    here = all.filter(only).sort((a, b) => rank(a) - rank(b) || a.lot - b.lot),
    paths = new Uint32Array((here.length * PATH) / 4),
    cards = new DataView(new ArrayBuffer(here.length * CARD));
  here.forEach((o, i) => {
    const day = o.found + (o.half ? Math.floor(rnd(i, 8) * o.half) : 0); // spread over their half month, they don't all light up at once
    paths.set(pack({ ...o, found: day, size: sizeOf(o.H) }), (i * PATH) / 4);
    writeCard(cards, i * CARD, { ...o, finder: o.finder < 16384 ? o.finder : 0 });
  });

  // Where to find a number or a first name in the files.
  const most = here.reduce((m, o) => Math.max(m, o.number), 0),
    coded = here.map((o, i) => [o.code, i]).filter(([c]) => c),
    index = Buffer.alloc(most * 3 + coded.length * 7);
  coded.sort((a, b) => a[0] - b[0]);
  here.forEach((o, i) => o.number && index.writeUIntLE(i + 1, (o.number - 1) * 3, 3));
  coded.forEach(([code, i], k) => {
    index.writeUInt32LE(code, most * 3 + k * 7);
    index.writeUIntLE(i + 1, most * 3 + k * 7 + 4, 3);
  });

  const named = here.filter(o => o.name),
    tally = new Map();
  for (const [, finder] of found.values()) {
    const who = finders[finder].split('\t')[1];
    if (who) tally.set(who, (tally.get(who) ?? 0) + 1);
  }
  return {
    'asteroids.json': {
      at: new Date(at).toISOString(),
      epoch,
      count: here.length, // how many are in these files
      named: named.length,
      rare: here.filter(o => rank(o) < 2).length,
      known: all.length, // how many there are, and how many of those have a number, were seen in only one year, and so on
      numbered: count(o => o.number),
      once: count(o => o.times === 1),
      measured: count(o => o.wide),
      risks: count(o => o.risk),
      groups,
      months: Array.from(months, m => m ?? 0),
      top: [...tally].sort((a, b) => b[1] - a[1]).slice(0, 12),
      index: { numbers: most, codes: coded.length, every: 512, marks: coded.filter((_, k) => k % 512 === 0).map(([c]) => c) },
    },
    'asteroids.bin': Buffer.from(paths.buffer),
    'asteroid-ids.bin': Buffer.from(cards.buffer),
    'asteroid-index.bin': index,
    'asteroid-names.json': {
      steps: named.map((o, i) => o.number - (named[i - 1]?.number ?? 0)), // from each number to the next
      names: named.map(o => o.name).join('\n'),
      finders: finders.join('\n'),
    },
    'asteroid-orbits-header.txt': Buffer.from(header.join('\n').trimEnd() + '\n'),
  };
}

/** Look a few of them up the way the page does, and tell what comes out. */
export async function lookUp(numbers) {
  const [{ index }, ids, at, { names, finders }] = await Promise.all(
    [FILES[0], FILES[2], FILES[3], FILES[4]].map(f => readFile(join(DATA, f)).then(b => (f.endsWith('.json') ? JSON.parse(b) : b))),
  );
  for (const number of numbers) {
    const n = number <= index.numbers ? at.readUIntLE((number - 1) * 3, 3) - 1 : -1;
    if (n < 0) {
      console.log(`  ${number}: not on the list`);
      continue;
    }
    const who = readCard(new DataView(ids.buffer, ids.byteOffset + n * CARD, CARD)),
      day = new Date(FIRST + who.found * DAY).toISOString().slice(0, 10);
    console.log(`  ${number}: ${names.split('\n')[n] || 'no name'}, ${nameOf(who.code)}, found ${day}${who.exactly ? '' : ' or so'}, ${finders.split('\n')[who.finder].replace('\t', ', ')}`);
  }
}
const FAMOUS = [1, 99942, 98943, 486958, 514107, 614689, 706765];

export async function asteroids() {
  if (await kept('asteroids', FILES, OFTEN)) {
    await lookUp(FAMOUS);
    return { kept: true };
  }
  const sizes = await get(SIZES, { as: 'json', timeout: 240e3 }).catch(e => console.warn(`  no sizes this time: ${e.message}`)),
    files = await gather({ orbits: lines(ORBITS), finds: lines(FINDS), sizes, at: Date.now() }),
    { count, named, measured, risks, groups } = files['asteroids.json'];
  if (count < 1.5e6 || named < 2e4) throw new Error(`only ${count} asteroids, ${named} with names`); // the list is not whole
  for (const [name, value] of Object.entries(files)) await save(name, value);
  if (sizes) await keep('asteroids', FILES); // without them, try again next time
  await lookUp(FAMOUS);
  return { count, named, measured, risks, groups };
}
