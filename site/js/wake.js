// The way that the Earth has left behind it. No place in space has a mark on it, so where the Earth was on some day depends on what is said to stand still:
// the afterglow of the Big Bang, the middle of our Galaxy, or the Sun. In a lifetime the Sun flies straight ahead against the first two, and the Earth
// circles it on the way. So the same years are a wave, a corkscrew, or only a circle.
import { AU, DAY, ECLIPTIC_UP, earth } from './astro.js';
import { RAD, add, clamp, cross, dot, fromSky, len, lerp, mul, smooth, sub, unit } from './math.js';

/** One time around the Sun, until the same stars stand behind it: 365 days, 6 hours and 9 minutes. */
export const LAP = 365.25636 * DAY;

/** The Galaxy's own compass: toward its middle, along the way it turns, and up out of its disk. */
const POLE = fromSky(192.8595, 27.1283),
  MIDDLE = fromSky(266.405, -28.9362),
  INWARD = unit(sub(MIDDLE, mul(POLE, dot(MIDDLE, POLE)))),
  AHEAD = cross(POLE, INWARD);
/** A direction by its longitude and latitude in the Galaxy, in degrees. */
export const galactic = (l, b) => add(mul(add(mul(INWARD, Math.cos(l * RAD)), mul(AHEAD, Math.sin(l * RAD))), Math.cos(b * RAD)), mul(POLE, Math.sin(b * RAD)));

/** What to measure against, and how the Sun moves then, in km a second. The sources are in about/wake.js. */
export const AGAINST = {
  glow: mul(galactic(264.021, 48.253), 369.82),
  galaxy: add(mul(AHEAD, 248), add(mul(INWARD, 11), mul(POLE, 7))),
  sun: [0, 0, 0],
};

/** Where the Sun was at a moment, as seen from where it is `now`, in km. `way` is how it moves, and `squeeze` how many times shorter to draw that. */
export const sunThen = (then, now, way, squeeze = 1) => mul(way, (then - now) / 1000 / squeeze);
/** And the Earth. */
export const earthThen = (then, now, way, squeeze = 1) => add(sunThen(then, now, way, squeeze), earth(then));
/** How far away that is by now, in km. */
export const farFrom = (then, now, way) => len(sub(earth(now), earthThen(then, now, way)));

/** How the Earth moves around the Sun, in km a second. */
export const orbiting = ms => mul(sub(earth(ms + 36e5), earth(ms - 36e5)), 1 / 7200);
/** How the Earth moves, all in all. */
export const moving = (ms, way) => add(orbiting(ms), way);
/** The least and the most of that within a year, in km a second, and how much it is on average. */
export function pacesOf(ms, way) {
  const all = Array.from({ length: 74 }, (_, i) => len(moving(ms + i * 5 * DAY, way)));
  return { least: Math.min(...all), most: Math.max(...all), usual: all.reduce((a, b) => a + b) / all.length };
}

/** When the Earth last was, and next will be, at the same place next to the Sun, and how often it has been back. */
export function backAgain(then, now) {
  const times = Math.max(0, Math.floor((now - then) / LAP));
  return { times, last: then + times * LAP, next: then + (times + 1) * LAP };
}
/** From when on there is something to go back through: from that day, or if we measure against the Sun from the last time around. */
export const sinceWhen = (then, now, against) => (against === 'sun' ? backAgain(then, now).last : then);

/** So many times shorter is a year drawn while we look at many of them. If it were much more, the wave would run back on itself, which the Earth never does. */
export const SQUEEZED = 8;
const FAR_OUT = [0.05 * AU, 2 * AU];
/** Close to the Earth everything has its real length. `dist` is how far away we look from, in km. */
export const squeezeAt = dist => Math.exp(lerp(0, Math.log(SQUEEZED), smooth(...FAR_OUT.map(Math.log), Math.log(dist))));
/** What we look at from there: the Earth itself close by, and farther out the Sun it circles, or a year would shake us from side to side. */
const HOLD = [0.12 * AU, 3 * AU];
export const middleAt = (then, now, way, dist) => add(sunThen(then, now, way, squeezeAt(dist)), mul(earth(then), 1 - smooth(...HOLD.map(Math.log), Math.log(dist))));

/** The direction that we came from. `way` is how the Sun moves. If that stands still, it goes by the Earth at that moment. */
export const backOf = (way, ms) => unit(mul(len(way) > 1 ? way : orbiting(ms), -1));
/** Axes to look along: x goes back there, and z as far out of the plane of the planets as that allows. */
export function uprightOver(x) {
  const z = unit(sub(ECLIPTIC_UP, mul(x, dot(x, ECLIPTIC_UP))));
  return { x, y: cross(z, x), z };
}

/** How many minutes to leave between two rings that show where the Earth was, so that they stand apart. `speed` is in km a second. */
export const stepOf = speed => [1, 2, 5, 10, 20, 30].find(minutes => minutes * 60 * speed > 14e3) ?? 60;

/** One lap around the Sun, backward from `now`: four numbers a point, where it is in AU and how much of the lap lies between. */
export function lapOf(now, points = 144, at = earth, long = LAP) {
  const list = new Float32Array((points + 1) * 4);
  for (let i = 0; i <= points; i++) list.set([...mul(at(now - (i / points) * long), 1 / AU), i / points], i * 4);
  return list;
}

/** The birthdays since a day like "1999-03-14", as moments at the same hour: [age, ms]. A day that leaves out most years, February 29, moves to March 1. */
export function birthdaysOf(day, ms, now) {
  const [year, month, date] = day.split('-').map(Number),
    hour = ms - Date.UTC(year, month - 1, date),
    list = [];
  for (let age = 1; ; age++) {
    const at = Date.UTC(year + age, month - 1, date) + hour;
    if (at > now) return list;
    list.push([age, at]);
  }
}

/** The flight back: seconds for the way up from the Earth, for all the years, and for coming down again. */
export const flightOf = laps => ({ up: 3.4, along: clamp(7 + laps * 0.34, 7, 24), down: 5 });
/** How a flight goes after so many seconds: how far we have risen, how much of the way lies behind us, and how far we have come down again, from 0 to 1. */
export function stageOf({ up, along, down }, s) {
  const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t)),
    begins = up * 0.62, // the years begin to go by before we are all the way up
    ends = begins + along,
    lands = ends - down * 0.12;
  return { up: ease(s / up), along: ease((s - begins) / along), down: ease((s - lands) / down), over: s >= lands + down };
}
