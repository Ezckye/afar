// Galaxies made from photos: a made-up galaxy is photographed from the Earth, and then what is read out of the photo has to be that galaxy again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BALL, OUT, ROW, SIDE, bestPhotos, besides, goOn, laidOut, portraitOf, readPhoto, seenAt, straightened } from '../site/js/portraits.js';
import { UP_CLOSE } from '../site/js/about/galaxies.js';
import { inPhoto, photoPoint } from '../site/js/gl/tiles.js';
import { lying, openNear, slugOf } from '../site/js/galaxies.js';
import { withGalaxies } from '../tools/sources/photos.mjs';
import { RAD, add, clamp, cross, dot, fromSky, len, mul, sub, unit } from '../site/js/math.js';

const close = (a, b, within, what) => assert.ok(Math.abs(a - b) <= within, `${what}: ${a} instead of ${b}`);
/** A galaxy like the ones on the map: 100,000 light-years wide and 30 million away, so 0.19 degrees wide in the sky. */
const GALAXY = { ra: 202, dec: 47, far: 30, wide: 0.1, ratio: 0.6, angle: 35, kind: 'Sb' },
  /** A photo of it that is turned, and a little off to the side. */
  PHOTO = { id: 'test', tel: 'h', w: 3000, h: 2400, ra: 202.01, dec: 46.995, sw: 0.33, sh: 0.264, rot: 25, rx: 0.5, ry: 0.5 };
const W = 200,
  H = 160;
/** The galaxies as the map has them. */
const map = list => ({
  n: list.length,
  place: Float32Array.from(list.flatMap(g => mul(fromSky(g.ra, g.dec), g.far))),
  wide: Float32Array.from(list, g => g.wide),
  light: Float32Array.from(list, () => 1),
  of: i => ({ group: 0, ...list[i] }),
});
/** Photograph it: look through each pixel at its disk and its ball, and at a neighbor. `dusty` darkens that side of its short axis. */
function photograph(g, p, { flip = false, ball = 1, dusty = 0, sky = 0.02, neighbor = null, size = 1 } = {}) {
  const { up, long } = lying(g, flip),
    side = cross(up, long),
    middle = mul(fromSky(g.ra, g.dec), g.far),
    r = (g.wide / 2) * size,
    data = new Uint8ClampedArray(4 * W * H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const dir = photoPoint(p, (i + 0.5) / W, (j + 0.5) / H),
        spot = sub(mul(dir, dot(middle, up) / dot(dir, up)), middle),
        [x, y] = [dot(spot, long) / r, dot(spot, side) / r],
        out = Math.hypot(x, y),
        past = len(cross(middle, dir)) / r, // how close the line of sight comes to the middle
        arms = 1 + 0.5 * Math.cos(2 * Math.atan2(y, x) + 9 * out),
        lane = dusty && y * dusty > 0 ? 1 - 0.6 * Math.exp(-((x / 0.3) ** 2) - ((Math.abs(y) - 0.15) / 0.12) ** 2) : 1;
      let light = (0.5 * Math.exp(-out / 0.33) * arms * clamp((1.25 - out) / 0.2) + 0.6 * ball * Math.exp(-past / 0.1)) * lane;
      if (neighbor) light += 0.8 * Math.exp(-((len(cross(fromSky(neighbor.ra, neighbor.dec), dir)) / (neighbor.wide / 2 / neighbor.far) / 0.5) ** 2));
      const v = Math.sqrt(clamp(light)) * (1 - sky) + sky;
      data.set([255 * v, 235 * v, 215 * v, 255], 4 * (j * W + i));
    }
  return data;
}
const bright = (a, k) => 0.3 * a[k] ** 2 + 0.55 * a[k + 1] ** 2 + 0.15 * a[k + 2] ** 2,
  /** How bright the smooth disk is there, and how much the photo counts. */
  diskAt = ({ disk }, x, y) => {
    const k = 4 * (Math.floor((y / OUT / 2 + 0.5) * SIDE) * SIDE + Math.floor((x / OUT / 2 + 0.5) * SIDE));
    return { light: bright(disk, k) / 255 ** 2, seen: disk[k + 3] / 255 };
  };

test('a spot in the disk is where the photo shows it', () => {
  for (const flip of [false, true])
    for (const g of [GALAXY, { ...GALAXY, ra: 0.02, dec: -71, angle: 160, ratio: 0.35 }]) {
      const p = { ...PHOTO, ra: g.ra + 0.01, dec: g.dec - 0.005 },
        how = lying(g, flip),
        frame = laidOut(g, p, how),
        side = cross(how.up, how.long);
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [-0.7, 0.5], [0.4, -0.8]]) {
        const spot = add(mul(fromSky(g.ra, g.dec), g.far), mul(add(mul(how.long, x), mul(side, y)), g.wide / 2)),
          [u, v] = inPhoto(p, unit(spot)),
          [a, b] = seenAt(frame, x, y);
        close(a, u, 0.002, `left ${x} ${y}`);
        close(b, v, 0.002, `top ${x} ${y}`);
      }
      close(len(frame.home), 1, 1e-6, 'the way to us');
      close(Math.abs(frame.home[0]), 0, 1e-6, 'we look along its long side');
    }
});

test('its light comes back out of the photo: the sky, the disk, and the ball in the middle', () => {
  const frame = laidOut(GALAXY, PHOTO, lying(GALAXY, false)),
    read = more => goOn(readPhoto(photograph(GALAXY, PHOTO, more), W, H, frame)),
    round = read({ sky: 0.06 }),
    flat = read({ ball: 0 });
  close(round.sky[0], 0.06, 0.02, 'the sky');
  assert.equal(round.disk.length, 4 * SIDE * SIDE);
  assert.equal(round.ball.length, 4 * ROW);
  // Outward, it gets darker, and nothing is left at the end.
  const along = [0.2, 0.5, 0.8, 1.1].map(r => [0, 1, 2, 3, 4, 5, 6, 7].reduce((s, k) => s + diskAt(round, r * Math.cos(k), r * Math.sin(k)).light, 0));
  for (let k = 1; k < along.length; k++) assert.ok(along[k] < 0.75 * along[k - 1], along.join(' '));
  assert.equal(diskAt(round, OUT * 0.98, 0).light, 0);
  // A ball only where there is one, and it is brightest in its middle.
  assert.ok(round.bulge > 0.25 && round.bulge > 2.5 * flat.bulge, `${round.bulge} ${flat.bulge}`);
  for (let k = 1; k < ROW; k++) assert.ok(bright(round.ball, 4 * k) <= bright(round.ball, 4 * k - 4) + 1, `ring ${k} of ${BALL}`);
});

test('a galaxy that is larger or smaller than the catalogs say is measured again', () => {
  const frame = laidOut(GALAXY, PHOTO, lying(GALAXY, false)),
    size = k => goOn(readPhoto(photograph(GALAXY, PHOTO, { size: k }), W, H, frame)).size;
  close(size(1.3) / size(1), 1.3, 0.12, 'larger');
  close(size(0.8) / size(1), 0.8, 0.1, 'smaller');
});

test('a photo that is not where it says, or a galaxy that lies another way, is put right', () => {
  const lies = lying(GALAXY, false),
    data = photograph(GALAXY, PHOTO),
    real = laidOut(GALAXY, PHOTO, lies),
    // The record says that it is a sixth of the galaxy farther east.
    off = laidOut(GALAXY, { ...PHOTO, ra: PHOTO.ra + 0.024 }, lies),
    moved = goOn(straightened(data, W, H, off, GALAXY));
  assert.ok(Math.hypot(off.at[0] - real.at[0], off.at[1] - real.at[1]) > 0.045);
  close(moved.frame.at[0], real.at[0], 0.02, 'its middle');
  close(moved.frame.at[1], real.at[1], 0.02, 'its middle');
  assert.equal(moved.angle, undefined);
  // The catalogs have it standing the other way.
  const wrong = { ...GALAXY, angle: GALAXY.angle + 80 },
    { angle, ratio } = goOn(straightened(data, W, H, laidOut(wrong, PHOTO, lying(wrong, false)), wrong));
  close(((angle % 180) + 180) % 180, GALAXY.angle, 12, 'its angle');
  close(ratio, GALAXY.ratio, 0.01, 'its shape stays');
  // Or much flatter than it is. Next to a large neighbor nobody can tell.
  const thin = { ...GALAXY, ratio: 0.3 },
    lain = laidOut(thin, PHOTO, lying(thin, false));
  close(goOn(straightened(photograph(GALAXY, PHOTO, { ball: 0 }), W, H, lain, thin)).ratio, GALAXY.ratio, 0.12, 'its shape');
  assert.equal(goOn(straightened(data, W, H, lain, thin, false)).ratio, undefined);
});

test('the side with the dust before the bright middle is the near one', () => {
  for (const dusty of [1, -1]) {
    const near = map([GALAXY]),
      data = photograph(GALAXY, PHOTO, { dusty }),
      { read, up, long } = goOn(portraitOf(near, 0, PHOTO, data, W, H)),
      // Which way in the sky is the dusty side? In the photograph, the disk leaned as `lying` says at first.
      first = lying(GALAXY, false),
      dust = mul(cross(first.up, first.long), dusty),
      out = fromSky(GALAXY.ra, GALAXY.dec),
      side = cross(up, long),
      there = mul(side, Math.sign(dot(sub(dust, mul(out, dot(dust, out))), side)));
    assert.ok(dot(there, out) < -0.3, `the dusty side is farther away (${dusty})`);
    assert.equal(read.near, Math.sign(read.frame.home[1]));
  }
  // Without dust, nobody knows.
  assert.equal(goOn(portraitOf(map([GALAXY]), 0, PHOTO, photograph(GALAXY, PHOTO), W, H)).read.near, 0);
});

test('a neighbor in the same photo is taken out, without leaving a hole or an edge', () => {
  const neighbor = { ...GALAXY, ra: 202.075, dec: 47.045, wide: 0.03, kind: 'lenticular' },
    near = map([GALAXY, neighbor]),
    how = lying(GALAXY, false),
    [found, ...none] = besides(near, 0, how),
    data = photograph(GALAXY, PHOTO, { neighbor });
  assert.equal(none.length, 0);
  const [u, v] = seenAt(laidOut(GALAXY, PHOTO, how), found.x, found.y),
    [a, b] = inPhoto(PHOTO, fromSky(neighbor.ra, neighbor.dec));
  close(u, a, 0.005, 'where it is');
  close(v, b, 0.005, 'where it is');
  const read = (data, others) => goOn(readPhoto(data, W, H, laidOut(GALAXY, PHOTO, how), { others })),
    clean = read(data, [found]),
    left = read(data, []),
    alone = read(photograph(GALAXY, PHOTO), []),
    at = read => diskAt(read, found.x / read.size, found.y / read.size);
  assert.ok(at(left).light > 2 * at(alone).light, `it is not in the photo: ${at(left).light}, ${at(alone).light}`);
  assert.ok(at(clean).light < 1.4 * at(alone).light, `it is still there: ${at(clean).light}, ${at(alone).light}`);
  assert.ok(at(clean).seen < 0.05, 'the photo counts where the neighbor is');
  // Farther out, the photo counts more and more, until it is all that counts.
  const outward = Array.from({ length: 60 }, (_, k) => diskAt(clean, (found.x - found.r * k * 0.03) / clean.size, found.y / clean.size).seen),
    between = new Set(outward.filter(v => v > 0.02 && v < 0.98));
  assert.equal(outward.at(-1), 1);
  assert.deepEqual(outward, [...outward].sort((a, b) => a - b));
  assert.ok(between.size > 2, 'there is an edge');
});

test('reading it a little at a time gives the same as all at once', () => {
  const near = map([GALAXY]),
    data = photograph(GALAXY, PHOTO, { dusty: 1 }),
    whole = goOn(portraitOf(near, 0, PHOTO, data, W, H)),
    work = portraitOf(near, 0, PHOTO, data, W, H);
  let part = null,
    times = 0;
  while (!(part = goOn(work, 0))) times++;
  assert.ok(times > 60, `it only paused ${times} times`);
  assert.deepEqual(part, whole);
});

// --- With the real ones -------------------------------------------------------------------------------------------------------------

const file = name => new URL(`../site/data/${name}`, import.meta.url),
  json = name => JSON.parse(readFileSync(file(`${name}.json`), 'utf8')),
  near = openNear(new Uint8Array(readFileSync(file('galaxies.bin'))).buffer),
  names = json('galaxy-names').names.map(line => line.split('|')),
  { photos } = json('photos'),
  best = bestPhotos(near, photos, names),
  bySlug = new Map([...names.keys()].reverse().flatMap(i => names[i].map(name => [slugOf(name), i])));

test('only photos of disks that show most of the galaxy are used', () => {
  assert.ok(best.size > 150 && best.size < 400, `${best.size} galaxies`);
  for (const [i, { p, part, across }] of best) {
    const g = near.of(i),
      [u, v] = inPhoto(p, fromSky(g.ra, g.dec));
    assert.equal(p.tel, 'h');
    assert.ok(u > 0 && u < 1 && v > 0 && v < 1, `${names[i][0]} is not in ${p.id}`);
    assert.ok(part > 0.72 && part <= 1 + 1e-9 && across >= 480, `${names[i][0]}: ${part} ${across}`);
    assert.ok(g.ratio >= 0.33 && !['elliptical', 'dwarf', 'globular'].includes(g.kind), `${names[i][0]} is no disk that we can look onto`);
  }
  assert.equal(best.get(bySlug.get('whirlpool')).p.id, 'heic0506a');
  for (const slug of ['ngc-4038', 'm-82', 'sombrero']) assert.ok(!best.has(bySlug.get(slug)), slug);
});

test('every stop of the flight has one, from the nearest to the farthest', () => {
  assert.equal(new Set(UP_CLOSE.map(([slug]) => slug)).size, UP_CLOSE.length);
  let last = 0;
  for (const [slug, line] of UP_CLOSE) {
    const i = bySlug.get(slug);
    assert.ok(best.has(i), `there is no photo of ${slug}`);
    assert.equal(slugOf(names[i][0]), slug);
    assert.match(line, /^\p{Lu}.{20,61}\.$/u, line);
    assert.doesNotMatch(line, /[—'"]| {2}/, line);
    const { far } = near.of(i);
    assert.ok(far >= last, `${slug} is nearer than the one before it`);
    last = far;
  }
});

test('the photo of a galaxy leads to it', async () => {
  const led = photos.filter(p => p.galaxy);
  assert.ok(led.length > 150, `${led.length} photos`);
  for (const p of led) assert.ok(best.has(bySlug.get(p.galaxy)), p.galaxy);
  // The job does the same again, whatever there was before. Two galaxies are in this one, and the larger counts.
  const again = await withGalaxies(photos.map(p => ({ ...p, galaxy: 'nowhere' })));
  assert.deepEqual(again, photos);
  assert.equal(photos.find(p => p.id === 'heic0506a').galaxy, 'whirlpool');
});

test('a photo may take long, as long as more of it keeps coming', async () => {
  const { createServer } = await import('node:http'),
    { patiently } = await import('../site/js/gl/pieces.js'),
    server = createServer((q, r) => {
      if (q.url === '/none') return r.writeHead(404).end();
      r.writeHead(200, { 'content-type': 'image/jpeg' });
      let n = 0;
      const drip = setInterval(() => {
        r.write(Buffer.alloc(10, 65 + n));
        if (++n < 6) return;
        clearInterval(drip);
        if (q.url === '/slow') r.end(); // the other one says nothing more
      }, 60);
    });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const at = path => `http://127.0.0.1:${server.address().port}${path}`;
  try {
    const whole = await patiently(at('/slow'), 250);
    assert.equal(whole.size, 60);
    assert.equal(whole.type, 'image/jpeg');
    await assert.rejects(patiently(at('/stuck'), 250), { name: 'AbortError' });
    await assert.rejects(patiently(at('/none'), 250), e => e.status === 404);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
