// Eruptions from the Sun, trimmed to what the page draws.
import { save } from '../lib.mjs';
import { events, shocksAtEarth } from './donki.mjs';
import { trim } from '../../site/js/eruption.js';

const DAY = 864e5;

async function eruptions(from, to, maxAge) {
  const [found, shocks] = await Promise.all([
    events('CME', from, to, { maxAge }),
    shocksAtEarth(from, to + 6 * DAY, { maxAge }),
  ]);
  return { found: found.length, list: found.map(c => trim(c, shocks)).filter(Boolean) };
}

export async function storms(now = Date.now()) {
  const { found, list } = await eruptions(now - 40 * DAY, now + DAY, 1);
  await save('storms.json', { from: 'NASA CCMC DONKI', at: new Date(now).toISOString(), storms: list });
  return { eruptions: found, measured: list.length, towardEarth: list.filter(s => s.earth).length };
}
/** The run of eruptions behind the great storm of May 2024. This never changes, so it is saved once. */
export async function may2024() {
  const { list } = await eruptions(Date.parse('2024-05-05'), Date.parse('2024-05-12'), 24 * 365);
  await save('may2024.json', { from: 'NASA CCMC DONKI', storms: list });
}
