// Fetches everything the page cannot read live and saves it in site/data. GitHub runs this every three hours.
// By hand: npm run update, or for only some of it: npm run update storms photos
import { published, tidy, timeFor } from './lib.mjs';
import { satellites } from './sources/satellites.mjs';
import { spacecraft } from './sources/spacecraft.mjs';
import { journeys } from './sources/journeys.mjs';
import { telescopes } from './sources/telescopes.mjs';
import { photos } from './sources/photos.mjs';
import { storms } from './sources/storms.mjs';
import { wind } from './sources/wind.mjs';
import { earth } from './sources/earth.mjs';
import { exoplanets } from './sources/exoplanets.mjs';
import { fires } from './sources/fires.mjs';
import { cyclones } from './sources/cyclones.mjs';
import { asteroids, FILES as ROCKS } from './sources/asteroids.mjs';
import { flybys } from './sources/flybys.mjs';
import { comets } from './sources/comets.mjs';
import { liftoffs } from './sources/liftoffs.mjs';
import { board } from './sources/board.mjs';
import { news } from './sources/news.mjs';
import { waves } from './sources/waves.mjs';
import { maps } from './sources/maps.mjs';
import { accuracy } from './accuracy.mjs';

/** Each job, and the files it writes. Accuracy goes last because it checks the others. */
const JOBS = {
  satellites: [satellites, 'satellites.json'],
  spacecraft: [spacecraft, 'spacecraft.json', 'spacecraft.bin'],
  journeys: [journeys, 'journeys.json', 'journeys.bin'],
  telescopes: [telescopes, 'telescopes.json'],
  photos: [photos, 'photos.json'],
  storms: [storms, 'storms.json'],
  wind: [wind, 'wind.json'],
  earth: [earth, 'earth.json'],
  fires: [fires, 'fires.json', 'fires.bin'],
  cyclones: [cyclones, 'cyclones.json'],
  exoplanets: [exoplanets, 'exoplanets.json'],
  asteroids: [asteroids, ...ROCKS],
  flybys: [flybys, 'flybys.json'],
  comets: [comets, 'comets.json'],
  liftoffs: [liftoffs, 'liftoffs.json'],
  board: [board, 'board.json'],
  news: [news, 'news.json'],
  waves: [waves, 'waves.json'],
  maps: [maps],
  accuracy: [accuracy, 'accuracy.json'],
};

/** So many minutes at most for each job, and for all of them together. They usually take a few seconds each. */
const LONG = { asteroids: 14 },
  SHORT = 5,
  ALL = 24;

const wanted = process.argv.slice(2),
  began = performance.now(),
  minutes = () => (performance.now() - began) / 60e3,
  failed = [];
for (const [name, [job, ...files]] of Object.entries(JOBS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  console.log(name);
  timeFor(Math.min(LONG[name] ?? SHORT, Math.max(0, ALL - minutes())));
  try {
    const result = await job();
    if (result) console.log(' ', JSON.stringify(result));
  } catch (e) {
    // One source being down should not take the rest with it. Fall back to the last good copy.
    failed.push(`${name} (${e.message})`);
    timeFor(2);
    const kept = await published(files).catch(() => false);
    console.warn(
      `  failed: ${e.message}\n  using ${kept ? 'the copy from the live site' : 'the copy saved with the code'}`,
    );
  }
}
await tidy();
if (failed.length) {
  const note = `Could not refresh: ${failed.join(', ')}. The last good copy is being used.`;
  console.warn(process.env.GITHUB_ACTIONS ? `::warning::${note}` : `\n${note}`); // shows on the run's page
}
if (failed.length === (wanted.length || Object.keys(JOBS).length)) process.exit(1);
