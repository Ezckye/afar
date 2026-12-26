// How a clip is put together: how large, how the camera moves, and what is written on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CODECS, FPS, LENGTHS, LOW, SHAPES, bitsFor, digits, fileName, firstOf, frameOf, gently, highAt, inWords, landUnder, landing, lightFor, midGalaxy, midway, plainly, rowsOf, sizeOf, starves, underWords, unsqueezed, wayHome, wholeAt, wideFor, wider } from '../site/js/film.js';
import { AU, EARTH_R, earth } from '../site/js/astro.js';
import { squash } from '../site/js/camera.js';
import { RAD, len } from '../site/js/math.js';
import { FAMOUS } from '../site/js/about/galaxies.js';

/** Every hundredth of the way. */
const along = Array.from({ length: 101 }, (_, i) => i / 100);
const rising = list => list.every((x, i) => !i || x >= list[i - 1]);

test('every shape can be written by the encoders we ask for', () => {
  // How demanding H.264 of a level may be, from its standard, table A-1: blocks of 16 by 16 pixels in a picture, and in a second.
  const MOST = { 40: [8192, 245760], 42: [8704, 522240], 50: [22080, 589824] };
  for (const { wide, high } of Object.values(SHAPES)) {
    assert.ok(wide % 2 === 0 && high % 2 === 0, 'colors are kept for two pixels at a time');
    const blocks = Math.ceil(wide / 16) * Math.ceil(high / 16);
    for (const codec of CODECS.filter(c => c.startsWith('avc1'))) {
      const [inOne, inAll] = MOST[parseInt(codec.slice(-2), 16)];
      assert.ok(blocks <= inOne && blocks * FPS <= inAll, codec);
    }
  }
});

test('no clip gets too large to be sent', () => {
  for (const shape of Object.values(SHAPES))
    for (const long of [...LENGTHS, 150]) {
      const size = (bitsFor(shape, long) * long) / 8;
      assert.ok(size <= 75.1e6, `${shape.name}, ${long} s`);
      assert.ok(bitsFor(shape, long) > 3.5e6, 'and still looks good');
    }
});

test('an encoder that has overspent and then starves the picture is noticed, and no other one', () => {
  const bits = 2e6, // so each picture may have 8.3 kB
    times = (n, kb) => Array(n).fill(kb * 1e3),
    // What Chrome's own encoder did when the camera left the stars around us for the Milky Way, in kB for each picture. After this it was down to 1 for more than a second.
    real = [93.6, 68.8, 57.3, 46.8, 37, 26.6, 17.4, 11.8, 12.1, 12.7, 13, 14.8, 15.7, 16.7, 16.2, 15.7, 16.6, 17.7, 18.3, 18.7, 18.8, 19, 18.5, 16.3, 16, 15.2, 14.8, 14.3, 13.1, 12.4, 11.5, 10.5, 10.1, 8.6, 7.9, 7.9, 6.5, 6.1, 5.3, 4.3, 4, 3.4, 3.1, 2.8, 2.4].map(kb => kb * 1e3),
    noticed = sizes => sizes.findIndex((_, i) => starves(sizes.slice(0, i + 1), bits));
  assert.ok(noticed([...times(60, 8), ...real]) - 60 <= real.length, 'before the picture falls apart');
  assert.equal(noticed(times(300, 8.3)), -1, 'one that keeps to its share');
  assert.equal(noticed(times(300, 16)), -1, 'one that always takes too much, but doesn’t save');
  assert.equal(noticed([...times(100, 8.3), ...times(200, 0.4)]), -1, 'something dark, for which it needs little');
  assert.equal(noticed([60e3, ...times(100, 7.4)]), -1, 'a single large picture');
  assert.equal(starves(real.slice(10), bits), false, 'a new one gets some time');
});

test('the words keep clear of what the apps lay over a clip', () => {
  const { clear } = SHAPES.upright,
    { w, h } = frameOf('upright'),
    px = 1920 / h;
  assert.equal(w * SHAPES.upright.ratio, 1080);
  assert.ok(clear.bottom * px >= 350, 'the caption');
  assert.ok(clear.right * px >= 90, 'the buttons');
  assert.ok(clear.top * px >= 250, 'the name of the app');
  for (const shape of Object.keys(SHAPES)) assert.ok(underWords(shape, SHAPES[shape].words) < 0.48, 'and leave more than half of it to the picture');
});

test('the camera sets off gently and lands softly', () => {
  for (const way of [gently, landing]) {
    assert.equal(way(0), 0);
    assert.equal(way(1), 1);
    assert.ok(rising(along.map(way)));
    assert.ok(way(0.02) < 0.01 && 1 - way(0.98) < 0.01);
    assert.equal(way(-1), 0);
    assert.equal(way(2), 1);
  }
});

test('the way from a city goes up, on, and stays for a while', () => {
  for (const long of LENGTHS) {
    const { up, on, stay } = wayHome(long);
    assert.ok(Math.abs(up + on + stay - long) < 1e-9);
    assert.ok(up >= 1.5 && on >= 3 && stay >= 1, `${long} s`);
  }
  for (const low of Object.values(LOW)) {
    const heights = along.map(x => highAt(x * 3, 3, low, 15000));
    assert.equal(heights[0], low);
    assert.ok(Math.abs(heights.at(-1) - 15000) < 1e-6);
    assert.ok(rising(heights));
  }
});

test('from the top of it, all of the Earth is in the picture', () => {
  for (const shape of Object.keys(SHAPES)) {
    const frame = frameOf(shape),
      far = wholeAt(EARTH_R, 0.72, 42, frame),
      half = Math.tan(Math.asin(EARTH_R / far)) / Math.tan((21 * Math.PI) / 180); // as a share of half the height
    assert.ok(Math.abs((half * frame.h) / Math.min(frame.w, frame.h) - 0.72) < 1e-9, shape);
  }
});

test('a clip of another shape shows as much of what we look at as the page', () => {
  const page = { w: 1068, h: 900 };
  assert.ok(Math.abs(wider(page, { w: 540, h: 540 }) - 1) < 1e-9, 'the height is the narrower side in both');
  assert.ok(Math.abs(wider(page, frameOf('upright')) - 16 / 9) < 1e-9, 'an upright one has to go back');
  assert.ok(wider({ w: 390, h: 844 }, frameOf('upright')) < 1, 'and coming from a phone, a little closer');
});

test('numbers as people read them', () => {
  assert.equal(digits(258.4), '258');
  assert.equal(digits(1084.6), '1,080');
  assert.equal(digits(1391234567), '1,390,000,000');
  assert.equal(inWords(25412), '25,400');
  assert.equal(inWords(1.3912e9), '1.39 billion');
  assert.equal(inWords(9.996e8), '1 billion', 'and not 1000 million');
  assert.equal(inWords(2.5e6), '2.5 million');
});

test('how long light needs, from a city to a galaxy', () => {
  assert.equal(lightFor(426), '0.001 seconds');
  assert.equal(lightFor(35786), '0.1 seconds');
  assert.equal(lightFor(384400), '1.3 seconds');
  assert.match(lightFor(1.496e8), /^8 minutes/);
  assert.equal(lightFor(4.0e13), '4.2 years');
  assert.equal(lightFor(6.0e15), '634 years');
  assert.match(lightFor(2.4e19), /^2\.5\d million years$/);
});

test('what is at the edge of the planets’ map is still there at true distances', () => {
  const now = Date.UTC(2026, 11, 25),
    half = 0.3,
    k = 0.42;
  for (const dist of [6e8, 1.15e9, 7.8e9]) {
    // A thing at the edge of the picture, as the map draws it, and where it really is.
    const edge = dist * half,
      real = AU * (edge / AU) ** (1 / k);
    assert.ok(Math.abs(len(squash([real, 0, 0], k, now)) / edge - 1) < 0.02, 'that is how the map is squeezed');
    assert.ok(Math.abs(real / unsqueezed(dist, k, half) / half - 1) < 1e-9);
  }
  assert.ok(Math.abs(len(earth(now)) / AU - 1) < 0.02);
  assert.equal(unsqueezed(4.5e6, k, half), 4.5e6, 'close to the Sun, nothing changes');
  assert.equal(unsqueezed(1e9, 1, half), 1e9);
});

test('names in the middle of a sentence', () => {
  assert.equal(midway('The Moon'), 'the Moon');
  assert.equal(midway('Voyager 1'), 'Voyager 1');
  assert.equal(midway('A storm on Saturn'), 'a storm on Saturn');
  assert.equal(midway('Space station'), 'the Space Station');
  for (const name of ['Grand Canyon', 'Dead Sea', 'South Pole', 'Great Barrier Reef', 'Strait of Gibraltar', 'Suez Canal', 'Bahamas']) assert.equal(midway(name), `the ${name}`);
  for (const name of ['Mount Fuji', 'Lake Baikal', 'Greenland', 'Kilimanjaro', 'Olympus Mons', 'Sagittarius A*', 'Apollo 11', 'Orion']) assert.equal(midway(name), name);
  assert.equal(midGalaxy('Whirlpool'), 'the Whirlpool');
  for (const name of ['Andromeda', 'Triangulum', 'Bode’s Galaxy', 'NGC 1300', 'Centaurus A', 'M 87']) assert.equal(midGalaxy(name), name);
  assert.ok(FAMOUS.length > 5);
});

test('the first sentence of a text, unless it is too long to be read in passing', () => {
  assert.equal(firstOf('A cold desert, red with rust. Billions of years ago it had rivers.'), 'A cold desert, red with rust.');
  assert.equal(firstOf('It is 4.2 light-years away. That is close.'), 'It is 4.2 light-years away.');
  assert.equal(firstOf('No end'), 'No end');
  assert.equal(firstOf(`${'Very '.repeat(40)}long.`), '');
  assert.equal(firstOf(''), '');
});

test('nobody is asked to press anything on a clip', () => {
  assert.equal(plainly('1,353,779 asteroids are known. Press any of them.'), '1,353,779 asteroids are known.');
  assert.equal(plainly('Pull the snowball back, and let go.'), '');
  assert.equal(plainly('The light of “Sputnik” is 5.1 light-years away by now.'), 'The light of “Sputnik” is 5.1 light-years away by now.');
  assert.equal(plainly('It says “Stop.” Turn it, go closer, and press any of them. Then it stops'), 'It says “Stop.” Then it stops');
  assert.equal(plainly('Turns once in 243 days. Pressed flat.'), 'Turns once in 243 days. Pressed flat.');
  assert.equal(plainly(''), '');
});

test('from the ground, the land ends right above the words', () => {
  for (const shape of Object.keys(SHAPES))
    for (const high of [90, 176, 320])
      for (const fov of [30, 55, 90]) {
        const covered = underWords(shape, high),
          up = landUnder(fov, covered),
          half = Math.tan((fov / 2) * RAD),
          // The picture is slid up by half of what the words cover, so that what the camera looks at stands in the middle of the rest.
          horizon = (1 + covered - Math.tan(up * RAD) / half) / 2;
        assert.ok(horizon > covered && horizon < covered + 0.02, `${shape}, words ${high} high, ${fov} degrees: ${horizon.toFixed(3)} for ${covered.toFixed(3)}`);
        assert.ok(up > 0 && up < fov / 2, 'the horizon is still in the picture');
      }
});

test('a star in the sky doesn’t stand at the upper edge of a clip', () => {
  for (const shape of Object.keys(SHAPES))
    for (const el of [8, 25, 42, 60, 75])
      for (const fov of [54, 72, 90]) {
        const covered = underWords(shape, 176),
          wide = wideFor(el, fov, covered),
          up = landUnder(wide, covered),
          at = (1 + covered + Math.tan((el - up) * RAD) / Math.tan((wide / 2) * RAD)) / 2; // 1 is the upper edge
        assert.ok(wide >= fov && wide <= 101);
        assert.ok(at < 0.865 || wide >= 100, `${shape}: ${el} degrees up stands at ${at.toFixed(2)} of the height, ${wide} degrees wide`);
        assert.ok(wide === fov || at > 0.84, 'and no wider than that needs');
      }
});

test('a text is cut into rows that fit, and no word is lost', () => {
  const wide = t => t.length;
  for (const text of ['From Shanghai to the Whirlpool', 'A ball of gas so light that it would float, if there were an ocean big enough.', 'One', 'Jump on other worlds'])
    for (const room of [12, 20, 34, 80]) {
      const rows = rowsOf(text, room, wide);
      assert.equal(rows.join(' '), text);
      assert.ok(rows.every(r => wide(r) <= room || !r.includes(' ')), `${text}, ${room}: ${rows}`);
    }
  const rows = rowsOf('It would float if there were an ocean', 33, wide);
  assert.equal(rows.length, 2);
  assert.ok(rows[1].length > 13, 'no word stands alone in the last row');
});

test('a file has a name that every computer takes', () => {
  assert.equal(fileName('From Shanghai to Saturn'), 'Afar, From Shanghai to Saturn.mp4');
  assert.equal(fileName('Olbers’s “dark” sky / a\\b: *?<>|'), 'Afar, Olberss dark sky  ab.mp4');
  assert.equal(fileName('上海'), 'Afar, 上海.mp4');
  assert.equal(fileName('???'), 'Afar, a clip.mp4');
  assert.ok(fileName('x'.repeat(300)).length < 100);
  assert.equal(sizeOf(5.24e6), '5.2 MB');
  assert.equal(sizeOf(15.6e6), '16 MB');
});
