// Your own voice, there and back: how long that takes, who can send and who can hear it, when somebody speaks, and what a radio makes of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CALLED, KEPT, PLAYED, STEPS, byDelay, callTo, chance, dueAt, evenOut, fewer, hark, highpass, hissOf, keepOnly, knock, loudness, loudnessOf, onTheWay, pack, received, resample, sane, shortly, strength,
  thereAndBack, unpack, wave, whoSees,
} from '../site/js/echo.js';
import { makeFleet } from '../site/js/craft.js';
import { SITES } from '../site/js/dsn.js';
import { BODIES, C, MOON_R, earth, lookFrom, moon, planet } from '../site/js/astro.js';
import { RAD, len, sub } from '../site/js/math.js';

const at = path => new URL(`../site/data/${path}`, import.meta.url),
  bin = readFileSync(at('spacecraft.bin')),
  fleet = makeFleet(JSON.parse(readFileSync(at('spacecraft.json'), 'utf8')), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)),
  NOW = Date.parse('2026-12-24T18:30Z'),
  SHANGHAI = { name: 'Shanghai', lat: 31.23, lon: 121.47 },
  near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`),
  tone = (hertz, seconds, rate, strong = 0.3) => Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => strong * Math.sin((2 * Math.PI * hertz * i) / rate)),
  /** How much of one frequency is in a sound. */
  share = (sound, hertz, rate) => {
    let [c, s] = [0, 0];
    sound.forEach((x, i) => {
      c += x * Math.cos((2 * Math.PI * hertz * i) / rate);
      s += x * Math.sin((2 * Math.PI * hertz * i) / rate);
    });
    return (2 * Math.hypot(c, s)) / sound.length;
  };

test('an echo of Houston in the recordings of Apollo 17 is as late as worked out here', () => {
  // By the time since the launch on December 7, 1972, at 5:33 UTC, and the seconds that were measured: arxiv.org/abs/0903.3367, table II.
  const launch = Date.UTC(1972, 11, 7, 5, 33),
    antenna = { lat: SITES.gdscc.lat, lon: SITES.gdscc.lon },
    ground = MOON_R * Math.cos(20.19 * RAD) * Math.cos(30.77 * RAD), // they stood that much nearer than the middle of the Moon
    late = [[117, 3, 11, 2.617], [141, 24, 11, 2.568], [166, 6, 22, 2.526]].map(([h, m, s, measured]) => {
      const ms = launch + ((h * 60 + m) * 60 + s) * 1000;
      assert.ok(lookFrom(antenna, moon(ms), ms).el > 20, 'California saw the Moon each time');
      const call = callTo('moon', { name: 'Goldstone', ...antenna }, ms);
      return measured - (call.all + (2 * (MOON_R - ground)) / C);
    });
  // What is left is the same each time: the line from Houston to the antenna, and what was in between.
  for (const s of late) near(s, 0.05, 0.012, 'the line to Houston');
  assert.ok(Math.max(...late) - Math.min(...late) < 0.016);
});

test('the Moon answers after two and a half seconds, and Voyager 1 after two days', () => {
  const calls = Object.fromEntries(CALLED.map(key => [key, callTo(key, SHANGHAI, NOW, fleet)]));
  assert.ok(calls.moon.all > 2.3 && calls.moon.all < 2.75);
  near(calls.moon.out, calls.moon.back, 0.004, 'as long there as back');
  near(calls.moon.km, calls.moon.all * C, 1);
  near(calls.voyager1.all / 3600, 48, 0.4, 'one light-day away since November 18, 2026');
  near(calls.sun.all / 60, 16.4, 0.3, 'eight minutes each way');
  assert.ok(calls.webb.all > 7 && calls.webb.all < 13);
  for (const [key, least, most] of [['venus', 4.3, 29], ['mercury', 8.6, 24.6], ['mars', 6, 45], ['jupiter', 65, 108], ['saturn', 130, 185]]) assert.ok(calls[key].all / 60 > least && calls[key].all / 60 < most, `${key}: ${calls[key].all / 60} minutes`);
  // The Moon seen from the ground is up to an Earth radius nearer than from the middle, and it turns the signal round at its near side.
  const apart = len(sub(moon(NOW), earth(NOW)));
  near(calls.moon.km / 2, apart - MOON_R, 6500);
});

test('there and back is worked out while both of them move', () => {
  // Straight at each other at a tenth of the speed of light: known by hand.
  const v = 0.1 * C,
    trip = thereAndBack(() => [0, 0, 0], ms => [10 * C - v * (ms / 1000), 0, 0], () => [0, 0, 0], 0);
  near(trip.out, 10 / 1.1, 1e-6);
  near(trip.back, 10 / 1.1, 1e-6);
  const to = thereAndBack(() => [0, 0, 0], () => [10 * C, 0, 0], ms => [v * (ms / 1000), 0, 0], 0, C);
  near(to.out, 9, 1e-9);
  near(to.back, (10 - 0.1 * 9 - 1) / 1.1, 1e-6, 'the one who hears it comes closer meanwhile');
});

test('nobody talks through the Earth', () => {
  for (const key of ['moon', 'mars', 'voyager1', 'voyager2', 'sun'])
    for (let h = 0; h < 24; h++) {
      const ms = NOW + h * 36e5,
        call = callTo(key, SHANGHAI, ms, fleet),
        place = key === 'moon' ? moon : key === 'sun' ? () => [0, 0, 0] : key === 'mars' ? t => planet('mars', t) : t => fleet.byKey.get(key).where(t),
        then = ms + call.all * 1000;
      assert.ok(lookFrom(call.from, place(ms), ms).el > 3, `${key} is up where the call leaves from`);
      assert.ok(lookFrom(call.home, place(then), then).el > 3, `${key} is up where it comes back to`);
      if (lookFrom(SHANGHAI, place(ms), ms).el > 3) assert.equal(call.from.name, 'Shanghai');
      else assert.ok(call.from.key in SITES);
    }
  assert.equal(whoSees(SHANGHAI, fleet.byKey.get('voyager2').where(NOW), NOW).name, 'Canberra', 'only from the south can Voyager 2 be reached');
  assert.equal(callTo('nobody', SHANGHAI, NOW, fleet), null);
});

test('they are lined up by how long it takes today, each once', () => {
  const list = byDelay(SHANGHAI, NOW, fleet);
  assert.equal(list.length, CALLED.length);
  assert.equal(new Set(CALLED).size, CALLED.length);
  assert.equal(list[0].key, 'moon');
  assert.equal(list[1].key, 'webb');
  assert.equal(list.at(-1).key, 'voyager1');
  for (const [i, { call }] of list.entries()) if (i) assert.ok(call.all >= list[i - 1].call.all);
  for (const key of CALLED) assert.ok(BODIES[key] || fleet.byKey.has(key), key);
  assert.deepEqual([2.38, 10.2, 61, 966, 4690, 9252, 36432, 172900].map(shortly), ['2.4 s', '10 s', '61 s', '16 min', '78 min', '2.6 h', '10 h', '48 h']);
});

test('it notices when somebody begins to speak, and when they are done', () => {
  const next = chance(5),
    /** `loud` for each stretch: [steps, how strong]. */
    say = (stretches, most = 190) => {
      const ear = hark(most),
        turns = [];
      for (const [n, strong] of stretches)
        for (let i = 0; i < n; i++) {
          const before = ear.phase;
          if (ear.hear(strong * (0.8 + 0.4 * next())) !== before) turns.push(ear.phase);
          if (ear.phase === 'over') return { ...ear, turns };
        }
      return { ...ear, turns };
    };
  const hello = say([[80, 0.001], [20, 0.08], [12, 0.004], [30, 0.1], [200, 0.001]]);
  assert.deepEqual(hello.turns, ['voice', 'over']);
  assert.ok(hello.began >= 66 && hello.began <= 80, `it begins at ${hello.began}`);
  assert.ok(hello.ended >= 142 && hello.ended <= 165, `it ends at ${hello.ended}, and the gap between two words is no end`);
  assert.equal(say([[400, 0.001]]).phase, 'quiet', 'silence is no voice');
  assert.equal(say([[400, 0.02]]).phase, 'quiet', 'and neither is a fan');
  assert.equal(say([[100, 0.02], [40, 0.15], [200, 0.02]]).phase, 'over', 'but above the fan it hears one');
  const long = say([[50, 0.001], [600, 0.1]]);
  assert.equal(long.ended - long.began, 190, 'whoever goes on and on is cut off in time');
  const ear = hark(190);
  for (let i = 0; i < 90; i++) ear.hear(i < 40 ? 0.001 : 0.1);
  assert.equal(ear.stop(), 'over');
  assert.equal(ear.ended, 90);
  assert.equal(hark(190).stop(), 'quiet');
});

test('each step of a voice is where light is by then', () => {
  const loud = Array.from({ length: 150 }, (_, i) => i / 150),
    call = { out: 1.2, back: 1.18 };
  assert.deepEqual(onTheWay(loud, -0.1, call), []);
  const early = onTheWay(loud, 0.6, call);
  assert.equal(early.length, 61);
  assert.ok(early.every(p => p.way === 'out'));
  near(early[0].at, 0.5, 1e-9, 'the first word is halfway there');
  near(early.at(-1).at, 0, 1e-9, 'and the last one just leaves');
  const later = onTheWay(loud, 1.7, call);
  assert.equal(later.length, 150);
  assert.equal(later[0].way, 'back');
  near(later[0].at, 1 - 0.5 / 1.18, 1e-9);
  assert.equal(later.at(-1).way, 'out');
  assert.equal(later[10].loud, loud[10]);
  const last = onTheWay(loud, 2.38 + 1, call);
  assert.ok(last.length >= 49 && last.length <= 50, 'what is home is gone');
  assert.deepEqual(onTheWay(loud, 4, call), []);
});

test('how loud it is goes by what we hear, not by what is measured', () => {
  assert.equal(loudness(0), 0);
  assert.equal(loudness(1), 1);
  assert.ok(loudness(0.05) > 0.5 && loudness(0.05) < 0.7);
  const loud = loudnessOf(Float32Array.of(...new Float32Array(KEPT / 2), ...tone(400, 0.5, KEPT)), KEPT);
  assert.equal(loud.length, STEPS);
  assert.ok(loud.slice(0, 50).every(x => x === 0) && loud.slice(51).every(x => x > 0.8));
  const few = fewer(loud, 10);
  assert.deepEqual(few.slice(0, 5), [0, 0, 0, 0, 0]);
  assert.ok(few.slice(5).every(x => x > 0.8));
  assert.equal(fewer([0.2, 0.4], 6).length, 6);
});

test('another number of samples a second changes nothing that can be heard', () => {
  for (const from of [48000, 44100, 16000]) {
    const less = resample(tone(1000, 0.5, from), from, KEPT),
      middle = less.slice(800, -800);
    assert.ok(Math.abs(less.length - KEPT / 2) <= 1);
    near(strength(middle), 0.3 / Math.SQRT2, 0.003, `${from}`);
    near(share(middle, 1000, KEPT), 0.3, 0.004);
  }
  // What a telephone can't carry must not come back as another tone.
  for (const hertz of [4700, 6000, 9000]) assert.ok(strength(resample(tone(hertz, 0.3, 48000), 48000, KEPT).slice(300, -300)) < 0.002, `${hertz}`);
  near(strength(resample(tone(1000, 0.5, KEPT), KEPT, PLAYED).slice(2400, -2400)), 0.3 / Math.SQRT2, 0.003);
  assert.ok(strength(highpass(tone(60, 1, KEPT), KEPT, 300).slice(4000)) < 0.001, 'the hum of a room is gone');
  near(strength(highpass(tone(1000, 1, KEPT), KEPT, 300).slice(4000)), 0.3 / Math.SQRT2, 0.003);
});

test('a voice survives being kept', () => {
  const next = chance(9),
    voice = Float32Array.from({ length: 4000 }, (_, i) => 0.7 * Math.sin(i / 7) * Math.sin(i / 400) + 0.002 * (next() - 0.5)),
    kept = pack(voice),
    again = unpack(kept);
  assert.equal(again.length, voice.length);
  assert.ok(kept.length < voice.length * 1.34, 'one byte for each sample');
  const off = voice.map((x, i) => x - again[i]);
  assert.ok(strength(off) < strength(voice) / 40, 'as good as a telephone');
  assert.deepEqual([...unpack(pack(Float32Array.of(0, 2, -2)))].map(x => +x.toFixed(3) + 0), [0, 1, -1], 'nothing gets louder than all there is');
});

test('what comes back sounds like a radio, whoever speaks', () => {
  const voice = strong => {
    const out = new Float32Array(KEPT * 1.5);
    for (const [hertz, much] of [[120, 1], [240, 0.8], [600, 0.7], [1200, 0.4], [2400, 0.2], [3500, 0.2]]) tone(hertz, 1.5, KEPT, strong * much).forEach((x, i) => (out[i] += x * (Math.sin(i / 700) > -0.4 ? 1 : 0.02)));
    return out;
  };
  for (const strong of [0.004, 0.05, 0.3]) {
    const heard = received(voice(strong), { ball: true });
    near(heard.length / PLAYED, 1.5 + 0.0116, 0.01, 'as long as before, and a little blurred');
    assert.ok(heard.every(x => Math.abs(x) < 0.9), 'never too loud');
    assert.ok(strength(heard) > 0.06 && strength(heard) < 0.25, `${strong}: ${strength(heard)}`);
    assert.ok(share(heard, 120, PLAYED) < 0.06 * share(heard, 600, PLAYED), 'with little of the deep part of the voice');
    assert.ok(share(heard, 3500, PLAYED) < 0.03 * share(heard, 600, PLAYED), 'and without the high one');
  }
  assert.deepEqual(received(voice(0.1)), received(voice(0.1)), 'the same each time');
  assert.ok(received(new Float32Array(800)).every(x => x === 0), 'silence stays silent');
  assert.ok(evenOut(tone(500, 0.2, KEPT, 5)).every(x => Math.abs(x) <= 0.9));
  const hiss = hissOf(1, 0.02);
  near(strength(hiss), 0.02, 1e-4);
  assert.equal(hiss.length, PLAYED);
  assert.ok(Math.abs(hiss[0] - hiss.at(-1)) < 0.03, 'it can be played in a circle');
});

test('HI in Morse code: four short tones, and two more', () => {
  const sound = knock(),
    loud = loudnessOf(sound, KEPT);
  let marks = 0;
  loud.forEach((x, i) => (marks += x > 0.4 && !(loud[i - 1] > 0.4)));
  assert.equal(marks, 6);
  near(sound.length / KEPT, 13 * 0.085, 0.001);
  assert.ok(sound.length / KEPT < 1.9, 'short enough for the Moon');
  near(share(sound.slice(100, 600), 700, KEPT), 0.4, 0.05);
});

test('what is kept is looked at before it is used', () => {
  const place = { name: 'Shanghai', lat: 31, lon: 121 },
    good = { to: 'mars', at: NOW, out: 480, back: 482, sound: pack(tone(400, 0.05, KEPT)), from: place, home: place };
  assert.equal(dueAt(good), NOW + 962e3);
  assert.deepEqual(sane([good]), [good]);
  for (const bad of [null, { ...good, to: 'constructor' }, { ...good, at: 'soon' }, { ...good, out: 0 }, { ...good, back: NaN }, { ...good, sound: '<b>' }, { ...good, sound: 5 }, { ...good, from: null }, { ...good, home: { lat: 'x', lon: 1 } }]) assert.deepEqual(sane([bad, good]), [good]);
  for (const list of [null, 'x', {}, 5]) assert.deepEqual(sane(list), []);
  const list = Array.from({ length: 15 }, (_, i) => ({ ...good, at: NOW + i, heard: i === 14 }));
  const kept = keepOnly(list);
  assert.equal(kept.length, 12);
  assert.ok(!kept.some(e => e.heard), 'those that have been heard go first');
  assert.equal(kept[0].at, NOW + 2, 'and then the oldest');
});

test('the file is one that players can read', () => {
  const file = new DataView(wave(Float32Array.of(0, 0.5, -1, 2))),
    word = i => String.fromCharCode(...[0, 1, 2, 3].map(j => file.getUint8(i + j)));
  assert.deepEqual([word(0), word(8), word(12), word(36)], ['RIFF', 'WAVE', 'fmt ', 'data']);
  assert.equal(file.byteLength, 52);
  assert.equal(file.getUint32(4, true), 44);
  assert.equal(file.getUint32(24, true), PLAYED);
  assert.equal(file.getUint32(40, true), 8);
  assert.deepEqual([44, 46, 48, 50].map(i => file.getInt16(i, true)), [0, 16384, -32767, 32767]);
});
