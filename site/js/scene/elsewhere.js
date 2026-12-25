// The night sky of another place, over the visitor's own city: in a star cluster, next to the center of our Galaxy, outside of it, or where there are no
// galaxies. The stars come from ../elsewhere.js, the light behind them from gl/heaven.js. While this shows, the usual sky isn't drawn.
import { BALLS, SPOTS, heavens } from '../gl/heaven.js';
import { CLUSTER, GLOWS, INWARD, MIDST, NEXT_DOOR, NORTH, ONWARD, PARSEC, VOID, bySecond, byTheSun, inbound, limitOf, looksFrom, outAt, thereAt } from '../elsewhere.js';
import { picture, texture } from '../gl/core.js';
import { lineBatch } from './frame.js';
import { RAD, add, angle, clamp, cross, dot, fromSky, len, lerp, mul, smooth, sub, unit } from '../math.js';

const PER = 1000 * PARSEC, // light-years in the unit that our Galaxy is drawn in
  CORE = mul(INWARD, MIDST),
  EMPTINESS = fromSky(VOID.ra, VOID.dec),
  M13 = mul(fromSky(250.422, 36.46), CLUSTER.far),
  HALF_DISK = 50500, // how far from its middle our Galaxy is worth drawing
  /** How bright 1 of the light that its pictures give is, next to a good dark sky: so that looking straight at the disk from above, at the Sun's distance from the middle, there are 24.4 Suns for each square parsec. Flynn and others, 2006. */
  GAIN = 0.681,
  /** How much more light a camera gathers than an eye, in steps of brightness. */
  CAMERA = 2.9,
  /** And how much more after that, where there is nothing but galaxies far away: a long exposure. */
  LONGER = 3.3,
  /** On the way out, no star is shown that looks fainter than this. Of those, only the ones around the Sun are known, and they would look like a cluster of their own. */
  LISTED = 7.2,
  /** From how far away stars whose distance nobody knows are taken to shine. */
  UNKNOWN = 1500;
/** How bright the sky is, as astronomers count it, as light: 1 for a good dark night. */
const asLight = bright => 10 ** (-0.4 * (bright - 21));
/** The other galaxies, each with where it is, in light-years from here, and how it lies. */
const others = NEXT_DOOR.map(([name, ra, dec, far, mag, wide, flat, turned]) => {
  const dir = fromSky(ra, dec),
    north = unit(sub([0, 0, 1], mul(dir, dir[2]))),
    east = unit(cross(north, dir)),
    turn = turned * RAD;
  return { name, at: mul(dir, far), far, mag, wide, flat, long: add(mul(north, Math.cos(turn)), mul(east, -Math.sin(turn))) };
});

export function elsewhereLayer(studio, sky) {
  const { gl, draw } = studio;
  let paint = null,
    maps = null,
    asked = false,
    field = null, // the stars of that place, on the graphics card
    real = null, // the real ones, each with some distance
    quick = null, // a small chart, made anew for every step of the way
    fine = null, // and a large one for when we stand still: { size, map, frame, of, done }
    dots = null, // galaxies, where there is nothing else
    last = null; // where the charts were made for
  async function load() {
    if (asked) return;
    asked = true;
    const get = async (name, options) => texture(gl, await picture(`art/${name}.webp`), options);
    try {
      const [young, old, dust] = await Promise.all([get('milkyway-young'), get('milkyway-old', { gray: true }), get('milkyway-dust', { gray: true })]);
      maps = { uYoung: young, uOld: old, uDust: dust };
      studio.touch();
    } catch {
      setTimeout(() => (asked = false), 5000);
    }
  }
  const drop = o => {
    if (!o) return;
    gl.deleteVertexArray(o.vao);
    gl.deleteBuffer(o.b);
  };
  const layer = {
    /**
     * Where we are, or null if we are at home: { key, dir, far, home, shutter, field, moons }. `dir` is where the middle of it stands in the sky, `far` how far from
     * there we are, or how far from home, in light-years. `home` is how much of the sky at home is still there, `shutter` is 0 for eyes and 1 for a camera, `field`
     * are the stars, once a worker has made them, and `moons` how much light they give.
     */
    show: null,
    /** Fetch the pictures of our Galaxy before they are needed. */
    load,
    get ready() {
      return !!maps;
    },
    /** Is a chart still being painted? */
    get busy() {
      return !!layer.show && !!fine && fine.done < 1;
    },
    /** Where we are, in light-years: from home, and from the middle of what the stars are measured from. */
    prepare(f) {
      const { show } = layer;
      f.away = null;
      if (!show || f.ground <= 0) return;
      const near = inbound(show.key),
        from = near ? mul(show.dir, -show.far) : outAt(show.dir, show.far, show.key === 'void' ? EMPTINESS : null),
        there = thereAt(show.key, show.far),
        home = near ? show.home : 0;
      f.away = { ...show, near, from, at: near ? (show.key === 'cluster' ? add(M13, from) : null) : from, home, moons: show.moons * (1 - home), rest: there.rest, share: there.share };
    },
    /** Put stars on the graphics card: those that a worker made. */
    keep(made) {
      drop(field);
      field = made && draw.stars(made.data);
      studio.touch();
    },
    /** Galaxies as dots, for where there is nothing else: from the map of those near us. See openNear in galaxies.js. */
    keepGalaxies({ n, place, far, light }) {
      if (dots) return;
      const data = new Float32Array(n * 11);
      for (let i = 0; i < n; i++) {
        const ly = far[i] * 1e6;
        data.set([place[3 * i] / far[i], place[3 * i + 1] / far[i], place[3 * i + 2] / far[i], 1, 0.94, 0.85, looksFrom(-20.7 - 2.5 * Math.log10(light[i]), ly), ly, 0, 0, 0], i * 11);
      }
      dots = draw.stars(data);
      studio.touch();
    },
    /** What the painter needs to know of the real stars. Made anew when more is known of them. */
    draw(f) {
      const { away } = f,
        { key, near, from, at, home, shutter, dir } = away,
        clear = f.exposure ** 1.6,
        high = f.daystar?.high ?? -90,
        limit = Math.min(limitOf(lerp(away.rest, 99, home), away.moons + f.moonlit), byTheSun(high)),
        // By the thick of the stars, as long as they are all in one spot
        dazzled = near ? (key === 'center' ? smooth(1.5, 3.5, away.far) : 1.2 * smooth(30, 110, away.far)) * (1 - home) : 0,
        used = 6.5 - limit + dazzled, // to how much more light than at home the eyes have got used
        open = shutter * CAMERA * (1 - f.daylight) * (near ? 1 : lerp(0.45, 1, smooth(7e3, 4.5e4, away.far))); // a shorter exposure as long as our Galaxy fills the picture
      away.limit = limit;
      paint ??= heavens(gl);
      const chart = at && maps && home < 1 && (near || away.far > 250) ? chartFrom(f, at) : null,
        glow = GLOWS[key];
      const spots = others
        .map(o => {
          const to = sub(o.at, at ?? [0, 0, 0]),
            d = len(to),
            wide = o.wide / 6.4 / d, // where it is a third as bright as in the middle
            size = 4.2545e10 * wide * wide * o.flat * 6.2832; // the square seconds of arc that its light is spread over
          return { ...o, dir: mul(to, 1 / d), wide, bright: 10 ** (-0.4 * (o.mag + 5 * Math.log10(d / o.far) - 21)) / size };
        })
        .slice(0, SPOTS);
      // How much of the photo of the sky at home is left. On the way out it gives way to what our Galaxy looks like from there.
      const photo = near ? home : maps ? smooth(2200, 260, away.far) : Math.max(0, 1 - away.far / 1e5);
      paint.draw(f, studio.backdrop.maps(), {
        uFar: chart?.map,
        uChart: chart?.of.axes ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
        uRim: chart?.of.rim ?? 1,
        uFarther: chart ? 1 - (near ? home : photo) : 0,
        uHome: [photo, 0.95 * lerp(1, 0.4, smooth(36, 12, f.fov)) * clear * 10 ** (-0.35 * Math.max(0, used)) * (1 + 1.1 * shutter), clear, 0],
        uEyes: [10 ** (-0.4 * used) * 10 ** (0.4 * open), 0.12 * (1 - shutter), lerp(0.4, 0.92, shutter), shutter],
        uHeart: glow ? [...dir, away.far] : [0, 0, 1, 0],
        uHue: glow?.hue ?? [1, 1, 1],
        uBalls: Array.from({ length: BALLS }, (_, i) => {
          const [wide, part] = glow?.balls[i] ?? [1, 0];
          return [wide, part * (glow?.light ?? 0) * away.share * (1 - home) * asLight(bySecond((3 * wide * wide) / (4 * Math.PI)))];
        }).flat(),
        uSpot: spots.flatMap(s => [...s.dir, s.wide]).concat(new Array(4 * (SPOTS - spots.length)).fill(0)),
        uLong: spots.flatMap(s => [...s.long, s.flat]).concat(new Array(4 * (SPOTS - spots.length)).fill(1)),
        uBright: spots.map(s => (at ? s.bright * (1 - photo) * (1 - home) : 0)).concat(new Array(SPOTS - spots.length).fill(0)),
      });
      const lean = Math.max(0, Math.log2(45 / f.fov)),
        u = {
          uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3),
          uZoom: 0.3 + lean * 0.55 - used + open - (1 - f.exposure) * 5 + f.daylight, // by day they are few, and easier to miss
          uTwinkle: f.calm ? 0 : f.ground,
          uBall: f.hideStars,
          uYears: 0,
          uFaint: [0, 0],
          uLeast: near ? 1e3 : LISTED,
        };
      const drawn = near ? home : smooth(9e4, 3e4, away.far);
      if (drawn > 0 && sky.stars) {
        real = ownStars();
        draw.drawStars(f.view, real, { ...u, uFade: drawn, uEye: near ? [0, 0, 0] : from });
      }
      if (field && home < 1) draw.drawStars(f.view, field, { ...u, uFade: near ? 1 - home : smooth(4, 40, away.far) * smooth(3e6, 1e6, away.far), uEye: from });
      if (dots && key === 'void' && away.far > 1e6) draw.drawStars(f.view, dots, { ...u, uZoom: u.uZoom + LONGER * shutter * (1 - f.daylight), uLeast: 1e3, uFade: smooth(1e6, 6e6, away.far), uEye: from });
      if (!near || home > 0) figures(f, near ? [0, 0, 0] : from, near ? home : smooth(130, 40, away.far));
      name(f, spots);
    },
  };

  /** The real stars, with a distance for those of which nobody knows it. */
  function ownStars() {
    const { stars } = sky;
    if (real?.of === stars && real.known === !!sky.cornersOf && real.many === stars.length) return real;
    const data = new Float32Array(stars.length * 11);
    stars.forEach((s, i) => data.set([...s.dir, ...s.color, s.mag, s.ly || UNKNOWN, 0, 0, 0], i * 11));
    drop(real);
    return Object.assign(draw.stars(data), { of: stars, known: !!sky.cornersOf, many: stars.length });
  }

  /** Our whole Galaxy from there: a small chart while we move, and a large one as soon as we stand still, a strip in each picture. */
  function chartFrom(f, at) {
    const from = [dot(at, ONWARD) / PER, (dot(at, INWARD) - MIDST) / PER, dot(at, NORTH) / PER],
      to = sub(CORE, at),
      far = len(to),
      ahead = mul(to, 1 / far),
      across = unit(cross(ahead, Math.abs(dot(ahead, NORTH)) > 0.98 ? ONWARD : NORTH)),
      axes = [across, cross(across, ahead), ahead];
    // As much of the sky as it takes up
    let rim = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 2 * Math.PI,
        p = add(CORE, add(mul(ONWARD, HALF_DISK * Math.cos(a)), mul(INWARD, HALF_DISK * Math.sin(a))));
      rim = Math.max(rim, angle(ahead, unit(sub(p, at))));
    }
    rim = rim > 2.6 ? Math.PI : rim + 0.06;
    const of = { axes, rim },
      u = { ...maps, uChart: axes, uRim: rim, uGalaxy: [ONWARD, INWARD, NORTH], uFrom: from, uGain: GAIN },
      still = last && Math.hypot(...sub(last, from)) < 1e-4 * Math.max(1, len(from)),
      size = f.quality < 0.7 ? 768 : f.quality < 0.95 ? 1024 : f.quality < 1.2 ? 1536 : 2048;
    if (still && fine?.done === 1) return fine;
    if (!still || !quick) {
      quick ??= paint.sheet(f.quality < 0.95 ? 384 : 512);
      paint.paint(quick, { ...u, uSteps: f.quality < 0.95 ? 24 : 34 });
      quick.of = of;
      last = from;
      if (fine) fine.done = 0;
      return quick;
    }
    if (!fine || fine.size !== size) {
      if (fine) paint.drop(fine);
      fine = { ...paint.sheet(size), done: 0 };
    }
    const next = Math.min(1, fine.done + (f.quality < 0.95 ? 1 / 24 : 1 / 16));
    paint.paint(fine, { ...u, uSteps: f.quality < 0.95 ? 60 : 100 }, fine.done, next);
    fine.of = of;
    fine.done = next > 0.999 ? 1 : next;
    return fine.done === 1 ? fine : quick;
  }

  /** The lines of the constellations, drawn to where their stars are now: they come apart as we leave. */
  function figures(f, from, fade) {
    const strength = 0.26 * fade * f.sky * f.hush * smooth(-8, -14, f.daystar?.high ?? -90);
    if (strength < 0.01 || !sky.constellations || !sky.lines) return;
    const lines = lineBatch(f.px.ratio),
      moved = len(from) > 0.5 && sky.cornersOf;
    for (const [i, c] of sky.constellations.entries()) {
      if (dot(c.dir, f.fwd) < 0) continue;
      const rays = moved ? sky.cornersOf(i).map(ray => ray.map(p => unit(sub(sky.at(p.i) ?? mul(p.dir, UNKNOWN), from)))) : c.rays;
      for (const ray of rays) lines.path(ray, [0.8, 0.88, 1, strength]);
    }
    draw.drawLines(f, lines.list);
  }

  /** What there is to be recognized. */
  function name(f, spots) {
    const { away } = f,
      put = (id, dir, text, fade, rank = 9, kind = 'world') => {
        const on = fade > 0.02 && dot(dir, f.zenith) > 0.05 && f.screen(dir);
        if (on) f.label({ id, ...on, text, kind, rank, fade: f.sky * f.ground * fade });
      };
    if (away.key === 'cluster') put('heart', unit(sub(away.dir, mul(f.zenith, 17 / away.far))), 'M13', (1 - away.home) * smooth(60, 110, away.far)); // below its bright middle
    if (away.key === 'center') put('heart', away.dir, 'The black hole', (1 - away.home) * smooth(1.7, 1.2, away.far), 12, 'here');
    if (away.near) return;
    const far = away.far,
      to = sub(CORE, away.from);
    put('wehome', unit(mul(away.from, -1)), 'Where we were', smooth(3500, 12000, far) * smooth(2.6e5, 1.6e5, far), 14, 'here');
    put('ours', unit(sub(unit(to), mul(f.zenith, 9000 / len(to)))), 'The Milky Way', smooth(2.2e5, 3.2e5, far) * smooth(1.6e7, 6e6, far), 13); // below its bright middle
    for (const s of spots) if (angle(s.dir, unit(to)) > 0.12) put('door' + s.name, s.dir, s.name, smooth(2500, 9000, far) * smooth(7, 5.6, s.mag + 5 * Math.log10(len(sub(s.at, away.from)) / s.far) - 3 * away.shutter), 6);
  }
  return layer;
}
