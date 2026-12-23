// NASA's live feed of the Deep Space Network: which antenna is talking to which spacecraft, right now.
import { lookFrom, lightTrip, earth } from './astro.js';
import { RAD, DEG } from './math.js';

export const FEED = 'https://eyes.nasa.gov/dsn/data/dsn.xml';
export const SITES = {
  gdscc: {
    key: 'gdscc',
    name: 'Goldstone',
    where: 'California',
    lat: 35.2443523,
    lon: -116.8895382,
    height: 0.9,
  },
  mdscc: { key: 'mdscc', name: 'Madrid', where: 'Spain', lat: 40.2413554, lon: -4.2480085, height: 0.8 },
  cdscc: {
    key: 'cdscc',
    name: 'Canberra',
    where: 'Australia',
    lat: -35.2209189,
    lon: 148.9812673,
    height: 0.7,
  },
};
/** Diameter in metres. Goldstone's DSS-14, Canberra's 43 and Madrid's 63 are the giants. */
export const dishSize = name => (['DSS14', 'DSS43', 'DSS63'].includes(name) ? 70 : 34);
const IGNORE = new Set([
  'DSN',
  'DSS',
  'RFC',
  'GBRA',
  'HCRA',
  'VLBI',
  'ATOT',
  'CASS',
  'SGP',
  'RSTS',
  'EGS',
  'GSSR',
  'TEST',
]);

const attrs = s => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));

/** Reads the feed with patterns rather than an XML parser, so the same code runs in the browser and in tests. */
export function parseDsn(xml) {
  const links = [];
  let site = null,
    time = 0,
    latest = 0;
  for (const part of xml.matchAll(/<station\s([^>]*?)\/?>|<dish\s([^>]*?)>([\s\S]*?)<\/dish>/g)) {
    if (part[1]) {
      const a = attrs(part[1]);
      site = a.name;
      time = +a.timeUTC;
      latest = Math.max(latest, time);
      continue;
    }
    if (!SITES[site]) continue; // somewhere new
    const dish = attrs(part[2]),
      seen = new Map();
    for (const m of part[3].matchAll(/<(upSignal|downSignal|target)\s([^>]*?)\/?>/g)) {
      const a = attrs(m[2]),
        code = (a.spacecraft ?? a.name ?? '').toUpperCase();
      if (!code || IGNORE.has(code)) continue;
      if (!seen.has(code))
        seen.set(code, {
          code,
          site,
          dish: dish.name,
          az: +dish.azimuthAngle,
          el: +dish.elevationAngle,
          wind: +dish.windSpeed || null,
          activity: dish.activity,
          time,
          up: null,
          down: null,
        });
      const l = seen.get(code);
      if (m[1] === 'target' || a.active !== 'true') continue;
      const s = { band: a.band, rate: +a.dataRate || 0, power: +a.power, kind: a.signalType };
      if (m[1] === 'upSignal') {
        if (!l.up || s.power > l.up.power) l.up = s;
      } else if (!l.down || s.rate > l.down.rate) l.down = s;
    }
    links.push(...seen.values());
  }
  return { time: latest, links };
}

/** The angle, in degrees, between where a dish points and where the craft it is meant for should be. Null if we don't know. */
export function offTarget({ site, az, el, time }, craft) {
  if (!craft.where(time)) return null;
  // Look where it was when the signal left.
  const trip = lightTrip(t => craft.where(t) ?? craft.where(time), earth(time), time),
    was = craft.where(time - trip * 1000) ?? craft.where(time),
    look = lookFrom(SITES[site], was, time);
  const dot =
    Math.sin(el * RAD) * Math.sin(look.el * RAD) +
    Math.cos(el * RAD) * Math.cos(look.el * RAD) * Math.cos((az - look.az) * RAD);
  return Math.acos(Math.min(1, dot)) * DEG;
}
/** A dish is only talking once it points at its craft. Before that it is still turning into place, whatever the feed says. */
export function isConnected(link, craft) {
  if (!link.up && !link.down) return false;
  const off = craft && offTarget(link, craft);
  return off === null || off === undefined ? link.down?.rate > 0 : off < 3;
}
