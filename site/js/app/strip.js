// What is drawn on the strip of time along the bottom: passes and darkness, storms and their strength, or Webb's plans.
import { state, scene, onChange } from './state.js';
import { clock, HOUR, DAY } from './time.js';
import { nightBands } from './tonight.js';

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
  const { view, place, passes, replay, live, data } = state,
    key = [
      view,
      place.name,
      passes?.length,
      !!replay,
      live.kp?.length,
      scene.weather.storms.length,
      !!data.telescopes,
      Math.floor(Date.now() / 6e5),
    ].join();
  if (key === drawn) return;
  drawn = key;
  strip.set({ clock, ...SHOW[view](Date.now()) });
}
export const redraw = () => {
  drawn = '';
  update();
};
