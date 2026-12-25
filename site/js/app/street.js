// A real street under another sky: the Bund for everybody, any photo of the visitor's own, or what their phone sees right now. The picture takes the place of the drawn land on every
// page that looks up from the ground, so whatever those pages put into the sky stands behind the roofs. It stays while somebody goes from one of them to the next. Where it stands and
// how it is lit is worked out in ../street.js, what of it is sky in ../skyline.js, and scene/street.js draws it. No picture ever leaves this device.
import { aspect, barsBelow, state, scene, changed, inClip, narrow, toast, $ } from './state.js';
import { time, setTime, goLive, HOUR } from './time.js';
import { fly, openCard, setPlace } from './navigate.js';
import { pixelsOf } from './mine.js';
import { addressNow, openAddress, updateQuietly } from './share.js';
import { BUND, freeIn, momentOver, pitchFrom, spotOn, stoodAt, turnOf, viewOf, wideFrom, wideOf } from '../street.js';
import { standing } from '../camera.js';
import { PLAIN, smallOf } from '../skyline.js';
import { notesOf, standOf, takenAt } from '../exif.js';
import { turnedAt } from '../magnet.js';
import { fill, picture, sheetOf, texture } from '../gl/core.js';
import { nearest, sunHeight } from '../place.js';
import { RAD, dot, lerp } from '../math.js';
import { store } from '../store.js';
import { letGo, startPhone } from './phone.js';
import { wayThere } from './guide.js';
import { standsAt } from '../swap.js';

/** What there is to put over a street: the address of a page, its name, a word or two more, and whether it takes a picture from the day. The first opens if nobody asks for something else. */
export const SKIES = [
  ['swap/saturn/rise', 'Saturn', 'For a Moon'],
  ['rings', 'Rings', 'Like Saturn’s'],
  ['aurora', 'Aurora', 'A great storm'],
  ['daylight/betelgeuse', 'Red giant', 'For a Sun', true],
  ['supernova', 'Supernova', 'Betelgeuse'],
  ['elsewhere/cluster', 'Star cluster', 'A million suns'],
  ['swap/hole/rise', 'Black hole', 'For a Moon'],
  ['tonight', 'As it is', 'The real sky'],
];
const SMALL = 256; // dots along the longer side of the copy in which the sky is looked for

// --- Pictures ----------------------------------------------------------------------------------------------------------------------------
let bund = null,
  own = null; // the visitor's photo, as long as the page is open
/** The ready street, fetched once. */
const bundHere = () =>
  (bund ??= Promise.all([picture('art/street/bund.webp'), picture('art/street/bund-sky.webp')]).then(
    ([all, cut]) => {
      const { gl } = scene.street,
        w = 512,
        h = 256,
        sheet = sheetOf(w, h).getContext('2d', { willReadFrequently: true });
      sheet.drawImage(cut, 0, 0, w, (h * BUND.sky) / 180);
      const { data } = sheet.getImageData(0, 0, w, h);
      return {
        all: BUND,
        was: null,
        picture: texture(gl, all, { wrap: true }),
        cut: texture(gl, cut, { wrap: true, gray: true }),
        map: { w, h, sky: Uint8Array.from({ length: w * h }, (_, i) => +(data[i * 4] > 127)) },
      };
    },
    e => {
      bund = null; // the next one to ask tries again
      throw e;
    },
  ));

let worker = null,
  asked = 0;
const waiting = new Map();
/** Find the sky in a small picture, away from the page. */
function look(small, more = {}) {
  if (!worker) {
    worker = new Worker(new URL('../street.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      waiting.get(data.id)?.(data);
      waiting.delete(data.id);
    };
  }
  return new Promise(done => {
    waiting.set(++asked, done);
    worker.postMessage({ id: asked, ...small, ...more });
  });
}
/** What was found, as the scene wants it: in new textures, or in those that are `there` already. */
function skins({ w, h, cut, behind, sky, lit }, there) {
  const { gl } = scene.street,
    into = (old, data, tall, format) => {
      const t = old ?? gl.createTexture();
      fill(gl, t, { data, width: w, height: tall }, { mip: false, format });
      return t;
    };
  return {
    cut: into(there?.cut, cut, h, [gl.RGBA16F, gl.RGBA, gl.FLOAT]),
    behind: into(there?.behind, behind, 2 * h, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]),
    map: { w, h, sky },
    lit: there?.lit == null || lit === null ? lit : lerp(there.lit, lit, 0.2), // a camera's picture must not jump from light to dark
  };
}
/** Put a picture where the land is, or take it away. */
function put(show) {
  scene.street.show = show && { ...show, since: null, gone: 0 };
  scene.touch();
}

// --- Opening and closing -----------------------------------------------------------------------------------------------------------------
/** Stand somewhere else for as long as the picture is there. */
function standAt(place) {
  const s = state.street;
  if (place === state.place) return;
  s.home ??= state.place;
  setPlace((s.place = place), { save: false, quiet: true });
}
/** Where the page is without the street: its address. */
const over = () => addressNow().replace(/^my-street\/?/, '');
/** Behind the towers of the Bund one can wait for something to come up. In a street of one's own the roofs are too high for that, so there it stands over them right away. */
const fitting = address => (state.street.kind === 'bund' ? address : address.replace(/\/rise$/, ''));
/** The page over the street opens again, for another place, another hour, or another picture. */
function again() {
  openAddress(fitting(over()), true);
  changed(true); // the bars come first, because a photo stands on them
  settleStreet();
  changed();
  updateQuietly();
}

/** The street is there from now on, with whatever sky the page that opens next puts over it. */
export function openStreet() {
  if (state.street) return;
  own ? takeOwn() : takeBund();
}
function takeBund() {
  stopCamera();
  letGo();
  const home = state.street?.home ?? null,
    s = (state.street = { kind: 'bund', phase: 'coming', night: true, home, place: null });
  put(null);
  standAt({ ...nearest(state.data.places, BUND.place.lat, BUND.place.lon), ...BUND.place });
  bundHere().then(
    show => {
      if (state.street !== s) return;
      s.phase = 'ready';
      put(show);
      changed();
    },
    e => {
      console.warn('afar: street:', e.message);
      if (state.street === s) toast('The picture of the Bund didn’t come. Try again in a while.');
    },
  );
}
/** The visitor's own photo, which has been opened and looked through before. */
function takeOwn() {
  stopCamera();
  letGo();
  const { place, pose, taken, night, found, show, kept } = own,
    home = state.street?.home ?? null;
  if (state.street?.place && !place) setPlace(home ?? state.place, { save: false, quiet: true }); // it doesn't say where it is from, so take it for the visitor's city
  state.street = { kind: 'photo', phase: found.gain < PLAIN ? 'plain' : 'ready', night, home: place ? home : null, place: null, pose, told: pose.known, taken, kept };
  if (place) standAt(place);
  put({ ...show, pose, fill: kept, ...(found.gain < PLAIN && NO_SKY) });
}
/** For a photo in which no sky can be told from the rest. It is shown as it is, until somebody points at the sky. */
const NO_SKY = { cut: null, map: { w: 1, h: 1, sky: new Uint8Array(1) } };

/** A photo of the visitor's own street: find out where it stands, find the sky in it, and put it there. */
export async function streetPhoto(file) {
  const s = (state.street ??= { kind: 'bund', phase: 'ready', night: true, home: null, place: null }),
    was = s.phase;
  s.phase = 'reading';
  changed();
  try {
    const [buffer, photo] = await Promise.all([file.slice(0, 2 ** 21).arrayBuffer(), pixelsOf(file)]),
      small = smallOf(photo.rgba, photo.w, photo.h, SMALL),
      found = await look(small);
    if (state.street !== s) return;
    const { gl } = scene.street,
      notes = notesOf(buffer),
      stand = standOf(buffer),
      place = stand.lat === undefined ? null : nearest(state.data.places, stand.lat, stand.lon),
      taken = takenAt(notes, place?.tz),
      high = taken === null ? null : sunHeight(place ?? s.home ?? state.place, taken),
      // Go by how light the sky is. With an hour it has to be darker than that to count as night, because the Sun was up, or may be lighter, because the lamps of a town light it up.
      night = found.light !== null && found.light < (high === null ? 0.3 : high > 0 ? 0.12 : high < -9 ? 0.6 : 0.2),
      wide = wideOf(photo.w, photo.h, notes.mm || undefined),
      { az, magnetic } = stand;
    own = {
      small,
      found,
      place,
      taken,
      night,
      pose: { az: az === undefined ? 180 : (az + (magnetic ? turnedAt(place ?? state.place, taken ?? undefined) : 0) + 360) % 360, alt: stand.alt ?? pitchFrom(found.low || 0.6, wide), roll: stand.roll ?? 0, wide, known: az !== undefined },
      show: {
        was: night ? null : high !== null && high > -9 ? high : 30,
        picture: texture(gl, { data: photo.rgba, width: photo.w, height: photo.h }, { format: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE] }),
        ...skins(found),
      },
    };
    takeOwn();
    again();
  } catch (e) {
    console.warn('afar: street:', e.message);
    if (state.street !== s) return;
    s.phase = was;
    changed();
    toast('This file doesn’t open here. JPEG and PNG work everywhere, and photos in HEIC only in Safari.');
  }
}

// --- The camera --------------------------------------------------------------------------------------------------------------------------
const LIVE = 160, // dots along the longer side of the copy in which the sky is looked for
  OFTEN = 180, // ms from one look to the next
  USUAL = 0.62; // how steep the longer side of a phone's camera is, before Afar knows better: 64 degrees from end to end
let live = null;
/** Take what the phone's camera sees, and go with the phone. Has to be called from a tap, because browsers ask first. */
export async function streetCamera() {
  if (!state.street) openAddress('my-street');
  if (!(await startPhone(null))) return;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  } catch (e) {
    letGo();
    return void toast(e.name === 'NotAllowedError' ? 'Afar may not use the camera. You can allow it in the settings of your browser.' : 'Afar found no camera here.');
  }
  stopCamera();
  if (state.view !== 'ground' || !state.street) return stream.getTracks().forEach(t => t.stop()); // somebody has gone on in the meantime
  const video = Object.assign(document.createElement('video'), { className: 'lens', muted: true, playsInline: true, autoplay: true, srcObject: stream }),
    home = state.street.home,
    there = state.street.place;
  if (there && home) setPlace(home, { save: false, quiet: true });
  video.setAttribute('aria-hidden', 'true');
  document.body.append(video); // Safari may stop a film that isn't on the page
  live = { video, stream, at: 0, seen: -1, asked: false, lens: store.get('lens') ?? USUAL, lenses: [], before: null, fitted: 0 };
  stayOn();
  const s = (state.street = { kind: 'camera', phase: 'coming', night: sunHeight(state.place, Date.now()) < -6, home: null, place: null, taken: Date.now() });
  put(null);
  stream.getVideoTracks()[0].addEventListener('ended', () => live?.video === video && ON_STREET.bund());
  if (narrow()) openCard(false); // the picture needs the room
  again();
  await video.play().catch(() => {});
  const { gl } = scene.street,
    was = s.night ? null : sunHeight(state.place, Date.now());
  if (state.street === s) put({ picture: gl.createTexture(), was, fill: true, before: onCamera });
}
function stopCamera() {
  if (!live) return;
  live.stream.getTracks().forEach(t => t.stop());
  live.video.remove();
  live.awake?.release();
  live = null;
}
/** Whoever turns around with a phone doesn't touch it, so keep its screen on. The browser takes that back when the page is hidden. */
async function stayOn() {
  const mine = live,
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
  if (lock) live === mine ? (mine.awake = lock) : lock.release();
}
/** Once a frame, before it is drawn: the newest picture of the camera, and now and then a new look at where its sky ends. */
function onCamera(show) {
  const { video } = live ?? {},
    s = state.street;
  if (!video || s?.kind !== 'camera' || video.readyState < 2) return;
  const { videoWidth: w, videoHeight: h } = video;
  if (live.w !== w || live.h !== h) Object.assign(live, { w, h, before: null, sheet: null });
  show.wide = wideFrom(w, h, live.lens);
  if (live.seen !== video.currentTime) {
    live.seen = video.currentTime;
    fill(scene.street.gl, show.picture, video, { mip: false });
  }
  // The picture fills the screen. Whoever comes closer gets both closer, the street and what is over it.
  const { camera } = scene,
    { fov } = viewOf({ az: 0, alt: 0, wide: show.wide }, aspect(), scene.cover, 'fill');
  if (Math.abs(fov - live.fitted) > 0.05 && !camera.flying) {
    camera.go({ fov: live.fitted ? Math.min(camera.view.fov * (fov / live.fitted), fov) : fov, roll: camera.view.roll }, { seconds: 0, ms: time.ms });
    live.fitted = fov;
  }
  if (!live.asked && performance.now() - live.at > OFTEN) lookLive(show, s);
}
/** How far the phone turned from one look to the next. */
const apart = (a, b) => Math.acos(Math.min(1, dot(a[2], b[2]))) / RAD;
const LEVEL = { east: [1, 0, 0], north: [0, 1, 0], up: [0, 0, 1] };
async function lookLive(show, s) {
  const { video, w, h } = live,
    by = LIVE / Math.max(w, h),
    [a, b] = [w, h].map(side => Math.round(side * by)),
    { az, alt, roll } = scene.camera.view,
    pose = { az, alt, roll },
    axes = turnOf(pose, LEVEL);
  live.sheet ??= sheetOf(a, b).getContext('2d', { willReadFrequently: true });
  live.sheet.imageSmoothingQuality = 'high';
  live.sheet.drawImage(video, 0, 0, a, b);
  live.asked = true;
  live.at = performance.now();
  const mine = live,
    rgba = live.sheet.getImageData(0, 0, a, b).data,
    // Held still, before and after it was turned: then the picture and the sensors speak of the same moment, and how far the picture moved tells how wide the lens sees.
    still = live.last && apart(live.last, axes) < 0.6,
    turned = still && live.before && live.lenses.length < 9 && apart(live.before.from, axes) > 5 ? { ...live.before, to: axes } : null;
  const found = await look({ rgba, w: a, h: b }, { axes, wide: show.wide, first: !live.last, turned });
  if (live !== mine) return;
  live.asked = false;
  live.last = axes;
  if (still && (!live.before || turned || apart(live.before.from, axes) > 26)) live.before = { was: rgba, from: axes };
  if (found.lens?.sure > 0.5) {
    live.lenses.push(found.lens.wide);
    const all = [...live.lenses].sort((x, y) => x - y);
    if (all.length > 1) store.set('lens', (live.lens = all[Math.floor(all.length / 2)]));
  }
  Object.assign(show, skins(found, show), { then: pose });
  if (s.phase === 'coming') {
    s.phase = 'ready';
    changed();
  }
}
/** What the camera sees right now becomes a photo, which stands where it belongs. So one can put the phone down, save it, or make a clip of it. */
export async function keepThis() {
  const s = state.street,
    { video, w, h } = live ?? {};
  if (s?.kind !== 'camera' || s.phase !== 'ready' || !w) return;
  const by = Math.min(1, 2048 / Math.max(w, h)),
    [a, b] = [w, h].map(side => Math.round(side * by)),
    sheet = sheetOf(a, b).getContext('2d', { willReadFrequently: true }),
    { az, alt, roll } = scene.camera.view,
    { wide, was } = scene.street.show;
  sheet.drawImage(video, 0, 0, a, b);
  video.pause();
  const { data } = sheet.getImageData(0, 0, a, b),
    small = smallOf(data, a, b, SMALL),
    pose = { az, alt, roll, wide, known: true },
    found = await look(small, { axes: turnOf(pose, LEVEL), wide });
  if (state.street !== s) return;
  own = {
    small,
    found: { ...found, gain: Math.max(found.gain, PLAIN) },
    place: null,
    taken: s.taken,
    night: s.night,
    kept: true,
    pose,
    show: { was, picture: texture(scene.street.gl, { data, width: a, height: b }, { format: [scene.street.gl.RGBA8, scene.street.gl.RGBA, scene.street.gl.UNSIGNED_BYTE] }), ...skins(found) },
  };
  takeOwn();
  fly({ ...scene.camera.view }, 0);
  changed();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !live) return;
  live.video.play().catch(() => {});
  stayOn();
});

/** The page over it is open. Give it an hour that goes with the picture. */
export function settleStreet() {
  const s = state.street;
  if (!s) return;
  if (state.view !== 'ground') return leaveStreet();
  const free = state.rings || (state.pick?.view === undefined && !state.lights && !state.burst && !state.elsewhere && !state.suns && !state.swap); // pages that don't care which hour it is
  if (s.kind === 'camera' && free) goLive(); // what one sees is now, so what stands over it should be, too
  else if (s.night) {
    if (sunHeight(state.place, time.ms) > -9) setTime(stoodAt(state.place, time.ms, high => high < -12), 1, null, time.borrowed);
  } else if (free && !s.dark) setTime(s.taken ?? stoodAt(state.place, time.ms, high => high > 24), 1, null, time.borrowed);
  if (s.kind === 'camera' && live) live.fitted = 0;
  if (s.kind === 'photo') fly({ ...scene.camera.view }, 1.6); // some pages stay where they are if what they are about is in the picture already
}
/** The pages that are about the sky over the visitor's own city go with a picture of their street, and nothing else does. */
const GOES = { swap: /^(?!.*outside)/, suns: /^/, rings: /^(?!space)/, lights: /^(?!.*(there|space))/, burst: /^(?!\d)/, elsewhere: /^/, spot: /^/, sat: /^/, shower: /^/, comet: /sky$/, life: /tonight$/ };
export const goesOverStreet = (kind, what) => !kind || !!GOES[kind]?.test(typeof what === 'string' ? what : '');
/** Back to the drawn land, and to where the visitor was before. */
export function leaveStreet() {
  const s = state.street;
  if (!s) return;
  state.street = null;
  stopCamera();
  if (s.kind === 'camera') letGo();
  put(null);
  if (s.home && state.place === s.place) setPlace(s.home, { save: false, quiet: true });
}

// --- Looking at it -----------------------------------------------------------------------------------------------------------------------
/** What covers the picture. The scene gets there a little after the page has changed, but a photo must stand right at once. */
const covered = () => (inClip() || (narrow() && $('#card').classList.contains('open')) ? scene.cover : { ...scene.cover, bottom: barsBelow() });
/** How to look at it: the page says where to, and the street where there is something of it to see on that side. */
export function overStreet(view) {
  const s = state.street;
  if (!s || view.mode !== 'ground') return view;
  if (s.kind === 'photo') {
    if (!s.pose.known) s.pose.az = view.az; // nobody knows which way it looks, so let it look where there is something to see
    return { ...view, ...viewOf(s.pose, aspect(), covered(), inClip() ? 'under' : s.kept ? 'fill' : 'whole'), roll: s.pose.roll };
  }
  if (s.kind === 'camera') return state.holding ? { ...view, az: scene.camera.view.az, alt: scene.camera.view.alt, roll: scene.camera.view.roll, fov: live?.fitted || view.fov } : view; // the phone says where to
  if (state.rings) view = { ...view, az: BUND.faces + 4, alt: narrow() ? 20 : 16, fov: narrow() ? 64 : 58 }; // where they come up behind the towers
  // There is more to see below the horizon than on the drawn land.
  const { alt, fov = scene.camera.view.fov } = view;
  return alt < 0.42 * fov ? { ...view, alt: alt - 0.11 * fov } : view;
}

/** How close one may come, and how far back one may go: { fov } in degrees. There is nothing around what a camera sees. */
export function reachOfStreet([least, most]) {
  const s = state.street;
  if (s.kind === 'camera') return [(live?.fitted ?? most) / 6, live?.fitted ?? most];
  return [Math.max(least, 6), s.kind === 'photo' ? Math.min(most, (s.kept ? 1 : 1.5) * viewOf(s.pose, aspect(), covered(), s.kept ? 'fill' : 'whole').fov) : most];
}

// --- When ----------------------------------------------------------------------------------------------------------------------------------
/** The next time that the Moon, or what stands in its place, is over the roofs of the picture, in the light it is from. `half` is how far it reaches around its middle, in degrees. */
export function overRoofs(half) {
  const s = state.street;
  if (!s || !scene.street.show) return null;
  const night = s.night || s.dark,
    where =
      s.kind === 'photo'
        ? { ...freeIn(s.pose, own.found.low, half), known: s.pose.known }
        : s.kind === 'camera'
          ? { least: 14, most: 48, wide: 10, top: 48 } // whoever holds a phone can turn around
          : { least: 9 + 0.4 * half, most: 32, az: BUND.faces, wide: 60, known: true };
  return momentOver(state.place, Date.now(), { ...where, night }, ms => standsAt(state.place, ms));
}
/** The next time it comes up. Behind the towers of the Bund, that has to be on a night. `next` gives the first one after a moment. */
export function riseBehind(next) {
  let rise = next(Date.now());
  if (!state.street?.night) return rise;
  for (let i = 0; i < 31 && rise && sunHeight(state.place, rise.edge) > -12; i++) rise = next(rise.all + 12 * HOUR);
  return rise;
}

// --- What the visitor does ---------------------------------------------------------------------------------------------------------------
/** The address of the page over the street, in parts. */
export const skyNow = () => over().split('/');
/** Whether this device has a camera that can be held up to the sky. */
export const canSee = () => matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in globalThis && !!navigator.mediaDevices?.getUserMedia;
/** Whether what is over the street can be there by day and by night. */
export const canTurn = () => !!(state.rings || (state.swap && state.swap.how !== 'outside') || (!state.pick && state.view === 'ground'));

/** Turn, tilt or widen the photo: its bearing, the height it looks at, or how many degrees its longer side sees. */
function setPose(what, value) {
  const s = state.street,
    { pose } = s;
  if (what === 'wide') {
    const by = Math.tan((value / 2) * RAD) / Math.max(...pose.wide);
    pose.wide = pose.wide.map(t => t * by);
  } else {
    pose[what] = value;
    if (what === 'az') pose.known = true;
  }
  fly({ ...scene.camera.view }, 0);
  changed();
}
/** A drag over a photo. Sideways it stays where it is, and the sky turns behind it. Returns whether that was for us. */
export function dragStreet(dx, h) {
  const s = state.street;
  if (!s?.pose || (s.told && !s.open) || scene.camera.flying) return false; // the file says which way it looks, so all one can do is look around in it
  const { camera } = scene,
    by = (-dx * camera.view.fov) / h;
  s.pose.az = (s.pose.az + by + 360) % 360;
  s.pose.known = true;
  camera.go({ az: (camera.view.az + by + 360) % 360 }, { seconds: 0, ms: time.ms });
  if (s.open) changed();
  return true;
}
/** A tap on a photo that is being lined up, or in which no sky was found: what is there is sky, or it isn't. Returns whether that was for us. */
export function tellStreet(x, y) {
  const s = state.street;
  if (s?.kind !== 'photo' || !(s.open || s.phase === 'plain')) return false;
  const f = scene.last,
    dir = f.ray(x, y),
    at = spotOn(
      turnOf(s.pose, standing(state.place, f.ms)).map(axis => dot(axis, dir)),
      s.pose,
    );
  if (!at) return false;
  const { map } = scene.street.show,
    sky = !map.sky[Math.min(map.h - 1, Math.floor(at[1] * map.h)) * map.w + Math.min(map.w - 1, Math.floor(at[0] * map.w))];
  const mine = own;
  // One tap after the other, because each goes on from what the one before has changed.
  mine.last = (mine.last ?? Promise.resolve()).then(async () => {
    const { sky: before, gain } = mine.found,
      found = await look(mine.small, { before: { sky: before, gain }, spot: { x: at[0], y: at[1], sky } });
    mine.found = found;
    if (state.street !== s || own !== mine) return;
    Object.assign(mine.show, skins(found, mine.show));
    Object.assign(scene.street.show, { cut: mine.show.cut, behind: mine.show.behind, map: mine.show.map });
    s.phase = 'ready';
    scene.touch();
    changed();
  });
  return true;
}
export const ON_STREET = {
  open: () => openAddress('my-street'),
  /** The sky that is there now, over a street. */
  under: () => openAddress(`my-street/${addressNow()}`),
  choose: () => input.click(),
  camera: () => streetCamera(),
  keep: () => keepThis(),
  bund: () => {
    takeBund();
    again();
  },
  leave() {
    const to = over();
    leaveStreet();
    openAddress(to);
  },
  /** Another sky over the same street. */
  sky: (...to) => openAddress(`my-street/${fitting(to.join(':'))}`),
  hour() {
    const s = state.street;
    s.dark = !s.dark;
    again();
  },
  line() {
    state.street.open = !state.street.open;
    changed();
  },
  /** To where that is what the page is about. A photo stays where it is, and the sky turns behind it. */
  turn() {
    const s = state.street,
      to = wayThere();
    if (!to) return;
    if (!s?.pose) return void fly({ ...scene.camera.view, az: to.az, alt: Math.max(0.12 * scene.camera.view.fov, to.alt - 0.12 * scene.camera.view.fov) }, 1.6);
    s.pose.az = to.az;
    s.pose.known = true;
    fly({ ...scene.camera.view }, 1.2);
    changed();
  },
};
document.addEventListener('input', ({ target: { dataset, value } }) => dataset.street && setPose(dataset.street, +value));
const input = $('#yard');
input.addEventListener('change', () => {
  const [file] = input.files;
  input.value = '';
  if (file) streetPhoto(file);
});
