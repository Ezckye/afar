// What is drawn on the strip of time along the bottom: passes and darkness, storms and their strength, Webb's plans, or a race of earthquake waves.
import { state, scene, onChange } from './state.js';
import { clock, HOUR, DAY } from './time.js';
import { clamp } from '../math.js';
import { tint } from '../scene/signs.js';
import { nightBands } from './tonight.js';
import { noticed } from '../quakes.js';
import { known } from './know.js';
import { showLasts } from './restless.js';
import { age, nearness } from './among.js';
import { starsOf } from './born.js';
import { YEAR } from '../born.js';

let strip = null,
  drawn = '';
const NIGHT = 'rgb(255 255 255 / .2)',
  RED = '#ff5a45',
  AMBER = '#ffb52e',
  BLUE = '#7db8ff',
  FAINT = 'rgb(255 255 255 / .28)',
  PLAIN = 'rgb(255 255 255 / .6)';
const WEBB = { Calibration: FAINT, Galaxy: BLUE, 'Solar System': RED };

const SHOW = {
  /** How strong the storm was, from its first day to its last, and one mark for each photograph. */
  days() {
    const { c, days } = state.days;
    return {
      fixed: [days[0].ms - DAY / 2, days.at(-1).ms + DAY / 2],
      ticks: days.map(d => [d.ms, clock.short(d.ms)]),
      bars: c.path.slice(1).map(([to, , , knots], i) => ({ from: c.path[i][0], to, v: clamp(knots / 165, 0.08, 1), color: `rgb(${tint(knots).map(v => Math.round(v * 255))})` })),
    };
  },
  /** Three bars, one for each kind of wave: as long as it takes to get to where the visitor is. */
  shake() {
    const { q, cut } = state.shake,
      { p, s, slow } = noticed(q, state.place),
      bar = (seconds, color, h) => (seconds ? [{ from: q.ms, to: q.ms + seconds * 1000, color, h }] : []);
    return { fixed: [q.ms, q.ms + showLasts(cut) * 1000], since: q.ms, bands: [...bar(p, '#8cc7ff', 18), ...bar(s, '#ffa929', 12), ...bar(slow, '#ff4d21', 6)] };
  },
  eclipse() {
    const { e, stand, seen } = state.eclipse,
      [part, whole] =
        e.kind === 'moon'
          ? [e.part, e.whole]
          : stand
            ? [[seen.start, seen.end], seen.whole && [seen.whole.start, seen.whole.end]]
            : [e.span(), e.track() && [e.track().start, e.track().end]],
      [from, to] = stand ? part : e.span(),
      room = (to - from) * 0.05;
    return {
      fixed: [from - room, to + room],
      bands: [
        { from: part[0], to: part[1], color: NIGHT, h: 7 },
        ...(whole ? [{ from: whole[0], to: whole[1], color: e.kind === 'moon' ? RED : AMBER, h: 14 }] : []),
      ],
    };
  },
  overhead(now) {
    const passes = (state.passes ?? []).map(p => ({ t: p.top.ms, color: AMBER, shape: 'arc' }));
    return {
      span: [-6 * HOUR, 18 * HOUR],
      marks: passes,
      bands: nightBands(now - 6 * HOUR, now + 18 * HOUR).map(b => ({ ...b, color: NIGHT, h: 7 })),
    };
  },
  ground: now => SHOW.overhead(now),
  out(now) {
    const { replay } = state,
      color = k => (k.kp >= 5 ? RED : k.ahead ? FAINT : PLAIN);
    return {
      span: replay ? [replay.from - now, replay.to - now] : [-7 * DAY, 4 * DAY],
      bars: (state.live.kp ?? []).map(k => ({ from: k.t, to: k.t + 3 * HOUR, v: k.kp / 9, color: color(k) })),
      marks: scene.weather.storms
        .filter(s => s.earth)
        .map((s, i) => ({ t: s.start, to: s.arrives, color: RED, up: 15 + (i % 3) * 8 })),
    };
  },
  /** Years instead of days: how near the nearest star is, from long ago to long from now. */
  stars: () => ({
    fixed: [-1e5, 1e5],
    clock: { full: age },
    ticks: [-1e5, -75e3, -5e4, -25e3, 0, 25e3, 5e4, 75e3, 1e5].map(y => [y, age(y).replace(/^In (.+) years$/, '+$1').replace(/^(.+) years ago$/, '−$1').replace('Now', 'now')]),
    bars: nearness().map(b => ({ ...b, color: FAINT })),
  }),
  /** From someone's birthday until now, with a stick for each star that the light of that day has passed. */
  light() {
    const { born } = state,
      { ms, whole, own } = born,
      found = starsOf(born),
      { stars } = scene.sky,
      step = [1 / 52, 1 / 12, 0.25, 1, 2, 5, 10, 20, 25, 50].find(s => whole / s <= 8),
      year = by => String(new Date(ms + by * YEAR).getUTCFullYear()),
      name = by => (own ? (by < 1 ? `${Math.round(by * (step < 1 / 12 ? 52 : 12))} ${step < 1 / 12 ? 'wk' : 'mo'}` : `${Math.round(by)}`) : year(by)),
      stick = (s, color) => ({ from: ms + s.ly * YEAR, to: ms + s.ly * YEAR, v: clamp((7 - s.mag) / 8, 0.12, 1), color });
    return {
      fixed: [ms, ms + whole * YEAR],
      clock: { full: at => clock.month(at) },
      ticks: [[ms, own ? 'Born' : year(0)], ...Array.from({ length: Math.floor(whole / step) }, (_, n) => [ms + (n + 1) * step * YEAR, name((n + 1) * step)])],
      bars: found ? [...stars.filter(s => s.ly && s.ly <= whole && s.mag <= 6.5).map(s => stick(s, FAINT)), ...found.passed.map(i => stick(stars[i], '#fff'))] : [],
    };
  },
  /** One night, from an hour before it gets dark until an hour after. */
  night() {
    const { start, end } = state.born?.there ? state.born.dark : state.shower.dark;
    return { fixed: [start - 1.2 * HOUR, end + 1.2 * HOUR], bands: [{ from: start, to: end, color: NIGHT, h: 7 }] };
  },
  sky: () => ({
    span: [-2 * DAY, 5 * DAY],
    bands: (state.data.telescopes?.webb ?? []).map(v => ({
      from: v.start,
      to: v.end,
      gap: 1,
      h: 13,
      color: WEBB[v.category] ?? AMBER,
    })),
  }),
};
export function useStrip(s) {
  strip = s;
  onChange(update);
}
/** Redraw only when something on it could have changed. */
export function update() {
  if (!strip || !state.place) return;
  const { view, place, passes, replay, eclipse, shake, days, live, data, shower, born, pick } = state,
    special = eclipse ? 'eclipse' : shake ? 'shake' : days ? 'days' : pick?.born === 'light' ? 'light' : view === 'ground' && (born?.there || shower) ? 'night' : null,
    key = [
      view,
      place.name,
      passes?.length,
      !!replay,
      eclipse?.e.key,
      eclipse?.stand?.name,
      shake?.q.id,
      shake?.cut,
      days?.c.id,
      special,
      born?.ms,
      shower?.pick,
      live.kp?.length,
      scene.weather.storms.length,
      !!data.telescopes,
      !!known.moves,
      Math.floor(Date.now() / 6e5),
    ].join();
  if (key === drawn) return;
  drawn = key;
  strip.set({ clock, ...SHOW[special ?? view](Date.now()) });
}
export const redraw = () => {
  drawn = '';
  update();
};
