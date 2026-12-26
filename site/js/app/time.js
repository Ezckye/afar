// The clock on the picture. It follows the real one until you move it.
import { state, scene, $ } from './state.js';
import { clockIn } from '../words.js';

export const MIN = 6e4,
  HOUR = 36e5,
  DAY = 864e5;
export const time = {
  ms: Date.now(),
  /** Seconds of sky time per second of yours. 0 is paused. */
  rate: 1,
  /** Following the real clock. */
  live: true,
  /** Stop here, if set. */
  until: null,
  /** Set when the page moved the clock by itself, to show a place by day. It puts that right again when you leave. */
  borrowed: false,
  /** Instead of a steady rate: how fast to go at each moment. */
  pace: null,
  /** Playing in the past. When it catches up with the present, it stays there. */
  behind: false,
};
/** Times written the way people in the chosen place write them. */
export let clock = clockIn();
export const setZone = zone => {
  clock = clockIn(zone);
};

const SPEEDS = [
  [1, 'Real time'],
  [60, '1 minute a second'],
  [3600, '1 hour a second'],
  [21600, '6 hours a second'],
];
/** An eclipse is over in a few hours, and so is a night. */
const SHORT = [SPEEDS[0], SPEEDS[1], [600, '10 minutes a second']];
export function showSpeeds() {
  const list = state.words ? SPEEDS : state.eclipse || state.shower || state.swap || state.suns || state.elsewhere || state.through || state.rings || state.lights || state.burst || state.umbra || state.shake || state.pick?.beside || state.pick?.born === 'night' ? SHORT : state.view === 'out' ? SPEEDS : SPEEDS.slice(0, state.view === 'ground' ? 2 : 3);
  const own = state.exo?.speeds ?? state.rocks?.speeds ?? state.flybys?.speeds ?? state.comets?.speeds ?? state.small?.speeds ?? state.hole?.speeds ?? state.galaxies?.speeds ?? state.crash?.speeds ?? state.jump?.speeds ?? state.ripples?.speeds ?? state.toss?.speeds ?? state.elsewhere?.speeds ?? state.mine?.speeds ?? state.ride?.speeds, // other systems have a pace of their own, and planets there go by the clock
    ages = state.view === 'stars' && !own, // the clock doesn't matter there. See among.js
    way = state.pick?.born === 'way' && state.born.way; // and here it always shows how late it is. See wake.js
  $('.speeds').hidden = !!state.days || ages || !!way || (!!state.burst && !state.burst.all) || !!state.umbra?.ride || !!state.boost || !!state.eyes || !!state.sunless || !!state.loose || !!state.aboard || !!state.postcard || !!state.outward || !!state.spotted || (!!state.fulls && !state.fulls.under) || !!state.heart || !!state.mirror || !!state.grains || !!state.visitor; // a storm goes by whole days
  $('.speeds').innerHTML = (own ?? list)
    .map(
      ([rate, text]) => `<button data-do="rate:${rate}" aria-pressed="${rate === 'film' ? !!time.pace : !time.pace && (state.ripples?.fast ?? time.rate) === rate}">${text}</button>`,
    )
    .join('');
  $('.now').hidden = way ? way.at === null || way.there : ages ? !state.years && !(state.exo && scene.exo.year < 3000) : time.live || !!state.ride || !!state.mine || !!state.ripples || !!state.toss || !!state.elsewhere?.speeds || !!state.burst || !!state.umbra?.ride || !!state.boost || !!state.sunless || !!state.loose || !!state.aboard || (!!state.postcard && state.postcard.way !== 'live') || !!state.outward || !!state.spotted || !!state.fulls || !!state.heart || !!state.mirror || !!state.grains || !!state.visitor;
}

/** Whoever sets out from the present means to go on, also if the last picture is a moment old. So less than two seconds away doesn't count. */
const lags = (ms, rate) => Date.now() - ms > 2000 * rate;
export function setTime(ms, rate = time.rate, until = null, borrowed = false, pace = null) {
  Object.assign(time, { ms, rate, until, borrowed, pace, live: false, behind: lags(ms, rate) });
  showSpeeds();
}
export function goLive() {
  Object.assign(time, { ms: Date.now(), rate: 1, until: null, borrowed: false, pace: null, live: true });
  showSpeeds();
}
export function setRate(rate) {
  Object.assign(time, { rate, until: null, borrowed: false, pace: null, behind: lags(time.ms, rate) });
  time.live = rate === 1 && Math.abs(time.ms - Date.now()) < 5e3;
  showSpeeds();
}

/** Move on by dt seconds. `end` is as far ahead as playing can take us. A jump may go farther. */
export function tick(dt, end) {
  if (time.live) {
    time.ms = Date.now();
    return;
  }
  if (time.pace && time.rate) time.rate = time.pace(time.ms);
  const step = dt * 1000 * time.rate;
  time.ms += step;
  if (time.behind && time.rate > 1 && !state.replay && !time.until && time.ms >= Date.now()) goLive();
  const stop = time.until ?? end;
  if (time.ms > stop && time.ms - step <= stop && step > 0) {
    time.ms = stop;
    time.rate = 0;
    time.until = time.pace = null;
    showSpeeds();
  }
}
