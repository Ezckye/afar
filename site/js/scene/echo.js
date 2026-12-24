// A voice on its way through space: a row of bars along the line to whoever was called, each as high as that moment was loud. The first ones are the
// first word. Near home they stand where the sound really is, and one second of it is as long as light goes in that time. Farther out it would be
// too small to see, so it is drawn larger there.
import { BODIES, EARTH_R, earthTurn, ground } from '../astro.js';
import { add, apply, clamp, cross, dot, len, mix, mul, smooth, sub, unit } from '../math.js';
import { STEPS, fewer, onTheWay } from '../echo.js';
import { DASHED, lineBatch } from './frame.js';
import { shownRadius } from './worlds.js';

const THERE = [0.62, 0.89, 1],
  HOME = [1, 0.84, 0.5],
  LINE = [0.8, 0.88, 1];
/** Whom we call close enough to see a voice in its real length. */
const NEARBY = new Set(['moon', 'webb']);
const BARS = 34, // of one that is drawn larger
  APART = 3, // pixels from one of them to the next
  AT_ONCE = 4; // so many steps are one of them while somebody speaks
/** Several steps as one, as loud as the loudest of them. Which ones belong together stays the same while somebody still speaks. */
const together = (loud, n) => (n === 1 ? loud : Array.from({ length: Math.ceil(loud.length / n) }, (_, i) => Math.max(...loud.slice(i * n, (i + 1) * n))));

export function echoLayer({ draw }) {
  let last = 0,
    open = 0;
  const layer = {
    /** The call that the page is about: { to, from, home, out, back }, or null. */
    call: null,
    /** What has been said: { to, from, home, at, out, back, loud }, with `at` when it began to leave. */
    voices: [],
    /** Whether a spot of light shows how fast it goes, while nobody speaks. */
    pulse: true,
    /** Whether somebody speaks or listens at this moment. */
    live: false,
    /** Whether something moves, so that the picture has to be drawn again and again. */
    get busy() {
      return layer.live || (!!layer.call && NEARBY.has(layer.call.to));
    },

    /** `f.calls`: how far this page is open, from 0 to 1. */
    prepare(f) {
      const dt = clamp(f.seconds - last, 0, 0.1),
        goal = +!!layer.call;
      last = f.seconds;
      open = f.calm ? goal : goal ? Math.min(1, open + dt / 1.2) : Math.max(0, open - dt / 1.2);
      f.calls = smooth(0, 1, open);
    },

    draw(f, { where }) {
      const { call } = layer,
        voices = layer.voices.filter(v => f.ms >= v.at && f.ms < v.at + (v.out + v.back) * 1000 + v.loud.length * 10);
      if (f.space < 0.05 || (!call && !voices.length)) return;
      const lines = lineBatch(f.px.ratio),
        turn = earthTurn(f.ms),
        middle = where('earth', f.ms, f.k),
        globe = shownRadius(f, 'earth', len(sub(middle, f.eye))),
        /** Where an antenna stands on the Earth as it is drawn. */
        foot = site => f.rel(add(middle, mul(apply(turn, ground(site.lat, site.lon)), globe / EARTH_R))),
        shine = f.space;

      /** The line from home to whom we call, on this picture. */
      function wayOf({ to, from, home }) {
        const at = where(to, f.ms, f.k);
        if (!at) return null;
        const a = foot(from),
          centre = f.rel(at),
          near = BODIES[to] ? shownRadius(f, to, len(sub(at, f.eye))) * f.scale : 0,
          b = add(centre, mul(unit(sub(a, centre)), near)),
          along = unit(sub(b, a)),
          upward = add(f.up, mul(f.right, 0.35)),
          /** Across the line at a point of it, on the picture: up for what goes out. */
          across = p => {
            const n = unit(cross(along, p));
            return dot(n, upward) < 0 ? mul(n, -1) : n;
          },
          on = [a, b].map(p => f.screen(p)),
          long = on[0] && on[1] ? Math.hypot(on[0].x - on[1].x, on[0].y - on[1].y) : f.px.h / f.px.ratio;
        return { a, b, back: home === from ? a : foot(home), along, across, long, near, centre };
      }
      /** One bar of a voice: so high, so many pixels off the line. */
      function bar(way, base, loud, homeward, width, fade) {
        const d = len(base),
          n = mul(way.across(base), homeward ? -1 : 1),
          tall = f.radiusFor(2 + 62 * loud ** 1.25 * (homeward ? 0.72 : 1), d),
          low = f.radiusFor(4, d);
        lines.add(add(base, mul(n, low)), add(base, mul(n, low + tall)), [...(homeward ? HOME : THERE), (0.25 + 0.75 * smooth(0, 0.3, loud)) * fade], { width });
      }

      /** In its real length. */
      function asLong(v, way) {
        const since = (f.ms - v.at) / 1000,
          pitch = way.long / (v.out * STEPS), // pixels from one step to the next
          every = Math.max(1, Math.ceil(3.6 / pitch)),
          width = clamp(pitch * every * 0.42, 1.2, 2.6),
          list = onTheWay(together(v.loud, every), since / every, { out: v.out / every, back: v.back / every });
        for (const p of list) if (p.loud > 0.02) bar(way, p.way === 'out' ? mix(way.a, way.b, p.at) : mix(way.back, way.b, p.at), p.loud, p.way === 'back', width, shine);
        ripple(v, way, since);
      }
      /** The Moon throws it back to all sides. Only a very small part of that comes home. */
      function ripple(v, way, since) {
        if (!way.near) return;
        const [x, y] = [mul(way.along, -1), way.across(way.b)],
          whole = len(sub(way.b, way.a));
        for (let i = 0; i < v.loud.length; i += 9) {
          const age = since - v.out - i / STEPS,
            loud = Math.max(...v.loud.slice(i, i + 9));
          if (age <= 0 || age > v.back || loud < 0.12) continue;
          const r = (age / v.back) * whole,
            pale = 0.42 * loud * (1 - age / v.back) ** 1.6 * shine,
            arc = Array.from({ length: 33 }, (_, j) => {
              const turned = (j / 16 - 1) * 1.15;
              return add(way.centre, add(mul(x, Math.cos(turned) * (r + way.near)), mul(y, Math.sin(turned) * (r + way.near))));
            });
          lines.path(arc, s => [...HOME, pale * Math.sin(Math.PI * clamp(s, 0.02, 0.98)) ** 1.5], { width: 1.3 });
        }
      }
      /** Larger than it is, around the place where it is. */
      function asMark(v, way, mine) {
        const since = (f.ms - v.at) / 1000,
          homeward = since > v.out,
          s = homeward ? Math.min(1, (since - v.out) / v.back) : since / v.out,
          heard = clamp(((since - v.out - v.back) * STEPS) / v.loud.length), // what is home already is not on its way any more
          [from, to] = homeward ? [way.b, way.back] : [way.a, way.b],
          there = mix(from, to, s),
          step = mul(unit(sub(to, from)), f.radiusFor(APART, len(there))),
          at = add(there, mul(step, (0.5 - s) * BARS)), // it begins right in front of one of them, and ends right in front of the other
          loud = v.sound ? (v.few ??= fewer(v.loud, BARS)) : together(v.loud, AT_ONCE).slice(-BARS), // the last second, for whoever is still speaking
          aside = mul(way.across(at), homeward ? 1 : -1), // the side without bars
          [on, off] = [at, add(at, mul(aside, f.radiusFor(30, len(at))))].map(p => f.screen(p));
        // The first word goes ahead, on the way there as on the way back.
        loud.forEach((l, i) => l > 0.02 && i >= heard * BARS && bar(way, add(at, mul(step, loud.length - i - 0.5 - BARS / 2)), l, homeward, 1.7, (mine ? 1 : 0.75) * shine));
        if (!on || !off || heard) return;
        const far = Math.hypot(off.x - on.x, off.y - on.y) || 1,
          [x, y] = [(off.x - on.x) / far, (off.y - on.y) / far],
          clear = 12 + 36 * Math.abs(x) + 9 * Math.abs(y);
        f.label({ id: `voice${v.at}`, x: on.x + x * clear, y: on.y + y * clear - 10, text: homeward ? 'Your echo' : v.knock ? 'Your “HI”' : 'Your voice', kind: 'echo', rank: mine ? 24 : 9, fade: shine, act: { echo: v.to } });
      }

      const main = call && wayOf(call);
      if (main) {
        lines.add(main.a, main.b, [...LINE, 0.34 * shine], { width: 1.2, kind: DASHED, to: main.long / 9 });
        if (NEARBY.has(call.to) && layer.pulse && !f.calm && !voices.some(v => v.to === call.to)) {
          // As fast as light, there and back, with a pause at home.
          const t = f.seconds % (call.out + call.back + 0.7),
            homeward = t > call.out,
            at = homeward ? 1 - (t - call.out) / call.back : t / call.out,
            tail = clamp(at + (homeward ? 0.07 : -0.07));
          if (at > 0) lines.path([0, 0.25, 0.5, 0.75, 1].map(s => mix(main.a, main.b, tail + (at - tail) * s)), s => [...(homeward ? HOME : THERE), s * s * 1.4 * shine], { width: 3.4 });
        }
      }
      for (const v of voices) {
        const mine = call?.to === v.to,
          way = wayOf(v);
        if (!way) continue;
        if (NEARBY.has(v.to)) {
          if (mine) asLong(v, way);
        } else if (way.long > 40) asMark(v, way, mine);
      }
      draw.drawLines(f, lines.list);
      if (main) {
        const on = f.screen(main.a),
          { from } = call;
        if (on) f.label({ id: 'caller', ...on, text: from.name, kind: from.city ? 'here' : 'site', rank: 21, fade: shine });
      }
    },
  };
  return layer;
}
