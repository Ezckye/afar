// Where the clouds near the ground are. How many there are and how high they float comes from the weather of the day, and where each one is, is made up. gl/clouds.js draws them from the same numbers.
import { DOTS, SIDE } from './dots.js';
import { smooth } from './math.js';

/** The map of them repeats after so many clouds. */
export const ACROSS = 23;
/** It is made of dots in three sizes: how many of them there are across, how much they count, and where they are taken from. */
export const SIZES = [
  [ACROSS, 0.6, 3],
  [ACROSS * 3 - 5, 0.28, 50],
  [ACROSS * 7 + 4, 0.12, 60],
];
/** Where the middle of them all is, and how far from it they usually are. So it can be said how much of the map lies higher than a value. */
export const MIDDLE = 0.492,
  SPREAD = 0.16;
const bend = f => f * f * f * (f * (f * 6 - 15) + 10),
  rest = (x, n) => ((x % n) + n) % n;
/** What the map says at a spot, both ways as shares of its width: from 0 to 1, and spread evenly. A cover of 30 % is where it says 0.7 or more. */
export function cloudAt(x, y) {
  let sum = 0;
  for (const [n, much, from] of SIZES) {
    const [px, py] = [x * n, y * n],
      [ix, iy] = [px, py].map(Math.floor),
      [fx, fy] = [bend(px - ix), bend(py - iy)],
      at = (i, j) => DOTS[(rest(iy + j, n) + from) * SIDE + rest(ix + i, n) + from] / 255;
    sum += much * ((at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy);
  }
  return 1 / (1 + Math.exp((-1.702 * (sum - MIDDLE)) / SPREAD));
}
/** How far inside a cloud a spot over the ground is: { cover, wide, moved }, with lengths in meters. Less than 0 is clear sky. */
export const inside = ({ cover, wide, moved }, [e, n]) => cloudAt((e + moved[0]) / (wide * ACROSS), (n + moved[1]) / (wide * ACROSS)) - (1 - cover);
/** How much of the Sun a cloud takes away from a spot on the ground, from 0 to 1. `sunny` is how far one has to go, for each meter up, to follow a ray toward the Sun. */
export const shadeAt = (cloud, [e, n], sunny, high = 0) => (high >= cloud.top ? 0 : smooth(0, 0.22, inside(cloud, [e, n].map((x, i) => x + sunny[i] * Math.max(0, (cloud.low + cloud.top) / 2 - high)))));
