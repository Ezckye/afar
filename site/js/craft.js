// Spacecraft beyond Earth orbit. Positions are read off curves through points computed by JPL.
import { planet, earth, dayTurn, earthTurn, compass } from './astro.js';
import { add, mul, apply, RAD } from './math.js';
import { SITES } from './dsn.js';
import { json2satrec, sgp4 } from './vendor/satellite.js';
import { elementsOf } from './orbits.js';

/** Craft in long loops around Earth. The antennas talk to them too, but their paths come with the satellites. */
export const LOOPERS = [
  {
    key: 'chandra',
    norad: 25867,
    name: 'Chandra',
    dsn: ['CHDR'],
    launched: 1999,
    what: 'NASA’s X-ray telescope, on a long loop that takes it a third of the way to the Moon.',
  },
  {
    key: 'xmm',
    norad: 25989,
    name: 'XMM-Newton',
    dsn: ['XMM'],
    launched: 1999,
    what: 'Europe’s X-ray telescope.',
  },
  ...[40482, 40483, 40484, 40485].map((norad, i) => ({
    key: `mms${i + 1}`,
    norad,
    name: `MMS ${i + 1}`,
    dsn: [`MMS${i + 1}`],
    launched: 2015,
    what: 'One of four craft flying in formation to see how magnetic fields snap and reconnect around Earth.',
  })),
];

/** Position on a track at a time, or null outside it. Each sample holds position (km) and velocity (km/s). */
export function along(track, data, ms) {
  const x = (ms - track.t0) / track.step,
    i = Math.min(Math.floor(x), track.n - 2);
  if (!(x >= 0 && x <= track.n - 1)) return null;
  const t = x - i,
    h = track.step / 1000,
    a = track.offset + i * 6,
    b = a + 6;
  const t2 = t * t,
    t3 = t2 * t,
    h00 = 2 * t3 - 3 * t2 + 1,
    h10 = (t3 - 2 * t2 + t) * h,
    h01 = 3 * t2 - 2 * t3,
    h11 = (t3 - t2) * h;
  return [0, 1, 2].map(
    k => h00 * data[a + k] + h10 * data[a + 3 + k] + h01 * data[b + k] + h11 * data[b + 3 + k],
  );
}

export function makeFleet({ craft }, buffer) {
  const data = new Float32Array(buffer);
  const fleet = craft.map(c => ({
    ...c,
    /** Heliocentric position, or null when we have no trajectory for that time. */
    where(ms) {
      if (c.at) return planet(c.at, ms);
      const p = c.track && along(c.track, data, ms);
      return p ? (c.around === 'earth' ? add(p, earth(ms)) : p) : null;
    },
  }));
  for (const l of LOOPERS) fleet.push({ ...l, around: 'earth', loop: true, where: () => null });
  const byDsn = new Map(fleet.flatMap(c => c.dsn.map(d => [d, c]))),
    byKey = new Map(fleet.map(c => [c.key, c]));
  return { list: fleet, byDsn, byKey };
}

/** Once the satellite list has arrived, give the loopers their paths. They hold good for a few weeks either side. */
export function addLoopers(fleet, satellites) {
  for (const c of fleet.list) {
    const i = c.loop ? satellites.id.indexOf(c.norad) : -1;
    if (i < 0) continue;
    const orbit = elementsOf(satellites, i),
      model = json2satrec(orbit);
    c.where = ms => {
      if (Math.abs(ms - orbit.at) > 40 * 864e5) return null;
      const p = sgp4(model, (ms - orbit.at) / 6e4)?.position;
      return Number.isFinite(p?.x) ? add(earth(ms), apply(dayTurn(ms), [p.x, p.y, p.z])) : null;
    };
  }
}

/** A craft we have never heard of still gets drawn: we know where the dish is pointing. */
export function stranger(fleet, link) {
  if (!link.up && !link.down) return null;
  const c = {
    key: 'x' + link.code.toLowerCase().replace(/[^a-z0-9]/g, ''),
    name: link.code,
    dsn: [link.code],
    launched: 'Unknown',
    what: 'Not in our list yet. Its direction comes from the antenna that is talking to it.',
    where: () => null,
  };
  fleet.list.push(c);
  fleet.byKey.set(c.key, c);
  fleet.byDsn.set(link.code, c);
  return c;
}
/** The direction an antenna is pointing, against the stars. */
export function aimOf({ site, az, el, time }) {
  const { east, north, up } = compass(SITES[site].lat, SITES[site].lon),
    flat = Math.cos(el * RAD);
  const v = add(
    add(mul(east, Math.sin(az * RAD) * flat), mul(north, Math.cos(az * RAD) * flat)),
    mul(up, Math.sin(el * RAD)),
  );
  return apply(earthTurn(time), v);
}
