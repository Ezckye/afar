// What there is to say about each thing: the texts, and the measurements behind them. Nothing needs them while the page opens, so
// they are fetched just after. Until they are here, cards say a little less.
import { changed } from './state.js';
import { local } from '../feeds.js';
import { makePlates } from '../plates.js';

export const known = {
  /** The modules in about/, by name, once they are here. */
  about: null,
  /** What a star is called by its constellation: [letter or number, constellation], by its place in the list of stars. */
  letters: new Map(),
  /** How many planets are known around a star. */
  planets: new Map(),
  /** The stars near us that are too faint to see from here. They come after all the others. See make-neighbors.py. */
  neighbors: [],
  /** How the stars move: three numbers each. Null until it is here. */
  moves: null,
  /** Names on the ground of other worlds, as they are in data/names.json. */
  places: null,
  /** The plates of the Earth's crust. See plates.js. */
  plates: null,
  /** The Earth's volcanoes, from the Smithsonian. */
  volcanoes: [],
  /** Great storms of the past, with their paths. Those whose path is missing are left out. */
  storms: [],
  /** Every planet of another star that is known, once something needed them. See exo.js. */
  worlds: null,
  /** Distance in light-years, spectral class, size class and number in the Hipparcos catalogue. See make-facts.py. */
  star: () => ({}),
};

const TEXTS = {
  light: () => import('../about/light.js'),
  stars: () => import('../about/stars.js'),
  objects: () => import('../about/objects.js'),
  constellations: () => import('../about/constellations.js'),
  craft: () => import('../about/craft.js'),
  worlds: () => import('../about/worlds.js'),
  directory: () => import('../about/directory.js'),
  landmarks: () => import('../about/landmarks.js'),
  eclipses: () => import('../about/eclipses.js'),
  beside: () => import('../about/beside.js'),
  showers: () => import('../about/showers.js'),
  quakes: () => import('../about/quakes.js'),
  plates: () => import('../about/plates.js'),
  cyclones: () => import('../about/cyclones.js'),
  volcanoes: () => import('../about/volcanoes.js'),
  icebergs: () => import('../about/icebergs.js'),
  fires: () => import('../about/fires.js'),
  exo: () => import('../about/exo.js'),
  rocks: () => import('../about/rocks.js'),
  flybys: () => import('../about/flybys.js'),
  comets: () => import('../about/comets.js'),
  small: () => import('../about/small.js'),
  holes: () => import('../about/holes.js'),
  galaxies: () => import('../about/galaxies.js'),
  collide: () => import('../about/collide.js'),
  swap: () => import('../about/swap.js'),
  suns: () => import('../about/suns.js'),
  echo: () => import('../about/echo.js'),
  jump: () => import('../about/jump.js'),
  mine: () => import('../about/mine.js'),
  words: () => import('../about/words.js'),
  ripples: () => import('../about/ripples.js'),
  toss: () => import('../about/toss.js'),
  elsewhere: () => import('../about/elsewhere.js'),
  through: () => import('../about/through.js'),
  life: () => import('../about/life.js'),
  rings: () => import('../about/rings.js'),
  lights: () => import('../about/lights.js'),
  burst: () => import('../about/burst.js'),
  street: () => import('../about/street.js'),
  umbra: () => import('../about/umbra.js'),
  boost: () => import('../about/boost.js'),
  eyes: () => import('../about/eyes.js'),
  sunless: () => import('../about/sunless.js'),
  loose: () => import('../about/loose.js'),
  aboard: () => import('../about/aboard.js'),
  postcard: () => import('../about/postcard.js'),
  outward: () => import('../about/outward.js'),
  spotted: () => import('../about/spotted.js'),
  fulls: () => import('../about/fulls.js'),
  heart: () => import('../about/heart.js'),
  grains: () => import('../about/grains.js'),
  mirror: () => import('../about/mirror.js'),
  visitor: () => import('../about/visitor.js'),
  wake: () => import('../about/wake.js'),
  tour: () => import('../about/tour.js'),
  liftoffs: () => import('../about/liftoffs.js'),
  news: () => import('../about/news.js'),
  ascent: () => import('../about/ascent.js'),
  lookout: () => import('../about/lookout.js'),
  rockets: () => import('../about/rockets.js'),
  spaceports: () => import('../about/spaceports.js'),
};
/** Something we can do without. */
const maybe = (promise, instead) => promise.catch(e => (console.warn('afar:', e.message), instead));
async function fetchAll() {
  const [facts, details, neighbors, moves, places, plates, volcanoes, storms, ...texts] = await Promise.all([
    local.starFacts(),
    local.starDetails(),
    local.neighbors(),
    local.starMoves(),
    local.names(),
    local.plates(),
    maybe(local.volcanoes(), []),
    maybe(local.cyclones(), { paths: {} }),
    ...Object.values(TEXTS).map(load => load()),
  ]);
  const v = new DataView(facts),
    all = facts.byteLength / 8;
  Object.assign(known, { neighbors, moves });
  known.star = i => {
    const [name, , , ly, , , kind, size] = neighbors[i - all] ?? [];
    if (name) return { name, ly, kind, size, hip: 0 };
    const o = i * 8,
      far = v.getUint16(o, true);
    return {
      ly: far ? 2 ** (far / 4000) : null,
      kind: v.getUint8(o + 2),
      size: v.getUint8(o + 3),
      hip: v.getUint32(o + 4, true),
    };
  };
  for (const [i, letter, constellation] of details.names) known.letters.set(i, [letter, constellation]);
  known.planets = new Map(details.planets);
  known.places = places;
  known.plates = makePlates(plates);
  known.about = Object.fromEntries(Object.keys(TEXTS).map((name, i) => [name, texts[i]]));
  known.volcanoes = volcanoes;
  known.storms = known.about.cyclones.GREAT.flatMap(s => (storms.paths[s.key] ? [{ ...s, id: s.key, great: true, path: storms.paths[s.key] }] : []));
  changed();
}
/** On a bad connection one of those files may get lost, so try a few times, each after a longer wait. */
async function patiently(pause = 2e3) {
  try {
    await fetchAll();
  } catch (e) {
    console.warn('afar: descriptions:', e.message);
    if (pause > 40e3) throw e;
    await new Promise(done => setTimeout(done, pause));
    await patiently(pause * 3);
  }
}
let learning;
/** Fetch all that. Ask as often as you like: it happens once, or again if it failed. */
export const learn = () => (learning ??= patiently().catch(() => (learning = null)));
