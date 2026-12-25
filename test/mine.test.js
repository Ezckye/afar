// A photo of the night sky that the visitor took: what its file says, how its stars are lifted out, when their light set out, and what the page and
// the helper in the background tell each other.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FILM, cameraAt, cleaned, painted, roomOf, setsOut, yearsBefore } from '../site/js/mine.js';
import { clockSaid, notesOf, takenAt } from '../site/js/exif.js';
import { atlasOf, dotsIn, filmOf, grayOf, landing, lookingAt } from '../site/js/plate.js';
import { DEG, RAD, angle, cross, dot, fromSky, unit } from '../site/js/math.js';
import * as TEXTS from '../site/js/about/mine.js';

/** Notes as cameras write them, by hand: after "Exif" comes the order of the bytes, then a list, and the times are in a second list. */
function file({ little, before = 40, model = 'iPhone 17 Pro', taken = '2026:10:19 19:54:37', zone = '-07:00', open = [1, 2], mm = 24 }) {
  const v = new DataView(new ArrayBuffer(600)),
    text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0))),
    from = before + 6,
    short = (at, n) => v.setUint16(from + at, n, little),
    long = (at, n) => v.setUint32(from + at, n, little),
    entry = (at, tag, kind, many, value) => {
      short(at, tag);
      short(at + 2, kind);
      long(at + 4, many);
      if (kind === 3) short(at + 8, value);
      else long(at + 8, value);
    };
  text(before, 'Exif');
  text(from, little ? 'II' : 'MM');
  short(2, 42);
  long(4, 8);
  short(8, 2);
  entry(10, 0x0110, 2, model.length + 1, 200);
  entry(22, 0x8769, 4, 1, 60);
  text(from + 200, model);
  short(60, 4);
  entry(62, 0x829a, 5, 1, 240);
  long(240, open[0]);
  long(244, open[1]);
  entry(74, 0x9003, 2, 20, 260);
  text(from + 260, taken);
  entry(86, 0x9011, 2, 7, 300);
  text(from + 300, zone);
  entry(98, 0xa405, 3, 1, mm);
  return v.buffer;
}

test('what the camera wrote into a photo is read, in either order of the bytes', () => {
  for (const little of [true, false]) {
    const notes = notesOf(file({ little }));
    assert.deepEqual(notes, { camera: 'iPhone 17 Pro', open: 0.5, taken: '2026:10:19 19:54:37', zone: '-07:00', mm: 24 });
    assert.equal(new Date(takenAt(notes)).toISOString(), '2026-10-20T02:54:37.000Z');
    // What is shown is the clock of the camera, wherever it was.
    assert.equal(new Date(clockSaid(notes)).toISOString(), '2026-10-19T19:54:00.000Z');
  }
  assert.deepEqual(notesOf(new ArrayBuffer(4000)), {}, 'a file without notes');
  assert.deepEqual(notesOf(new ArrayBuffer(3)), {}, 'a file of three bytes');
  assert.doesNotThrow(() => notesOf(file({ little: true }).slice(0, 130)), 'a file that ends in the middle');
  assert.equal(takenAt({}), null);
  assert.equal(takenAt({ taken: '0000:00:00 00:00:00' }), null, 'a camera whose clock was never set');
  assert.equal(clockSaid({}), null);
  assert.equal(takenAt({ taken: '2026:10:19 19:54:37' }), new Date(2026, 9, 19, 19, 54, 37).getTime(), 'without a zone, it is that of this device');
});

/** Some stars that are easy to follow, and a photo of them. */
const pose = cameraAt(fromSky(50, 20), [0, 0, 1], 600, 450, 26),
  SOME = [[300.3, 200.6, 0], [80, 90, 2], [500.5, 400.2, 3.4], [410, 60, 4]].map(([x, y, mag]) => ({ dir: lookingAt(pose, x, y), mag, color: [1, 0.9, 0.8] }));

test('a star can be taken out of a photo and put back', () => {
  const rgba = painted(pose, SOME, { seed: 5 }),
    dots = dotsIn(grayOf(rgba), 600, 450).slice(0, 4),
    { plate, reach } = cleaned(rgba, 600, 450, dots),
    at = (list, x, y) => list[(Math.floor(y) * 600 + Math.floor(x)) * 4 + 1];
  assert.equal(dots.length, 4);
  for (const [k, { x, y }] of dots.entries()) {
    assert.ok(at(rgba, x, y) > at(plate, x, y) + 40, `the star at ${x}, ${y} is still there`);
    assert.ok(at(plate, x, y) < 40, `where it was, the sky is ${at(plate, x, y)}`);
    assert.ok(reach[k] >= 4 && reach[k] < 40);
  }
  // Nothing gets brighter, and nothing changes away from the stars. So the photo minus its plate is the stars and nothing else.
  for (let y = 0; y < 450; y += 3)
    for (let x = 0; x < 600; x += 3) {
      const i = (y * 600 + x) * 4 + 1;
      assert.ok(plate[i] <= rgba[i]);
      if (dots.every((d, k) => Math.hypot(d.x - x, d.y - y) > reach[k] + 2)) assert.equal(plate[i], rgba[i], `changed at ${x}, ${y}`);
    }
});

test('the film of its light starts with the farthest star and ends when the shutter opens', () => {
  const [oldest, nearest] = [2600, 11],
    end = FILM.lasts - FILM.shutter;
  assert.ok(yearsBefore(0, oldest, nearest) > oldest, 'at first, no light is on its way');
  assert.equal(yearsBefore(end, oldest, nearest), 0);
  let before = Infinity;
  for (let t = 0; t < end; t += 0.5) {
    const years = yearsBefore(t, oldest, nearest);
    assert.ok(years < before);
    before = years;
  }
  for (const ly of [11, 25, 400, 2600]) {
    const t = setsOut(ly, oldest, nearest);
    assert.ok(t > 0 && t < end, `the light of ${ly} years sets out after ${t} s`);
    assert.ok(Math.abs(yearsBefore(t, oldest, nearest) / ly - 1) < 1e-9);
  }
  assert.ok(setsOut(9000, oldest, nearest) >= 0, 'one that is farther than the farthest is there from the start');
});

test('the painted photo looks where it should, and stands level', () => {
  const up = fromSky(10, 31),
    ahead = unit([0.3, 0.8, 0.1]),
    camera = cameraAt(ahead, up, 1600, 1200);
  assert.ok(angle(lookingAt(camera, 800, 600), ahead) < 1e-6);
  assert.ok(Math.abs(dot(camera.turn[0], up)) < 1e-9, 'its horizon is level');
  assert.ok(dot(camera.turn[1], up) > 0, 'and it is not upside down');
  assert.ok(Math.abs(filmOf(camera.lens, 1600, 1200) - 26) < 1e-9);
  // Trees stand at the foot of it, so there are no stars. It is the same photo every time.
  const low = cameraAt(unit(cross(up, unit(cross([1, 0, 0], up)))), up, 200, 150),
    a = painted(low, SOME, { up, seed: 4 }),
    b = painted(low, SOME, { up, seed: 4 });
  assert.deepEqual(a, b);
  const row = y => a.slice(y * 800, (y + 1) * 800).filter((_, i) => i % 4 === 2).reduce((sum, v) => sum + v, 0) / 200;
  assert.ok(row(5) > row(145) * 1.5, 'the sky is not brighter than the ground');
});

test('marks get as much room as the more important ones leave them', () => {
  const room = roomOf([fromSky(0, 0), fromSky(10, 0), fromSky(12, 0), fromSky(1, 0)]).map(r => r * DEG);
  assert.ok(room[0] > 179);
  for (const [i, want] of [[1, 10], [2, 2], [3, 1]]) assert.ok(Math.abs(room[i] - want) < 1e-6, `number ${i} has ${room[i]} degrees`);
});

test('the helper in the background paints a photo, recognizes it, and says how far it is', async () => {
  const said = [];
  Object.assign(globalThis, { onmessage: null, postMessage: message => said.push(message) });
  await import('../site/js/plate.worker.js');
  const bytes = readFileSync(new URL('../site/data/stars.bin', import.meta.url)),
    v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length),
    n = bytes.length / 8,
    dirs = new Float64Array(n * 3),
    mags = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    dirs.set(fromSky((v.getUint16(i * 8, true) / 65535) * 360, (v.getInt16(i * 8 + 2, true) / 32767) * 90), i * 3);
    mags[i] = v.getInt16(i * 8 + 4, true) / 1000;
  }
  onmessage({ data: { stars: { dirs, mags } } });
  assert.equal(said.length, 0, 'it only listens');
  const up = fromSky(300, 31),
    camera = cameraAt(unit(up.map((x, i) => x + 1.2 * unit(cross([0, 0, 1], up))[i])), up, 1000, 750);
  onmessage({ data: { id: 7, paint: { pose: camera, up, seed: 3, colors: new Float32Array(9000 * 3).fill(1), planets: [] } } });
  const { id, painted: photo } = said.pop();
  assert.equal(id, 7);
  assert.equal(photo.rgba.length, 1000 * 750 * 4);
  onmessage({ data: { id: 8, photo: photo.rgba.slice(), w: 1000, h: 750, mm: undefined } });
  assert.ok(said.every(m => m.id === 8), 'each answer says which photo it is about');
  const first = said[0],
    last = said.at(-1);
  assert.ok(first.dots.length > 40 && first.many >= first.dots.length);
  assert.ok(last.found, `not recognized: ${JSON.stringify(last.lost)}`);
  assert.equal(last.plate.length, photo.rgba.length);
  const { pose: got, stars, dots } = last.found;
  assert.ok(angle(lookingAt(got, 500, 375), lookingAt(camera, 500, 375)) < 0.1 * RAD);
  assert.ok(stars.length > dots * 0.6);
  for (const [i, x, y, reach] of stars) {
    const at = landing(camera, atlasOf(dirs, mags).star(i));
    assert.ok(Math.hypot(at[0] - x, at[1] - y) < 3 && reach > 3);
  }
  // A photo without stars: it says so.
  said.length = 0;
  onmessage({ data: { id: 9, photo: new Uint8ClampedArray(300 * 200 * 4).fill(30), w: 300, h: 200 } });
  assert.deepEqual(said.at(-1), { id: 9, lost: { dots: 0, odds: 0 } });
});

test('there is something to say about every photo', () => {
  const { INTRO, PRIVATE, TIPS, ALONE, WITHIN, PAINTED, LOST, BROKEN, HIDES, WHAT, HOW, SOURCES } = TEXTS;
  for (const text of [...INTRO, PRIVATE, ...TIPS, ...ALONE, WITHIN, PAINTED, ...LOST, ...BROKEN, HIDES, ...Object.values(WHAT), ...HOW]) {
    assert.match(text, /^[A-Z0-9“{].*[.”]$/s, text);
    assert.doesNotMatch(text, /—|--|'|"/, text);
  }
  assert.ok(/\{years\}/.test(WITHIN) && /\{place\}/.test(PAINTED) && /\{many\}/.test(WHAT.kepler) && /\{name\}.*\{years\}/.test(WHAT.quasar));
  for (const [url, name, from] of SOURCES) assert.ok(/^https:\/\//.test(url) && name && from);
});
