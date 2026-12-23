// What Webb is pointed at (its published weekly schedule) and what Hubble looked at lately (the public archive).
import { get, save, round } from '../lib.mjs';
import { parseCSV } from '../../site/js/orbits.js';

const STSCI = 'https://www.stsci.edu';
const PAGE = `${STSCI}/jwst/science-execution/observing-schedules`;
const TAP = 'https://mast.stsci.edu/vo-tap/api/v0.1/caom/sync';
/** Not worth pointing out: calibration, and pictures taken blind while another instrument was working. */
const DULL = /^(ANY|NONE|DARK|BIAS|FLAT|BLANK|TUNGSTEN|PSF|CLUTCH)|[-_](SKY|BKG|OFFSET)/i;
const MJD = ms => ms / 864e5 + 40587;

async function tap(query, maxAge = 3) {
  const text = await get(
    `${TAP}?${new URLSearchParams({ LANG: 'ADQL', REQUEST: 'doQuery', FORMAT: 'csv', QUERY: query })}`,
    { maxAge },
  );

  return parseCSV(text.endsWith('\n') ? text : text + '\n');
}

/** The schedule is a fixed-width table; the dashes under the header give the column edges. */
export function parseSchedule(text) {
  const lines = text.split(/\r?\n/),
    rule = lines.findIndex(l => /^-{5,}\s+-{5,}/.test(l));
  if (rule < 0) return [];
  const cols = [...lines[rule].matchAll(/-+/g)].map(m => [m.index, m.index + m[0].length]);
  const out = [];
  for (const line of lines.slice(rule + 1)) {
    const [visit, mode, type, start, duration, instrument, target, category, keywords] = cols.map(([a, b]) =>
      line.slice(a, b + 1).trim(),
    );
    if (!/^\d+:\d+:\d+$/.test(visit) || !/^\d{4}-/.test(start) || !/TARGETED/.test(type)) continue;
    const d = duration.match(/(\d+)\/(\d+):(\d+):(\d+)/);
    if (!d) continue;
    const t = Date.parse(start);
    out.push({
      visit,
      start: t,
      end: t + ((+d[1] * 24 + +d[2]) * 3600 + +d[3] * 60 + +d[4]) * 1000,
      instrument,
      target,
      category,
      keywords,
      moving: /MOVING/.test(mode + type) || undefined,
    });
  }
  return out;
}

export async function telescopes(now = Date.now()) {
  const page = await get(PAGE, { maxAge: 3 });
  const files = [...new Set([...page.matchAll(/href="([^"]+_report_\d+\.txt)"/g)].map(m => m[1]))].slice(0, 3);
  let visits = [];
  for (const f of files) visits.push(...parseSchedule(await get(STSCI + f, { maxAge: 24 })));
  // Newer schedules replace older ones where they overlap.
  visits = [...new Map(visits.reverse().map(v => [v.visit, v])).values()]
    .filter(v => v.end > now - 3 * 864e5)
    .sort((a, b) => a.start - b.start);

  const programs = [...new Set(visits.map(v => v.visit.split(':')[0]))];
  const places = programs.length
    ? await tap(
        `select proposal_id, target_name, min(s_ra) as ra, min(s_dec) as dec, min(obs_title) as title from dbo.obspointing where obs_collection='JWST' and proposal_id in (${programs.map(p => `'${+p}'`).join(',')}) group by proposal_id, target_name`,
      )
    : [];
  const key = (p, t) => `${+p}|${t.toUpperCase().replace(/[^A-Z0-9]/g, '')}`;
  const at = new Map(places.map(p => [key(p.proposal_id, p.target_name), p])),
    titles = new Map(places.map(p => [+p.proposal_id, p.title]));
  for (const v of visits) {
    const prog = +v.visit.split(':')[0],
      p = at.get(key(prog, v.target));
    if (p && !v.moving && p.ra) {
      v.ra = round(+p.ra, 5);
      v.dec = round(+p.dec, 5);
    }
    v.study = titles.get(prog) || undefined;
  }

  const hst = await tap(
    `select top 400 obs_id, target_name, s_ra, s_dec, t_min, t_max, instrument_name, obs_title from dbo.obspointing where obs_collection='HST' and t_min > ${(MJD(now) - 6).toFixed(3)} and intentType='science' order by t_min desc`,
  ).catch(e => (console.warn('  Hubble archive:', e.message), []));
  const hubble = [];
  for (const h of hst) {
    if (!h.s_ra || DULL.test(h.target_name) || hubble.some(x => x.target === h.target_name)) continue;
    hubble.push({
      target: h.target_name,
      ra: round(+h.s_ra, 5),
      dec: round(+h.s_dec, 5),
      start: Math.round((+h.t_min - 40587) * 864e5),
      instrument: h.instrument_name,
      study: h.obs_title,
    });
    if (hubble.length >= 40) break;
  }
  await save('telescopes.json', {
    from: 'STScI schedules and the MAST archive',
    at: new Date(now).toISOString(),
    webb: visits,
    hubble,
  });
  return {
    visits: visits.length,
    placed: visits.filter(v => v.ra !== undefined).length,
    moving: visits.filter(v => v.moving).length,
    hubble: hubble.length,
  };
}
