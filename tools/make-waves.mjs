// Made site/data/waves.json for the first time. `npm run update waves` has kept it up to date since then.
//
// The list is that of the Gravitational Wave Catalogue tools of Cardiff University (github.com/cardiffgravity/gwcat-data, MIT license, © 2025 Chris North),
// docs/data/gwosc_gracedb.min.json, which puts together the catalogs of LIGO, Virgo and KAGRA (gwosc.org, CC BY 4.0). It also has what the catalogs' own
// list leaves out: how large a part of the sky a wave may have come from, who heard it, and how much of the mass was lost.
//
//   node tools/make-waves.mjs gwosc_gracedb.min.json
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA } from './lib.mjs';
import { rowOf } from './sources/waves.mjs';

const { data } = JSON.parse(await readFile(process.argv[2], 'utf8')),
  sharp = (x, digits = 3) => (Number.isFinite(x) ? +x.toPrecision(digits) : null),
  best = e => (key, digits) => sharp(e[key]?.best, digits);
const events = Object.values(data)
  .filter(({ catalog }) => /^GWTC/.test(catalog?.best ?? catalog))
  .map(e => {
    const of = best(e),
      mpc = of('DL'),
      off = i => (mpc === null ? null : sharp(mpc + e.DL.err?.[i]));
    return {
      name: e.name,
      gps: +e.GPS.best.toFixed(1),
      m1: of('M1'),
      m2: of('M2'),
      mpc,
      near: off(0),
      far: off(1),
      z: of('z'),
      chi: of('chi', 2),
      mf: of('Mfinal'),
      snr: of('rho'),
      p: e.p_astro?.best < 0.99 ? of('p_astro', 2) : null,
      area: of('deltaOmega'),
      net: e.net?.best || null,
      af: of('af', 2),
      lpeak: of('lpeak'),
      erad: of('Erad'),
    };
  })
  .sort((a, b) => a.gps - b.gps);
await writeFile(join(DATA, 'waves.json'), JSON.stringify({ at: new Date().toISOString(), events: events.map(rowOf), alerts: [] }));
console.log(`${events.length} waves, ${events.filter(e => e.m1).length} of them with masses`);
