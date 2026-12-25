import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync, gunzipSync, constants } from 'node:zlib';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzip, inflate } from '../site/js/gunzip.js';

const site = new URL('../site/', import.meta.url);

test('files come out as they went in, without the browser’s help', () => {
  const words = Buffer.from('Light left before you were born. '.repeat(400)),
    noise = Buffer.alloc(70_000),
    waves = Buffer.from(Array.from({ length: 50_000 }, (_, i) => 128 + 90 * Math.sin(i / 40) + (i % 7)));
  for (let i = 0, seed = 7; i < noise.length; i++) noise[i] = (seed = (seed * 16807) % 2147483647) >> 8;
  for (const plain of [Buffer.alloc(0), Buffer.from('a'), words, noise, waves, Buffer.concat([words, noise, waves])])
    for (const options of [{ level: 0 }, { level: 1 }, { level: 9 }, { strategy: constants.Z_FIXED }, { strategy: constants.Z_HUFFMAN_ONLY }])
      assert.ok(Buffer.from(inflate(gzipSync(plain, options))).equals(plain), `${plain.length} bytes, ${JSON.stringify(options)}`);
});

test('the real ground of the Moon and the models unpack the same both ways', async () => {
  const names = readdirSync(new URL('art/ground/', site)).filter(name => name.endsWith('.bin'));
  assert.ok(names.length >= 3);
  for (const name of names) {
    const file = readFileSync(new URL(`art/ground/${name}`, site)),
      ours = inflate(file);
    assert.ok(Buffer.from(ours).equals(gunzipSync(file)), name);
    assert.ok(Buffer.from(await gunzip(file)).equals(Buffer.from(ours)), name);
  }
});

test('a name in the file is skipped, and a broken file is not taken for a good one', () => {
  const plain = Buffer.from('Afar, afar, afar'),
    file = gzipSync(plain),
    named = Buffer.concat([file.subarray(0, 3), Buffer.from([8]), file.subarray(4, 10), Buffer.from('ground.bin\0'), file.subarray(10)]);
  assert.ok(Buffer.from(inflate(named)).equals(plain));
  assert.throws(() => inflate(Buffer.from('<!doctype html>')), /gzip/);
  assert.throws(() => inflate(Buffer.concat([file.subarray(0, 14), file.subarray(-4)])));
});

test('an iPhone without DecompressionStream gets there too', async () => {
  const own = globalThis.DecompressionStream,
    plain = Buffer.from('Without help. '.repeat(99));
  delete globalThis.DecompressionStream;
  try {
    assert.ok(Buffer.from(await gunzip(new Blob([gzipSync(plain)]))).equals(plain));
  } finally {
    globalThis.DecompressionStream = own;
  }
});
