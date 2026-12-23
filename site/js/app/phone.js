// Hold a phone up to the sky and see what is behind it. Uses its compass and motion sensors.
import { state, scene, changed, toast } from './state.js';
import { time } from './time.js';
import { RAD, DEG, clamp, times, rotX, rotY, rotZ } from '../math.js';

/**
 * Which way two parts of a phone point, from its three sensor angles: its back and its top edge, each as a compass bearing and a
 * height above the horizon. The angles turn the phone from lying flat with its top to the north: alpha around its face, beta tips
 * it up, gamma rolls it.
 */
export function aimOfPhone(alpha, beta, gamma) {
  const m = times(times(rotZ(alpha * RAD), rotX(beta * RAD)), rotY(gamma * RAD)),
    aim = ([east, north, up]) => ({
      az: (Math.atan2(east, north) * DEG + 360) % 360,
      alt: Math.asin(clamp(up, -1, 1)) * DEG,
    });
  return { ...aim([-m[0][2], -m[1][2], -m[2][2]]), top: aim([m[0][1], m[1][1], m[2][1]]) };
}
const between = (from, to) => ((to - from + 540) % 360) - 180;

/**
 * Reads a stream of sensor events. Android measures alpha from north. iPhones measure it from wherever they started and give the
 * compass separately: the bearing of the top edge. That bearing swings round as the phone tips past upright, which is how you hold
 * it to look at the sky, so learn where north is while the phone is low and trust the motion sensors after that.
 */
export function phoneReader() {
  let north = null;
  return ({ alpha, beta, gamma, webkitCompassHeading: heading }) => {
    const aim = aimOfPhone(alpha, beta, gamma);
    if (heading === undefined) return aim;
    const low = beta > -30 && beta < 65;
    if (heading >= 0 && (low || north === null)) {
      const now = between(low ? aim.top.az : aim.az, heading);
      north = north === null ? now : north + between(north, now) * 0.1;
    }
    return { ...aim, az: (aim.az + (north ?? 0) + 360) % 360 };
  };
}

let shift = 0, // correction for a compass that is off, set by dragging sideways
  smooth = null,
  read = phoneReader();
function follow(e) {
  if (e.alpha === null || state.view !== 'ground') return;
  const aim = read(e);
  if (!smooth) smooth = { az: aim.az, alt: aim.alt };
  smooth = {
    az: (smooth.az + between(smooth.az, aim.az) * 0.18 + 360) % 360,
    alt: smooth.alt + (aim.alt - smooth.alt) * 0.18,
  };
  scene.camera.go(
    { az: (smooth.az + shift + 360) % 360, alt: clamp(smooth.alt, -12, 89) },
    { seconds: 0, ms: time.ms },
  );
  scene.touch();
}
/** Dragging while following nudges the compass instead of the view. */
export function nudge(degrees) {
  shift += degrees;
}
const EVENT = 'ondeviceorientationabsolute' in globalThis ? 'deviceorientationabsolute' : 'deviceorientation';

export async function togglePhone() {
  if (state.holding) {
    letGo();
    return;
  }
  const ask = globalThis.DeviceOrientationEvent?.requestPermission;
  if (ask && (await ask.call(DeviceOrientationEvent).catch(() => 'denied')) !== 'granted') {
    toast('Your phone didn’t allow its motion sensors.');
    return;
  }
  smooth = null;
  shift = 0;
  read = phoneReader();
  state.holding = true;
  addEventListener(EVENT, follow);
  toast('Point it at the sky. If the compass is off, drag sideways to line it up.');
  changed();
}
export function letGo() {
  if (!state.holding) return;
  state.holding = false;
  removeEventListener(EVENT, follow);
  changed();
}
