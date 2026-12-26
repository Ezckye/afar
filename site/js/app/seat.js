// The window seat: everything but the view goes away, and the view drifts by. And the full screen, which goes well with it.
import { state, scene, reading, toast, $ } from './state.js';
import { limits } from './navigate.js';
import { surprise } from './tour.js';
import { titleOf } from './galaxies.js';
import { nameOf as writtenBy } from './cards/news.js';

const { body } = document,
  bar = $('#seat'),
  AWAKE = 3.2, // seconds that the buttons stay after the last movement
  SETTLE = 3, // seconds until the view begins to drift, after someone has moved it
  STAY = 60, // seconds at each place, if the places change by themselves
  /** Everything that goes away. */
  away = [...document.querySelectorAll('header, #card, #time, #tour, #says, #labels, #corner')];

export const seated = () => body.classList.contains('seated');
/** Whether this is only a picture on somebody’s desktop, see frame.js. */
export const hung = () => body.classList.contains('hung');
let idle = 0, // seconds since anyone touched anything
  there = 0, // seconds at this place
  moving = false, // whether the places change by themselves
  last = null, // the camera, as the last frame left it
  lines = true, // whether there were constellations before
  lock = null; // keeps the screen from going dark

/** Keep the screen on for as long as someone sits here. The browser takes that back when the page is hidden, and may refuse it to save power. */
async function stayOn() {
  if (!seated() || hung() || document.hidden || lock) return;
  try {
    lock = (await navigator.wakeLock?.request('screen')) ?? null;
  } catch {
    return;
  }
  lock?.addEventListener('release', () => (lock = null));
  if (!seated()) lock?.release();
}
document.addEventListener('visibilitychange', stayOn);

function wake() {
  idle = 0;
  body.classList.add('awake');
}
export function sit() {
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  if (seated()) return;
  body.classList.add('seated');
  for (const part of away) part.inert = true;
  bar.inert = false;
  there = 0;
  last = null;
  ({ lines } = scene.sky);
  scene.sky.lines = false;
  wake();
  idle = -2; // long enough to read what is there
  $('#view').focus({ preventScroll: true });
  scene.touch();
  stayOn();
}
export function rise() {
  if (!seated()) return;
  body.classList.remove('seated', 'awake');
  for (const part of away) part.inert = false;
  bar.inert = true;
  scene.sky.lines = lines;
  lock?.release();
  $('#corner [data-do="seat"]').focus({ preventScroll: true });
  scene.touch();
}
/** What the buttons do, by the second part of their name. */
export const ON_SEAT = {
  toggle: () => (seated() ? rise() : sit()),
  other() {
    there = 0;
    surprise();
  },
};
export const setMoving = on => {
  moving = on;
  there = 0;
};
for (const kind of ['pointermove', 'pointerdown', 'wheel', 'keydown']) addEventListener(kind, () => seated() && wake(), { capture: true, passive: true });

/** Whether something else decides where we look. */
export const busy = () => state.ride || state.galaxies || state.crash || state.jump || state.mine || state.words || state.ripples || state.toss || state.hole?.view === 'fall' || state.eclipse || state.shower || state.swap || state.suns || state.elsewhere || state.through || state.life || state.rings?.film || (state.street && state.street.kind !== 'bund') || state.lights?.film || state.burst || state.umbra || state.boost || state.eyes || state.sunless || state.loose || state.aboard || state.postcard || state.outward || state.spotted || (state.fulls && !state.fulls.under) || state.heart || state.mirror || state.grains || state.visitor || state.echo || state.pass || state.born?.there || state.pick?.born === 'way' || (state.tour && !state.tour.aside);
/** Let the view go by for `dt` seconds. `there` says for how long we have been here. */
export function passBy(dt, there) {
  const { camera } = scene;
  if (camera.view.mode === 'sky' && state.pick) camera.zoom(Math.exp(-0.004 * dt * Math.cos(there / 14)), limits()); // a slow breath in and out, so that it stays in sight
  else camera.drift(dt);
  scene.touch();
}
/** Once a frame: let the view go by, and the buttons fade. `fingers` says how many are on the picture. */
export function followSeat(dt, fingers) {
  if (!seated()) return;
  const { camera } = scene,
    { view } = camera;
  idle = fingers ? 0 : idle + dt;
  if (!camera.flying && !state.ride?.runs) there += dt; // a film may run to its end
  const asleep = idle > AWAKE && !bar.matches(':has(:focus-visible)') && !(matchMedia('(hover: hover)').matches && bar.matches(':hover'));
  if (asleep) body.classList.remove('awake');
  const { lead } = (reading() && state.news) || {},
    title = lead ? `${writtenBy(lead.from)}: ${lead.title}` : state.galaxies?.view === 'photos' && !state.galaxies.waiting ? titleOf(state.galaxies) : $('#card .grip').textContent,
    name = $('p', bar);
  if (name.textContent !== title) {
    name.textContent = title;
    if (!asleep || there < 1) wake(); // say where we have come to
  }
  if (moving && there > STAY && idle > SETTLE && !(reading() && state.news.play)) ON_SEAT.other();
  // Some pages turn the view by themselves. Two of us would only fight over it.
  const turned = last && last.mode === view.mode && last.focus === view.focus && Math.abs((view.lon ?? 0) - (last.lon ?? 0)) > 0.05 * dt;
  if (!scene.calm && (!hung() || body.classList.contains('adrift')) && !turned && !camera.flying && idle > SETTLE && !busy()) passBy(dt * Math.min(1, (idle - SETTLE) / 3), there);
  last = camera.view;
}

// --- The full screen --------------------------------------------------------------------------------------------------------

/** An iPhone has none for a page. There, the button is left out. */
export const canFill = !!document.fullscreenEnabled;
export async function toggleFull() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    toast('Your browser didn’t allow it.');
  }
}
/** The buttons say what they will do next. */
function sayFull() {
  const full = !!document.fullscreenElement;
  body.classList.toggle('full', full);
  $('[data-fills]').hidden = !canFill;
  for (const b of document.querySelectorAll('[data-do="full"]')) {
    b.hidden = !canFill;
    const text = full ? 'Leave full screen' : 'Full screen';
    if (b.firstElementChild) b.setAttribute('aria-label', text);
    else b.textContent = text;
  }
}
document.addEventListener('fullscreenchange', sayFull);
sayFull();
