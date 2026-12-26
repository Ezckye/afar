// The line over the picture that can be dragged, with something else on each side of it: a photo and what it doesn't show, or a photo and what an eye sees. The pages that have one say where it is.
import { scene, narrow, $ } from './state.js';
import { clamp } from '../math.js';

const line = $('#pull'),
  pages = [];
/**
 * For a page that has such a line. `where()` gives { x, left, right, top, bottom, fade } in CSS pixels: where the line is, and the edges of the photo, which it doesn't leave. Null while there is none.
 * `pull(x)` puts it there, `name` says what it is for, and `says(part)` how far it has come, with `part` from 0 at the right edge to 100 at the left.
 */
export const lineFor = page => pages.push(page);

let page = null, // the one whose line is up
  grip = 0;
/** Move it to this far from the left of the page, in pixels, but not off the photo or the page. */
function pull(x) {
  const at = page?.where(),
    { w, ratio } = scene.last.px;
  if (at) page.pull(clamp(x, Math.max(0, at.left), Math.max(9, Math.min(w / ratio, at.right))));
  scene.touch();
}
line.addEventListener('pointerdown', e => {
  if (e.button || !page?.where()) return;
  line.setPointerCapture(e.pointerId);
  grip = e.clientX - page.where().x;
  line.classList.add('held');
  e.preventDefault();
  line.focus({ preventScroll: true });
});
line.addEventListener('pointermove', e => line.hasPointerCapture(e.pointerId) && pull(e.clientX - grip));
for (const kind of ['pointerup', 'pointercancel']) line.addEventListener(kind, () => line.classList.remove('held'));
line.addEventListener('keydown', e => {
  const way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: -8, PageDown: 8, Home: -1e5, End: 1e5 }[e.key];
  if (!way || !page?.where()) return;
  e.preventDefault();
  e.stopPropagation();
  pull(page.where().x + way * 14);
});
line.addEventListener('wheel', e => {
  e.preventDefault();
  $('#view').dispatchEvent(new WheelEvent('wheel', e));
}, { passive: false });
/** Once a frame, after the picture. */
export function movePull() {
  const now = pages.find(p => p.where()),
    at = now?.where();
  if (line.hidden !== !at) line.hidden = !at;
  if (now !== page) line.ariaLabel = (page = now ?? null)?.name ?? '';
  if (!at) return;
  const h = scene.last.px.h / scene.last.px.ratio,
    foot = $('#tour').getBoundingClientRect(),
    top = Math.max(at.top, narrow() ? 96 : 64),
    low = Math.min(at.bottom, foot.height ? foot.top : h),
    part = Math.round(clamp(100 - ((at.x - at.left) / (at.right - at.left)) * 100, 0, 100));
  line.style.transform = `translate(${at.x.toFixed(1)}px, ${top.toFixed(1)}px)`;
  line.style.height = `${Math.max(60, low - top).toFixed(1)}px`;
  line.style.opacity = at.fade.toFixed(2);
  line.ariaValueNow = part;
  line.ariaValueText = page.says(part);
}
