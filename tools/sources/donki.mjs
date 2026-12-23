// NASA's database of space weather events (DONKI, at the Community Coordinated Modeling Center). No key needed.
import { get, sleep } from '../lib.mjs';

const API = 'https://ccmc.gsfc.nasa.gov/DONKI/WS/get';
const DAY = 864e5,
  day = t => new Date(t).toISOString().slice(0, 10);

/** Everything of one kind (CME for eruptions, IPS for shocks) between two times. It hands out at most 60 days at once. */
export async function events(kind, from, to, { maxAge = 1, ...query } = {}) {
  const out = [];
  for (let t = from; t <= to; t += 60 * DAY) {
    const q = new URLSearchParams({ startDate: day(t), endDate: day(Math.min(to, t + 59 * DAY)), ...query });
    out.push(...((await get(`${API}/${kind}?${q}`, { as: 'json', maxAge })) ?? []));
    if (to - from > 90 * DAY) await sleep(600);
  }
  return out;
}
/** When shocks were felt at Earth, by the name NASA gives each one. */
export async function shocksAtEarth(from, to, options) {
  const list = await events('IPS', from, to, { location: 'Earth', ...options });
  return new Map(list.map(s => [s.activityID, Date.parse(s.eventTime)]));
}
