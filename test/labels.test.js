// Names on the picture must not blink while the view moves, and must not cover each other once it stops.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlacer, wordsOf } from '../site/js/labels.js';

const WIDTH = 1000,
  FRAME = 1000 / 60,
  widthOf = text => text.length * 7;
/** The same scatter every time: 90 stars, planets and craft. */
function sky(n = 90) {
  let seed = 11;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    kinds = ['star', 'world', 'craft', 'sat', 'constellation'];
  return Array.from({ length: n }, (_, i) => ({
    id: 'n' + i,
    u: next() * 2 - 1,
    v: next() * 2 - 1,
    text: 'Name ' + 'x'.repeat(1 + Math.floor(next() * 9)),
    kind: kinds[i % kinds.length],
    rank: next() * 9,
    fade: 1,
  }));
}
/** Play a movement and count names that go and come back, or come and go, within half a second. */
function play(things, place, seconds, rushing = () => false) {
  const placer = makePlacer(widthOf),
    changes = new Map(),
    was = new Map();
  let blinks = 0,
    seen = 0;
  for (let f = 0; f < seconds * 60; f++) {
    const now = f * FRAME,
      list = things
        .map(t => ({ ...t, ...place(t, now) }))
        .filter(l => l.x > -70 && l.x < WIDTH + 70 && l.y > -50 && l.y < 700);
    placer.step(list, { avoid: [[0, 0, WIDTH, 60]], width: WIDTH, now, dt: FRAME, rushing: rushing(now) });
    for (const [id, o] of placer.known) {
      const on = o.alpha > 0.5 && (o.word > 0.5 || o.next !== undefined || now - o.turned < 400); // crossing over is not blinking
      if (on !== (was.get(id) ?? false)) {
        if (on) seen++;
        if (now - (changes.get(id) ?? -1e9) < 500) blinks++;
        changes.set(id, now);
        was.set(id, on);
      }
    }
  }
  return { blinks, seen, placer };
}
const centre = [500, 350],
  at = zoom => t => ({ x: centre[0] + t.u * zoom, y: centre[1] + t.v * zoom });

test('names do not blink while zooming in and out', () => {
  const { blinks, seen } = play(
    sky(),
    (t, ms) => at(500 * 6 ** Math.sin(ms / 900))(t),
    12,
    ms => Math.abs(Math.cos(ms / 900)) > 0.25, // all but the slow ends of each swing
  );
  assert.ok(seen > 20, `only ${seen} names were ever shown`);
  assert.equal(blinks, 0);
});

test('names do not blink while dragging, or when the hand shakes', () => {
  const shake = (t, ms) => {
    const p = at(700)(t);
    return { x: p.x + ms * 0.09 + Math.sin(ms / 23) * 5, y: p.y + Math.cos(ms / 31) * 4 };
  };
  const { blinks, seen } = play(sky(), shake, 10);
  assert.ok(seen > 20);
  assert.equal(blinks, 0);
});

test('names do not blink when things cross paths', () => {
  const orbit = (t, ms) => ({
    x: 500 + 330 * Math.cos(ms / 2600 + t.u * 9),
    y: 350 + 120 * Math.sin(ms / 2600 + t.u * 9) + t.v * 60,
  });
  const { blinks, seen } = play(sky(16), orbit, 20);
  assert.ok(seen > 10);
  assert.equal(blinks, 0);
});

test('something at the edge of Earth that comes and goes does not flicker', () => {
  const placer = makePlacer(widthOf);
  let changes = 0,
    was = false;
  for (let f = 0; f < 600; f++) {
    const there = f < 60 || f % 7 < 4; // hidden for three frames out of every seven
    const hubble = { id: 'a', x: 400, y: 300, text: 'Hubble', kind: 'sat', rank: 12, fade: 1 };
    placer.step(there ? [hubble] : [], { width: WIDTH, now: f * FRAME, dt: FRAME });
    const on = placer.known.get('a').alpha > 0.5;
    if (on !== was) changes++;
    was = on;
  }
  assert.equal(changes, 1);
});

test('once things are still, no two names touch and the most important one is up', () => {
  const things = sky(),
    { placer } = play(things, at(420), 3),
    boxes = [...placer.known.values()]
      .filter(o => o.word > 0.5)
      .map(({ l, side }) => {
        const w = widthOf(l.text);
        return l.kind === 'constellation' || l.kind === 'world'
          ? [l.x - w / 2, l.y, l.x + w / 2, l.y + 19]
          : side === ' flip'
            ? [l.x - w - 14, l.y - 9, l.x, l.y + 9]
            : [l.x, l.y - 9, l.x + w + 14, l.y + 9];
      });
  assert.ok(boxes.length > 25);
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach(b => assert.ok(!(a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]))),
  );
  const top = things.filter(t => at(420)(t).y > 100).reduce((a, b) => (b.rank > a.rank ? b : a));
  assert.ok(placer.known.get(top.id).word > 0.5);
});

test('the one being looked at is named at once', () => {
  const placer = makePlacer(widthOf),
    crowd = sky().map(t => ({ ...t, ...at(300)(t) }));
  for (let f = 0; f < 60; f++) placer.step(crowd, { width: WIDTH, now: f * FRAME, dt: FRAME });
  const chosen = { id: 'new', x: 500, y: 350, text: 'Voyager 1', kind: 'craft', rank: 20, fade: 1 };
  for (let f = 60; f < 72; f++) placer.step([...crowd, chosen], { width: WIDTH, now: f * FRAME, dt: FRAME });
  assert.ok(placer.known.get('new').word > 0.9, 'within a fifth of a second');
});

test('names come up on a computer that manages only five frames a second', () => {
  const placer = makePlacer(widthOf),
    list = sky(12).map(t => ({ ...t, ...at(300)(t) }));
  for (let now = 0; now < 3000; now += 200) placer.step(list, { width: WIDTH, now, dt: 100 });
  assert.ok([...placer.known.values()].filter(o => o.word > 0.9).length > 5);
});

test('a name that had better stand on the left does so, if there is room', () => {
  const side = things => {
    const placer = makePlacer(widthOf);
    for (let now = 0; now < 900; now += FRAME) placer.step(things, { width: WIDTH, now, dt: FRAME });
    return placer.known.get('mark').side;
  };
  const mark = { id: 'mark', x: 500, y: 300, text: 'Closest to the Sun', kind: 'nearest', rank: 9, fade: 1 };
  assert.equal(side([mark]), '');
  assert.equal(side([{ ...mark, left: true }]), ' flip');
  assert.equal(side([{ ...mark, left: true }, { id: 'sun', x: 430, y: 300, text: 'The Sun', kind: 'world', rank: 20, fade: 1 }]), '');
});

test('the marks of what is sure are always up, and no name covers them', () => {
  const placer = makePlacer(widthOf),
    all = { kind: 'life', fade: 1, sure: true, sides: ['', ' flip', ' over', ' under'] },
    list = [
      { ...all, id: 'a', x: 500, y: 300, text: 'A long name of a day', rank: 18 },
      { ...all, id: 'b', x: 560, y: 304, text: 'Another one', rank: 17 },
      { ...all, id: 'c', x: 508, y: 300, text: 'Me', rank: 16 },
      { id: 'd', x: 400, y: 300, text: 'A star', kind: 'star', rank: 3, fade: 1 },
    ];
  for (let now = 0; now < 900; now += FRAME) placer.step(list, { width: WIDTH, now, dt: FRAME });
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(id => placer.known.get(id));
  for (const o of [a, b, c]) assert.ok(o.up && o.alpha > 0.9);
  assert.equal(a.side, ' flip', 'the right would cover the next mark');
  assert.ok(a.worded && b.worded && c.worded, 'there is room for the words of all three');
  assert.ok(!d.worded, 'but not for the name of a star as well');
});

test('a name in two rows takes twice the room', () => {
  const [one, two] = [1, 2].map(rows => wordsOf({ x: 500, y: 300 }, 80, rows));
  for (const side of ['', ' flip', ' over', ' under']) assert.equal(two[side][3] - two[side][1] - (one[side][3] - one[side][1]), 16, side);
  assert.equal(one[' over'][3], two[' over'][3], 'over it, it grows upward');
  assert.equal(one[' under'][1], two[' under'][1], 'and below it, downward');
});

test('when everything is forgotten, the names of the next picture come up as if they were the first', () => {
  const placer = makePlacer(widthOf),
    name = { id: 'a', x: 500, y: 300, text: 'Saturn', kind: 'world', rank: 9, fade: 1 },
    run = from => {
      for (let now = from; now < from + 900; now += FRAME) placer.step([name], { width: WIDTH, now, dt: FRAME });
      return placer.known.get('a');
    };
  assert.ok(run(60e3).word > 0.9);
  placer.forget();
  assert.equal(placer.known.size, 0);
  assert.ok(run(0).word > 0.9, 'also if the clock begins again');
});
