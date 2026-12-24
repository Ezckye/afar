// Shared helpers for the data scripts: polite fetching, a small disk cache, and file output.
import { copyFile, mkdir, readFile, readdir, rm, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { createGunzip, gunzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = join(ROOT, 'site', 'data');
const CACHE = join(ROOT, '.cache');
const UA = 'Afar (https://github.com/Ezckye/afar)';
/** Where the page is published. Its last copy of the data is there if a source is down. */
const LIVE = process.env.AFAR_URL || 'https://afar.ezcky.dev';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

/** What came, as text, bytes or JSON, which may be packed with gzip. An answer that was cut short is not JSON, and then this fails. */
function made(b, as, url) {
  if (as === 'bytes') return b;
  if (as !== 'json') return b.toString('utf8');
  try {
    return JSON.parse(b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b);
  } catch (e) {
    throw new Error(`${b.length} bytes that make no sense from ${url} (${e.message}): ${b.toString('utf8', 0, 80)}`);
  }
}
/** Until when all fetching has to be done. After that it fails at once, so that one slow server can't hold up everything else. */
let until = Infinity;
export const timeFor = minutes => (until = Date.now() + minutes * 60e3);
const late = () => Date.now() >= until,
  signal = most => {
    if (late()) throw new Error('it took too long');
    return AbortSignal.timeout(Math.min(most, until - Date.now()));
  };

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
  if (maxAge) {
    const age = await stat(key).then(
      s => (Date.now() - s.mtimeMs) / 36e5,
      () => Infinity,
    );
    if (age < maxAge) {
      try {
        return made(await readFile(key), as, url);
      } catch {
        // That copy is of no use, so ask again.
      }
    }
  }
  let error;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, {
        method: body ? 'POST' : 'GET',
        body,
        headers: { 'User-Agent': UA, ...headers },
        signal: signal(timeout),
      });
      if (!r.ok) throw Object.assign(new Error(`${r.status} from ${url}`), { status: r.status });
      const b = Buffer.from(await r.arrayBuffer()),
        out = made(b, as, url);
      await mkdir(CACHE, { recursive: true });
      await writeFile(key, b);
      return out;
    } catch (e) {
      error = e;
      if ([400, 401, 403, 404].includes(e.status) || late()) break; // asking again will not help
      await sleep(2000 * 2.4 ** i);
    }
  }
  throw error;
}

/**
 * The lines of a text that is too long to hold all at once, one by one. It may be packed with gzip. Nothing is kept on disk, and there are no
 * second tries: whoever reads it would have to start over.
 */
export async function* lines(url, { timeout = 15 * 60e3 } = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: signal(timeout) });
  if (!r.ok) throw new Error(`${r.status} from ${url}`);
  yield* linesOf(r.body);
}
/** The same for anything that arrives in pieces. Some servers unpack a file for us on the way, so look at how it starts. */
export async function* linesOf(pieces) {
  const all = pieces[Symbol.asyncIterator](),
    first = await all.next(),
    packed = first.value?.[0] === 0x1f && first.value[1] === 0x8b;
  async function* again() {
    if (!first.done) yield first.value;
    yield* { [Symbol.asyncIterator]: () => all };
  }
  const text = packed ? Readable.from(again(), { objectMode: false }).compose(createGunzip()) : again(),
    letters = new TextDecoder();
  let rest = '';
  for await (const piece of text) {
    const some = (rest + letters.decode(piece, { stream: true })).split('\n');
    rest = some.pop();
    yield* some;
  }
  if (rest) yield rest;
}

/** Work that takes long is not done over in every run. What came out of it is kept here for the next ones. */
export async function keep(name, files) {
  await mkdir(join(CACHE, name), { recursive: true });
  for (const f of files) await copyFile(join(DATA, f), join(CACHE, name, f));
}
/** Put back what was kept, if it is all there and less than so many hours old. */
export async function kept(name, files, maxAge) {
  const oldest = await Promise.all(files.map(f => stat(join(CACHE, name, f)).then(s => s.mtimeMs))).then(t => Math.min(...t), () => 0);
  if (Date.now() - oldest > maxAge * 36e5) return false;
  for (const f of files) await copyFile(join(CACHE, name, f), join(DATA, f));
  return true;
}

/** Forget fetched copies nobody has asked for in a while. What was kept in a folder stays. */
export async function tidy(days = 10) {
  for (const name of await readdir(CACHE).catch(() => [])) {
    const file = join(CACHE, name),
      s = await stat(file);
    if (s.isFile() && Date.now() - s.mtimeMs > days * 864e5) await rm(file);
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
