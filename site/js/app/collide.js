// Two galaxies that meet: real pairs from long before today until long after it, our own Galaxy and Andromeda, and two that the visitor puts together.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, goLive, showSpeeds } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { known, learn } from './know.js';
import { ownPair } from '../collide.js';
import { lerp3 } from '../scene/collide.js';
import { MLY } from '../scene/galaxies.js';
import { DEG, RAD, clamp, dot, len, lerp, smooth, sub, unit } from '../math.js';

/** How long the film of a pair takes until today, how long it stays there, and how long it goes on after that, in seconds. For the others, all of it. */
const BEFORE = 10.5,
  STAYS = 7.6,
  AFTER = 13,
  WHOLE = 24,
  /** For our own Galaxy and Andromeda, and how long it takes to come out from behind ours. */
  OURS = 30,
  OUT = 4.5,
  /** So long the last picture stays before the next film begins, when they run one after the other. */
  RESTS = 3.5,
  /** The camera has a field of view of 42 degrees, and that is half of it. */
  HALF = Math.tan(21 * RAD),
  /** How long to wait for a photo that is still on its way. */
  PATIENCE = 8,
  /** How far behind our own Galaxy the camera is when its film begins, in units of 15 kiloparsecs. */
  BEHIND = 5.4;

// --- Which one ---------------------------------------------------------------------------------------------------------------------

/** The real ones. */
const pairs = () => known.about.collide.PAIRS;
/** Two of the visitor's own: "equal-near-along". `YOURS` is the one to begin with. */
export const YOURS = 'equal-near-along';
const madeUp = key => {
  const p = ownPair(key);
  return p && { ...p, key, own: true, ...known.about.collide.YOURS };
};
/** All that can be opened, by its name in an address. A "/sky" at the end of that says that it is seen from the Earth. */
const SKY = '/sky';
export const pairOf = key => pairs().find(p => p.key === key) ?? known.about.collide.OURS.find(p => p.key === key) ?? madeUp(key === 'yours' ? YOURS : key);
/** Those that run one after the other: all the real ones, and our own at the end. */
const running = () => [...pairs(), known.about.collide.OURS[0]];
const nextOf = key => running()[(running().findIndex(p => p.key === key) + 1) % running().length].key;
/** Its photo, once the list of them is here. */
const photoFor = p => (p?.photo && state.data.photos?.photos.find(q => q.id === p.photo)) || null;

let last = null; // the pair that was open before

/** Open the page with all of them, or one: "all", "mice". Called by choose. */
export function showCrash(what) {
  const was = state.crash;
  if (!known.about) {
    state.crash = { what, waiting: true, speeds: [] };
    learn().then(() => state.crash?.waiting && state.crash.what === what && known.about && choose({ crash: what }));
    return showSpeeds();
  }
  if (time.borrowed) goLive();
  const all = what === 'all',
    [key, ...rest] = what.split('/'),
    p = all ? (running().find(q => q.key === last) ?? pairs()[0]) : pairOf(key),
    sky = !all && rest.length > 0;
  if (!p || (sky && !(p.here && `/${rest.join('/')}` === SKY))) return choose({ crash: p ? key : 'all' });
  if (was?.p?.key === p.key) {
    // The same one, from the page with all of them or back to it. Nothing moves, unless it is seen from somewhere else now.
    state.crash = Object.assign(was, { what, all });
    if (was.sky !== sky) turnTo(was, sky);
    return showSpeeds();
  }
  scene.galaxies.wake();
  open(p, { what, all, sky }, was ? 2.6 : 5.5);
  showSpeeds();
}
function open(p, more, seconds) {
  const layer = scene.pairs,
    photo = photoFor(p);
  last = p.key;
  layer.open(p, photo);
  const c = (state.crash = { ...more, p, photo, it: layer.it, s: 0, runs: false, ready: false, over: false, free: false, waited: 0, picture: true, speeds: [] });
  c.film = filmOf(c);
  Object.assign(scene.galaxies, { plain: true, chosen: null, slice: null });
  // Whoever wants less motion begins with today.
  c.s = scene.calm ? c.film.today : 0;
  show(c);
  fly(poseAt(c, c.s), seconds);
}
/** From outside to where the Sun is, or back, while the clock stands still. */
function turnTo(c, sky) {
  const from = scene.galaxies.guest.aim;
  c.sky = sky;
  c.film = filmOf(c);
  Object.assign(c, { s: c.over ? c.film.takes : c.film.when(c.t), free: false });
  show(c);
  fly(poseAt(c, c.s), scene.calm ? 0 : 2.4);
  c.moves = { from, s: 0, of: 2.2 };
}
/** `kind` is what comes next. */
export function leaveCrash(kind) {
  if (!state.crash || kind === 'crash') return;
  const { waiting } = state.crash;
  state.crash = null;
  if (waiting) return;
  scene.galaxies.plain = false;
  scene.pairs.open(null);
}

// --- The film ----------------------------------------------------------------------------------------------------------------------

/** From nothing to one, without any sudden start or end. */
const gently = x => x * x * x * (x * (x * 6 - 15) + 10);
/** The way through a list of rising numbers and back: from the first of each pair to the second, or the other way round. */
function through(list, x, from, to) {
  let [lo, hi] = [0, list.length - 1];
  if (x <= list[0][from]) return list[0][to];
  if (x >= list[hi][from]) return list[hi][to];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (list[mid][from] <= x) lo = mid;
    else hi = mid;
  }
  return lerp(list[lo][to], list[hi][to], (x - list[lo][from]) / (list[hi][from] - list[lo][from]));
}
/** So many seconds from one time to another. It goes by slowly while the two are close to each other, and stops gently at today, the more the higher `brake` is. */
function leg(it, from, to, seconds, brake) {
  const N = 400,
    reach = it.p.wide[0] + it.p.wide[1],
    list = [[0, from]];
  for (let i = 1; i <= N; i++) {
    const t = lerp(from, to, (i - 0.5) / N),
      close = 1 / (0.45 + it.apart(t) / reach),
      stops = brake * Math.exp(-Math.abs(t) / 0.16);
    list.push([list[i - 1][0] + close + stops, lerp(from, to, i / N)]);
  }
  const all = list[N][0];
  return list.map(([s, t]) => [(s * seconds) / all, t]);
}
/** The same as seen from the Earth: slow when Andromeda grows, or moves quickly across the sky. */
function filmOfSky({ it }) {
  const until = it.merged === null ? it.until : it.merged + 3,
    N = 900,
    list = [[0, 0]];
  let was = scene.pairs.fromSun(0);
  for (let i = 1; i <= N; i++) {
    const t = (until * i) / N,
      now = scene.pairs.fromSun(t),
      turn = Math.acos(clamp(dot(was.to, now.to), -1, 1));
    list.push([list[i - 1][0] + (0.05 * until) / N + 3 * Math.abs(Math.log(now.far / was.far)) * smooth(0.6, 2, now.far) + turn / 0.42 + 0.9 * Math.exp(-i / 2), t]);
    was = now;
  }
  return { real: false, takes: list[N][0], today: 0, at: s => through(list, s, 0, 1), when: t => through(list, t, 1, 0), photo: null, out: 0, far: () => it.unit * MLY };
}
/** When each time is shown, and for how long, and how far away the camera has to be to see all of it. */
function filmOf(c) {
  if (c.sky) return filmOfSky(c);
  const { it, photo } = c,
    { p } = it,
    real = !!p.photo,
    whole = p.here ? OURS : WHOLE,
    before = leg(it, it.way.from, real ? 0 : it.until, real ? BEFORE : whole, real ? 5 : p.here ? 40 : 0),
    after = real ? leg(it, 0, it.until, AFTER, 5) : [],
    today = real ? BEFORE : 0,
    takes = real ? BEFORE + STAYS + AFTER : whole,
    at = s => (s <= (real ? BEFORE : whole) ? through(before, s, 0, 1) : s < BEFORE + STAYS ? 0 : through(after, s - BEFORE - STAYS, 0, 1)),
    when = t => (real && t > 0 ? BEFORE + STAYS + through(after, t, 1, 0) : through(before, t, 1, 0)),
    // How far things reach from the point in the middle. What has been torn away goes on outward.
    extent = t => Math.max(...it.way.at(t).map((g, i) => len(g.at) + 1.2 * p.wide[i])) * (1 + 0.05 * clamp(t - it.way.closest.t, 0, 9)),
    wide = [];
  for (let s = 0; s <= takes + 0.25; s += 0.25) {
    // An average over a few seconds, so that the camera goes back and forth without haste.
    let [sum, all] = [0, 0];
    for (let d = -3; d <= 3; d += 0.5) {
      const w = Math.exp(-d * d * 0.35);
      sum += w * Math.log(extent(at(clamp(s + d, 0, takes))));
      all += w;
    }
    wide.push([s, sum / all]);
  }
  // For our own: when it is time to come out from behind our Galaxy, because the other one is close.
  let out = 0;
  if (p.here) while (out < takes && it.apart(at(out)) > clamp(3 * it.way.closest.r, 18, 40)) out += 0.1;
  return { real, takes, today, at, when, photo, out: Math.max(0, out - 1), far: s => Math.exp(through(wide, s, 0, 1)) * it.unit * MLY };
}
/** How much wider than high the part of the picture is that nothing covers. */
const room = () => {
  const { clientWidth: w, clientHeight: h } = $('#view');
  return narrow() ? w / (h * 0.72) : Math.max(0.68, (w - 420) / h);
};
/** From our side, with what is up in the photo at the top, so that both fill the picture. */
const homeDist = ({ it, p: { frame } }) => (Math.max(frame[3] * 2.15, (frame[2] * (room() < 1 ? 2.1 : 1.7)) / room()) * it.unit * MLY) / HALF;
/** Where the camera is after so many seconds of the film. */
function poseAt(c, s) {
  const { film: f } = c,
    around = f.far(s) / HALF / Math.min(1, room()),
    view = more => ({ mode: 'world', focus: 'deep:pair', up: 'deep:pair', fov: 42, k: 1, aside: 1, roll: 0, ...more });
  if (c.sky) return view({ ...scene.pairs.stand(scene.pairs.there ? c.t : scene.pairs.shown), dist: 1e-4 * c.it.unit * MLY, fov: 62, inside: true });
  if (c.p.here) {
    // It begins behind our own Galaxy, looking past it at the other one.
    const out = gently(clamp((s - f.out) / OUT));
    return view({ lon: lerp(-10, 6, clamp(s / f.out)) + 60 * out + 40 * clamp((s - f.out - OUT) / (f.takes - f.out - OUT)), lat: lerp(13, 28, out), dist: Math.exp(lerp(Math.log(BEHIND * c.it.unit * MLY / Math.min(1, room())), Math.log(around), out)) });
  }
  if (!f.real) return view({ lon: lerp(-50, 75, s / f.takes), lat: lerp(38, 24, gently(s / f.takes)), dist: around });
  // Once around until today, when we stand where the Earth is. Then on around it.
  const come = gently(clamp(s / (BEFORE - 0.7))),
    go = clamp((s - BEFORE - STAYS) / AFTER),
    home = come * (1 - gently(clamp(go / 0.42)));
  return view({ lon: -115 * (1 - come) + 140 * gently(go), lat: 34 * (1 - come) + 30 * gently(clamp(go * 1.5)), dist: Math.exp(lerp(Math.log(around), Math.log(homeDist(c)), home)) });
}
/** Put what belongs to this second of the film on the screen: the stars, and the photo with the line that uncovers it. */
function show(c) {
  const { film: f, s } = c,
    layer = scene.pairs,
    on = s - f.today;
  c.t = f.at(s);
  layer.t = c.t;
  if (f.real) {
    const stay = on >= 0 && on <= STAYS;
    layer.line = scene.calm || c.still ? 1.1 : clamp((on - 0.7) / 3) * 1.1;
    layer.show = c.picture && (stay || c.still) ? (c.still || scene.calm ? 1 : smooth(STAYS, STAYS - 1.2, on)) : 0;
    const come = gently(clamp(s / (BEFORE - 0.7))),
      go = clamp((on - STAYS) / AFTER);
    layer.aim(come * (1 - gently(clamp(go / 0.42))));
  } else if (c.sky) layer.stand(c.t);
  else if (c.p.here) layer.aim(1 - gently(clamp((s - f.out) / OUT)));
  layer.inside = !!c.sky;
  scene.touch();
}

// --- The heartbeat -----------------------------------------------------------------------------------------------------------------

let told = '';
/** Once a frame. Returns true when the sentence on the picture should be read again. */
export function followCrash(dt, fingers) {
  const c = state.crash;
  if (!c || c.waiting) return false;
  const { camera } = scene;
  // The list of photos may come later than the page.
  if (!c.photo && c.p.photo && state.data.photos) {
    const photo = photoFor(c.p);
    if (photo) return open(c.p, { what: c.what, all: c.all }, 1), false;
  }
  if (fingers && !c.free) {
    c.free = true;
    changed();
  }
  if (!c.ready) {
    if (camera.flying || !scene.pairs.there) return false;
    Object.assign(c, { ready: true, runs: !scene.calm });
    changed();
  }
  if (c.moves) {
    // From one place to look from to the other.
    const m = c.moves;
    m.s += dt;
    show(c);
    if (m.s < m.of && !scene.calm) scene.galaxies.guest.aim = lerp3(m.from, scene.galaxies.guest.aim, gently(m.s / m.of));
    else c.moves = null;
  }
  if (c.runs && !camera.flying) step(c, dt);
  const { film: f } = c,
    now = `${c.p.key}${stageOf(c)}${scene.pairs.pictured}${c.p.here && (c.sky ? moonsAcross(c) : closingIn(c))}`;
  // After a leap through time the stars need a moment, and the camera goes with them.
  const late = c.ready && !scene.pairs.there;
  if ((c.runs || late || c.late) && !c.free && !camera.flying) camera.go(poseAt(c, late ? f.when(scene.pairs.shown) : Math.min(c.s, f.takes)), { seconds: 0, ms: time.ms });
  c.late = late;
  if (now === told) return false;
  told = now;
  return true;
}
function step(c, dt) {
  const { film: f } = c,
    layer = scene.pairs;
  // The stars may need a moment, and so may the photo.
  if (!layer.there) return;
  const waits = f.real && c.photo && c.picture && c.s >= f.today && c.s < f.today + 0.7 && !layer.pictured && c.waited < PATIENCE;
  if (waits) {
    c.waited += dt;
    return;
  }
  c.s += dt;
  if (c.s <= f.takes) return show(c);
  if (c.s < f.takes + (c.all ? RESTS : 0)) return;
  if (c.all) return open(pairOf(nextOf(c.p.key)), { what: c.what, all: true }, 3.2), changed();
  Object.assign(c, { runs: false, over: true });
  changed();
}
/** What the picture shows: "before", "close", "today", "after" or "one". Between today and the meeting before it, that is "since", and "back" when our Galaxy and Andromeda have turned around. */
export function stageOf(c) {
  const { p, it, t, film } = c,
    { closest } = it.way;
  if (film.real && Math.abs(t) < 0.02) return 'today';
  if (it.merged !== null && t > it.merged) return 'one';
  if (Math.abs(t - closest.t) < 0.3) return 'close';
  if (t < closest.t) return 'before';
  if (film.real && t < 0) return 'since';
  return p.here && it.merged !== null && t > it.farthest ? 'back' : 'after';
}
/** How fast the two come closer, in kilometers a second, in steps of ten. */
export function closingIn({ it, t }) {
  const [a, b] = it.way.at(t);
  return Math.round((-dot(sub(b.by, a.by), unit(sub(b.at, a.at))) * it.kms) / 10) * 10;
}

/** How wide Andromeda is in our sky, in Moons next to each other, in steps that one can take in. The Moon is half a degree wide. 150 of them go over nearly half the sky. */
export function moonsAcross({ p, t }) {
  const wide = (2 * Math.atan(p.wide[1] / scene.pairs.fromSun(t).far) * DEG) / 0.52;
  return [150, 100, 75, 50, 30, 20, 15, 10].find(n => wide >= n) ?? 8;
}

/** How near and how far one can go, in km. */
export function reach() {
  const { unit } = state.crash?.it ?? { unit: 0.1 };
  return [0.25 * unit * MLY, 60 * unit * MLY];
}

/** The button next to the strip, and the space bar. */
export function pressCrash() {
  const c = state.crash;
  if (!c || c.waiting || !c.ready) return;
  if (c.over || c.s >= c.film.takes) {
    Object.assign(c, { s: 0, over: false, runs: true, free: false, still: false, waited: 0 });
    show(c);
    fly(poseAt(c, 0), 1.6);
  } else {
    c.runs = !c.runs;
    c.still = false;
    if (c.runs && c.free) {
      c.free = false;
      fly(poseAt(c, c.s), 1.2);
    }
  }
  scene.touch();
  changed();
}
/** A hand on the strip. */
export function turnCrash(at) {
  const c = state.crash;
  if (!c || c.waiting || !c.ready) return;
  const { film: f, it } = c,
    t = clamp(at, it.way.from, it.until),
    today = f.real && Math.abs(t) < (it.until - it.way.from) * 0.006;
  Object.assign(c, { s: today ? f.today + 0.01 : f.when(t), runs: false, over: false, still: today });
  show(c);
  if (!c.free) scene.camera.go(poseAt(c, c.s), { seconds: 0, ms: time.ms });
  changed();
}
/** How far a time is from today, in words: "180 million years ago". Two digits are more than anybody knows. For a made-up pair there is no today, only the moment when they are closest. */
export function ageOf(years, { own = false } = {}) {
  const much = Math.abs(years);
  if (much < 4e6) return own ? 'The closest moment' : 'Today';
  const n = Number((much / 1e6).toPrecision(much < 1e7 ? 1 : 2)),
    text = n < 995 ? `${n} million years` : `${Number((n / 1000).toPrecision(2))} billion years`;
  return own ? `${text} ${years < 0 ? 'before' : 'after'}` : years < 0 ? `${text} ago` : `In ${text}`;
}
export const yearsAt = (c, t = c.t) => t * c.it.years;
export function crashClock() {
  const c = state.crash;
  return !c || c.waiting ? null : { at: c.t, text: ageOf(yearsAt(c), c.p) };
}
onChange(() => {
  const c = state.crash;
  if (!c) return;
  const button = $('.play');
  button.hidden = !!c.waiting || !c.ready;
  button.textContent = c.over ? 'Again' : c.runs ? 'Stop' : 'Play';
});

// --- What the visitor does ---------------------------------------------------------------------------------------------------------

/** For what there is to see: on a phone, the card would cover it. */
const seeing =
  act =>
  (...of) => {
    if (narrow()) openCard(false);
    act(...of);
  };
export const ON_CRASH = {
  open: what => choose({ crash: what }),
  play: () => pressCrash(),
  /** Stop at today, seen from the Earth. With the photo, or without it. */
  today: seeing(() => {
    const c = state.crash;
    if (!c.ready) return;
    Object.assign(c, { s: c.film.today + 0.01, runs: false, over: false, still: true, free: false, picture: true });
    show(c);
    fly(poseAt(c, c.film.today), 2);
    changed();
  }),
  /** "on" or "off". */
  photo(what) {
    const c = state.crash;
    c.picture = what === 'on';
    if (c.film.real && c.t !== 0) return ON_CRASH.today();
    show(c);
    changed();
  },
  /** To the moment when they were closest, or when they are one. */
  to: seeing(when => {
    const c = state.crash,
      { it, film: f } = c;
    if (!c.ready) return;
    const t = when === 'close' ? it.way.closest.t : when === 'one' ? it.merged : when === 'first' ? it.way.from : it.until;
    Object.assign(c, { s: Math.max(0, f.when(t) - (when === 'close' ? 1.6 : 0.6)), runs: !scene.calm, over: false, still: false, free: false });
    if (scene.calm) c.s = f.when(t);
    show(c);
    fly(poseAt(c, c.s), 1.4);
    changed();
  }),
};
