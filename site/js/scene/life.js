// The constellation of somebody's days: lines from star to star, and from the side the light of each day on its way out to its own star, with arcs to measure it by. Which
// stars those are, and how the figure lies, is in ../life.js.
import { LY } from '../stars.js';
import { YEAR } from '../born.js';
import { arcsTo, fanOf, saidOf } from '../life.js';
import { RAD, add, cross, dot, len, lerp, mul, smooth, unit } from '../math.js';
import { DASHED, lineBatch } from './frame.js';

const GOLD = [1, 0.74, 0.34],
  PALE = [0.8, 0.88, 1],
  /** A piece of the light of a day, which goes out to all sides: so many degrees to both sides of the way to its star. */
  PIECE = 7 * RAD;

export function lifeLayer({ draw }) {
  const held = new Map(), // the last few figures, by number: a camera on its way from one to the next looks up both
    points = new Map(); // and the last few things that it looked at
  let latest = 0;
  const layer = {
    /**
     * What to show, or null: { n, lay, far, days, ago, lit }. `n` is the number of the figure, `lay` how it lies, and `far` how far it reaches, in light-years. `days` come the
     * oldest first: { i, dir, ly, gone, text, year, star }. `i` is the star, or null if the light has not come to any yet, `ly` how far that is, `gone` how many years ago the
     * day was, `text` its name, and `star` that of the star. `ago` is how many years before today the moment is that we see, and `lit` how many seconds ago all light arrived.
     * `way` is how we look at it, and `left` the places in the list of the days whose names stand on the left of their star.
     */
    show: null,
    hold(show) {
      held.set(show.n, show);
      for (const n of held.keys()) if (n < show.n - 3) held.delete(n);
      layer.show = show;
    },
    /** One of the last figures, by its number. */
    held: n => held.get(n) ?? null,
    /** A name for a point to look at, given in light-years from us. */
    lookAt(point) {
      points.set(++latest, mul(point, LY));
      points.delete(latest - 6);
      return `life:${latest}`;
    },
    /** Things to look at whose names start with "life:", in km. */
    where: key => points.get(+key.slice(5)),
    /** What is up: "life-sky:3" seen from the Earth, "life-tall:3" the same standing upright, and "life-side:3" from the side. */
    axes(name) {
      const [, way, n] = /^life-(sky|tall|side):(\d+)$/.exec(name) ?? [],
        lay = held.get(+n)?.lay;
      return !lay ? null : way === 'side' ? lay.out : way === 'sky' ? lay.over : upright(lay);
    },
    prepare(f) {
      const { show } = layer;
      f.life = show ? { out: smooth(0.02, 0.22, len(f.eye) / (show.far * LY)) * (1 - f.sky) } : null; // how far out we are, from the Earth to beside it
    },
    draw(f) {
      const { show } = layer,
        fade = Math.min(1, f.among + f.sky) * (f.ground ? 1 - 0.85 * f.daylight : 1);
      if (!show || fade < 0.02) return;
      const lines = lineBatch(f.px.ratio),
        { out } = f.life,
        begun = show.days.flatMap(day => {
          const travelled = day.gone - show.ago;
          if (travelled <= 0) return [];
          const r = (day.ly * travelled) / day.gone,
            at = f.rel(mul(day.dir, r * LY));
          return [{ day, r, at, travelled }];
        });
      if (out > 0.02) {
        drawFan(f, lines, out * fade);
        for (const light of begun) drawWay(f, lines, light, out * fade);
      }
      drawChain(lines, begun, fade * lerp(0.9, 1, out));
      draw.drawLines(f, lines.list);
      drawLights(f, begun, fade);
      nameThem(f, begun, fade);
    },
  };
  const upright = ({ along }) => (along[2] < 0 ? mul(along, -1) : along);

  /** Arcs around the Earth, one for so many light-years, with the year on the left whose light is there now. */
  function drawFan(f, lines, strong) {
    const { lay, far, ago } = layer.show,
      wide = fanOf(lay) * RAD,
      way = a => add(mul(lay.out, Math.cos(a)), mul(lay.along, Math.sin(a))),
      end = far * 1.05;
    for (const a of [-wide, wide]) lines.add(f.rel([0, 0, 0]), f.rel(mul(way(a), end * LY)), [...PALE, 0.13 * strong], { width: 1 });
    for (const r of arcsTo(far)) {
      const n = 56;
      lines.path(
        Array.from({ length: n + 1 }, (_, k) => f.rel(mul(way(lerp(-wide, wide, k / n)), r * LY))),
        [...PALE, 0.24 * strong],
        { width: 1 },
      );
      const [left, right] = [-wide, wide].map(a => f.screen(f.rel(mul(way(a), r * LY))));
      if (right) f.label({ id: `far${r}`, ...right, text: `${r} light-year${r === 1 ? '' : 's'}`, kind: 'ring', rank: 8, fade: strong });
      if (left && Math.abs(ago) < 0.02) f.label({ id: `year${r}`, ...left, text: String(new Date(f.ms - r * YEAR).getUTCFullYear()), kind: 'ring', rank: 9, fade: strong });
    }
  }
  /** The way to the star of a day, from the side, and how far in front of the arcs or behind them it stands. */
  function drawWay(f, lines, { day, r, at }, strong) {
    const { lay, ago, lit } = layer.show,
      home = f.rel([0, 0, 0]);
    lines.add(home, at, [...GOLD, 0.26 * strong], { width: 1, kind: DASHED, to: 90 });
    const off = dot(day.dir, lay.over),
      flat = unit(add(day.dir, mul(lay.over, -off)));
    if (Math.abs(off) > 0.06) {
      const over = Math.asin(off),
        n = 8;
      lines.path(
        Array.from({ length: n + 1 }, (_, k) => f.rel(mul(add(mul(flat, Math.cos((over * k) / n)), mul(lay.over, Math.sin((over * k) / n))), r * LY))),
        [...PALE, 0.34 * strong],
        { width: 1 },
      );
    }
    // Its light goes out to all sides. Here is a piece of that.
    const glow = ago > 0.02 ? 1 : Math.exp(-lit * 0.9);
    if (glow < 0.03 || day.i === null) return;
    const side = unit(cross(cross(day.dir, lay.along), day.dir)),
      n = 14;
    lines.path(
      Array.from({ length: n + 1 }, (_, k) => lerp(-PIECE, PIECE, k / n)).map(a => f.rel(mul(add(mul(day.dir, Math.cos(a)), mul(side, Math.sin(a))), r * LY))),
      s => [...GOLD, 0.75 * strong * glow * (1 - (2 * s - 1) ** 2)],
      { width: 1.4 },
    );
  }
  /** From day to day. Where there is no star yet, the line is dashed. */
  function drawChain(lines, begun, strong) {
    begun.slice(1).forEach(({ day, at }, k) => {
      const before = begun[k];
      if (day.i !== null || before.day.i !== null) lines.add(before.at, at, [...GOLD, (day.i === null ? 0.4 : 0.82) * strong], day.i === null ? { width: 1.2, kind: DASHED, to: 40 } : { width: 1.7 });
    });
  }
  function drawLights(f, begun, fade) {
    const { ago, lit } = layer.show,
      { out } = f.life,
      flash = ago > 0.02 ? 0 : Math.exp(-lit * 1.1),
      strong = f.ground ? 0 : lerp(0.7, 1, out), // in space all of its stars are equally bright, so that none is missing. Over the city they are as they are
      points = [];
    for (const { day, at } of begun) {
      const dir = unit(at);
      if (ago > 0.02 || ago < -0.02 || day.i === null) points.push(...dir, ...GOLD.map(v => v * fade), 0.4); // on its way
      else {
        if (strong) points.push(...dir, ...day.color.map(v => v * strong * fade), 0.9);
        if (flash > 0.03) points.push(...dir, ...GOLD.map(v => v * fade * flash), lerp(1.6, -2.4, flash));
      }
    }
    if (points.length) draw.drawMoving(f.view, points, { uPx: f.px.ratio * Math.min(1.3, Math.max(0.7, f.px.h / f.px.ratio / 900)), uZoom: 0, uFade: 1, uTwinkle: 0, uBall: f.hide });
  }
  /** Each star says whose day it is, and on its other side what it is called. */
  function nameThem(f, begun, fade) {
    const { ago, days: all, way, sides, n: figure } = layer.show,
      now = Math.abs(ago) < 0.02,
      small = f.px.w / f.px.ratio < 760, // no room for the year
      shared = new Map(); // two days may have to share a star
    for (const { day, at } of begun) {
      const key = now && day.i !== null ? day.i : day,
        with_ = shared.get(key);
      if (with_) with_.days.push(day);
      else shared.set(key, { days: [day], at });
    }
    for (const { days, at } of shared.values()) {
      const dir = unit(at),
        [day] = days,
        n = all.indexOf(day),
        where = sides?.get(n) ?? ['', ' flip'],
        aside = where[0] === ' flip' ? 18 : -18, // what the star is called stands on the other side
        on = !f.behindHills(dir) && !f.hidden(dir, true) && f.screen(at);
      if (!on) continue;
      if (day.i === null && !f.life.out) continue;
      const text = saidOf({ ...day, text: days.map(d => d.text).join(' and ') }, small, now),
        id = `${way}${figure}-${n}`; // another figure starts afresh, with other sides
      f.label({ id: `life-${id}`, ...on, sides: where, sure: true, text, kind: `life${day.i === null ? ' coming' : day.faint ? ' faint' : ''}`, rank: 18 - n * 0.1, fade: fade * (day.i === null ? f.life.out : 1), act: day.i === null ? null : { star: day.i } });
      if (now && day.i !== null) f.label({ id: `corner-${id}`, x: on.x + aside, y: on.y, text: day.star, kind: 'star corner', left: aside < 0, rank: 6 - n * 0.1, fade: fade * 0.9, act: { star: day.i } });
    }
  }
  return layer;
}
