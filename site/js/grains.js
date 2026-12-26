// Light comes in grains. How many of them get into an eye or a telescope each second, from something so and so bright. No page, no picture, only sums, so that it can be tested.

/** What there is to look at: its magnitude in green light, where it is (Pluto moves), and how wide it lies on what catches the light, as a part of the picture. */
export const THINGS = {
  sirius: { mag: -1.46, at: [101.287, -16.716], wide: 0.09 },
  andromeda: { mag: 3.44, at: [10.685, 41.269], wide: 0.2, tilt: 0.3 },
  proxima: { mag: 11.13, at: [217.429, -62.68], wide: 0.09 },
  quasar: { mag: 12.9, at: [187.278, 2.052], wide: 0.09 },
  pluto: { mag: 14.5, wide: 0.09 },
  faintest: { mag: 31, at: [53.16, -27.79], wide: 0.09 },
};
/** What catches it, by how wide it is, in meters. An eye forgets after a moment, a camera adds everything up. */
export const TUBES = { eye: 0.007, garden: 0.2, hubble: 2.4, elt: 39 };
/** From something of magnitude 0, through each square meter in a second: 3640 janskys, with 15.1 million grains each, over a sixth of the wavelength. */
export const ZERO = 3640 * 1.51e7 * 0.16;

export const perSecond = (thing, tube = 'eye') => ZERO * 10 ** (-0.4 * THINGS[thing].mag) * Math.PI * (TUBES[tube] / 2) ** 2;
/** How many come while on average `mean` do. `random` is as Math.random. */
export function came(mean, random = Math.random) {
  if (mean > 40) return Math.max(0, Math.round(mean + Math.sqrt(mean) * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())));
  let n = 0;
  for (let p = random(), least = Math.exp(-mean); p > least; p *= random()) n++;
  return n;
}
/** What an address asks for: '', "pluto" or "pluto/hubble". Null if it can't be read. */
export function readGrains(what = '') {
  const [thing = '', tube = 'eye', ...rest] = what ? what.split('/') : ['pluto'];
  return !rest.length && Object.hasOwn(THINGS, thing) && Object.hasOwn(TUBES, tube) ? { thing, tube } : null;
}
export const SOUND = 24000;
/** A dry click, as from a Geiger counter. */
export const click = () => Float32Array.from({ length: 120 }, (_, i) => Math.sin(i * 0.9) * Math.exp(-i / 22) * 0.9);
