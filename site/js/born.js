// A day in the past, as far as the stars are concerned: how far its light has come, which stars that has passed, how old someone born then
// would be on other planets, and what stood in the sky.
import { Body, MoonPhase, Illumination, MakeTime, PlanetOrbitalPeriod, SunPosition } from './vendor/astronomy.js';
import { eclipsesAfter } from './eclipses.js';

const DAY = 864e5;
/** A year, as light-years count them. */
export const YEAR = 365.25 * DAY;
/** The first day that can be asked for. */
export const FIRST = '1800-01-01';

/** Noon by the Sun on a day like "1999-03-14", at some longitude. Null if there is no such day, or if it has yet to come. */
export function noonOf(day, lon = 0, now = Date.now()) {
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || day < FIRST) return null;
  const noon = Date.parse(`${day}T12:00Z`);
  // In the far east the day begins half a day before Greenwich's.
  if (!noon || new Date(noon).toISOString().slice(0, 10) !== day || noon - DAY > now) return null;
  return Math.min(noon - (lon / 15) * 36e5, now);
}
/** How far its light has come, in light-years, which is the same as how many years ago it was. */
export const reachOf = (ms, now = Date.now()) => (now - ms) / YEAR;
/** How many birthdays there have been, by the calendar. Both are days like "1999-03-14". */
export const birthdays = (day, today) => today.slice(0, 4) - day.slice(0, 4) - (today.slice(5) < day.slice(5) ? 1 : 0);

/** Whether a star gets well above the horizon at some latitude. */
const rises = (dec, lat) => Math.abs(dec - lat) < 82;
/** Those that anyone can see on a dark night. */
export const byEye = s => s.ly && s.mag <= 6.5;
/**
 * The birthday star: its light set out for us when this light set out from here. It is the brightest of those whose distance fits, and that
 * rise at this latitude. If there is none, it is the next one that will fit: { i, next }. `stars` are { ly, mag, dec }, and `named(i)` says
 * whether one has a name of its own.
 */
export function starOf(stars, reach, lat, named = () => false) {
  const seen = (s, faintest) => byEye(s) && s.mag <= faintest && rises(s.dec, lat),
    off = Math.max(0.45, reach * 0.012), // about as well as the distances are known
    looks = i => stars[i].mag - (named(i) ? 1 : 0); // a name of its own makes up for being a little fainter
  let now = -1;
  stars.forEach((s, n) => {
    if (seen(s, 5.5) && Math.abs(s.ly - reach) < off && (now < 0 || looks(n) < looks(now))) now = n;
  });
  if (now >= 0) return { i: now, next: false };
  let i = -1;
  stars.forEach((s, n) => {
    if (seen(s, 4.5) && s.ly > reach && (i < 0 || s.ly < stars[i].ly)) i = n;
  });
  return i < 0 ? null : { i, next: true };
}
/**
 * The stars worth telling about on the way, in the order in which the light gets to them. They are the brightest of those that have a name of
 * their own, and none of them comes sooner after another than `apart` light-years. `named(i)` says whether a star has a name.
 */
export function landmarksOf(stars, named, reach, most, apart = 0) {
  const list = [];
  for (let i = 0; i < stars.length && list.length < most && stars[i].mag <= 6.5; i++) {
    const { ly } = stars[i];
    if (ly && ly <= reach && named(i) && !list.some(n => Math.abs(stars[n].ly - ly) < Math.max(apart, 0.02))) list.push(i);
  }
  return list.sort((a, b) => stars[a].ly - stars[b].ly);
}
/** The bright ones that it gets to next, soonest first. */
export function comingOf(stars, named, reach, most) {
  const list = [];
  for (let i = 0; i < stars.length && stars[i].mag <= 3; i++) if (stars[i].ly > reach && named(i)) list.push(i);
  return list.sort((a, b) => stars[a].ly - stars[b].ly).slice(0, most);
}

/** How old something from that day is on each of the other planets, in their own years, and when the next birthday there is. */
export const elsewhere = (ms, now = Date.now()) =>
  ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'].map(key => {
    const year = PlanetOrbitalPeriod(Body[key[0].toUpperCase() + key.slice(1)]) * DAY,
      age = (now - ms) / year;
    return { key, age, next: ms + (Math.floor(age) + 1) * year };
  });

/** The Earth goes around the Sun at 29.8 km a second, which makes 940 million km a year. */
const ORBIT = 2 * Math.PI * 149597870.7;
export const travelled = (ms, now = Date.now()) => reachOf(ms, now) * ORBIT;
/** Days from one day to another. Both are like "1999-03-14". */
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const BILLION = 1e12 / DAY; // seconds, counted in days
/** The next round numbers for someone who is so many days old, today included: a thousand days, a billion seconds, and on which day that is. */
export function roundNumbers(old) {
  const days = Math.max(1, Math.ceil(old / 1000)) * 1000,
    billions = Math.max(1, Math.ceil(old / BILLION));
  return { days, billions, on: Math.floor(billions * BILLION) };
}

const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
/** What horoscopes say: the sign, or two of them if the Sun went from one to the other about then. */
export function signsOf(ms) {
  const at = SunPosition(new Date(ms)).elon / 30,
    sign = Math.floor(at),
    beside = at - sign < 0.02 ? sign + 11 : at - sign > 0.98 ? sign + 1 : null;
  return [sign, beside].filter(n => n !== null).map(n => SIGNS[n % 12]);
}
/** The Moon's shape: "A thin crescent, waxing", and how much of it was lit, from 0 to 1. */
export function moonOf(ms) {
  const at = MoonPhase(MakeTime(new Date(ms))),
    lit = Illumination(Body.Moon, MakeTime(new Date(ms))).phase_fraction,
    way = at < 180 ? 'growing' : 'shrinking',
    shape = lit < 0.02 ? 'New' : lit > 0.98 ? 'Full' : Math.abs(lit - 0.5) < 0.06 ? `Half, ${way}` : lit < 0.5 ? `A crescent, ${way}` : `More than half, ${way}`;
  return { lit, shape };
}
/** The first time after it that the Moon covered all of the Sun, somewhere on Earth. */
export const firstTotal = ms => eclipsesAfter(ms, 24).find(e => e.kind === 'sun' && e.type === 'total') ?? null;

/** Days that everyone shares: what happened, in a few words and in a few more. */
export const SHARED = {
  '1879-03-14': ['Albert Einstein is born', 'He grew up to show that nothing can overtake light. So nothing that has happened since can catch up with the light of this day.'],
  '1903-12-17': ['The first flight of an airplane', 'Orville Wright stayed in the air for 12 seconds. The light of that moment has been in flight ever since.'],
  '1957-10-04': ['The first satellite', 'Sputnik circled the Earth every hour and a half, and beeped. It burned up after three months. The light that it threw back is still going.'],
  '1961-04-12': ['The first human in space', 'Yuri Gagarin went once around the Earth, in 108 minutes.'],
  '1969-07-20': ['The first landing on the Moon', 'Neil Armstrong and Buzz Aldrin landed the Eagle. Their walk on the Moon took two and a half hours.'],
  '1977-09-05': ['Voyager 1 sets out', 'Nothing that people have built has gone farther. In all these years, Voyager has come about as far as light goes in one day.'],
  '1990-04-24': ['The launch of Hubble', 'Since then it has looked at light that is billions of years old. The light of its own launch has only just set out.'],
};
