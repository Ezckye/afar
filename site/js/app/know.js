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
  /** Names on the ground of other worlds, as they are in data/names.json. */
  places: null,
  /** The plates of the Earth's crust. See plates.js. */
  plates: null,
  /** Distance in light-years, spectral class, size class and number in the Hipparcos catalogue. See make-facts.py. */
  star: () => ({}),
};

const TEXTS = {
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
};
async function fetchAll() {
  const [facts, details, places, plates, ...texts] = await Promise.all([
    local.starFacts(),
    local.starDetails(),
    local.names(),
    local.plates(),
    ...Object.values(TEXTS).map(load => load()),
  ]);
  const v = new DataView(facts);
  known.star = i => {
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
  changed();
}
let learning;
/** Fetch all that. Ask as often as you like: it happens once, or again if it failed. */
export const learn = () =>
  (learning ??= fetchAll().catch(e => {
    learning = null;
    console.warn('afar: descriptions:', e.message);
  }));
