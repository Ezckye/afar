// The stars in space: how bright one looks from another, and when it passes us. Places are in light-years from the Sun, along the axes of
// astro.js.
import { add, dot, len, mul } from './math.js';

/** A light-year, in km. */
export const LY = 9.4607304725808e12;
/** Astronomers compare stars by how bright they would look from so many light-years away. The Sun would look like the second number. */
const STANDARD = 32.6156,
  SUN = 4.83;
/** Speeds in starmoves.bin are in fiftieths of a km a second. This makes them light-years a year. */
export const STEP = 1 / 50 / 299792.458;

/** How bright something looks from `away` light-years, if it looks like `mag` from `ly` light-years. The scale is that of stars, so less is more. */
export const seenFrom = (mag, ly, away) => mag + 5 * Math.log10(Math.max(away, 1e-7) / ly);
/** How bright the Sun looks from so many light-years away. */
export const sunFrom = away => seenFrom(SUN, STANDARD, away);

/** When something that is at `at` and moves `way` a year comes closest to us, in years from now, and how close: { years, ly }. Null if it stays put. */
export function closest(at, way) {
  const speed = dot(way, way);
  if (!speed) return null;
  const years = -dot(at, way) / speed;
  return { years, ly: len(add(at, mul(way, years))) };
}
/** How fast it moves away from us, in km a second. Less than 0 if it comes closer. */
export const leaving = (at, way) => (dot(at, way) / len(at)) * 299792.458;
