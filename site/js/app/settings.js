// The graphics settings: a panel beside the picture, so that every change is there to see at once. And what they are for: how sharply and how
// often to draw, so that this device can keep up. See ../settings.js for what follows from each choice.
import { scene, state, $ } from './state.js';
import { STILL, WAYS, askedForLess, calm, choose, own, pauseAfter, roomy, saving, smoothAt, stepsFor } from '../settings.js';
import { gaugesOf, panel } from '../panel.js';
import { makePace } from '../pace.js';
import { store } from '../store.js';
import { morph } from './cards/morph.js';

const box = $('#settings'),
  inside = $('.inside', box),
  view = $('#view'),
  touch = matchMedia('(pointer: coarse)').matches;
/** Whether the panel is open. */
export const setting = () => box.open;

/* ---------- Drawing ---------- */

let steps = [], // the ways to draw here, the sharpest first
  pace = null,
  made = '', // what they were made for
  where = '', // what we look at. Something else may be easier to draw
  drawn = 0, // pictures since we last counted
  counted = 0,
  rate = 0; // pictures a second

/** How long to wait at least until the next picture. `still` says for how many seconds nothing has moved. With the panel open, people want to see how fast it goes. */
export const waitFor = (moving, still) => pauseAfter(own, { moving, rests: still > 4 && !box.open });
/** Once for each picture, `gap` ms after the last one. Only those that came as soon as they could say how fast this device is. */
export function keepUp(gap, now, { asSoonAsCould }) {
  const { clientWidth: wide, clientHeight: high } = view,
    ratio = devicePixelRatio || 1,
    fits = [own.sharp, own.detail, own.rate, ratio, wide, high].join(' '),
    at = `${state.view} ${scene.camera.view.mode} ${scene.camera.view.focus ?? ''}`;
  if (fits !== made) {
    made = fits;
    steps = stepsFor(own, { ratio, wide, high, touch });
    pace = makePace(steps.length, { at: pace?.step ?? store.get('step') ?? 0, smooth: smoothAt(own) });
  }
  if (at !== where) {
    where = at;
    pace.elsewhere();
  }
  if (asSoonAsCould) pace.note(gap, now);
  scene.look = steps[pace.step];
  drawn++;
  if (now - counted < 1000) return;
  rate = counted && now - counted < 3000 ? Math.round((drawn * 1000) / (now - counted)) : 0;
  drawn = 0;
  counted = now;
  if (box.open) for (const [what, value, note] of gaugesOf(live())) say($(`[data-gauge="${what}"]`, inside), value, note);
}
function say(gauge, ...texts) {
  texts.forEach((text, i) => gauge.children[i].textContent !== text && (gauge.children[i].textContent = text));
}
/** The next visit starts with what this device could do, where the page opens. */
document.addEventListener('visibilitychange', () => {
  if (document.hidden && pace && own.sharp === 'auto' && state.view === 'overhead' && !state.pick && (store.get('step') ?? 0) !== pace.step) store.set('step', pace.step);
});

/* ---------- The panel ---------- */

const live = () => {
  const ratio = devicePixelRatio || 1,
    { width: w, height: h } = view;
  return { w, h, whole: Math.max(w * h, Math.round(view.clientWidth * ratio) * Math.round(view.clientHeight * ratio)), rate };
};
/** Lines for this device. */
const notes = () => ({
  ...(own.motion === 'auto' && askedForLess() && { motion: 'Your device is set to less motion, so there are no flights from place to place, and nothing turns by itself.' }),
  ...(own.data === 'auto' && saving() && { data: 'Your browser is set to save data, so the largest maps are left out.' }),
  ...(matchMedia('(hover: hover)').matches && { names: 'Whatever you point at still says its name.' }),
});
const show = () => morph(inside, panel(own, { ratio: devicePixelRatio || 1, live: live(), notes: notes() }));

/** Put the choices to work. */
export function useSettings() {
  scene.calm = calm();
  document.documentElement.classList.toggle('calm', scene.calm);
  document.documentElement.classList.toggle('lively', own.motion === 'full');
  view.style.filter = own.bright === 1 ? '' : `brightness(${own.bright})`;
  scene.touch();
}
let roomyBefore = roomy();
function change(choices) {
  choose(choices);
  useSettings();
  show();
  if (roomy() && !roomyBefore) scene.sharpen().catch(e => console.warn('afar: sharper maps:', e.message));
  roomyBefore = roomy();
}
matchMedia(STILL).addEventListener('change', () => {
  useSettings();
  if (box.open) show();
});
box.addEventListener('input', ({ target: { dataset, value } }) => {
  const { set } = dataset;
  if (set === 'way') return value === 'own' || change(WAYS[value](devicePixelRatio || 1));
  if (set) change({ [set]: Number.isNaN(+value) ? value : +value });
});

export function closeSettings() {
  if (box.open) box.close();
}
function open() {
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  show();
  inside.scrollTop = 0;
  box.show(); // and not over the rest of the page, which stays as it is
}
/** What the buttons do, by the second part of their name. */
export const ON_SETTINGS = {
  toggle: () => (box.open ? closeSettings() : open()),
  open,
  usual() {
    change({ ...WAYS.auto(), motion: 'auto', names: 'all', data: 'auto', bright: 1 });
    $('#settings-title').focus({ preventScroll: true });
  },
};
