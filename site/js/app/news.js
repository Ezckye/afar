// Space news: all of it in a list, one story by itself, or one after another. The picture goes along and shows what a story is about, which is a page
// that the site has anyway, opened by its address. The stories themselves stay with those who wrote them, one press away.
import { state, scene, changed, listing, narrow, reading, toast, $ } from './state.js';
import { MIN, DAY } from './time.js';
import { go, openCard } from './navigate.js';
import { addressNow, openAddress, updateAddress } from './share.js';
import { known, learn } from './know.js';
import { PATIENCE, fetchAhead, needOf, rests, runs, setAside, tidy } from './tour.js';
import { canRide } from './ride.js';
import { busy, passBy, seated } from './seat.js';
import { files as launches, launchAt, rocketAt } from './liftoffs.js';
import { FAILED, HELD, ahead, behind } from '../liftoffs.js';
import { live } from '../feeds.js';
import { guide, isNews, merge, playlist, recent, storiesOn, talked, topOf } from '../news.js';

const PAGE = 25, // stories in the list at first, and with every "Show more"
  AGAIN = 10 * MIN; // how often we ask for new ones while the news is open
/** All there is, once it is here. */
export const files = {
  /** Every story, the newest first. See ../news.js. */
  list: null,
  /** What several of them write about: [{ story, from }], what most do first. */
  talked: [],
  /** Whether there is no news to be had. */
  trouble: false,
};
let saved = [], // the stories as this site has collected them, every three hours
  latest = [], // and what their library has had since
  leads = null, // tells what a story is about
  asked = 0, // when we last asked that library
  arrived;
const here = new Promise(resolve => (arrived = resolve)),
  placed = new Map(); // what those stories are about that the site hasn't told us, by their number and headline

/** Put both lists together, and find out what the stories are about that nobody has looked at yet. */
function sortOut() {
  const { news: about } = known.about,
    now = Date.now(),
    told = new Map(saved.map(s => [s.id, s])),
    list = recent(merge(latest, saved), now).filter(isNews);
  if (!list.length) return;
  for (const s of list) if (told.get(s.id) !== s) place(s, told.get(s.id));
  Object.assign(files, { list, talked: talked(list, now, about), trouble: false });
  const n = state.news;
  if (n?.story) n.story = list.find(s => s.id === n.story.id) ?? n.story;
  arrived();
}
function place(s, was) {
  const { objects, photos } = state.data,
    key = `${s.id} ${s.title}`;
  if (was?.title === s.title) return Object.assign(s, { to: was.to, name: was.name });
  leads ??= guide(known.about.news, { objects, photos: photos?.photos, launches: launches.list ?? [] });
  if (!placed.has(key)) placed.set(key, leads(s) ?? {});
  Object.assign(s, placed.get(key));
}
/** What the site has collected, asked for once an hour. */
export async function useNews({ stories }) {
  await learn();
  if (!known.about) throw new Error('the texts are missing'); // so ask again later
  saved = stories;
  sortOut();
  changed();
}
/** Ask their library itself. It answers everyone who asks, so we only do so while someone is reading. */
async function askThem() {
  asked = Date.now();
  try {
    const [fresh] = await Promise.all([live.news(), learn()]);
    latest = merge(fresh, latest);
    if (known.about) sortOut();
  } catch (e) {
    console.warn('afar: news:', e.message);
  }
  files.trouble = !files.list;
  if (reading()) changed();
}

/* ---------- What is on the picture ---------- */

/** The flight that shows a rocket best: one that is about to leave, or else the last one. */
function flightOf(rocket) {
  const flights = rocket?.flights ?? [],
    [next] = ahead(flights, Date.now()),
    [last] = behind(flights, Date.now()).filter(l => l.status !== FAILED);
  return next?.timed && next.at < Date.now() + 3 * DAY ? next : (last ?? next);
}
/** The launch that a story shows as a flight, if any. */
export function flightFor({ to = '' }) {
  const [kind, key] = to.split('/'),
    l = kind === 'launch' ? launchAt(key) : kind === 'rocket' ? flightOf(rocketAt(key)) : null;
  return l && canRide(l) && ![FAILED, HELD].includes(l.status) ? l : null;
}
/** Where a story leads. A rocket shows itself better on its way up than on a page with a list. */
const placeOf = s => (flightFor(s) ? `launch/${flightFor(s).slug}/ride` : (s.to ?? ''));

/**
 * Show a story on the picture, and in the card the list, or that story by itself, if `more` says so. If the last one was about the same thing, we
 * are there already.
 */
function turnTo(lead, more) {
  const was = state.news,
    to = placeOf(lead),
    same = was.to === to && !was.aside,
    list = $('#card .inside');
  state.news = { ...was, ...(listing() && !was.waiting && { scroll: list.scrollTop }), lead, to, waiting: false, aside: false, ...more };
  if (!same) {
    Object.assign(state.news, { there: false, view: null, waited: 0, since: 0, touched: false });
    tidy();
    if (!to || !openAddress(to)) go('overhead');
  }
  openCard(!narrow() || listing());
  tell();
  if (listing()) list.scrollTop = state.news.scroll;
}
function tell() {
  changed(true);
  updateAddress();
}

/* ---------- Opening it ---------- */

/** Open the news: all of it, or the story with this number, whether it is still in the list or not. */
export async function openNews(id = '') {
  setAside(); // whatever has taken us somewhere
  state.surprise = null;
  // Whoever comes from the page of what the story is about stays there.
  const n = { id, story: null, lead: null, to: id && addressNow(), from: null, shown: PAGE, scroll: 0, play: null, waiting: true, aside: false, there: false, view: null, waited: 0, since: 0, touched: false };
  state.news = n;
  if (Date.now() - asked > AGAIN) askThem();
  if (!files.list || (id && !storyBy(id))) {
    tell();
    openCard();
    await here;
  }
  const story = id ? (storyBy(id) ?? (await lookUp(id))) : null;
  if (state.news !== n) return; // someone has gone elsewhere in the meantime
  if (id && !story) toast('That story is not here anymore.');
  turnTo(story ?? topOf(files.list, Date.now(), known.about.news).story, { story });
}
const storyBy = id => files.list?.find(s => s.id === id);
/** A story that has left the list can still be had, unless it came from somewhere else. */
async function lookUp(id) {
  const story = /^\d+$/.test(id) ? await live.story(id).catch(() => null) : null;
  if (story) place(story);
  return story;
}
/** The stories about what is on the picture. */
export function aboutThis() {
  const address = addressNow(),
    [kind, key] = address.split('/');
  return storiesOn(address, files.list ?? [], { launch: kind === 'launch' && launchAt(key), flights: (kind === 'rocket' && rocketAt(key)?.flights) || [] });
}
/** The stories of the list as it is now: all, or those of one source. */
export const inList = ({ from } = state.news) => (from ? files.list.filter(s => s.from === from) : files.list);

/* ---------- One after another ---------- */

/** How long a story stays, in seconds: long enough to read it, and a moment to look. */
const stayFor = ({ title, text = '' }) => Math.min(24, 7 + `${title} ${narrow() ? '' : text}`.split(' ').length / 3.8);
/** Show a story of the round, or all of them again after the last one. */
function playOn(list, i) {
  const story = list[i];
  if (!story) return turnTo(state.news.lead, { story: null, play: null });
  turnTo(story, { story, play: { list, i, stay: stayFor(story), gone: 0, rest: 0, paused: false, ahead: false } });
}
/** How much of this story's time is over, from 0 to 1. */
export const playGone = () => Math.min(1, state.news.play.gone / state.news.play.stay);

/** Once a frame. `fingers` says how many are on the picture. */
export function followNews(dt, fingers) {
  const n = state.news;
  if (!n || n.aside || n.waiting) return;
  if (Date.now() - asked > AGAIN) askThem();
  if (fingers) n.touched = true;
  if (!n.there) {
    if (scene.camera.flying) return;
    n.waited += dt;
    if (n.waited < PATIENCE && !needOf(n).here()) return;
    Object.assign(n, { there: true, view: state.view });
  }
  if (state.view !== n.view) {
    setAside(); // someone has zoomed out of it, and into another view
    return tell();
  }
  const { play } = n;
  if (!play) return;
  n.since += dt;
  play.rest = fingers ? 7 : play.rest - dt;
  if (!rests(play)) play.gone += dt;
  if (!play.ahead && n.since > 2) {
    play.ahead = true;
    if (play.list[play.i + 1]) fetchAhead({ to: placeOf(play.list[play.i + 1]) });
  }
  if (!n.touched && !play.paused && runs() && !seated() && !scene.camera.flying && !busy()) passBy(dt * Math.min(1, n.since / 3), n.since);
  if (play.gone >= play.stay) playOn(play.list, play.i + 1);
}

/* ---------- What the buttons do, by the second part of their name ---------- */

export const ON_NEWS = {
  /** The tab. From within the news it leads back to the list. */
  open: () => (reading() && !state.news.waiting ? ON_NEWS.list() : openNews()),
  list: () => turnTo(state.news.lead, { story: null, play: null }),
  story(id) {
    if (!state.news || state.news.aside) return openNews(id); // from the page of what it is about
    const story = storyBy(id);
    if (story) turnTo(story, { story, play: null });
  },
  /** The next one of the list, or of the round. */
  next() {
    const { play, story } = state.news;
    if (play) return playOn(play.list, play.i + 1);
    const list = inList(),
      next = list[list.findIndex(s => s.id === story.id) + 1];
    if (next) turnTo(next, { story: next });
    else ON_NEWS.list();
  },
  play: () => playOn(playlist(files.list, Date.now(), known.about.news), 0),
  stop: i => playOn(state.news.play.list, +i),
  pause() {
    const { play } = state.news;
    play.paused = !play.paused;
    play.rest = 0;
    changed();
  },
  /** Only the stories of one source, or those of all again. */
  from(...source) {
    state.news = { ...state.news, story: null, play: null, from: source.join(':') || null, shown: PAGE };
    openCard();
    tell();
    $('#card .inside').scrollTop = 0;
  },
  longer() {
    state.news.shown += PAGE;
    changed();
  },
  /** What the page of the thing on the picture has to say by itself. */
  more() {
    setAside();
    tell();
    openCard();
  },
  /** Back to where we left it. */
  back() {
    const { play, story, lead } = state.news;
    if (play) playOn(play.list, play.i);
    else turnTo(lead, { story });
  },
  again() {
    files.trouble = false;
    changed();
    askThem();
  },
  end() {
    state.news = null;
    tell();
  },
  /** The Escape key: from a story to the list, and from there out of the news. */
  escape: () => (state.news.story ? ON_NEWS.list() : ON_NEWS.end()),
};
