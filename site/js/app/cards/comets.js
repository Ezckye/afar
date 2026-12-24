// What the card says about comets: all of them, the three from other stars, one of them, or one as it stood in the sky over a place.
import { state, scene, narrow } from '../state.js';
import { time, clock, DAY } from '../time.js';
import { known } from '../know.js';
import { nextPeak } from '../showers.js';
import { inStars } from '../webb.js';
import { VISITORS, dayOf, files, fromHere, magAt, pageOf, returns, visitOf, yearAhead } from '../comets.js';
import { SUN_R, earth } from '../../astro.js';
import { PULL, closestDay, nearestToUs, pathFor, stateOf } from '../../comets.js';
import { SHOWERS } from '../../meteors.js';
import { SHAPED } from '../../small.js';
import { COLOR } from '../../scene/comets.js';
import { len, sub, toSky } from '../../math.js';
import { clockIn, count, distance, num, placeInSky, plural, upper } from '../../words.js';
import { esc, soft, story, link, button, back, toExplore, rows, facts } from './parts.js';

const TITLE = 'Comets',
  dot = `<i style="background:rgb(${COLOR.map(c => Math.round(c * 255))})"></i>`,
  yearOf = ms => new Date(ms).getUTCFullYear(),
  /** Months in three letters, for the notes on the right. */
  monthly = ms => clock.month(ms).replace(/^(\p{L}{3})\p{L}+/u, '$1'),
  escaped = list => list.filter(Boolean).map(([what, value]) => [what, value && esc(value)]);

export function comet({ comet: what }) {
  const texts = known.about?.comets,
    c = state.comets;
  if (!files.data || !texts || !c || c.waiting)
    return [TITLE, `<h2>${TITLE}</h2>${files.trouble ? `${soft('The list isn’t answering.')}${button('Try again', 'comets:again')}` : soft('Fetching the list…')}`];
  return what === 'all' ? everyone(texts) : what === 'visitors' ? visitors(texts) : c.view === 'home' ? overhead(c, texts) : one(c, texts);
}

// --- All of them ---------------------------------------------------------------------------------------------------------

/** One line of a list. */
const line = (key, texts, note = '', more = '') => {
    const c = files.byKey.get(key);
    return c && [`comet:${esc(key)}`, esc(texts.called(c)), note, more && esc(more)];
  },
  list = lines => rows(lines.filter(Boolean)),
  /** The month of its great visit. */
  whenOf = key => {
    const c = files.byKey.get(key);
    return c ? monthly(visitOf(c)) : '';
  };

function everyone(texts) {
  const { tour, playing } = state.comets,
    ahead = yearAhead(),
    known = files.all.length,
    near = scene.comets.inside(time.ms);
  return [
    TITLE,
    `${toExplore}<h2>${dot}${TITLE}</h2>
    <p>Every streak is a real comet, where it is ${time.live ? 'right now' : `in ${clock.month(time.ms)}`}, and its tail points away from the Sun. ${upper(texts.howMany(known))} are known, and ${num(near)} are inside the path of Jupiter.</p>
    ${button(tour && playing ? 'Stop' : 'Watch thirty years of comets', tour && playing ? 'comets:play' : 'comets:tour')}${button('Any comet', 'comets:lucky', true)}
    <h3>To look for in the next twelve months</h3>
    ${
      !ahead
        ? soft('Working out what you can see…')
        : ahead.length
          ? `${rows(ahead.map(({ comet: c, best }) => [`comet:${esc(pageOf(c, closestDay(c, best.ms)))}`, esc(texts.called(c)), clock.short(best.ms), `${texts.brightWords(best.mag)}, ${placeInSky(best)}`]))}${soft(`At their best from ${esc(state.place.name)}. New comets turn up all the time, and the great ones often come with only a few months’ warning.`)}`
          : soft(`None that you could see from ${esc(state.place.name)}. But new ones turn up all the time.`)
    }
    <h3>The great ones</h3>${list(texts.GREAT.map(key => line(key, texts, whenOf(key))))}
    <h3>From other stars</h3>
    <p>Three times so far, something came by that didn’t belong to the Sun.</p>
    ${list(VISITORS.map(key => line(key, texts, whenOf(key))))}${button('See all three', 'comet:visitors', true)}
    <h3>Spacecraft have been there</h3>${list(Object.entries(texts.VISITED).map(([key, year]) => line(key, texts, String(year), texts.STORY[key][0])))}
    <h3>Where shooting stars come from</h3>
    <p>The dust that a comet loses stays on its path. When the Earth crosses it, we get a night full of shooting stars.</p>
    ${list(Object.entries(texts.DUST).map(([key, showers]) => line(key, texts, '', showers.map(k => SHOWERS[k].name).join(' and '))))}
    <h3>It didn’t go well</h3>${list(texts.FELL.map(key => line(key, texts, whenOf(key), texts.STORY[key][0])))}
    <h3>And some odd ones</h3>${list(texts.ODD.map(key => line(key, texts, '', texts.STORY[key][0])))}
    <h3>What a comet is</h3>${story(...texts.WHAT)}
    <h3>Why there are two tails</h3>${story(...texts.TAILS)}
    <h3>How true this is</h3>
    <p>The paths are from NASA’s Jet Propulsion Laboratory. How bright a comet gets is harder to say. We show what one would expect, and comets do as they like.</p>
    <p>The shape of a tail is worked out: when each grain came off, how large it is, and how hard sunlight has pushed it since then. The fine streaks are only like real ones, because nobody can know them in advance.</p>`,
  ];
}

// --- The three from other stars -----------------------------------------------------------------------------------------------

/** How fast something was when it was still far away from the Sun, in km a second. Zero for what belongs to it. */
const fromAfar = ({ q, e }) => Math.sqrt(Math.max(0, ((e - 1) * PULL) / q));

function visitors(texts) {
  const { playing, wait } = state.comets;
  return [
    'From other stars',
    `${back()}<h2>From other stars</h2>
    <p>Everything that goes around the Sun is held by it. These three were too fast for that. They came from between the stars, fell past the Sun once, and will never be back.</p>
    ${button(playing || wait > 0 ? 'Stop' : 'Watch them come by', 'comets:play')}
    ${rows(
      VISITORS.map(key => files.byKey.get(key))
        .filter(Boolean)
        .map(c => [`comet:${c.key}`, esc(texts.called(c)), monthly(visitOf(c)), texts.STORY[c.key][0]]),
    )}
    <h3>How fast they were</h3>
    <p>This is how fast each was when it was still far away from the Sun.</p>
    ${facts(VISITORS.map(key => files.byKey.get(key)).filter(Boolean).map(c => [esc(texts.called(c)), `${fromAfar(c.path).toFixed(0)} km a second`]))}
    <h3>Where they are from</h3>
    <p>Nobody can say which star. They have been on their way for so long, probably billions of years, that all the stars have moved since then.</p>
    <p>When planets form, they throw out most of the rock and ice that is left over. Our own solar system did so as well, so some of ours must be passing other stars. There are probably always a few such strangers inside the path of Neptune, too faint to be seen.</p>`,
  ];
}

// --- One of them -------------------------------------------------------------------------------------------------------------

/** Dates from before the calendar was changed are given in today’s, so they are not those of the old books. */
const oldDates = ms => {
  if (ms > Date.UTC(1582, 9, 15)) return '';
  const y = yearOf(ms),
    days = Math.floor(y / 100) - Math.floor(y / 400) - 2;
  return days < 1 ? '' : soft(`Dates are in the calendar that we use today. People back then would have written one that is ${count(days, 'day').toLowerCase()} earlier.`);
};
/** Whether its day is only about right, because the planets will have changed its path until then, or had not yet. */
const roughly = (c, visit) => !c.visits.length && Math.abs(visit - c.path.tp) > c.path.round / 2;
/** "on Mar 6, 2025", or "around March 2025". */
const whenOn = (c, visit) => (roughly(c, visit) ? `around ${clock.month(visit)}` : `on ${dayOf(visit)}`);
/** The day since when it is gone, and what happened on it. Jupiter threw Lexell's out, long after it was last seen, and small ones melted at the Sun. */
function itsEnd(c, visit) {
  if (c.gone > Date.now() || c.key === 'lexell' || Math.abs(c.gone - visit) < DAY / 4) return null;
  return [/^\d*D\//.test(c.name) ? 'Last seen' : 'Fell apart', dayOf(c.gone)];
}

/** Its path past the Sun and past us. */
function itsVisit({ comet: c, visit }, texts) {
  const path = pathFor(c, visit),
    past = visit < Date.now(),
    years = path.round / DAY / 365.25,
    us = nearestToUs(c, visit),
    others = c.visits.length ? c.visits.map(v => v.tp) : returns(c) ? [closestDay(c, Date.now() + path.round / 2)] : [],
    next = others.filter(ms => ms > Math.max(visit, Date.now()) + 30 * DAY).sort((a, b) => a - b)[0];
  return `<h3>${past ? 'How it came by' : 'How it comes by'}</h3>${facts(
    escaped([
      ['Closest to the Sun', roughly(c, visit) ? `About ${clock.month(visit)}` : dayOf(visit)],
      ['How close', path.q < 6e6 ? `${distance(Math.max(0, path.q - SUN_R))} from its surface` : distance(path.q)],
      ['Speed there', `${num(Math.sqrt((PULL * (1 + path.e)) / path.q))} km a second`],
      us.ms < c.gone && !roughly(c, visit) && ['Closest to us', `${distance(us.km)}, ${dayOf(us.ms)}`],
      // For the great ones that take long, the stories have the better numbers: with what the planets do on the way out.
      years < (c.great ? 100 : 2e5) && ['One round takes', upper(texts.roundWords(years))],
      next && ['Back in', String(yearOf(next))],
      itsEnd(c, visit),
    ]),
  )}`;
}
/** Its other visits. */
function visitsOf({ comet: c, visit }, texts) {
  const others = c.visits.filter(v => Math.abs(v.tp - visit) > DAY).sort((a, b) => b.tp - a.tp);
  if (!others.length) return '';
  return `<h3>Its other visits</h3>${rows(others.map(v => [`comet:${esc(pageOf(c, v.tp))}`, String(yearOf(v.tp)), dayOf(v.tp).replace(/, \d+$/, ''), esc(texts.VISITS[c.key]?.[yearOf(v.tp)]?.[0] ?? '')]))}`;
}
/** Its best night from the visitor’s place, or from the nearest one that sees it better. */
function yourSky({ comet: c, visit }, texts) {
  if (!c.known || roughly(c, visit)) return '';
  const seen = fromHere(c, visit),
    { name } = state.place,
    past = visit < Date.now();
  if (!seen) return `<h3>From ${esc(name)}</h3>${soft('Working out when it could be seen best…')}`;
  const { best, stand, plain } = seen;
  if (!plain) return past && best ? '' : `<h3>From ${esc(name)}</h3>${soft(past ? 'It was never bright enough, or never far enough from the Sun, to be seen without a telescope.' : 'You will need a telescope for this one.')}`;
  const where = esc((stand ?? state.place).name),
    there = stand ? clockIn(stand.tz) : clock;
  return `<h3>From ${where}</h3>
    <p>${stand ? `From ${esc(name)} it ${past ? 'was' : 'will be'} hard to see. ` : ''}${past ? 'It was' : 'It should be'} at its best ${stand ? `over ${where} ` : ''}on ${there.full(best.ms)}, ${placeInSky(best)}. ${texts.brightWords(best.mag)}.</p>
    ${button(`${past ? 'See it' : 'See how it will look'} in the sky over ${where}`, `comet:${esc(pageOf(c, visit, true))}`, true)}`;
}
/** Where it is at the moment that the clock shows. */
function atThisMoment({ comet: c }, texts) {
  const { ms } = time;
  if (ms > c.gone) return '';
  const s = stateOf(c, ms),
    at = s.slice(0, 3),
    way = sub(at, earth(ms));
  return `<h3>At this moment</h3>${facts(
    escaped([
      ['From the Sun', distance(len(at))],
      ['From us', distance(len(way))],
      ['Speed', `${len(s.slice(3)).toFixed(1)} km a second`],
      ['In the sky', inStars(toSky(way))],
      c.known && ['How bright', texts.brightWords(magAt(c, ms))],
    ]),
  )}`;
}
/** The nights of shooting stars that it is behind. */
function itsDust(c, texts) {
  const showers = texts.DUST[c.key];
  return showers ? `<h3>Its dust, as shooting stars</h3>${rows(showers.map(key => [`shower:${key}`, SHOWERS[key].name, clock.short(nextPeak(key))]))}` : '';
}

function one(c, texts) {
  const { comet: it, visit, playing, wait, view, round } = c,
    name = texts.called(it),
    then = texts.VISITS[it.key]?.[yearOf(visit)]?.slice(1), // what there is to tell about this visit
    running = playing || wait > 0,
    over = time.ms >= c.to - 1000 && time.rate === 0;
  return [
    name,
    `${back()}<h2>${esc(name)}</h2>${it.name === name ? '' : soft(esc(it.name))}
    ${story(...texts.tell(it))}
    ${button(running ? 'Stop' : over ? 'Watch it again' : round ? (returns(it) ? 'Watch it go around' : 'Watch it leave') : 'Watch it go by', 'comets:play')}${button(view === 'near' ? 'See its whole path' : 'Fly along with it', 'comets:near', true)}${SHAPED.comets[it.key] ? button('See its core up close', `small:${SHAPED.comets[it.key]}`, true) : ''}
    ${then?.length ? `<h3>In ${yearOf(visit)}</h3>${story(...then)}` : ''}
    ${itsVisit(c, texts)}
    ${oldDates(visit)}
    ${yourSky(c, texts)}
    ${visitsOf(c, texts)}
    ${atThisMoment(c, texts)}
    ${itsDust(it, texts)}
    <h3>Why there are two tails</h3>${story(...texts.TAILS)}
    <p style="margin-top:15px">${it.gone < Date.now() ? '' : `${link(round ? 'Only its way past the Sun' : returns(it) ? 'All the way around the Sun' : 'Where it is by now', 'comets:round')}<br>`}More at <a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${encodeURIComponent(it.code)}" target="_blank" rel="noopener">NASA’s Jet Propulsion Laboratory</a></p>`,
  ];
}

/** As it stood, or will stand, over a place, on one of its nights. */
function overhead(c, texts) {
  const { comet: it, visit, nights, n, stand, playing } = c,
    name = texts.called(it),
    place = stand ?? state.place,
    past = visit < Date.now(),
    night = nights[n],
    at = stateOf(it, night.ms).slice(0, 3);
  return [
    name,
    `${back()}<h2>${esc(name)}</h2>${soft(`Over ${esc(place.name)}, ${clock.long(night.ms)}`)}
    <p>${past ? 'This is about how it stood in the sky' : 'This is about how it should stand in the sky'}, at the best moment of each night. ${stand ? `From ${esc(state.place.name)} it ${past ? 'was' : 'will be'} hard to see, so this is ${esc(stand.name)}.` : ''}</p>
    ${button(playing ? 'Stop' : n >= nights.length - 1 ? 'Watch it again' : 'Night after night', 'comets:play')}${button('See its path', `comet:${esc(pageOf(it, visit))}`, true)}
    <h3>On this night</h3>${facts(
      escaped([
        ['Best seen at', clock.time(night.ms)],
        ['Where', upper(placeInSky(night))],
        ['How bright', texts.brightWords(night.mag)],
        ['From us', distance(len(sub(at, earth(night.ms))))],
        ['From the Sun', distance(len(at))],
      ]),
    )}
    ${oldDates(visit)}
    <h3>How true this is</h3>
    <p>Where it stands, and which way its tails point, is as exact as can be. How bright it is comes from what ${past ? 'people wrote down at the time' : 'one would expect, and comets do as they like'}. The sky is a dark one, without the lights of a city.</p>`,
  ];
}

// --- One line for the picture ----------------------------------------------------------------------------------------------

export function sayComets(what) {
  const texts = known.about?.comets,
    c = state.comets;
  if (!files.data || !texts || !c || c.waiting) return '';
  if (c.view === 'home') {
    const night = c.nights[c.n];
    return `${upper(placeInSky(night))} at ${clock.time(night.ms)}.`;
  }
  if (c.comet) return texts.lineOf(c.comet, yearOf(c.visit), whenOn(c.comet, c.visit), c.visit < Date.now());
  const { star } = scene.comets;
  if (c.tour && star) return texts.lineOf(star, yearOf(visitOf(star)), whenOn(star, visitOf(star)), true);
  if (what === 'visitors') return 'Three times so far, something came from another star.';
  const n = scene.comets.inside(time.ms);
  return c.tour && c.playing ? `${upper(plural(n, 'comet'))} inside the path of Jupiter.` : `${upper(plural(n, 'comet'))} ${n === 1 ? 'is' : 'are'} inside the path of Jupiter${narrow() || !time.live ? '' : ' right now'}.`;
}
