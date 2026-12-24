// Black holes: where light goes, how time passes, how the way in is shown, and what is said about each of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CAUGHT, END, FROM, LAST_ORBIT, LIGHT, LIGHT_RING, PER_SUN, RAYS, SHOWN, STEPS, TAKES, edgeOf, fallTime, fallTo, falling, filmAt, filmTo, followLight, heatAt, hovering, paceAt, roundAt, seenAt, shiftAt, speedAt, starsThrough, stretchAt, tornAt, weightAt,
} from '../site/js/holes.js';
import { FALL, HOLES, HONESTLY, KINDS, PARTS } from '../site/js/about/holes.js';
import { axesOf } from '../site/js/scene/holes.js';
import { DEG, RAD, dot, fromSky, len, mul } from '../site/js/math.js';
import { brief } from '../site/js/words.js';

const { PI, sin, cos, sqrt, asin, abs } = Math,
  objects = JSON.parse(readFileSync(new URL('../site/data/objects.json', import.meta.url))),
  near = (a, b, by, what = '') => assert.ok(abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`);

// --- Light -----------------------------------------------------------------------------------------------------------------

/** What `f` adds up to between a and b, by Simpson's rule. */
function sum(f, a, b, n = 4000) {
  const h = (b - a) / n;
  let all = f(a) + f(b);
  for (let i = 1; i < n; i++) all += f(a + i * h) * (i % 2 ? 4 : 2);
  return (all * h) / 3;
}
/**
 * How far around the middle light goes between infinity and the height 1/u, if it would pass the middle at 1/far without being bent: the integral of
 * du / √(far² − u² + u³). The site follows its rays step by step and never uses this. Light that turns back comes as close as 1/top.
 */
function between(far, u) {
  if (far * CAUGHT >= 1) return sum(x => 1 / sqrt(far * far - x * x + x ** 3), 0, u, 40000);
  const top = topOf(far);
  return sum(
    a => {
      const x = top * sin(a);
      return 1 / sqrt(1 - (top * top + top * x + x * x) / (top + x));
    },
    0,
    asin(Math.min(u / top, 1)),
  );
}
function topOf(far) {
  let lo = 0,
    hi = 2 / 3;
  for (let n = 0; n < 100; n++) {
    const u = (lo + hi) / 2;
    if (u * u - u ** 3 < far * far) lo = u;
    else hi = u;
  }
  return lo;
}
/** The same for light that somebody sees at an angle `a` off the middle: how far around the star is that it comes from. */
function comesFrom({ r, energy, speed }, a) {
  const far = (energy - speed * cos(a)) / (sin(a) * r),
    here = between(far, 1 / r);
  return energy * cos(a) > speed ? 2 * between(far, topOf(far)) - here : here;
}

test('the Sun bends the light of a star next to it by 1.75 arcseconds, as Einstein said', () => {
  // The integral that everything else here is measured by.
  const far = PER_SUN / 695700;
  near((2 * between(far, topOf(far)) - PI) * DEG * 3600, 1.75, 0.003);
});

test('the dark circle is as large as it should be', () => {
  near(edgeOf(hovering(1000)) * DEG, (CAUGHT / 1000) * DEG, 1e-3, 'from far away');
  near(edgeOf(hovering(LIGHT_RING)) * DEG, 90, 1e-9, 'where light goes in circles');
  near(edgeOf(hovering(1.1)) * DEG, 134.591, 1e-3, 'right above the horizon');
  assert.ok(edgeOf(hovering(1.00001)) > 3.13, 'and at the horizon it is everywhere, for those who stay');
  near(edgeOf(falling(1)) * DEG, 42.103, 1e-3, 'at the horizon, for those who fall');
  near(edgeOf(falling(1e-7)) * DEG, 90, 0.1, 'in the end');
  // Whoever falls sees it smaller than whoever stays at the same place, because they come toward it.
  for (const r of [1.2, 1.5, 2, 5, 20]) assert.ok(edgeOf(falling(r)) < edgeOf(hovering(r)));
  // It grows on the way in. Only right after they let go it gets smaller for a moment, as they pick up speed faster than they come closer.
  let last = 0;
  for (let r = 15; r > END; r *= 0.97) {
    const edge = edgeOf(falling(r, FROM));
    assert.ok(edge > last, `it shrinks at ${r}`);
    last = edge;
  }
});

test('every star shows up where its light arrives, outside and inside', () => {
  const by = { 0.034: 0.04, 0.1: 0.02 }; // in degrees, about twice as much as it is
  for (const who of [hovering(24), hovering(12), hovering(2), hovering(1.06), ...[12, 3, 1, 0.9, 0.5, 0.1, 0.034].map(r => falling(r, FROM))]) {
    const shown = starsThrough(followLight(who));
    for (const k of [4, 60, 200, 340, 470, 505, 520, 600, 760]) {
      const turn = ((k + 0.5) / SHOWN) * 2 * PI;
      near(comesFrom(who, shown[k * 2]) * DEG, turn * DEG, by[who.r] ?? 0.012, `from ${who.r}, the star ${(turn * DEG).toFixed(1)}° around`);
    }
  }
});

test('a star shows up twice, and right behind the hole it becomes a ring', () => {
  const who = hovering(12),
    shown = starsThrough(followLight(who)),
    edge = edgeOf(who),
    at = degrees => Math.round((degrees / 360) * SHOWN - 0.5);
  near(shown[at(180) * 2 - 2], shown[at(180) * 2], 0.003, 'both images');
  for (let k = 1; k < SHOWN; k++) assert.ok(shown[k * 2] < shown[k * 2 - 2], 'the farther around, the closer to the dark circle');
  assert.ok(shown[at(330) * 2] > edge && shown[at(330) * 2] < edge * 1.05, 'the second image is right at its edge');
  assert.ok(shown[at(330) * 2 + 1] < 0.01, 'and faint');
  assert.ok(shown[at(178) * 2 + 1] > 5, 'and what is right behind the hole looks brighter');
  // Far away from it, nothing changes: the sky is as it was.
  const far = starsThrough(followLight(hovering(1e5)));
  for (const degrees of [10, 60, 90, 120, 170]) near(far[at(degrees) * 2] * DEG, 180 - ((at(degrees) + 0.5) / SHOWN) * 360, 0.02), near(far[at(degrees) * 2 + 1], 1, 0.02);
});

test('things close to a hole show up where their light arrives', () => {
  const who = hovering(24),
    light = followLight(who);
  for (const [turn, r] of [[10, 8], [90, 8], [90, 4], [135, 12], [170, 8], [178, 14]]) {
    const a = seenAt(light, turn * RAD, r),
      far = who.energy / (sin(a) * who.r),
      // The light goes from there past the hole to us, or comes straight from there.
      there = between(far, 1 / r),
      here = between(far, 1 / who.r),
      around = Math.min(...[abs(there - here), 2 * between(far, topOf(far)) - there - here].map(way => abs(way * DEG - turn)));
    near(around, 0, 0.35, `${turn}° around, ${r} from the middle`);
    // Its light is bent toward the hole, so it looks farther from the middle than it is.
    const straight = Math.atan2(r * sin(turn * RAD), who.r - r * cos(turn * RAD));
    assert.ok(turn < 20 || a > straight, `${turn}° around`);
  }
});

test('inside, light comes in from things right above the horizon, but never from below', () => {
  for (const r of [0.9, 0.4]) {
    const { path, ends, begins } = followLight(falling(r, FROM));
    let some = 0;
    for (let i = 0; i < RAYS; i++) {
      assert.ok(begins[i] >= 0 && begins[i] <= ends[i] + 1e-6);
      if (!begins[i]) continue;
      some++;
      const way = [...path.slice(i * STEPS, (i + 1) * STEPS)],
        k = Math.ceil((begins[i] / ends[i]) * (STEPS - 1)) + 1;
      assert.ok(way[0] > 1 && way.slice(k, -2).every(u => u < 1.02), `ray ${i}`);
    }
    assert.ok(some > RAYS / 2, `${some} rays`);
  }
  const outside = followLight(hovering(6));
  assert.ok(outside.begins.every(b => b === 0));
});

test('whoever flies toward the stars sees them bluer', () => {
  near(shiftAt(hovering(1.5), 1), sqrt(3), 1e-9); // light that has fallen so far gained that much, from wherever it comes
  assert.ok(shiftAt(falling(3), PI) < 1 && shiftAt(falling(3), 0) > 1);
});

// --- Gas, time and weight ---------------------------------------------------------------------------------------------------------

test('gas goes around at half the speed of light on the last orbit', () => {
  near(speedAt(LAST_ORBIT), 0.5, 1e-12);
  const hours = suns => (roundAt(LAST_ORBIT) * PER_SUN * suns) / LIGHT / 3600;
  near(hours(4.3e6) * 60, 32.6, 0.1, 'minutes for a round at Sagittarius A*');
  near(hours(6.5e9) / 24, 34.2, 0.1, 'days at M87*');
  assert.equal(heatAt(LAST_ORBIT), 0);
  assert.ok(heatAt(4) > heatAt(3.2) && heatAt(4) > heatAt(6));
  near(Math.max(...Array.from({ length: 900 }, (_, i) => heatAt(3 + i / 50))), 1, 1e-4);
});

test('on the Earth, all of it comes out as we know it', () => {
  const earth = 3.0035e-6,
    ground = 6371 / (PER_SUN * earth);
  near(PER_SUN * earth * 1e6, 8.87, 0.01, 'millimeters');
  near(weightAt(earth, ground), 1, 0.003);
  near(weightAt(1, 695700 / PER_SUN), 27.9, 0.1, 'on the Sun');
  near((1 - paceAt(ground)) * 31557600, 0.022, 0.0002, 'seconds that a clock on the ground loses in a year');
  near(stretchAt(earth, ground) / (4 / 6371000), 1, 0.003, 'feet over head');
});

test('the way in takes as long as it should', () => {
  near(fallTime(1e6) - fallTime(1e6, 1), 2 / 3, 1e-4, 'from the horizon to the middle, for those who come from far away');
  near(fallTime(1), PI / 2, 1e-12, 'and nobody has longer than this');
  near(fallTime(FROM), 140.496, 0.001);
  for (const r of [15, 3, 1, 0.2]) near(fallTo(FROM, fallTime(FROM, r)), r, 1e-6);
  // The speed is what the clock says.
  for (const r of [10, 2, 0.5]) near((fallTime(FROM, r - 1e-5) - fallTime(FROM, r)) / 1e-5, 1 / falling(r, FROM).speed, 1e-3);
  assert.ok(tornAt(21) > 50 && tornAt(4.3e6) < 0.03 && tornAt(6.5e9) < 1e-3, 'light holes tear, heavy ones let you in');
  near(stretchAt(21, tornAt(21)), 10, 1e-9);
});

test('the film goes all the way, never back, and slowest around the horizon', () => {
  assert.ok(TAKES > 45 && TAKES < 65, `${TAKES} seconds`);
  near(filmAt(0), FROM, 1e-9);
  near(filmAt(TAKES), END, 0.001);
  assert.equal(filmAt(-3), filmAt(0));
  assert.equal(filmAt(1e3), filmAt(TAKES));
  const pace = t => Math.log(filmAt(t) / filmAt(t + 0.5));
  for (let t = 0; t < TAKES - 0.5; t += 0.5) assert.ok(pace(t) > 0, `it stands still at ${t} s`);
  const at = filmTo(1);
  for (const r of [12, 5, 0.1]) assert.ok(pace(at) < pace(filmTo(r)), `slower than at ${r}`);
  for (const r of [20, 8, 1, 0.3, END]) near(filmAt(filmTo(r)) / r, 1, 0.01);
});

test('times in a few letters', () => {
  const times = { 1.37e-9: '1.4 ns', 6.67e-6: '6.7 µs', 0.00964: '9.6 ms', 28.7: '29 s', 99: '99 s', 1956: '33 min', 63700: '18 hours', 190000: '2.2 days', 2.9e6: '34 days', 3.2e9: '101 years', 2e-11: '0.02 ns' };
  for (const [seconds, text] of Object.entries(times)) assert.equal(brief(+seconds), text);
});

// --- Words ---------------------------------------------------------------------------------------------------------------------

/** What is on the page has to be whole sentences, with the right marks. */
const sentences = (text, whose) => {
  assert.match(text, /^[\p{Lu}\d“]/u, `${whose}: ${text}`);
  assert.match(text, /[.”?]$/, `${whose}: ${text}`);
  assert.doesNotMatch(text, /[—'"]| {2}/, `${whose}: ${text}`);
};
const forPicture = (line, whose) => {
  sentences(line, whose);
  assert.ok(line.length <= 62, `${whose}: ${line.length} characters are too many for the picture`);
};

test('there is something to say about every black hole', () => {
  assert.equal(new Set(HOLES.map(h => h.key)).size, HOLES.length);
  assert.equal(new Set(HOLES.map(h => h.name)).size, HOLES.length);
  for (const h of HOLES) {
    assert.match(h.key, /^[a-z\d]+(-[a-z\d]+)*$/);
    assert.ok(Object.hasOwn(KINDS, h.kind), h.key);
    forPicture(h.line, h.key);
    assert.ok(h.story.length > 1, h.key);
    for (const text of h.story) sentences(text, h.key);
    assert.match(h.source[0], /^https:\/\//, h.key);
    assert.ok(h.source[1] && h.also.length, h.key);
    // Those that exist: how anybody knows, and how far away. What is drawn around them needs a word on how true it is, and so does the star.
    assert.equal(h.kind === 'if', !h.ly, h.key);
    if (h.ly) sentences(h.seen, h.key);
    if (h.gas) sentences(h.drawn, h.key);
    assert.equal(!!h.mate, !!h.star, h.key);
    if (h.star) sentences(h.star, h.key);
  }
  for (const text of HONESTLY) sentences(text, 'how true it is');
  for (const kind of Object.keys(KINDS)) assert.ok(HOLES.some(h => h.kind === kind), kind);
});

test('and about every part of the picture, and every moment on the way in', () => {
  for (const [key, [name, line, more]] of Object.entries(PARTS)) {
    assert.ok(name.length <= 30, key);
    forPicture(line, key);
    if (key !== 'mate') sentences(more, key); // every star next to one has a text of its own
  }
  assert.equal(FALL[0][0], FROM);
  assert.equal(FALL.at(-1)[0], END);
  for (const [i, [r, name, line, more]] of FALL.entries()) {
    assert.ok(!i || r < FALL[i - 1][0], `${r} comes too late`);
    assert.ok(name.length <= 13, name); // or there is no room for it on the strip
    forPicture(line, r);
    sentences(more, r);
  }
  for (const r of [LAST_ORBIT, LIGHT_RING, 1]) assert.ok(FALL.some(f => f[0] === r), `nothing is said at ${r}`);
});

test('they are where they are in the sky, and lean the way that is known', () => {
  const at = Object.fromEntries(HOLES.map(h => [h.key, h])),
    apart = (h, [, , , ra, dec]) => Math.acos(Math.min(1, dot(fromSky(h.ra, h.dec), fromSky(ra, dec)))) * DEG,
    called = code => objects.find(o => o[1] === code);
  assert.ok(apart(at.m87, called('M87')) < 0.05);
  assert.ok(apart(at.andromeda, called('M31')) < 0.05);
  for (const h of HOLES) {
    const { x, y, z } = axesOf(h),
      toUs = mul(fromSky(h.ra, h.dec), -1);
    for (const a of [x, y, z]) near(len(a), 1, 1e-9, h.key);
    near(dot(x, y), 0, 1e-9, h.key);
    near(Math.acos(dot(z, toUs)) * DEG, h.lean ?? 70, 1e-6, h.key);
    assert.ok(dot(x, toUs) >= 0, h.key);
  }
  // Gas that goes around M87* the way it does comes toward us in the south, which is the bright side of the real picture.
  const { x, y } = axesOf(at.m87),
    dir = fromSky(at.m87.ra, at.m87.dec),
    north = axesOf({ ...at.m87, lean: 90, pa: 0 }).z;
  let [best, upward] = [-Infinity, 0];
  for (let a = 0; a < 360; a += 5) {
    const place = [0, 1, 2].map(i => x[i] * cos(a * RAD) + y[i] * sin(a * RAD)),
      moves = [0, 1, 2].map(i => -x[i] * sin(a * RAD) + y[i] * cos(a * RAD)),
      comes = -dot(moves, dir);
    if (comes > best) [best, upward] = [comes, dot(place, north)];
  }
  assert.ok(best > 0.2 && upward < -0.5, `it comes toward us by ${best}, ${upward} to the north`);
});
