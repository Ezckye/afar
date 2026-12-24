// Gives the page's code a folder named after what is in it, just before the site is published: js/ becomes js-1a2b3c4d5e/. It is packed on
// the way (see bundle.mjs), so that a visitor asks for a dozen files and not for two hundred. Run by the workflow, not needed while working
// on the site.
//
// Browsers and GitHub's servers may keep a file for ten minutes before they ask for it again, and each file runs out at a different
// moment. Without this, somebody who was here shortly before a release would get some files from before it and some from after, and those
// do not fit together. Now the page names the whole set, so it is always one or the other.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from './lib.mjs';

/** How many releases to keep. A page from before the last one may still ask for its own files. */
const KEEP = 6;

/** What packs the code. Without it the files go out as they are, which works just as well but takes longer to load. */
export const packer = await import('./bundle.mjs').catch(e => {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
  return null;
});

/** Stamp the site in this folder. `kept` is where the code of earlier releases stays between runs. Returns the name of this one. */
export async function stamp(site, kept, { PACKER = 'as it is', bundle } = packer ?? {}) {
  const code = (await readdir(join(site, 'js'), { recursive: true })).filter(f => f.endsWith('.js')).sort(),
    hash = createHash('sha256').update(PACKER); // the same code in other files is another release
  for (const f of [...code.map(f => `js/${f}`), 'style.css']) hash.update(f).update(await readFile(join(site, f)));
  const name = hash.digest('hex').slice(0, 10),
    list = join(kept, 'list.json'),
    before = await readFile(list, 'utf8').then(JSON.parse, () => []),
    now = [name, ...before.filter(n => n !== name)].slice(0, KEEP);

  await rm(join(kept, name), { recursive: true, force: true });
  await mkdir(join(kept, name), { recursive: true });
  await cp(join(site, 'style.css'), join(kept, name, 'style.css'));
  const ahead = await bundle?.(join(site, 'js'), join(kept, name, 'js'));
  if (!ahead) await cp(join(site, 'js'), join(kept, name, 'js'), { recursive: true });
  for (const old of before) if (!now.includes(old)) await rm(join(kept, old), { recursive: true, force: true });
  await writeFile(list, JSON.stringify(now));

  for (const n of now) {
    await cp(join(kept, n, 'js'), join(site, `js-${n}`), { recursive: true });
    await cp(join(kept, n, 'style.css'), join(site, `style-${n}.css`));
  }
  const page = join(site, 'index.html');
  let text = await readFile(page, 'utf8');
  // What the page's scripts import is listed in the page, so that it is all asked for at once.
  if (ahead) text = text.replace(/(<link rel="modulepreload" href="js\/[^"]+">\n)+/, ahead.map(f => `<link rel="modulepreload" href="js/${f}">\n`).join(''));
  await writeFile(page, text.replaceAll('="js/', `="js-${name}/`).replace('="style.css"', `="style-${name}.css"`));
  await writeFile(join(site, 'files.json'), JSON.stringify(await sums(site)));
  return name;
}
/** What the files with fixed names look like in this release: a short sum for each, so that a browser knows which of its copies still hold. See sw.js. */
async function sums(site) {
  const all = {};
  for (const dir of ['art', 'data', 'fonts', 'models'])
    for (const f of (await readdir(join(site, dir), { recursive: true, withFileTypes: true }).catch(() => [])).filter(f => f.isFile())) {
      const path = join(f.parentPath, f.name);
      all[relative(site, path)] = createHash('sha256').update(await readFile(path)).digest('hex').slice(0, 8);
    }
  return all;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!packer) console.log('::warning::esbuild is not here, so the code goes out unpacked. Run npm ci first.');
  console.log(`This is ${await stamp(join(ROOT, 'site'), join(ROOT, '.cache', 'code'))}.`);
}
