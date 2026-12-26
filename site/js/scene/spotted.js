// Who could have found us: the strip of the sky from which the Earth passes in front of the Sun, and the spot in it that is right opposite to the Sun and goes once around in a year. Then all of those stars from outside, where they lie in one
// thin disc, and in the end the Sun as it looks from one of them, with the Earth in front of it. The sums are in ../spotted.js, and app/spotted.js says what there is to see.
import { spots } from '../gl/spotted.js';
import { SIZES, cameBy, inFront, missing, missingAt, turnOf, yearOf } from '../spotted.js';
import { lookOf } from './among.js';
import { lineBatch } from './frame.js';
import { earth } from '../astro.js';
import { UPS } from '../camera.js';
import { LY, seenFrom } from '../stars.js';
import { num } from '../words.js';
import { add, clamp, cross, dot, len, lerp, mul, smooth, sub, unit } from '../math.js';

const AMBER = [1, 0.71, 0.18],
  LIT = [1, 0.8, 0.42],
  ON_DISC = [1, 0.95, 0.84],
  /** The light that lies in the disc: it is sunlight, and has the color of the strip. The turn of one's own first year is white. */
  GROOVE = [1, 0.77, 0.4],
  OWN = [1, 1, 1],
  /** So long the picture takes to forget it, in seconds. */
  GOES = 0.6;
/** The turns of the spiral get a year at every one of them, or every fifth, tenth and so on, so that they stand this many pixels apart. */
const APART = 58,
  STEPS = [1, 2, 5, 10, 20, 50],
  /** Of so many pieces is the line for the light of the Sun. */
  PIECES = 72;

export function spottedLayer(studio) {
  const { gl, draw, suns } = studio;
  let paint = null,
    was = null, // what there was to see last
    left = 0,
    before = 0;
  const layer = {
    /**
     * What there is to see, or null: { stars, plane, spot, half, swept, u, hurry, band, ring, trail, hit, note, disc, look }.
     *
     * `stars` are those in the strip: { key, dir, ly, mag, name, act, at, rank, mark }, with `at` for the second of the film at which the spot comes to them, and `u` is how late it is in the film. `plane` are the axes of the Earth's path, `spot`
     * the direction opposite to the Sun, `half` half its width in radians, `swept` which part of the year has gone by, `hurry` whether days rush by, so that the Moon and the planets would only flicker, `hit` how long ago the spot has come to a
     * star that is told about, in seconds, or -1, and `note` what stands below it.
     *
     * `disc` is the view from outside: { reach, grown, lines, gloss, band, stars, names, years, dims, born }, all but the first from 0 to 1, with `dims` for how much the other stars stay back, and `born` how many light-years out the light of the
     * visitor's first year is, or null. `look` is the one from a star:
     * { star, open, x, y, r, unit, by, crossing, ms, names, curve }, with `x`, `y` and `r` for where the round picture stands from the Sun's own place and how large it is, `unit` for how large half the Sun's width is in it, all of them in parts of
     * the height of the picture, and `by` for the place on the Sun that is in its middle. `curve` is where the light of the Sun is drawn as a line: { x, y, w, h, bare, fade }, or null, and `bare` leaves out what it is called.
     */
    show: null,
    prepare(f) {
      const dt = clamp(f.seconds - before, 0, 0.1);
      before = f.seconds;
      if (layer.show) [was, left] = [layer.show, 1];
      else left = Math.max(0, left - dt / GOES);
      f.spotted = left ? was : null;
      f.disc = f.spotted?.disc ? left * (1 - f.sky) : 0;
    },
    /** The strip, the spot and the stars that it has come by, for somebody on the Earth or close to the Sun. */
    drawInSky(f) {
      const { stars, plane, spot, half, swept, u, band, ring, trail, hit, note, disc } = f.spotted,
        fade = left * f.exposure * (disc ? disc.band : f.sky);
      if (fade < 0.01) return;
      paint ??= spots(gl);
      paint.strip(f, { pole: plane.z, spot, ahead: cross(plane.z, spot), half, swept, band: band * fade, ring: ring * fade, trail: trail * fade, hit, color: AMBER });
      if (disc) return;
      const points = [];
      for (const s of stars) {
        const ago = u - s.at;
        if (ago < 0 || dot(s.dir, f.fwd) < 0) continue;
        points.push(...s.dir, ...LIT, litAs(s) - 2.6 * Math.exp(-ago * 1.7) * (s.mark ? 1.25 : 1));
        const on = s.name && !f.behindHills(s.dir) && f.screen(s.dir);
        if (on) f.label({ id: 'lit' + s.key, ...on, text: s.name, kind: 'star lit', rank: s.mark && ago < 3.5 ? 18 : 7 - 0.2 * s.mag, fade: fade * smooth(0, 0.3, ago), act: s.act, sides: [' over', ' under'], room: 3 }); // clear of the strip
      }
      dots(f, points, fade);
      const on = note && ring && f.screen(spot);
      if (on) f.label({ id: 'spot', x: on.x, y: on.y + f.pixels(Math.sin(half), 1) + 7, text: note, kind: 'world', rank: 20, fade: fade * ring });
    },
    /** All of them from outside, with the light of the crossings on its way. */
    drawDisc(f) {
      const { plane, disc, stars, look } = f.spotted,
        eye = ['x', 'y', 'z'].map(k => dot(f.eye, plane[k]) / LY),
        at = mul(f.eye, 1 / LY),
        now = turnOf(earth(f.ms), plane),
        fade = f.disc * f.exposure;
      if (disc.band) layer.drawInSky(f);
      if (Math.abs(eye[2]) > 1e-4 && disc.lines + disc.gloss > 0) {
        paint ??= spots(gl);
        paint.disc(f, { axes: [plane.x, plane.y, plane.z], eye, now, reach: disc.reach, grown: disc.grown * disc.reach * 1.02, lines: disc.lines, gloss: disc.gloss, fade, born: disc.born ?? 0, color: GROOVE, own: OWN });
        if (disc.years) nameYears(f, eye, now, fade * disc.years);
      }
      if (!disc.stars) return;
      const points = [];
      for (const s of stars) {
        if (!s.ly || s.key === look?.star.key) continue;
        const to = sub(mul(s.dir, s.ly), at),
          away = len(to);
        if (dot(to, f.fwd) <= 0 || away < 0.02) continue;
        const flash = Math.exp(-cameBy(s, f.ms) * 4) * smooth(disc.grown * disc.reach * 1.02, disc.grown * disc.reach, s.ly);
        points.push(...mul(to, 1 / away), ...ON_DISC, Math.min(0.07 * s.mag - 0.6, seenFrom(s.mag, s.ly, away)) - 2.4 * flash * disc.lines);
        const on = s.name && f.screen(to);
        if (on) f.label({ id: 'lit' + s.key, ...on, text: s.name, kind: 'star lit', rank: (s.mark ? 13 : 5) - 0.2 * s.mag, fade: fade * disc.names, act: s.act });
      }
      dots(f, points, fade * disc.stars);
      if (look && look.star.i === undefined) drawHost(f, look.star, at, fade);
    },
    /** The Sun from there, as no telescope could show it. */
    draw(f) {
      const { look, plane } = f.spotted,
        sun = look?.open > 0 && f.screen(f.rel([0, 0, 0]));
      if (!sun) return;
      const { open, crossing, ms } = look,
        high = f.px.h / f.px.ratio,
        r = look.r * high,
        one = look.unit * high,
        fade = f.disc * f.exposure,
        flip = dot(f.up, plane.z) < 0 ? -1 : 1, // for somebody in the south, all of it is the other way up
        on = { x: sun.x + look.x * high * open, y: sun.y + look.y * high * open }, // it comes out of the Sun's own place
        by = look.by.map(v => v * flip),
        ours = ['earth', 'moon'].map(key => [...inFront(key, crossing, ms).map(v => v * flip), SIZES[key]]);
      paint ??= spots(gl);
      paint.look(f, { ...on, r, open, mid: by, unit: one, earth: ours[0], moon: ours[1], fade });
      drawBeams(f, sun, on, r * open, fade);
      if (look.curve?.fade) drawCurve(f, sun, high, look, fade * look.curve.fade);
      if (look.names)
        for (const [i, [x, y, size]] of ours.entries()) {
          const [a, b] = [(x - by[0]) * one, (y - by[1]) * one],
            above = -b > 0.4 * r, // there is no room for it below
            inside = smooth(r * open - 4, r * open - 20, Math.hypot(a, b));
          f.label({ id: 'crosses' + i, x: on.x + a, y: on.y - b + (above ? -size * one - 26 : size * one + 4), text: i ? 'Moon' : 'Earth', kind: 'world', rank: 22 - i, fade: fade * look.names * inside, ours: true });
        }
    },
    get busy() {
      return left > 0 && !layer.show;
    },
  };
  /** How bright they are drawn, so that a faint one can be found as well. */
  const litAs = ({ mag }) => 1.1 + 0.2 * clamp(mag, 0, 16);
  const dots = (f, points, fade) => points.length && draw.drawMoving(f.view, points.slice(0, 7 * 160), { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uFade: fade, uTwinkle: 0, uBall: f.hideStars ?? f.hide });

  /** Two thin lines from the Sun, which is only a dot of light, to the edges of the round picture. */
  function drawBeams(f, sun, on, r, fade) {
    const [x, y] = [on.x - sun.x, on.y - sun.y],
      far = Math.hypot(x, y);
    if (far < r + 6) return;
    const lines = lineBatch(f.px.ratio),
      long = Math.sqrt(far * far - r * r);
    for (const side of [-1, 1]) {
      const way = Math.atan2(y, x) + side * Math.asin(r / far),
        spot = d => mul(f.ray(sun.x + d * Math.cos(way), sun.y + d * Math.sin(way)), 0.5);
      if (long > 14) lines.add(spot(11), spot(long), [1, 1, 1, 0.42 * fade], { width: 1.1 });
    }
    draw.drawLines(f, lines.list);
  }
  /** How bright the Sun is for them while the Earth crosses it. How deep the line goes down is drawn far larger than it is. */
  function drawCurve(f, sun, high, { crossing, ms, curve }, fade) {
    const { hours } = crossing,
      at = i => 1.5 * (i / PIECES) - 0.75, // so much of a crossing before or after the middle of it
      dips = (crossing.dips ??= Array.from({ length: PIECES + 1 }, (_, i) => missingAt(crossing, crossing.ms + at(i) * hours * 36e5))),
      most = Math.max(...dips),
      now = clamp(((ms - crossing.ms) / (hours * 36e5) + 0.75) / 1.5) * PIECES,
      [left, top, w, h] = [sun.x + curve.x * high, sun.y + curve.y * high, curve.w * high, curve.h * high],
      dip = i => lerp(dips[Math.floor(i)], dips[Math.min(PIECES, Math.floor(i) + 1)], i % 1),
      spot = i => mul(f.ray(left + (w * i) / PIECES, top + (h * dip(i)) / most), 0.5),
      steps = Array.from({ length: PIECES + 1 }, (_, i) => i),
      lines = lineBatch(f.px.ratio);
    lines.path(steps.filter(i => i >= now).map(spot), [1, 1, 1, 0.3 * fade], { width: 1.4 });
    lines.path([...steps.filter(i => i < now), now].map(spot), [...AMBER, fade], { width: 2.2 });
    draw.drawLines(f, lines.list);
    dots(f, [...unit(f.ray(left + (w * now) / PIECES, top + (h * dip(now)) / most)), ...LIT, 0.2], fade);
    const part = num(Number((1 / missing(Math.abs(crossing.by), SIZES.earth)).toPrecision(2)));
    if (!curve.bare) f.label({ id: 'curve top', x: left + w / 2, y: top - 27, text: 'The light of the Sun', kind: 'world', rank: 21, fade, ours: true });
    f.label({ id: 'curve dip', x: left + w / 2, y: top + h + 3, text: `1 part in ${part} less`, kind: 'world', rank: 21, fade, ours: true });
  }
  /** From which year the light of a turn is. They stand in a row that faces us, a little to the right. */
  function nameYears(f, eye, now, fade) {
    const { plane, disc } = f.spotted,
      side = Math.atan2(eye[1], eye[0]) + 0.62,
      out = add(mul(plane.x, Math.cos(side)), mul(plane.y, Math.sin(side))),
      late = yearOf(f.ms),
      since = (((now - side / (2 * Math.PI)) % 1) + 1) % 1, // the last one that went that way
      last = Math.floor(late - since),
      at = r => f.screen(sub(mul(out, r), mul(f.eye, 1 / LY))),
      [a, b] = [at(10), at(12)],
      wide = a && b ? Math.hypot(a.x - b.x, a.y - b.y) / 2 : 0, // for one turn
      step = STEPS.find(n => n * wide > APART) ?? 100;
    if (!wide) return;
    for (let year = Math.floor(last / step) * step, n = 0; n < 12; year -= step, n++) {
      const r = since + last - year,
        on = r < disc.reach && r > 0.4 * step && at(r);
      if (on) f.label({ id: 'turn' + year, ...on, text: String(year), kind: 'world', rank: 9 - n * 0.1, fade: 0.8 * fade * smooth(0, 0.06, disc.grown - r / disc.reach) });
    }
    if (!disc.born) return;
    const mine = since + Math.ceil(disc.born - 1 - since),
      on = at(mine);
    if (on) f.label({ id: 'ownturn', ...on, text: 'Your first year', kind: 'world', rank: 14, fade });
  }

  /** One that is not among the stars of the map, because it is too faint: a ball when we are next to it. */
  function drawHost(f, star, at, fade) {
    const p = sub(mul(star.dir, star.ly), at),
      away = len(p),
      look = (star.look ??= lookOf({ letter: star.kelvin < 3900 ? 'M' : star.kelvin < 5300 ? 'K' : 'G', kelvin: star.kelvin, radius: star.radius * 695700 })),
      radius = look.radius * f.scale,
      rel = mul(p, LY * f.scale),
      size = f.pixels(radius, len(rel)),
      ball = smooth(0.5, 3, size);
    if (size < 26) dots(f, [...unit(p), ...LIT, seenFrom(star.mag, star.ly, Math.max(away, 1e-9))], fade * smooth(26, 8, size));
    if (!ball) return;
    const z = UPS.galaxy,
      x = unit(cross(z, [0, 0, 1])),
      y = cross(z, x);
    suns.draw(f, { at: rel, radius, turn: [0, 1, 2].map(k => [x[k], y[k], z[k]]), flat: 0, sun: [0, 0, 1], fade: ball * lerp(0, 1, fade) }, look);
  }
  return layer;
}
