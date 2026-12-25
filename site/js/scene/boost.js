// The window of a ship that never stops speeding up. The camera looks at the sky as it does from home, and this puts over it what the crew would see there. The sums are in ../boost.js,
// and gl/boost.js paints it.
import { ahead } from '../gl/boost.js';
import { glares } from '../gl/burst.js';
import { picture, texture } from '../gl/core.js';
import { fetched } from '../arrivals.js';
import { BEST, END, SEERS, aboard, brightIn, colorIn, discStars, dustIn, dustLeft, fieldOf, inGalaxy, lightAhead, ringAt, starsIn, tableOf } from '../boost.js';
import { DEG, RAD, add, clamp, dot, len, lerp, mul, smooth, sub } from '../math.js';
import { moment } from '../moment.js';

const FAR = 1e7, // light-years: where stars are put whose distance nobody knows
  PHOTO = 1e-3, // how bright the brightest parts of the photo of the Milky Way are, in cd/m²
  KEY = 0.3,
  /** What an eye is used to on a good dark night, in cd/m². The picture starts out like that. */
  DARK = 1.34 * KEY * PHOTO,
  MOON = 0.26 * RAD, // from its middle to its edge
  FADES = 700, // ms
  /** Where on a circle its name may stand: so many degrees around from its right end, and on which side of that point. */
  ABOVE = [[48, ''], [90, ' over'], [132, ' flip'], [90, ' under']],
  BELOW = [[-48, ''], [-90, ' under'], [-132, ' flip']];
/** How hot a star is that has so much more blue than red light (Ballesteros 2012, https://arxiv.org/abs/1201.1809). */
const heatOf = red => 4600 * (1 / (0.92 * red + 1.7) + 1 / (0.92 * red + 0.62));

export function boostLayer(studio, sky) {
  const { gl, backdrop } = studio;
  let paint = null,
    blind = null,
    maps = null,
    dust = null,
    table = null,
    disc = null,
    asked = false,
    field = null, // the stars, on the graphics card
    made = null, // from which list
    since = 0,
    was = 0,
    lights = null, // the last sum of all light: { id, value }
    curve = null; // and those of the whole way: { id, list }
  async function load() {
    if (asked) return;
    asked = true;
    try {
      const [map, list] = await Promise.all([picture('art/boost/dust.webp'), fetched('data/dust.json').then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))]);
      const rest = () => new Promise(done => setTimeout(done)); // so that nothing jerks meanwhile
      dust = list;
      table = tableOf(dust);
      await rest();
      disc = discStars();
      await rest();
      maps = {
        uDust: texture(gl, map, { wrap: true, gray: true }),
        uTable: texture(gl, table, { format: [gl.RGBA16F, gl.RGBA, gl.FLOAT], mip: false }),
        uDisc: texture(gl, disc, { format: [gl.R16F, gl.RED, gl.FLOAT], mip: false, wrap: true }),
      };
      studio.touch();
    } catch {
      setTimeout(() => (asked = false), 5000); // try again
    }
  }
  /** Put the stars on the graphics card, each at its place in space. */
  function keepStars() {
    const { stars } = sky;
    if (!stars || made === stars.length) return;
    const data = new Float32Array(stars.length * 5);
    stars.forEach((s, i) => data.set([...mul(s.dir, s.ly ?? FAR), s.mag, heatOf(Math.max(-0.35, s.red ?? 0.6))], i * 5));
    field = paint.keep(data);
    made = stars.length;
  }

  const layer = {
    /** The way the ship goes, how long it has been on its way, and whether circles and their names may be on the picture: { dir, years, names }. Null if there is no such ship. */
    show: null,
    load,
    get ready() {
      return !!maps;
    },
    get busy() {
      return was > 0 && was < 1;
    },
    /** The same for the whole way, eight times a year: { years, stars, dust, galaxies, bang, all }. */
    curve() {
      const { show } = layer;
      if (!show || !disc) return null; // the last of the three
      const id = show.dir.join();
      if (curve?.id !== id) {
        const toward = inGalaxy(show.dir);
        curve = { id, list: Array.from({ length: END * 8 + 1 }, (_, i) => ({ years: i / 8, ...lightAhead({ table, dust, disc }, aboard(i / 8), toward) })) };
      }
      return curve.list;
    },
    /** How much light falls on the bow, in lux: see lightAhead. Null until the maps are here. */
    light() {
      const { show } = layer;
      if (!show || !disc) return null; // the last of the three
      const id = [...show.dir, show.years].join();
      if (lights?.id !== id) lights = { id, value: lightAhead({ table, dust, disc }, aboard(show.years), inGalaxy(show.dir)) };
      return lights.value;
    },
    prepare(f, flying) {
      const { show } = layer,
        now = moment(),
        open = !!show && !!maps && (!flying || was > 0); // on the way here one sees the usual sky
      was = f.calm ? +open : clamp(was + ((open ? 1 : -1) * Math.min(100, now - since)) / FADES);
      since = now;
      f.boost = null;
      if (!was || !maps) return;
      const { dir, years, names } = show ?? layer.last,
        there = aboard(years);
      layer.last = { dir, years, names };
      f.boost = { ...there, dir, on: was };
    },
    draw(f) {
      const { boost, fov } = f,
        { dir, push, far, years } = boost,
        toward = inGalaxy(dir);
      paint ??= ahead(gl);
      keepStars();
      const { show } = layer,
        above = dustLeft(far, toward),
        start = smooth(0.4, 2, years), // the eye goes over from the dark night at home to what is there
        close = 1 - smooth(1.6, 4, fov / fieldOf(push)), // for whoever has zoomed out, all of it is too small for circles
        light = close < 1 && layer.light(),
        // As small as it really is, all this light is in one dazzling spot, and nothing else is to be seen beside it: in an eye, some of the light falls beside its picture.
        veil = light ? ((1 - close) * 10 * light.all) / (fov / 4) ** 2 : 0,
        used = Math.max(veil, usedTo(f, above)),
        circles = SEERS.map(it => ({ ...it, t: ringAt(it.micro, push), on: 0 })).filter(it => it.t),
        reach = Math.tan((fov * RAD) / 4) * Math.exp(push); // how far it is from the middle of the picture to its upper edge, measured like `t`
      for (const it of circles) it.on = smooth(0.1, 0.22, it.t / reach) * (1 - smooth(0.92, 1.05, it.t / reach)) * close * !!(show ?? layer.last).names;
      const seen = circles.filter(it => it.on > 0).slice(0, 4),
        four = value => [0, 1, 2, 3].map(i => (seen[i] ? value(seen[i]) : 0)),
        moon = smooth(0.03, 0.05, (2 * MOON * DEG) / fov) * (1 - smooth(0.7, 0.8, (2 * MOON * DEG) / fov)) * close * !!(show ?? layer.last).names,
        tone = Math.exp(lerp(Math.log(DARK), Math.log(used), smooth(0.1, 1.1, years))),
        common = { ...f.view, uTo: [dot(f.right, dir), dot(f.up, dir), -dot(f.fwd, dir)], uAhead: dir, uPush: [Math.exp(push), Math.exp(-push)] };
      paint.sky({
        ...common,
        ...backdrop.maps(),
        ...maps,
        uTone: [1 / tone, lerp(1, 0.5, start), lerp(KEY, 0.22, start)],
        uFrom: [table.from, table.to - table.from],
        uWide: table.width,
        uAbove: above,
        uMoon: [MOON, 0.8 * moon],
        uDot: (2 * Math.tan((fov * RAD) / 2)) / f.px.h,
        uLine: Math.max(1, 1.1 * f.px.ratio), // half of a line and its soft edge, in dots
        uFade: boost.on,
        uMix: smooth(0, 0.3, years),
        uDim: 0.95 * f.exposure ** 1.6,
        uPhoto: PHOTO,
        uRings: four(it => Math.log(it.micro / BEST)),
        uShown: four(it => 0.8 * it.on),
      });
      if (field)
        paint.stars(field, {
          ...common,
          uShip: mul(dir, far),
          uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3),
          // The closer the window comes, the more a star stands out from the sky around it, and the brighter that sky, the less.
          uZoom: 0.3 + 2.5 * Math.log10((100 / fov) ** 2 / (tone / DARK)),
          uFade: boost.on,
        });
      if (boost.on > 0.9) {
        for (const { key, name, t, on } of seen) nameAt(f, `boost:${key}`, name, 2 * Math.atan(t * Math.exp(-push)), ABOVE, on);
        if (moon > 0) nameAt(f, 'boost:moon', 'As wide as the full Moon', MOON, BELOW, moon);
      }
      if (light?.all > 0.01) {
        blind ??= glares(gl);
        const rgb = [0, 1, 2].map(i => colorIn(table, 0, push)[i] * light.dust + colorIn(table, 2, push)[i] * light.bang),
          most = Math.max(...rgb, 1e-30);
        blind(f, { to: dir, power: 40 * Math.sqrt(light.all), needle: 5 * smooth(1, 1e3, light.all), hue: rgb.map(v => (v / most) ** 0.6), fade: (1 - close) * boost.on, seconds: f.calm ? 0 : f.seconds, up: dir });
      }
    },
  };
  /** Write a name beside a circle `angle` radians around the way ahead, where there is room for it. */
  function nameAt(f, id, text, angle, places, fade) {
    const { dir } = f.boost,
      { w, h, ratio } = f.px,
      right = (w / ratio) * (1 - f.cover.right),
      top = right > 640 ? 78 : 110, // below the tabs
      long = text.length * 7.4 + 24;
    for (const [turn, side] of places) {
      const to = add(mul(f.right, Math.cos(turn * RAD)), mul(f.up, Math.sin(turn * RAD))),
        at = f.screen(add(mul(dir, Math.cos(angle)), mul(to, Math.sin(angle)))),
        [from, end] = side === '' ? [0, long] : side === ' flip' ? [-long, 0] : [-long / 2, long / 2];
      if (at && at.x + from > 4 && at.x + end < right && at.y > top + (side === ' over' ? 22 : side === ' under' ? -14 : 0) && at.y < h / ratio) return void f.label({ id, x: at.x + (Math.sign(from + end) || 0) * 8, y: at.y, text, kind: 'hoop', rank: 9, fade: fade * 0.9, sides: [side] });
    }
  }
  /** How bright the picture is on average, as eyes take averages: of a few points in the square around its middle, where nothing covers it, most of them close to that middle. */
  function usedTo(f, [north, south]) {
    const { dir, push } = f.boost,
      { w, h, ratio } = f.px,
      free = w * (1 - f.cover.right),
      high = h * (1 - f.cover.bottom),
      half = Math.min(free, high) / 2,
      step = i => Math.sign(i - 2.5) * (Math.abs(i - 2.5) / 3) ** 1.5 * half;
    let sum = 0,
      n = 0;
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        const d = f.ray((free / 2 + step(i)) / ratio, (high / 2 + step(j)) / ratio),
          along = dot(d, dir),
          x = sub(d, mul(dir, along)),
          t = (Math.exp(push) * len(x)) / Math.max(1e-9, 1 + along),
          at = Math.log((Math.exp(push) + Math.exp(-push) * t * t) / (1 + t * t)),
          home = inGalaxy(mul(add(mul(dir, 1 - t * t), mul(x, (2 * t) / (len(x) || 1))), 1 / (1 + t * t))),
          here = dustIn(dust, home) * (home[2] > 0 ? north : south);
        sum += Math.log(brightIn(table, 0, at) * here + brightIn(table, 1, at) + brightIn(table, 2, at) + brightIn(table, 3, at) * starsIn(disc, home) + 1e-6);
        n++;
      }
    return Math.exp(sum / n);
  }
  return layer;
}
