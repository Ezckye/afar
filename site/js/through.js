// What goes through somebody who stands here right now: how much of it there is, and from which side it comes. Nearly all of it flies on as if nobody were there.
// Where the numbers are from is in about/through.js. To draw it, there is a stage around that person: x points east, y up and z south, in meters from the ground
// between the feet.
import { AU, compass, earth, ground } from './astro.js';
import { AGAINST } from './wake.js';
import { DEG, RAD, add, clamp, cross, dot, len, lerp, mul, sub, unit } from './math.js';
import { lie, lying, poseOf } from './pose.js';

/** All kinds, as they stand in the bar. */
export const KINDS = ['sun', 'rays', 'satellites', 'earth', 'bang', 'dark', 'you'];
/** km a millisecond. */
const LIGHT = 299.792458;

// --- The stage -----------------------------------------------------------------------------------------------------------------------------
/** From the axes of the stars to the stage and back. `here` is somebody's place: see standing() in camera.js. */
export const onStage = ({ east, up, north }, v) => [dot(v, east), dot(v, up), -dot(v, north)];
export const offStage = ({ east, up, north }, [x, y, z]) => add(add(mul(east, x), mul(up, y)), mul(north, -z));
/** The way to a bearing and a height above the ground, in degrees. */
export const wayTo = (az, el) => [Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD)];

const IDLE = Float32Array.from(poseOf({ idle: 1 }));
/** Somebody 1.70 meters tall, who looks south, or lies on the back with the head to the north, or is on the way from one to the other. `middle` is the middle of the body, `ends` are the crown and the soles, and `wide` is how far it reaches from the middle. */
export function personAt(share) {
  const bones = lie(IDLE, share),
    rooms = []; // how much room there is in the boxes around the bones, up to each of them
  for (let i = 0; i < bones.length; i += 8) {
    const [ax, ay, az, ra, bx, by, bz, rb] = bones.subarray(i, i + 8);
    rooms.push((rooms.at(-1) ?? 0) + Math.max(ra, rb) ** 2 * (len([bx - ax, by - ay, bz - az]) + ra + rb));
  }
  return { bones, rooms, middle: lying([0, 0.85, 0], share), ends: [1.7, 0].map(y => lying([0, y, 0], share)), wide: 0.92 };
}
export const PEOPLE = { stands: personAt(0), lies: personAt(1) };
/** How much of a body stands in the way of something that comes from 0, 10, 20 … 90 degrees above or below the horizon, in square meters, whichever way it faces. Measured on that figure. */
const OUTLINE = {
  stands: [0.434, 0.433, 0.418, 0.392, 0.355, 0.31, 0.259, 0.201, 0.142, 0.109],
  lies: [0.211, 0.246, 0.313, 0.373, 0.417, 0.45, 0.474, 0.491, 0.501, 0.492],
};
export function outlineOf(pose, el) {
  const at = clamp(Math.abs(el) / 10, 0, 9),
    i = Math.min(8, Math.floor(at));
  return lerp(OUTLINE[pose][i], OUTLINE[pose][i + 1], at - i);
}

/** How far inside of the round bone number `i` a point is, in meters. Outside of it that is less than 0. This is asked so often that it goes without any arrays. */
function within(bones, i, [x, y, z]) {
  const o = i * 8,
    dx = bones[o + 4] - bones[o],
    dy = bones[o + 5] - bones[o + 1],
    dz = bones[o + 6] - bones[o + 2],
    px = x - bones[o],
    py = y - bones[o + 1],
    pz = z - bones[o + 2],
    s = clamp((px * dx + py * dy + pz * dz) / Math.max(dx * dx + dy * dy + dz * dz, 1e-9)),
    [rx, ry, rz] = [px - dx * s, py - dy * s, pz - dz * s];
  return lerp(bones[o + 3], bones[o + 7], s) - Math.sqrt(rx * rx + ry * ry + rz * rz);
}
/** Is a point inside of a body, next to the first `n` of its bones? */
function inside(bones, p, n = bones.length / 8) {
  for (let i = 0; i < n; i++) if (within(bones, i, p) > 0) return true;
  return false;
}
/** Any direction, each as likely as the next. */
export function anyWay(random) {
  const up = 2 * random() - 1,
    turn = 2 * Math.PI * random(),
    flat = Math.sqrt(1 - up * up);
  return [flat * Math.cos(turn), up, flat * Math.sin(turn)];
}
/** Where a straight line goes into a body and where it comes out, in meters along it from `p`, or null if it goes past. */
export function crossing(bones, p, dir) {
  let from = Infinity,
    to = -Infinity;
  for (let i = 0; i < bones.length / 8; i++) {
    // Where it comes closest to that bone
    const o = i * 8,
      a = [bones[o], bones[o + 1], bones[o + 2]],
      way = sub([bones[o + 4], bones[o + 5], bones[o + 6]], a),
      w = sub(p, a),
      dd = Math.max(dot(way, way), 1e-9),
      dl = dot(way, dir),
      wl = dot(w, dir),
      den = dd - dl * dl,
      s = den > 1e-7 ? clamp((dot(w, way) - wl * dl) / den) : 0,
      t = s * dl - wl;
    if (within(bones, i, add(p, mul(dir, t))) <= 0) continue;
    for (const side of [-1, 1]) {
      let [inside, outside] = [0, Math.sqrt(dd) + 0.3];
      for (let k = 0; k < 11; k++) {
        const half = (inside + outside) / 2;
        if (within(bones, i, add(p, mul(dir, t + side * half))) > 0) inside = half;
        else outside = half;
      }
      if (side < 0) from = Math.min(from, t - inside);
      else to = Math.max(to, t + inside);
    }
  }
  return to > from ? [from, to] : null;
}
/** Anywhere in a body, every spot as likely as any other: somewhere in the box around one of the bones, and once more if that is not in the bone, or in one that has had its turn. */
export function somewhere({ bones, rooms }, random) {
  for (;;) {
    const at = random() * rooms.at(-1),
      i = rooms.findIndex(room => room > at),
      [ax, ay, az, ra, bx, by, bz, rb] = bones.subarray(i * 8, i * 8 + 8),
      way = [bx - ax, by - ay, bz - az],
      along = unit(way),
      [x, y] = across(along),
      r = Math.max(ra, rb) * Math.sqrt(random()),
      turn = 2 * Math.PI * random(),
      p = add(add([ax, ay, az], mul(along, random() * (len(way) + ra + rb) - ra)), add(mul(x, r * Math.cos(turn)), mul(y, r * Math.sin(turn))));
    if (within(bones, i, p) > 0 && !inside(bones, p, i)) return p;
  }
}
/** Two directions across `dir`. */
function across(dir) {
  const x = unit(cross(Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], dir));
  return [x, cross(dir, x)];
}

// --- The Sun ---------------------------------------------------------------------------------------------------------------------------------
/** Its neutrinos, on each square meter in a second, at the usual distance of the Earth. */
const SUNNY = 6.5e14;
export const fromSun = ms => SUNNY * (AU / len(earth(ms))) ** 2;
/** How far from the middle of the Earth its crust, its mantle, its liquid core and its solid core reach, in km. */
export const SHELLS = { crust: 6371, mantle: 6336, outer: 3480, inner: 1221.5 };
/**
 * The way through the Earth of something that comes from below, `el` degrees above the horizon, which is less than 0: how long it is and how much of it goes
 * through each part, how `near` to the middle it comes, all in km, and how many milliseconds light takes for it. Null from above.
 */
export function wayThrough(el) {
  if (el >= 0) return null;
  const near = SHELLS.crust * Math.cos(el * RAD),
    [crust, mantle, outer, inner] = Object.values(SHELLS).map(r => 2 * Math.sqrt(Math.max(0, r * r - near * near)));
  return { long: crust, near, crust: crust - mantle, mantle: mantle - outer, outer: outer - inner, inner, takes: crust / LIGHT };
}
/** Some cities all over the world, to know one's way around down there. */
const CITIES = [
  ['New York', 40.71, -74.01], ['Los Angeles', 34.05, -118.24], ['Mexico City', 19.43, -99.13], ['Lima', -12.05, -77.04], ['Rio de Janeiro', -22.91, -43.17],
  ['Buenos Aires', -34.6, -58.38], ['London', 51.51, -0.13], ['Rome', 41.9, 12.5], ['Cairo', 30.04, 31.24], ['Lagos', 6.45, 3.39], ['Nairobi', -1.29, 36.82], ['Cape Town', -33.92, 18.42],
  ['Moscow', 55.76, 37.62], ['Mumbai', 19.08, 72.88], ['Singapore', 1.35, 103.82], ['Tokyo', 35.68, 139.69], ['Shanghai', 31.23, 121.47], ['Sydney', -33.87, 151.21], ['Honolulu', 21.31, -157.86],
]; // prettier-ignore
/** Where they are, seen straight through the Earth, as { name, az, el, far }: a bearing, a height that is less than 0, and how many km it is there. The closest ones lie along the horizon and are left out. */
export function citiesBelow({ lat, lon }) {
  const { east, north, up } = compass(lat, lon),
    here = ground(lat, lon);
  return CITIES.map(([name, ...spot]) => {
    const way = sub(ground(...spot), here),
      far = len(way);
    return { name, az: (Math.atan2(dot(way, east), dot(way, north)) * DEG + 360) % 360, el: Math.asin(clamp(dot(way, up) / far, -1, 1)) * DEG, far };
  }).filter(c => c.el < -13);
}
/** How close to the middle of the Earth they come on their way to a place at midnight, in km, in the night of the year in which that is least, and when that is. */
export function deepestNight(place, ms) {
  let best = null;
  for (let day = 0; day < 366; day++) {
    const at = ms + day * 864e5,
      e = earth(at),
      tilt = Math.asin(-e[2] / len(e)) / RAD,
      near = SHELLS.crust * Math.sin(Math.min(90, Math.abs(place.lat + tilt)) * RAD);
    if (!best || near < best.near - 1) best = { near, at };
  }
  return best;
}
/** How many days pass until one of the Sun's neutrinos bumps into something in a body of 70 kg. The detector Borexino in Italy counted about 192 a day in 100 tons. */
export const CAUGHT = 1e5 / 70 / 192;

// --- Cosmic rays -----------------------------------------------------------------------------------------------------------------------------
/** Muons from straight above, for each square meter, second and square radian: as many as add up to one for each square centimeter and minute on level ground. */
const RAIN = 1e4 / 60 / (Math.PI / 2);
/** Add something up over all directions from 0 to 90 degrees above the horizon. */
function sum(what) {
  let all = 0;
  for (let el = 0.25; el < 90; el += 0.5) all += what(el) * 2 * Math.PI * Math.cos(el * RAD) * 0.5 * RAD;
  return all;
}
/** How many go through somebody in a second. The lower they come from, the fewer there are. */
export const rainOn = pose => sum(el => RAIN * Math.sin(el * RAD) ** 2 * outlineOf(pose, el));
/** The ones that go through somebody within so many seconds, each as { from, dir, cuts }: a point on its way, where it flies to, and where it goes in and comes out. They are thrown at a disc around the body, and those that miss are left out. */
export function rain({ bones, middle, wide }, seconds, random) {
  const often = RAIN * ((2 * Math.PI) / 3) * Math.PI * wide * wide * seconds,
    out = [];
  let left = -Math.log(1 - random());
  for (; left < often; left -= Math.log(1 - random())) {
    const up = Math.cbrt(random()),
      flat = Math.sqrt(1 - up * up),
      turn = 2 * Math.PI * random(),
      dir = [-flat * Math.cos(turn), -up, -flat * Math.sin(turn)],
      [x, y] = across(dir),
      r = wide * Math.sqrt(random()),
      a = 2 * Math.PI * random(),
      from = add(middle, add(mul(x, r * Math.cos(a)), mul(y, r * Math.sin(a)))),
      cuts = crossing(bones, from, dir);
    if (cuts) out.push({ from, dir, cuts });
  }
  return out;
}

// --- The Earth -------------------------------------------------------------------------------------------------------------------------------
/**
 * Uranium, thorium and potassium in three layers of a continent and in the mantle: from how far down to how far down each layer goes, in km, how many millionths of its
 * weight are of each, and how much a cubic meter weighs, in kg.
 */
const LAYERS = [
    [0, 12, [2.7, 10.5, 23200], 2700],
    [12, 23.5, [0.97, 4.86, 15200], 2850],
    [23.5, 35, [0.16, 0.96, 6500], 3000],
    [35, 2891, [0.011, 0.022, 150], 4500],
  ],
  /** Neutrinos that a kilogram of each sends out in a second, together with all that it turns into on its way to lead. */
  SENDS = [7.41e7, 1.62e7, 2.83e4];
/** How many come from `el` degrees below the horizon, for each square meter, second and square radian: from all three, or from those that `which` asks for. */
export function fromEarth(el, which = [1, 1, 1]) {
  const near = SHELLS.crust * Math.cos(el * RAD),
    half = r => Math.sqrt(Math.max(0, r * r - near * near));
  let all = 0;
  for (const [top, foot, parts, heavy] of LAYERS) {
    const made = parts.reduce((n, part, i) => n + which[i] * part * 1e-6 * SENDS[i], 0) * heavy; // in a cubic meter
    all += made * 2000 * (half(SHELLS.crust - top) - half(SHELLS.crust - foot));
  }
  return all / (4 * Math.PI);
}
export const earthOn = pose => sum(el => fromEarth(el) * outlineOf(pose, el));
/** On each square centimeter, from all of those directions together. */
export const earthShine = which => sum(el => fromEarth(el, which)) / 1e4;
let steps = null;
/** One of those directions, as often as they come from there, in degrees below the horizon. */
export function belowAt(share) {
  if (!steps) {
    steps = [0];
    for (let el = 0.25; el < 90; el += 0.5) steps.push(steps.at(-1) + fromEarth(el) * Math.cos(el * RAD));
  }
  const goal = share * steps.at(-1),
    i = steps.findIndex(s => s >= goal);
  return i < 1 ? 0 : (i - 1 + (goal - steps[i - 1]) / (steps[i] - steps[i - 1])) / 2;
}

// --- What is left of the Big Bang ------------------------------------------------------------------------------------------------------------
/** Neutrinos in each cubic centimeter of space, and those in a body of 70 kg at any moment. */
export const RELICS = 336;
export const INSIDE = (RELICS * 70e3) / 1.01;

// --- Dark matter -----------------------------------------------------------------------------------------------------------------------------
/** How much of it there is here, in grams for each cubic centimeter: as much as 0.4 billion electron volts. */
const DARK = 0.4 * 1.78266e-24,
  /** Its particles fly every which way, about so fast along each of three directions, and the Galaxy can't hold those that are faster than the second number. In km a second. */
  SWARM = 168,
  FASTEST = 544;
/** The way that our Sun flies through it, and from where the wind seems to blow. */
export const WIND = unit(AGAINST.galaxy);
const bell = random => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
/** How one of its particles flies past us, in km a second, among the stars. */
export function darkOne(random) {
  for (;;) {
    const v = [0, 0, 0].map(() => SWARM * bell(random));
    if (len(v) < FASTEST) return sub(v, AGAINST.galaxy);
  }
}
/** How fast they come at us on average, in km a second. */
export const DARK_SPEED = 353;
/** How many milligrams of it go through somebody in so many years. */
export const darkIn = years => DARK * DARK_SPEED * 1e5 * 3000 * years * 3.15576e7 * 1000;

// --- You -----------------------------------------------------------------------------------------------------------------------------------
/** Neutrinos that a body of 70 kg sends out in a second: 4,200 from potassium, and 3,080 from carbon that cosmic rays have made. */
export const OWN = { potassium: 4200, carbon: 3080 };
/** Those of so many seconds, each as { from, dir }: from anywhere in the body, to anywhere. */
export function shine(person, seconds, random) {
  const out = [];
  for (let left = -Math.log(1 - random()); left < (OWN.potassium + OWN.carbon) * seconds; left -= Math.log(1 - random())) out.push({ from: somewhere(person, random), dir: anyWay(random) });
  return out;
}
/** How many of them go through somebody who stands so many meters away. */
export const toNext = far => ((OWN.potassium + OWN.carbon) * outlineOf('stands', 0)) / (4 * Math.PI * far * far);
