// Publishing: a visitor gets all of one release, never some files from before it and some from after.
import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFile, cp, mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stamp } from '../tools/stamp.mjs';

const from = fileURLToPath(new URL('../site/', import.meta.url)),
  exists = path => stat(path).then(() => true, () => false);
/** A copy of the page and its code, the way each run of the workflow starts out. */
async function fresh(room, name, change) {
  const site = join(room, name);
  for (const f of ['index.html', 'style.css', 'js']) await cp(join(from, f), join(site, f), { recursive: true });
  if (change) await appendFile(join(site, 'js/words.js'), change);
  return site;
}
const asks = async site => [...(await readFile(join(site, 'index.html'), 'utf8')).matchAll(/(?:src|href)="((?:js|style)[^"]*)"/g)].map(m => m[1]);

test('each release has files of its own, and the last ones stay for pages that are still open', async t => {
  const room = await mkdtemp(join(tmpdir(), 'afar-')),
    kept = join(room, 'kept');
  t.after(() => rm(room, { recursive: true }));

  const first = await fresh(room, 'first'),
    one = await stamp(first, kept),
    asked = await asks(first);
  assert.match(one, /^[0-9a-f]{10}$/);
  assert.ok(asked.length > 60 && asked.includes(`style-${one}.css`) && asked.includes(`js-${one}/main.js`));
  for (const f of asked) {
    assert.ok(f.startsWith(`js-${one}/`) || f === `style-${one}.css`, `${f} could be from another release`);
    assert.ok(await exists(join(first, f)), f);
  }
  // Everything those files ask of each other is in the same folder.
  for (const f of (await readdir(join(first, `js-${one}`), { recursive: true })).filter(f => f.endsWith('.js') && !f.startsWith('vendor')))
    for (const [, path] of (await readFile(join(first, `js-${one}`, f), 'utf8')).matchAll(/(?:from|import|import\(|URL\()\s*'(\.[^']+)'/g))
      assert.ok(join(`js-${one}`, dirname(f), path).startsWith(`js-${one}/`) && (await exists(join(first, `js-${one}`, dirname(f), path))), `${f} asks for ${path}`);

  // New data and the same code: the same name, so nobody has to download the code again.
  assert.equal(await stamp(await fresh(room, 'again'), kept), one);

  const second = await fresh(room, 'second', '\n// changed\n'),
    two = await stamp(second, kept);
  assert.notEqual(two, one);
  assert.ok((await asks(second)).every(f => f.includes(two)));
  assert.ok(await exists(join(second, `js-${one}/main.js`)), 'a page from before can still get its own files');
  assert.ok(await exists(join(second, `style-${one}.css`)));

  // But not for ever.
  let last;
  for (let i = 0; i < 6; i++) await stamp((last = await fresh(room, `later${i}`, `\n// ${i}\n`)), kept);
  assert.ok(!(await exists(join(last, `js-${one}`))) && !(await exists(join(last, `js-${two}`))));
  assert.equal((await readdir(last)).filter(f => f.startsWith('js-')).length, 6);
});
