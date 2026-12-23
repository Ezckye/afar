// Gives the page's code a folder named after what is in it, just before the site is published: js/ becomes js-1a2b3c4d5e/. Run by the
// workflow, not needed while working on the site.
//
// Browsers and GitHub's servers may keep a file for ten minutes before they ask for it again, and each file runs out at a different
// moment. Without this, somebody who was here shortly before a release would get some files from before it and some from after, and those
// do not fit together. Now the page names the whole set, so it is always one or the other.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from './lib.mjs';

/** How many releases to keep. A page from before the last one may still ask for its own files. */
const KEEP = 6;

/** Stamp the site in this folder. `kept` is where the code of earlier releases stays between runs. Returns the name of this one. */
export async function stamp(site, kept) {
  const code = (await readdir(join(site, 'js'), { recursive: true })).filter(f => f.endsWith('.js')).sort(),
    hash = createHash('sha256');
  for (const f of [...code.map(f => `js/${f}`), 'style.css']) hash.update(f).update(await readFile(join(site, f)));
  const name = hash.digest('hex').slice(0, 10),
    list = join(kept, 'list.json'),
    before = await readFile(list, 'utf8').then(JSON.parse, () => []),
    now = [name, ...before.filter(n => n !== name)].slice(0, KEEP);

  await rm(join(kept, name), { recursive: true, force: true });
  await mkdir(join(kept, name), { recursive: true });
  for (const f of ['js', 'style.css']) await cp(join(site, f), join(kept, name, f), { recursive: true });
  for (const old of before) if (!now.includes(old)) await rm(join(kept, old), { recursive: true, force: true });
  await writeFile(list, JSON.stringify(now));

  for (const n of now) {
    await cp(join(kept, n, 'js'), join(site, `js-${n}`), { recursive: true });
    await cp(join(kept, n, 'style.css'), join(site, `style-${n}.css`));
  }
  const page = join(site, 'index.html'),
    text = await readFile(page, 'utf8');
  await writeFile(page, text.replaceAll('="js/', `="js-${name}/`).replace('="style.css"', `="style-${name}.css"`));
  return name;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  console.log(`This is ${await stamp(join(ROOT, 'site'), join(ROOT, '.cache', 'code'))}.`);
