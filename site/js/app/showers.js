// Meteor showers: what each has to show from where you are, and playing its best night.
import { state, scene, changed, narrow } from './state.js';
import { time, setTime, goLive, setZone, MIN, HOUR, DAY } from './time.js';
import { fly, setView } from './navigate.js';
import { darkHours } from './tonight.js';
import { SHOWERS, STORMS, bestNear, bestOf, faintest, peakOf, seenFrom, spanOf, stormAt, strength } from '../meteors.js';
import { lookToward } from '../astro.js';
import { nearest, sunHeight } from '../place.js';
import { clamp, smooth } from '../math.js';

/** A shower by its key, like "geminids", or a storm by its shower and year, like "leonids/1966". */
export const isShower = key => Object.hasOwn(SHOWERS, key) || Object.hasOwn(STORMS, key);

/** The peak that comes next, or the one that is going on now. */
export function nextPeak(key) {
  const now = Date.now(),
    peak = peakOf(key, now);
  return peak > now - 1.2 * DAY ? peak : peakOf(key, peak + 370 * DAY);
}
let year = null;
/**
 * The showers of the coming year as seen from the visitor's place, soonest first: [{ key, peak, best }]. `best` is null if they never see it.
 * Working that out takes a moment, so it is done bit by bit. Until then this is null.
 */
export function yearAhead() {
  const { place } = state,
    of = [place.lat, place.lon, Math.floor(Date.now() / DAY)].join();
  if (year?.of === of) return year.list;
  const work = (year = { of, list: null }),
    left = Object.keys(SHOWERS),
    list = [];
  (function some() {
    if (year !== work) return; // they have moved
    const enough = performance.now() + 7;
    while (left.length && performance.now() < enough) {
      const key = left.pop(),
        peak = nextPeak(key);
      list.push({ key, peak, best: bestNear(place, key, peak) });
    }
    if (left.length) return void setTimeout(some, 25);
    work.list = list.sort((a, b) => a.peak - b.peak);
    changed();
  })();
  return work.list;
}
let lately = null;
/** Those worth looking for tonight, the best first: [{ key, count, ms, az, el, peak }]. */
export function showersTonight() {
  const { place } = state,
    dark = darkHours();
  if (!dark) return [];
  const of = [place.lat, place.lon, Math.round(dark.start / (3 * HOUR))].join();
  if (lately?.of !== of) {
    const middle = (dark.start + dark.end) / 2,
      list = [];
    for (const key of Object.keys(SHOWERS)) {
      const peak = peakOf(key, middle),
        [from, to] = spanOf(key, peak),
        best = middle > from && middle < to && bestOf(place, key, dark, peak);
      if (best && best.count >= 0.8) list.push({ key, peak, ...best });
    }
    lately = { of, list: list.sort((a, b) => b.count - a.count) };
  }
  return lately.list;
}
/** The next one that is worth staying up for. */
export const nextGood = (many = 20) => yearAhead()?.find(s => s.best?.count >= many && s.best.dark.end > Date.now());

/** How many one person sees in an hour at a moment, in the show that is on. */
export const countNow = (ms = time.ms) => state.shower?.perHour(ms) ?? 0;

/** What to play, and where to stand for it. */
function plan(pick) {
  const { place } = state,
    storm = STORMS[pick],
    shower = SHOWERS[storm?.of ?? pick];
  if (storm) {
    const { ms } = storm,
      here = storm.wide && lookToward(place, shower.from, ms).el > 12 && sunHeight(place, ms) < -12,
      stand = here ? null : storm.place,
      from = stand ?? place;
    return { pick, storm, shower, stand, best: { ms, ...lookToward(from, shower.from, ms) }, dark: { start: ms - 5 * HOUR, end: ms + 2 * HOUR }, peak: ms, perHour: t => seenFrom(from, shower, stormAt(storm, t), t) };
  }
  const peak = nextPeak(shower.key),
    own = bestNear(place, shower.key, peak),
    // If its spot never gets above the horizon here, go to where it does.
    stand = own?.el > 6 ? null : { ...nearest(state.data.places, clamp(shower.dec, -42, 45), place.lon) },
    from = stand ?? place;
  const best = stand ? bestNear(stand, shower.key, peak) : own;
  return { pick, shower, stand, best, dark: best.dark, peak, perHour: t => seenFrom(from, shower, strength(shower.key, t, peak), t) };
}
/** From when to when to play, and how fast. A shower starts when its spot is well up, and takes under a minute. A storm ends at its worst. */
function span({ storm, shower, stand, best }) {
  if (storm) {
    const before = Math.min(storm.half[0] * 3.2, 200) * MIN,
      top = clamp(before / 22e3, 100, 600);
    return { from: best.ms - before, to: best.ms, pace: ms => clamp((best.ms - ms) / 4500, 1, top) }; // slower and slower, until it is at its own pace
  }
  const { start, end } = best.dark,
    to = Math.min(end, best.ms + 0.8 * HOUR);
  let from = start;
  while (from < best.ms - 1.5 * HOUR && lookToward(stand ?? state.place, shower.from, from).el < 22) from += 10 * MIN;
  const rate = clamp((to - from) / 45e3, 120, 600);
  return { from, to, pace: () => rate };
}
/** Play the best hours of a shower, or the build-up of a storm. Then the clock goes on at its own pace. */
export function watchShower(pick) {
  const show = plan(pick),
    { storm, shower, stand, best, perHour } = show,
    { from, to, pace } = span(show),
    tag = `shower/${pick}`;
  setView('ground');
  state.shower = show;
  setZone((stand ?? state.place).tz);
  scene.meteors.clear();
  scene.meteors.shower = { ...shower, perHour, limit: ms => faintest(stand ?? state.place, ms), stay: storm ? 7 : 40, brief: !!storm };
  if (scene.calm) setTime(best.ms, 0, null, tag);
  else setTime(from, 60, to, tag, ms => (scene.camera.flying ? Math.min(20, pace(ms)) : pace(ms)));
  fly({ mode: 'ground', place: stand, ...facing(show, scene.calm ? best.ms : from + (to - from) * (storm ? 1 : 0.35)) }, 3);
}
export const watchAgain = () => {
  watchShower(state.shower.pick);
  changed(true);
};

/** Look to where their spot is at some moment, with the land below it. From there on the stars turn, and we don't. */
function facing({ stand, shower }, ms) {
  const { az, el } = lookToward(stand ?? state.place, shower.from, ms);
  return { az, alt: clamp(el * 0.55, 15, 31), fov: narrow() ? 84 : 74 };
}
/** What falls on an ordinary night: a few an hour from anywhere, and those of the showers that are on. */
function ordinary() {
  const { place } = state,
    limit = ms => faintest(place, ms),
    any = { faint: 3, stay: 1.2, limit, perHour: ms => 8 * 3 ** (Math.min(6.5, limit(ms)) - 6.5) },
    own = ({ key, peak }) => ({ ...SHOWERS[key], stay: 1.2, limit, perHour: ms => seenFrom(place, SHOWERS[key], strength(key, ms, peak), ms) });
  scene.meteors.ordinary = [any, ...showersTonight().map(own)];
  scene.meteors.ordinary.of = place;
}
/** Once a frame: when the show is over, let the clock go on at its own pace. */
export function followShower() {
  if (state.view === 'ground' && scene.meteors.ordinary.of !== state.place) ordinary();
  if (state.shower && !time.rate && !time.until && time.borrowed && !scene.calm) setTime(time.ms, 1, null, time.borrowed);
}
/** Back to today and to the visitor's own place. With `stay`, the night that was on goes on, for a closer look at one of its stars. */
export function leaveShower(stay = false) {
  if (!state.shower) return;
  const { stand } = state.shower;
  state.shower = scene.meteors.shower = null;
  scene.meteors.clear();
  if (stay && !stand) return setTime(time.ms, 1);
  setZone(state.place.tz);
  goLive();
  if (stand && scene.camera.view.mode === 'ground') scene.camera.go({ place: null }, { seconds: 0, ms: time.ms });
}
/** How much the Moon gets in the way, from 0 to 1. */
export const moonlit = (place, ms) => smooth(6.2, 4.6, faintest(place, ms));
