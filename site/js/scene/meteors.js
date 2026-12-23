// Shooting stars, for someone looking up from the ground. Each flies on its own, at its true speed, side by side with the others of its shower.
import { brightnesses, flight } from '../meteors.js';
import { RAD, clamp, dot, lerp, mix, smooth, unit } from '../math.js';
import { lineBatch } from './frame.js';

/** How much of the sky one person takes in, in steradians: everything within 52 degrees of where they look. */
const TAKES_IN = 2.46;
/** While the clock races through a storm there would be more than anyone could draw, so this many a second for one person is the most. */
const MOST = 26;
/** Beyond the edge of the picture there are some more, which fly into it. */
const ROOM = 1.3;
/** The slow ones glow yellow, and the fast ones white and blue, with green where they begin. */
const SLOW = [1, 0.84, 0.6],
  FAST = [0.86, 0.94, 1],
  GREEN = [0.5, 1, 0.72],
  TRACE = [0.7, 0.82, 1];
const PIECES = 7;

export function meteorLayer({ draw }) {
  let all = [],
    last = 0,
    spread = null,
    still = null;
  const layer = {
    /**
     * The shower being watched: { from, speed, faint, perHour(ms), limit(ms), stay }, where `perHour` is how many one person sees, `limit` the
     * faintest stars they can make out, and `stay` for how many seconds a thin line is left where each one flew.
     */
    shower: null,
    /** What falls on an ordinary night, in the same way. Those without a `from` come from anywhere. */
    ordinary: [],
    clear() {
      all = [];
      still = null;
    },
    /** Is anything flying, or about to? */
    get busy() {
      return !!layer.shower?.brief || all.some(m => m.age < 2);
    },
    draw(f, here, rate) {
      const dt = clamp(f.seconds - last, 0, 0.1),
        { shower } = layer;
      last = f.seconds;
      const night = f.ground * (1 - smooth(0.35, 0.8, f.daylight));
      if (night > 0.9) {
        if (!f.calm) for (const s of shower ? [shower] : layer.ordinary) launch(f, here, s, Math.min((s.perHour(f.ms) / 3600) * rate, MOST) * dt, dt);
        else if (shower) hour(f, here, shower);
      }
      if (!shower && !all.length) return;
      const lines = lineBatch(f.px.ratio),
        heads = [];
      all = all.filter(m => {
        m.age += dt;
        if (rate > 1 || m.of.stay < 9) m.rest += dt; // in real time there are so few that their lines may stay
        return m.rest < m.of.stay;
      });
      for (const m of all) trace(lines, m, night);
      for (const m of all) if (m.age < m.seconds + m.glow * 3) fly(lines, heads, m, night);
      draw.drawLines(f, lines.list);
      if (heads.length)
        draw.drawMoving(f.view, heads.slice(0, 16).flat(), { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.8, 1.3), uZoom: 0, uFade: night * f.exposure, uTwinkle: 0, uBall: f.hide });
      const on = shower && dot(shower.from, here.up) > 0.02 && f.screen(shower.from);
      if (on) f.label({ id: 'radiant', ...on, text: 'They come from here', kind: 'aim', rank: 17, fade: night });
    },
  };

  /** Light up as many as there should be, somewhere in the picture. Fewer near its edges, which show less of the sky than they seem to. */
  function launch(f, here, shower, perPerson, dt) {
    const tall = 2 * Math.tan((f.fov * RAD) / 2) * ROOM,
      wide = tall * f.aspect;
    for (let left = (perPerson * tall * wide) / TAKES_IN; left > 0; left--) {
      if (Math.random() > left) return;
      const dir = f.ray(((Math.random() - 0.5) * ROOM + 0.5) * (f.px.w / f.px.ratio), ((Math.random() - 0.5) * ROOM + 0.5) * (f.px.h / f.px.ratio));
      if (Math.random() < dot(dir, f.fwd) ** 3 && dot(dir, here.up) > 0.05) all.push(meteor(f, here, shower, dir, Math.random() * dt));
    }
  }
  /** For those who asked for less motion: the lines that an hour of them would leave behind. */
  function hour(f, here, shower) {
    if (still === shower) return;
    all = [];
    launch(f, here, shower, Math.min(300, shower.perHour(f.ms)), 0);
    for (const m of all) m.age = 60;
    still = shower;
  }
  function meteor(f, here, shower, dir, age) {
    const limit = Math.round(shower.limit(f.ms) * 4) / 4,
      { from, speed } = shower.from ? shower : stray(here);
    if (spread?.of !== shower || spread.limit !== limit) spread = { of: shower, limit, pick: brightnesses(shower.faint, limit) };
    const mag = spread.pick(Math.random()),
      bright = smooth(4, -3, mag),
      { start, end, seconds } = flight(dir, { from, speed }, here.up, bright),
      fast = smooth(22, 66, speed);
    return {
      of: shower,
      start,
      end,
      seconds,
      age,
      rest: 0,
      strong: clamp(10 ** (-0.17 * (mag - 1.2)), 0.2, 1),
      wide: clamp(2.2 - 0.42 * mag, 1, 4.4),
      mag,
      color: mix(SLOW, FAST, fast),
      fast,
      glow: 0.12 + bright * lerp(0.15, 0.9, fast), // seconds for which the air behind it goes on glowing
      flare: Math.random() < 0.3 ? 0.55 + Math.random() * 0.35 : 0.72,
    };
  }
  /** One that belongs to no shower. */
  const stray = here => ({ from: here.toward(Math.random() * 360, 90 * Math.random() ** 0.7), speed: lerp(20, 66, Math.random()) });
  /** How bright it is along its way: it swells, flares up near the end, and is gone. */
  const burning = (m, u) => smooth(0, 0.3, u) * (1 - smooth(0.86, 1, u)) * (0.55 + 0.45 * Math.exp(-(((u - m.flare) / 0.13) ** 2)));
  const at = (m, u) => unit(mix(m.start, m.end, u));

  function fly(lines, heads, m, night) {
    const now = m.age / m.seconds,
      head = Math.min(1, now),
      steps = Array.from({ length: PIECES + 1 }, (_, i) => (i / PIECES) * head);
    for (let i = 0; i < PIECES; i++) {
      const u = (steps[i] + steps[i + 1]) / 2,
        since = (now - u) * m.seconds, // since it was here
        left = m.strong * burning(m, u) * Math.exp(-since / m.glow) * night;
      if (left < 0.01) continue;
      const tint = mix(m.color, GREEN, 0.5 * m.fast * (1 - smooth(0.2, 0.6, u)));
      lines.add(at(m, steps[i]), at(m, steps[i + 1]), [...tint, left], { width: m.wide * (0.55 + 0.45 * Math.exp(-since / 0.09)) });
    }
    if (now < 1 && m.mag < 3.5) heads.push([...at(m, now), ...mix(m.color, [1, 1, 1], 0.5), m.mag - 2.5 * Math.log10(Math.max(0.02, burning(m, now)))]);
  }
  /** The thin line that stays, to show that they all come from one spot. In the real sky there is none, except on a photograph of a whole night. */
  function trace(lines, m, night) {
    const { stay } = m.of,
      fade = (1 - smooth(stay * 0.6, stay, m.rest)) * lerp(0.2, 0.62, m.strong) * night,
      there = Math.min(1, m.age / m.seconds);
    for (let i = 0; i < PIECES; i++) {
      const [a, b] = [i, i + 1].map(n => Math.min(there, n / PIECES)),
        u = (i + 0.5) / PIECES;
      if (b > a) lines.add(at(m, a), at(m, b), [...mix(TRACE, GREEN, 0.6 * m.fast * (1 - smooth(0.2, 0.6, u))), fade * burning(m, u)], { width: Math.min(2.2, 0.8 + m.wide * 0.35) });
    }
  }
  return layer;
}
