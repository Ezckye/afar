// The page with the visitor's own photo of the night sky: how it gets here, what is found in it, and the ways of looking at it. Nothing of it leaves the
// device. The sums are in ../plate.js and ../mine.js, a worker does them, and scene/mine.js draws what comes of it.
import { state, scene, changed, narrow, onChange, toast, $ } from './state.js';
import { time, clock, setTime, showSpeeds, HOUR } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { learn, known } from './know.js';
import { spotFor, starName } from './spots.js';
import { age, deepen } from './among.js';
import { worldsHere } from './exo.js';
import { files as galaxyFiles, nameOf, nearHere } from './galaxies.js';
import { darkHours, wanderers } from './tonight.js';
import { local } from '../feeds.js';
import { earth, sighted } from '../astro.js';
import { standing } from '../camera.js';
import { CRAFT, GALAXY, HOLE, LOOK, NOTHING, QUASAR, WORLD } from '../gl/print.js';
import { streetPhoto } from './street.js';
import { FILM, cameraAt, roomOf, setsOut, yearsBefore } from '../mine.js';
import { clockSaid, notesOf, takenAt } from '../exif.js';
import { landing, lookingAt } from '../plate.js';
import { DEG, RAD, add, angle, clamp, dot, fromSky, mul, smooth, sub, toSky, unit } from '../math.js';
import { clockIn, num } from '../words.js';

/** A photo is made no larger than this, in pixels along its longer side. Stars get lost in fewer, and a phone has no room for more. */
const LONGEST = 2048,
  /** And this is what is painted for those who have none. */
  PAINTED = [1600, 1200];
/** How many years the stars move, and how many light-years we fly in, in so many seconds each. */
const AGES = 1e5,
  LATER = 15,
  DEEP = 500,
  FLIGHT = 20;
/** Where the Kepler telescope looked in its first four years, and nowhere else. More than four in ten of all known planets are there. */
const KEPLER = { dir: fromSky(290.667, 44.5), wide: 8 * RAD };
/** The ways of looking at it. */
export const WAYS = ['names', 'unseen', 'light', 'later', 'fly'];
const PLANETS = { mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', moon: 'The Moon' };
/** Craft that have left all planets behind. In our sky, they hardly move any more. */
const FAR_OUT = ['voyager1', 'voyager2', 'pioneer10', 'pioneer11', 'newhorizons'];

/**
 * The photo, and what is known about it: { notes, taken, painted, place, pose, dots, part } and, once it is recognized, { stars, shapes, others, hidden, … }. It
 * stays while the visitor looks at something else, until the page is closed.
 */
export let kept = null;
/** Whoever opens a photo while another one is being looked at wants to hear nothing more of that one. */
let asked = 0;

// --- The page -----------------------------------------------------------------------------------------------------------------------------

export function showMine(what) {
  const was = state.mine;
  if (!known.about) learn().then(() => known.about && state.mine && changed());
  if (was?.what === what) {
    if (was.phase === 'found') {
      fly(framed(kept.pose), 1.8);
      scene.mine.want.sky = +!['light', 'fly'].includes(was.way);
    }
    return;
  }
  const m = (state.mine = { what, phase: 'empty', way: 'names', s: 0, runs: false, over: false, speeds: [], counts: null });
  if (kept && kept.painted === (what === 'painted') && kept.stars) {
    // It has been here before.
    m.phase = 'found';
    hang();
    fly(framed(kept.pose), 2);
    if (kept.way === 'unseen') {
      scene.mine.cut = kept.cut;
      choosing('unseen');
    }
  } else {
    forget();
    if (what === 'painted') paint();
  }
  showSpeeds();
}
/** What comes next is this. What can be seen on the photo or behind it is opened right there. */
export function leaveMine(kind, value) {
  const m = state.mine;
  if (!m || kind === 'mine') return;
  if ((kind === 'spot' || kind === 'photo') && m.phase === 'found') {
    if (m.way !== 'unseen') choosing('names');
    return;
  }
  if (kept?.stars) Object.assign(kept, { way: m.way, cut: scene.mine.cut, next: [kind, value] });
  state.mine = null;
  scene.mine.shown = false;
  scene.sky.years = 0;
  scene.touch();
}
/** From a star in the photo, or from a telescope's photo in it, back to the whole of it. */
export const backToMine = () => choose({ mine: kept.painted ? 'painted' : 'yours' });
/** Whether this was opened from the photo, as something that it doesn't show. Then the way back leads there, too. */
export function outOfMine(pick) {
  const [kind, value] = pick ? Object.entries(pick)[0] : [];
  return !!kind && kind !== 'mine' && !!kept?.next && kept.next[0] === kind && kept.next[1] === value;
}
/** No photo, or none any more. */
function forget() {
  kept = null;
  asked++;
  scene.mine.close();
}
/** Put the photo back that was here before. */
function hang() {
  const { mine } = scene;
  mine.shown = true;
  Object.assign(mine, { cut: null, film: -1, years: 0, ahead: 0 });
  Object.assign(mine.want, { sky: 1, paper: 1, loose: 0, light: 1, marks: 0, rings: 0 });
  if (kept.taken) setTime(kept.taken, 1, null, 'mine');
}
const turnTo = phase => {
  if (state.mine) state.mine.phase = phase;
  scene.touch();
  changed();
};

/** The room for a photo, in CSS pixels: how wide and how high, between the header and the words, and how low the picture is covered because of those. */
function room() {
  const { clientWidth: w, clientHeight: h } = $('#view'),
    small = narrow(),
    [top, below] = small ? [102, 360] : [74, w < 1000 ? 330 : w < 1200 ? 304 : 276], // the header, and the words with the bar and the strip
    high = Math.max(0.42 * h, h - top - below);
  return { wide: small ? w : $('#card').getBoundingClientRect().left, high, low: 1 - (2 * top + high) / h };
}
/** For besideWords in main.js. */
export const underWords = () => (state.mine.phase === 'empty' ? 0 : room().low);
/** How to look at a photo so that all of it fits into that. `much` is how much of it the photo fills. */
function framed(pose, much = 1) {
  const { clientHeight: h } = $('#view'),
    { wide, high } = room(),
    scale = much * Math.min((0.95 * wide) / pose.w, high / pose.h);
  return { mode: 'sky', ...toSky(mul(pose.turn[2], -1)), fov: 2 * Math.atan(h / 2 / (scale * pose.lens)) * DEG, held: pose.turn[1], aside: 1 };
}

// --- A photo comes in ---------------------------------------------------------------------------------------------------------------------

let worker = null;
/** The one who looks for the stars. It is told once where they all are. */
function helper() {
  if (worker) return worker;
  worker = new Worker(new URL('../plate.worker.js', import.meta.url), { type: 'module' });
  const all = scene.sky.stars,
    later = all.findIndex((s, i) => i && s.mag < all[i - 1].mag), // after the last of those that are sorted come faint ones nearby
    n = later < 0 ? all.length : later,
    dirs = new Float64Array(n * 3),
    mags = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    dirs.set(all[i].dir, i * 3);
    mags[i] = all[i].mag;
  }
  worker.postMessage({ stars: { dirs, mags } }, [dirs.buffer, mags.buffer]);
  worker.onmessage = ({ data }) => data.id === asked && hear(data);
  worker.onerror = e => {
    console.warn('afar: photo:', e.message);
    worker = null;
    turnTo('broken');
  };
  return worker;
}

/** The pixels of a picture file. It gets smaller by no more than half at a time, or faint stars would fall between the pixels. */
export async function pixelsOf(file) {
  const image = new Image(),
    address = URL.createObjectURL(file);
  try {
    image.src = address;
    await image.decode();
    const sheet = document.createElement('canvas'),
      long = Math.max(image.naturalWidth, image.naturalHeight),
      to = Math.min(1, LONGEST / long);
    let from = image,
      scale = 1;
    do {
      scale = Math.max(to, Math.min(scale / 2, 4096 / long)); // some phones have no canvas larger than that
      const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale].map(Math.round),
        next = from === image ? sheet : document.createElement('canvas');
      Object.assign(next, { width: w, height: h });
      const ctx = next.getContext('2d', { willReadFrequently: true });
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(from, 0, 0, w, h);
      from = next;
    } while (scale > to);
    const { width: w, height: h } = from;
    return { rgba: from.getContext('2d').getImageData(0, 0, w, h).data, w, h };
  } finally {
    URL.revokeObjectURL(address);
  }
}
/** Open a picture that somebody has chosen, dropped or pasted. */
export async function openPhoto(file) {
  if (state.mine?.what !== 'yours') choose({ mine: 'yours' });
  forget();
  const mine = asked;
  turnTo('reading');
  try {
    const [notes, photo] = await Promise.all([file.slice(0, 2 ** 21).arrayBuffer().then(notesOf), pixelsOf(file)]);
    if (asked !== mine || !state.mine) return;
    begin({ photo, notes, taken: takenAt(notes) });
  } catch (e) {
    console.warn('afar: photo:', e.message);
    if (asked === mine) turnTo('broken');
  }
}

/** Point a phone at the finest part of tonight's sky over the visitor's city, and paint what it would take. */
function paint() {
  const { place } = state,
    night = darkHours(),
    now = Date.now(),
    ms = !night ? now : now > night.start && now < night.end ? now : Math.min(night.start + 1.5 * HOUR, (night.start + night.end) / 2),
    s = standing(place, ms),
    planets = wanderers(night).map(({ key, mag }) => ({ key, mag, dir: unit(sighted(key, ms, earth(ms))) })),
    moon = planets.find(p => p.key === 'moon')?.dir,
    bright = scene.sky.stars.slice(0, 260),
    worth = dir => bright.reduce((sum, star) => sum + (dot(star.dir, dir) > 0.86 ? 10 ** (-0.16 * star.mag) : 0), 0) - (moon ? 12 * smooth(1.15, 0.7, angle(moon, dir)) : 0),
    ahead = Array.from({ length: 12 }, (_, i) => s.toward(i * 30, 29)).sort((a, b) => worth(b) - worth(a))[0],
    [w, h] = narrow() ? [...PAINTED].reverse() : PAINTED,
    pose = cameraAt(ahead, s.up, w, h),
    mine = asked;
  kept = { painted: true, ms, place: place.name };
  turnTo('painting');
  helper().postMessage({
    id: mine,
    paint: {
      pose,
      up: s.up,
      seed: Math.floor(ms / 864e5),
      colors: Float32Array.from(scene.sky.stars.slice(0, 9000).flatMap(star => star.color)),
      planets: planets.filter(p => p.key !== 'moon').map(({ dir, mag }) => ({ dir, mag, color: [1, 0.97, 0.9] })),
    },
  });
}

/** There is a photo now. Hang it up on black, and have somebody look for its stars. */
function begin({ photo, notes = {}, taken = null, painted = false, place = null }) {
  const { w, h } = photo,
    { view } = scene.camera,
    ahead = view.mode === 'sky' ? fromSky(view.ra, clamp(view.dec, -80, 80)) : fromSky(84, 2),
    pose = cameraAt(ahead, [0, 0, 1], w, h, clamp(notes.mm || 26, 12, 170));
  kept = { notes, taken, painted, place, pose, dots: null, part: 0 };
  scene.mine.open(photo, pose);
  scene.mine.shown = true;
  fly(framed(pose), 0.9);
  turnTo('looking');
  const rgba = photo.rgba.slice();
  helper().postMessage({ id: asked, photo: rgba, w, h, mm: notes.mm }, [rgba.buffer]);
}

/** What the helper says. */
function hear({ painted, dots, many, part, lost, found, plate }) {
  if (!state.mine) return;
  if (painted) return begin({ photo: painted, taken: kept.ms, painted: true, place: kept.place });
  if (dots) {
    Object.assign(kept, { dots: many, places: dots });
    scene.mine.ring(dots);
    return changed();
  }
  if (part) return void (kept.part = part);
  if (lost) {
    kept.lost = lost;
    return turnTo('lost');
  }
  if (!found) return;
  // How far the stars are comes a little after the page.
  const own = asked;
  learn()
    .catch(() => {})
    .then(() => {
      deepen();
      if (asked === own && state.mine) place(found, plate);
    });
}

/** Now we know which stars they are. */
function place({ pose, stars }, plate) {
  const { mine, camera, sky } = scene,
    { w, h } = pose,
    was = kept.pose,
    read = stars.map(([i, x, y, reach]) => ({ i, x, y, reach, dir: lookingAt(pose, x, y), ly: sky.stars[i].ly ?? 0, way: sky.stars[i].way ?? [0, 0, 0], mag: sky.stars[i].mag })),
    far = read.map(s => s.ly).filter(Boolean).sort((a, b) => b - a),
    oldest = far[Math.floor(far.length / 100)] ?? 1000, // the very farthest are known too badly to count on one of them
    nearest = far.at(-1) ?? 10,
    data = new Float32Array(read.length * 11);
  read.forEach((s, k) => data.set([...s.dir, s.ly, ...s.way, s.x / w, s.y / h, s.reach, s.ly ? setsOut(s.ly, oldest, nearest) : FILM.lasts - FILM.shutter], k * 11));
  Object.assign(kept, { pose, stars: read, nearest, oldest, shapes: shapesIn(pose), dipper: dipperIn(pose), fastest: fastestOf(read), hidden: null });
  mine.place(pose, plate, data);
  mine.named = read
    .filter(s => s.ly && known.letters.has(s.i))
    .slice(0, 90)
    .map(s => {
      const name = starName(s.i);
      return { ...s, star: s.i, name, text: `${name}, ${num(s.ly)} years before`, out: setsOut(s.ly, oldest, nearest) };
    });
  // It stays exactly where it is, and the real sky comes up around it.
  const { view } = camera,
    middle = landing(was, fromSky(view.ra, view.dec)) ?? [w / 2, h / 2];
  camera.go(
    { mode: 'sky', ...toSky(lookingAt(pose, ...middle)), fov: 2 * Math.atan((Math.tan((view.fov * RAD) / 2) * was.lens) / pose.lens) * DEG, held: pose.turn[1], aside: 1 },
    { seconds: 0, ms: time.ms },
  );
  hang();
  kept.others = othersIn(pose);
  mine.dated = !!kept.taken;
  setTimeout(() => {
    if (kept?.pose !== pose) return;
    uncover();
    if (state.mine?.phase === 'found' && state.pick?.mine && !camera.flying) fly(framed(pose), 1.6);
  }, 900);
  turnTo('found');
}
/** How many degrees a star of the photo will have gone by then. */
export const goneBy = ({ dir, ly, way }, years) => angle(dir, unit(add(mul(dir, ly), mul(way, years)))) * DEG;
/** The one that goes farthest in 100,000 years, among those that anybody would notice. */
function fastestOf(stars) {
  const seen = stars.filter(s => s.ly && s.mag < 3.6 && known.letters.has(s.i));
  return seen.sort((a, b) => goneBy(b, AGES) - goneBy(a, AGES))[0] ?? null;
}
/** Its constellations, those first that people know best: { c, i, share }. Of a large one, a part is enough. */
function shapesIn(pose) {
  return (scene.sky.constellations ?? [])
    .map((c, i) => {
      const ends = c.rays.flat(),
        there = ends.filter(dir => inside(pose, dir)).length;
      return { c, i, there, share: there / ends.length };
    })
    .filter(({ there, share }) => share > 0.55 || (there > 8 && share > 0.25))
    .sort((a, b) => a.c.rank - b.c.rank || b.share - a.share);
}
/** Whether the seven stars of the Big Dipper are in it, or all but one. */
const dipperIn = pose => [...known.letters].filter(([i, [letter, of]]) => of === 'UMa' && 'αβγδεζη'.includes(letter) && inside(pose, scene.sky.stars[i].dir)).length > 5;
/** Whether something is in the photo. */
function inside(pose, dir, rim = 0) {
  const at = landing(pose, dir);
  return !!at && at[0] > -rim && at[1] > -rim && at[0] < pose.w + rim && at[1] < pose.h + rim;
}
/** The planets that were there when it was taken, and whether there is a dot where each should be: [key, name, seen]. */
function othersIn(pose) {
  if (!kept.taken) return [];
  const from = earth(kept.taken);
  return Object.entries(PLANETS).flatMap(([key, name]) => {
    const at = landing(pose, unit(sighted(key, kept.taken, from)));
    if (!at || at[0] < 0 || at[1] < 0 || at[0] > pose.w || at[1] > pose.h) return [];
    return [[key, name, kept.places.some(([x, y]) => Math.hypot(x - at[0], y - at[1]) < 9)]];
  });
}

// --- What it doesn't show -------------------------------------------------------------------------------------------------------------------

/** Look up all that is in the photo without being on it. Some of the lists have to be fetched first, so they come one after the other. */
function uncover() {
  if (kept.hidden) return;
  const own = kept,
    { pose } = own,
    list = (own.hidden = []),
    has = dir => inside(pose, dir),
    add = found => {
      if (kept !== own) return;
      list.push(...found);
      // Later ones lie on top, and the few that matter most should not be under thousands of others.
      const depth = [NOTHING, QUASAR, GALAXY, LOOK, WORLD, CRAFT, HOLE];
      list.sort((a, b) => depth.indexOf(a.kind) - depth.indexOf(b.kind));
      scene.mine.hide([...list].sort((a, b) => (b.rank ?? -1) - (a.rank ?? -1)).sort((a, b) => !!b.name - !!a.name));
      own.total = tally(list);
      if (state.mine) state.mine.counts = null;
      scene.touch();
      changed();
    },
    surely = (what, promise) => promise.catch(e => console.warn(`afar: photo, ${what}:`, e.message));
  const { signals } = scene,
    now = Date.now(),
    home = earth(now);
  add([
    ...known.about.holes.HOLES.filter(h => h.kind !== 'if').map(h => ({ dir: fromSky(h.ra, h.dec), kind: HOLE, name: h.name, line: h.line, rank: 8, act: { hole: h.key } })),
    ...FAR_OUT.flatMap(key => {
      const c = signals.fleet.byKey.get(key),
        p = c && signals.at(c, now);
      return p ? [{ dir: unit(sub(p, home)), kind: CRAFT, name: c.name, rank: 7, act: { craft: key } }] : [];
    }),
    ...(state.data.photos?.photos ?? []).filter(p => p.dir).map(p => ({ dir: p.dir, kind: LOOK, more: [+(p.tel === 'w'), 0, 0], photo: p, act: { photo: p } })),
  ].filter(m => has(m.dir)));
  surely(
    'planets',
    worldsHere().then(({ systems }) => {
      const famous = new Map(known.about.exo.ON_MAP.map((key, i) => [key, i])),
        near = s => s.ly && s.ly < 60,
        fame = s => famous.get(s.key) ?? (near(s) ? 1e3 : 1e4) + (s.ly || 1e5),
        found = systems.filter(s => has(s.dir)).sort((a, b) => fame(a) - fame(b)),
        room = roomOf(found.map(s => s.dir));
      own.kepler = found.filter(s => dot(s.dir, KEPLER.dir) > Math.cos(KEPLER.wide)).length;
      add([
        ...(own.kepler > 400 ? [{ dir: KEPLER.dir, kind: NOTHING, name: 'The Kepler telescope looked here', rank: 7 }] : []),
        ...found.map((s, i) => {
          const place = famous.get(s.key);
          return {
            dir: s.dir,
            kind: WORLD,
            more: [Math.min(5, s.planets.length), (s.i * 0.618) % 1, room[i]],
            system: s,
            act: { exo: s },
            ...((place !== undefined || near(s)) && { name: s.name, rank: place === undefined ? 2 : 6 - place * 0.1 }),
          };
        }),
      ]);
    }),
  );
  surely(
    'galaxies',
    nearHere().then(() => {
      const { near } = galaxyFiles,
        found = [];
      for (let i = 0; i < near.n; i++) {
        const far = near.far[i],
          dir = [near.place[3 * i] / far, near.place[3 * i + 1] / far, near.place[3 * i + 2] / far];
        // The list has the star clusters around our own Galaxy, too.
        if (has(dir) && near.of(i).kind !== 'globular') found.push({ i, dir, far, seems: near.light[i] / far ** 2, wide: near.wide[i] / far });
      }
      const first = [...found].sort((a, b) => b.seems - a.seems).slice(0, 14);
      add(
        found.map(g => {
          const { ratio, angle: turn } = near.of(g.i),
            top = first.indexOf(g),
            name = top >= 0 && nameOf(g.i);
          return { dir: g.dir, kind: GALAXY, more: [clamp(0.25 + 0.17 * Math.log10(g.seems * 1e5)), turn / 180, ratio], far: g.far, act: { galaxy: g.i }, ...(name && { name, rank: 4 - top * 0.2 }) };
        }),
      );
    }),
  );
  surely(
    'quasars',
    local.quasars().then(rows => add(rows.map(([name, ra, dec, z]) => ({ dir: fromSky(ra, dec), kind: QUASAR, z, called: name })).filter(q => has(q.dir)))),
  );
}
/** How many there are of each kind. */
function tally(list, counts = [0, 0, 0, 0, 0, 0, 0]) {
  for (const { kind } of list) if (kind !== NOTHING) counts[kind]++;
  return counts;
}
/** The same for what is to the right of the line. */
function uncovered() {
  const f = scene.last,
    { mine } = scene,
    line = mine.lineAt(f),
    counts = [0, 0, 0, 0, 0, 0, 0];
  for (const { kind, dir } of mine.hidden) {
    const z = dot(dir, f.fwd);
    if (kind !== NOTHING && z > 0 && f.centre[0] + ((dot(dir, f.right) / z) * f.zoom * f.px.h) / 2 / f.px.ratio > line) counts[kind]++;
  }
  return counts;
}

// --- The ways of looking at it --------------------------------------------------------------------------------------------------------------

/** Take one of them. `at` is where to begin, on the strip. */
function choosing(way, at) {
  const m = state.mine,
    { mine, calm } = scene;
  m.sweep = null;
  Object.assign(m, { way, s: at ?? 0, runs: at === undefined && !calm && ['light', 'later', 'fly'].includes(way), over: false, counts: null });
  Object.assign(mine.want, { sky: +!['light', 'fly'].includes(way), marks: +(way === 'unseen'), light: way === 'light' ? 0.17 : 1, rings: 0 });
  if (way === 'unseen') uncover();
  show(m);
}
/** The line comes in from the right by itself, as far as the middle, as soon as the photo is in the picture. */
function sweep(m) {
  const { mine, last, calm } = scene,
    box = last?.mine && mine.box(last);
  if (!box) return;
  const off = x => (x - last.centre[0]) / (last.px.h / last.px.ratio),
    right = Math.min(box.right, narrow() ? box.right : $('#card').getBoundingClientRect().left),
    left = Math.max(0, box.left),
    [from, to] = [off(right), off(left + (right - left) * 0.42)];
  mine.cut = calm ? to : from;
  m.sweep = calm ? null : { from, to, t: 0, takes: 3 };
  scene.touch();
}
/** Put this moment of a film on the screen. */
function show(m) {
  const { mine } = scene;
  mine.film = m.way === 'light' && !m.over ? m.s : -1;
  if (m.way === 'light') {
    const open = m.s > FILM.lasts - FILM.shutter;
    mine.want.light = open || m.over ? 1 : 0.17;
    mine.want.sky = +m.over;
  }
  scene.touch();
}
/** How far we have flown in, in light-years, after so many seconds: slowly at first, because the nearest are the first. */
const flown = s => DEEP * (clamp(s / FLIGHT) ** 2 * (1.6 - 0.6 * clamp(s / FLIGHT)));
const flownAt = ly => {
  let [a, b] = [0, FLIGHT];
  for (let i = 0; i < 30; i++) {
    const s = (a + b) / 2;
    if (flown(s) < ly) a = s;
    else b = s;
  }
  return a;
};
const lasts = way => (way === 'light' ? FILM.lasts : way === 'later' ? LATER : FLIGHT);

let told = '',
  seenAt = '';
/** Once a frame. Returns true when the sentence on the picture should be read again. */
export function followMine(dt) {
  const m = state.mine;
  if (!m) return false;
  const { mine } = scene;
  if (m.phase === 'found') {
    if (m.runs && !scene.camera.flying) {
      m.s = Math.min(lasts(m.way), m.s + dt);
      if (m.s >= lasts(m.way)) {
        Object.assign(m, { runs: false, over: true });
        changed();
      }
      show(m);
    }
    // Years and light-years go back to nothing by themselves when another way is taken.
    const home = Math.exp(-dt * 5),
      years = m.way === 'later' ? (m.s / LATER) * AGES : Math.abs(mine.years) < 40 ? 0 : mine.years * home,
      ahead = m.way === 'fly' ? flown(m.s) : mine.ahead < 0.05 ? 0 : mine.ahead * home;
    if (years !== mine.years || ahead !== mine.ahead) scene.touch();
    Object.assign(mine, { years, ahead });
    mine.want.loose = +(m.way === 'light' || m.way === 'later' || m.way === 'fly' || years !== 0 || ahead !== 0);
    if (m.way === 'unseen' && mine.cut === null) sweep(m);
    else if (m.sweep) {
      const { from, to, takes } = m.sweep,
        x = clamp((m.sweep.t += dt) / takes);
      mine.cut = from + (to - from) * smooth(0, 1, x);
      if (x >= 1) m.sweep = null;
      scene.touch();
    } else if (m.way !== 'unseen' && mine.cut !== null) {
      // The photo is laid back over it.
      const box = mine.box(scene.last),
        end = box ? (box.right - scene.last.centre[0]) / (scene.last.px.h / scene.last.px.ratio) : 9;
      mine.cut = mine.cut >= end - 0.002 ? null : mine.cut + (end + 0.05 - mine.cut) * Math.min(1, dt * 7);
      scene.touch();
    }
    if (m.way === 'unseen' && scene.last?.mine) {
      const { view } = scene.camera,
        now = [mine.cut, view.ra, view.dec, view.fov, mine.hidden.length, scene.cover.right].join();
      if (now !== seenAt || !m.counts) {
        seenAt = now;
        m.counts = uncovered();
      }
    }
  }
  const now = stageOf(m);
  if (now === told) return false;
  told = now;
  return true;
}
/** What there is to say changes with this. */
function stageOf(m) {
  const { phase, way, s } = m,
    moving = way === 'light' ? Math.round(s * 12) : way === 'later' || way === 'fly' ? Math.round(s * 8) : way === 'unseen' ? m.counts : '';
  return [phase, way, m.over, moving, kept?.dots, Math.round((kept?.part ?? 0) * 20)].join();
}

/** The button next to the strip, and the space bar. */
export function pressMine() {
  const m = state.mine;
  if (m?.phase !== 'found' || !['light', 'later', 'fly'].includes(m.way)) return;
  if (m.over || m.s >= lasts(m.way)) return choosing(m.way), changed();
  m.runs = !m.runs;
  scene.touch();
  changed();
}
/** A hand on the strip. Without a film, the strip says how far away the stars are, so the hand flies there. */
export function turnMine(at) {
  const m = state.mine;
  if (m?.phase !== 'found') return;
  const { way } = m;
  if (way === 'light') Object.assign(m, { s: clamp(at, 0, FILM.lasts) });
  else if (way === 'later') Object.assign(m, { s: clamp(at / AGES) * LATER });
  else {
    if (way !== 'fly') choosing('fly', 0);
    m.s = flownAt(at ** 2);
  }
  Object.assign(m, { runs: false, over: m.s >= lasts(m.way) - 0.01 });
  show(m);
  changed();
}
/** What is under the hand on the strip, and what the clock says. */
export function mineClock() {
  const m = state.mine;
  if (m?.phase !== 'found') return null;
  const { way, s } = m;
  if (way === 'light') return { at: s, text: sinceOf(s) };
  if (way === 'later') return { at: (s / LATER) * AGES, text: age((s / LATER) * AGES) };
  if (way === 'fly') return { at: Math.sqrt(flown(s)), text: `${num(flown(s))} light-years in` };
  return { at: 0, text: kept.taken ? takenOn(narrow() ? 'date' : 'full') : 'Your photo' };
}
const plainly = clockIn('UTC');
/** When it was taken, by the clock of the camera and not by ours: somebody may have been far away. `how` is one of the ways of `clock`. */
export const takenOn = how => (kept.painted ? clock[how](kept.taken) : plainly[how](clockSaid(kept.notes)));
/** How many years before the photo the film of its light is. */
export const yearsLeft = s => yearsBefore(s, kept.oldest, kept.nearest);
const roughly = y => (y < 100 ? Math.round(y) : +y.toPrecision(y < 1000 ? 2 : 3));
const sinceOf = s => (yearsLeft(s) ? `${num(roughly(yearsLeft(s)))} years before` : 'The shutter is open');
export const flownNow = () => flown(state.mine.s);
export const yearsNow = () => (state.mine.s / LATER) * AGES;

/** What the strip shows: a stick for each star, by when its light set out or by how far away it is, or the years that are still to come. */
export function stripOfMine() {
  const { way } = state.mine,
    { stars, nearest, oldest } = kept,
    tall = mag => clamp((7 - mag) / 8, 0.1, 1),
    FAINT = 'rgb(255 255 255 / .34)';
  if (way === 'light') {
    const at = ly => setsOut(ly, oldest, nearest);
    return {
      fixed: [0, FILM.lasts],
      clock: { full: sinceOf },
      ticks: [...[1e4, 5e3, 2e3, 1e3, 500, 200, 100, 50, 20, 10, 5].filter(y => y < oldest && y > nearest).map(y => [at(y), num(y)]), [FILM.lasts - FILM.shutter, 'Shutter opens', true]],
      bars: stars.filter(s => s.ly).map(s => ({ from: at(s.ly), to: at(s.ly), v: tall(s.mag), color: FAINT })),
    };
  }
  if (way === 'later') return { fixed: [0, AGES], clock: { full: age }, ticks: [0, 2e4, 4e4, 6e4, 8e4, 1e5].map(y => [y, y ? `+${num(y)}` : 'now']) };
  return {
    fixed: [0, Math.sqrt(DEEP)],
    clock: { full: at => `${num(at ** 2)} light-years in` },
    ticks: [[0, 'Us'], ...[10, 25, 50, 100, 200, 300, 400].map(ly => [Math.sqrt(ly), `${ly} ly`])],
    bars: stars.filter(s => s.ly && s.ly < DEEP).map(s => ({ from: Math.sqrt(s.ly), to: Math.sqrt(s.ly), v: tall(s.mag), color: FAINT })),
  };
}
onChange(() => {
  const m = state.mine;
  document.body.classList.toggle('printed', !!m && m.phase !== 'empty'); // the words get out of the way of the photo
  if (!m) return;
  const button = $('.play');
  button.hidden = m.phase !== 'found' || !['light', 'later', 'fly'].includes(m.way);
  button.textContent = m.over ? 'Again' : m.runs ? 'Stop' : 'Play';
});

// --- The line ------------------------------------------------------------------------------------------------------------------------------

const line = $('#pull');
let grip = 0;
/** Move it to this far from the left of the page, in pixels, but not off the photo. */
function pull(x) {
  const { mine, last } = scene,
    box = mine.box(last),
    to = clamp(x, Math.max(0, box?.left ?? 0), Math.max(9, Math.min(last.px.w / last.px.ratio, box?.right ?? Infinity)));
  state.mine.sweep = null;
  mine.cut = (to - last.centre[0]) / (last.px.h / last.px.ratio);
  scene.touch();
}
line.addEventListener('pointerdown', e => {
  if (e.button) return;
  line.setPointerCapture(e.pointerId);
  grip = e.clientX - scene.mine.lineAt(scene.last);
  line.classList.add('held');
  e.preventDefault();
  line.focus({ preventScroll: true });
});
line.addEventListener('pointermove', e => line.hasPointerCapture(e.pointerId) && state.mine && pull(e.clientX - grip));
for (const kind of ['pointerup', 'pointercancel']) line.addEventListener(kind, () => line.classList.remove('held'));
line.addEventListener('keydown', e => {
  const way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: -8, PageDown: 8, Home: -1e5, End: 1e5 }[e.key];
  if (!way || !state.mine) return;
  e.preventDefault();
  e.stopPropagation();
  pull(scene.mine.lineAt(scene.last) + way * 14);
});
line.addEventListener('wheel', e => {
  e.preventDefault();
  $('#view').dispatchEvent(new WheelEvent('wheel', e));
}, { passive: false });
/** Once a frame, after the picture. */
export function movePull() {
  const { mine, last } = scene,
    on = state.mine?.way === 'unseen' && last.mine > 0.3 && mine.cut !== null && mine.box(last);
  if (line.hidden !== !on) line.hidden = !on;
  if (!on) return;
  const h = last.px.h / last.px.ratio,
    foot = $('#tour').getBoundingClientRect(),
    top = Math.max(on.top, narrow() ? 96 : 64),
    low = Math.min(on.bottom, foot.height ? foot.top : h),
    x = mine.lineAt(last),
    part = clamp(100 - ((x - on.left) / (on.right - on.left)) * 100, 0, 100);
  line.style.transform = `translate(${x.toFixed(1)}px, ${top.toFixed(1)}px)`;
  line.style.height = `${Math.max(60, low - top).toFixed(1)}px`;
  line.style.opacity = mine.now.marks.toFixed(2);
  line.ariaValueNow = Math.round(part);
  line.ariaValueText = `${Math.round(part)}% of your photo is taken off`;
}

// --- What the visitor does -------------------------------------------------------------------------------------------------------------------

const input = $('#plate');
input.addEventListener('change', () => {
  const [file] = input.files;
  input.value = '';
  if (file) openPhoto(file);
});
const isPicture = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|avif|hei[cf]|tiff?|bmp|gif)$/i.test(f.name),
  busy = () => !!$('dialog[open]') || document.body.classList.contains('opening');
addEventListener('dragover', e => {
  if (busy() || ![...e.dataTransfer.types].includes('Files')) return;
  e.preventDefault();
  document.body.classList.add('dropping');
});
addEventListener('dragleave', e => !e.relatedTarget && document.body.classList.remove('dropping'));
addEventListener('drop', e => {
  document.body.classList.remove('dropping');
  if (busy() || !e.dataTransfer.files.length) return;
  e.preventDefault(); // else the browser would leave Afar and open the file
  const file = [...e.dataTransfer.files].find(isPicture);
  if (file) state.street ? streetPhoto(file) : openPhoto(file);
  else toast('That file isn’t a picture.');
});
addEventListener('paste', e => {
  const file = (state.mine || state.street) && !e.target.matches?.('input, textarea') && [...(e.clipboardData?.files ?? [])].find(isPicture);
  if (file) state.street ? streetPhoto(file) : openPhoto(file);
});
/** What it is that is under the mouse, in a word or two. */
export const calledHere = m => m.name ?? m.system?.name ?? m.photo?.title ?? m.called ?? nameOf(m.act.galaxy) ?? 'A galaxy without a name';
export const ON_MINE = {
  open: what => choose({ mine: what }),
  choose: () => input.click(),
  paint: () => (state.mine?.what === 'painted' && state.mine.phase !== 'empty' ? 0 : choose({ mine: 'painted' })),
  way(way) {
    if (state.mine?.phase !== 'found') return;
    if (!state.pick?.mine) choose({ mine: state.mine.what });
    if (narrow()) openCard(false);
    choosing(way);
    fly(framed(kept.pose, way === 'later' ? 0.86 : 1), 1.4);
    changed(true);
  },
  play: pressMine,
  /** A constellation or a star in it, and one of the things that it doesn't show. */
  con: i => choose(spotFor({ con: +i })),
  star: i => choose(spotFor({ star: +i })),
  hid: n => kept?.hidden?.[+n] && choose(kept.hidden[+n].act),
};
