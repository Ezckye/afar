// Asteroids on their way past the Earth. Together they are a swarm of dots with trails, with the path of the Moon and two rings farther out to
// measure by. One by itself comes with the whole of its way, a line to the ground that says how far away it is, and a mark where it is closest.
import { EARTH_R, earth, earthTurn, ground } from '../astro.js';
import { add, apply, clamp, cross, dot, len, lerp, mix, mul, smooth, sub, unit } from '../math.js';
import { flybys } from '../gl/flybys.js';
import { LUNAR, STILL, beads, placeAt, spanOf } from '../flybys.js';
import { UPS } from '../camera.js';
import { distance } from '../words.js';
import { COLORS } from './rocks.js';
import { lineBatch } from './frame.js';

const HOUR = 36e5,
  COLOR = COLORS.near,
  LIGHTER = COLOR.map(c => lerp(c, 1, 0.45)),
  PALE = [0.62, 0.74, 1],
  /** The rings: how far out, in times the Moon's distance, and what they are called. */
  RINGS = [
    [5, '5 times as far as the Moon'],
    [10, '10 times as far as the Moon'],
  ],
  /** How many of those that are nearest at the moment get their names. */
  NAMED = 9,
  /** Below so many km the air is thick enough for a rock to light up. */
  GLOWS = 100,
  /** How many seconds it takes until the last of the flash is gone. */
  AFTERGLOW = 9;

/** A ring around the Earth: so far out, and flat across the way that is up. */
function ring(far, up, steps = 144) {
  const x = unit(cross([0.3, 1, 0], up)),
    y = cross(up, x);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * 2 * Math.PI;
    return add(mul(x, far * Math.cos(a)), mul(y, far * Math.sin(a)));
  });
}

export function flybyLayer(studio) {
  const { gl, draw } = studio;
  let card = null, // the drawing program
    cast = [], // those that are in the picture
    from = 0, // hours are counted from here
    way = [], // the path of the one that is open: [when, where]
    rings = null,
    fade = 0,
    alone = 0, // how far the others have made way for the one that is open
    last = 0;
  const seen = []; // where the dots of the last frame were: { des, x, y }

  const layer = {
    /** Are they asked for? They come and go slowly. */
    on: false,
    /** The one that is open, or null. */
    chosen: null,
    /** What the mark says at the place where the open one is closest. Empty for none. */
    mark: '',
    /** Where it came down, if it did: { lat, lon, text }. */
    fall: null,
    /** How many hours a trail stays bright. */
    lasts: 30,
    /** Sitting on it, we see neither it nor its path, nor the line to the ground. */
    riding: false,
    /** When it hit, on the clock of the page. */
    struck: null,
    get fade() {
      return fade;
    },
    get busy() {
      return fade !== +layer.on || alone !== +!!layer.chosen || (layer.struck !== null && last - layer.struck < AFTERGLOW);
    },
    /** Who is in the picture. */
    show(list, chosen = null) {
      card ??= flybys(gl);
      if (list !== cast) {
        cast = list;
        from = Math.min(...list.map(p => spanOf(p)[0]));
        const data = [];
        list.forEach((p, who) => {
          const [a, b] = spanOf(p).map(ms => (ms - from) / HOUR);
          let before = null;
          for (const ms of beads(p, p.near ? 500 : 64)) {
            const here = [...placeAt(p, ms), (ms - from) / HOUR];
            if (before) data.push(...before, ...here, a, b, who);
            before = here;
          }
        });
        card.set(new Float32Array(data));
      }
      layer.chosen = chosen;
      way = chosen ? beads(chosen, chosen.near ? 1100 : 260).map(ms => [ms, placeAt(chosen, ms)]) : [];
      studio.touch();
    },
    /** How many are closer than so many km at a moment. */
    within: (km, ms) => cast.reduce((n, p) => n + (len(placeAt(p, ms) ?? [Infinity, 0, 0]) < km), 0),

    /** Before anything is drawn: how much of all this is in the picture. */
    prepare(f) {
      const dt = clamp(f.seconds - last, 0, 0.1);
      last = f.seconds;
      const toward = (x, goal, seconds) => (f.calm ? goal : x < goal ? Math.min(goal, x + dt / seconds) : Math.max(goal, x - dt / seconds));
      fade = toward(fade, +layer.on, layer.on ? 1.6 : 0.6);
      alone = toward(alone, +!!layer.chosen, 0.8);
      f.flybys = cast.length ? smooth(0, 1, fade) * f.space * smooth(0.6, 1, f.k) : 0;
    },
    draw(f) {
      seen.length = 0;
      if (!f.flybys) return;
      const home = earth(f.ms),
        lines = lineBatch(f.px.ratio),
        dots = [],
        others = f.flybys * lerp(1, 0.14, smooth(0, 1, alone));
      drawRings(f, home, lines);
      card.trails(f, {
        eye: sub(f.eye, home),
        now: (f.ms - from) / HOUR,
        lasts: layer.lasts,
        color: COLOR,
        fade: others,
        skip: layer.chosen ? cast.indexOf(layer.chosen) : -1,
      });
      drawOthers(f, home, lines, dots, others);
      if (layer.chosen) drawChosen(f, home, lines, dots);
      draw.drawLines(f, lines.list);
      card.dots(f, dots);
    },
    /** What is under the mouse or a finger. */
    pick(f, x, y, reach) {
      if (!f.flybys || f.flybys < 0.5) return null;
      let best = null,
        near = reach;
      for (const s of seen) {
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < near) [best, near] = [s.des, d];
      }
      return best;
    },
    spotOf: (f, des) => seen.find(s => s.des === des) ?? null,
  };

  /** The place on a ring that is lowest in the picture, for its name. If that is down where the big sentence and the clock are, take the highest. */
  const forName = (f, points) => {
    const seen = points.map(p => !f.hidden(p) && f.screen(p)).filter(Boolean);
    if (!seen.length) return null;
    const low = seen.reduce((a, b) => (b.y > a.y ? b : a));
    return low.y < f.px.h / f.px.ratio * 0.74 ? low : seen.reduce((a, b) => (b.y < a.y ? b : a));
  };
  function drawRings(f, home, lines) {
    rings ??= [...RINGS.map(([far, text]) => ({ far: far * LUNAR, text, points: ring(far * LUNAR, UPS.sun) })), { far: STILL, text: 'TV satellites', points: ring(STILL, UPS.earth) }];
    for (const { far, text, points } of rings) {
      const size = f.pixels(far, f.dist), // how wide it is in the picture
        still = far === STILL,
        show = f.flybys * smooth(50, 90, size) * smooth(3200, 1500, size) * (still ? smooth(0, 1, alone) * +(layer.chosen?.km < 1.6e5) : 1);
      if (show < 0.02) continue;
      const there = points.map(p => f.rel(add(home, p)));
      lines.path(there, still ? [...PALE, 0.55 * show] : [1, 1, 1, 0.2 * show]);
      const on = forName(f, there);
      if (on) f.label({ id: 'far' + far, x: on.x, y: on.y + 3, text, kind: 'ring', rank: still ? 12 : 8, fade: show });
    }
  }

  function drawOthers(f, home, lines, dots, others) {
    const all = [];
    for (const p of cast) {
      const at = p === layer.chosen ? null : placeAt(p, f.ms);
      if (at) all.push({ p, at, km: len(at) });
    }
    all.sort((a, b) => a.km - b.km);
    all.forEach(({ p, at, km }, i) => {
      const there = f.rel(add(home, at)),
        [begins, ends] = spanOf(p),
        whole = smooth(0, 0.1, (f.ms - begins) / (ends - begins)) * smooth(0, 0.1, (ends - f.ms) / (ends - begins)),
        light = others * whole * smooth(14, 10, km / LUNAR),
        near = smooth(1.6, 0.8, km / LUNAR);
      if (light < 0.02) return;
      // A thread down to the plane of the Earth's path, so that one can tell what is above it and what is below.
      const foot = sub(at, mul(UPS.sun, dot(at, UPS.sun))),
        deep = smooth(1.2e6, 3.5e6, f.dist);
      lines.add(there, f.rel(add(home, foot)), [1, 1, 1, 0.13 * light * deep]);
      dots.push(...there, lerp(11, 18, near), ...mix(COLOR, LIGHTER, near), light);
      const on = !f.hidden(there) && f.screen(there);
      if (!on || light < 0.4 * f.flybys) return;
      seen.push({ des: p.des, ...on });
      if (i < NAMED && km < 10.5 * LUNAR) f.label({ id: 'flyby' + p.des, ...on, text: p.name || p.first, kind: 'flyby', rank: 9 - i * 0.4, fade: light, act: { flyby: p.des } });
    });
  }

  /** The whole way of the one that is open: what lies behind it is bright, what is to come is thin. */
  function drawChosen(f, home, lines, dots) {
    const p = layer.chosen,
      show = f.flybys * smooth(0, 1, alone),
      at = placeAt(p, f.ms),
      [, ends] = spanOf(p),
      over = f.ms >= ends,
      whole = p.near ? 0.3 : 0.34, // how bright all of it is
      light = ms => (ms > f.ms ? whole : whole + (0.95 - whole) * Math.exp(-(f.ms - ms) / HOUR / layer.lasts));
    let before = null;
    const to = (ms, where) => {
      const here = [ms, f.rel(add(home, where))];
      if (before) {
        const ahead = before[0] >= f.ms;
        lines.add(before[1], here[1], [...(ahead ? COLOR : LIGHTER), show * light((before[0] + ms) / 2)], { width: ahead ? 1.4 : 2.2 });
      }
      before = here;
    };
    for (const [ms, where] of layer.riding ? [] : way) {
      if (at && before && before[0] < f.ms && ms > f.ms) to(f.ms, at);
      to(ms, where);
    }
    if (layer.fall) drawFall(f, home, lines, dots, show, over);
    else if (layer.mark && !layer.riding) {
      const there = f.rel(add(home, placeAt(p, p.at))),
        on = !f.hidden(there) && f.screen(there),
        near = at ? len(sub(at, placeAt(p, p.at))) / f.dist : 1; // while it is there itself, its own name is enough
      if (on) f.label({ id: 'closest', ...on, text: layer.mark, kind: 'nearest', rank: 17, fade: show * lerp(0, 1, smooth(0.02, 0.05, near)) });
    }
    if (!at || layer.riding) return;
    const there = f.rel(add(home, at)),
      on = !f.hidden(there) && f.screen(there),
      high = len(at) - EARTH_R;
    if (!over || !layer.fall) dots.push(...there, 24, ...LIGHTER, show);
    if (on) {
      seen.push({ des: p.des, ...on });
      if (!over || !layer.fall) f.label({ id: 'flyby' + p.des, ...on, text: p.name || p.first, kind: 'flyby', rank: 30, fade: show, on: true, act: { flyby: p.des } });
    }
    // The line to the ground, and how long it is.
    if (high < 300) return;
    const foot = mul(unit(at), EARTH_R),
      middle = f.screen(f.rel(add(home, mix(foot, at, 0.5)))),
      long = f.pixels(high / 2, f.dist);
    lines.add(f.rel(add(home, foot)), there, [1, 1, 1, 0.42 * show]);
    if (middle && long > 26) f.label({ id: 'high', ...middle, text: distance(high < 1e5 ? Math.round(high / 100) * 100 : Math.round(high / 1000) * 1000), kind: 'far', rank: 26, fade: show * smooth(26, 40, long) });
  }

  /** The last seconds of one that hits: it lights up in the air, and is gone. The place stays marked. */
  function drawFall(f, home, lines, dots, show, over) {
    const p = layer.chosen,
      { lat, lon, text } = layer.fall,
      [, ends] = spanOf(p),
      end = placeAt(p, ends);
    // The clock has stopped by then, so the flash goes by the time on the page.
    if (!over) layer.struck = null;
    else layer.struck ??= f.seconds;
    const since = over ? f.seconds - layer.struck : 0,
      flash = over ? Math.exp(-since * 1.1) : smooth(-9e3, 0, f.ms - ends) * 0.8;
    let before = null;
    for (let t = -14; t <= 0; t += 0.5) {
      const where = placeAt(p, ends + t * 1000);
      if (ends + t * 1000 > f.ms || len(where) - EARTH_R > GLOWS + 10) continue;
      const there = f.rel(add(home, where));
      if (before) lines.add(before, there, [1, 0.94, 0.8, show * Math.exp(-since * 0.45) * lerp(0.15, 1, (t + 14) / 14)], { width: 2.6 });
      before = there;
    }
    if (flash > 0.01) dots.push(...f.rel(add(home, end)), -(60 + 200 * flash), 1, 0.9, 0.7, show * Math.min(1, flash * 1.4));
    if (!over) return;
    const spot = f.rel(add(home, mul(apply(earthTurn(f.ms), ground(lat, lon)), 1.0004))),
      on = !f.hidden(mul(spot, 0.99999)) && f.screen(spot);
    dots.push(...spot, 15, ...LIGHTER, show);
    if (on) f.label({ id: 'fell', ...on, text, kind: 'nearest', rank: 28, fade: show, on: true });
  }
  return layer;
}
