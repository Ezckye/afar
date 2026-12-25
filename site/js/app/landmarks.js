// Places on the ground with a name: craters, seas and mountains on other worlds, landing sites, and cities, volcanoes and sights on this one.
// They are gathered once the page is open, and handed to the picture to write on the map.
import { state, scene, changed } from './state.js';
import { known, learn } from './know.js';
import { local } from '../feeds.js';
import { compass } from '../astro.js';
import { angle, clamp, dot } from '../math.js';
import { fold } from '../place.js';
import { radiusOf } from '../scene/worlds.js';
import { dayOf, nextSunrise } from '../daylight.js';
import { markVolcanoes } from './nature.js';

/** Things with an outline are named below it. The rest, like seas and valleys, have their name written across them. */
const OUTLINED = new Set(['AA', 'PE', 'MO', 'TH', 'LG', 'MN']),
  THIN = new Set(['CA', 'CM', 'DO', 'FE', 'FM', 'FO', 'LI', 'RI', 'RU', 'SC', 'SE', 'SU', 'VA', 'VI']); // long, but not wide
const lists = new Map();

/**
 * A landmark has a name, a `world`, a place, `km` across, and what about/landmarks.js needs to describe it. `size` says from how far it
 * is worth naming: as far as a crater that many km wide. `rank` settles who gets the room, and `noted` ones have a story.
 */
function gather() {
  const { SIGHTS, LANDINGS, EARTH } = known.about.landmarks;
  for (const [world, names] of Object.entries(known.places)) {
    const told = SIGHTS[world] ?? {},
      list = names.map(([name, code, lat, lon, km]) => {
        const noted = name in told,
          outlined = OUTLINED.has(code) && !/^(Montes|Tholi)/.test(name);
        return {
          world,
          name,
          code,
          lat,
          lon,
          km,
          noted,
          round: code === 'AA' || code === 'PE',
          kind: outlined ? 'feature' : 'region',
          size: THIN.has(code) && !noted ? km / 2 : km || radiusOf(world), // nobody has said how wide the bright and dark parts of Titan are
          rank: noted ? 4 : 1.5,
        };
      });
    for (const [name, lat, lon, landed, text, craft] of LANDINGS[world] ?? []) {
      const walked = name.startsWith('Apollo');
      list.push({ world, name, lat, lon, landed, text, craft, noted: true, kind: 'landing', size: radiusOf(world) * (walked ? 0.07 : 0.035), rank: walked ? 5 : 3.6 });
    }
    lists.set(world, list);
  }
  const { STORIES } = known.about.volcanoes,
    sights = new Set(EARTH.map(([, , , , , , number]) => number));
  lists.set('earth', [
    ...EARTH.map(([name, lat, lon, km, what, text, number]) => ({
      ...known.volcanoes.find(v => v.number === number),
      ...{ world: 'earth', name, lat, lon, km, what, text, noted: true, kind: 'sight', size: km, rank: 4 },
    })),
    ...known.volcanoes
      .filter(v => !sights.has(v.number))
      .map(v => {
        const [name, story, lat, lon] = STORIES[v.number] ?? [];
        return { ...v, world: 'earth', name: name ?? v.name, also: v.name, story, lat: lat ?? v.lat, lon: lon ?? v.lon, noted: !!story, kind: 'volcano', size: story ? 26 : 9, rank: story ? 3.8 : 1.2 };
      }),
    ...state.data.places.map(([name, region, country, lat, lon, tz, people]) => ({
      world: 'earth',
      name,
      region,
      country,
      lat,
      lon,
      tz,
      people,
      kind: 'city',
      size: 0.055 * Math.sqrt(people || 2e4), // nobody has counted the small ones
      rank: people ? clamp(Math.log10(people) - 4.2, 1, 3) : 0.9,
    })),
  ]);
  for (const list of lists.values()) finish(list);
}
function finish(list) {
  for (const m of list) {
    m.id ??= `${m.world}:${m.name}:${m.lat},${m.lon}`;
    m.up ??= compass(m.lat, m.lon).up;
  }
  scene.names.set(list[0].world, list);
}

let gathering;
/** Put names on the map. Ask as often as you like: it happens once, or again if it failed. */
export const nameGround = () =>
  (gathering ??= learn().then(() => {
    if (known.about) {
      gather();
      markVolcanoes();
      changed();
    } else gathering = null;
  }));

/** The Moon has thousands of small craters that go by a letter. They only matter close by, so that is when we fetch them. */
let lettering;
export function nearMoon() {
  if (!lists.has('moon')) return;
  lettering ??= local.letters().then(
    letters => {
      const list = lists.get('moon'),
        { neighborOf } = known.about.landmarks;
      for (const [name, lat, lon, km] of letters)
        list.push({ world: 'moon', name, near: neighborOf(name), code: 'AA', lat, lon, km, round: true, kind: 'feature', size: km, rank: 0.5 });
      finish(list);
      scene.touch();
    },
    () => (lettering = null),
  );
}

export const landmarksOn = world => lists.get(world) ?? [];
export const everyLandmark = () => [...lists.values()].flat();
/** The one of this name. A few cities share theirs, so those come with a place too. */
export function findLandmark(world, name, lat, lon) {
  const same = landmarksOn(world).filter(m => m.name === name);
  return lat === undefined ? same[0] : same.find(m => Math.abs(m.lat - lat) + Math.abs(m.lon - lon) < 0.02);
}
/** What tells a landmark from all others: its world and name, and its place if that is not enough. */
export const pathTo = m => (findLandmark(m.world, m.name) === m ? [m.world, m.name] : [m.world, m.name, m.lat, m.lon]);

/** The places worth a look around here, nearest first, and how far they are in km. */
export const nearby = (m, most = 4) =>
  landmarksOn(m.world)
    .filter(o => o !== m && (o.noted || o.people > 2e6))
    .map(o => ({ m: o, far: angle(o.up, m.up) * radiusOf(m.world) }))
    .sort((a, b) => a.far - b.far)
    .slice(0, most);

/** The name of a country in the middle of a sentence. */
export const inCountry = country => known.about?.landmarks.inside(country) ?? country;
/** The city closest to somewhere out at sea, and how far it is in km. Null until we know any. */
export function cityNear({ lat, lon }, people = 1e5) {
  const { up } = compass(lat, lon),
    near = landmarksOn('earth').reduce((best, m) => (m.people >= people && (!best || dot(m.up, up) > dot(best.up, up)) ? m : best), null);
  return near && { m: near, far: angle(near.up, up) * radiusOf('earth') };
}

let rising = {};
/** When the Sun next comes up over a landmark, or null if it won't for a long time. The card asks again and again, so remember. */
export function sunrise(m, ms) {
  const key = `${m.id} ${Math.floor(ms / (dayOf(m.world) / 60))}`;
  if (rising.key !== key) rising = { key, at: nextSunrise(m.world, m, ms) };
  return rising.at;
}

/** For searching: names with their accents and capitals taken off, worked out the first time. */
export function folded(m) {
  const { inEnglish } = known.about.landmarks,
    others = () => (m.also ? [m.also, `Mount ${m.also}`, known.about.volcanoes.ALSO[m.number]] : [inEnglish(m)]);
  return (m.folded ??= [m.name, ...others()].filter(Boolean).map(fold));
}
