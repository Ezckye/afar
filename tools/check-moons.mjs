// Do the moons of other planets stand where JPL puts them? JPL Horizons gives each one's place every few months for ten years.
import { get, sleep } from './lib.mjs';
import { offset } from '../site/js/astro.js';
import { MOONS, reachOf } from '../site/js/moons.js';
import { len, sub } from '../site/js/math.js';

const DAY = 864e5,
  PLANET = { mars: 4, jupiter: 5, saturn: 6, uranus: 7, neptune: 8, pluto: 9 },
  NUMBER = {
    phobos: 1,
    deimos: 2,
    io: 1,
    europa: 2,
    ganymede: 3,
    callisto: 4,
    mimas: 1,
    enceladus: 2,
    tethys: 3,
    dione: 4,
    rhea: 5,
    titan: 6,
    iapetus: 8,
    ariel: 1,
    umbriel: 2,
    titania: 3,
    oberon: 4,
    miranda: 5,
    triton: 1,
    charon: 1,
  };

/** From a day count in astronomers' time to our clock, which has run 69.184 seconds behind it since the last leap second. */
const msOf = jd => (jd - 2440587.5) * DAY - 69184;
/** Where JPL puts a moon on every date asked for: the time, then x, y and z in km from the middle of its planet. */
async function places(key, from, to) {
  const { of } = MOONS[key],
    day = ms => new Date(ms).toISOString().slice(0, 10),
    q = new URLSearchParams({
      format: 'json',
      COMMAND: `'${PLANET[of]}0${NUMBER[key]}'`,
      OBJ_DATA: `'NO'`,
      MAKE_EPHEM: `'YES'`,
      EPHEM_TYPE: `'VECTORS'`,
      CENTER: `'500@${PLANET[of]}99'`,
      START_TIME: `'${day(from)}'`,
      STOP_TIME: `'${day(to)}'`,
      STEP_SIZE: `'97d'`,
      REF_PLANE: `'FRAME'`,
      REF_SYSTEM: `'ICRF'`,
      VEC_TABLE: `'1'`,
      VEC_CORR: `'NONE'`,
      CSV_FORMAT: `'YES'`,
      TIME_TYPE: `'TDB'`,
    }),
    { result = '', error = '' } = await get(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`, { as: 'json', maxAge: 24 * 25, tries: 2 }),
    body = result.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!body) throw new Error((error || result).trim().split('\n').slice(-3).join(' ').slice(0, 200));
  return body
    .trim()
    .split('\n')
    .map(line => {
      const [jd, , ...at] = line.split(',').map(s => s.trim());
      return [msOf(+jd), at.slice(0, 3).map(Number)];
    });
}

/** The worst of ten years, for all of them: in km, and as a share of the size of the orbit. */
export async function moonScore(now = Date.now()) {
  const from = Date.parse(`${new Date(now).getUTCFullYear()}-01-01`),
    all = [];
  for (const key of Object.keys(MOONS)) {
    const theirs = await places(key, from, from + 3650 * DAY),
      km = Math.max(...theirs.map(([ms, at]) => len(sub(offset(key, ms), at))));
    all.push({ key, km, dates: theirs.length });
    if (km > 0.008 * reachOf(key)) console.log('  moon check:', key, 'by JPL:', JSON.stringify(theirs.map(([ms, at]) => [ms, ...at.map(Math.round)])));
    await sleep(250);
  }
  const shares = all.map(({ key, km }) => km / reachOf(key)),
    worst = shares.indexOf(Math.max(...shares));
  return {
    count: all.length,
    dates: all[0].dates,
    km: Math.round(Math.max(...all.map(m => m.km))),
    share: +shares[worst].toPrecision(2),
    worst: all[worst].key,
    each: Object.fromEntries(all.map(({ key, km }) => [key, Math.round(km)])),
  };
}
if (process.argv[1] === import.meta.filename) console.log(await moonScore());
