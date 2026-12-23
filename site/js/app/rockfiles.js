// The files about the asteroids. Their paths come in pieces, so that the picture fills up while they arrive. Who each of them is gets looked
// up when somebody asks, a few bytes at a time.
import { scene, changed } from './state.js';
import { known } from './know.js';
import { local, part } from '../feeds.js';
import { fold } from '../place.js';
import { roomy } from '../opening.js';
import { CARD, FIRST, PATH, nameOf, readCard, readCode, unpack, whenOf } from '../rocks.js';
import { DAY } from '../astro.js';

/** So many come at a time, and so many are enough for a phone, unless someone asks for all of them. */
const SOME = 1e5,
  ENOUGH = 5e5;
/** What the file is about: asteroids.json, once it is here, and the names. */
export const files = {
  about: null,
  names: null,
  /** Whether to get all of them, or only as many as this device can take with ease. */
  all: roomy && !globalThis.navigator?.connection?.saveData,
  /** Set when a piece could not be had. */
  trouble: null,
};
/** How many we want on the picture. */
export const wanted = () => Math.min(files.about?.count ?? 0, files.all ? Infinity : ENOUGH);

/** The date of the list is in the address of its files, or a browser could mix this week's with last week's. */
const address = file => `data/${file}?v=${Date.parse(files.about.at).toString(36)}`;
const bytes = (file, from, to, options) => part(address(file), from, to, options);

let asking = null;
/** What there is to know about all of them together. Fails if it can't be had. */
export const rocksHere = () =>
  (asking ??= local
    .asteroids()
    .then(about => {
      files.about = about;
      learnNames().catch(() => {}); // whoever needs them asks again
      return about;
    })
    .catch(e => {
      asking = null;
      throw e;
    }));

let room = null;
/** The same, with room made for all of their paths. That takes some memory, so not before somebody wants to see them. */
export const roomHere = () => (room ??= rocksHere().then(about => scene.rocks.open(about), e => ((room = null), Promise.reject(e))));

/* ---------- All of their paths ---------- */

/** Pieces are kept for the next visit, until there is a new list. */
const shelf = () => globalThis.caches?.open('afar-asteroids').catch(() => null) ?? null;
async function tidy() {
  const kept = await shelf(),
    now = address('asteroids.bin');
  for (const r of (await kept?.keys()) ?? []) if (!r.url.includes(now)) await kept.delete(r);
}
async function piece(first, signal) {
  const last = Math.min(first + SOME, files.about.count),
    kept = await shelf(),
    label = `${address('asteroids.bin')}&from=${first}`,
    had = await kept?.match(label).catch(() => null),
    size = (last - first) * PATH;
  let b = had && new Uint8Array(await had.arrayBuffer());
  if (b?.length !== size) {
    b = await bytes('asteroids.bin', first * PATH, last * PATH, { signal });
    if (b.length !== size) throw new Error('A piece of the asteroids is too short');
    kept?.put(label, new Response(b)).catch(() => {}); // no room, perhaps
  }
  return new Uint32Array(b.buffer, b.byteOffset, size / 4);
}
let filling = null;
/** Put them on the picture, a piece after the other, until there are as many as we want. */
export async function fill() {
  if (filling) return;
  const quit = (filling = new AbortController()),
    { signal } = quit;
  files.trouble = null;
  try {
    await roomHere();
    let next = null; // while one is on its way to the graphics card, the next is on its way to us
    for (let at = scene.rocks.count; !signal.aborted && at < wanted(); at = scene.rocks.count) {
      const now = next ?? piece(at, signal);
      next = at + SOME < wanted() ? piece(at + SOME, signal) : null;
      next?.catch(() => {});
      const words = await now;
      if (signal.aborted) return;
      scene.rocks.add(words);
      changed();
    }
    tidy().catch(() => {});
  } catch (e) {
    if (signal.aborted) return;
    console.warn('afar: asteroids:', e.message);
    files.trouble = e;
    changed();
  } finally {
    if (filling === quit) filling = null;
  }
}
/** Nobody is looking any more. What is here stays. */
export function stopFilling() {
  filling?.abort();
  filling = null;
}
/** The path of number n, also before its piece of the file has come. */
export async function pathOf(n) {
  const here = scene.rocks.path(n);
  if (here) return here;
  const b = await bytes('asteroids.bin', n * PATH, (n + 1) * PATH);
  return unpack(new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + PATH)), n);
}

/* ---------- Who they are ---------- */

let naming = null;
/** The names of those that have one, and of everyone who found one. */
export const learnNames = () =>
  (naming ??= rocksHere()
    .then(() => local.asteroidNames(address('asteroid-names.json')))
    .then(({ steps, names, finders }) => {
      let number = 0;
      const numbers = steps.map(step => (number += step));
      files.names = {
        numbers,
        /** Where each number is in the file. */
        places: new Map(numbers.map((x, n) => [x, n])),
        names: names.split('\n'),
        finders: finders.split('\n').map(f => f.split('\t')),
      };
      nameSome();
      changed();
      return files.names;
    })
    .catch(e => {
      naming = null;
      throw e;
    }));
/** Write names next to those that people may have heard of. */
export function nameSome() {
  const { names } = files;
  if (!names || !known.about) return;
  scene.rocks.names = known.about.rocks.ON_PICTURE.map(number => names.places.get(number))
    .filter(n => n !== undefined)
    .map(n => [n, calledAt(n)]);
}
/** The name of number n of the file, or null. The lists leave out letters that not every computer has, so some are put right again. */
export const calledAt = n => {
  const name = files.names?.names[n];
  return name ? (known.about?.rocks.spelled(name, files.names.numbers[n]) ?? name) : null;
};

const cards = new Map();
/** Who number n of the file is: what readCard tells, with its `name`, if it has one, and its `first` name, such as 1999 JU3. */
export function whoIs(n) {
  if (!cards.has(n)) {
    const asked = Promise.all([bytes('asteroid-ids.bin', n * CARD, (n + 1) * CARD), pathOf(n), learnNames()]).then(([b, path, { finders }]) => {
      const card = readCard(new DataView(b.buffer, b.byteOffset, CARD)),
        off = Math.abs(card.found - path.found);
      // If the list was renewed just now, this may be the card of another one. They would hardly have been found on the same day.
      if (off > 47 || (path.found > 7e4 && off > 27)) throw new Error('The list of asteroids has changed');
      const [place, who] = finders[card.finder] ?? ['', ''];
      return {
        ...card,
        n,
        name: calledAt(n),
        first: nameOf(card.code),
        place,
        who,
        day: FIRST + card.found * DAY,
        half: whenOf(card.code)?.[0] ?? null,
        spin: card.day,
      };
    });
    asked.then(
      card => asked.ready = card,
      () => cards.delete(n),
    );
    cards.set(n, asked);
  }
  return cards.get(n);
}
/** The same if it is here already, or null. Asks for it otherwise. */
export function whoIsNow(n) {
  const asked = whoIs(n);
  asked.catch(() => {});
  return asked.ready ?? null;
}
/** What to call one of them, in full words: "Bennu", "1999 JU3" or "Asteroid 1950". */
export const calledBy = who => who.name ?? (who.first || `Asteroid ${who.number}`);

const place3 = (b, at) => b[at] + b[at + 1] * 256 + b[at + 2] * 65536 - 1;
/** Where the asteroid with a number is in the file, or null. */
async function byNumber(number) {
  const n = (await learnNames()).places.get(number);
  if (n !== undefined) return n;
  if (!(number >= 1 && number <= files.about.index.numbers)) return null;
  const at = place3(await bytes('asteroid-index.bin', (number - 1) * 3, number * 3), 0);
  return at >= 0 ? at : null;
}
/** And the one that was first called by a name like 1999 JU3. */
async function byCode(code) {
  const { numbers, codes, every, marks } = files.about.index;
  let k = marks.findLastIndex(m => m <= code);
  if (k < 0) return null;
  const from = numbers * 3 + k * every * 7,
    b = await bytes('asteroid-index.bin', from, numbers * 3 + Math.min((k + 1) * every, codes) * 7),
    v = new DataView(b.buffer, b.byteOffset, b.length);
  for (k = 0; k < b.length; k += 7) if (v.getUint32(k, true) === code) return place3(b, k + 4);
  return null;
}
/** The one that is meant by a number, a first name, or a name as it is in an address. Null if there is none. */
export async function findRock(typed) {
  await rocksHere();
  const text = typed.trim(),
    number = text.match(/^\(?(\d{1,7})\)?$/)?.[1],
    code = readCode(text);
  if (number) return byNumber(+number);
  if (code) return byCode(code);
  await learnNames();
  const n = folded().findIndex(name => plain(name) === plain(fold(text)));
  return n >= 0 ? n : null;
}
/** A name the way it looks in an address. */
export const plain = name => name.replace(/['’ʻ`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

let ways = null;
const folded = () => (ways ??= files.names.names.map(fold));
/** Those whose name fits what was typed: [{ n, number, name, score }], the best first. */
export function byName(typed, most = 8) {
  if (!files.names || typed.length < 2) return [];
  const t = fold(typed.trim()),
    out = [];
  folded().forEach((name, n) => {
    const score = name === t ? 4 : name.startsWith(t) ? 3 : name.includes(` ${t}`) || name.includes(`-${t}`) ? 2 : t.length > 2 && name.includes(t) ? 1 : 0;
    if (score) out.push({ n, score, long: name.length });
  });
  return out
    .sort((a, b) => b.score - a.score || a.long - b.long || a.n - b.n)
    .slice(0, most)
    .map(({ n, score }) => ({ n, score, number: files.names.numbers[n], name: calledAt(n) }));
}
