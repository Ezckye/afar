// Among the stars. Far enough out the Sun is one of them, each has its own distance, and the constellations come apart.
import { UPS } from '../camera.js';
import { LY, ONLY_LISTED, seenFrom, sunFrom } from '../stars.js';
import { add, sub, mul, dot, cross, unit, len, clamp, lerp, smooth, spin } from '../math.js';
import { num } from '../words.js';
import { lineBatch, DASHED } from './frame.js';
import { WAVES, glowOf } from './light.js';

/** Where our own solar system ends for the eye and the stars begin: how far from the Sun, in km. */
const LEAVING = [1.5e11, 1e12];
/** Rings around the Sun to tell how far things are, in light-years, in the plane of the Galaxy. */
const RINGS = [
  [7 / 365.25, '1 light-week'],
  [1 / 12, '1 light-month'],
  ...[1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 1e4].map(ly => [ly, ly === 1 ? '1 light-year' : `${num(ly)} light-years`]),
];
/** Our neighbors are the stars up to this many light-years from the Sun. */
const NEXT_DOOR = 17;
const PLANE = [0, 1].map(i => (i ? cross(UPS.galaxy, unit(cross(UPS.galaxy, [0, 0, 1]))) : unit(cross(UPS.galaxy, [0, 0, 1])))),
  PALE = [0.8, 0.88, 1],
  SUNNY = [1, 0.96, 0.86],
  /** Sunlight that the Earth has thrown back. */
  SUNLIT = [1, 0.86, 0.6];

/** How much more of each color there is when it gets a little hotter: the light grows with the heat to this power. */
const lawOf = kelvin =>
  WAVES.map(nm => {
    const x = 1.4388e7 / nm / kelvin;
    return x / (1 - Math.exp(-x));
  });
/**
 * What the surface of a star probably looks like. `letter` is its class, `kelvin` how hot it is, and `giant` whether it has swollen up, from 0
 * to 1. A small star is covered in thousands of cells of boiling gas, and a giant in only a few. Cool ones have dark spots, and those that
 * never caught fire have clouds. `rough` and `spots` change the heat, and the light follows from that.
 */
export function lookOf({ letter, kelvin = 5000, giant = 0, radius, flat = 0 }) {
  const look = { radius, flat, hue: glowOf(kelvin), law: lawOf(Math.max(kelvin, 2400)), limb: [0.4, 0.5, 0.64], cells: 46, rough: 0.07, spots: 0, bands: 0, power: 1.5, halo: 1, wild: 0, soft: 0, flames: 0.5 };
  if ('OBA'.includes(letter)) Object.assign(look, { limb: [0.42, 0.34, 0.26], cells: 56, rough: 0.06, power: 1.9, halo: 1.5, flames: 0 });
  else if (letter === 'W') Object.assign(look, { rough: 0.3, cells: 7, power: 2.4, halo: 2.4, wild: 1, soft: 0.5, flames: 0 });
  else if (letter === 'D') Object.assign(look, { limb: [0.42, 0.34, 0.26], rough: 0, power: 2.8, halo: 1.8, flames: 0 });
  else if (letter === 'L') Object.assign(look, { hue: [1, 0.17, 0.035], law: [3, 5, 7], limb: [0.6, 0.9, 1.1], rough: 0, bands: 0.85, power: 0.8, halo: 0.4, flames: 0 });
  else if (letter === 'T') Object.assign(look, { hue: [0.9, 0.16, 0.3], law: [2.6, 4, 3.4], limb: [0.7, 1, 0.9], rough: 0, bands: 0.9, power: 0.42, halo: 0.25, flames: 0 });
  else if (letter === 'Y') Object.assign(look, { hue: [0.62, 0.24, 0.4], law: [2, 2.4, 2], limb: [0.8, 1, 0.95], rough: 0, bands: 0.9, power: 0.2, halo: 0.08, flames: 0 });
  else if (giant) Object.assign(look, { hue: glowOf(kelvin * lerp(1, 0.88, giant)), limb: [0.5, 0.8, 1.1], cells: lerp(17, 2.6, giant), rough: lerp(0.09, 0.23, giant), power: lerp(1.4, 1, giant), halo: lerp(1, 0.9, giant), wild: 1, soft: giant * 0.5, flames: 0.5 * (1 - giant) });
  else if (letter === 'G') Object.assign(look, { spots: 0.3 });
  else if (letter === 'K') Object.assign(look, { limb: [0.46, 0.64, 0.86], spots: 0.6 });
  else if ('MCS'.includes(letter)) Object.assign(look, { limb: [0.5, 0.8, 1.05], cells: 40, spots: 1, power: 1.25, halo: 0.85, flames: 0.8 });
  return look;
}

export function amongLayer(studio, sky) {
  const { draw, suns, bubble } = studio;
  /** Which star each corner of a constellation's lines is. Worked out once, when the stars first come apart. */
  let shapes = null;
  function findShapes() {
    const bright = sky.stars.findIndex(s => s.mag > 6.6),
      stars = sky.stars.slice(0, bright < 0 ? undefined : bright);
    const starAt = dir => {
      let best = -1,
        most = Math.cos(0.008);
      stars.forEach((s, i) => {
        const d = s.dir[0] * dir[0] + s.dir[1] * dir[1] + s.dir[2] * dir[2];
        if (d > most) [best, most] = [i, d];
      });
      return best;
    };
    return sky.constellations.map(c => {
      const rays = c.rays.map(ray => ray.map(dir => ({ dir, i: starAt(dir) }))),
        corners = [...new Set(rays.flat().filter(p => sky.stars[p.i]?.ly).map(p => p.i))],
        far = corners.map(i => sky.stars[i].ly).sort((a, b) => a - b),
        usual = far[far.length >> 1] ?? 300, // for the few whose distance nobody knows
        // One star many times as far as the others would leave them all in a heap.
        reach = Math.min(far.at(-1) ?? usual, 4 * usual);
      return { rays, stars: corners.sort((a, b) => sky.stars[a].ly - sky.stars[b].ly), usual, reach, middle: mul(unit(corners.reduce((sum, i) => add(sum, sky.stars[i].dir), c.dir)), reach * 0.52) };
    });
  }
  /** How long a star that the light has just passed goes on shining brighter: for so many more light-years. */
  const flashOf = ({ whole }) => Math.max(whole * 0.022, 0.05);
  const corner = ({ dir, i }, usual) => sky.at(i) ?? mul(dir, usual);
  let left = false; // whether we set out from the Sun's own place, as if it and its planets weren't there
  const lifted = new Map(); // how bright the stars around us are drawn, where that is brighter than they would look

  const layer = {
    /** What the stars look like that we have been to, by their place in the list. See lookOf. */
    looks: new Map(),
    /** Stars with a name: [star, text]. */
    names: [],
    /** Draw the constellations all the time. Otherwise they are only there near the Sun, where they still have their shapes. */
    lines: false,
    /**
     * Light on its way out from the Earth: { reach, whole, marks, rings }. `reach` is how many light-years it has come so far, and `whole` how many
     * it will. `marks` are the stars to name once it has passed them: { i, ly, text }, and `rings` circles to measure it by: [light-years, text].
     * Null if there is none. See app/born.js.
     */
    light: null,
    shapeOf: i => (shapes ??= findShapes())[i],
    /** Things in space whose names start with "star:" or "shape:": where they are, in km, and how large. */
    where(key) {
      const [kind, i] = key.split(':'),
        at = kind === 'star' ? sky.at(+i) : layer.shapeOf(+i)?.middle;
      return at && mul(at, LY);
    },
    radiusOf: key => (key?.startsWith('star:') ? (layer.looks.get(+key.slice(5))?.radius ?? 5e5) : 0),

    /** What the rest of the frame needs to know: how far out among the stars we are, and what that does to them. `focus` is what we look at. */
    prepare(f, focus) {
      const eye = mul(f.eye, 1 / LY),
        wide = f.dist / LY; // how much of space we are looking at
      if (!/^(star|shape|exo|life):/.test(focus)) left = false;
      else if (len(f.eye) < 3e5) left = true;
      f.home = left ? 0 : /^(wake|post):/.test(focus) ? 1 : 1 - smooth(...LEAVING, len(f.eye)); // where the Earth was long ago, the Sun is still the one that shines, and it is for whoever looks at a long ray of radio
      f.among = (1 - f.sky) * (1 - f.home);
      f.starry = null;
      if (!f.among) return;
      // One that has planets is drawn together with them, as soon as we get close. See exo.js.
      const own = f.exo?.away < 0.05 ? f.exo.twin : -1,
        close = sky.near(eye, 0.6).filter(([i]) => i !== own),
        near = smooth(0.6, 0.03, Math.min(close[0]?.[1] ?? 1, f.exo?.away ?? 1));
      // Whatever is right next to us is placed with care, because a graphics card can't count that finely. The nearest is last.
      f.visits = close
        .filter(([, away]) => away < 0.05)
        .slice(0, 3)
        .reverse()
        .map(([i, away]) => {
          const look = layer.looks.get(i),
            at = f.rel(mul(sky.at(i), LY)),
            radius = look ? look.radius * f.scale : 0;
          return { i, away, look, at, radius, size: look ? f.pixels(radius, len(at)) : 0 };
        });
      f.starry = {
        // Most stars are far too faint to see. As long as we look at a small part of space, lift them: everything fainter than the second number
        // gets closer to it, as far away as the first. See gl/marks.js.
        uFaint: [f.among * (1 - near) * Math.min(wide, 200) * 2.4 * (f.life?.out ?? 1), lerp(2.2, 8, smooth(40, 200, wide))],
        uZoom: 0.35 + 1.5 * Math.log2(1 + wide / 260) - 1.6 * near,
        uSkip: [...[0, 1, 2].map(n => f.visits[n]?.i ?? -1), own],
        uLight: layer.light ? [layer.light.reach, flashOf(layer.light)] : [0, 0],
      };
      f.next = near; // to a star
      f.eyeAt = eye;
      const large = f.visits.findLast(v => v.size > 1);
      if (large) f.hide.set([...large.at, large.radius * (1 - (large.look.flat ?? 0) / 2)]);
    },
    draw(f, chosen) {
      const fade = f.among * (1 - f.deep), // farther out, all of them are one small patch of our Galaxy
        { eyeAt: eye, next: near } = f,
        wide = f.dist / LY,
        open = (1 - near) * fade;
      lifted.clear();
      if (open > 0.02 && !f.disc) {
        const lines = lineBatch(f.px.ratio);
        if (layer.light) drawLight(f, lines, eye, open);
        else if (!f.life) drawRings(f, lines, eye, open * (chosen?.shape === undefined ? 1 : 0.4));
        if (!f.life) drawNeighbors(f, lines, chosen?.shape === undefined ? open * smooth(110, 40, wide) : 0, layer.light ? 0 : smooth(80, 34, wide) * smooth(6, 14, wide) * (1 - f.voyage)); // one way is enough
        drawShapes(f, lines, eye, open, chosen?.shape);
        draw.drawLines(f, lines.list);
      }
      drawSun(f, eye, fade);
      for (const v of f.visits) drawVisited(f, v, fade);
      nameThem(f, eye, wide, near, fade * (1 - Math.max(f.exo?.plan ?? 0, f.exo?.map > 0.5 && near < 0.5 ? 1 : 0)), chosen);
    },
    /** The star under a point of the picture, or the Sun. */
    pick(f, x, y, reach) {
      const { eyeAt: eye } = f,
        most = 6.4 + (f.starry.uZoom ?? 0),
        here = f.visits.findLast(v => v.size > 1)?.i,
        [crowd, least] = f.starry.uFaint;
      let best = null,
        score = 1;
      const consider = (found, dir, seen) => {
        const at = !f.hidden(dir, true) && f.screen(dir),
          d = at ? Math.hypot(at.x - x, at.y - y) / reach : 2,
          s = d * 0.7 + clamp((seen - 1) / 7) * 0.28;
        if (d < 1 && s < score) [best, score] = [found, s];
      };
      if (len(eye) > 1e-3) consider({ world: 'sun' }, mul(eye, -1), 0);
      sky.stars.forEach((s, i) => {
        if (i === here || !s.ly) return;
        const to = sub(sky.at(i), eye);
        if (dot(to, f.fwd) <= 0) return;
        const away = len(to);
        let seen = seenFrom(s.mag, s.ly, away);
        if (away < crowd) seen = Math.min(seen, lerp(least + (seen - least) * 0.3, seen, smooth(0.4, 1, away / crowd)));
        if (lifted.has(i)) seen = Math.min(seen, lifted.get(i));
        if (seen < most) consider({ star: i }, to, seen);
      });
      return best;
    },
    spotOf(f, { star, world }) {
      if (world === 'sun') return f.screen(mul(f.eyeAt, -1));
      const at = sky.at(star);
      return at && f.screen(sub(at, f.eyeAt));
    },
  };

  /** A circle around the Sun in the plane of the Galaxy, brighter on our side of it. Its text stands there too, a little to the right. */
  function drawRing(f, lines, eye, r, strong, { text, color = PALE, width = 1 }) {
    const n = 180,
      flat = sub(eye, mul(UPS.galaxy, dot(eye, UPS.galaxy))),
      toward = spin(unit(len(flat) ? flat : PLANE[0]), UPS.galaxy, 0.5);
    let last = null;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 2 * Math.PI,
        p = mul(add(mul(PLANE[0], Math.cos(a)), mul(PLANE[1], Math.sin(a))), r),
        at = f.rel(mul(p, LY));
      if (last) lines.add(last, at, [...color, strong * lerp(0.13, 0.42, smooth(-0.9, 0.9, dot(p, toward) / r))], { width });
      last = at;
    }
    const on = text && f.screen(sub(mul(toward, r), eye));
    if (on) f.label({ id: `ring${r}`, ...on, text, kind: 'ring', rank: 8, fade: strong });
  }
  function drawRings(f, lines, eye, fade) {
    const away = len(eye);
    for (const [r, text] of RINGS) {
      const strong = fade * smooth(0.1, 0.2, r / away) * smooth(2.4, 1.1, r / away);
      if (strong > 0.02) drawRing(f, lines, eye, r, strong, { text });
    }
  }
  /** The light of a day long ago, and circles to measure it by. */
  function drawLight(f, lines, eye, fade) {
    const { reach, rings } = layer.light,
      away = len(eye);
    if (reach > 1e-6) {
      bubble(f, { eye: mul(eye, 1 / reach), color: SUNLIT, fade, rim: 0.9 * f.px.ratio, glow: 0.07 });
      drawRing(f, lines, eye, reach, fade * 1.25, { color: SUNLIT, width: 1.1 });
    }
    for (const [r, text] of rings) {
      const strong = fade * smooth(0.02, 0.07, r / away) * smooth(1.6, 0.9, r / away) * (r <= reach ? 1 : 0.42);
      if (strong > 0.02) drawRing(f, lines, eye, r, strong, { text });
    }
  }
  /** The stars around us, brighter than they would be, and a line from each to the plane through the Sun, which shows how far above or below it they are. */
  function drawNeighbors(f, lines, fade, stems) {
    if (fade < 0.02) return;
    const points = [],
      feet = [];
    for (const [i, away] of sky.near([0, 0, 0], NEXT_DOOR)) {
      const { color, mag, ly } = sky.stars[i],
        p = sky.at(i),
        hue = color.map(v => v ** 2),
        strong = fade * smooth(NEXT_DOOR, NEXT_DOOR * 0.8, away),
        bright = Math.min(-2.4 + 0.25 * seenFrom(mag, ly, 32.6), 2.6); // next to others at the same distance
      const past = layer.light ? layer.light.reach - ly : 0,
        lit = past < 0 ? 0.3 : 1; // the light on its way has not come there yet
      points.push(...unit(f.rel(mul(p, LY))), ...hue.map(v => v * strong * lit), bright - (layer.light && past >= 0 ? 0.3 + 1.6 * Math.exp(-past / flashOf(layer.light)) : 0));
      if (strong > 0.3) lifted.set(i, bright);
      const foot = sub(p, mul(UPS.galaxy, dot(p, UPS.galaxy)));
      if (away > 13.5 || feet.some(other => len(sub(other, foot)) < 0.05)) continue; // two that belong together share theirs
      feet.push(foot);
      lines.add(f.rel(mul(p, LY)), f.rel(mul(foot, LY)), [...hue, strong * stems * 0.32], { width: 1 });
      for (const way of PLANE) lines.add(f.rel(mul(add(foot, mul(way, 0.1)), LY)), f.rel(mul(sub(foot, mul(way, 0.1)), LY)), [...PALE, strong * stems * 0.24], { width: 1 });
    }
    draw.drawMoving(f.view, points.slice(0, 7 * 160), { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uFade: 1, uTwinkle: 0, uBall: f.hide });
  }
  function drawShapes(f, lines, eye, fade, chosen) {
    if (!sky.constellations) return;
    const away = len(eye),
      together = chosen === undefined ? 0.3 * (layer.lines ? smooth(160, 20, away) : smooth(12, 1.5, away)) : 0; // farther out they would only be a tangle
    sky.constellations.forEach((c, i) => {
      const on = chosen !== undefined && c.id === sky.constellations[chosen].id;
      if (!on && !together) return;
      const { rays, usual, stars, reach } = layer.shapeOf(i);
      for (const ray of rays)
        lines.path(ray.map(p => f.rel(mul(corner(p, usual), LY))), [...PALE, (on ? 0.85 : together) * fade], { width: on ? 1.7 : 1 });
      // How we see it from here: along a line to each of its stars.
      const apart = on ? smooth(0.04, 0.3, away / reach) * fade : 0;
      if (apart) for (const s of stars) lines.add(f.rel([0, 0, 0]), f.rel(mul(sky.at(s), LY)), [...SUNNY, 0.2 * apart], { width: 1, kind: DASHED, to: 70 });
    });
  }
  /** The Sun as the star it is from here. Never too faint to see, because that is where we live. */
  function drawSun(f, eye, fade) {
    const away = len(eye);
    if (away < 1e-3) return; // we are there
    const to = mul(eye, -1 / away),
      { uZoom } = f.starry;
    draw.drawMoving(f.view, [...to, ...SUNNY.map(v => v * (f.off ? 0.3 : 1)), Math.min(sunFrom(away), 0.4 + uZoom)], { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom, uFade: fade, uTwinkle: 0, uBall: f.hide });
    const on = !f.hidden(to, true) && f.screen(to);
    if (on && f.life) {
      f.label({ id: 'home', ...on, text: '', kind: 'here', rank: 21, fade, act: { world: 'earth' } });
      f.label({ id: 'homename', x: on.x, y: on.y + 11, text: 'Earth', kind: 'world', rank: 20, fade, act: { world: 'earth' } }); // under it, because the stars of the last few years stand close by, and clear of its marker
    } else if (on) f.label({ id: 'home', ...on, text: f.off ? 'The dark Sun' : 'The Sun', kind: 'here', rank: 21, fade, act: { world: 'sun' }, ...(f.spotted?.look?.open > 0 && { sides: [' flip'] }) });
  }
  /** A star that we are next to: a point of light, and then a ball as we get closer. */
  function drawVisited(f, { i, look, at, away, radius, size }, fade) {
    const star = sky.stars[i],
      ball = smooth(0.5, 3, size);
    if (size < 26)
      draw.drawMoving(f.view, [...unit(at), ...star.color, seenFrom(star.mag, star.ly, away)], { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uFade: fade * smooth(26, 8, size), uTwinkle: 0, uBall: f.hide });
    if (!ball) return;
    // Which way it spins nobody knows, except for a few. Let each have its own.
    const own = k => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1) * 0.9,
      z = unit(add(UPS.galaxy, [own(1), own(2), own(3)])),
      x = spin(unit(cross(z, PLANE[1])), z, (f.calm ? 0 : f.seconds) * 0.02),
      y = cross(z, x),
      turn = [0, 1, 2].map(k => [x[k], y[k], z[k]]);
    suns.draw(f, { at, radius, turn, flat: look.flat, sun: [0, 0, 1], fade: ball * fade }, look);
  }
  /** Names for the stars that are bright from here, and for those next to what we look at. */
  function nameThem(f, eye, wide, near, fade, chosen) {
    if (layer.light) return nameMarks(f, eye, fade);
    if (f.life || f.disc) return; // its own stars have names, see life.js and spotted.js
    const middle = add(eye, mul(f.fwd, wide)),
      shape = chosen?.shape !== undefined && layer.shapeOf(chosen.shape),
      mine = shape ? new Set(shape.stars) : null,
      here = f.visits.findLast(v => v.size > 1)?.i,
      found = [];
    for (const [i, text] of layer.names) {
      const s = sky.stars[i];
      if (!s?.ly || i === here || (f.voyage && (f.passing.has(i) || ONLY_LISTED.test(text)))) continue;
      const p = sky.at(i),
        to = sub(p, eye);
      if (dot(to, f.fwd) <= 0) continue;
      const away = len(to),
        bright = 2.2 - 0.9 * near - seenFrom(s.mag, s.ly, away),
        close = near < 0.5 && !shape ? 3.2 * (1 - len(sub(p, middle)) / (wide * 0.62)) - s.mag * 0.004 : 0, // of two in one place, the brighter
        score = mine?.has(i) ? 6 : shape ? bright - 2 : Math.max(bright, close);
      if (score > 0) found.push({ i, text, to, score });
    }
    found.sort((a, b) => b.score - a.score);
    for (const { i, text, to, score } of found.slice(0, f.voyage ? 6 : 60)) {
      const on = !f.hidden(to, true) && f.screen(to);
      if (on) f.label({ id: 'star' + i, ...on, text, kind: 'star', rank: 3 + score, fade: fade * lerp(0.55, 1, clamp(score / 2)), act: { star: i } });
    }
  }
  /** Names for the stars that some light has passed on its way, and for the one that it gets to next. */
  function nameMarks(f, eye, fade) {
    const { reach, marks, whole } = layer.light;
    marks.forEach(({ i, ly, text, next }, n) => {
      const past = reach - ly;
      if (next ? reach < whole : past < 0) return;
      const to = sub(sky.at(i), eye),
        on = !f.hidden(to, true) && f.screen(to);
      // The newest comes first, and doesn't wait for anything.
      if (on) f.label({ id: 'star' + i, ...on, text, kind: next ? 'star' : 'star lit', rank: 14 + 8 * Math.exp((-past / whole) * 9) - n * 0.01, fade: fade * (next ? 0.6 : 1), act: { star: i } });
    });
  }
  return layer;
}
