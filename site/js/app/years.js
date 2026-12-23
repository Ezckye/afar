// The sky filling up: every satellite on today's list appears on the day it was launched.
import { state, scene, changed, narrow } from './state.js';
import { time, setTime, DAY } from './time.js';
import { fly, startOf } from './navigate.js';
import { clamp, lerp, smooth } from '../math.js';

/** The year we are in, with a fraction. 0 while the satellites are still on their way. */
let at = 0,
  playing = false,
  wait = 0, // seconds until the years start to pass
  distant = null; // the camera's view from far away, until it comes closer
const on = () => !!state.pick?.years,
  list = () => scene.satellites.launches;

/** Where we are: { at, playing, done }. */
export const years = () => ({ at, playing, done: !!list() && at >= list().last });

/** Years a second. There are few launches at first, and a great many at the end. */
const pace = year => lerp(7.5, 0.8, smooth(2005, 2019.5, year));
/** Far enough to see those that circle high above the equator, and later close to the crowd just above the air. */
const far = () => ({ ...startOf('overhead'), dist: narrow() ? 105000 : 62000, lat: 22 }),
  near = () => ({ ...startOf('overhead'), dist: narrow() ? 50000 : 26500 });

/** Start in the first year, and let the years go by. It takes about twenty seconds. */
export function watchYears() {
  at = 0;
  distant = null;
  if (!list()) return; // it starts once they are here
  const { first, last } = list();
  playing = !scene.calm;
  at = playing ? first + 0.5 : last;
  wait = 2.2;
  if (playing) {
    setTime(Date.now(), 180, Date.now() + DAY, 'years'); // fast enough to see the low ones move
    distant = far();
  }
  fly(distant ?? near(), 3);
}
/** Play on, stop, or start again from the beginning. */
export function pressYears() {
  if (years().done) {
    watchYears();
    at = list().first + 0.5; // also for those who asked for less motion: they have pressed the button
    playing = false;
  }
  playing = !playing;
  if (time.borrowed === 'years') time.rate = playing ? 180 : 1;
  scene.touch();
  changed();
}
/** Go to a year. That stops the years from passing. */
export function goToYear(year) {
  if (!list()) return;
  at = clamp(year, list().first, list().last);
  stop();
}
function stop() {
  playing = false;
  if (time.borrowed === 'years') time.rate = 1;
  scene.touch();
  changed();
}
export function leaveYears() {
  if (on()) Object.assign(scene.satellites, { until: Infinity, bold: 0 });
}

/** Once a frame. Says whether we have moved on to another moment. */
export function followYears(dt) {
  if (!on() || !list()) return false;
  if (!at) watchYears(); // the satellites have only just arrived
  if (playing) {
    if (wait > 0) wait -= dt;
    else at += pace(at) * dt;
    if (at >= list().last) {
      at = list().last;
      stop();
    }
    scene.touch();
  }
  // Come down to the crowd, unless someone has moved the camera to where they want it.
  if (distant && at > 2012) {
    const { view } = scene.camera;
    if (view.dist === distant.dist && view.lon === distant.lon) fly(near(), 7);
    distant = null;
  }
  const { satellites } = scene,
    moved = satellites.until !== at;
  Object.assign(satellites, { until: at, fresh: playing ? pace(at) * 0.45 : 0, bold: smooth(Math.log(1500), Math.log(40), Math.log(list().upBy(at) + 1)) });
  return moved;
}
