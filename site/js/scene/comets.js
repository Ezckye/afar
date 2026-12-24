// Comets. All of them together are small streaks of light around the Sun, which point away from it. One by itself has the whole of its path, a
// head, and a tail of dust and one of gas. It can also stand in the sky over a place on the ground, as it did, or as it will.
import { AU, DAY } from '../astro.js';
import { DEG, add, clamp, dot, len, lerp, mul, smooth, sub, unit } from '../math.js';
import { MOST, comets } from '../gl/comets.js';
import { airAt, awake, brightness, dustOf, pathFor, stateOf, turnOf, windAt } from '../comets.js';
import { UPS } from '../camera.js';
import { lineBatch } from './frame.js';

/** Small ones are drawn in the color of ice, their tails a little bluer, and the path of the one that is open is lighter. */
export const COLOR = [0.62, 0.86, 1];
const TAIL = [0.45, 0.7, 1],
  LIGHTER = [0.86, 0.95, 1],
  /** How far out they are drawn at all, and up to where each frame works out where they are. Farther out they hardly move. */
  FAR = 60 * AU,
  CLOSE = 8 * AU,
  /** Every so many frames, those that are far out get their turn. */
  TURNS = 16,
  /** The path of Jupiter. Nearly everything that a comet does, it does inside of it. */
  JUPITER = 5.2 * AU,
  /** Without a look of its own, a comet that comes back often has little dust left, and one that is new has plenty. */
  WORN = { dust: 0.4, gas: 0.6, span: 90 },
  FRESH = { dust: 0.8, gas: 0.7, span: 90 };

export const lookOf = c => c.look ?? (c.path.round < 200 * 365.25 * DAY ? WORN : FRESH);
/** How strong its tails are, from how bright it would look from one au away: 1 for a great comet that is next to the Sun. */
const strengthOf = h => clamp(10 ** (-0.16 * (h + 1)), 0.02, 1.3);

export function cometLayer(studio) {
  const { gl, draw } = studio;
  let card = null, // the drawing program
    list = [],
    places = new Float64Array(0), // where each was when it was last worked out: x, y, z
    far = new Float64Array(0), // and how far from the Sun. Infinity for one that is gone
    fade = 0,
    alone = 0, // how far the others have made way
    star = null, // the one that has its tails in this frame, and how far they have come out
    out = 0,
    sky = 0, // how far the one over the ground has come out
    last = 0,
    turn = 0,
    dusted = null, // what the dust was last worked out for
    dust = null;
  const seen = [], // where the dots of the last frame were: { key, x, y }
    many = new Float32Array(MOST * 12),
    lines = new Map(); // the shapes of paths, by path

  const layer = {
    /** Are they asked for? They come and go slowly. */
    on: false,
    /** The one that is drawn with its tails, or null. */
    star: null,
    /** The ones whose whole paths are drawn. */
    paths: [],
    /** The one that is open. */
    chosen: null,
    /** Whether all others are worth a look too. If not, they make way. */
    others: true,
    /** Whether the star of the show also stands in the sky over the ground. */
    above: false,
    /** What a comet is called on the picture. */
    nameOf: c => c.name,
    /** The ones that always have their names, if they are near enough to the Sun. */
    named: () => false,
    /** What the mark says at the place where the open one is closest to the Sun. Empty for none. */
    mark: '',
    get fade() {
      return fade;
    },
    get busy() {
      return fade !== +layer.on || alone !== +!layer.others || sky !== +layer.above || star !== layer.star || out !== +!!star;
    },
    /** All of them, as from readComets. */
    set(all) {
      card ??= comets(gl);
      list = all;
      places = new Float64Array(all.length * 3);
      far = new Float64Array(all.length).fill(-1);
      studio.touch();
    },
    find: key => list.find(c => c.key === key) ?? null,
    /** Where one is, for the camera. Its key follows `comet:`. */
    where(key, ms) {
      const c = star?.key === key ? star : layer.find(key);
      return c && stateOf(c, ms).slice(0, 3);
    },
    /** How many are inside the path of Jupiter at a moment. */
    inside(ms) {
      if (far[0] === -1) follow(ms); // nothing has been drawn yet
      return far.reduce((n, r) => n + (r >= 0 && r < JUPITER), 0);
    },

    /** Before anything is drawn: how much of all this is in the picture. */
    prepare(f) {
      const dt = clamp(f.seconds - last, 0, 0.1);
      last = f.seconds;
      const toward = (x, goal, seconds) => (f.calm ? goal : x < goal ? Math.min(goal, x + dt / seconds) : Math.max(goal, x - dt / seconds));
      fade = toward(fade, +layer.on, layer.on ? 1.8 : 0.6);
      alone = toward(alone, +!layer.others, 0.8);
      sky = toward(sky, +layer.above, 1.6);
      // Only one of them has its tails at a time. The last one fades before the next one comes.
      if (star !== layer.star && !out) star = layer.star;
      out = toward(out, +(star === layer.star && !!star), 0.5);
      f.comets = list.length ? smooth(0, 1, fade) * f.space * smooth(0.6, 1, f.k) : 0;
      f.crowd = f.comets * (1 - smooth(0, 1, alone)); // among so many dots, the stars behind them make way
      if (card && !fade && !sky) card.tidy();
    },
    draw(f) {
      seen.length = 0;
      if (!f.comets) return;
      const batch = lineBatch(f.px.ratio);
      for (const c of layer.paths) drawPath(f, c, batch);
      drawMany(f, batch);
      draw.drawLines(f, batch.list);
      if (star && out) drawStar(f);
    },
    /** The one that is open, over a place on the ground, as large and as bright as it is from there. */
    drawInSky(f, here) {
      const c = star;
      if (!c || !sky || !f.ground) return;
      const [x, y, z, ...speed] = stateOf(c, f.ms),
        at = [x, y, z],
        way = sub(at, here.site),
        away = len(way),
        high = dot(way, here.up) / away,
        air = airAt(Math.asin(high) * DEG),
        mag = brightness(c, len(at) / AU, away / AU, turnOf(at, here.site)),
        // Thick air takes some of its light, dusk hides it behind its own, and so does the Moon.
        clear = 10 ** (-0.12 * Math.min(12, air - 1)) * (1 - smooth(0, 0.8, f.daylight)) ** 2 * (1 - 0.6 * f.moonlight),
        show = smooth(0, 1, sky) * out * f.ground * smooth(0, 0.02, clear),
        glow = 10 ** (-0.4 * mag) * (away / 1e6) ** 2,
        on = f.screen(mul(way, 1 / away));
      if (show < 0.01 || high < -0.35) return;
      paint(f, c, [...at, ...speed], {
        at: mul(way, 1 / away),
        scale: 1 / away,
        away: 1,
        dust: 4e-3 * glow * clear,
        gas: 0.16 * Math.sqrt(strengthOf(awake(c, len(at)))) * clear,
        head: clear,
        fade: show,
        least: lerp(9, 24, smooth(6, -2, mag)),
        depth: 160,
        hide: new Float32Array(8),
        core: smooth(7, 3, mag),
      });
      if (on && high > 0.02) f.label({ id: 'comet' + c.key, x: on.x, y: on.y, text: layer.nameOf(c), kind: 'comet', rank: 28, fade: smooth(0, 1, sky) * out * f.ground, on: true });
    },
    /** What is under the mouse or a finger. */
    pick(f, x, y, reach) {
      if (!f.comets || f.comets < 0.5) return null;
      let best = null,
        near = reach;
      for (const s of seen) {
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < near) [best, near] = [s.key, d];
      }
      return best;
    },
    spotOf: (f, key) => seen.find(s => s.key === key) ?? null,
  };

  /** Where all of them are. The ones that are far from the Sun take turns. */
  function follow(ms) {
    turn = (turn + 1) % TURNS;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (far[i] > CLOSE && far[i] < Infinity && i % TURNS !== turn && !layer.paths.includes(c)) continue;
      if (ms > c.gone) {
        // Whoever turns back the clock wants to see it again.
        far[i] = Infinity;
        continue;
      }
      if (far[i] === Infinity) far[i] = -1;
      const s = stateOf(c, ms);
      places[i * 3] = s[0];
      places[i * 3 + 1] = s[1];
      places[i * 3 + 2] = s[2];
      far[i] = Math.hypot(s[0], s[1], s[2]);
    }
  }
  function drawMany(f, batch) {
    follow(f.ms);
    const others = f.comets * lerp(1, 0.3, smooth(0, 1, alone)),
      names = [],
      deep = f.comets * smooth(1e8, 5e8, f.dist);
    let n = 0;
    for (let i = 0; i < list.length && n < MOST; i++) {
      const c = list[i],
        r = far[i],
        own = layer.paths.includes(c), // its path is drawn, so it is not one of the crowd
        less = c === star ? 1 - out : 1; // it will be drawn with its tails instead
      if (r < 0 || r === Infinity || (r > FAR && !own) || !less) continue;
      const h = awake(c, r),
        near = smooth(7 * AU, 4.6 * AU, r),
        big = smooth(15, 3, h),
        // What nobody can see from here is only a hint of a dot. What wakes up is bright.
        light = less * (own ? f.comets : others * lerp(0.13, lerp(0.5, 1, big), near) * smooth(FAR, 20 * AU, r));
      if (light < 0.02) continue;
      const at = [places[i * 3], places[i * 3 + 1], places[i * 3 + 2]],
        there = f.rel(at),
        // Its tail points away from the Sun, whichever way it goes. Next to another one that we look at, it stays small.
        long = Math.min(clamp(4.6e7 * 10 ** (-0.06 * (h - 5)), 0, 1.1e8) * smooth(4.5 * AU, 2.6 * AU, r) * Math.min(1, r / 2e7), f.dist * 0.07),
        o = n * 12;
      many.set(there, o);
      many[o + 3] = (own ? 6 : lerp(3.2, lerp(4.8, 9, big), near)) * f.px.ratio;
      for (let j = 0; j < 3; j++) many[o + 4 + j] = (at[j] / r) * long * f.scale;
      many.set([...COLOR, light], o + 8);
      n++;
      if (r > JUPITER * 1.35 && !own) continue;
      const on = !f.hidden(there) && f.screen(there);
      if (!on) continue;
      seen.push({ key: c.key, ...on });
      if (own || (c.known && alone < 0.5)) names.push({ c, on, there, at, light, show: own ? light : less * others * lerp(0.6, 1, big), h: h - (own ? 99 : layer.named(c, f.ms) ? 9 : 0) });
    }
    names.sort((a, b) => a.h - b.h);
    names.slice(0, layer.others ? 12 : 4).forEach(({ c, on, there, at, light, show }, i) => {
      // A thread down to the plane of the Earth's path tells what is above it and what is below.
      batch.add(there, f.rel(sub(at, mul(UPS.sun, dot(at, UPS.sun)))), [1, 1, 1, 0.12 * light * deep]);
      f.label({ id: 'comet' + c.key, ...on, text: layer.nameOf(c), kind: 'comet', rank: 10 - i * 0.3, fade: show, act: { comet: c.key } });
    });
    card.many(f, many, n, TAIL);
  }

  /** The shape of a path, from where it comes within `reach` of the Sun until it leaves again, or all around: [angle from its closest place, place]. */
  function shapeOf(p, reach) {
    const wide = p.q * (1 + p.e),
      whole = p.e < 1 && wide / (1 - p.e) < reach,
      most = whole ? Math.PI : Math.acos(clamp((wide / reach - 1) / p.e, -1, 1)),
      steps = 220;
    return Array.from({ length: steps + 1 }, (_, i) => {
      const a = most * (2 * (i / steps) - 1),
        r = wide / (1 + p.e * Math.cos(a));
      return [a, add(mul(p.near, r * Math.cos(a)), mul(p.on, r * Math.sin(a))), whole ? 1 : smooth(reach, reach * 0.55, r)];
    });
  }
  /** Behind it, its path is bright. Ahead, it is thin. */
  function drawPath(f, c, batch) {
    const p = pathFor(c, f.ms),
      // Steps of half as much again, so that the shape doesn't change all the time.
      reach = 1.5 ** Math.ceil(Math.log(clamp(1.5 * f.dist, Math.max(2.4 * AU, p.q * 2.2), 90 * AU)) / Math.log(1.5)),
      id = `${c.key} ${p.tp} ${reach}`;
    let shape = lines.get(id);
    if (!shape) {
      if (lines.size > 40) lines.clear();
      lines.set(id, (shape = shapeOf(p, reach)));
    }
    const s = stateOf(c, f.ms),
      at = s.slice(0, 3),
      now = Math.atan2(dot(at, p.on), dot(at, p.near)),
      show = f.comets,
      gone = f.ms > c.gone;
    let before = null;
    for (const [a, where, there] of shape) {
      const here = f.rel(where);
      if (before) {
        const ahead = a > now;
        if (!(ahead && gone)) batch.add(before, here, [...(ahead ? COLOR : LIGHTER), show * there * (ahead ? 0.34 : lerp(0.36, 0.9, Math.exp((a - now) * 1.6)))], { width: ahead ? 1.3 : 1.9 });
      }
      before = here;
    }
    if (!layer.mark || c !== layer.chosen) return;
    const closest = mul(p.near, p.q),
      there = f.rel(closest),
      on = !f.hidden(there) && f.screen(there),
      apart = len(sub(at, closest)) / f.dist, // while it is there itself, its own name is enough
      sun = f.screen(f.rel([0, 0, 0]));
    if (on) f.label({ id: `nearest${c.key}`, ...on, left: sun && on.x < sun.x, text: layer.mark, kind: 'nearest', rank: 17, fade: show * smooth(0.02, 0.06, apart) });
  }

  /** The one with the tails. */
  function drawStar(f) {
    const c = star,
      s = stateOf(c, f.ms),
      at = s.slice(0, 3),
      there = f.rel(at),
      away = len(there),
      h = awake(c, len(at)),
      strong = strengthOf(h),
      // Close up, the lens stops down, so that there is still something to see next to the head.
      stop = lerp(0.22, 1, smooth(4e7, 5e8, f.dist)),
      on = !f.hidden(there) && f.screen(there);
    paint(f, c, s, { at: there, scale: f.scale, away, dust: 260 * strong * stop, gas: 0.085 * Math.sqrt(strong), fade: f.comets * out, least: lerp(12, 30, smooth(12, 0, h)), depth: 120, hide: f.hide, core: 1 });
    if (!on) return;
    seen.push({ key: c.key, ...on });
    f.label({ id: 'comet' + c.key, ...on, text: layer.nameOf(c), kind: 'comet', rank: 30, fade: f.comets * out, on: true, act: { comet: c.key } });
  }
  /**
   * `at` is where its head is, from the eye, `away` how far that is, and `scale` how long a km is, all in the same units. `least` is how large the
   * glow of its head is at least, in pixels, and `head` how much of its light gets here.
   */
  function paint(f, c, state, { at, scale, away, dust: light, gas, head = 1, fade, least, depth, hide, core }) {
    const look = lookOf(c),
      here = state.slice(0, 3),
      r = len(here),
      over = f.ms > c.gone,
      h = awake(c, r),
      sun = unit(here),
      stamp = `${c.key} ${Math.round(f.ms / 6e5)} ${r > AU ? '' : f.ms}`;
    if (look.dust && stamp !== dusted) {
      dusted = stamp;
      dust = dustOf(ms => stateOf(c, ms), f.ms, { span: look.span, rays: look.rays, until: c.gone }, dust ?? undefined);
      card.setDust(dust);
    }
    const cloud = 2.2e6 * 10 ** (-0.05 * Math.max(-2, h)); // how large the cloud around it is, in km
    card.draw(f, {
      at,
      mega: 1e6 * scale,
      sunward: mul(here, -1e-6),
      front: [-dot(sun, f.right), -dot(sun, f.up)],
      dust: f.ms > c.gone + look.span * DAY ? 0 : light * look.dust,
      tail: mul(unit(windAt(state)), 0.42 * AU * 10 ** (-0.09 * (h + 1)) * scale),
      gas: over || r > 4 * AU ? 0 : gas * look.gas * smooth(4 * AU, 2.2 * AU, r),
      flow: (f.ms / DAY) * 2 % 4096,
      seed: c.at % 97,
      wide: Math.min(320, Math.max(least, f.pixels(cloud * scale, away))),
      core: lerp(1, 1.7, smooth(8, 0, h)) * core,
      green: over ? 0 : head * look.gas * smooth(16, 6, h) * smooth(4 * AU, 1.5 * AU, r),
      pale: over ? 0 : head * lerp(0.25, 1, smooth(14, 4, h)),
      fade,
      depth,
      hide,
    });
  }
  return layer;
}
