// The mirror on the Moon. It is no part of the picture but lies over it, so what a camera sees never gets into photos or clips. The sums are in ../mirror.js.
import { changed, narrow, onChange, scene, state, toast, $ } from './state.js';
import { time } from './time.js';
import { fly } from './navigate.js';
import { known, learn } from './know.js';
import { UPS, anglesOf } from '../camera.js';
import { moonAt } from '../walk.js';
import { arrived, farTo, lateBy, lightAt } from '../mirror.js';
import { mul, unit } from '../math.js';

/** How wide the pictures are that travel, in pixels, how many of them there are at once, and how often one sets out, in ms. */
const WIDE = 320,
  MANY = 72,
  EVERY = 45,
  /** How long a line stays on the mirror, in ms. */
  STAYS = 2600,
  MOON = 1737.4;
let ring = null, // the pictures on their way
  at = [],
  next = 0,
  lines = [],
  drawing = false,
  told = '';

export function showMirror() {
  const was = state.mirror;
  state.mirror = was ?? { late: lateBy(farTo(Date.now())), from: performance.now(), since: 0, drew: 0, drawn: 0, live: null };
  learn();
  if (was) return;
  const { lon, lat } = anglesOf(UPS.earth, unit(mul(moonAt(time.ms), -1)));
  fly({ mode: 'world', focus: 'moon', up: 'earth', dist: MOON * (narrow() ? 6.6 : 5.6), lon, lat, fov: 42, k: 0.42, roll: 0 }, 2.5);
}
function clear() {
  at = [];
  lines = [];
  next = 0;
  drawing = false;
}

// --- What the mirror gets to see -------------------------------------------------------------------------------------------------------------------------------------
async function cameraOn(m) {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } } });
  } catch (e) {
    return void toast(e.name === 'NotAllowedError' ? 'Afar may not use the camera. You can allow it in the settings of your browser.' : 'Afar found no camera here.');
  }
  if (state.mirror !== m || m.live) return stream.getTracks().forEach(t => t.stop()); // somebody has gone on in the meantime
  const video = Object.assign(document.createElement('video'), { className: 'lens', muted: true, playsInline: true, autoplay: true, srcObject: stream });
  video.setAttribute('aria-hidden', 'true');
  document.body.append(video); // Safari may stop a film that isn't on the page
  video.play().catch(() => {});
  m.live = { stream, video };
  m.since = performance.now();
  changed();
}
function cameraOff(m) {
  if (!m.live) return;
  m.live.stream.getTracks().forEach(t => t.stop());
  m.live.video.remove();
  m.live = null;
}
/** What is in front of the mirror now. */
function look(m, ctx, now) {
  const video = m.live?.video,
    { videoWidth: w = 0, videoHeight: h = 0 } = video ?? {};
  ctx.fillStyle = '#10151c';
  ctx.fillRect(0, 0, WIDE, WIDE);
  if (w && video.readyState > 1) {
    const s = Math.min(w, h);
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, (w - s) / 2, (h - s) / 2, s, s, -WIDE, 0, WIDE, WIDE);
    ctx.restore();
  }
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  for (let i = 0; i < lines.length; i++) {
    const p = lines[i],
      q = p.on ? lines[i - 1] : p; // `on` goes on from the one before
    if (!q) continue;
    ctx.strokeStyle = `rgb(255 196 84 / ${Math.min(1, (STAYS - (now - p.t)) / 600).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(q.x, q.y);
    ctx.lineTo(p.x + 0.01, p.y);
    ctx.stroke();
  }
}
const canvas = () => Object.assign(document.createElement('canvas'), { width: WIDE, height: WIDE });

// --- Once a frame ------------------------------------------------------------------------------------------------------------------------------------------------------
/** True if the sentence has to change. */
export function followMirror() {
  const m = state.mirror,
    box = $('#mirror');
  if (!m) return false;
  const spot = scene.spotOf({ world: 'moon' }),
    now = performance.now();
  box.hidden = !spot?.size;
  if (box.hidden) return false;
  const size = Math.round(spot.size * 1.24);
  box.style.cssText = `width: ${size}px; height: ${size}px; transform: translate(${(spot.x - size / 2).toFixed(1)}px, ${(spot.y - size / 2).toFixed(1)}px)`;
  ring ??= Array.from({ length: MANY }, canvas);
  lines = lines.filter(p => now - p.t < STAYS);
  const newest = at.length ? Math.max(...at) : -Infinity;
  if (now - newest >= EVERY) {
    look(m, ring[next].getContext('2d'), now);
    at[next] = now;
    next = (next + 1) % MANY;
    const you = $('#mirror .you');
    you.hidden = !m.live;
    if (m.live) you.getContext('2d').drawImage(ring[(next + MANY - 1) % MANY], 0, 0, you.width, you.height);
    const seen = arrived(at, now, m.late * 1000),
      glass = $('#mirror .glass').getContext('2d');
    if (seen >= 0) glass.drawImage(ring[seen], 0, 0);
    else {
      glass.fillStyle = '#10151c';
      glass.fillRect(0, 0, WIDE, WIDE);
    }
  }
  const { x, back } = lightAt((now - m.from) / 1000, m.late);
  $('#mirror .way i').style.left = `${(x * 100).toFixed(1)}%`;
  $('#mirror .way').classList.toggle('back', back);
  $('#mirror .hint').hidden = !!(m.live || m.drew);
  if (m.drew && !lines.length && now - m.drawn > STAYS + m.late * 1000) m.drew = 0; // the last of it has arrived and faded
  m.says = m.live ? (now - m.since < m.late * 1000 ? 'off' : 'back') : !m.drew ? 'idle' : now - m.drew < m.late * 1000 ? 'off' : 'drawn';
  const says = [m.says, !!known.about?.mirror].join();
  return says !== told && ((told = says), true);
}
onChange(() => {
  if (!state.mirror || state.pick?.mirror === undefined) return;
  $('.play').hidden = true;
});

// --- Coming and going -----------------------------------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leaveMirror(kind) {
  if (!state.mirror || kind === 'mirror') return;
  cameraOff(state.mirror);
  state.mirror = ring = null;
  told = '';
  clear();
  $('#mirror').hidden = true;
}
export const underMirror = small => (small ? 0.5 : 0.3);
export const ON_MIRROR = {
  camera() {
    const m = state.mirror;
    if (!m.live) return void cameraOn(m);
    cameraOff(m);
    m.drew = 0;
    clear();
    changed();
  },
};
/** A finger on the mirror. */
function touch(e, on) {
  const m = state.mirror,
    box = $('#mirror .glass').getBoundingClientRect(),
    now = performance.now();
  if (!m || !box.width) return;
  m.drew ||= now;
  lines.push({ x: ((e.clientX - box.left) / box.width) * WIDE, y: ((e.clientY - box.top) / box.height) * WIDE, t: now, on });
  m.drawn = now;
}
document.addEventListener('pointerdown', e => {
  if (!e.target.closest?.('#mirror .glass')) return;
  drawing = true;
  touch(e, false);
});
document.addEventListener('pointermove', e => drawing && touch(e, true));
for (const end of ['pointerup', 'pointercancel']) document.addEventListener(end, () => (drawing = false));
