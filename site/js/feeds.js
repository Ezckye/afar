// Everything the page reads from the outside world. If a live source fails, the page keeps the last good answer and says how old it is.
import { ASKED, airFrom } from './aloft.js';
import { FEED, parseDsn } from './dsn.js';
import { fetched, within } from './arrivals.js';
import { trim } from './eruption.js';
import { packOrbits } from './orbits.js';
import { catalogue, photoFrom } from './photos.js';
import { quakesFrom } from './quakes.js';
import { fromApi, newsUrl, storyUrl } from './news.js';
import { unpackFires } from './fires.js';
import { volcanoesFrom } from './volcanoes.js';

const NOAA = 'https://services.swpc.noaa.gov',
  USGS = 'https://earthquake.usgs.gov',
  DONKI = 'https://ccmc.gsfc.nasa.gov/DONKI/WS/get'; // NASA's record of eruptions
export const json = async (url, ms = 25e3) => {
  const r = await fetched(url, { signal: within(ms) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};
const bytes = async url => {
  const r = await fetched(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.arrayBuffer();
};
/**
 * Some of the bytes of a large file, from `from` up to `to`. If the connection breaks, it tries again a few times. A server that can't start in
 * the middle sends the file from its beginning, and then we stop listening once we have what we came for.
 */
export async function part(url, from, to, { signal, tries = 4, patience = 700 } = {}) {
  for (let n = 1; ; n++) {
    const quit = new AbortController(),
      stop = () => quit.abort(),
      late = setTimeout(stop, 60e3);
    signal?.addEventListener('abort', stop);
    try {
      signal?.throwIfAborted();
      const r = await fetch(url, { headers: { range: `bytes=${from}-${to - 1}` }, signal: quit.signal });
      if (!r.ok) throw Object.assign(new Error(`${r.status} ${url}`), { final: r.status === 404 || r.status === 416 });
      if (r.status === 206) return new Uint8Array(await r.arrayBuffer());
      const out = new Uint8Array(to - from);
      let at = 0;
      for (const reader = r.body.getReader(); at < to; ) {
        const { done, value } = await reader.read();
        if (done) throw new Error(`${url} ends too soon`);
        if (at + value.length > from) out.set(value.subarray(Math.max(0, from - at), to - at), Math.max(0, at - from));
        at += value.length;
      }
      stop();
      return out;
    } catch (e) {
      if (signal?.aborted || e.final || n >= tries) throw e;
      await new Promise(done => setTimeout(done, patience * 2 ** (n - 1)));
    } finally {
      clearTimeout(late);
      signal?.removeEventListener('abort', stop);
    }
  }
}
const utc = s => Date.parse(/Z$|[+-]\d\d:?\d\d$/.test(s) ? s : s.replace(' ', 'T') + 'Z');

export const local = {
  satellites: () => json('data/satellites.json', 60e3),
  photos: () => json('data/photos.json', 60e3),
  telescopes: () => json('data/telescopes.json'),
  storms: () => json('data/storms.json'),
  pulsars: () => json('data/pulsars.json', 60e3),
  wind: () => json('data/wind.json'),
  may2024: () => json('data/may2024.json'),
  stars: () => bytes('data/stars.bin'),
  starNames: () => json('data/starnames.json'),
  starFacts: () => bytes('data/starfacts.bin'),
  starDetails: () => json('data/stardetails.json'),
  /** The faint stars around us that stars.bin leaves out, and how every star moves. See make-neighbors.py. */
  neighbors: () => json('data/neighbors.json'),
  starMoves: () => bytes('data/starmoves.bin').then(b => new Int16Array(b)),
  constellations: () => json('data/constellations.json'),
  objects: () => json('data/objects.json'),
  places: () => json('data/places.json'),
  /** Craters, seas and mountains on other worlds, and the thousands of small craters on the Moon that go by a letter. */
  names: () => json('data/names.json'),
  letters: () => json('data/letters.json'),
  /** The plates of the Earth's crust, and where they meet. */
  plates: () => json('data/plates.json'),
  /** Today's storms, icebergs and eruptions, as the site last heard of them. */
  earth: () => json('data/earth.json').then(d => ({ ...d, ice: d.ice.map(b => ({ ...b, id: b.name })) })),
  /** Yesterday's fires. */
  fires: () => Promise.all([json('data/fires.json'), bytes('data/fires.bin')]).then(([d, cells]) => ({ ...d, cells: unpackFires(cells) })),
  /** The paths of great storms of the past. */
  cyclones: () => json('data/cyclones.json'),
  /** Every volcano that has erupted since the last ice age, and what the Smithsonian writes about each. */
  volcanoes: () => json('data/volcanoes.json').then(volcanoesFrom),
  volcanoTexts: () => json('data/volcano-texts.json'),
  /** Every star that is known to have planets. See exo.js. */
  exoplanets: () => json('data/exoplanets.json', 60e3),
  /** What there is to say about all asteroids together, and the names of those that have one. The rest is in large files. See rockfiles.js. */
  asteroids: () => json('data/asteroids.json'),
  asteroidNames: url => json(url, 60e3),
  /** The asteroids that pass the Earth these weeks, and the great passes, with their paths. See flybys.js. */
  flybys: () => json('data/flybys.json'),
  /** Every known comet: its path, and how bright it is. See comets.js. */
  comets: () => json('data/comets.json', 60e3),
  /** The small worlds that have a shape: where each is and how it turns. See small.js. */
  small: () => json('data/small.json', 60e3),
  /** The galaxies near us, one by one, and their names. See galaxies.js. */
  galaxies: () => bytes('data/galaxies.bin'),
  galaxyNames: () => json('data/galaxy-names.json'),
  /** The great map of the Sloan survey, in three parts that each show all of it, and the quasars. */
  sloan: part => bytes(`data/sloan-${part}.bin`, 90e3),
  quasars: () => json('data/quasars.json'),
  /** The rocket launches of the coming months and of the last weeks. See liftoffs.js. */
  liftoffs: () => json('data/liftoffs.json'),
  /** Every gravitational wave that has been caught. See ripples.js. */
  waves: () => json('data/waves.json'),
  /** Space news of the last days, and where each story is. See news.js. */
  news: () => json('data/news.json'),
  /** What people have written on the board, for as long as GitHub itself doesn't answer. See board.js. */
  board: () => json('data/board.json'),
  magnetic: () => json('data/magnetic.json'),
  /** On which line of the Earth's magnetic field each place lies, for auroras seen from space. See scene/lights.js. */
  shells: () => json('data/shells.json'),
  craft: () =>
    Promise.all([json('data/spacecraft.json'), bytes('data/spacecraft.bin')]),
};

/** Strasbourg, and its copies in South Africa and at Harvard. The next is asked if the last is slow. */
const DIRECTORIES = ['cds.unistra.fr/cgi-bin', 'vizier.idia.ac.za/viz-bin', 'vizier.cfa.harvard.edu/viz-bin'];

/** What the directory sends: a line for each thing it knows, marked with a letter. */
export function parseSesame(text, name) {
  const at = text.match(/^%J\s+(-?[\d.]+)\s+([+-]?[\d.]+)/m),
    distance = text.match(/^%X\s+(-?[\d.]+)\s+\[([\d.]+)/m); // parallax, in thousandths of an arcsecond, and its error
  return (
    at && {
      name: text.match(/^%I\.0\s+(.+)/m)?.[1].trim() ?? name,
      ra: +at[1],
      dec: +at[2],
      type: text.match(/^%C(?:\.0)?\s+(\S+)/m)?.[1],
      parallax: distance && +distance[1],
      error: distance && +distance[2],
      z: +text.match(/^%V\s+z\s+(-?[\d.]+)/m)?.[1] || null,
    }
  );
}

const LAUNCHES = 'https://ll.thespacedevs.com/2.3.0/launches/';
export const live = {
  /** The newest space news, or a single story by its number, straight from the Spaceflight News API by The Space Devs. */
  news: () => json(newsUrl(40)).then(fromApi),
  story: id => json(storyUrl(id)).then(s => fromApi({ results: [s] })[0] ?? null),
  /** The next rocket launches, straight from Launch Library 2 by The Space Devs: only their times, and how sure those are. */
  liftoffs: () => json(`${LAUNCHES}upcoming/?limit=12&mode=list`).then(d => d.results ?? []),
  /** All it knows about one of them, with the links to its webcasts. */
  liftoff: id => json(`${LAUNCHES}${encodeURIComponent(id)}/`),
  antennas: async () => {
    const r = await fetch(`${FEED}?r=${Math.floor(Date.now() / 5000)}`, { signal: within(15e3) });
    if (!r.ok) throw new Error(r.status);
    return parseDsn(await r.text());
  },
  /** Speed (km/s), density and the north-south pull of the magnetic field, minute by minute, with the time each gust reaches Earth. */
  async solarWind() {
    const d = await json(`${NOAA}/products/geospace/propagated-solar-wind.json`),
      h = d[0],
      c = k => h.indexOf(k);
    const [t, v, n, bz, a] = ['time_tag', 'speed', 'density', 'bz', 'propagated_time_tag'].map(c);
    return d
      .slice(1)
      .map(r => ({
        t: utc(r[t]),
        v: +r[v] || null,
        n: +r[n] || null,
        bz: r[bz] === null ? null : +r[bz],
        hits: r[a] ? utc(r[a]) : null,
      }))
      .filter(r => r.t);
  },
  async kp() {
    return (await json(`${NOAA}/products/noaa-planetary-k-index-forecast.json`)).map(k => ({
      t: utc(k.time_tag),
      kp: +k.kp,
      ahead: k.observed === 'predicted',
    }));
  },
  async scales() {
    const d = await json(`${NOAA}/products/noaa-scales.json`);
    const f = x => ({ r: +x?.R?.Scale || 0, s: +x?.S?.Scale || 0, g: +x?.G?.Scale || 0 });
    return { now: f(d['0']), today: f(d['1']), tomorrow: f(d['2']), later: f(d['3']) };
  },
  async flares() {
    return (await json(`${NOAA}/json/goes/primary/xray-flares-7-day.json`))
      .map(f => ({ start: utc(f.begin_time), peak: utc(f.max_time ?? f.begin_time), kind: f.max_class }))
      .filter(f => f.kind);
  },
  async aurora() {
    const d = await json(`${NOAA}/json/ovation_aurora_latest.json`, 40e3);
    const g = new Uint8Array(360 * 181);
    for (const [lon, lat, p] of d.coordinates) g[(lat + 90) * 360 + (lon % 360)] = p;
    return { t: utc(d['Forecast Time']), grid: g };
  },
  /** New eruptions, straight from NASA, with any shocks already felt here. */
  async storms() {
    const day = back => new Date(Date.now() - back * 864e5).toISOString().slice(0, 10),
      ask = (kind, more = '') => json(`${DONKI}/${kind}?startDate=${day(8)}&endDate=${day(-1)}${more}`, 40e3);
    const [found, shocks] = await Promise.all([ask('CME'), ask('IPS', '&location=Earth')]),
      felt = new Map(shocks.map(s => [s.activityID, Date.parse(s.eventTime)]));
    return found.map(record => trim(record, felt)).filter(Boolean);
  },
  /** The week's earthquakes, strongest first, and any one of them by its number. */
  quakes: async () => quakesFrom(await json(`${USGS}/earthquakes/feed/v1.0/summary/4.5_week.geojson`)),
  quake: id => json(`${USGS}/fdsnws/event/1/query?eventid=${encodeURIComponent(id)}&format=geojson`),
  /** Today's orbits straight from CelesTrak, for when the copy that came with the page is old. */
  async orbits() {
    const r = await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv', {
      signal: within(60e3),
    });
    if (!r.ok) throw new Error(`${r.status} from CelesTrak`);
    const d = packOrbits(await r.text());
    if (d.count < 5000) throw new Error('CelesTrak sent too few satellites');
    return d;
  },
  sun: w => `${NOAA}/images/animations/suvi/primary/${w}/latest.png`,
  /** A day whose clouds are complete: yesterday, or longer ago. */
  cloudDate: back => new Date(Date.now() - back * 864e5 - 6 * 36e5).toISOString().slice(0, 10),
  clouds: ({ lat, lon }) =>
    json(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}&hourly=cloud_cover&forecast_days=3&timeformat=unixtime&timezone=UTC`,
    ).then(d => d.hourly.time.map((t, i) => ({ t: t * 1000, cover: d.hourly.cloud_cover[i] }))),
  /** How the wind blows above a place at this hour, up to 24 km, and where the clouds are, see airFrom(). */
  winds: ({ lat, lon }) =>
    json(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}&hourly=${ASKED.join()}&wind_speed_unit=ms&forecast_hours=1&timeformat=unixtime&timezone=UTC`,
      8e3,
    ).then(airFrom),
  /** The newest hundred or so pictures from one telescope: 'w' for Webb, 'h' for Hubble. */
  photos: async tel => (await json(catalogue(tel))).Collections.map(c => photoFrom(c, tel)),
  /** Look a name up in the astronomers' own directory. Null if there is no such thing. */
  async find(name) {
    const over = new AbortController(), // one of them has answered, or all have had their time
      late = setTimeout(() => over.abort(), 10.5e3);
    const ask = async (server, wait) => {
      await new Promise(done => setTimeout(done, wait));
      const r = await fetch(`https://${server}/nph-sesame/-oI/S?${encodeURIComponent(name)}`, {
        signal: over.signal,
      });
      if (!r.ok) throw new Error(r.status);
      return parseSesame(await r.text(), name);
    };
    try {
      return await Promise.any(DIRECTORIES.map((server, i) => ask(server, i * 1500)));
    } finally {
      clearTimeout(late);
      over.abort();
    }
  },
};

/** Ask again and again, politely: less often after failures, and never while the page is hidden. */
export function repeat(load, every, done, failed = () => {}) {
  let wait = every,
    timer;
  const run = async () => {
    clearTimeout(timer);
    if (document.hidden) {
      timer = setTimeout(run, 5e3);
      return;
    }
    try {
      done(await load());
      wait = every;
    } catch (e) {
      failed(e);
      wait = Math.min(wait * 2, every * 16, 36e5);
    }
    timer = setTimeout(run, wait);
  };
  run();
  return run;
}
