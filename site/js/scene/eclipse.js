// Drawn over the picture during an eclipse: the strip of ground that the Moon's shadow crosses, or the Earth's shadow among the stars.
import { C, SUN_R, bodyTurn, compass, earth, moon } from '../astro.js';
import { add, apply, cross, dot, len, mul, sub, unit, smooth } from '../math.js';
import { lineBatch } from './frame.js';

/** The way to the middle of Earth's shadow, as far off as the Moon is. It was cast a little over a second before. */
function shadowAt(ms) {
  const home = earth(ms),
    far = len(sub(moon(ms), home)),
    then = earth(ms - (far / C) * 1000);
  return unit(sub(mul(then, 1 + far / len(then)), home));
}

export function eclipseLayer(studio) {
  const { draw } = studio;
  let known = null; // the strip as last asked for, as directions from the middle of the Earth
  function stripOf(e) {
    if (known?.e === e) return known;
    const track = e.track(),
      ways = line => line.map(p => compass(p.lat, p.lon).up);
    known = { e, track, middle: track && ways(track.line), edges: track ? track.edges().map(ways) : [] };
    return known;
  }
  return {
    /** The way from the middle of the Earth to the middle of the shadow, or to where it is deepest if the full shadow misses us. */
    under(e, ms) {
      const { lat, lon } = e.track()?.at(ms) ?? e.deepest;
      return apply(bodyTurn('earth', ms), compass(lat, lon).up);
    },
    /** `at` and `radius` are the Earth's, in drawing units. */
    drawOnEarth(f, { at, radius }, e, fade) {
      const { track, middle, edges } = stripOf(e);
      if (!track || fade <= 0) return;
      const lines = lineBatch(f.px.ratio),
        turn = bodyTurn('earth', f.ms),
        lift = 1.0006,
        /** Only what is on our side of the Earth. */
        onTop = way => {
          const v = apply(turn, way),
            p = add(at, mul(v, radius * lift));
          return dot(p, v) < 0 ? p : null;
        };
      for (const edge of edges) lines.path(edge.map(onTop), [1, 1, 1, 0.42 * fade]);
      lines.path(middle.map(onTop), [1, 1, 1, 0.16 * fade]);
      draw.drawLines(f, lines.list);
      if (f.ms < track.start || f.ms > track.end) return;
      const here = onTop(compass(...Object.values(track.at(f.ms)).slice(0, 2)).up),
        on = here && f.screen(here);
      if (on) f.label({ id: 'shadow', x: on.x, y: on.y + 14, text: 'The Moon’s shadow', kind: 'mark', rank: 26, fade });
    },
    /** The Earth's shadow as wide as it is where the Moon passes. It can't be seen until the Moon is in it, so draw its outline. */
    drawInSky(f, e, fade) {
      const home = earth(f.ms),
        far = len(sub(moon(f.ms), home)),
        way = shadowAt(f.ms),
        right = unit(cross(way, [0, 0, 1])),
        up = cross(right, way),
        soft = SUN_R / len(home),
        lines = lineBatch(f.px.ratio);
      for (const [r, dim] of [
        [6459 * (1 + far / len(home)) - far * soft, 0.5],
        [6459 * (1 - far / len(home)) + far * soft, 0.22],
      ]) {
        const wide = r / far,
          ring = Array.from({ length: 181 }, (_, i) => {
            const a = (i / 180) * 2 * Math.PI;
            return unit(add(way, add(mul(right, wide * Math.cos(a)), mul(up, wide * Math.sin(a)))));
          });
        lines.path(ring, [0.86, 0.9, 1, dim * fade]);
        if (dim < 0.4) continue;
        // Its name goes inside, on the side that the Moon does not cross.
        const over = dot(unit(sub(moon(e.peak), earth(e.peak))), up) > dot(shadowAt(e.peak), up) ? -1 : 1,
          on = f.screen(unit(add(way, mul(up, wide * 0.72 * over))));
        if (on) f.label({ id: 'earthshadow', x: on.x, y: on.y - 10, text: 'Earth’s shadow', kind: 'world', rank: 16, fade: fade * smooth(24, 9, f.fov) });
      }
      draw.drawLines(f, lines.list);
    },
  };
}
