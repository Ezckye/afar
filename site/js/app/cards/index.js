// Keeps the card and the big sentence up to date.
import { state, scene, onChange, $ } from '../state.js';
import { time, clock, HOUR, MIN } from '../time.js';
import { fromSky } from '../../math.js';
import { C } from '../../astro.js';
import { count, lasting, num, stop, compassWord } from '../../words.js';
import { auroraTonight, darkHours, wanderers } from '../tonight.js';
import { webbAt, spotOf, subjectOf } from '../webb.js';
import * as views from './views.js';
import * as things from './things.js';

const inside = $('#card .inside'),
  grip = $('#card .grip'),
  says = $('#says');
let shown = '',
  shownAt = 0;

function refresh(fresh) {
  if (!scene || !state.place) return;
  const kind = state.pick && Object.keys(state.pick)[0],
    [title, html] = (things[kind] ?? views[state.view])(state.pick ?? {});
  shownAt = performance.now();
  grip.textContent = title;
  speak();
  if (html === shown) return;
  const active = inside.contains(document.activeElement) ? document.activeElement : null;
  if (active?.matches('input:not([type=checkbox], [type=radio])') && !fresh) return; // never pull the page out from under someone typing
  const { scrollTop } = inside,
    focus = active && [...active.attributes].find(a => a.name.startsWith('data-'));
  inside.innerHTML = shown = html;
  inside.scrollTop = fresh ? 0 : scrollTop;
  if (focus) $(`[${focus.name}="${CSS.escape(focus.value)}"]`, inside)?.focus({ preventScroll: true });
}
onChange(refresh);
/** The controls changed something the card shows. Rebuild it even if its words are the same. */
export const forget = () => {
  shown = '';
};
/** Numbers in the card go stale. Look again now and then, sooner when time is racing. */
export function keepFresh(now) {
  const quick = state.pick?.sat !== undefined || state.pick?.hello || time.rate > 1;
  if (now - shownAt > (quick ? 700 : 5000)) refresh(false);
}

const NICKNAME = { 'Space station': 'The space station', Tiangong: 'China’s space station' };
const SAY = {
  overhead() {
    if (state.pick) return '';
    const next = state.passes?.[0],
      aurora = auroraTonight();
    if (next && next.start.ms - Date.now() < 20 * HOUR)
      return stop(`${NICKNAME[next.name] ?? next.name} crosses your sky ${clock.soon(next.start.ms)}`);
    if (aurora?.chance > 1) return `You might see the aurora from ${state.place.name} tonight.`;
    return scene.satellites.above
      ? `${num(scene.satellites.above)} satellites are above ${state.place.name} right now.`
      : '';
  },
  ground() {
    if (state.pick) return '';
    const { pass } = state;
    if (pass) return `Look ${compassWord(pass.start.az)} at ${stop(clock.time(pass.start.ms))}`;
    const night = darkHours(),
      up = wanderers(night)
        .filter(w => time.ms > w.first - 15 * MIN && time.ms < w.last + 15 * MIN)
        .map(w => w.name.replace('The Moon', 'the Moon'));
    if (!up.length) return `The sky over ${state.place.name}.`;
    const list = up.length === 1 ? up[0] : `${up.slice(0, -1).join(', ')} and ${up.at(-1)}`;
    return `${list[0].toUpperCase()}${list.slice(1)} ${up.length === 1 ? 'is' : 'are'} up.`;
  },
  out() {
    const { pick, replay } = state,
      storm = views.coming(time.ms)[0];
    if (pick?.craft) {
      const c = scene.signals.fleet.byKey.get(pick.craft),
        km = scene.signals.distance(c, time.ms);
      return km > 60 * C ? `Light takes ${lasting(km / C)} to reach ${c.name}.` : '';
    }
    if (pick?.hello || pick?.world) return '';
    if (replay)
      return time.ms < replay.hit
        ? 'May 2024. Eruption after eruption leaves the Sun.'
        : 'They hit together. Auroras are seen as far south as Florida and northern India.';
    if (storm)
      return `A storm left the Sun ${clock.day(storm.start)}. It ${storm.glancing ? 'may brush past' : 'should reach'} Earth ${clock.part(storm.arrives, Date.now())}.`;
    const n = views.talking().length;
    return n
      ? `The Sun is quiet. ${count(n, 'spacecraft', 'spacecraft')} ${n === 1 ? 'is' : 'are'} talking to Earth.`
      : 'The Sun is quiet.';
  },
  sky() {
    if (state.pick) return '';
    const visit = webbAt(time.ms);
    if (!visit) return 'Zoom in anywhere.';
    return `Webb is ${visit.turning ? 'between targets' : `looking at ${subjectOf(visit).split(',')[0]}`}. Zoom in anywhere.`;
  },
};
function speak() {
  const visit = webbAt(time.ms),
    spot = visit && spotOf(visit);
  scene.sky.aim = spot
    ? { dir: fromSky(spot.ra, spot.dec), text: visit.turning ? 'Webb was here' : 'Webb is looking here' }
    : null;
  const text = SAY[state.view]();
  if (says.dataset.text === text) return;
  says.dataset.text = text;
  says.classList.add('changing');
  setTimeout(() => {
    says.textContent = text;
    says.dataset.size = text.length > 66 ? 'small' : text.length > 46 ? 'medium' : 'large';
    says.classList.remove('changing');
  }, 280);
}
