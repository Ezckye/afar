// Where you are, and what that means for tonight. Your location stays in this browser.
import { lookToward, earth, moon } from './astro.js';
import { unit, sub, mul, clamp, DEG } from './math.js';
import { MakeTime, Illumination, Body } from './vendor/astronomy.js';

const known = new Map();
/** Some time zones go by two names, like Asia/Kolkata and Asia/Calcutta. This is the one that the browser uses. */
function ownName(zone) {
  if (!known.has(zone)) {
    let name = zone;
    try {
      name = Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone;
    } catch {
      // It has never heard of it.
    }
    known.set(zone, name);
  }
  return known.get(zone);
}
/** A first guess that asks nobody: the biggest city in your time zone. */
export function guess(places, tz = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const p = places.find(p => ownName(p[5]) === tz) ?? places.find(p => p[5].split('/')[0] === tz.split('/')[0]) ?? places[0];
  return fromRow(p, true);
}
export const fromRow = (p, guessed = false) => ({
  name: p[0],
  region: p[1],
  country: p[2],
  lat: p[3],
  lon: p[4],
  tz: p[5],
  guessed,
});
export function nearest(places, lat, lon) {
  let best = places[0],
    d0 = 1e9;
  for (const p of places) {
    const x = (((p[4] - lon + 540) % 360) - 180) * Math.cos(lat / DEG), // the shorter way around
      d = x * x + (p[3] - lat) ** 2;
    if (d < d0) {
      d0 = d;
      best = p;
    }
  }
  return { ...fromRow(best), lat, lon, far: Math.sqrt(d0) * 111 };
}
const plainer = { ø: 'o', æ: 'ae', œ: 'oe', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i', ß: 'ss', '’': "'" };
export const fold = s =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[øæœłđðþıß’]/g, c => plainer[c]);
export function search(places, text, n = 6) {
  const q = fold(text.trim());
  if (q.length < 2) return [];
  const out = [];
  for (const pass of [0, 1])
    for (const p of places) {
      const m = fold(p[0]);
      if (pass ? !m.startsWith(q) && m.includes(q) : m.startsWith(q)) {
        out.push(p);
        if (out.length >= n) return out;
      }
    }
  return out;
}

export const sunHeight = (place, ms) => lookToward(place, unit(mul(earth(ms), -1)), ms).el;
export const moonSky = (place, ms) => ({
  ...lookToward(place, unit(sub(moon(ms), earth(ms))), ms),
  lit: Illumination(Body.Moon, MakeTime(new Date(ms))).phase_fraction,
});

/**
 * Tonight's dark hours, to the minute: from when the Sun is 8 degrees down until it is 8 degrees from rising.
 * Null where it never gets dark. `always` is set where it never gets light.
 */
export function night(place, now) {
  const DAY = 864e5,
    MIN = 6e4,
    dark = t => sunHeight(place, t) < -8;
  /** The moment darkness next begins (or ends): step through the day, then halve the gap until it is found. */
  const next = (from, want) => {
    let a = from,
      b = from;
    while (dark(b) !== want) {
      if (b > from + DAY) return null;
      a = b;
      b += 10 * MIN;
    }
    while (b - a > MIN / 4) {
      const middle = (a + b) / 2;
      if (dark(middle) === want) b = middle;
      else a = middle;
    }
    return b;
  };
  const already = dark(now),
    start = already ? now : next(now, true);
  if (start === null) return null;
  const end = next(start, false);
  return { start, end: end ?? start + DAY, now: already, always: end === null };
}

/** Auroras follow Earth's magnetic field, not the map, so use magnetic latitude (AACGM, at 110 km up). */
export function magneticLatitude(grid, lat, lon) {
  const y = clamp((lat + 90) / 5, 0, 35.999),
    x = clamp(((lon + 540) % 360) / 10, 0, 35.999),
    i = Math.floor(y),
    j = Math.floor(x),
    a = y - i,
    b = x - j;
  return (
    (grid[i][j] * (1 - b) + grid[i][j + 1] * b) * (1 - a) +
    (grid[i + 1][j] * (1 - b) + grid[i + 1][j + 1] * b) * a
  );
}
/** How disturbed Earth's field must be (Kp, 0 to 9) before there is a chance here. From NOAA's table: 66.5 degrees at Kp 0, down to 48.1 at Kp 9. */
export const kpNeeded = mlat => (66.5 - Math.abs(mlat)) / ((66.5 - 48.1) / 9);
/** NOAA's live aurora map, read near a place: the best chance overhead, and the best within 800 km toward the pole. */
export function auroraNear(aurora, { lat, lon }) {
  const at = (a, o) =>
    aurora.grid[(clamp(Math.round(a), -90, 90) + 90) * 360 + (((Math.round(o) % 360) + 360) % 360)];
  let low = 0;
  const s = Math.sign(lat) || 1;
  for (let d = 1; d <= 7; d++) for (let o = -4; o <= 4; o += 2) low = Math.max(low, at(lat + s * d, lon + o));
  return { overhead: at(lat, lon), low };
}
