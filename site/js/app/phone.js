// Hold a phone up to the sky and see what is behind it. Uses its compass and motion sensors.
import { state, scene, changed, toast } from './state.js';
import { time } from './time.js';
import { turnedAt } from '../magnet.js';
import { RAD, DEG, add, clamp, cross, dot, lerp, mul, rotX, rotY, rotZ, spin, sub, times, transpose, unit } from '../math.js';

const UP = [0, 0, 1];
/**
 * The axes of a phone's screen, each as [east, north, up]: to its right, up along it, and out of it, toward whoever looks. The three sensor angles turn the phone from
 * lying flat with its top to the north: alpha around its face, beta tips it up, gamma rolls it. `turned` is how far the page on the screen is turned against the phone, in degrees,
 * because it is held sideways.
 */
export function axesOf(alpha, beta, gamma, turned = 0) {
  const [right, top, out] = transpose(times(times(rotZ(alpha * RAD), rotX(beta * RAD)), rotY(gamma * RAD))),
    [c, s] = [Math.cos(turned * RAD), Math.sin(turned * RAD)];
  return [sub(mul(right, c), mul(top, s)), add(mul(right, s), mul(top, c)), out];
}
/** Which way something points, as a compass bearing and a height above the horizon, in degrees. */
const bearing = ([east, north, up]) => ({ az: (Math.atan2(east, north) * DEG + 360) % 360, alt: Math.asin(clamp(up, -1, 1)) * DEG });
/** What a screen with these axes is a window to: the bearing and the height of what is behind it, and how far it is turned clockwise from upright, in degrees. */
export function aimOf([right, , out]) {
  const back = mul(out, -1),
    { alt } = bearing(back),
    az = Math.abs(alt) > 89 ? (Math.atan2(-right[1], right[0]) * DEG + 360) % 360 : bearing(back).az, // straight up there is no bearing, so take the one of its sides
    flat = [Math.cos(az * RAD), -Math.sin(az * RAD), 0];
  return { az, alt, roll: Math.atan2(dot(right, cross(back, flat)), dot(right, flat)) * DEG };
}
/** Which way two parts of a phone point, from its three sensor angles: its back and its top edge. */
export function aimOfPhone(alpha, beta, gamma) {
  const [, top, out] = axesOf(alpha, beta, gamma);
  return { ...bearing(mul(out, -1)), top: bearing(top) };
}
const between = (from, to) => ((to - from + 540) % 360) - 180;

/**
 * Reads a stream of sensor events, and gives the axes of the screen for each. Android measures alpha from north. iPhones measure it from wherever they started and give the
 * compass separately: the bearing of the top edge. That bearing swings round as the phone tips past upright, which is how you hold
 * it to look at the sky, so learn where north is while the phone is low and trust the motion sensors after that.
 * Both mean the north of a compass, which points `off` degrees to the east of true north.
 */
export function phoneReader(off = 0) {
  let north = null;
  return ({ alpha, beta, gamma, webkitCompassHeading: heading }, turned = 0) => {
    if (heading >= 0) {
      const { az, top } = aimOfPhone(alpha, beta, gamma),
        low = beta > -30 && beta < 65;
      if (low || north === null) {
        const now = between(low ? top.az : az, heading);
        north = north === null ? now : north + between(north, now) * 0.1;
      }
    }
    return axesOf(alpha, beta, gamma, turned).map(a => spin(a, UP, -((north ?? 0) + off) * RAD));
  };
}
/** A little of the way from one set of axes to another, so that the picture doesn't tremble with the hand. */
export function nearer(from, to, much) {
  const [right, , out] = from.map((a, k) => a.map((v, i) => lerp(v, to[k][i], much))),
    z = unit(out),
    x = unit(sub(right, mul(z, dot(right, z))));
  return [x, cross(z, x), z];
}
/** How far the page on the screen is turned against the phone. Older iPhones only know the second way to ask. */
export const turnedNow = () => globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0;

let shift = 0, // correction for a compass that is off, set by dragging sideways
  axes = null, // of the screen, without the trembling
  read = phoneReader();
function follow(e) {
  if (e.alpha === null || state.view !== 'ground') return;
  const now = read(e, turnedNow());
  axes = axes ? nearer(axes, now, 0.18) : now;
  const { az, alt, roll } = aimOf(axes);
  scene.camera.go({ az: (az + shift + 360) % 360, alt: clamp(alt, scene.camera.lowest, 89), roll }, { seconds: 0, ms: time.ms });
  scene.touch();
}
/** Dragging while following nudges the compass instead of the view. */
export function nudge(degrees) {
  shift += degrees;
}
const EVENT = 'ondeviceorientationabsolute' in globalThis ? 'deviceorientationabsolute' : 'deviceorientation';

/** Follow the phone from now on. Has to be called from a tap, because iPhones ask first. Returns whether it may. */
export async function startPhone(say = 'Point it at the sky. If the compass is off, drag sideways to line it up.') {
  if (state.holding) return true;
  const ask = globalThis.DeviceOrientationEvent?.requestPermission;
  if (ask && (await ask.call(DeviceOrientationEvent).catch(() => 'denied')) !== 'granted') {
    toast('Your phone didn’t allow its motion sensors.');
    return false;
  }
  axes = null;
  shift = 0;
  read = phoneReader(turnedAt(state.place));
  state.holding = true;
  addEventListener(EVENT, follow);
  if (say) toast(say);
  changed();
  return true;
}
export const togglePhone = () => (state.holding ? letGo() : startPhone());
export function letGo() {
  if (!state.holding) return;
  state.holding = false;
  removeEventListener(EVENT, follow);
  if (state.view === 'ground' && scene.camera.view.roll) scene.camera.go({ roll: 0 }, { seconds: 0.5, ms: time.ms });
  changed();
}
