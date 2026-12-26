// The page that shows who could have found us. One film without a cut: midnight over the visitor's own city, with the spot in the sky from which the Earth passes in front of the Sun, a year in which that spot goes once around the sky, then all of
// the stars that it has come by from outside, where they lie in one thin disc, and in the end the view from one of them. The sums are in ../spotted.js, and scene/spotted.js draws it.
import { aspect, barsBelow, changed, inClip, narrow, onChange, scene, state, $ } from './state.js';
import { clock, setTime, showSpeeds, time } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { starAt, starPath, updateQuietly } from './share.js';
import { called, ownDay } from './born.js';
import { deepen, look as lookOf } from './among.js';
import { UPS, anglesOf, around } from '../camera.js';
import { DAY, SUN_R, earth, lookToward } from '../astro.js';
import { LY } from '../stars.js';
import { HALF, YEAR, crossingOf, filmOf, hosts, inFront, midnightOf, partAt, planeAt, poleAt, readSpotted, seesUs, spottedWhat, stageAt, yearOf } from '../spotted.js';
import { RAD, add, angle, clamp, cross, dot, len, lerp, mul, slerp, smooth, spin, sub, toSky, unit } from '../math.js';

/** Those that the film tells about on the way through the year, and the one that it ends at. */
const TOLD = ['Wasat', 'Asellus Australis', 'Wolf 359', 'K2-240', 'Ainalrami', 'Van Maanen’s Star', 'Teegarden’s Star'],
  GOAL = 'Teegarden’s Star',
  /** Seconds from one moment on the strip to another, and from the ground to the sky without it. */
  GLIDES = 1.6,
  LIFTS = 2.2,
  FOV = 42,
  /** So many seconds of its part have gone by when the star at the end is close. */
  ARRIVED = 2.6,
  /** How far out the disc is drawn, in light-years. */
  REACH = 100,
  /** From how high above it one looks at it, in degrees. */
  ABOVE = 48,
  LEVEL = 2.5,
  /** From so many light-years away, one can tell its turns from each other. */
  CLOSE = 122,
  /** The round picture with the Sun comes so many times closer, to show the Earth. */
  CLOSER = 6;

// --- The stars -------------------------------------------------------------------------------------------------------------------------------------------
const plain = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
let found = null;
/** All stars of the map that are in the strip in our time, and some with planets that are too faint for the map. Null as long as nobody knows here how far they are. */
function starsNow(year) {
  if (!known.moves) return null;
  if (found) return found;
  const pole = poleAt(year),
    listed = scene.sky.stars.flatMap((s, i) => (Math.abs(dot(s.dir, pole)) < 0.012 && seesUs(s, year) ? [{ ...s, i, key: starPath(i), name: called(i).startsWith('HIP') || called(i) === 'A star' ? '' : called(i) }] : []));
  return (found = [...listed, ...hosts().map(s => ({ ...s, key: plain(s.name) }))]);
}
/** One by the end of its address, or undefined. */
const starBy = (stars, path) => stars.find(s => s.key === path) ?? stars.find(s => s.i !== undefined && s.i === starAt(path));

// --- The page -------------------------------------------------------------------------------------------------------------------------------------------
export function showSpotted(what) {
  const page = readSpotted(what) ?? readSpotted(''),
    was = state.spotted;
  if (was && !was.waiting && was.place === state.place) {
    was.what = what;
    return open(was, page, true);
  }
  const w = (state.spotted = { what, waiting: true, runs: false });
  showSpeeds();
  learn().then(() => state.spotted === w && begin(w, page));
}
/** When the texts are here, and how far each star is. */
function begin(w, page) {
  deepen();
  const { place } = state,
    from = midnightOf(place, Date.now()),
    stars = starsNow(yearOf(from));
  if (!stars) return void ((w.trouble = true), changed());
  const list = stars.map(star => {
      const crossing = crossingOf(star, from);
      return { ...star, crossing, day: (crossing.ms - from) / DAY, dir: crossing.dir };
    }),
    told = TOLD.map(name => list.find(s => s.name === name))
      .filter(s => s && s.day > 5 && s.day < 360)
      .sort((a, b) => a.day - b.day),
    film = filmOf(told.map(s => [s.key, s.day])),
    goal = list.find(s => s.name === GOAL) ?? told.at(-1);
  for (const s of list) Object.assign(s, { at: film.parts.year + film.year.when(s.day), mark: told.includes(s), act: s.ly ? { spotted: s.key } : { star: s.i }, there: s.i === undefined ? mul(s.dir, s.ly * LY) : scene.where(`star:${s.i}`) });
  const dir = unit(earth(from)),
    { el } = lookToward(place, dir, from),
    own = ownDay();
  Object.assign(w, {
    waiting: false,
    place,
    from,
    film,
    stars: list,
    told,
    goal,
    star: goal,
    plane: planeAt(yearOf(from)),
    half: HALF,
    south: place.lat < toSky(dir).dec, // from there one looks north to see it, and then everything goes the other way
    low: el < 9, // it does not come up, or hardly
    born: own ? Date.parse(`${own.day}T12:00Z`) : null,
    u: 0,
    runs: false,
    over: false,
    filmed: false,
    glide: null,
    followed: true,
    last: null,
    stage: null,
  });
  setTime(from, 0, null, 'spotted');
  open(w, page, false);
  changed();
}
/** Show what an address asks for: the film, one of its parts, a day or a star. */
function open(w, page, here) {
  const { film } = w,
    { parts, year } = film;
  if (page.star) {
    const star = starBy(w.stars, page.star);
    if (!star?.ly) return open(w, readSpotted(''), here); // not in the strip, or none of ours. The address is put right with that
    w.star = star;
    return jump(w, parts.there + ARRIVED, true);
  }
  w.star = w.goal;
  if (page.day) return jump(w, parts.year + year.when(dayOf(w, page.day)), false);
  if (page.part) return jump(w, stagesAt(w, page.part === 'spot' ? 'dims' : 'groove'), false);
  jump(w, 0, true);
}
const stagesAt = ({ film }, key) => film.stages.find(([name]) => name === key)[2];
/** How many days after the beginning of the film that day of the year comes, at noon in the visitor's own city. */
function dayOf({ from }, [month, day]) {
  const year = new Date(from).getUTCFullYear();
  for (const y of [year, year + 1, year + 2]) {
    const n = (Date.UTC(y, month - 1, day, 12) - from) / DAY;
    if (n > 0) return Math.min(n, YEAR / DAY);
  }
  return 0;
}
/** Go to some second of the film, and on from there if it `runs`. */
function jump(w, u, runs) {
  Object.assign(w, { u: clamp(u, 0, w.film.long), runs: runs && !scene.calm, over: false, filmed: false, glide: null });
  show(w);
  flyTo(w, 2.6);
  scene.touch();
}

// --- What is shown --------------------------------------------------------------------------------------------------------------------------------------
/** What the clock of the picture says at a second of the film. In the disc it runs until the light of the next crossing gets to the star at which the film ends. */
function msAt({ film: { parts, year }, from, goal, star }, u) {
  if (u < parts.year) return from + u * 1000;
  if (u < parts.disc) return from + year.at(u - parts.year) * DAY;
  if (u >= parts.there && star !== goal) return star.crossing.ms;
  const after = from + YEAR;
  return lerp(after, Math.max(goal.crossing.ms + goal.ly * YEAR, after), run((u - parts.disc - 10.5) / (parts.there - parts.disc - 10.5)));
}
/** From standing still to standing still, with an even pace in between. */
const run = x => (x = clamp(x)) && (x < 0.2 ? (x * x) / 0.32 : x > 0.8 ? 1 - (1 - x) ** 2 / 0.32 : 0.125 + (x - 0.2) * 1.25);
/** Tell the picture and the clock how late it is. */
function show(w) {
  const { film, u, stars, plane, half, told } = w,
    { parts } = film,
    ms = msAt(w, u),
    v = u - parts.year,
    day = v > 0 ? film.year.at(Math.min(v, parts.disc - parts.year)) : 0,
    out = u - parts.disc,
    hit = told.findLast(s => s.at <= u);
  time.ms = ms;
  document.body.classList.toggle('lifting', out >= 0 && out < 17); // the lines of the disc lie behind the words
  w.part = partAt(film, u);
  w.stage = stageAt(film, u);
  scene.spotted.show = {
    stars,
    plane,
    half,
    u,
    spot: unit(earth(ms)),
    swept: Math.min(1, (day * DAY) / YEAR),
    hurry: v > 0 && out < 0,
    ring: smooth(3.2, 4.6, u) * smooth(3, 0.5, out),
    band: 0.4 * smooth(8, 10, u) + 0.6 * smooth(-0.5, 2, v),
    trail: smooth(0.5, 2.5, v) * smooth(-0.2, -1.6, out),
    hit: hit && u - hit.at < 2.6 && out < 0 ? u - hit.at : -1,
    note: v > 0 && out < -1.2 ? clock.short(ms) : '',
    soft: smooth(-2.6, -0.2, out), // the sky gets as dark as it is from outside
    disc: out >= 0 && discAt(w, u, out),
    look: eyepiece(w, u),
  };
}
function discAt(w, u, x) {
  const there = u - w.film.parts.there,
    gone = smooth(1, 3.4, there);
  return {
    reach: REACH,
    grown: smooth(0.6, 7, x),
    lines: smooth(0.8, 3, x) * (1 - gone),
    gloss: smooth(2, 5, x) * (1 - gone),
    band: smooth(2.4, 0.2, x),
    dims: smooth(0.2, 3, x) * smooth(17, 14, x),
    stars: 1 - 0.75 * gone,
    names: smooth(2.4, 3.6, x) * smooth(16, 14.6, x),
    years: smooth(5.2, 6.4, x) * smooth(15.6, 14.4, x),
    born: w.born === null ? null : (time.ms - w.born) / YEAR,
  };
}
/**
 * Where everything stands around the Sun in the last part, from the Sun's own place in parts of the height of the picture, to the right and down: the star next to which we are, the round picture with the Sun in it, and below that the curve of
 * its light, if there is room for it.
 */
function layout() {
  const { right, bottom } = scene.cover,
    shape = aspect(),
    { clientHeight: h } = $('#view'),
    clip = inClip(),
    seat = !clip && document.body.classList.contains('seated'),
    small = narrow(),
    card = $('#card'),
    open = small && !clip && !seat && card.classList.contains('open'),
    middle = (1 - bottom) / 2,
    half = ((1 - right) * shape) / 2,
    above = middle - (clip ? (shape < 0.8 ? 0.1 : 0.06) : seat ? 0.04 : (small ? 100 : 76) / h),
    below = 1 - (clip || seat ? 0.04 : open ? 1 - card.getBoundingClientRect().top / h : barsBelow() + (small ? 0 : 56 / h)) - middle;
  if (half > 1.1 * above) {
    const free = half - (small && !clip && !seat ? 58 / h : 0.03), // the buttons at the right edge of a phone stay clear of it
      r = Math.min(0.37 * half, 0.73 * above, (free - 0.035) / 2),
      x = Math.min(free - r, 1.9 * r),
      y = -Math.min(above - r - 0.01, 0.45 * r),
      top = y + r + 40 / h;
    return { r, x, y, star: [-Math.min(0.88 * half, 0.62), -0.4 * above, Math.min(0.13, 0.4 * above)], curve: below - top > 0.07 ? { x: x - r, y: top, w: 2 * r, h: Math.min(0.09, below - top - 24 / h) } : null };
  }
  const r = Math.min(0.74 * half, 0.45 * above),
    words = clip ? 0.2 : 0.17,
    top = 24 / h,
    high = below - words - top - 22 / h;
  return { r, x: 0, y: -1.24 * r, star: [-half, 0, 0.3 * half], curve: high > 0.03 ? { x: -0.5 * half, y: top, w: 1.4 * half, h: Math.min(0.08, high), bare: true } : null };
}
/** The Sun from there: the round picture, how close it is, and what the Earth and the Moon do in it. */
function eyepiece(w, u) {
  const x = u - w.film.parts.there,
    { star } = w,
    astray = angle(scene.camera.view.mode === 'world' ? around(UPS.sun, scene.camera.view.lon, scene.camera.view.lat) : star.dir, star.there),
    open = smooth(7.4, 9.2, x) * (1 - smooth(0.0015, 0.004, scene.camera.flying ? 0 : astray));
  if (!open) return x > -4 ? { star, open: 0 } : null;
  const { crossing: c } = star,
    { r, x: right, y: down, curve } = layout(),
    near = smooth(10.4, 12, x) * (1 - smooth(14, 15.6, x)),
    zoom = CLOSER ** near,
    ms = c.ms + lerp(-0.56, 0.6, clamp((x - 8) / (w.film.long - w.film.parts.there - 9))) * c.hours * 36e5,
    by = inFront('earth', c, ms).map(v => v * (1 - (1 - near) / zoom));
  return { star, open, r, x: right, y: down, unit: 0.84 * r * zoom, by, crossing: c, ms, names: smooth(10, 10.6, x), curve: curve && { ...curve, fade: smooth(13.4, 14.6, x) } };
}
/** So many times larger than it looks from there is the Sun in the round picture when the Earth is in the middle of it. */
export const magnified = star => (0.84 * layout().r * CLOSER * 2 * Math.tan((FOV / 2) * RAD) * star.ly * LY) / SUN_R;

// --- Where to watch from -------------------------------------------------------------------------------------------------------------------------------
/** So many degrees high the picture is before the year begins, first with a lot of the sky and then with little more than the spot. */
const closer = (u, [from, to] = narrow() ? [74, 5.6] : [62, 4.4]) => from * (to / from) ** smooth(4.6, 9.2, u) * lerp(1, 0.86, smooth(9.2, 15.5, u));
/** Over the city at midnight: first the land, then up to the spot, and closer to it. */
function overCity(w, u) {
  const small = narrow(),
    ms = msAt(w, u),
    { az, el } = lookToward(w.place, unit(earth(ms)), ms),
    wide = small ? 74 : 62,
    up = smooth(1.7, 5, u),
    fov = closer(u);
  return { mode: 'ground', place: null, az, alt: Math.min(lerp((small ? 0.12 : 0.26) * wide, el - 0.02 * fov, up), 89.5), fov, roll: 0 };
}
/** Along the strip: the spot runs ahead, and the stars that it has come by stay behind it. In a hurry one needs to see more of the sky. */
function alongStrip(w, u) {
  const { film, plane, south } = w,
    { year, parts } = film,
    small = narrow(),
    v = clamp(u - parts.year, 0, parts.disc - parts.year),
    rush = (year.at(v + 0.7) - year.at(v - 0.7)) / 1.4, // days in a second
    end = smooth(3, 0.4, parts.disc - u),
    fov = u < parts.year ? closer(u) : lerp(lerp(small ? 34 : 27, small ? 66 : 58, smooth(2, 26, rush)), 62, end),
    side = Math.min(0.5 * fov * aspect(), 40), // from the middle to the edge
    up = mul(plane.z, south ? -1 : 1),
    spot = unit(earth(msAt(w, u))),
    middle = spin(spot, plane.z, -0.34 * side * RAD * (1 - end) * smooth(0, 2.4, v)),
    low = 0.05 * fov * RAD * (1 - end), // the strip runs a little above the middle, clear of the words
    { ra, dec } = toSky(unit(sub(mul(middle, Math.cos(low)), mul(up, Math.sin(low)))));
  return { mode: 'sky', ra, dec, fov, roll: 0, held: up };
}
/** How far one has to be from the disc to have all of it in the picture, in light-years. */
const allOf = () => (REACH * (narrow() ? 1.12 / Math.min(aspect(), 0.8) : 1.16)) / Math.tan((FOV / 2) * RAD);
/** From the Sun out into space: up from the plane of the disc, and away from it. */
function outside(w, x) {
  const { south, plane, goal } = w,
    all = allOf(),
    start = mul(unit(earth(w.from + YEAR)), -1), // behind the Sun, and looking the same way as at the end of the year
    side = Math.atan2(dot(goal.dir, plane.y), dot(goal.dir, plane.x)) - (narrow() ? 0.2 : 0.9), // in the end, the star at which the film ends is in front, on the right
    turn = Math.atan2(dot(start, plane.y), dot(start, plane.x)),
    on = smooth(0.8, 8.5, x),
    lon = turn + Math.atan2(Math.sin(side - turn), Math.cos(side - turn)) * on + 0.012 * x,
    lat = (south ? -1 : 1) * RAD * lerp(ABOVE * smooth(0.2, 5.6, x), LEVEL, smooth(14, 17.6, x)), // in the end almost from the side, where one sees how thin it is
    near = smooth(5.4, 9, x) * (1 - smooth(13.4, 17.2, x)), // close enough to tell the turns from each other
    ly = 0.12 * (all / 0.12) ** smooth(0.2, 5.4, x) * (CLOSE / all) ** near,
    dir = add(add(mul(plane.x, Math.cos(lat) * Math.cos(lon)), mul(plane.y, Math.cos(lat) * Math.sin(lon))), mul(plane.z, Math.sin(lat)));
  return { dir, ly, fov: lerp(62, FOV, smooth(0.2, 4, x)) };
}
/** Next to the star at the end, with the Sun in the middle of the picture. `x` is from 0, on the way there, to 1. */
function nextTo(w, x) {
  const { star, south } = w,
    slope = 2 * Math.tan((FOV / 2) * RAD), // what is as far away as the picture is high looks this wide
    [a, b, size] = layout().star.map(v => v * slope),
    p = star.there,
    dir = unit(p),
    up = mul(w.plane.z, south ? -1 : 1),
    right = unit(cross(up, dir)),
    above = cross(dir, right),
    from = outside(w, w.film.parts.there - w.film.parts.disc - 2.4),
    was = sub(mul(from.dir, from.ly * LY), p),
    to = unit(add(sub(dir, mul(right, a)), mul(above, b))),
    far = len(was) * (radiusOf(star) / size / len(was)) ** x;
  return add(p, mul(slerp(unit(was), to, smooth(0, 0.7, x)), far));
}
const radiusOf = star => (star.i === undefined ? star.radius * SUN_R : (scene.among.looks.get(star.i) ?? scene.among.looks.set(star.i, lookOf(star.i)).get(star.i)).radius);
function viewOf(w, u = w.u) {
  const { film, south } = w,
    { parts } = film;
  if (u < parts.year && !w.low) return overCity(w, u);
  if (u < parts.disc) return alongStrip(w, u);
  const all = { mode: 'world', focus: 'sun', up: 'sun', k: 1, aside: 1, fov: FOV, roll: south ? 180 : 0 },
    x = u - parts.disc,
    down = smooth(-2.4, 3.2, u - parts.there);
  if (!down) {
    const { dir, ly, fov } = outside(w, x);
    return { ...all, ...anglesOf(UPS.sun, dir), dist: ly * LY, fov };
  }
  const eye = nextTo(w, down);
  return { ...all, ...anglesOf(UPS.sun, unit(eye)), dist: len(eye) };
}
function flyTo(w, seconds) {
  fly(viewOf(w), seconds);
  Object.assign(w, { followed: true, last: scene.camera.view, flies: true });
}
/** Go with the film, as long as nobody has turned the picture. In the next part of it the camera is back. */
function follow(w, was) {
  const { camera } = scene;
  if (was !== w.part) {
    w.followed = true;
    if (w.part === 'year') {
      const u = Math.min(w.u + LIFTS, w.film.long);
      fly(viewOf(w, u), LIFTS);
      return void Object.assign(w, { last: camera.view, flies: true });
    }
  } else if (camera.flying) return;
  else if (!inClip() && w.last && camera.view !== w.last) w.followed = false;
  if (!w.followed) return;
  fly(viewOf(w), 0);
  w.last = camera.view;
}
/** Be at that second of the film. */
function goTo(w, u) {
  const was = w.part;
  w.u = clamp(u, 0, w.film.long);
  show(w);
  scene.touch();
  return was;
}

// --- As time goes by -----------------------------------------------------------------------------------------------------------------------------------
/** To another moment of the film. What is in between goes by quickly, unless it lies in another part of it. */
function glideTo(w, u) {
  if (scene.calm || partAt(w.film, u) !== w.part) return jump(w, u, false);
  Object.assign(w, { runs: false, over: false, filmed: false, glide: { from: w.u, to: u, x: 0 } });
}
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followSpotted(dt) {
  const w = state.spotted;
  if (!w || w.waiting) return false;
  const { camera } = scene,
    { stage, part } = w;
  if (!camera.flying) w.flies = false;
  if (w.glide) {
    if (!camera.flying) {
      const g = w.glide;
      g.x = Math.min(1, g.x + dt / GLIDES);
      goTo(w, lerp(g.from, g.to, smooth(0, 1, g.x)));
      follow(w, part);
      if (g.x === 1) {
        w.glide = null;
        changed();
        updateQuietly();
      }
    }
  } else if (w.runs && (!camera.flying || (w.flies && part === 'year'))) {
    goTo(w, w.u + dt);
    follow(w, part);
    if (w.u >= w.film.long) {
      Object.assign(w, { runs: false, over: true, filmed: true });
      changed();
      updateQuietly();
    }
  } else if (!camera.flying && inClip()) follow(w, part);
  if (w.stage !== stage) changed(); // the card marks where we are
  const says = [w.stage, w.over, w.star.key, !!known.about?.spotted, inClip()].join();
  return says !== told && ((told = says), true);
}
/** When the light of the day on which we look back from a star gets there. */
const arrival = ({ crossing, ly = 0 }) => crossing.ms + ly * YEAR;
/** The strip goes by the seconds of the film, and the clock says which day it is, or which year. */
export function spottedClock() {
  const w = state.spotted;
  if (!w || w.waiting) return null;
  const { u, part, star } = w;
  return { at: u, text: part === 'spot' ? clock.time(time.ms) : part === 'year' ? clock.date(time.ms) : clock.month(part === 'disc' ? time.ms : arrival(star)) };
}
/** The strip has been dragged. */
export function turnSpotted(u) {
  const w = state.spotted;
  if (w.waiting) return;
  const was = w.part;
  Object.assign(w, { glide: null, over: u >= w.film.long, filmed: false });
  if (w.over) w.runs = false;
  if (scene.camera.flying) w.last = null;
  goTo(w, u);
  if (was !== w.part || scene.camera.flying) w.followed = true;
  if (w.followed) {
    fly(viewOf(w), 0);
    w.last = scene.camera.view;
  }
  changed();
}
/** Play, or stop. */
export function pressSpotted() {
  const w = state.spotted;
  if (w.waiting) return;
  if (w.over || w.u >= w.film.long) jump(w, 0, true);
  else {
    Object.assign(w, { runs: !w.runs, glide: null });
    if (w.runs && !w.followed) flyTo(w, 1.2);
  }
  changed();
  updateQuietly();
}
onChange(() => {
  const w = state.spotted;
  if (!w || state.pick?.spotted === undefined) return;
  const button = $('.play');
  button.hidden = scene.calm || !!w.waiting;
  if (!button.hidden) button.textContent = w.runs ? 'Stop' : w.over ? 'Again' : 'Play';
});

// --- Coming and going ----------------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leaveSpotted(kind) {
  if (!state.spotted || kind === 'spotted') return;
  state.spotted = scene.spotted.show = null;
  document.body.classList.remove('lifting');
  told = '';
  showSpeeds();
  scene.touch();
}
/** The visitor has moved to another city. */
export const moveSpotted = () => choose({ spotted: '' });
/** How near one may come, and how far away. */
export function reachOfSpotted(view) {
  const w = state.spotted;
  if (view.mode !== 'world') return { fov: [0.5, narrow() ? 100 : 92] };
  return { fov: [view.fov, view.fov], dist: w.part === 'there' ? [view.dist, view.dist] : [0.05 * LY, 3000 * LY], haste: 1.3 };
}
/** How much of the foot of the picture the words need. */
export const underSpotted = small => (small ? (state.spotted.part === 'there' ? 0.135 : 0.2) : 0.1);
/** What goes into the address: the part, the day or the star at which the film has been stopped. After the film it stays the one of the film. */
export function spottedHere(what = '') {
  const w = state.spotted;
  if (!w || w.waiting) return w?.what ?? what;
  const own = w.star !== w.goal ? { star: w.star.key } : {};
  if (w.part === 'there' && (w.star !== w.goal || !(w.runs || w.filmed))) return spottedWhat({ star: w.star.key });
  if (w.runs || w.filmed || w.u === 0) return spottedWhat(own);
  const u = w.glide?.to ?? w.u,
    part = partAt(w.film, u);
  if (part !== 'year') return spottedWhat({ part });
  const at = new Date(msAt(w, u));
  return spottedWhat({ day: [at.getUTCMonth() + 1, at.getUTCDate()] });
}
export const ON_SPOTTED = {
  /** To one of the parts, by its button, and on from there. Whoever wants less motion gets to where there is most to see. */
  part(key) {
    const w = state.spotted,
      { parts, stages } = w.film,
      at = parts[key] + (key === 'there' ? ARRIVED : 0.01);
    jump(w, scene.calm ? stages.find(([, from]) => from >= parts[key] - 1e-6)[2] : key === 'spot' ? 0 : at, true);
    changed();
    updateQuietly();
  },
  /** To one of the stages, by its row on the card. */
  stage: key => glideTo(state.spotted, stagesAt(state.spotted, key)),
  /** For whoever wants less motion: on to the next thing that there is to see, and from the end back to the start. */
  next() {
    const w = state.spotted,
      next = w.film.stages.find(([, from]) => from > w.u + 1e-6);
    jump(w, next ? next[2] : 0, false);
    w.over = !next;
    changed();
    updateQuietly();
  },
};
