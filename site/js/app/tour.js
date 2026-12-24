// The guided tour, and the button that takes you somewhere you didn't ask for. Where they go and what there is to say is in about/tour.js. Every
// stop is a page that the site has anyway, opened by its address. All that happens here is getting from one to the next.
import { state, scene, changed, narrow, toast, $ } from './state.js';
import { time, clock, goLive, setRate } from './time.js';
import { go, limits, openCard, watchSunrise } from './navigate.js';
import { openAddress, updateAddress } from './share.js';
import { known, learn } from './know.js';
import { endReplay, mayHere } from './replay.js';
import { letGo } from './phone.js';
import { nextTotal } from './eclipse.js';
import { watchSunup } from './beside.js';
import { nameGround, sunrise } from './landmarks.js';
import { cometsHere } from './comets.js';
import { worldsHere } from './exo.js';
import { mapHere } from './galaxies.js';
import { files as rockFiles, rocksHere } from './rockfiles.js';
import { ON_SMALL, files as smallFiles, smallHere } from './small.js';
import { placeOf } from '../small.js';
import { momentOf } from '../launches.js';
import { photoUrl } from '../photos.js';
import { C, earth, moon, planet } from '../astro.js';
import { len, sub } from '../math.js';
import { lightAway, num, upper } from '../words.js';

export const PATIENCE = 14; // seconds to wait for what a page needs, before we go on without it
const SOON = 3.5, // seconds until the show of a stop begins, so that there is time to see where we are
  REST = 7, // seconds the tour waits after someone has touched the page
  arrived = new Set(); // photographs that were fetched for it

/**
 * What the pages need that takes a while to come, by the first word of their address: how to `fetch` it early, and how to tell that it is
 * `here`, on the picture. Both get the rest of the address.
 */
const NEEDS = {
  years: { here: () => !!scene.satellites.launches },
  close: { fetch: id => scene.beside.fetch(id), here: id => !!scene.beside.modelOf(id) },
  cyclone: { here: () => state.days?.at >= 0 },
  quake: { here: () => !!state.shake },
  ground: { fetch: nameGround, here: () => !!state.pick?.landmark },
  out: { fetch: mayHere, here: () => !!state.replay },
  comets: { fetch: cometsHere, here: () => !!state.comets?.comet },
  asteroids: { fetch: rocksHere, here: () => scene.rocks.count > 0 },
  small: { fetch: key => smallHere().then(() => scene.small.fetch(key)), here: key => !!state.small?.world && !!scene.small.progressOf(key).ground },
  planets: { fetch: worldsHere, here: () => !!state.exo && state.exo.what !== 'all' },
  stars: { here: shape => !shape || state.pick?.shape !== undefined },
  hole: { here: () => !!state.hole && !state.hole.waiting },
  galaxies: { fetch: mapHere, here: () => !!scene.galaxies.near && scene.galaxies.sloan.length > 0 },
  launch: { here: (slug, how) => how !== 'ride' || !!state.ride?.film },
  photo: {
    async fetch(tel, id) {
      const p = state.data.photos.photos.find(p => p.tel === tel && p.id === id),
        r = await fetch(photoUrl(p, 'screen'));
      await r.blob();
      arrived.add(id);
    },
    here: (tel, id) => arrived.has(id),
  },
};
export const needOf = ({ to }) => {
  const [kind, ...rest] = to.split('/');
  return { here: () => NEEDS[kind]?.here(...rest) ?? true, fetch: () => NEEDS[kind]?.fetch?.(...rest) };
};
/** Have what a stop needs ready before we get there. If that fails, its own page will say so. */
export const fetchAhead = stop =>
  Promise.resolve()
    .then(needOf(stop).fetch)
    .catch(e => console.warn('afar: tour:', e.message));

/** What we set going at some of the stops, once we are there. */
const SHOWS = {
  sunup: watchSunup,
  low: () => state.small?.view !== 'low' && ON_SMALL.low(),
  sunrise() {
    const { landmark } = state.pick ?? {},
      rise = landmark && sunrise(landmark, time.ms);
    if (rise) watchSunrise(rise);
  },
  /** A quarter of an hour a second: enough to see a planet turn and its moons move. */
  faster: () => setRate(900),
};

// --- Words that depend on the day ----------------------------------------------------------------------------------------

const fromUs = p => lightAway(len(sub(p, earth(time.ms))) / C);
/** The words in braces. Each has something to say even if its numbers are not here. */
const WORDS = {
  satellites: () => (state.data.satellites ? num(state.data.satellites.count) : 'thousands of'),
  half: () => (scene.satellites.launches ? clock.month(momentOf(scene.satellites.launches.half)) : 'the last few years'),
  eclipse: () => clock.long(nextTotal().peak),
  where() {
    const where = known.about.eclipses.WHERE[nextTotal().key];
    return where ? `, over ${where}` : '';
  },
  asteroids: () => (rockFiles.about ? num(rockFiles.about.known) : 'More than a million'),
  moon: () => fromUs(moon(time.ms)),
  sun: () => fromUs([0, 0, 0]),
  saturn: () => fromUs(planet('saturn', time.ms)),
  comet67p: () => (smallFiles.all ? fromUs(placeOf(smallFiles.all, smallFiles.all.get('67p'), time.ms)) : 'Around the Sun'),
  voyager1: () => upper(lightAway(scene.signals.distance(scene.signals.fleet.byKey.get('voyager1'), time.ms) / C)),
};
export const fillIn = text => text.replace(/\{(\w+)\}/g, (_, word) => WORDS[word]());

// --- From stop to stop ----------------------------------------------------------------------------------------------------

const stops = () => known.about.tour.STOPS;
const isLast = t => t.i === stops().length - 1;
/** Stop whatever the visitor or the last stop has set in motion. */
export function tidy() {
  endReplay();
  letGo();
  if (!time.live) goLive();
}
function openStop(i) {
  const stop = stops()[i];
  tidy();
  state.surprise = state.news = null;
  state.tour = {
    i,
    stop,
    there: false, // the picture is here, and the camera has arrived
    view: null, // which view that is in
    since: 0, // seconds since then
    gone: 0, // and how many of them count: not those when someone looks around, or has pressed pause
    waited: 0, // seconds until then
    rest: 0,
    touched: false,
    shown: false,
    ahead: false,
    paused: false,
    aside: false,
  };
  fetchAhead(stop);
  if (stop.to) openAddress(stop.to);
  else go('overhead');
  if (isLast(state.tour)) openCard(); // it says where to go from here
  changed(true);
  updateAddress();
}
/** Whether we have the words for it. They come a little after the page. */
async function wordsHere() {
  await learn();
  if (!known.about) toast('The tour didn’t arrive. Try again in a moment.');
  return !!known.about;
}
/** Take the tour, from its first stop or from the one with this key. */
export async function startTour(key) {
  const { pick, view } = state;
  if (!(await wordsHere()) || state.pick !== pick || state.view !== view) return; // or someone has gone elsewhere in the meantime
  openStop(Math.max(0, stops().findIndex(s => s.key === key)));
}
/**
 * The visitor wants to look at something else. The tour, or a story of the news, waits, and the way back stays on the picture. For the list of the
 * news there is a tab, which is way enough.
 */
export function setAside() {
  const { tour, surprise, news } = state;
  if (surprise) surprise.aside = true;
  if (news?.story || news?.play) news.aside = true;
  else state.news = null;
  if (tour && !tour.aside) {
    if (isLast(tour)) state.tour = null;
    else tour.aside = true;
  }
}
/** Tell everyone that the tour is no longer what the page is about. */
function tell() {
  changed(true);
  updateAddress();
}
/** How much of this stop is over, from 0 to 1. */
export const shareGone = () => (state.tour.stop.stay === Infinity ? 1 : Math.min(1, state.tour.gone / state.tour.stop.stay));
/** Whether the tour goes on by itself. It doesn't for those who asked for less motion. */
export const runs = () => !scene.calm;

let left = [],
  lately = ''; // what kind of page the last one was
const kindOf = to => to.split('/')[0];
/** Go somewhere that nobody asked for: each place once before any comes again, and never two of a kind in a row. */
export async function surprise() {
  if (!(await wordsHere())) return;
  const { SURPRISES } = known.about.tour;
  for (let tries = 0; tries < 9; tries++) {
    if (!left.length) left = SURPRISES.map(s => [Math.random(), s]).sort(([a], [b]) => a - b).map(([, s]) => s);
    const other = left.findIndex(([to]) => kindOf(to) !== lately),
      [[to, line = '']] = left.splice(Math.max(0, other), 1);
    tidy();
    state.tour = state.news = null;
    state.surprise = { to, line, aside: false };
    if (!openAddress(to)) continue;
    lately = kindOf(to);
    return tell();
  }
}

/** What the buttons do, by the second part of their name. */
export const ON_TOUR = {
  start: startTour,
  stop: i => openStop(+i),
  next: () => openStop(state.tour.i + 1),
  pause() {
    const { tour } = state;
    tour.paused = !tour.paused;
    tour.rest = 0;
    changed();
  },
  /** Back to the stop where we left it. */
  back: () => openStop(state.tour.i),
  /** What the page of this stop has to say by itself. */
  more() {
    setAside();
    tell();
    openCard();
  },
  end() {
    state.tour = state.surprise = null;
    tell();
  },
};

// Whoever scrolls, types or presses something wants a moment to look.
for (const kind of ['pointerdown', 'wheel', 'keydown'])
  addEventListener(
    kind,
    ({ target }) => {
      const { tour, news } = state;
      for (const t of [tour, news?.play]) if (t) t.rest = REST;
      if (kind === 'wheel' && target.id === 'view') for (const t of [tour, news]) if (t) t.touched = true;
    },
    { capture: true, passive: true },
  );
/** Someone is reading, or looking around. */
export const rests = t => t.paused || t.rest > 0 || !runs() || (narrow() && $('#card').classList.contains('open')) || !!$('dialog[open]');

/** Once a frame. `fingers` says how many are on the picture. Returns whether the sentence there may have changed. */
export function followTour(dt, fingers) {
  const t = state.tour;
  if (!t || t.aside) return false;
  const { camera } = scene,
    { stop } = t;
  if (fingers) Object.assign(t, { rest: REST, touched: true });
  else t.rest -= dt;
  if (!t.there) {
    if (camera.flying) return false;
    t.waited += dt;
    if (t.waited < PATIENCE && !needOf(stop).here()) return false;
    Object.assign(t, { there: true, view: state.view });
  }
  if (state.view !== t.view) {
    setAside(); // someone has zoomed out of it, and into another view
    tell();
    return true;
  }
  const before = t.since;
  t.since += dt;
  if (!rests(t)) t.gone += dt;
  if (!t.shown && t.since > SOON && t.rest <= 0) {
    t.shown = true;
    if (stop.show && (runs() || stop.show === 'low')) SHOWS[stop.show]();
  }
  if (!t.ahead && t.since > 2) {
    t.ahead = true;
    if (!isLast(t)) fetchAhead(stops()[t.i + 1]);
  }
  if (!t.touched && !t.paused && runs() && !camera.flying && (stop.drift || stop.closer)) {
    if (stop.drift) camera.circle(stop.drift * dt);
    else camera.zoom(1 - stop.closer * dt, limits());
    scene.touch();
  }
  if (t.gone >= stop.stay) openStop(t.i + 1);
  return before <= stop.own && t.since > stop.own;
}
