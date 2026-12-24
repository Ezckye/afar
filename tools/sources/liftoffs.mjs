// Rockets: the launches of the coming months and those of the last weeks, from Launch Library 2 by The Space Devs. Anyone may ask it 15 times an
// hour without a key. This asks four times, four times a day.
import { gzipSync } from 'node:zlib';
import { get, round, save } from '../lib.mjs';

const API = 'https://ll.thespacedevs.com/2.3.0/launches/';
/** How many launches we want in every detail, and how many more ahead only by name, date and place. */
const NEAR = 30,
  FAR = 70,
  /** How many before those, to see which way each kind of launch goes. */
  EARLIER = 100;

const ms = text => (text ? Date.parse(text) : null),
  text = (s, most = 900) => {
    const plain = (s ?? '').replace(/\s*[\r\n]+\s*/g, ' ').trim();
    return plain.length > most ? plain.slice(0, plain.lastIndexOf('. ', most) + 1) || plain.slice(0, most) + '…' : plain;
  },
  /** Leave out whatever is empty, because most of it is, most of the time. */
  full = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)));

/** The first stage, or one of several: its own number, how often it has flown with this flight, and where it comes down. */
function stage(s) {
  const { landing: l, launcher } = s;
  return full({
    core: launcher && !launcher.is_placeholder ? launcher.serial_number : null,
    flight: s.launcher_flight_number,
    kind: s.type === 'Core' ? null : s.type,
    lands: l?.attempt ? (l.type?.abbrev ?? 'yes') : null,
    on: l?.attempt ? l.landing_location?.name : null,
    away: l?.attempt ? l.downrange_distance : null,
    ok: l?.attempt ? l.success : null,
  });
}
/** One launch, as short as it gets. Rockets, pads, places and companies come up again and again, so they are kept apart and only named here. */
export function readLaunch(r, { rockets, pads, places, companies }) {
  const { configuration: c } = r.rocket,
    { pad, mission, launch_service_provider: by } = r,
    { location } = pad,
    links = [...(r.info_urls ?? []), ...(mission?.info_urls ?? [])],
    streams = [...(r.vid_urls ?? []), ...(mission?.vid_urls ?? [])];
  rockets[c.id] = {
    ...rockets[c.id],
    ...full({
      name: c.full_name || c.name,
      long: c.length,
      wide: c.diameter,
      mass: c.launch_mass,
      push: c.to_thrust,
      low: c.leo_capacity,
      high: c.gto_capacity,
      sun: c.sso_capacity,
      stages: c.max_stage,
      first: c.maiden_flight,
      flown: c.total_launch_count,
      failed: c.failed_launches,
      streak: c.consecutive_successful_launches,
      again: c.reusable || null,
      landed: c.successful_landings,
    }),
  };
  pads[pad.id] = full({ name: pad.name, lat: round(+pad.latitude, 4), lon: round(+pad.longitude, 4), at: location.id });
  places[location.id] = { ...places[location.id], ...full({ name: location.name, country: (location.country ?? pad.country)?.alpha_2_code, zone: location.timezone_name, flown: location.total_launch_count }) };
  if (by) companies[by.id] = { ...companies[by.id], ...full({ name: by.name, short: by.abbrev, country: (by.country?.[0] ?? by.country)?.alpha_2_code, kind: by.type?.name, since: by.founding_year }) };
  return full({
    id: r.id,
    slug: r.slug,
    name: mission?.name || r.name.split(' | ').at(-1),
    number: r.launch_designator,
    rocket: c.id,
    by: by?.id,
    pad: pad.id,
    at: ms(r.net),
    sure: r.net_precision?.abbrev,
    from: ms(r.window_start),
    to: ms(r.window_end),
    status: r.status.id,
    kind: mission?.type,
    about: text(mission?.description),
    orbit: mission?.orbit?.abbrev,
    around: mission?.orbit?.celestial_body && mission.orbit.celestial_body.name !== 'Earth' ? mission.orbit.celestial_body.name : null,
    why: text(r.failreason, 300),
    chance: r.probability,
    stages: r.rocket.launcher_stage?.map(stage),
    crew: r.rocket.spacecraft_stage?.reduce((sum, s) => sum + (s.launch_crew?.length ?? 0), 0) || null,
    ship: r.rocket.spacecraft_stage?.[0]?.spacecraft?.name,
    page: links.sort((a, b) => a.priority - b.priority)[0]?.url,
    stream: streams.filter(v => v.type?.name === 'Official Webcast').sort((a, b) => a.priority - b.priority)[0]?.url,
    plan: r.timeline?.map(t => [t.type?.abbrev, seconds(t.relative_time)]).filter(t => t[0] && t[1] !== null),
    year: r.orbital_launch_attempt_count_year, // the how-manieth of its year, and of all
    ever: r.orbital_launch_attempt_count,
    fresh: ms(r.last_updated),
  });
}
/** "PT2M32S" or "-PT38M", in seconds. */
export function seconds(period) {
  const [all, minus, days, hours, minutes, secs] = (period ?? '').match(/^(-?)P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?)?$/) ?? [];
  if (all === undefined) return null;
  return (minus ? -1 : 1) * ((+days || 0) * 86400 + (+hours || 0) * 3600 + (+minutes || 0) * 60 + (+secs || 0));
}

export async function liftoffs() {
  const ask = async query => (await get(`${API}${query}`, { as: 'json', maxAge: 1, tries: 3 })).results,
    ahead = await ask(`upcoming/?limit=${NEAR}&mode=detailed`),
    before = await ask(`previous/?limit=${NEAR}&mode=detailed`),
    later = await ask(`upcoming/?limit=${FAR}&offset=${NEAR}&mode=normal`).catch(e => (console.warn(`  those further ahead: ${e.message}`), [])),
    earlier = await ask(`previous/?limit=${EARLIER}&offset=${NEAR}&mode=normal`).catch(e => (console.warn(`  those before: ${e.message}`), []));
  if (ahead.length < 10 || before.length < 10) throw new Error(`only ${ahead.length} launches ahead and ${before.length} before`);
  const lists = { rockets: {}, pads: {}, places: {}, companies: {} },
    // What went up in the last day is still listed among the next ones.
    all = new Map([...later, ...ahead, ...before].map(r => [r.id, readLaunch(r, lists)])),
    launches = [...all.values()].sort((a, b) => a.at - b.at),
    passed = earlier
      .map(r => readLaunch(r, lists))
      .filter(l => l.number && !all.has(l.id))
      .sort((a, b) => a.at - b.at)
      .map(l => [l.name, l.number, l.at, l.rocket, l.pad, l.orbit ?? '']);
  await save('liftoffs.json', { from: 'Launch Library 2', at: new Date().toISOString(), ...lists, launches, before: passed });
  console.log('COPY before ' + gzipSync(JSON.stringify({ pads: lists.pads, places: lists.places, passed }), { level: 9 }).toString('base64')); // for one run, to try the page with real ones
  return { launches: launches.length, before: passed.length, rockets: Object.keys(lists.rockets).length, places: Object.keys(lists.places).length };
}
