// What is happening on Earth: storms and icebergs from NASA's list of natural events, and volcanoes from the Smithsonian's weekly report.
import { get, save, lastCopy } from '../lib.mjs';
import { cyclonesFrom } from '../../site/js/cyclones.js';
import { bergsFrom } from '../../site/js/bergs.js';
import { reportFrom } from '../../site/js/volcanoes.js';

const events = ask => get(`https://eonet.gsfc.nasa.gov/api/v3/events?${ask}`, { as: 'json', maxAge: 1 });
/** The report comes in whatever alphabet it says it is in. */
async function report() {
  const bytes = await get('https://volcano.si.edu/news/WeeklyVolcanoRSS.xml', { as: 'bytes', maxAge: 5 }),
    [, encoding = 'utf-8'] = bytes.toString('latin1', 0, 200).match(/encoding="([\w-]+)"/) ?? [];
  return new TextDecoder(encoding).decode(bytes);
}

const PARTS = {
  /** Those of the last three weeks as well, so that nobody loses sight of one on the day it ends. */
  storms: async () => cyclonesFrom(await events('category=severeStorms&status=all&days=21')),
  ice: async () => bergsFrom(await events('category=seaLakeIce&status=open')),
  erupting: async () => reportFrom(await report()),
};

export async function earth(now = Date.now()) {
  const before = await lastCopy('earth.json'),
    parts = await Promise.allSettled(Object.values(PARTS).map(part => part())),
    found = Object.fromEntries(
      Object.keys(PARTS).map((name, i) => {
        const { value, reason } = parts[i];
        if (value?.length || name === 'storms') return [name, value ?? before?.storms ?? []]; // there may be no storm anywhere
        console.warn(`  ${name}: ${reason?.message ?? 'nothing found'}. Keeping what we had.`);
        return [name, before?.[name] ?? []];
      }),
    );
  if (parts.every(p => p.reason)) throw parts[0].reason;
  await save('earth.json', { from: 'NASA EONET and Smithsonian Global Volcanism Program', at: new Date(now).toISOString(), ...found });
  return {
    storms: found.storms.map(s => `${s.name} (${s.path.length})`).join(', '),
    ice: `${found.ice.length}, largest ${found.ice.slice(0, 3).map(b => b.name).join(', ')}`,
    erupting: found.erupting.map(v => v.name).join(', '),
  };
}
