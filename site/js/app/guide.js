// Where to turn. Whoever holds a phone up to the sky, or looks around over a real street, can't know where that is what the page is about. As long as it is out of the picture, its
// name stands at the edge, with an arrow. And if it is in the picture but behind a house, its name stands there.
import { state, scene, named, narrow, $ } from './state.js';
import { time } from './time.js';
import { halfOf } from './swap.js';
import { standsAt } from '../swap.js';
import { nameOf } from './cards/suns.js';
import * as suns from '../suns.js';
import { upTo } from '../lights.js';
import { BODIES } from '../astro.js';
import { standing } from '../camera.js';
import { DEG, RAD, add, clamp, cross, dot, mul, sub, unit } from '../math.js';
import { upper } from '../words.js';

const way = $('#way'),
  EDGE = 14, // pixels between it and whatever is next to it
  RING = 1.72; // the middle of the bright ring, in radii of the Earth

/** Spots all along the arch of the rings, but for its feet. */
function onRings({ rings: { pole, eye } }, up) {
  const x = unit(sub(up, mul(pole, dot(up, pole)))),
    y = cross(pole, x);
  return Array.from({ length: 57 }, (_, i) => (i - 28) / 20)
    .map(a => unit(sub(mul(add(mul(x, Math.cos(a)), mul(y, Math.sin(a))), RING), eye)))
    .filter(dir => dot(dir, up) > 0.14);
}
/** What the page is about: its name, and the directions to some spots on it that are above the horizon. Null if it is all around, or nothing. */
function aim(f, here) {
  const { place, swap, suns: sun, rings, lights, burst, pass } = state,
    /** Something round: the middle of what is up of it, and more of it all around. */
    at = (name, { az, el }, half = 0) => {
      const [low, high] = [Math.max(0, el - half), el + half],
        ring = half > 1 ? [0, 45, 90, 135, 180, 225, 270, 315].map(a => [az + (half * 0.6 * Math.sin(a * RAD)) / Math.cos(Math.min(60, Math.abs(el)) * RAD), el + half * 0.6 * Math.cos(a * RAD)]) : [];
      return high > 0.4 && { name, spots: [[az, (low + high) / 2], ...ring.filter(([, alt]) => alt > 1)].map(at => here.toward(...at)) };
    };
  if (swap && swap.how !== 'outside') return at(swap.key === 'hole' ? 'Black hole' : BODIES[swap.key].name, standsAt(place, time.ms), halfOf(swap.key));
  if (sun) return at(upper(nameOf(sun.key)), suns.standsAt(place, time.ms), suns.halfOf(sun.key) * DEG);
  if (rings && !rings.outside && f.rings) return { name: 'The rings', spots: onRings(f, here.up) };
  if (lights && lights.view !== 'space') {
    const high = upTo(lights.light);
    // A great storm is all around, and only right above the houses there may be none of it.
    if (high > 60) return { name: 'The aurora', spots: [18, 35, 50, 65, 80].flatMap(alt => Array.from({ length: 16 }, (_, i) => here.toward(i * 22.5, alt))) };
    return at('The aurora', { az: lights.field.turned + (lights.light.back !== lights.field.lat < 0 ? 180 : 0), el: Math.min(35, high / 2) }, 30);
  }
  if (burst?.b && scene.burst.show?.dir) return { name: scene.burst.show.name, spots: [scene.burst.show.dir] };
  if (pass?.path) {
    const [, az, el] = pass.path.find(([ms]) => ms >= time.ms) ?? pass.path.at(-1);
    return at('It', { az, el: Math.max(el, 4) });
  }
  return null;
}
/** The part of the picture that nothing lies on: left, top, right and bottom. */
function free(w, h) {
  const small = narrow(),
    tops = ['#says', '#tour', '#time', ...(small ? ['#card'] : [])].map(id => $(id).getBoundingClientRect()).filter(box => box.width && box.height),
    side = small ? $('#corner').getBoundingClientRect().left : $('#card').getBoundingClientRect().left;
  return [EDGE, (small ? 96 : 64) + EDGE, Math.min(w, side || w) - EDGE, Math.min(h, ...tops.map(box => box.top)) - EDGE];
}

let side = 1; // which way to turn for something right behind us
/** Once a frame, after the picture. */
export function showWay() {
  const f = scene.last,
    looks = (state.holding || (state.street && state.street.phase !== 'plain')) && state.view === 'ground' && named() && f?.ground === 1 && !scene.camera.flying,
    here = looks && standing(state.place, f.ms),
    to = looks && aim(f, here);
  let spot = null;
  if (to?.spots?.length) {
    const [left, top, right, bottom] = free(f.px.w / f.px.ratio, f.px.h / f.px.ratio),
      middle = f.ray((left + right) / 2, (top + bottom) / 2),
      nearest = to.spots.reduce((a, b) => (dot(b, middle) > dot(a, middle) + 1e-4 ? b : a)),
      inside = to.spots.map(dir => ({ dir, on: f.screen(dir) })).filter(({ on }) => on && on.x > left && on.x < right && on.y > top && on.y < bottom),
      [wide, tall] = [way.offsetWidth || 90, way.offsetHeight || 34];
    if (!inside.length) {
      // Turning around is easier than bending over backwards, so go by the bearing and the height, and not by the shortest way.
      const [now, then] = [here.bearing(middle), here.bearing(nearest)],
        turn = ((then.az - now.az + 540) % 360) - 180;
      if (Math.abs(turn) < 160) side = Math.sign(turn) || 1;
      const x = side * Math.abs(turn) * Math.cos(clamp(now.alt, -60, 60) * RAD),
        y = then.alt - now.alt,
        roll = Math.atan2(dot(cross(f.right, unit(cross(f.fwd, here.up))), f.fwd), dot(f.right, unit(cross(f.fwd, here.up)))),
        [c, s] = [Math.cos(roll), Math.sin(roll)],
        [dx, dy] = [x * c - y * s, -(x * s + y * c)],
        [halfW, halfH] = [Math.max(10, (right - left - wide) / 2), Math.max(10, (bottom - top - tall) / 2)],
        far = Math.min(halfW / Math.max(1e-6, Math.abs(dx)), halfH / Math.max(1e-6, Math.abs(dy)));
      spot = { x: (left + right) / 2 + dx * far, y: (top + bottom) / 2 + dy * far, turned: Math.atan2(dx, -dy) * DEG, says: Math.abs(turn) > 120 ? `${to.name}, behind you` : to.name };
    } else if (inside.every(({ dir }) => f.behindHouses(dir))) {
      const { on } = inside.find(({ dir }) => dir === nearest) ?? inside[0];
      spot = { x: clamp(on.x, left + wide / 2, right - wide / 2), y: clamp(on.y, top + tall / 2, bottom - tall / 2), turned: null, says: `${to.name}, behind this` };
    }
  }
  if (way.hidden !== !spot) way.hidden = !spot;
  if (!spot) return;
  const words = way.lastElementChild;
  if (words.textContent !== spot.says) words.textContent = spot.says;
  way.disabled = state.holding;
  way.classList.toggle('there', spot.turned === null);
  way.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px) translate(-50%, -50%)`;
  if (spot.turned !== null) way.firstElementChild.style.rotate = `${spot.turned.toFixed(1)}deg`;
}
/** Which way that is, for somebody who asks to be turned there. */
export function wayThere() {
  const f = scene.last,
    here = standing(state.place, f.ms),
    to = aim(f, here);
  return to?.spots?.length ? here.bearing(to.spots.reduce((a, b) => (dot(b, f.fwd) > dot(a, f.fwd) ? b : a))) : null;
}
