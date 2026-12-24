// What a rocket stands on and next to: a table over a ditch for the fire, a tower to reach it by, and masts that catch the lightning. Or a ship. No
// two of them are alike, so this is only a sketch. In meters from the middle of the pad: x is the way that the rocket leans over, and z is up.
import { clay } from './clay.js';
import { tallOf, wideOf } from './rockets.js';
import { clamp } from './math.js';

/** A mast of struts, square, so high and so wide, with `x` and `y` for its middle. */
function lattice(tool, x, y, high, half, thick, step, { floors = false } = {}) {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * half, y + b * half]),
    levels = Math.max(2, Math.round(high / step)),
    at = (k, level) => [...corners[(k + 4) % 4], (level / levels) * high];
  for (let k = 0; k < 4; k++) tool.strut(at(k, 0), at(k, levels), thick, 'girder', 4);
  for (let level = 0; level < levels; level++)
    for (let k = 0; k < 4; k++) {
      tool.strut(at(k, level + 1), at(k + 1, level + 1), thick * 0.7, 'girder', 4);
      tool.strut(level % 2 ? at(k, level) : at(k + 1, level), level % 2 ? at(k + 1, level + 1) : at(k, level + 1), thick * 0.55, 'girder', 4);
      if (floors && !k && level % 2) tool.slab([x, y, at(0, level + 1)[2]], [half * 0.96, half * 0.96, 0.09], 'dark');
    }
}

/** How large a ship is that rockets leave from, from its middle, in meters: half as long, half as wide, and how high its deck is above the water. */
export const SHIP = [80, 20, 6];
function shipOf(tool) {
  const [long, wide, high] = SHIP;
  tool.slab([0, 0, -high / 2], [long, wide, high / 2], 'gray');
  tool.slab([-1.5, 0, 0.04], [long * 0.74, wide * 0.86, 0.04], 'dark'); // what the fire may touch
  tool.slab([long * 0.965, 0, 0.9], [long * 0.03, wide * 0.94, 0.9], 'white');
  // The bridge is at one end, as far away from the fire as it can be.
  for (const [x, z, a, b, h, paint] of [[-0.88, 3.4, 8.4, 0.88, 3.4, 'white'], [-0.9, 9.2, 6.6, 0.8, 2.4, 'white'], [-0.9, 13, 5.4, 0.9, 1.4, 'white'], [-0.89, 13.2, 5.6, 0.86, 0.62, 'black'], [-0.915, 16.6, 1.5, 0.09, 2.2, 'red']])
    tool.slab([x * long, 0, z], [a, b * wide, h], paint);
  tool.strut([-0.87 * long, 0, 14], [-0.87 * long, 0, 26], 0.22, 'white', 6);
  tool.strut([-0.87 * long, -3.4, 21], [-0.87 * long, 3.4, 21], 0.12, 'white', 5);
}

/** The pad of a rocket, as one shape for the graphics card, how `wide` its concrete is, and where its three brightest `lamps` are. `afloat` is for those that leave from a ship. */
export function padOf(shape, { afloat = false, stand = 4 } = {}) {
  const tool = clay(),
    tall = tallOf(shape),
    half = wideOf(shape) / 2,
    r = shape.stages[0].wide / 2,
    wide = clamp(tall * 0.85, 16, 78);
  if (afloat) shipOf(tool);
  // The table: four feet, and a ring that the rocket stands on, with a hole for the fire.
  tool.lathe([[stand - 0.7, r * 0.86], [stand - 0.7, half + 1.6], [stand - 0.05, half + 1.4], [stand - 0.05, r * 0.86], [stand - 0.7, r * 0.86]], 'girder', { sides: 32 });
  for (let i = 0; i < 4; i++) tool.around(45 + i * 90, 0, 0, () => tool.slab([half + 0.9, 0, (stand - 0.7) / 2], [0.5, 0.5, (stand - 0.7) / 2], 'concrete'));
  const x = -(half + 2.2 + tall * 0.055),
    side = clamp(tall * 0.05, 0.6, 4.6);
  if (tall < 32) {
    // A small one is lifted up by an arm, which then leans back a little.
    tool.strut([-half - 0.4, 0, 1], [x - tall * 0.1, 0, tall * 0.86], 0.32, 'girder', 6);
    for (const y of [-0.8, 0.8]) tool.strut([-half - 0.4, y, 1], [x - tall * 0.1, y * 0.5, tall * 0.86], 0.14, 'girder', 4);
    for (let i = 1; i < 9; i++) {
      const u = i / 9,
        px = -half - 0.4 + (x - tall * 0.1 + half + 0.4) * u,
        z = 1 + (tall * 0.86 - 1) * u;
      tool.strut([px, -0.8 + 0.4 * u, z], [px, 0.8 - 0.4 * u, z], 0.09, 'girder', 4);
    }
  } else {
    lattice(tool, x - side, 0, stand + tall * 1.06, side, side * 0.055 + 0.06, side * 1.55, { floors: true });
    for (const share of [0.38, 0.62, 0.86]) {
      // Arms that reach out to it, and stop short.
      const z = stand + tall * share,
        long = -x - half * 0.9 - 1.4;
      tool.slab([x + long / 2, 0, z], [long / 2, 0.7, 0.16], 'dark');
      for (const y of [-0.7, 0.7]) {
        tool.strut([x, y, z + 1.6], [x + long, y, z + 1.6], 0.07, 'girder', 4);
        for (let i = 0; i < 5; i++) tool.strut([x + (long * i) / 5, y, z], [x + (long * (i + 1)) / 5, y, z + 1.6], 0.06, 'girder', 4);
      }
    }
  }
  if (!afloat && tall > 28)
    for (const [a, b] of [[-1, -1], [-1, 1]]) {
      const high = tall * 1.32;
      lattice(tool, a * wide * 0.8, b * wide * 0.8, high * 0.86, 1.1, 0.09, 4.4);
      tool.strut([a * wide * 0.8, b * wide * 0.8, high * 0.86], [a * wide * 0.8, b * wide * 0.8, high], 0.14, 'white', 5);
    }
  if (!afloat && tall > 28) {
    // Tanks for what is still to be filled in, and for the water that keeps the pad cool.
    for (const [turn, far, size] of [[152, 0.84, 1], [205, 0.88, 0.8]]) {
      const big = clamp(tall * 0.075, 2, 6) * size;
      tool.around(turn, wide * far, 0, () => {
        tool.lathe(Array.from({ length: 13 }, (_, i) => [big * 1.25 - big * Math.cos((i / 12) * Math.PI), Math.max(0.01, big * Math.sin((i / 12) * Math.PI))]), 'white', { sides: 32, soft: true });
        tool.strut([0, 0, 0], [0, 0, big * 0.6], big * 0.4, 'gray', 10);
      });
    }
  }
  const high = tall * 1.32 * 0.86;
  let lamps = [[-wide * 0.9, -wide * 0.8, 6], [-wide * 0.9, wide * 0.8, 6], [x - tall * 0.1, 0, tall * 0.86]];
  if (tall >= 32) lamps[2] = [x - side, 0, stand + tall * 1.06 + 1];
  if (tall > 28) lamps = [[-wide * 0.8, -wide * 0.8, high], [-wide * 0.8, wide * 0.8, high], lamps[2]];
  if (afloat) lamps = [[-0.87 * SHIP[0], 0, 26], [SHIP[0] * 0.96, 0, 3], lamps[2]];
  return { mesh: tool.done(), wide, lamps };
}
