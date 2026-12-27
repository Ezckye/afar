// Packs the page's code for publishing: a few files instead of a few hundred, without the comments and the long names. Working on the
// site needs none of this: `npm start` runs it straight from the files in site/js.
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { build, version } from 'esbuild';

export const PACKER = `esbuild ${version}`;
/** What the page asks for by itself. Whatever these import comes along. */
const FIRST = ['opening.js', 'main.js'],
  /** A file that is asked for by its address, such as the worker. */
  ADDRESS = /new URL\('(\.[^']+\.js)', import\.meta\.url\)/g,
  slashes = path => path.split(sep).join('/');
/** The programs for the graphics card are text to the packer, so it leaves their comments and indents in. Neither means anything there, or in the code around them. */
export const slim = (path, code) =>
  slashes(path).includes('/gl/')
    ? code
        .replace(/^[ \t]*\/\/.*\n/gm, '')
        .replace(/([;{},])[ \t]+\/\/ [^'"`\n]*$/gm, '$1')
        .replace(/^[ \t]+/gm, '')
    : code;

/**
 * Pack the code in the folder `from` into the folder `to`. Returns the files that the page's own scripts import, so that it can ask for
 * all of them at once. The descriptions stay in files of their own, because they are fetched after the page has opened.
 */
export async function bundle(from, to) {
  const home = (path, address) => slashes(relative(from, join(dirname(path), address))),
    beside = new Set();
  for (const f of (await readdir(from, { recursive: true })).filter(f => f.endsWith('.js')))
    for (const [, address] of (await readFile(join(from, f), 'utf8')).matchAll(ADDRESS)) beside.add(home(join(from, f), address));

  const { metafile } = await build({
      absWorkingDir: from,
      entryPoints: [...FIRST, ...beside].map(f => `./${f}`),
      outdir: to,
      bundle: true,
      splitting: true, // what two of them share is there only once
      format: 'esm',
      target: 'es2022',
      minify: true,
      legalComments: 'none', // the licenses are in THIRD-PARTY.txt
      banner: { js: '/* Afar, GPL-3.0-or-later. Made to be read: https://github.com/Ezckye/afar */' },
      metafile: true,
      logLevel: 'warning',
      plugins: [
        {
          name: 'addresses',
          setup(packer) {
            // Everything ends up in one folder, so an address no longer counts from where its script used to be.
            packer.onLoad({ filter: /\.js$/ }, async ({ path }) => ({
              contents: slim(path, await readFile(path, 'utf8')).replace(ADDRESS, (_, address) => `new URL('./${home(path, address)}', import.meta.url)`),
            }));
          },
        },
      ],
    }),
    { outputs } = metafile,
    first = Object.keys(outputs).filter(path => FIRST.includes(outputs[path].entryPoint)),
    ahead = new Set();
  (function follow(paths) {
    for (const path of paths)
      for (const { path: next, kind } of outputs[path].imports)
        if (kind === 'import-statement' && !ahead.has(next)) {
          ahead.add(next);
          follow([next]);
        }
  })(first);
  return [...ahead].filter(path => !first.includes(path)).map(path => slashes(relative(to, join(from, path))));
}
