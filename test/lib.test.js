// Fetching data for the page: what happens when an answer is packed, or cut short.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { get, lines, timeFor } from '../tools/lib.mjs';

test('an answer that is cut short is asked for again, and never kept', async () => {
  const text = JSON.stringify({ comets: [1, 2, 3] }),
    asked = {};
  const server = createServer((q, r) => {
    const n = (asked[q.url] = (asked[q.url] ?? 0) + 1);
    r.end(q.url === '/packed' ? gzipSync(text) : n === 1 ? text.slice(0, 9) : text);
  });
  await new Promise(done => server.listen(0, done));
  try {
    const at = path => `http://localhost:${server.address().port}${path}`,
      options = { as: 'json', maxAge: 1 };
    assert.deepEqual(await get(at('/packed'), options), { comets: [1, 2, 3] });
    assert.deepEqual(await get(at('/packed'), options), { comets: [1, 2, 3] });
    assert.equal(asked['/packed'], 1); // the second time from the copy on disk
    await assert.rejects(get(at('/short'), { ...options, tries: 1 }), /9 bytes that make no sense/);
    assert.deepEqual(await get(at('/short'), { ...options, tries: 1 }), { comets: [1, 2, 3] });
    assert.equal(asked['/short'], 2);
  } finally {
    server.close();
  }
});

test('a server that is slow does not hold up the others', async () => {
  const server = createServer((q, r) => (q.url === '/slow' ? setTimeout(() => r.end('at last'), 3000) : r.write('one\ntwo\n'))); // the second never ends
  await new Promise(done => server.listen(0, done));
  const at = path => `http://localhost:${server.address().port}${path}`,
    began = performance.now();
  try {
    timeFor(0.3 / 60);
    await assert.rejects(get(at('/slow'), { tries: 5 }));
    assert.ok(performance.now() - began < 2000, 'it went on asking');
    await assert.rejects(get(at('/slow'), { tries: 5 }), /it took too long/); // nothing more is fetched for this one
    timeFor(0.3 / 60);
    const got = [];
    await assert.rejects(async () => {
      for await (const line of lines(at('/endless'))) got.push(line);
    });
    assert.deepEqual(got, ['one', 'two']);
    assert.ok(performance.now() - began < 2000);
  } finally {
    timeFor(Infinity);
    server.closeAllConnections();
    server.close();
  }
});
