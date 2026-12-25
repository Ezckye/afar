// Names on the ground: craters and seas, the places where craft came down, and cities on Earth. The closer we are, the smaller the
// things that get one.
import { add, mul, dot, len, unit, apply, transpose, clamp, smooth, RAD } from '../math.js';
import { bodyTurn, planet } from '../astro.js';
import { LOOK } from './looks.js';
import { radiusOf } from './worlds.js';
import { lineBatch } from './frame.js';

const LEAST = 26, // how wide something has to look before it is named, in CSS pixels
  STORIED = 9, // the same for places with a story
  EDGE = 0.13; // seen more sideways than this, near the edge of the world, there is nothing to make out

/** Two moons are lumps, not balls. This is how far out their ground is, toward x, y and z of their own, in radii. */
const shapeOf = world => (LOOK[world]?.long ? [1 + LOOK[world].long, 1, 1 - LOOK[world].flat] : null);
/** The spot on the ground in a direction from the middle of a world, in radii, and straight up from there. */
function groundAt(world, up) {
  const shape = shapeOf(world);
  if (!shape) return { at: up, out: up };
  const lean = up.map((v, i) => v / shape[i] ** 2); // points straight up
  return { at: mul(up, 1 / Math.sqrt(dot(up, lean))), out: unit(lean) };
}

export function nameLayer({ draw }) {
  const worlds = new Map(); // what is on each one, widest first
  let last = null; // the ground in the last picture, for pointing at

  const layer = {
    shown: true,
    /** If set, it says which of the places have their names written. */
    only: null,
    /** The one under the mouse, which gets its name even if there is little room. */
    pointed: null,
    /** Where the visitor is. That has a name and a mark of its own. */
    home: null,
    /** Called when we are close to a world. */
    onClose() {},
    set(world, landmarks) {
      for (const m of landmarks) m.ground ??= groundAt(world, m.up);
      worlds.set(
        world,
        [...landmarks].sort((a, b) => b.size - a.size),
      );
    },
    /** Start a new picture. */
    fresh() {
      last = null;
    },
    /** Write the names on a world, as it was at `ms`. `chosen` is the landmark that is open in the card. */
    draw(f, world, ball, { fade, chosen, ms = f.ms }) {
      const real = radiusOf(world),
        turn = bodyTurn(world, ms),
        eye = apply(transpose(turn), mul(ball.at, -1 / ball.radius)), // where we are in the world's own axes, where its radius is 1
        high = len(eye) - 1,
        [w, h] = [f.px.w / f.px.ratio, f.px.h / f.px.ratio],
        whole = 2.1 * clamp(h / w, 1, 1.5), // from this height a world fills the picture, more or less
        // From far away it is a picture by itself. The names come in as we close in on it, or zoom in on it from Earth.
        near = f.sky > 0.5 ? smooth(280, 420, f.pixels(ball.radius, len(ball.at))) : smooth(whole * 1.2, whole, high);
      if (near <= 0 && chosen?.world !== world) return;
      if (high < 0.35) layer.onClose(world);
      last = { world, ball, turn, eye };
      const found = [],
        look = m => {
          const { at, out } = m.ground,
            up = dot(out, eye) - dot(out, at); // how high we are above the ground there, if it went on level
          if (up <= 0) return null; // beyond the horizon
          const far = Math.sqrt(dot(eye, eye) - 2 * dot(at, eye) + dot(at, at)),
            facing = up / far,
            p = facing > EDGE && add(ball.at, mul(apply(turn, at), ball.radius)),
            spot = p && !f.covered?.(p) && f.screen(p);
          return spot && spot.x > 0 && spot.x < w && { m, ...spot, facing, wide: 2 * f.pixels(m.size / 2 / real, far) };
        };
      if (near > 0 && layer.shown)
        for (const m of worlds.get(world) ?? []) {
          if (2 * f.pixels(m.size / 2 / real, high) < STORIED) break; // too small even right below us, and so is everything after it
          const seen = look(m),
            least = m.noted ? STORIED : LEAST;
          if (!seen || seen.wide < least || m === chosen || m === layer.pointed || (layer.only && !layer.only(m)) || (m.kind === 'city' && m.name === layer.home?.name && Math.abs(m.lat - layer.home.lat) < 0.5)) continue;
          seen.rank = m.rank + Math.min(2.4, Math.log2(seen.wide / least) * 0.7);
          found.push(seen);
        }
      found.sort((a, b) => b.rank - a.rank).length = Math.min(found.length, Math.round(clamp((w * h) / 34000, 11, 40)));
      for (const m of new Set([chosen, layer.pointed])) {
        const seen = m?.world === world && look(m);
        if (seen) found.push({ ...seen, rank: m === chosen ? 26 : 40, sure: true });
      }
      const toSun = apply(transpose(turn), unit(mul(planet(world, ms), -1)));
      for (const { m, x, y, wide, facing, rank, sure } of found) {
        const lit = world === 'earth' ? 1 : 0.45 + 0.55 * smooth(-0.1, 0.06, dot(m.ground.out, toSun)); // the night side stays quiet
        f.label({
          id: m.id,
          x,
          y: m.kind === 'feature' ? y + clamp((wide / 2) * Math.max(facing, 0.3), 3, h / 3) + 3 : m.kind === 'region' ? y - 9 : y,
          text: m.name,
          kind: m.kind,
          rank,
          on: m === chosen,
          fade: fade * (sure ? 1 : near * lit * smooth(EDGE, EDGE + 0.12, facing)),
          act: { landmark: m },
        });
      }
      if (chosen?.world === world && chosen.round) circle(f, chosen, ball, turn, eye, fade);
    },
    /** The place under a point of the picture: a city or landing site close by, or else the smallest crater around it. */
    pick(f, x, y, reach) {
      if (!last || !layer.shown) return null;
      const { world, turn, eye } = last,
        real = radiusOf(world),
        shape = shapeOf(world) ?? [1, 1, 1],
        rounded = v => v.map((x, i) => x / shape[i]), // stretches a lump into a ball
        from = rounded(eye),
        ray = unit(rounded(apply(transpose(turn), f.ray(x, y)))),
        ahead = -dot(from, ray),
        below = 1 - dot(from, from) + ahead ** 2;
      if (below < 0 || ahead < 0) return null;
      const hit = add(from, mul(ray, ahead - Math.sqrt(below))).map((x, i) => x * shape[i]),
        spot = unit(hit),
        far = len(add(hit, mul(eye, -1))),
        pixel = 1 / f.pixels(1e-3, far) / 1e3, // how much ground one covers here, in radii
        most = (f.px.h / f.px.ratio) * 0.6;
      let best = null,
        least = Infinity;
      for (const m of worlds.get(world) ?? []) {
        const marker = !m.round && m.kind !== 'region',
          wide = m.size / real / pixel;
        if (wide < (marker ? 5 : 14)) break;
        if (m.kind === 'region' || wide > most || (layer.only && !layer.only(m))) continue;
        const off = Math.acos(clamp(dot(m.up, spot), -1, 1)) / pixel;
        if (off > (marker ? reach : wide / 2)) continue;
        const score = marker ? off / 100 : wide;
        if (score < least) [best, least] = [m, score];
      }
      return best;
    },
    /** Where a landmark is on the screen now, and how wide it looks. Null if it can't be seen. */
    spotOf(f, m) {
      if (!last || last.world !== m.world || dot(m.ground.out, last.eye) <= dot(m.ground.out, m.ground.at)) return null;
      const at = add(last.ball.at, mul(apply(last.turn, m.ground.at), last.ball.radius)),
        on = f.screen(at);
      return on && { ...on, size: m.round ? f.pixels((m.size / 2 / radiusOf(m.world)) * last.ball.radius, len(at)) : 0 };
    },
  };

  /** A thin line around the crater that is open in the card. */
  function circle(f, m, ball, turn, eye, fade) {
    const wide = m.km / 2 / radiusOf(m.world),
      e = [-Math.sin(m.lon * RAD), Math.cos(m.lon * RAD), 0],
      n = [m.up[1] * e[2] - m.up[2] * e[1], m.up[2] * e[0] - m.up[0] * e[2], m.up[0] * e[1] - m.up[1] * e[0]],
      lines = lineBatch(f.px.ratio),
      points = Array.from({ length: 97 }, (_, i) => {
        const a = (i / 96) * 2 * Math.PI,
          { at, out } = groundAt(m.world, add(mul(m.up, Math.cos(wide)), mul(add(mul(e, Math.cos(a)), mul(n, Math.sin(a))), Math.sin(wide))));
        return dot(out, eye) > dot(out, at) ? add(ball.at, mul(apply(turn, at), ball.radius * 1.0004)) : null;
      });
    lines.path(points, [1, 1, 1, 0.6 * fade], { width: 1.3 });
    draw.drawLines(f, lines.list);
  }
  return layer;
}
