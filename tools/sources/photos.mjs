// Every Webb and Hubble picture ESA has published with a known place in the sky.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { get, save, sleep, published, DATA } from '../lib.mjs';
import { catalogue, photoFrom, mergePhotos, mended } from '../../site/js/photos.js';
import { openNear, slugOf } from '../../site/js/galaxies.js';
import { bestPhotos } from '../../site/js/portraits.js';

/** Goes up when the texts are made in another way. Then ESA's whole lists are read once more, and not only what is new. */
const EDITION = 2,
  /** How long to go on reading, in ms. The rest has to wait for the next time. */
  PATIENCE = 150e3;

/** Some of the galaxies on our map are made from a photo. That photo gets the name of its galaxy, so that its page can lead there. */
export async function withGalaxies(list) {
  const [map, { names }] = await Promise.all([readFile(join(DATA, 'galaxies.bin')), readFile(join(DATA, 'galaxy-names.json')).then(JSON.parse)]),
    near = openNear(new Uint8Array(map).buffer),
    slugs = new Map(), // the largest of them, if a photo shows two
    best = bestPhotos(near, list, names.map(line => line.split('|')));
  for (const [i, { p }] of [...best].sort(([a], [b]) => near.light[a] - near.light[b])) slugs.set(p, slugOf(names[i].split('|')[0]));
  return list.map(({ galaxy, ...p }, i) => (slugs.has(list[i]) ? { ...p, galaxy: slugs.get(list[i]) } : p));
}

export async function photos({ all = false } = {}) {
  await published(['photos.json']).catch(() => false); // carry on from the newest list there is
  const old = await readFile(join(DATA, 'photos.json')).then(JSON.parse, () => ({ photos: [] })),
    checked = { ...old.checked },
    whole = { ...old.whole },
    began = Date.now(),
    found = [],
    trouble = [];
  for (const tel of ['w', 'h'])
    try {
      let url = catalogue(tel);
      const again = all || whole[tel] !== EDITION;
      for (let page = 0; url && (page < 2 || (again && Date.now() - began < PATIENCE)); page++) {
        const d = await get(url, { as: 'json', maxAge: page ? 24 * 7 : 6, tries: 3 });
        found.push(...d.Collections.map(c => photoFrom(c, tel)));
        url = d.Next;
        if (again) await sleep(200);
      }
      if (!url) whole[tel] = EDITION;
      checked[tel] = new Date().toISOString();
    } catch (e) {
      // ESA's servers sometimes turn cloud machines away. The page then looks for new pictures itself.
      trouble.push(e);
      console.warn(`  ${e.message}`);
    }
  if (trouble.length === 2) throw trouble[0];
  const list = await withGalaxies(mergePhotos(old.whole ? old.photos : old.photos.map(mended), found));
  await save('photos.json', {
    from: 'ESA/Webb and ESA/Hubble, CC BY 4.0',
    at: new Date().toISOString(),
    checked,
    whole,
    photos: list,
  });
  return { photos: list.length, placed: list.filter(p => p.ra !== undefined).length, read: found.length, checked, whole };
}
