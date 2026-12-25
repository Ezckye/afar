// A month of measured solar wind, hour by hour. NASA's OMNI record is the best, but its last two weeks are empty,
// so those come from quick-look data: ACE first, then the Wind craft. The page adds the last seven days live from NOAA.
import { get, save } from '../lib.mjs';

const HAPI = 'https://cdaweb.gsfc.nasa.gov/hapi';
const HOUR = 36e5,
  iso = t => new Date(t).toISOString().slice(0, 19) + 'Z';

async function rows(id, parameters, start, now, how) {
  const info = await get(`${HAPI}/info?id=${id}`, { as: 'json', maxAge: 12, ...how });
  const csv = await get(
    `${HAPI}/data?id=${id}&parameters=${parameters}&time.min=${iso(start)}&time.max=${iso(Math.min(now, Date.parse(info.stopDate)))}&format=csv`,
    { maxAge: 12, ...how },
  );
  if (!/^\d{4}-/.test(csv)) throw new Error(`${id}: ${csv.slice(0, 160)}`);
  return csv
    .trim()
    .split('\n')
    .map(l => l.split(',').map((s, i) => (i ? +s : Date.parse(s))));
}

/** Hourly averages from rows of [time, speed, density]. Missing readings are stored as impossible numbers. */
export function hourly(list, t0, n) {
  const sum = Array.from({ length: n }, () => [0, 0, 0, 0]);
  for (const [t, v, d] of list) {
    const s = sum[Math.floor((t - t0) / HOUR)];
    if (!s) continue;
    if (v > 200 && v < 2500) {
      s[0] += v;
      s[1]++;
    }
    if (d > 0 && d < 500) {
      s[2] += d;
      s[3]++;
    }
  }
  return sum.map(s => [s[1] ? s[0] / s[1] : null, s[3] ? s[2] / s[3] : null]);
}

export async function wind(now = Date.now()) {
  const t0 = Math.floor((now - 34 * 864e5) / HOUR) * HOUR,
    n = 34 * 24 + 1;
  const sources = [
    ['OMNI', how => rows('OMNI2_H0_MRG1HR', 'N1800,V1800', t0, now, how).then(r => r.map(([t, d, v]) => [t, v, d]))],
    ['ACE', how => rows('AC_K1_SWE', 'Np,Vp', t0, now, how).then(r => r.map(([t, d, v]) => [t, v, d]))],
    [
      'Wind',
      how =>
        rows('WI_K0_SWE', 'V_GSE_p,Np', now - 14 * 864e5, now, how).then(r => r.map(([t, v, , , d]) => [t, v, d])),
    ],
  ];
  const v = Array(n).fill(null),
    d = Array(n).fill(null),
    used = {};
  let how = { tries: 2, timeout: 45e3 };
  for (const [name, load] of sources) {
    try {
      hourly(await load(how), t0, n).forEach(([hv, hd], i) => {
        if (v[i] === null && hv) {
          v[i] = Math.round(hv);
          used[name] = (used[name] ?? 0) + 1;
        }
        if (d[i] === null && hd) d[i] = Math.round(hd * 10) / 10;
      });
    } catch (e) {
      console.warn(`  solar wind, ${name}: ${e.message}`);
      if (e.name === 'TimeoutError') how = { tries: 1, timeout: 15e3 }; // all three are on the same server, and it is down
    }
  }
  const missing = v.filter(x => x === null).length;
  if (missing > n / 2) throw new Error(`only ${n - missing} of ${n} hours`); // the last good copy has more
  await save('wind.json', {
    from: 'NASA OMNI, ACE and Wind',
    at: new Date(now).toISOString(),
    t0,
    step: HOUR,
    v,
    d,
  });
  return { hours: n, missing, used };
}
