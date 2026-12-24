// Every Webb and Hubble picture ESA has published with a known place in the sky.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { get, save, sleep, published, DATA } from '../lib.mjs';
import { catalogue, photoFrom, mergePhotos, mended } from '../../site/js/photos.js';

/** Goes up when the texts are made in another way. Then ESA's whole lists are read once more, and not only what is new. */
const EDITION = 2,
  /** How long to go on reading, in ms. The rest has to wait for the next time. */
  PATIENCE = 150e3;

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
  const list = mergePhotos(old.whole ? old.photos : old.photos.map(mended), found);
  await save('photos.json', {
    from: 'ESA/Webb and ESA/Hubble, CC BY 4.0',
    at: new Date().toISOString(),
    checked,
    whole,
    photos: list,
  });
  return { photos: list.length, placed: list.filter(p => p.ra !== undefined).length, read: found.length, checked, whole };
}
