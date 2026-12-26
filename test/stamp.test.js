// Publishing: a visitor gets all of one release, never some files from before it and some from after.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { appendFile, cp, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packer, stamp as stampWith } from '../tools/stamp.mjs';

const from = fileURLToPath(new URL('../site/', import.meta.url)),
  exists = path => stat(path).then(() => true, () => false);
/** A copy of the page and its code, the way each run of the workflow starts out. */
async function fresh(room, name, change) {
  const site = join(room, name);
  for (const f of ['index.html', 'style.css', 'js']) await cp(join(from, f), join(site, f), { recursive: true });
  await mkdir(join(site, 'fonts'));
  await writeFile(join(site, 'fonts/one.woff2'), 'a font');
  if (change) await appendFile(join(site, 'js/words.js'), change);
  return site;
}
const asks = async site => [...(await readFile(join(site, 'index.html'), 'utf8')).matchAll(/(?:src|href)="((?:js|style)[^"]*)"/g)].map(m => m[1]);

test('each release has files of its own, and the last ones stay for pages that are still open', async t => {
  const room = await mkdtemp(join(tmpdir(), 'afar-')),
    kept = join(room, 'kept'),
    stamp = (site, kept) => stampWith(site, kept, {}); // the files as they are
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

  // A list tells the browsers that kept a copy which files are still the same.
  const list = JSON.parse(await readFile(join(first, 'files.json'), 'utf8'));
  assert.equal(list['fonts/one.woff2'], createHash('sha256').update('a font').digest('hex').slice(0, 8));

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

test('a release is packed into a few files, and nothing gets lost on the way', { skip: !packer && 'Run npm ci first' }, async t => {
  const room = await mkdtemp(join(tmpdir(), 'afar-')),
    site = await fresh(room, 'site'),
    name = await stampWith(site, join(room, 'kept')),
    home = join(site, `js-${name}`),
    files = await readdir(home),
    asked = await asks(site),
    code = Object.fromEntries(await Promise.all(files.map(async f => [f, await readFile(join(home, f), 'utf8')])));
  t.after(() => rm(room, { recursive: true }));

  assert.notEqual(name, await stampWith(await fresh(room, 'plain'), join(room, 'other'), {}), 'the same name would mean the same files');
  for (const f of ['opening.js', 'main.js', 'sky.worker.js']) assert.ok(files.includes(f), f);
  // Each feature brings one file of texts, which is only fetched when it is opened. What counts is how many the page needs to begin.
  assert.ok(files.length < 110 && asked.length < 25, `${files.length} files, ${asked.length} of them at once`);
  assert.ok(asked.every(f => f.startsWith(`js-${name}/`) || f === `style-${name}.css`), 'none from another release');

  // Every file that another one wants is there, by whichever way it asks for it.
  const wants = f => [...code[f].matchAll(/(?:from|import|import\(|new URL\()"\.\/([^"]+)"/g)].map(m => m[1]),
    wanted = new Set(files.flatMap(wants));
  assert.ok(wanted.has('sky.worker.js') && wanted.size > 40);
  for (const f of wanted) assert.ok(files.includes(f), `${f} is missing`);
  assert.deepEqual(files.filter(f => !wanted.has(f) && !asked.includes(`js-${name}/${f}`)), [], 'files that nobody asks for');

  // What the page needs to start is asked for at once: following the imports from its two scripts leads to nothing new.
  const listed = new Set(asked.map(f => f.split('/')[1]));
  for (const f of listed) if (f) for (const [, next] of code[f].matchAll(/(?:from|import)"\.\/([^"]+)"/g)) assert.ok(listed.has(next), `${next} comes late`);

  // Every description of everything is still in there, each in a file of its own that is not asked for at the start.
  const texts = (await readdir(join(from, 'js/about'))).filter(f => f.endsWith('.js'));
  assert.ok(texts.length > 25);
  const late = files.filter(f => !listed.has(f)).map(f => code[f]).join('');
  for (const words of ['Kawah Ijen', 'Golden Record', 'Betelgeuse']) assert.ok(late.includes(words), words);
});
