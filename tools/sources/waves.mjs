// Every gravitational wave that LIGO, Virgo and KAGRA have caught, from their catalogs, and what they have reported since the last one of those.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA, get, lastCopy, save } from '../lib.mjs';
import { FIELDS, objectOf } from '../../site/js/ripples.js';

/** All catalogs in one list, with the newest numbers for each wave. */
const CATALOG = 'https://gwosc.org/eventapi/json/GWTC/',
  /** Where alerts go within minutes, open to everybody. */
  ALERTS = 'https://gracedb.ligo.org/api/superevents/',
  FILE = 'waves.json';

const sharp = (x, digits = 3) => (x === null || x === undefined || !Number.isFinite(+x) ? null : +(+x).toPrecision(digits));
const trim = row => row.slice(0, row.findLastIndex(v => v !== null) + 1);
/** What the catalog doesn't say, from the list that this one was begun with. */
const KEPT = ['area', 'net', 'af', 'lpeak', 'erad'];

/** The catalog's answer as objects with our names for things, the oldest first. Some waves are in there more than once. */
export function fromCatalog({ events }) {
  const newest = new Map();
  for (const e of Object.values(events)) {
    if (!e.commonName || !Number.isFinite(+e.GPS)) continue;
    const was = newest.get(e.commonName);
    if (!was || (e.version ?? 0) > (was.version ?? 0)) newest.set(e.commonName, e);
  }
  return [...newest.values()]
    .map(e => {
      const mpc = sharp(e.luminosity_distance),
        off = end => (mpc === null || e[end] === null || e[end] === undefined ? null : sharp(mpc + +e[end]));
      return {
        name: e.commonName,
        gps: +(+e.GPS).toFixed(1),
        m1: sharp(e.mass_1_source),
        m2: sharp(e.mass_2_source),
        mpc,
        near: off('luminosity_distance_lower'),
        far: off('luminosity_distance_upper'),
        z: sharp(e.redshift),
        chi: sharp(e.chi_eff, 2),
        mf: sharp(e.final_mass_source),
        snr: sharp(e.network_matched_filter_snr),
        p: e.p_astro < 0.99 ? sharp(e.p_astro, 2) : null,
      };
    })
    .sort((a, b) => a.gps - b.gps);
}
/** The same waves with what we knew of them before and the catalog doesn't tell. */
export function joined(fresh, before) {
  const known = new Map(before.map(e => [Math.round(e.gps), e])),
    find = gps => [0, 1, -1].map(d => known.get(Math.round(gps) + d)).find(Boolean);
  return fresh.map(e => {
    const was = find(e.gps);
    return { ...e, ...Object.fromEntries(KEPT.map(key => [key, was?.[key] ?? null])) };
  });
}
/** Alerts that people have looked at and stand by, as [name, moment, how often noise would look like that, in times a year], without waves that a catalog has. */
export function fromAlerts(list, events) {
  const last = events.at(-1).gps,
    taken = new Set(events.map(e => Math.round(e.gps)));
  return list
    .filter(({ labels, t_0: t, category }) => category === 'Production' && labels.includes('SIGNIF_LOCKED') && labels.includes('ADVOK') && !labels.includes('ADVNO') && t > last + 2 && ![0, 1, -1].some(d => taken.has(Math.round(t) + d)))
    .sort((a, b) => a.t_0 - b.t_0)
    .map(({ superevent_id: name, t_0: t, far }) => [name, +t.toFixed(1), sharp(far * 3.15576e7, 2)]);
}

export const rowOf = e => trim(FIELDS.map(key => e[key] ?? null));

/** Does this page of alerts reach back to that moment? Only if the newest come first, as we ask for. */
export const reaches = (page, gps) => page.length > 0 && page.at(-1).t_0 < gps && page.at(-1).t_0 < page[0].t_0;

async function alertsSince(gps) {
  const out = [];
  // Those that people have looked at. Asked for a start date as well, the server answers with an error, so read from the newest back.
  let url = `${ALERTS}?${new URLSearchParams({ query: 'category: Production label: SIGNIF_LOCKED', orderby: '-created', count: 100 })}`;
  for (let i = 0; url && i < 12; i++) {
    const { superevents, links } = await get(url, { as: 'json', maxAge: 1, tries: 3, timeout: 60e3 });
    out.push(...superevents);
    url = !reaches(superevents, gps) && links?.next;
  }
  return out;
}

export async function waves() {
  const own = JSON.parse(await readFile(join(DATA, FILE), 'utf8')),
    was = (await lastCopy(FILE)) ?? own,
    notes = [];
  let { events, alerts } = was;
  try {
    const fresh = fromCatalog(await get(CATALOG, { as: 'json', maxAge: 20, tries: 3 }));
    if (fresh.length < 0.95 * events.length) throw new Error(`only ${fresh.length} waves instead of ${events.length}`);
    events = joined(fresh, own.events.map(objectOf)).map(rowOf);
  } catch (e) {
    notes.push(`the catalog: ${e.message}`);
  }
  try {
    const known = events.map(objectOf);
    alerts = fromAlerts(await alertsSince(known.at(-1).gps), known);
  } catch (e) {
    notes.push(`the alerts: ${e.message}`);
  }
  if (notes.length > 1) throw new Error(notes.join(', '));
  await save(FILE, { at: new Date().toISOString(), events, alerts });
  return { waves: events.length, alerts: alerts.length, ...(notes.length && { without: notes[0] }) };
}
