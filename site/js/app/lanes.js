// The words over the picture in which everybody jumps side by side: the name of each world under their feet, how high they are above their head, and how
// high a few things are that one knows.
import { state, scene, $ } from './state.js';
import { known } from './know.js';
import { shortly } from './jump.js';
import { highOf } from './cards/jump.js';
import { clamp, smooth } from '../math.js';

const box = $('#lanes');
/** From the feet to the top of the head, in meters, and how small somebody is, in pixels, when a ring has to show where they are. */
const TALL = 1.72,
  SMALL = [16, 7];
let built = null,
  lanes = [],
  marks = [];

function build(j) {
  const { MARKS } = known.about.jump;
  built = j;
  box.innerHTML = `${MARKS.map(([m, name]) => `<p><em>${name}, ${Math.floor(m)} m</em></p>`).join('')}${j.lanes
    .map(l => `<button data-do="jump:${l.key}"><b></b><i></i><span>${l.w.name}<small></small></span></button>`)
    .join('')}`;
  marks = [...box.querySelectorAll('p')].map((line, i) => ({ line, name: line.firstElementChild, high: MARKS[i][0], ends: 0 }));
  lanes = [...box.querySelectorAll('button')].map(lane => ({ lane, high: lane.children[0], ring: lane.children[1], time: lane.querySelector('small') }));
}
const write = (what, text) => {
  if (what.textContent !== text) what.textContent = text;
};
/** Once a frame, after the picture. */
export function moveLanes() {
  const j = state.jump,
    { leaps } = scene,
    { placed } = leaps,
    on = j?.all && known.about && leaps.on > 0 && placed.length === j.lanes.length && placed[0];
  if (!on) {
    if (!box.hidden) box.hidden = true;
    return;
  }
  if (built !== j) build(j);
  const { foot, scale } = placed[0],
    head = scene.last.px.h / scene.last.px.ratio * (1 - leaps.head),
    moving = j.s > 0;
  box.hidden = false;
  box.style.opacity = leaps.on;
  box.style.setProperty('--foot-at', `${foot.toFixed(1)}px`);
  box.style.setProperty('--right', `${(scene.cover.right * 100).toFixed(2)}%`);
  const tops = j.lanes.map(l => Math.max(head - 6, foot - (l.best + TALL) * scale - 30));
  for (const m of marks) {
    const up = m.high * scale,
      at = foot - up;
    m.ends ||= m.name.offsetLeft + m.name.offsetWidth;
    m.line.style.transform = `translateY(${at.toFixed(1)}px)`;
    m.line.style.opacity = moving ? (smooth(40, 90, up) * (1 - smooth(foot - head - 26, foot - head - 4, up))).toFixed(2) : 0;
    // Its name makes room for the numbers of those who jump.
    m.name.style.opacity = Math.min(1, ...tops.map((top, i) => (placed[i].left < m.ends ? smooth(17, 26, Math.abs(top + 3 - at)) : 1))).toFixed(2);
  }
  j.lanes.forEach((l, i) => {
    const { lane, high, ring, time } = lanes[i],
      { left, wide } = placed[i],
      tall = TALL * scale;
    lane.style.left = `${left.toFixed(1)}px`;
    lane.style.width = `${wide.toFixed(1)}px`;
    high.style.transform = `translateY(${tops[i].toFixed(1)}px)`; // it goes up with the head, and stays at the highest point
    ring.style.transform = `translateY(${(foot - (l.up + 0.9) * scale).toFixed(1)}px)`;
    ring.style.opacity = moving && !l.down ? clamp((SMALL[0] - tall) / (SMALL[0] - SMALL[1]) * smooth(0, 14, foot - (l.up + 0.9) * scale - head + 6)).toFixed(2) : 0;
    write(high, moving && l.best > 0.005 ? highOf(l.best) : '');
    write(time, l.down ? shortly(l.flight.seconds) : l.flight.high === Infinity && j.over ? 'never back' : '');
  });
}
