// What a planet of another star may look like. Nobody has seen one from close by, so its color follows from how hot it is, how large, and
// what light it gets, and the rest is left to chance. But the same planet always looks the same.
import { CLOUDS, LAVA, LIVING } from '../gl/aliens.js';
import { chanceOf, inZone } from '../exo.js';
import { TAU, clamp, lerp, mix, mul, smooth } from '../math.js';
import { glowOf } from './light.js';

const paint = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
/**
 * Planets that are clouds all the way down, by how hot they are, in kelvins: the dark belts, the bright zones, the mist over both, storms, and
 * the rim. Then how strong the contrast is, how many bands there are, how wild the weather, and how much haze lies over it. After Sudarsky and
 * others, 2003: clouds of ammonia where it is coldest, then water, then a clear blue sky, then darkness, and clouds of molten sand.
 */
const GIANTS = [
  [45, '#4f93ad', '#a4d0da', '#79b4cc', '#e2f2f4', '#7fc4e6', 0.1, 4.5, 0.8, 0.5],
  [105, '#86573a', '#ead9bb', '#c08a5a', '#b9532f', '#9fb4cc', 0.44, 8.5, 1.25, 0],
  [165, '#a78a70', '#f3ebdb', '#d9c09c', '#fbf6ea', '#a8bcd4', 0.38, 7.5, 1.3, 0.1],
  [250, '#7f9ab6', '#f4f8fa', '#bfd0e0', '#ffffff', '#86b4e8', 0.4, 7, 1.5, 0.1],
  [400, '#1c3c7c', '#5a86c4', '#2f5a9e', '#a8c6ea', '#6aa2f0', 0.2, 5, 1, 0.4],
  [700, '#141b30', '#3d4a6c', '#27304a', '#5a6a90', '#4a72c0', 0.26, 5, 1, 0.3],
  [1000, '#15110f', '#43372f', '#2b221e', '#5c4a3c', '#54505a', 0.42, 5, 1.2, 0.1],
  [1400, '#2a201c', '#776250', '#4c3a2e', '#8d7660', '#6a5648', 0.5, 4.5, 1.3, 0],
  [2000, '#33221a', '#8c705a', '#573d2c', '#a68a70', '#8a5a3c', 0.5, 4, 1.3, 0],
];
/** The same for smaller ones, which are mostly haze. There are two or three to choose from for each. */
const HAZY = [
  [60, '#6ba7bb', '#b4dbe2', '#8dc2d2', '#ffffff', '#8fd0ea', 0.08, 4, 0.8, 0.6],
  [240, ['#86adc0', '#9aa9bd', '#7fb5b0'], ['#e2edf0', '#e6e8ee', '#d5ebe4'], ['#b2cdd8', '#c4cad8', '#a8d0c8'], '#ffffff', '#9ccaf0', 0.16, 5, 1.1, 0.4],
  [480, ['#ab8e6c', '#7c8aa6', '#a07f86'], ['#e0cda8', '#c0cbdb', '#d8bfc0'], ['#c8ad86', '#a0adc4', '#be9fa4'], '#f0e4cc', '#c8b8a4', 0.12, 4.5, 0.9, 0.6],
  [900, ['#5b5560', '#6a5348', '#4c5a66'], ['#a19aa4', '#b0937f', '#8f9fac'], ['#7d7682', '#8c7060', '#6c7c8a'], '#b8aeb0', '#8a8490', 0.18, 4.5, 1, 0.4],
  [1500, '#40302a', '#93786a', '#665045', '#a88c7c', '#8a6a56', 0.35, 4, 1.2, 0.1],
];
/** Bare ground, in colors that rock and ice come in: hot, warm or cold. */
const ROCKS = [
  ['#7d7269', '#8d6f57', '#6a6663', '#9a8468', '#5b4a42', '#8a5a44'],
  ['#a3886c', '#96795c', '#8b8178', '#b0885e', '#a0624a', '#7f8076'],
  ['#c9ccd0', '#d8cdbd', '#b7c3cc', '#cdb9a2', '#dfe4e6', '#a9b2ba'],
];
/** Maps of our own that can stand in for one, with the numbers that bring each to a middling gray. */
const LENT = {
  mercury: { gain: [1.44, 1.34, 1.22], steep: 0.5, relief: true },
  moon: { gain: [1.79, 1.75, 1.62], steep: 0.62, relief: true },
  callisto: { gain: [1.102, 0.996, 0.839] },
  ganymede: { gain: [1.197, 1.107, 0.973] },
  rhea: { gain: [1.145, 1.123, 1.018] },
  europa: { gain: [1.133, 1.059, 0.89] },
  enceladus: { gain: [1.206, 1.199, 1.181] },
  dione: { gain: [1.086, 1.08, 1.044] },
};
const FITS = [
  ['mercury', 'moon', 'mercury'],
  ['mercury', 'callisto', 'moon'],
  ['europa', 'ganymede', 'callisto', 'rhea', 'enceladus', 'dione'],
];

/** The light of a star, as eyes that are used to it would see it: far less red than it is. */
export function lampOf(star) {
  const hue = star.dead === 'pulsar' ? [0.8, 0.9, 1] : glowOf(clamp(star.kelvin, 1800, 20000)).map(v => v ** 0.2),
    bright = hue[0] * 0.2126 + hue[1] * 0.7152 + hue[2] * 0.0722;
  return mul(hue, lerp(1, 1 / bright, 0.7));
}
/**
 * What something this hot glows with by itself: red at first, and white-hot in the end. Next to sunlight that only shows on the hottest, but far
 * from any sun our eyes would get used to the dark, and see it on others too. `from` is how many kelvins it takes.
 */
const embers = (kelvin, from = 1500) => (kelvin > from ? mul(glowOf(clamp(kelvin * 1.12, 1500, 4500)), 2.1 * smooth(from, from + 2000, kelvin) ** 1.7) : [0, 0, 0]);
/** Two whose colors have been measured. Hubble found a deep blue, and Kepler the darkest world that we know. */
const MEASURED = {
  'HD 189733 b': { paint: ['#0d1f52', '#2f62b8', '#1a3f8c', '#7fa6e6'], contrast: 0.3, rim: '#5f97f0' },
  'TrES-2 b': { paint: ['#050506', '#0e0c0d', '#08080a', '#14100f'], contrast: 0.3, rim: '#1a1a20' },
};

/** `air` says whether to give a rocky world air and water, where that could be. */
export function lookOfPlanet(p, { air = inZone(p) } = {}) {
  const by = k => chanceOf(p.name + k),
    pick = (list, k) => (Array.isArray(list) ? list[Math.floor(by(k) * list.length)] : list),
    heat = p.heat ?? (p.kind === 'failed' ? 900 : 150),
    lamp = lampOf(p.system.star),
    seed = [by('x') * 90, by('y') * 90, by('z') * 90],
    // Young ones, and those that are nearly stars, glow by themselves, whichever way they face.
    own = p.kind === 'failed' || (p.kind === 'giant' && p.heat > 1.7 * 278.5 * (p.light ?? 0) ** 0.25),
    common = { lamp, seed, locked: p.locked };
  if (p.kind === 'rocky') {
    if (p.molten)
      return { ...common, kind: LAVA, paint: [paint('#120d0c'), paint('#3a2c27'), [0, 0, 0], [0, 0, 0]], style: [1, 0, 0, 0], ember: [mul([1, 0.1, 0.008], 0.9), mul(mix([1, 0.24, 0.025], [1, 0.46, 0.11], smooth(1500, 2600, heat)), 2.6)].flat(), haze: [0.1, 0.03, 0.01], thick: 0 };
    if (air) return { ...common, ...living(p, by, heat) };
    const cold = heat < 190 ? 2 : heat < 420 ? 1 : 0,
      map = pick(FITS[cold], 'map'),
      lent = LENT[map],
      tint = paint(pick(ROCKS[cold], 'rock')),
      gray = tint[0] * 0.2126 + tint[1] * 0.7152 + tint[2] * 0.0722;
    return { map, relief: lent.relief, steep: lent.steep ?? 0, vivid: 0.25, gain: lent.gain.map((g, i) => g * lamp[i] * lerp(1, tint[i] / gray, 0.85) * (cold === 2 ? 0.95 : 0.85)), glow: 0.0015, east: map === 'moon' ? Math.PI + (by('east') - 0.5) : by('east') * TAU }; // everybody knows the face of our Moon, so show the other one
  }
  const table = p.kind === 'cloudy' ? HAZY : GIANTS,
    // A little to one side, so that two that are equally hot need not be twins.
    kelvin = heat * lerp(0.84, 1.19, by('heat')) * (own ? 0.75 : 1),
    n = clamp(table.findIndex(row => row[0] > kelvin), 0, table.length) || (kelvin > table[0][0] ? table.length : 0),
    [a, b] = [table[Math.max(n - 1, 0)], table[Math.min(n, table.length - 1)]],
    t = a === b ? 0 : (Math.log(kelvin) - Math.log(a[0])) / (Math.log(b[0]) - Math.log(a[0])),
    known = MEASURED[p.name],
    [belts, zones, mist, storm, rim] = known ? [...known.paint, known.rim].map(paint) : [1, 2, 3, 4, 5].map(i => mix(paint(pick(a[i], 'hue')), paint(pick(b[i], 'hue')), t)),
    [contrast, bands, wild, soft] = [6, 7, 8, 9].map(i => lerp(a[i], b[i], t)),
    glow = own ? [embers(heat * 1.15, 850), embers(heat * 1.2, 850)] : [embers(heat * 0.8), embers(heat * 1.22)];
  return {
    ...common,
    locked: p.locked && !own,
    kind: CLOUDS,
    paint: [belts, zones, mist, storm],
    style: [bands * lerp(0.75, 1.35, by('bands')), contrast * lerp(0.8, 1.25, by('contrast')), wild * lerp(0.8, 1.25, by('wild')), soft],
    spots: p.locked ? Math.floor(by('spots') * 2.4) : Math.floor(by('spots') * 6.5),
    ember: glow.flat(),
    haze: mul(rim, 0.32),
    thick: p.kind === 'cloudy' ? 0.011 : 0.006,
    flat: p.locked ? 0 : lerp(0.02, 0.08, by('flat')),
  };
}

/** Land and sea. A world that always shows its star the same face has only one place that is warm, and the rest is ice. */
function living(p, by, heat) {
  const cold = smooth(300, 215, heat),
    dry = by('dry');
  return {
    kind: LIVING,
    paint: [paint(['#6b5138', '#7a4f38', '#5a5648'][Math.floor(by('land') * 3)]), paint(['#b3946a', '#c08a5c', '#9c9276'][Math.floor(by('land') * 3)]), paint(['#0a2338', '#0c2a34', '#101f3c'][Math.floor(by('sea') * 3)]), [1, 1, 1]],
    // How fine the coasts are, how high the sea stands, where the ice begins, and how cloudy it is.
    style: [lerp(1.3, 2.3, by('coast')), lerp(-0.06, 0.13, dry), p.locked ? lerp(-0.35, 0.5, cold) : lerp(-0.1, 0.45, cold), lerp(-0.05, 0.03, by('clouds'))],
    haze: [0.16, 0.3, 0.55],
    thick: 0.006,
    dusk: 0.5,
  };
}
