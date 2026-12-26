// Light, one grain at a time: a window over the sky in which each grain of light that would get into an eye or a telescope now is a dot, and a click. The sums are in ../grains.js.
import { changed, narrow, onChange, state, $ } from './state.js';
import { time } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import * as radio from '../radio.js';
import { earth, planet } from '../astro.js';
import { SOUND, THINGS, came, click, perSecond, readGrains } from '../grains.js';
import { sub, toSky } from '../math.js';

const WIDE = 360,
  /** So many are drawn and heard in a second at most. */
  DRAWN = 3000,
  HEARD = 40;
let sound = null,
  told = '',
  placed = -1e9;

export function showGrains(what) {
  const page = readGrains(what) ?? readGrains(''),
    was = state.grains;
  state.grains = { ...page, rate: perSecond(page.thing, page.tube), n: 0, last: performance.now(), loud: was?.loud ?? false };
  learn();
  const ctx = $('#grains canvas').getContext('2d');
  ctx.clearRect(0, 0, WIDE, WIDE);
  placed = -1e9;
  if (was?.thing === page.thing) return;
  const { at } = THINGS[page.thing];
  fly({ mode: 'sky', ...(at ? { ra: at[0], dec: at[1] } : toSky(sub(planet('pluto', time.ms), earth(time.ms)))), fov: 26, aside: 1, roll: 0 }, 4);
}
/** In the middle of what is free: beside the card and over the big sentence. */
function place(box) {
  const all = $('#view').getBoundingClientRect(),
    says = $('#says').getBoundingClientRect(),
    card = $('#card').getBoundingClientRect(),
    top = 104,
    right = narrow() ? all.right : Math.min(all.right, card.width ? card.left : all.right),
    high = Math.max(120, (says.height ? says.top : all.bottom - 150) - top - 44),
    size = Math.round(Math.min(high, (right - all.left) * 0.62, 420));
  box.style.cssText = `width: ${size}px; height: ${size}px; transform: translate(${Math.round((all.left + right - size) / 2)}px, ${Math.round(top + (high - size) / 2)}px)`;
}
const spread = () => Math.sqrt(-2 * Math.log(1 - Math.random()));
function land(ctx, { wide, tilt }) {
  const a = Math.random() * 2 * Math.PI,
    r = spread() * wide * WIDE,
    x = r * Math.cos(a),
    y = r * Math.sin(a) * (tilt ?? 1);
  ctx.fillRect(WIDE / 2 + (tilt ? 0.8 * x - 0.6 * y : x) - 1, WIDE / 2 + (tilt ? 0.6 * x + 0.8 * y : y) - 1, 2.4, 2.4);
}
/** Once a frame. True if the sentence has to change. */
export function followGrains() {
  const g = state.grains;
  if (!g) return false;
  const box = $('#grains'),
    now = performance.now(),
    dt = Math.min(0.25, (now - g.last) / 1000);
  g.last = now;
  if (box.hidden || now - placed > 400) {
    place(box);
    box.hidden = false;
    placed = now;
  }
  const ctx = $('#grains canvas').getContext('2d'),
    n = came(g.rate * dt);
  if (g.tube === 'eye') {
    ctx.globalCompositeOperation = 'destination-out'; // an eye forgets
    ctx.fillStyle = `rgb(0 0 0 / ${Math.min(1, dt * 1.6).toFixed(3)})`;
    ctx.fillRect(0, 0, WIDE, WIDE);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = g.rate > 300 ? 'rgb(255 244 214 / .55)' : '#fff4d6';
  for (let i = Math.min(n, Math.ceil(DRAWN * dt)); i > 0; i--) land(ctx, THINGS[g.thing]);
  if (g.loud && n && radio.awake() && !document.hidden) for (let i = Math.min(n, Math.ceil(HEARD * dt)); i > 0; i--) radio.play((sound ??= click()), SOUND, radio.now() + radio.late() + Math.random() * dt, 0.35);
  g.n += n;
  const count = `${Math.round(g.n).toLocaleString('en-US')} so far`,
    line = $('#grains span');
  if (line.textContent !== count) line.textContent = count;
  const says = [g.thing, g.tube, !!known.about?.grains].join();
  return says !== told && ((told = says), true);
}
onChange(() => {
  if (!state.grains || state.pick?.grains === undefined) return;
  $('.play').hidden = true;
});
/** `kind` is what comes next. */
export function leaveGrains(kind) {
  if (!state.grains || kind === 'grains') return;
  if (state.grains.loud) radio.rest();
  state.grains = null;
  told = '';
  $('#grains').hidden = true;
}
export const underGrains = small => (small ? 0.24 : 0.14);
export function grainsHere(what = '') {
  const { thing, tube } = state.grains ?? readGrains(what) ?? readGrains('');
  return thing === 'pluto' && tube === 'eye' ? '' : tube === 'eye' ? thing : `${thing}/${tube}`;
}
export const ON_GRAINS = {
  tube: tube => choose({ grains: `${state.grains.thing}/${tube}` }),
  thing: thing => choose({ grains: `${thing}/${state.grains?.tube ?? 'eye'}` }),
  sound() {
    const g = state.grains;
    g.loud = !g.loud;
    if (g.loud) radio.wake().catch(() => {});
    else radio.hush();
    changed();
  },
};
