// Every Webb and Hubble picture ESA has published with a known place in the sky.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { get, save, sleep, published, DATA } from '../lib.mjs';
import { catalogue, photoFrom, mergePhotos } from '../../site/js/photos.js';

export async function photos({ all = false } = {}) {
  await published(['photos.json']).catch(() => false); // carry on from the newest list there is
  const old = await readFile(join(DATA, 'photos.json')).then(JSON.parse, () => ({ photos: [] })),
    checked = { ...old.checked },
    found = [],
    trouble = [];
  for (const tel of ['w', 'h'])
    try {
      let url = catalogue(tel);
      for (let page = 0; url && (all || page < 2); page++) {
        const d = await get(url, { as: 'json', maxAge: page ? 24 * 7 : 6, tries: 3 });
        found.push(...d.Collections.map(c => photoFrom(c, tel)));
        url = d.Next;
        if (all) await sleep(200);
      }
      checked[tel] = new Date().toISOString();
    } catch (e) {
      // ESA's servers sometimes turn cloud machines away. The page then looks for new pictures itself.
      trouble.push(e);
      console.warn(`  ${e.message}`);
    }
  if (trouble.length === 2) throw trouble[0];
  const list = mergePhotos(old.photos, found);
  await save('photos.json', {
    from: 'ESA/Webb and ESA/Hubble, CC BY 4.0',
    at: new Date().toISOString(),
    checked,
    photos: list,
  });
  return { photos: list.length, placed: list.filter(p => p.ra !== undefined).length, checked };
}
