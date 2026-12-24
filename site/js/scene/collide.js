// Two galaxies that meet, at their place among the others. How they move is worked out in ../collide.js, and ../gl/collide.js draws it.
import { MIDDLE, MLY, NORTH } from './galaxies.js';
import { chance, meeting, wayOfStar } from '../collide.js';
import { photoUrl } from '../photos.js';
import { encounters } from '../gl/collide.js';
import { placards } from '../gl/placard.js';
import { photoAxes, photoPoint } from '../gl/tiles.js';
import { RAD, TAU, add, clamp, cross, dot, fromSky, len, lerp, mul, smooth, sub, unit } from '../math.js';

/** How many stars there are, by how finely everything is drawn. */
const STARS = [
  [0.75, 45e3],
  [1.2, 110e3],
  [9, 190e3],
];
/** How far the Sun is from the middle of our Galaxy, in units of 15 kiloparsecs. */
const SUN = 8.15 / 15;
/** After they have merged, no new stars are born, and the blue ones don't live long: how long that takes, in units. */
const FADES = 1.6;

/**
 * Single stars for the sky over the Earth: direction, color and brightness, seven numbers each. They are made up. The real ones are scattered over the whole
 * Galaxy by the time that Andromeda gets here.
 */
const NEAR_BY = 3000;
function sprinkle() {
  const rnd = chance(5);
  return Array.from({ length: NEAR_BY }, () => {
    const z = 2 * rnd() - 1,
      a = TAU * rnd(),
      s = Math.sqrt(1 - z * z),
      warm = rnd();
    return [s * Math.cos(a), s * Math.sin(a), z, ...(warm < 0.3 ? [1, 0.82, 0.64] : warm < 0.7 ? [1, 0.96, 0.9] : [0.76, 0.86, 1]), 6.2 + 2 * Math.log10(rnd() + 2e-4)];
  });
}
export const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
/** Which way west and north are at a place in the sky, seen from here, turned by so many degrees, and the way toward us. */
export function skyAxes({ ra, dec, turn = 0 }) {
  const dir = fromSky(ra, dec),
    east = unit(cross([0, 0, 1], dir)),
    north = cross(dir, east),
    [c, s] = [Math.cos(turn * RAD), Math.sin(turn * RAD)],
    west = mul(east, -1);
  return { dir, x: add(mul(west, c), mul(north, s)), y: add(mul(west, -s), mul(north, c)), z: mul(dir, -1), west, north };
}

export function pairLayer(studio, galaxies) {
  const { gl, draw } = studio;
  let paint = null, // made when the first pair is there to be seen
    dots = null, // the single stars of the night sky
    card = null,
    stars = null; // those of the pair that is open, and how many there are
  /** What is what, as long as they are two: only for our own Galaxy and Andromeda, and where the Sun is. */
  function names(f, t) {
    const { it } = layer,
      { p, way } = it;
    if (!p.here) return;
    const eye = mul(f.eye, 1 / MLY),
      from = v => sub(add(it.at, it.out(v)), eye),
      two = it.merged === null ? 1 : smooth(it.merged - 2, it.merged - 6, t),
      // Below the disk, if it is one that has a size.
      put = (id, v, text, kind, fade, rank, wide = 0) => {
        const place = mul(from(v), MLY),
          at = f.screen(place);
        if (at && fade > 0.02) f.label({ id, x: at.x, y: at.y + (wide && 9 + 0.62 * f.pixels(wide * it.unit * MLY, len(place))), text, kind, rank, fade });
      };
    if (layer.inside) {
      const at = way.at(t)[1].at;
      return put('pair-1', at, 'Andromeda', 'lump', smooth(9, 14, len(sub(at, sunAt(t)))) * f.deep, 19, p.wide[1]);
    }
    way.at(t).forEach((g, i) => put(`pair-${i}`, g.at, i ? 'Andromeda' : 'Our Galaxy', 'lump', two * f.deep, 19, p.wide[i]));
    put('pair-sun', sunAt(t), 'The Sun', 'here', f.deep, 21);
  }
  /** Where the Sun is, next to the point that both circle around. */
  function sunAt(t) {
    const { it } = layer,
      { p, way, first, sun } = it,
      begin = way.from + first * way.step;
    if (t < begin) {
      // It goes around with the disk.
      const [{ at }] = way.at(t),
        { lie } = it.galaxies[0],
        a = p.sun + layer.turned(t, 0) - layer.turned(begin, 0);
      return at.map((v, k) => v + SUN * (Math.cos(a) * lie.x[k] + Math.sin(a) * lie.y[k]));
    }
    const x = clamp((t - begin) / way.step, 0, sun.length / 3 - 1.001),
      i = Math.floor(x);
    return [0, 1, 2].map(k => lerp(sun[3 * i + k], sun[3 * i + 3 + k], x - i));
  }
  const layer = {
    /** The pair that is open: what meeting() in ../collide.js says about it, its place `at`, and its `axes`. */
    it: null,
    /** The time that is shown, in its units. 0 is today. */
    t: 0,
    /** Its photo: how much of it there is to be seen, and how far the bright line has come that uncovers it. Both from 0 to 1. */
    show: 0,
    line: 1.1,
    /** Whether the stars have come to the time that is wanted, the time that is on the picture until then, and whether the photo is here. */
    there: false,
    shown: 0,
    pictured: false,
    /**
     * `p` is one of the list in about/collide.js, or null to be rid of it, and `photo` a photo of it. The camera goes around it with what is up in the photo at
     * the top, and from our side it looks at the middle of what there is to see in the photo. If it is our own Galaxy and Andromeda (`p.here`), then our north is up, and it begins
     * behind our own.
     */
    open(p, photo = null) {
      stars?.free();
      stars = null;
      Object.assign(layer, { it: null, photo, show: 0, line: 1.1, there: false, pictured: false, inside: false });
      galaxies.guest = null;
      if (!p) return;
      const it = meeting(p),
        axes = p.here ? { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] } : skyAxes(p),
        out = v => add(add(mul(axes.x, v[0] * it.unit), mul(axes.y, v[1] * it.unit)), mul(axes.z, v[2] * it.unit)),
        // The point that both circle around stays where it is. What is in the list is the place of the first one, today.
        at = sub(p.here ? MIDDLE : mul(axes.dir, p.far), out(it.way.at(0)[0].at)),
        x = p.here ? mul(unit(p.at), -1) : axes.z,
        z = photo ? photoAxes(photo).up : p.here ? unit(sub(NORTH, mul(x, dot(NORTH, x)))) : axes.north,
        // What there is to see today is not always in the middle of the photo, and never quite where that point is.
        side = photo ? photoAxes(photo).right : mul(cross(z, x), 1),
        middle = p.frame && add(at, add(mul(side, p.frame[0] * it.unit), mul(z, p.frame[1] * it.unit)));
      layer.it = { ...it, p, at, axes, out, middle: t => middle || (p.here ? add(at, out(it.way.at(t)[0].at)) : at), sun: p.here && wayOfStar(it, SUN, p.sun) };
      galaxies.guest = { here: !!p.here, at, aim: at, size: it.unit * 1.2 * (p.wide[0] + p.wide[1] + len(p.at)), axes: { x, y: cross(z, x), z } };
      studio.touch();
    },
    /** The camera looks at the middle of what there is to see today when `much` is 1, or at our own Galaxy, and at the point that both circle around when it is 0. */
    aim(much) {
      if (layer.it) galaxies.guest.aim = lerp3(layer.it.at, layer.it.middle(layer.t), much);
    },
    /** Whether the camera is where the Sun is. What is very close to it is left out then, and there are single stars. */
    inside: false,
    /** Where that is, and which way Andromeda is from there, and how far. Once both are one, it is the middle of what they have become. */
    fromSun(t) {
      const { it } = layer,
        here = sunAt(t),
        one = it.merged === null ? 0 : smooth(it.merged - 9, it.merged - 1, t),
        to = sub(mul(it.way.at(t)[1].at, 1 - one), here);
      return { here: add(it.at, it.out(here)), to: unit(to), far: len(to) };
    },
    /** Stand there. Returns where it looks as the camera has it: as the longitude and latitude from which it looks at the place where it stands. */
    stand(t) {
      const { here, to } = layer.fromSun(t),
        { x, y, z } = galaxies.guest.axes;
      galaxies.guest.aim = here;
      return { lon: Math.atan2(-dot(to, y), -dot(to, x)) / RAD, lat: Math.asin(clamp(-dot(to, z), -1, 1)) / RAD };
    },
    /** How far the disks have turned at a time, as an angle, seen from when the two are closest. As long as they are far apart it goes slower than in truth: 17 times around in a few seconds would be a blur. */
    turned(t, g) {
      const { way, first, galaxies: all } = layer.it,
        begin = way.from + first * way.step;
      return (Math.max(t, begin) - way.closest.t + Math.min(0, t - begin) / 6) * all[g].turns;
    },
    photo: null,
    get busy() {
      return !!layer.it && !layer.there;
    },
    draw(f) {
      const { it, photo } = layer;
      if (!it || !f.deep) return;
      paint ??= encounters(gl);
      const { p, way, axes } = it,
        n = STARS.find(([most]) => f.quality < most)[1];
      if (stars && stars.n !== n) {
        stars.free();
        stars = null;
      }
      stars ??= paint.make(it.galaxies, way, n, it.first);
      layer.there = stars.go(Math.round((clamp(layer.t, way.from, way.until) - way.from) / way.step));
      if (!layer.there) studio.touch();
      const to = sub(it.at, mul(f.eye, 1 / MLY)),
        fade = f.deep * f.exposure,
        t = (layer.shown = layer.there ? layer.t : way.from + stars.step * way.step),
        old = it.merged === null ? 0 : smooth(it.merged - 0.3, it.merged + FADES, t);
      if (layer.inside) {
        dots ??= sprinkle();
        const seen = dots.filter(d => d[0] * f.fwd[0] + d[1] * f.fwd[1] + d[2] * f.fwd[2] > 0.55),
          how = { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uFade: fade * 0.9, uTwinkle: 0, uBall: f.hide };
        for (let i = 0; i < seen.length; i += 160) draw.drawMoving(f.view, seen.slice(i, i + 160).flat(), how);
      }
      const o = photo && studio.pieces.want(`pair/${photo.id}`, [photoUrl(photo, 'screen')], 30, image => studio.pieces.keep(image)),
        eye = mul(f.eye, 1 / MLY);
      layer.pictured = o?.state === 'ready';
      // How much of the photo there is to see. It is flat, so it only looks right from our side.
      const pictured = layer.pictured ? layer.show * studio.pieces.shown(o) * smooth(0.94, 0.985, dot(unit(sub(eye, it.at)), axes.z)) : 0,
        // Behind the whole photo there are no stars of ours, or they would look out where it ends.
        left = 1 - smooth(0.6, 1, pictured) * smooth(0.95, 1.08, layer.line);
      if (left > 0) stars.draw(f, {
        t,
        fade: fade * left,
        coarse: f.quality < 0.75 ? 3 : 2,
        gain: lerp(1, 0.85, old),
        uYoung: 1 - 0.85 * old,
        uAxes: [axes.x, axes.y, axes.z],
        uFrom: to,
        uUnit: it.unit,
        uNear: layer.inside ? 0.12 : 0,
        uX: it.galaxies.flatMap(g => g.lie.x),
        uY: it.galaxies.flatMap(g => g.lie.y),
        uDisk: it.galaxies.flatMap((g, i) => [g.wide, p.arms[i] + layer.turned(t, i), 1, p.arms[i]]),
      });
      names(f, t);
      if (pictured <= 0) return;
      card ??= placards(gl);
      const far = dot(it.at, axes.dir);
      card(f, o.map, (u, v) => sub(mul(photoPoint(photo, u, v), far), eye), { fade: fade * pictured, line: layer.line });
    },
  };
  return layer;
}
