// A real street under another sky: where its picture stands in the world, how wide a camera sees, how it is lit, and when something stands in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUND, freeIn, lensFrom, litAt, momentOver, pitchFrom, seesOf, spotOn, stoodAt, turnOf, viewOf, wideFrom, wideOf } from '../site/js/street.js';
import { standing } from '../site/js/camera.js';
import { earth, lookToward } from '../site/js/astro.js';
import { DEG, RAD, add, angle, dot, fromSky, mul, unit } from '../site/js/math.js';
import { daylightAt } from '../site/js/rings.js';
import { FULL_MOON, standsAt } from '../site/js/swap.js';

const near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not ${b}`),
  LEVEL = { east: [1, 0, 0], north: [0, 1, 0], up: [0, 0, 1] },
  /** The way to a point of the sky over level ground. */
  way = (az, alt) => [Math.sin(az * RAD) * Math.cos(alt * RAD), Math.cos(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD)],
  along = (turn, dir) => turn.map(axis => dot(axis, dir));

/** The 45 dots of light in the sky of the photo of the Bund: degrees to the right of its left border, and degrees above the horizon. */
const DOTS = '265.91 39.51,139.17 40.56,44.87 41.09,154.82 59.19,50.67 40.03,168.18 58.49,136.19 63.15,131.35 67.19,147.26 61.48,272.86 53.22,116.67 59.11,353.10 62.71,221.35 51.02,22.02 65.52,76.68 70.97,2.59 70.18,113.42 64.20,185.41 70.97,254.66 46.63,159.83 42.67,85.12 59.99,74.40 72.55,318.65 73.70,74.58 56.56,289.29 40.03,263.54 55.77,345.10 40.30,324.80 78.53,101.12 52.78,284.72 40.21,293.60 60.16,1.36 65.87,287.97 72.82,309.24 64.64,91.71 48.21,12.96 71.50,281.03 56.03,53.92 61.92,194.99 42.85,25.80 67.81,106.04 75.89,131.53 50.49,157.19 35.20,201.67 36.96,39.24 35.64'
  .split(',')
  .map(s => s.split(' ').map(Number));
const STARS = (() => {
  const file = readFileSync(new URL('../site/data/stars.bin', import.meta.url)),
    out = [];
  for (let i = 0; i + 8 <= file.length; i += 8) {
    const mag = file.readInt16LE(i + 4) / 1000;
    if (mag < 5.8) out.push(fromSky((file.readUInt16LE(i) / 65535) * 360, (file.readInt16LE(i + 2) / 32767) * 90));
  }
  return out;
})();

test('its own stars and Moon say which way the photo of the Bund faces, and when it was taken', () => {
  const { place, taken, west } = BUND,
    /** How far each dot is from the nearest star that eyes can see, in degrees, from the nearest on. */
    off = ms => {
      const stand = standing(place, ms);
      return DOTS.map(([x, high]) => {
        const dir = stand.toward(west + x, high);
        return Math.acos(Math.min(1, STARS.reduce((best, star) => Math.max(best, dot(star, dir)), -1))) * DEG;
      }).sort((a, b) => a - b);
    },
    then = off(taken);
  assert.ok(then[43] < 0.36, `all but one of its 45 dots are stars: ${then[43]}`);
  assert.ok(then[22] < 0.2, `half of them to within ${then[22]}`);
  for (const by of [-10, 10]) assert.ok(off(taken + by * 60e3).filter(d => d < 0.36).length < 8, 'ten minutes earlier or later, hardly any would be');
  // The Moon came by the very spot at which the photo has it, seven minutes earlier. That part of the panorama was taken first.
  const spot = way(west + 40.25, 29.09),
    past = Array.from({ length: 41 }, (_, i) => {
      const { az, el } = standsAt(place, taken + (i - 20) * 60e3);
      return angle(way(az, el), spot) * DEG;
    }),
    nearest = Math.min(...past);
  assert.ok(nearest < 0.15, `${nearest}`);
  near(past.indexOf(nearest) - 20, -7, 1, 'minutes:');
  const lit = (1 + dot(standsAt(place, taken).dir, unit(earth(taken)))) / 2; // the Sun is at the origin, so from the Earth it lies the other way
  near(lit, 0.34, 0.02, 'how much of the Moon was lit:');
});

test('a picture knows what is where in it', () => {
  const turn = turnOf({ az: 70, alt: 12, roll: 0 }, LEVEL),
    wide = [0.8, 0.6],
    at = (az, alt, t = turn) => spotOn(along(t, way(az, alt)), { wide });
  assert.deepEqual(at(70, 12).map(q => +q.toFixed(9)), [0.5, 0.5]);
  assert.ok(at(80, 12)[0] > 0.5, 'further to the right in the world is further to the right in it');
  assert.ok(at(70, 20)[1] < 0.5, 'and higher up is higher up');
  near(at(70, 12 + Math.atan(0.6) * DEG - 1e-6)[1], 0, 1e-6, 'its upper border');
  assert.equal(at(70, 12 + Math.atan(0.6) * DEG + 0.1), null);
  assert.equal(at(250, -12), null, 'what is behind the camera isn’t in it');
  // Turned clockwise, what is straight above leans over to the left.
  const [u, v] = at(70, 25, turnOf({ az: 70, alt: 12, roll: 30 }, LEVEL));
  assert.ok(u < 0.45 && v < 0.45);
  // One that goes all the way around has its left border at a bearing.
  const all = { all: BUND };
  near(spotOn(way(BUND.west + 90, 0), all)[0], 0.25, 1e-9);
  near(spotOn(way(BUND.west - 36, 0), all)[0], 0.9, 1e-9);
  near(spotOn(way(10, 45), all)[1], 0.25, 1e-9);
});

test('how wide a lens sees', () => {
  // The usual one of a phone, 26 mm on old film, with its longer side.
  const [long, short] = seesOf(wideOf(4000, 3000));
  near(long, 67.3, 0.1);
  near(short, 53.1, 0.1);
  assert.deepEqual(wideOf(3000, 4000), wideOf(4000, 3000).reverse());
  assert.deepEqual(wideFrom(1080, 1920, 0.6), [0.3375, 0.6]);
});

test('how high a photo looks, from how far down its sky goes', () => {
  const wide = wideOf(3000, 4000);
  let last = -90;
  for (let low = 0; low <= 1; low += 0.02) {
    const alt = pitchFrom(low, wide),
      horizon = (Math.tan(alt * RAD) / wide[1] + 1) / 2;
    assert.ok(horizon >= low - 1e-9, `with sky down to ${low}, the horizon can’t be at ${horizon}`);
    assert.ok(alt >= last && alt < 40);
    last = alt;
  }
  assert.ok(pitchFrom(0.3, wide) < 2, 'houses that fill most of it: probably held level');
  assert.ok(pitchFrom(1, wide) > 30, 'nothing but sky: held high');
});

test('a photo stands on the bars, fills what is free, or fills everything', () => {
  const at = (view, high) => Math.tan((high - view.alt) * RAD) / Math.tan((view.fov / 2) * RAD); // from the middle of what is free, in halves of the height
  for (const aspect of [16 / 9, 4 / 3, 390 / 844])
    for (const [w, h] of [[4000, 3000], [3000, 4000], [4000, 1500]])
      for (const cover of [{ right: 0, bottom: 0 }, { right: 0.3, bottom: 0.1 }, { right: 0, bottom: 0.2 }]) {
        const wide = wideOf(w, h),
          pose = { az: 200, alt: 14, wide },
          foot = 14 - Math.atan(wide[1]) * DEG,
          top = 14 + Math.atan(wide[1]) * DEG,
          covers = view => wide.map(t => t / Math.tan((view.fov / 2) * RAD)),
          said = `${aspect.toFixed(2)} ${w}x${h} ${JSON.stringify(cover)}`;
        const whole = viewOf(pose, aspect, cover);
        near(at(whole, foot), -(1 - cover.bottom), 1e-9, `${said}: its foot`);
        assert.ok(at(whole, top) <= 1 - cover.bottom + 1e-9, `${said}: its top is in sight`);
        assert.ok(covers(whole)[0] <= 1.6 * (1 - cover.right) * aspect + 1e-9, `${said}: no more than a little is cut off at its sides`);
        const fill = viewOf(pose, aspect, cover, 'fill');
        assert.ok(covers(fill)[0] >= (1 - cover.right) * aspect - 1e-9 && covers(fill)[1] >= 1 - cover.bottom - 1e-9, `${said}: no gap`);
        assert.equal(fill.alt, 14);
        const under = viewOf(pose, aspect, cover, 'under');
        assert.ok(covers(under)[0] >= aspect - 1e-9 && covers(under)[1] >= 1 - 1e-9, `${said}: no gap behind the bars either`);
        near(at(under, top), 1 - cover.bottom, 1e-9, `${said}: its top`);
      }
});

/** What a camera sees of a made-up town: light that changes from one way to the next, without any pattern that repeats. */
const TOWN = (() => {
  const size = 64,
    grain = new Float32Array(size ** 3);
  let seed = 11;
  for (let i = 0; i < grain.length; i++) grain[i] = (seed = (seed * 16807) % 2147483647) / 2147483647;
  return dir => {
    let sum = 0;
    for (const [fine, much] of [[7, 1], [17, 0.6]]) {
      const p = dir.map(q => q * fine + 31),
        c = p.map(Math.floor),
        f = p.map((q, i) => q - c[i]);
      for (let k = 0; k < 8; k++) {
        const bit = [k & 1, (k >> 1) & 1, k >> 2],
          share = bit.reduce((s, b, i) => s * (b ? f[i] : 1 - f[i]), 1);
        sum += much * share * grain[((c[0] + bit[0]) & 63) + size * ((c[1] + bit[1]) & 63) + size * size * ((c[2] + bit[2]) & 63)];
      }
    }
    return sum * 150;
  };
})();
const seen = (turn, slope, w, h) => {
  const out = new Uint8ClampedArray(w * h * 4),
    by = (2 * slope) / Math.max(w, h);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const [a, b] = [(x + 0.5 - w / 2) * by, (h / 2 - y - 0.5) * by],
        light = TOWN(unit(add(add(mul(turn[0], a), mul(turn[1], b)), mul(turn[2], -1))));
      out.set([light, light, light, 255], i);
    }
  return out;
};

test('two pictures from a camera that was turned say how wide it sees', () => {
  const [w, h] = [120, 160],
    from = turnOf({ az: 30, alt: 8, roll: 2 }, LEVEL),
    from2 = (to, slope) => lensFrom({ was: seen(from, slope, w, h), is: seen(to, slope, w, h), w, h, from, to });
  for (const slope of [0.45, 0.58, 0.7])
    for (const [az, alt, roll] of [[41, 10, -3], [22, 14, 5], [30, 19, 0]]) {
      const { wide, sure } = from2(turnOf({ az, alt, roll }, LEVEL), slope);
      near(wide, slope, 0.015 * slope, `turned to ${az} ${alt}:`);
      assert.ok(sure > 0.5, `${sure}`);
    }
  assert.equal(from2(turnOf({ az: 31, alt: 9 }, LEVEL), 0.58), null, 'hardly turned at all');
  assert.equal(from2(turnOf({ az: 30, alt: 8, roll: 40 }, LEVEL), 0.58), null, 'turned like a steering wheel, which looks the same with every lens');
  assert.equal(from2(turnOf({ az: 80, alt: 8 }, LEVEL), 0.58), null, 'turned so far that hardly anything is in both');
  // Fog says nothing, and neither do two pictures that have nothing to do with each other.
  const fog = new Uint8ClampedArray(w * h * 4).fill(140),
    to = turnOf({ az: 41, alt: 10 }, LEVEL),
    other = seen(turnOf({ az: 200, alt: 10 }, LEVEL), 0.58, w, h);
  assert.ok(!(lensFrom({ was: fog, is: fog, w, h, from, to })?.sure > 0.5));
  assert.ok(!(lensFrom({ was: seen(from, 0.58, w, h), is: other, w, h, from, to })?.sure > 0.5));
});

test('a street from the day is lit like the hour, and never pitch-black', () => {
  const noon = { high: 50, day: daylightAt(50), night: 0 },
    same = litAt(50, noon);
  same.tint.forEach(c => near(c, 1, 0.02));
  assert.deepEqual([same.gray, same.own, same.fits], [0, 1, 1]);
  let last = 9;
  for (const high of [50, 20, 5, 0, -4, -8, -12, -18]) {
    const { tint, own } = litAt(50, { high, day: daylightAt(high), night: 0 }),
      light = tint[0] + tint[1] + tint[2];
    assert.ok(light <= last + 0.35, `with the Sun at ${high} it is ${light}, and before ${last}`); // a little bluer light may count as a little more
    assert.ok(light > 0.1, `with the Sun at ${high} it is only ${light}`);
    assert.ok(own >= 0 && own <= 1);
    last = light;
  }
  const dark = litAt(50, { high: -40, day: 0, night: 0 }),
    moon = litAt(50, { high: -40, day: 0, night: FULL_MOON });
  assert.ok(moon.tint[1] > dark.tint[1], 'the Moon helps');
  assert.ok(dark.gray > 0.5 && dark.own === 0, 'without light there are no colors, and the drawn sky takes over');
  assert.ok(dark.tint[2] > dark.tint[0], 'and it looks bluish');
  assert.equal(litAt(50, { ...noon, strange: true }).own, 0, 'its own sky doesn’t go with another sun');
  const red = litAt(50, { ...noon, white: [1, 0.6, 0.3], strange: true }).tint;
  assert.ok(red[0] > red[1] && red[1] > red[2], 'whose light is on the houses');
});

test('a street from the night stays one, and only gets a little lighter', () => {
  const plain = litAt(null, { high: -40, day: 0, night: 0 });
  assert.deepEqual(plain, { tint: [1, 1, 1], gray: 0, own: 0, keep: 1, fits: 1 });
  const lit = [0.1, 0.4, 0.7, 0.95].map(lit => litAt(null, { high: -40, day: 0, night: 60, lit }).tint[0]);
  for (let i = 1; i < lit.length; i++) assert.ok(lit[i] <= lit[i - 1], 'the lighter it is already, the less');
  assert.ok(lit[0] > 1.3 && lit[0] < 1.8 && lit[3] === 1);
  assert.equal(litAt(null, { high: 30, day: daylightAt(30), night: 0 }).fits, 0, 'by day it has no place');
});

test('there is a moment at which the Moon stands where the photo has no houses', () => {
  const from = Date.UTC(2026, 11, 26),
    place = BUND.place,
    at = ms => standsAt(place, ms),
    sunAt = ms => lookToward(place, unit(mul(earth(ms), -1)), ms);
  for (const night of [true, false])
    for (const known of [true, false]) {
      const free = freeIn({ az: 140, alt: 16, wide: wideOf(4000, 3000) }, 0.55, 0.26);
      assert.ok(free.least < free.most && free.most < free.top && free.top < 16 + 27);
      const ms = momentOver(place, from, { ...free, known, night }, at);
      assert.ok(ms >= from && ms < from + 31 * 864e5, `${night} ${known}`);
      const { az, el } = at(ms);
      assert.ok(el >= free.least && el <= free.most);
      if (known) assert.ok(Math.abs(az - 140) < free.wide);
      const sun = sunAt(ms);
      assert.ok(night ? sun.el < -12 : sun.el > 14);
      if (!night) assert.ok(sun.el > free.top || Math.abs(sun.az - (known ? 140 : az)) > free.wide, 'and the Sun isn’t in it');
    }
  assert.equal(momentOver(place, from, { least: 5, most: 20, top: 30, az: 90, wide: 20, known: true, night: true }, () => ({ az: 0, el: -9 })), null, 'what never rises has none');
});

test('the next time the Sun is as high as it was in the photo', () => {
  const from = Date.UTC(2026, 11, 26, 14),
    ms = stoodAt(BUND.place, from, el => Math.abs(el - 25) < 1.5),
    { el } = lookToward(BUND.place, unit(mul(earth(ms), -1)), ms);
  near(el, 25, 1.5);
  assert.ok(ms > from && ms < from + 864e5, 'which is tomorrow');
  assert.equal(stoodAt(BUND.place, from, el => el > 89), from, 'over Shanghai it never gets that high');
});
