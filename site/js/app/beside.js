// Flying up to a spacecraft, and what the Sun does there.
import { state, scene, changed, narrow } from './state.js';
import { time, setTime, setRate, MIN } from './time.js';
import { fly } from './navigate.js';
import { known } from './know.js';
import { AIMS } from './webb.js';
import { CLOSE, sunlightAt } from '../attitude.js';
import { beside as focusOf } from '../scene/beside.js';
import { earth, dayTurn } from '../astro.js';
import { DEG, RAD, apply, clamp, dot, mix, mul, sub, transpose, unit } from '../math.js';

/** Can we fly up to it? By its number among the satellites, or its key among the spacecraft. */
export const canFlyUp = id => Object.hasOwn(CLOSE, id);
/** What there is to say about a craft up close, once that is here. */
export const upClose = id => known.about?.beside.UP_CLOSE[id];

/** A direction in the axes of a craft, as degrees to the left of straight ahead and degrees up, and back. */
const anglesTo = v => [Math.atan2(v[1], v[0]) * DEG, Math.asin(clamp(v[2], -1, 1)) * DEG],
  toward = ([lon, lat]) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];

let tries = 0,
  dark = null;
/** Until when a craft is in the dark, if we skipped ahead to when it is not. */
export const skipped = id => (dark?.id === id ? dark.until : 0);
/** Fly up to a craft, or to one of its parts. */
export async function flyBeside({ id, part }) {
  const { beside, camera } = scene,
    here = () => state.pick?.beside?.id === id && state.pick.beside.part === part,
    there = camera.view.focus?.startsWith(focusOf(id));
  Object.assign(beside.aims, AIMS);
  beside.fetch(id).then(model => (changed(), model.whole)).then(changed, changed); // if that fails, the card says why
  if (!beside.sunFrom(id, time.ms)) {
    // Its orbit is still being worked out.
    if (tries++ < 80) setTimeout(() => here() && flyBeside({ id, part }), 100);
    return;
  }
  tries = 0;
  if (time.rate > 600) setRate(60); // the Earth would race by
  if (!there) {
    const sun = await sunTimes(id, time.ms);
    if (!here()) return;
    if (sun?.rises && time.live && !(sun.lit && (sun.sets ?? Infinity) > time.ms + 2 * MIN)) {
      dark = { id, until: sun.rises };
      setTime(sun.rises + 7 * MIN, 1, null, focusOf(id)); // there is little to see in the dark
    }
    changed();
  }
  const spot = beside.parts[id]?.[part],
    [lon, lat] = spot ? (spot.from ?? sunnySide(id)) : bestSide(id),
    wide = narrow() ? 1.9 : 1,
    size = spot ? spot.size * 2.3 : CLOSE[id].far;
  fly({ mode: 'world', focus: focusOf(id, spot && part), up: focusOf(id), k: 1, dist: (size * wide) / 1000, lon, lat, fov: 42, aside: 1, roll: 0 }, there ? 2.6 : 6);
}
/** Of the good sides to see a craft from, the one where the Sun lights up most of it. */
function bestSide(id) {
  const sun = scene.beside.sunFrom(id, time.ms);
  return CLOSE[id].sides.map(side => [dot(toward(side), sun), side]).sort((a, b) => b[0] - a[0])[0][1];
}
/** Nearly the way the sunlight comes from, for things that turn to face it. */
function sunnySide(id) {
  const [lon, lat] = anglesTo(scene.beside.sunFrom(id, time.ms));
  return [lon + 32, clamp(lat + 8, -60, 70)];
}

let lately = null;
/**
 * When the Sun next rises and sets for something that circles the Earth: { lit, rises, sets, until }. Either can be null: some orbits stay
 * in the light for weeks. `dawn` is where the Sun comes up, in the axes of the craft, and `period` how long one orbit takes. Null for craft
 * that never pass through Earth's shadow.
 */
export async function sunTimes(id, ms) {
  if (lately?.id === id && ms >= lately.from && ms < lately.until) return lately;
  const i = state.data.satellites?.id.indexOf(+id) ?? -1,
    loop = i >= 0 && (await scene.satellites.ask({ do: 'loop', i, ms }));
  if (!loop) return null;
  const { path, period } = loop,
    n = path.length / 3 - 1,
    sun = unit(mul(earth(ms), -1)),
    turn = dayTurn(ms),
    at = x => {
      const k = Math.min(Math.floor(x), n - 1),
        p = j => path.subarray(j * 3, j * 3 + 3);
      return apply(turn, mix(p(k), p(k + 1), x - k));
    },
    lit = x => sunlightAt(at(x), sun)[0] > 0.5,
    found = { rises: null, sets: null, dawn: null };
  for (let k = 0; k < n; k++) {
    const [a, b] = [lit(k), lit(k + 1)];
    if (a === b || found[b ? 'rises' : 'sets']) continue;
    let low = k,
      high = k + 1;
    for (let j = 0; j < 12; j++) {
      const middle = (low + high) / 2;
      if (lit(middle) === a) low = middle;
      else high = middle;
    }
    found[b ? 'rises' : 'sets'] = ms + (period * high) / n;
    if (b) {
      const p = at(high),
        craft = { up: unit(p), along: unit(sub(at(Math.min(high + 0.5, n)), at(high - 0.5))), sun, from: p, ms: found.rises };
      found.dawn = apply(transpose(scene.beside.turnOf(id, craft)), sun);
    }
  }
  lately = { id, from: ms, period, lit: lit(0), ...found, until: Math.min(found.rises ?? Infinity, found.sets ?? Infinity, ms + period / 2) };
  return lately;
}
/** What we last found out about that, for the card, which cannot wait. It asks again when the answer has run out. */
export function sunNow(id) {
  if (!/^\d/.test(id)) return null; // far from home, it never sets
  if (lately?.id === id && time.ms >= lately.from && time.ms < lately.until) return lately;
  if (!sunNow.asked) {
    sunNow.asked = true;
    sunTimes(id, time.ms).then(sun => {
      setTimeout(() => (sunNow.asked = false), sun ? 0 : 5000); // with no answer, it is no use to ask again at once
      changed();
    });
  }
  return lately?.id === id ? lately : null;
}
/** Watch the Sun come up behind a craft. It takes about twenty seconds. */
export function watchSunup() {
  const { id } = state.pick.beside;
  if (lately?.id !== id || !lately.rises) return;
  const { rises: next, period, dawn } = lately,
    rises = next - period > Date.now() ? next - period : next; // if we skipped ahead past one, that will do
  setTime(rises - 60e3, 5, null, focusOf(id), ms => (ms < rises + 60e3 ? 5 : 1));
  // Stand on the dark side, a little off the line, so that the Sun comes up over the edge of the Earth where nothing is in its way.
  const { far, gap } = CLOSE[id],
    away = far * (narrow() ? 1.9 : 1),
    [lon, lat] = anglesTo(mul(dawn, -1)),
    [aside, below] = gap.map(m => Math.atan(m / away) * DEG);
  fly({ focus: focusOf(id), lon: lon + aside, lat: lat - below, dist: away / 1000 }, 3);
}
