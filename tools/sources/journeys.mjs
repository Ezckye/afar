// The whole path of each craft that has left Earth behind: from launch to as far ahead as JPL has worked out.
// Positions only, a few hundred points each. The page loads this the first time someone opens a craft.
import { save, sleep } from '../lib.mjs';
import { CRAFT, vectors } from './spacecraft.mjs';

const DAY = 864e5,
  YEAR = 365.25 * DAY,
  POINTS = 560;
/** Craft that go round and round the Sun would only draw a tangle, so show their last two years. */
const LOOPING = new Set(['parker', 'solo', 'stereoa', 'bepi', 'biosentinel']);

export async function journeys(now = Date.now()) {
  const craft = {},
    blocks = [];
  let offset = 0;
  const wanted = CRAFT.filter(c => c.around === 'sun');
  for (const c of wanted) {
    const start = LOOPING.has(c.key) ? now - 2 * YEAR : Date.UTC(c.launched, 0, 1),
      end = now + (LOOPING.has(c.key) ? 0.5 : 6) * YEAR,
      days = Math.max(c.key === 'parker' ? 1 : 2, Math.ceil((end - start) / DAY / POINTS));
    try {
      const v = await vectors({ ...c, days }, start, end),
        block = new Float32Array(v.rows.length * 3);
      v.rows.forEach((r, i) => block.set(r.slice(0, 3), i * 3));
      craft[c.key] = { t0: v.t0, step: days * DAY, n: v.rows.length, offset };
      blocks.push(block);
      offset += v.rows.length;
      console.log(`  ${c.name}: ${new Date(v.t0).toISOString().slice(0, 10)} on, every ${days} days`);
    } catch (e) {
      console.warn(`  ${c.name}: no journey, ${e.message}`);
    }
    await sleep(250);
  }
  if (blocks.length < wanted.length * 0.8) throw new Error(`journeys of only ${blocks.length} of ${wanted.length} craft`);
  const all = new Float32Array(offset * 3);
  let at = 0;
  for (const b of blocks) {
    all.set(b, at);
    at += b.length;
  }
  await save('journeys.bin', new Uint8Array(all.buffer));
  await save('journeys.json', { from: 'JPL Horizons', at: new Date(now).toISOString(), craft });
}
