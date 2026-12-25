// The page about how high the night is: the shadow of the Earth over the visitor's city, seen from the side at any hour, and the ride straight up through it until the Sun rises. The sums are in
// ../umbra.js, and scene/umbra.js draws it.
import { state, scene, changed, inClip, named, narrow, onChange, $ } from './state.js';
import { time, goLive, setTime, DAY, HOUR } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import { FLOORS, LEAST, LOW, SIDE, below, clearAt, climbAt, endsOf, frameFor, heightAt, heightOf, heightsOf, hoursOf, inShade, nightOver, opposite, paceOf, peekAt, readUmbra, rideTo, shareOf, sunFixed, tall, umbraWhat, yearOf } from '../umbra.js';
import { CLOSE, tiltAt } from '../scene/umbra.js';
import { bodyTurn, compass, dayTurn, ground } from '../astro.js';
import { nearest } from '../place.js';
import { apply, clamp, dot, lerp, smooth, times, transpose, unit } from '../math.js';

// --- Which night that is -------------------------------------------------------------------------------------------------------------------------
let year = null;
/** Every night of the next twelve months over a place: { nights, lowest, highest, without }. Worked out once a day. */
function yearOver(place) {
  const id = [place.lat, place.lon, Math.floor(Date.now() / DAY)].join();
  if (year?.id !== id) {
    const nights = yearOf(place, Date.now());
    year = { id, nights, ...endsOf(nights) };
  }
  return year;
}
/** Whether the Sun passes north of a place at that moment, or south: 1 or -1. */
const sideOf = (place, ms) => (dot(compass(place.lat, place.lon).north, unit(sunFixed(ms))) > 0 ? 1 : -1);
/** The night that is on or comes next, the lowest or the highest of the year. `next` is always the first of these. */
function nightHere(which, place) {
  const all = yearOver(place),
    now = Date.now(),
    tonight = nightOver(place, now), // null where the Sun doesn't set now, for weeks or months
    waits = !tonight,
    next = tonight ?? nightOver(place, all.nights.find(n => n.high > LEAST).ms),
    night = which === 'now' ? next : nightOver(place, all[which].ms),
    on = which === 'now' && !waits && now >= night.from && now <= night.to;
  return { which, place, made: now, year: all, night, next, waits, on, side: sideOf(place, night.mid), frame: null, film: null, ride: null, high: 0, climb: 0 };
}
/** There is something to ride up through. Straight after sunset the night is so low that the ride goes up at midnight instead. */
const momentOf = w => (w.on && heightAt(w.place, Date.now()) > 5 ? Date.now() : w.night.mid);

// --- What is shown -------------------------------------------------------------------------------------------------------------------------------
export function showUmbra(what) {
  const { place } = state,
    page = readUmbra(what) ?? readUmbra(''),
    was = state.umbra;
  if (page.which === 'lowest' && yearOver(place).without) page.which = 'now'; // where the Sun stays up for weeks, there is no lowest night
  const same = was && was.place === place && was.which === page.which && Date.now() - was.made < HOUR;
  if (!known.about?.umbra) learn().then(() => known.about?.umbra && state.umbra && changed());
  if (!same) scene.umbra.leave(time.ms); // and fly on from there
  const w = (state.umbra = same ? was : nightHere(page.which, place));
  w.what = what;
  w.film = null;
  if (!scene.umbra.show) scene.umbra.show = { place, which: w.which, north: w.side, high: 0, clear: 0, mid: 0, top: 450, at: LOW, floors: FLOORS };
  if (page.ride) goUp(w, page.at);
  else standAside(w, was ? 2.6 : 3.6);
  scene.touch();
}
/** Look at it from the side: the light that streams past the Earth, and the dark over the city. */
function standAside(w, seconds) {
  w.ride = null;
  if (w.on) goLive();
  else setTime(w.night.mid, 0, null, 'umbra');
  update(w);
  fly({ mode: 'world', focus: scene.umbra.side, up: scene.umbra.side, lon: 90, lat: 3, dist: w.frame.dist * roomier(), fov: SIDE, k: 1, aside: 1, roll: 0, turn: 0 }, seconds);
}
/** The words and the clock take some of the room. */
const roomier = () => (inClip() ? 1.16 : narrow() ? 1.3 : 1.12);
/** Everything that goes with this moment: how high the night is, and where to stand to see all of it. */
function update(w) {
  const { show } = scene.umbra,
    ms = time.ms,
    high = heightAt(w.place, ms);
  if (ms !== w.at) Object.assign(w, { at: ms, high, climb: climbAt(w.place, ms) });
  w.frame = frameFor(high);
  Object.assign(show, { high, clear: high > 0 ? clearAt(w.place, ms) : 0, mid: w.frame.mid, top: w.frame.top });
}

// --- The ride ------------------------------------------------------------------------------------------------------------------------------------
/** Go up from the city. With a height, stand still there. */
function goUp(w, at = null) {
  const r = w.ride;
  if (r && at !== null) return climbTo(w, at); // we are on the way already
  const ms = r?.ms ?? momentOf(w),
    high = heightAt(w.place, ms),
    clear = clearAt(w.place, ms);
  if (high < LEAST) return standAside(w, 3); // there is nothing to go up through
  const way = rideTo(high, clear),
    from = at ?? (scene.calm ? FLOORS[1].h : LOW);
  w.ride = { ms, high, peek: peekAt(w.place, ms), clear, way, h: clamp(from, LOW, way.end), t: way.when(from), runs: at === null && !scene.calm, over: false, glide: null };
  setTime(ms, 0, null, 'umbra');
  Object.assign(scene.umbra.show, { high, clear, at: w.ride.h });
  const fov = wideAt(w.ride.h);
  fly({ mode: 'world', focus: scene.umbra.ride, up: scene.umbra.ride, dist: CLOSE, lon: 180, lat: tiltAt(w.ride.h, fov), inside: true, fov, k: 1, aside: 1, roll: 0, turn: 0 }, 3.4);
}
/** How wide the camera's view is at a height, in degrees. From very far out the Earth would only be a dot, so there it looks closer. */
const wideAt = h => (narrow() ? 58 : 50) * Math.min(1, (45e3 / h) ** 0.6);
/** On the ride, to another height: at once, or for whoever pressed a name on the ladder, in a moment. */
function climbTo(w, h, at = 'soon') {
  const r = w.ride,
    to = clamp(h, LOW, r.way.end);
  Object.assign(r, { runs: false, over: to >= r.way.end * 0.999, t: r.way.when(to), glide: at === 'soon' && !scene.calm ? { from: Math.log(r.h), to: Math.log(to), t: 0 } : null });
  if (!r.glide) rise(r, to);
}
/** Be at that height, and keep looking at the edge of the world, or wherever the visitor has turned to. */
function rise(r, h) {
  if (h === r.h) return;
  const [was, wide] = [r.h, h].map(wideAt);
  scene.camera.circle(0, CLOSE, tiltAt(h, wide) - tiltAt(r.h, was), (scene.camera.view.fov * wide) / was);
  scene.umbra.show.at = r.h = h;
  scene.touch();
}
const GLIDES = 1.5; // seconds
function ride(w, dt) {
  const r = w.ride;
  if (scene.camera.flying) return;
  if (r.glide) {
    const g = r.glide;
    g.t = Math.min(1, g.t + dt / GLIDES);
    rise(r, Math.exp(lerp(g.from, g.to, smooth(0, 1, g.t))));
    if (g.t === 1) {
      r.glide = null;
      changed();
    }
  } else if (r.runs) {
    r.t += dt;
    rise(r, r.way.at(r.t));
    if (r.t < r.way.seconds) return;
    Object.assign(r, { runs: false, over: true });
    changed();
  }
}
/** Where the ladder stands: on a phone at the left, because its buttons are on the right. */
const ladder = () => (narrow() ? { left: true, gap: inClip() ? 42 : 24, top: inClip() ? 112 : 104, tenfold: 112, half: 200 } : { left: false, gap: 262, top: 74, tenfold: 170, half: 260 });

// --- As time goes by -----------------------------------------------------------------------------------------------------------------------------
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followUmbra(dt) {
  const w = state.umbra;
  if (!w) return false;
  const { camera } = scene;
  scene.umbra.show.ladder = named() ? ladder() : null;
  document.body.classList.toggle('lifting', !!w.ride);
  if (w.ride) ride(w, dt);
  else {
    // The camera backs off as the night grows, and comes closer again. Whoever has zoomed stays that much closer or farther.
    const before = w.frame.dist,
      { dist, focus } = camera.view;
    update(w);
    if (focus === scene.umbra.side && !camera.flying && Math.abs(w.frame.dist / before - 1) > 1e-7) camera.circle(0, (dist * w.frame.dist) / before);
    if (w.film?.runs && !time.pace) {
      w.film = { runs: false, over: time.ms > w.night.to - 5e3 }; // it is morning, or somebody has chosen another speed
      changed();
    }
  }
  const says = [w.which, w.ride ? [w.ride.runs, w.ride.over, tall(w.ride.h)] : [w.film?.runs, tall(w.high), Math.round(time.ms / 5e3)], !!known.about?.umbra].join();
  return says !== told && ((told = says), true);
}
/** On the ride the strip is a ladder, too, and the clock says how high we are. A clip has that in its words already. */
export function umbraClock() {
  const r = state.umbra?.ride;
  return r ? { at: shareOf(r.h, r.way.end), text: inClip() ? '' : `${tall(r.h)} up` } : null;
}
/** The strip has been dragged: up or down on the ride, and to another hour from the side. */
export function turnUmbra(at) {
  const w = state.umbra,
    r = w.ride;
  if (r) {
    const h = heightOf(clamp(at), r.way.end);
    if (r.runs) r.t = r.way.when(h); // it goes on from there
    else climbTo(w, h, 'now');
    if (r.runs) rise(r, r.way.at(r.t));
  } else {
    if (w.film?.runs) return begin(w, at);
    w.film = null;
    setTime(at, 0, null, 'umbra');
  }
  changed();
}
/** Let the whole night go by, from sunset to sunrise. */
function begin(w, from = w.night.from) {
  const { night, place } = w;
  w.pace ??= paceOf(place, night);
  w.film = { runs: true, over: false };
  setTime(clamp(from, night.from, night.to - 1e3), 1, night.to, 'umbra', ms => (scene.camera.flying ? 1 : w.pace.rate(ms)));
  changed();
}
/** Play, or stop. */
export function pressUmbra() {
  const w = state.umbra,
    r = w.ride;
  if (r) {
    const again = r.over || r.t >= r.way.seconds;
    Object.assign(r, { runs: !r.runs, over: false, glide: null });
    if (r.runs && again) {
      r.t = 0;
      rise(r, LOW);
    }
    changed();
    updateQuietly();
  } else if (w.film?.runs) {
    w.film = { runs: false, over: false };
    setTime(time.ms, 0, null, 'umbra');
    changed();
  } else begin(w, w.film && !w.film.over && time.ms > w.night.from && time.ms < w.night.to ? time.ms : undefined);
}
onChange(() => {
  const w = state.umbra;
  if (!w || state.pick?.umbra === undefined) return;
  const button = $('.play'),
    { runs, over } = w.ride ?? w.film ?? {};
  button.hidden = scene.calm;
  if (!button.hidden) button.textContent = runs ? 'Stop' : over ? 'Again' : 'Play';
});

// --- Coming and going ----------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leaveUmbra(kind) {
  if (!state.umbra || kind === 'umbra') return;
  scene.umbra.leave(time.ms);
  state.umbra = null;
  document.body.classList.remove('lifting');
  scene.touch();
}
/** How far the camera may go: from the side, closer to the city or far behind the shadow. On the ride it only looks around. */
export function reachOfUmbra({ focus, dist }, fov) {
  const { frame } = state.umbra ?? {};
  return frame && focus === scene.umbra.side ? { fov, dist: [frame.dist * 0.12, frame.dist * 12], haste: 1.2 } : { fov: [4, 100], dist: [dist, dist] };
}
/** The visitor has moved to another city. */
export const moveUmbra = () => choose({ umbra: umbraWhat({ which: state.umbra.which, ride: !!state.umbra.ride }) });
/** What goes into the address: which night, whether we are on the ride, and how high if we have stopped there. */
export function umbraHere(what = '') {
  const w = state.umbra,
    r = w?.ride;
  if (!w) return what;
  return umbraWhat({ which: w.which, ride: !!r, at: r && !r.runs && !r.over && r.t > 0.5 ? Math.exp(r.glide?.to ?? Math.log(r.h)) : null });
}
export const ON_UMBRA = {
  /** Up from the city, or if we are up there already, back to the view from the side. */
  ride() {
    const w = state.umbra;
    choose({ umbra: umbraWhat({ which: w.which, ride: !w.ride }) });
  },
  /** For whoever wants less motion: on to the next thing up there, and from the end back to the ground. */
  next() {
    const r = state.umbra.ride,
      stops = [...FLOORS.map(f => f.h), r.high * 1.0001, r.clear, r.way.end].filter(h => h <= r.way.end).sort((a, b) => a - b);
    climbTo(state.umbra, r.over ? LOW : (stops.find(h => h > r.h * 1.0005) ?? r.way.end), 'now');
    changed();
    updateQuietly();
  },
};

// --- For the card --------------------------------------------------------------------------------------------------------------------------------
/** When it gets dark at some heights over the city, and when light again. */
export const hoursHere = w => (w.hours ??= hoursOf(w.place, w.night));
let heights = null;
/** How many satellites are lower than that, and how many there are: { low, all }. Null as long as their list is on its way. */
export function satellitesBelow(h) {
  const { satellites } = state.data;
  if (!satellites) return null;
  if (heights?.of !== satellites) heights = { of: satellites, list: heightsOf(satellites.n) };
  return { low: below(heights.list, h), all: heights.list.length };
}
/** The satellites that are over the city at this moment, and how many of them the Sun shines on: { up, lit }. Null if nobody knows where they are at that time. */
export function satellitesUp(w, ms = time.ms) {
  const { satellites } = scene;
  if (!state.data.satellites || !satellites.at(0, ms) || Math.abs(ms - Date.now()) > 6 * DAY) return null;
  const turn = times(transpose(bodyTurn('earth', ms)), dayTurn(ms)),
    { up } = compass(w.place.lat, w.place.lon),
    home = dot(ground(w.place.lat, w.place.lon, 0), up),
    sun = sunFixed(ms);
  let [over, lit] = [0, 0];
  for (let i = 0; i < state.data.satellites.count; i++) {
    const at = satellites.at(i, ms),
      p = at && apply(turn, at);
    if (!p || dot(p, up) < home) continue;
    over++;
    if (!inShade(p, sun)) lit++;
  }
  return { up: over, lit };
}
/** Where the night is the highest at this moment: the place right opposite the Sun, with the city that is next to it. */
export function highestNow(ms = time.ms) {
  const at = opposite(ms);
  return { ...at, near: nearest(state.data.places, at.lat, at.lon) };
}
