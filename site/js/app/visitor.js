// The ride on 3I/ATLAS: we are where the comet is and look at the Sun. All of it follows from the clock. The sums are in ../visitor.js.
import { changed, inClip, narrow, onChange, scene, state, $ } from './state.js';
import { setTime, showSpeeds, time } from './time.js';
import { fly } from './navigate.js';
import { known, learn } from './know.js';
import { FROM, STOPS, UNTIL, aboard, pace, readVisitor, stageOf } from '../visitor.js';
import { UPS, anglesOf } from '../camera.js';
import { planet } from '../astro.js';
import { len, sub, unit } from '../math.js';

let told = '',
  last = null; // the view that we have set, so that we notice if somebody turns it

export function showVisitor(what) {
  const { stop } = readVisitor(what) ?? readVisitor('');
  state.visitor = { stop, look: STOPS[stop]?.look ?? 'sun', followed: true };
  scene.weather.calm = true;
  learn();
  if (stop) setTime(STOPS[stop].ms, 0, null, 'visitor');
  else run(FROM);
  fly(viewNow(state.visitor), 2);
  last = null;
}
function run(ms) {
  if (scene.calm) setTime(ms, 0, null, 'visitor');
  else setTime(ms, pace(ms), UNTIL, 'visitor', pace);
}
/** From the comet to what we look at. */
function viewNow({ look }) {
  const from = sub(aboard(time.ms).at, planet(look, time.ms)),
    { lon, lat } = anglesOf(UPS.sun, unit(from));
  return { mode: 'world', focus: look, up: 'sun', dist: len(from), lon, lat, fov: narrow() ? 62 : 50, k: 1, roll: 0, aside: 1 };
}
const plain = (n, digits = 0) => n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
/** Once a frame. True if the sentence has to change. */
export function followAtlas() {
  const v = state.visitor;
  if (!v) return false;
  const { camera } = scene;
  if (!camera.flying) {
    if (time.rate || !last) {
      fly(viewNow(v), 0);
      last = camera.view;
    }
  }
  const a = aboard(time.ms),
    texts = [`${plain(a.au, a.au < 10 ? 2 : 0)} au`, a.sun > 0.01 ? `${plain(a.sun * 100)}%` : `${plain(a.sun * 100, 2)}%`, `${plain(a.warm).replace('-', '−')} °C`, `${plain(a.speed)} km/s`],
    box = $('#visitor');
  box.hidden = inClip();
  box.querySelectorAll('b').forEach((b, i) => b.textContent !== texts[i] && (b.textContent = texts[i]));
  const says = [stageOf(time.ms), !!known.about?.visitor, !!time.rate].join();
  return says !== told && ((told = says), true);
}
onChange(() => {
  if (!state.visitor || state.pick?.visitor === undefined) return;
  $('.play').hidden = true;
});
/** `kind` is what comes next. */
export function leaveVisitor(kind) {
  if (!state.visitor || kind === 'visitor') return;
  state.visitor = null;
  scene.weather.calm = false;
  told = '';
  $('#visitor').hidden = true;
  showSpeeds();
}
export const underVisitor = small => (small ? 0.2 : 0.1);
export const visitorHere = (what = '') => state.visitor?.stop ?? what;
export const ON_VISITOR = {
  play() {
    const v = state.visitor;
    if (time.rate) setTime(time.ms, 0, null, 'visitor');
    else {
      v.look = 'sun';
      v.stop = '';
      run(time.ms >= UNTIL - 864e5 || time.ms < FROM ? FROM : time.ms);
      fly(viewNow(v), 1);
    }
    changed();
  },
};
