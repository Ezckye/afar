// Words on the Moon: what an address can carry, how letters fill their place, who can read them from the Earth, the nights on which the light is right, and
// from where all of them can be seen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LENSES, MOST_LETTERS, PIXEL, PLACES, RIM, ROOM, breakUp, codeOf, dawnOf, fit, legible, lensFor, nights, overlook, partsOf, powerFor, sightOf, textOf, turnedFor, wholeFrom } from '../site/js/carve.js';
import { MOON_R, compass, earth, lookToward, moon } from '../site/js/astro.js';
import { DEG, RAD, add, angle, cross, dot, len, mul, sub, unit } from '../site/js/math.js';
import { sunOver } from '../site/js/daylight.js';
import { pitchOver } from '../site/js/camera.js';
import * as TEXTS from '../site/js/about/words.js';

const HOUR = 36e5,
  DAY = 24 * HOUR,
  SHANGHAI = { lat: 31.23, lon: 121.47 },
  SYDNEY = { lat: -33.87, lon: 151.21 },
  /** A font whose small letters are all half as wide as it is high, and its capitals and Chinese signs wider. */
  wide = line => [...line].reduce((sum, c) => sum + (/\p{Script=Han}/u.test(c) ? 1 : /\p{Lu}/u.test(c) ? 0.7 : c === ' ' ? 0.25 : 0.5), 0);

test('what is written goes into an address, and comes out again', () => {
  for (const text of ['Hello', 'Hello, Earth!', 'I ♥ U', '你好，月亮', 'こんにちは', 'مرحبا', 'Grüße aus Köln?', '👩‍🚀 was here', '~/+=&#%"<b>']) {
    const code = codeOf(text);
    assert.match(code, /^[\w-]+$/, text); // nothing that a program could take off, or write in another way
    assert.equal(textOf(code), text);
  }
  assert.equal(textOf(codeOf('x'.repeat(200))).length, MOST_LETTERS);
  assert.equal([...legible('👩'.repeat(200))].length, MOST_LETTERS); // and none of them is cut in half
  assert.equal(legible('  one\n\ttwo   three '), 'one two three ');
  assert.equal(legible('a\u202eb\u0007c'), 'a b c'); // nothing that turns the direction of a text around
  for (const nonsense of ['%%%', 'gg', '_w', '', undefined, 'a'.repeat(5)]) assert.equal(typeof textOf(nonsense), 'string');
  assert.equal(textOf('_____'), '');
});

test('a text is broken where a reader would break it', () => {
  const lines = (text, n) => breakUp(partsOf(text), n, wide);
  assert.deepEqual(lines('Hello from Shanghai', 2), ['Hello from', 'Shanghai']);
  assert.deepEqual(lines('你好，月亮', 2), ['你好，', '月亮']); // anywhere in Chinese, but not before a comma
  /** The shortest that the longest of n lines can be, by trying all ways to break a text at its spaces. */
  const shortest = (words, n) =>
    n === 1 ? wide(words.join(' ')) : Math.min(...words.slice(1).map((_, i) => Math.max(wide(words.slice(0, i + 1).join(' ')), shortest(words.slice(i + 1), n - 1))));
  for (const text of ['To be, or not to be, that is the question', 'Good night, everyone in Hamburg', 'a b c d e f g', '月が綺麗ですね。', 'one'])
    for (const n of [1, 2, 3, 4]) {
      const all = lines(text, n);
      assert.ok(all.length <= n);
      assert.equal(all.join(' ').replaceAll(' ', ''), text.replaceAll(' ', '')); // nothing gets lost
      if (text.includes(' ')) assert.ok(Math.abs(Math.max(...all.map(wide)) - shortest(text.split(' '), n)) < 1e-9, `${text}: ${all.join(' / ')}`);
    }
});

test('letters are as large as their place allows', () => {
  for (const text of ['O', 'Hello', 'Hello from Shanghai', 'Good night, everyone in Shanghai and in Hamburg', '你好', 'Donaudampfschifffahrtsgesellschaft']) {
    const f = fit(text, false, wide);
    assert.ok(f.wide <= ROOM.w + 1e-6 && f.tall <= ROOM.h + 1e-6 && f.high <= ROOM.high + 1e-6, text);
    assert.ok(f.wide > ROOM.w - 1e-6 || f.tall > ROOM.h - 1e-6 || f.high > ROOM.high - 1e-6, `${text} could be larger`);
    // Over the whole face, no corner of any line comes too close to the edge of the Moon.
    const all = fit(text, true, wide),
      far = all.lines.map((line, i) => Math.hypot((wide(line) * all.em) / 2, Math.abs(i - (all.lines.length - 1) / 2) * all.leading + all.high / 2));
    assert.ok(Math.abs(Math.max(...far) - RIM) < 1e-6, text);
  }
  const high = text => fit(text, false, wide).high;
  assert.ok(high('Hello') > high('Hello from Shanghai and from Hamburg') && high('Hello') > high('Donaudampfschifffahrtsgesellschaft'));
  assert.equal(fit('Hello, everyone', false, wide).lines.length, 2);
  assert.equal(fit('你好', false, wide).lines.length, 1);
});

test('who can read it from the Earth goes by the chart at the eye doctor’s', () => {
  const FAR = 384400 - MOON_R; // from the middle of the Earth to the ground of the Moon, on average
  for (const [high, lens] of [[1500, 1], [105, 20], [50, 50], [20, 100]]) {
    assert.equal(lensFor(high), lens);
    const seen = (high / FAR) * DEG * 60 * lens; // in arcminutes. Letters of 5 are the smallest that good eyes can read.
    assert.ok(seen > (lens === 1 ? 6.5 : 9.5) && seen < 25, `${high} km look ${seen}′ high`);
  }
  assert.ok(Math.abs(powerFor(553) - 1) < 0.01);
  // Near the edge of the Moon, letters look narrower, and in one place they would need more.
  assert.ok(lensFor(105, PLACES.crises) > lensFor(105, PLACES.tranquility));
  assert.ok(LENSES.every((l, i) => !i || l > LENSES[i - 1]));
  // A pixel at arm's length, 28 inches away, is 1/96 of an inch.
  assert.ok(Math.abs(PIXEL * RAD * 28 * 96 - 1) < 1e-6);
});

/** What anyone can check about a night: how high the Sun is over the words and over the city, and how high the Moon is up there. */
const night = (key, site, ms) => ({
  light: sunOver('moon', PLACES[key], ms),
  sun: lookToward(site, unit(mul(earth(ms), -1)), ms).el,
  moon: sightOf(PLACES[key], site, ms).el,
  phase: angle(mul(moon(ms), -1), mul(add(earth(ms), moon(ms)), -1)) * DEG, // 0 when it is full
});
test('on the nights that it finds, the words are full of shadows and the Moon stands in a dark sky', () => {
  const from = Date.UTC(2026, 11, 25);
  for (const site of [SHANGHAI, SYDNEY, { lat: 53.55, lon: 10 }, { lat: 69.65, lon: 18.96 }])
    for (const key of ['tranquility', 'serenity', 'crises', 'rains', 'storms', 'clouds']) {
      const all = nights(PLACES[key], site, from, 3, 300);
      assert.ok(all.length === 3 && all.every(({ ms }, i) => ms > (i ? all[i - 1].ms + 3 * DAY : from)), key);
      for (const { ms, dawn } of all) {
        const n = night(key, site, ms);
        assert.ok(n.light > 4 && n.light < 33 && n.sun < -6.9 && n.moon >= 12, `${key}: ${JSON.stringify(n)}`);
        // While the Sun comes up over them, it stands higher an hour later.
        assert.equal(sunOver('moon', PLACES[key], ms + HOUR) > n.light, dawn);
      }
    }
  assert.deepEqual(nights(PLACES.moscow, SHANGHAI, from), []);
  // Across the whole face there is no light that is low everywhere, but there is a full Moon. This is that of January 22, 2027, 12:17 UTC (NASA).
  const [, next] = nights(PLACES.face, SHANGHAI, from);
  assert.ok(Math.abs(next.ms - Date.UTC(2027, 0, 22, 12, 17)) < 2.3 * DAY && next.dawn === null);
  assert.ok(night('face', SHANGHAI, next.ms).phase < 30);
});

test('south of the equator the words stand on their head, and the rising Moon lies on its side', () => {
  const [{ ms }] = nights(PLACES.serenity, SHANGHAI, Date.UTC(2026, 11, 25), 1, 300);
  assert.ok(Math.abs(turnedFor(PLACES.serenity, SHANGHAI, ms)) < 40);
  const [down] = nights(PLACES.serenity, SYDNEY, Date.UTC(2026, 11, 25), 1, 300);
  assert.ok(Math.abs(turnedFor(PLACES.serenity, SYDNEY, down.ms)) > 130);
  // Another way to the same: the way from the words to the north pole of the Moon, next to the way straight up in the sky.
  for (let h = -6; h <= 6; h += 3) {
    const t = ms + h * HOUR,
      here = sightOf(PLACES.serenity, SHANGHAI, t),
      north = sightOf({ ...PLACES.serenity, lat: PLACES.serenity.lat + 1 }, SHANGHAI, t),
      way = Math.atan2(((north.az - here.az + 540) % 360 - 180) * Math.cos(here.el * RAD), north.el - here.el) * DEG;
    assert.ok(Math.abs(((way - turnedFor(PLACES.serenity, SHANGHAI, t) + 540) % 360) - 180) < 1.5, `${h} h: ${way}`);
  }
});

test('the light needs as long for the words as the Moon needs to turn by them', () => {
  for (const key of ['tranquility', 'storms', 'moscow']) {
    const place = PLACES[key],
      { first, last } = dawnOf(place, 280, Date.UTC(2026, 11, 25)),
      [east, west] = [1, -1].map(way => ({ lat: place.lat, lon: place.lon + ((way * 280) / MOON_R / Math.cos(place.lat * RAD)) * DEG }));
    // It begins shortly before the Sun gets to the last letter, and ends when it has just come up over the first one.
    const [before, after] = [sunOver('moon', east, first), sunOver('moon', west, last)];
    assert.ok(before < 0 && before > -1 && after > 0 && after < 1, `${key}: ${before}, ${after}`);
    assert.ok(sunOver('moon', west, first) < -10 && sunOver('moon', east, last) > 10);
    const turns = (last - first) / (29.53 * DAY),
      reach = (2 * 280) / (2 * Math.PI * MOON_R * Math.cos(place.lat * RAD));
    assert.ok(turns / reach > 1.03 && turns / reach < 1.09, `${key}: ${turns}, not ${reach}`);
  }
});

/** Where a point of the ground is in the picture, in pixels from its middle: right and up. The camera is over `onto`, north of the middle of the words, and looks north. */
function shown({ high, onto }, x, y, h, fov, tilt) {
  const place = (a, b) => unit([a / MOON_R, Math.sin(b / MOON_R), Math.cos(b / MOON_R)]), // east, north, up, close enough for a few hundred km
    aim = [0, Math.sin(onto), Math.cos(onto)],
    pitch = pitchOver(tilt, high),
    // The camera hangs so that this spot is in the middle of the picture: south of it by so much around the Moon.
    south = Math.asin(Math.min(1, (1 + high) * Math.sin(pitch))) - pitch,
    eye = mul([0, Math.sin(onto - south), Math.cos(onto - south)], 1 + high),
    fwd = unit(sub(aim, eye)),
    up = unit(cross([1, 0, 0], fwd)),
    v = sub(place(x, y), eye),
    k = h / 2 / Math.tan((fov / 2) * RAD) / dot(v, fwd);
  assert.ok(dot(v, fwd) > 0 && len(v) > high * 0.99);
  return [v[0] * k, dot(v, up) * k * Math.sign(dot(up, [0, 1, 0]) || 1)];
}
test('from up there, all words are in the free part of the picture, and it couldn’t be lower', () => {
  for (const [w, t, room, h] of [[600, 105, { wide: 850, high: 440 }, 800], [560, 170, { wide: 850, high: 440 }, 800], [400, 390, { wide: 366, high: 338 }, 844], [150, 105, { wide: 366, high: 338 }, 844]]) {
    const at = overlook({ wide: w, tall: t }, room, h, 42, 0.25),
      seen = a => [-1, 1].flatMap(i => [-1, 1].map(j => shown(a, (i * w) / 2, (j * t) / 2, h, 42, 0.25)));
    const spots = seen(at),
      side = Math.max(...spots.map(p => Math.abs(p[0]))),
      [top, foot] = [Math.max(...spots.map(p => p[1])), Math.min(...spots.map(p => p[1]))];
    assert.ok(side <= room.wide / 2 + 4 && top - foot <= room.high + 4, `${w} × ${t}: ${side}, ${top}, ${foot}`);
    assert.ok(at.high <= 0.2 + 1e-9 || side > room.wide / 2 - 6 || top - foot > room.high - 6, `${w} × ${t} could be closer`);
  }
  // The whole Moon, in the lower of the two ways.
  const high = wholeFrom({ wide: 366, high: 338 }, 844, 42),
    across = (2 * Math.tan(Math.asin(1 / (1 + high)))) / (2 * Math.tan(21 * RAD)) * 844;
  assert.ok(across < 338 && across > 300, `${across} pixels`);
});

test('there is something to say about every place', () => {
  assert.deepEqual(Object.keys(TEXTS.THERE).sort(), Object.keys(PLACES).sort());
  for (const [note, line] of Object.values(TEXTS.THERE)) {
    assert.match(line, /^[\p{Lu}\d“].+[.”]$/u);
    assert.ok(note.length < 20 && !note.endsWith('.'), note);
  }
  for (const line of [TEXTS.LASTS, TEXTS.OTHERS, TEXTS.HOW].flat()) assert.match(line, /^[\p{Lu}\d“].+[.”]$/u, line);
  for (const [url, name, who] of TEXTS.SOURCES) assert.ok(url.startsWith('https://') && name && who, name);
  assert.equal(new Set(TEXTS.SOURCES.map(([url]) => url)).size, TEXTS.SOURCES.length);
});
