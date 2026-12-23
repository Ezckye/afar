// Shared helpers for the data scripts: polite fetching, a small disk cache, and file output.
import { mkdir, readFile, readdir, rm, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = join(ROOT, 'site', 'data');
const CACHE = join(ROOT, '.cache');
const UA = 'Afar (https://github.com/Ezckye/afar)';
/** Where the page is published. Its last copy of the data is there if a source is down. */
const LIVE = process.env.AFAR_URL || 'https://afar.ezcky.dev';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Fetch text or bytes with retries. `maxAge` (hours) reuses a copy on disk, which keeps repeated runs off other people's servers. */
export async function get(
  url,
  { as = 'text', maxAge = 0, tries = 5, timeout = 90_000, body, headers = {} } = {},
) {
  const key = join(
    CACHE,
    createHash('sha1')
      .update(url + (body ?? ''))
      .digest('hex'),
  );
  const read = async () => {
    const b = await readFile(key);
    return as === 'bytes' ? b : as === 'json' ? JSON.parse(b) : b.toString('utf8');
  };
  if (maxAge) {
    const age = await stat(key).then(
      s => (Date.now() - s.mtimeMs) / 36e5,
      () => Infinity,
    );
    if (age < maxAge) return read();
  }
  let error;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, {
        method: body ? 'POST' : 'GET',
        body,
        headers: { 'User-Agent': UA, ...headers },
        signal: AbortSignal.timeout(timeout),
      });
      if (!r.ok) throw Object.assign(new Error(`${r.status} from ${url}`), { status: r.status });
      const b = Buffer.from(await r.arrayBuffer());
      await mkdir(CACHE, { recursive: true });
      await writeFile(key, b);
      return read();
    } catch (e) {
      error = e;
      if ([400, 401, 403, 404].includes(e.status)) break; // asking again will not help
      await sleep(2000 * 2.4 ** i);
    }
  }
  throw error;
}

/** Forget fetched copies nobody has asked for in a while. */
export async function tidy(days = 10) {
  for (const name of await readdir(CACHE).catch(() => [])) {
    const file = join(CACHE, name);
    if (Date.now() - (await stat(file)).mtimeMs > days * 864e5) await rm(file);
  }
}

export async function save(name, value) {
  const path = join(DATA, name);
  await mkdir(dirname(path), { recursive: true });
  const out = Buffer.isBuffer(value) || value instanceof Uint8Array ? value : JSON.stringify(value);
  await writeFile(path, out);
  console.log(`  ${name}  ${(out.length / 1024).toFixed(0)} KB`);
}

export const round = (x, d) => {
  const k = 10 ** d;
  return Math.round(x * k) / k;
};

/** Copy files from the published site, if they are newer than the ones here. The first must be JSON with a date in it. */
export async function published(files) {
  const theirs = await Promise.all(
      files.map(f => get(`${LIVE}/data/${f}`, { as: 'bytes', tries: 2, timeout: 30e3 })),
    ),
    ours = await readFile(join(DATA, files[0])).then(JSON.parse, () => ({}));
  if (!(JSON.parse(theirs[0]).at > (ours.at ?? ''))) return false;
  await Promise.all(files.map((f, i) => writeFile(join(DATA, f), theirs[i])));
  return true;
}

/** What the live site has of a JSON file, or else the copy here. Null if there is neither. */
export const lastCopy = name =>
  get(`${LIVE}/data/${name}`, { as: 'json', tries: 2, timeout: 30e3 }).catch(() => readFile(join(DATA, name)).then(JSON.parse, () => null));
