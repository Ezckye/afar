// Everything in the sky that can be opened: each star, nebula, cluster, galaxy and constellation. What it is called, and how to
// look at it.
import { state, scene } from './state.js';
import { known } from './know.js';
import { constellationAt } from './webb.js';
import { clamp, dot, fromSky } from '../math.js';
import { fold } from '../place.js';

const GREEK = Object.fromEntries(
  'α alpha β beta γ gamma δ delta ε epsilon ζ zeta η eta θ theta ι iota κ kappa λ lambda μ mu ν nu ξ xi ο omicron π pi ρ rho σ sigma τ tau υ upsilon φ phi χ chi ψ psi ω omega'
    .match(/\S+ \S+/g)
    .map(pair => pair.split(' ')),
);
const RAISED = [...'⁰¹²³⁴⁵⁶⁷⁸⁹'];
const constellation = id => scene.sky.constellations?.find(c => c.id === id);

/** Two stars so close together that they share a letter or a number are told apart as A, the brighter one, and B. */
let twins = null;
function twin(i) {
  if (!twins && known.letters.size) {
    twins = new Map();
    const groups = new Map();
    for (const [n, pair] of known.letters) groups.set(pair.join(), [...(groups.get(pair.join()) ?? []), n]); // they come in order of brightness
    for (const [a, b, more] of groups.values())
      if (b !== undefined && more === undefined && dot(scene.sky.stars[a].dir, scene.sky.stars[b].dir) > 0.99999) twins.set(a, ' A').set(b, ' B');
  }
  return twins?.get(i) ?? '';
}
/** "τ Ceti", "ε¹ Lyrae", "61 Cygni A": a star's letter or number, and whose it is. */
export function byLetter(i) {
  const [letter, id] = known.letters.get(i) ?? [],
    of = letter && constellation(id)?.of;
  return of && `${letter.replace(/(\D)(\d)/g, (_, before, digit) => before + RAISED[digit])} ${of}${twin(i)}`;
}
let names = null,
  readFrom = null;
const properName = i => {
  if (readFrom !== scene.sky.names) {
    readFrom = scene.sky.names;
    names = new Map(readFrom);
  }
  return names?.get(i) ?? known.star(i).name;
};
/** The best name a star has. Of the 25,000 only about 450 have one of their own. `until` is what to say until we know. */
export const starName = (i, until = 'A star') => {
  const { hip } = known.star(i);
  return properName(i) ?? byLetter(i) ?? (hip ? `HIP ${hip}` : until);
};
/** Give the picture the letters and numbers of the stars without a name. */
export function nameStars() {
  scene.sky.letters = [...known.letters.keys()].filter(i => !properName(i)).map(i => [i, byLetter(i)]);
}
/** What about/stars.js needs to describe one. */
export const starFacts = i => ({
  ...known.star(i),
  name: properName(i),
  code: known.letters.get(i)?.join(' '),
  mag: scene.sky.stars[i].mag,
  planets: known.planets.get(i),
});

/** Each makes a spot to open from the place of a star, an object or a constellation in its list. */
const SPOT = {
  star(i, until) {
    const { ra, dec, dir } = scene.sky.stars[i];
    return {
      star: i,
      get name() {
        return starName(i, until);
      },
      ra,
      dec,
      dir,
      fov: 8,
    };
  },
  thing(i) {
    const [name, , , ra, dec, size] = state.data.objects[i];
    return { thing: i, name, ra, dec, dir: fromSky(ra, dec), size, fov: clamp(((size || 10) / 60) * 1.7, 0.12, 14) };
  },
  con(i) {
    const { name, ra, dec, dir } = scene.sky.constellations[i];
    return { con: i, name, ra, dec, dir, fov: 42 };
  },
};
/** From { star }, { thing } or { con } to something `choose` can open, or null if it is none of these. */
export function spotFor(on) {
  const kind = Object.keys(SPOT).find(k => on[k] !== undefined);
  return kind ? { spot: SPOT[kind](on[kind]) } : null;
}

/** The star, object or constellation of this name at this place, for links that only tell those two. */
export function spotAt(ra, dec, name) {
  const dir = fromSky(ra, dec),
    within = (d, degrees) => dot(d, dir) > Math.cos((degrees * Math.PI) / 180),
    same = other => fold(other) === fold(name);
  const con = scene.sky.constellations?.findIndex(c => same(c.name) && within(c.dir, 0.1)) ?? -1;
  if (con >= 0) return SPOT.con(con);
  const thing = state.data.objects?.findIndex(([n, , , a, d]) => same(n) && within(fromSky(a, d), 0.01)) ?? -1;
  if (thing >= 0) return SPOT.thing(thing);
  // Stars are listed from the brightest, so the first one here is the one that was meant.
  const star = scene.sky.stars?.findIndex(s => within(s.dir, 0.004)) ?? -1;
  return star >= 0 ? SPOT.star(star, name) : null;
}

/** Which constellation each nebula, cluster and galaxy is in. Worked out once, the first time it matters. */
let homes = null;
/** The best-known things in a constellation, by their place in the list of objects. */
export function thingsIn(con, most = 6) {
  const { objects } = state.data,
    { id } = scene.sky.constellations[con];
  if (!objects || !scene.sky.things) return [];
  homes ??= objects.map(([, , , ra, dec]) => scene.sky.constellations[constellationAt({ ra, dec }).i]?.id);
  return scene.sky.things
    .filter(t => homes[t.i] === id)
    .sort((a, b) => a.level - b.level || a.mag - b.mag)
    .slice(0, most)
    .map(t => t.i);
}
/** Its brightest star, or -1 while we don't know. */
export function brightestIn(con) {
  const { id } = scene.sky.constellations[con];
  for (const [i, [, of]] of known.letters) if (of === id) return i; // they are in order of brightness
  return -1;
}

let index = null;
/** The ways to write each star's letter or number: "tau ceti", "tau cet", "τ cet". Built the first time someone searches.
    Stars that share a letter are found without their number too: "epsilon lyrae" for ε¹ Lyrae. */
export function lettered() {
  if (index || !known.letters.size) return index ?? [];
  index = [...known.letters].map(([i, [letter, id]]) => {
    const [, plain, n = ''] = letter.match(/^(\D+)(\d)$/) ?? [0, letter],
      word = GREEK[plain] ?? plain,
      letters = [plain, word, word.slice(0, 3)].flatMap(l => (n ? [l, l + n, `${l} ${n}`] : [l]));
    return { i, ways: [constellation(id)?.of ?? '', id].flatMap(of => letters.map(l => fold(`${l} ${of}`))) };
  });
  return index;
}
