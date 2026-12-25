// The file that a clip is saved in. Here somebody else reads it, box by box, as a player would.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mp4 } from '../site/js/mp4.js';

const INSIDE = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'dinf', 'edts']);
/** All boxes of a file, by their path: { 'moov/trak/tkhd': DataView of what is in it }. */
function open(file) {
  const boxes = {},
    read = (from, to, path) => {
      for (let at = from; at < to; ) {
        const size = new DataView(file.buffer).getUint32(at),
          name = String.fromCharCode(...file.subarray(at + 4, at + 8)),
          where = path + name;
        assert.ok(size >= 8 && at + size <= to, `${where} ends where it should`);
        boxes[where] = new DataView(file.buffer, at + 8, size - 8);
        boxes[where].from = at + 8;
        if (INSIDE.has(name)) read(at + 8, at + size, `${where}/`);
        at += size;
      }
    };
  read(0, file.length, '');
  return boxes;
}
const bytesOf = async pieces => new Uint8Array(await new Blob(pieces).arrayBuffer());
/** Every picture as a player finds it: { data, at: when it is shown, in pictures, key }. */
function play(file) {
  const boxes = open(file),
    table = name => boxes[`moov/trak/mdia/minf/stbl/${name}`],
    u = (view, i) => view.getUint32(i * 4),
    count = u(table('stsz'), 2),
    sizes = Array.from({ length: count }, (_, i) => u(table('stsz'), 3 + i)),
    chunks = Array.from({ length: u(table('stco'), 1) }, (_, i) => u(table('stco'), 2 + i)),
    rules = Array.from({ length: u(table('stsc'), 1) }, (_, i) => [u(table('stsc'), 2 + i * 3), u(table('stsc'), 3 + i * 3)]),
    keys = table('stss') ? Array.from({ length: u(table('stss'), 1) }, (_, i) => u(table('stss'), 2 + i)) : null,
    tick = u(table('stts'), 3),
    late = table('ctts') ? Array.from({ length: u(table('ctts'), 1) }, (_, i) => [u(table('ctts'), 2 + i * 2), u(table('ctts'), 3 + i * 2)]).flatMap(([n, by]) => Array(n).fill(by)) : Array(count).fill(0),
    skip = boxes['moov/trak/edts/elst'] ? u(boxes['moov/trak/edts/elst'], 3) : 0,
    pictures = [];
  chunks.forEach((start, c) => {
    const [, many] = rules.filter(([first]) => first <= c + 1).at(-1);
    for (let k = 0, at = start; k < many; k++) {
      const i = pictures.length;
      pictures.push({ data: file.subarray(at, at + sizes[i]), at: (i * tick + late[i] - skip) / tick, key: !keys || keys.includes(i + 1) });
      at += sizes[i];
    }
  });
  assert.equal(pictures.length, count);
  assert.equal(u(table('stts'), 2), count, 'each of them has its time');
  return { boxes, pictures, tick };
}
/** Pictures with bytes that tell them apart, each of another length. `order` is in which they are written. */
const made = (n, order = Array.from({ length: n }, (_, i) => i)) => order.map(k => ({ data: Uint8Array.from({ length: 5 + ((k * 7) % 11) }, (_, i) => (k * 31 + i) % 256), key: k % 60 === 0, n: k }));
const H264 = { codec: 'avc1.640028', description: Uint8Array.of(1, 100, 0, 40, 255, 225, 0, 0, 1, 0, 0), color: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false }, wide: 1080, high: 1920, fps: 30 };

test('a player finds every picture of a clip, in order and whole', async () => {
  for (const n of [1, 29, 30, 31, 60, 187]) {
    const pictures = made(n),
      { pictures: found } = play(await bytesOf(mp4({ ...H264, pictures })));
    assert.equal(found.length, n);
    found.forEach((p, i) => {
      assert.deepEqual([...p.data], [...pictures[i].data], `picture ${i} of ${n}`);
      assert.equal(p.at, i);
      assert.equal(p.key, pictures[i].key);
    });
  }
});

test('it says how large the clip is, and how long', async () => {
  const { boxes, tick } = play(await bytesOf(mp4({ ...H264, pictures: made(150) }))),
    movie = boxes['moov/mvhd'],
    track = boxes['moov/trak/tkhd'];
  assert.equal(movie.getUint32(16) / movie.getUint32(12), 5, 'seconds');
  assert.equal(track.getUint32(76) / 65536, 1080);
  assert.equal(track.getUint32(80) / 65536, 1920);
  assert.equal(boxes['moov/trak/mdia/mdhd'].getUint32(12) / tick, 30, 'pictures a second');
  assert.deepEqual(Object.keys(boxes).filter(k => !k.includes('/')), ['ftyp', 'moov', 'mdat'], 'the table comes first, so that a site can play it while it loads');
});

test('pictures that are written out of order are shown in order', async () => {
  // As some encoders do it: first the one that comes later, then those between.
  const order = [0, 3, 1, 2, 6, 4, 5, 9, 7, 8],
    { pictures } = play(await bytesOf(mp4({ ...H264, pictures: made(10, order) })));
  assert.deepEqual(
    pictures.map(p => p.at),
    order,
  );
  assert.ok(Math.min(...pictures.map(p => p.at)) === 0, 'and the first one right away');
});

test('what the browser says about its pictures gets into the file, whatever it comes in', async () => {
  const { description } = H264,
    roomy = new Uint8Array(40);
  roomy.set(description, 9);
  for (const same of [description, description.buffer, new DataView(description.buffer), new Uint8Array(roomy.buffer, 9, description.length)]) {
    const file = await bytesOf(mp4({ ...H264, description: same, pictures: made(3) })),
      text = String.fromCharCode(...file),
      at = text.indexOf('avcC');
    assert.deepEqual([...file.subarray(at + 4, at + 4 + description.length)], [...description]);
    assert.equal(new DataView(file.buffer).getUint32(at - 4), 8 + description.length);
  }
  for (const nothing of [undefined, null, new ArrayBuffer(0)]) assert.throws(() => mp4({ ...H264, description: nothing, pictures: made(3) }), 'no player could read that');
});

test('VP9 needs no such thing, but its kind', async () => {
  const file = await bytesOf(mp4({ ...H264, codec: 'vp09.00.40.08', description: undefined, pictures: made(3) })),
    at = String.fromCharCode(...file).indexOf('vpcC') + 4;
  assert.deepEqual([...file.subarray(at, at + 12)], [1, 0, 0, 0, 0, 40, (8 << 4) | (1 << 1), 1, 1, 1, 0, 0]);
});

test('and how its colors were turned into numbers', async () => {
  const colors = async color => {
    const file = await bytesOf(mp4({ ...H264, color, pictures: made(1) })),
      at = String.fromCharCode(...file).indexOf('nclx') + 4,
      v = new DataView(file.buffer, at);
    return [v.getUint16(0), v.getUint16(2), v.getUint16(4), v.getUint8(6)];
  };
  assert.deepEqual(await colors(H264.color), [1, 1, 1, 0]);
  assert.deepEqual(await colors({ primaries: 'smpte170m', transfer: 'iec61966-2-1', matrix: 'smpte170m', fullRange: true }), [6, 13, 6, 128]);
  assert.deepEqual(await colors(null), [1, 1, 1, 0], 'and if nobody has said, as on every high-definition screen');
});
