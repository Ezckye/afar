// Every full Moon of a life on one round picture, or a single one of them, which turns into the next and the next. Nothing else is drawn while it is there. The sums are in ../fulls.js, gl/fulls.js paints the Moons, and app/fulls.js says what there
// is to see.
import { fullMoons, numbersFor } from '../gl/fulls.js';
import { LOOK } from './looks.js';
import { DASHED, lineBatch } from './frame.js';
import { STEP, dirTo, gapsIn, nearestTo, pointIn, spotOn } from '../fulls.js';
import { clamp, mul, smooth } from '../math.js';

/** So long the picture takes to come and go, in seconds. */
const GOES = 0.6,
  /** From so many pixels on, half its width, a Moon has its date below it. */
  NAMED = [27, 34],
  /** From so many on, it gets the finest map that we have. */
  LARGE = 240,
  /** Where the Sea of Crises is: the dark spot near the right edge that shows best how the Moon turns. */
  CRISES = [59.1, 17],
  PALE = [0.8, 0.88, 1],
  AMBER = [1, 0.71, 0.18];

export function fullsLayer(studio) {
  const { gl, draw } = studio;
  let paint = null,
    was = null, // what there was to see last
    left = 0,
    before = 0,
    kept = {}; // whose numbers the painter has
  const layer = {
    /**
     * What there is to see, or null: { list, now, hidden, stays, there, picture, single, other, picked, tells, dateOf, words }.
     *
     * `list` are all of the Moons, `now` how many there have been so far, and `hidden` says for the day of each how much of the sky was behind clouds. `there` is whether the camera looks at the picture yet, `picture` what pictureAt() of ../fulls.js
     * says, `single` the one that turns into the next: { x, y, r, l, b, c, sun }, `other` the one that comes into the right half of the widest one, `picked` the number of the one that
     * somebody has chosen, and `tells` the only one that has its date below it while the film runs. `dateOf` gives the date of one of them, and `words` are what is written next to them: { ages, ring, sea, last, thousandth, pair }.
     */
    show: null,
    prepare(f) {
      const dt = clamp(f.seconds - before, 0, 0.1);
      before = f.seconds;
      if (layer.show) [was, left] = [layer.show, Math.min(1, left + dt / GOES)];
      else left = Math.max(0, left - dt / GOES);
      f.fulls = left;
    },
    /** Whether there is nothing to see but this. */
    alone: f => f.fulls === 1 && !!layer.show,
    /** So that a clip begins with it, and doesn't have to wait for it to come up. */
    settle: () => (left = 1),
    get busy() {
      return left > 0 && left < 1;
    },
    draw(f) {
      const { show: s = was } = { show: layer.show ?? was };
      paint ??= fullMoons(gl);
      paint.shade(left);
      if (!s?.there || !s.list) return;
      const { list, now, picture: p, single, other, stays } = s,
        one = ((f.zoom * f.px.h) / 2 / f.px.ratio) * STEP, // so many pixels wide is a step of the picture
        fade = left * p.bright * f.exposure,
        largest = (single?.r ?? 0.8) * one,
        map = (studio.big && largest * f.px.ratio > LARGE && studio.mapOf('moon-4k')) || (largest * f.px.ratio > 30 && studio.mapOf('moon')) || studio.wear('moon', 10)?.map;
      if (!map || fade <= 0) return;
      const { gain, vivid } = LOOK.moon,
        light = { uMap: map, uGain: gain, uVivid: vivid, uStep: STEP, uPixels: one * f.px.ratio };
      if (single) paint.one(f, numbersFor({ ...single, n: 1 }, single), { ...light, uFade: fade });
      else {
        if (kept.list !== list || kept.hidden !== s.hidden) {
          paint.keep(list.map(m => numbersFor(m, m.gone ?? m, { hidden: s.hidden?.get(m.key) ?? 0, gone: !!m.gone })));
          if (kept.list !== list) kept.gaps = gapsIn(list);
          kept = { list, hidden: s.hidden, gaps: kept.gaps };
        }
        const cut = other ? 1.05 * other.at.r * (1 - p.pair) : 0;
        paint.all(f, {
          ...light,
          uFade: fade,
          uNow: now,
          uCount: p.ahead > now ? now + p.soft : p.count, // once others follow, these are all there
          uAhead: p.ahead,
          uSoft: p.soft,
          uRest: p.rest,
          uOne: stays,
          uVeil: p.veil,
          uDim: p.dim,
          uOnly: p.only === 'red' ? -1 : (p.only ?? 0),
          uLit: p.lit,
          uShown: s.picked ?? now + 1,
          uCut: cut,
          uSide: other && p.pair ? -1 : 0,
        });
        if (other && p.pair) paint.one(f, numbersFor({ ...other.at, r: other.moon.r, n: 1 }, other.moon), { ...light, uFade: fade * smooth(0, 0.2, p.pair), uOnly: 1, uCut: cut, uSide: 1 });
      }
      signs(f, s, one, fade);
    },
    /** The one under a finger or the mouse. */
    pick(f, x, y, reach) {
      const s = layer.show;
      if (!s?.there || s.single || f.fulls < 1) return null;
      const { x: at, y: up } = pointIn(f.ray(x, y)),
        one = ((f.zoom * f.px.h) / 2 / f.px.ratio) * STEP,
        near = nearestTo(s.list.slice(0, Math.max(s.now, Math.floor(s.picture.ahead))), at, up, Math.min(reach / one, 0.4));
      return near && { fulls: near.key };
    },
    /** Where one of them is on the page, and half its width. */
    spotOf(f, key) {
      const m = layer.show?.list?.find(m => m.key === key),
        on = m && f.screen(dirTo(m.x, m.y)),
        size = m && m.r * ((f.zoom * f.px.h) / 2 / f.px.ratio) * STEP;
      return on ? { ...on, size } : null;
    },
  };

  /** What is drawn and written around the Moons. */
  function signs(f, s, one, fade) {
    const { list, now, picture: p, single, other, words, dateOf } = s,
      lines = lineBatch(f.px.ratio),
      on = (x, y) => mul(dirTo(x, y), 0.5),
      circle = (x, y, r, color, options) => lines.path(Array.from({ length: 97 }, (_, i) => on(x + r * Math.cos((i / 48) * Math.PI), y + r * Math.sin((i / 48) * Math.PI))), color, options),
      name = (x, y, label, down = 0) => {
        const at = f.screen(dirTo(x, y));
        if (at) f.label({ ...at, y: at.y + down, ours: true, ...label });
      },
      at = single ?? list[s.stays - 1];
    if (p.ring) {
      circle(at.x, at.y, words.ring.r, [...PALE, 0.75 * p.ring * fade], { width: 1.4, kind: DASHED });
      name(at.x + words.ring.r * Math.SQRT1_2, at.y + words.ring.r * Math.SQRT1_2, { id: 'fullring', text: words.ring.text, kind: 'floor', rank: 22, fade: p.ring * fade, sides: [''], room: 6 });
    }
    if (p.axis && single) {
      const [x, y] = [-Math.sin((single.c * Math.PI) / 180), Math.cos((single.c * Math.PI) / 180)];
      for (const way of [1, -1]) lines.add(on(at.x + way * x * 1.04 * at.r, at.y + way * y * 1.04 * at.r), on(at.x + way * x * 1.2 * at.r, at.y + way * y * 1.2 * at.r), [...AMBER, p.axis * fade], { width: 2 });
    }
    if (p.sea && single) {
      const sea = spotOn(single, ...CRISES);
      name(at.x + sea.x * at.r, at.y + sea.y * at.r, { id: 'fullsea', text: words.sea, kind: 'part', rank: 22, fade: p.sea * fade, sure: true, sides: ['', ' flip'] });
    }
    if (single) name(at.x, at.y - at.r, { id: 'fullnow', text: dateOf(list[Math.round(p.live ?? 1) - 1]), kind: 'full', rank: 21, fade }, 16);
    if (other && p.pair) {
      const low = Math.max(other.at.r, other.moon.r);
      for (const [side, moon] of [[-1, list[p.only - 1] ?? other.at], [1, other.moon]]) name(other.at.x + side * 0.52 * low, other.at.y - low, { id: 'fullhalf' + side, text: words.pair(moon), kind: 'half', rank: 24, fade: p.pair * fade, sides: [' under'] }, 2);
    }
    if (p.last && list[now - 1]) {
      const m = list[now - 1];
      circle(m.x, m.y, m.r + 3 / one, [1, 1, 1, p.last * fade], { width: 1.6 });
      name(m.x, m.y, { id: 'fulllast', text: words.last, kind: 'floor', rank: 19, fade: p.last * fade, sides: outward(m), room: m.r * one + 5 });
    }
    if (p.thousandth && list[words.thousandth.n - 1]) {
      const m = list[words.thousandth.n - 1];
      circle(m.x, m.y, m.r + 3 / one, [...AMBER, p.thousandth * fade], { width: 2 });
      name(m.x, m.y, { id: 'fullmany', text: words.thousandth.text, kind: 'floor dawn', rank: 23, fade: p.thousandth * fade, sides: outward(m), room: m.r * one + 6 });
    }
    if (!single && p.ages * fade > 0.05) {
      const many = Math.max(p.count, p.ahead > now ? p.ahead : 0);
      for (const gap of kept.gaps) if (gap.n <= many) name(gap.x, gap.y, { id: 'fullage' + gap.tens, text: words.ages(gap), kind: 'age', rank: 16, fade: p.ages * fade * smooth(gap.n, gap.n + 9, many) }, -9);
    }
    dates(f, s, one, fade, name);
    if (lines.list.length) draw.drawLines(f, lines.list);
  }
  /** On which sides of one near the edge there is most room for its name: outward, away from the others. */
  const outward = ({ x, y }) => (Math.abs(x) > Math.abs(y) ? [x > 0 ? '' : ' flip', y > 0 ? ' over' : ' under', x > 0 ? ' flip' : ''] : [y > 0 ? ' over' : ' under', x > 0 ? '' : ' flip', x > 0 ? ' flip' : '']);
  /** Once they are large enough, each of them has its date. */
  function dates(f, { list, now, picture: p, single, other, picked, tells, dateOf }, one, fade, name) {
    const seen = smooth(...NAMED, 0.775 * one) * (single || (other && p.pair) ? 0 : 1);
    if (seen < 0.05) return;
    const { x, y } = pointIn(f.fwd),
      reach = f.px.w / f.px.ratio / one;
    for (const m of list) {
      if (m.n > (m.n > now ? p.ahead : p.count) || m.n === picked || (tells && m.n !== tells)) continue;
      const off = Math.hypot(m.x - x, m.y - y);
      if (off < reach) name(m.x, m.y - m.r, { id: 'full' + m.n, text: dateOf(m), kind: 'full', rank: 9 - off, fade: seen * fade * (m.n > now ? 0.7 : 1) * (p.rest || (m.n === 1 ? 1 : 0)), act: { fulls: m.key } }, 5);
    }
  }
  return layer;
}
