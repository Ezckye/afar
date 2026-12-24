// Fetching data for the page: what happens when an answer is packed, or cut short.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { get } from '../tools/lib.mjs';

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
