// What the card and the big sentence say about an eclipse.
import { state } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { nextEclipse, nextEclipses, famousEclipses, goodCities, bestCity, sunFrom, shadowSpeed } from '../eclipse.js';
import * as places from '../../place.js';
import { esc, soft, story, button, back, rows, facts } from './parts.js';
import { num, plural, clockIn, placeInSky, upper } from '../../words.js';
import { clamp } from '../../math.js';

export const nameOfEclipse = e =>
  e.type === 'ring' ? 'Ring of fire' : `${e.type === 'total' ? 'Total' : 'Partial'} eclipse of the ${e.kind === 'sun' ? 'Sun' : 'Moon'}`;
export const nicknameOf = e => known.about?.eclipses.NICKNAMES[e.key];
/** The day of the eclipse, in the visitor's own time zone. */
export const dayOfEclipse = e => clock.date(e.peak);
export const whereEclipse = e => known.about?.eclipses.WHERE[e.key] ?? '';

/** "4 minutes 28 seconds", or short: "4 min 28 s" */
function exactly(s, short = false) {
  const [m, rest] = [Math.floor(Math.round(s) / 60), Math.round(s) % 60],
    write = (n, word) => (n ? (short ? `${n} ${word.slice(0, word === 'second' ? 1 : 3)}` : plural(n, word)) : '');
  return [write(m, 'minute'), write(rest, 'second')].filter(Boolean).join(' ');
}
/** Never "0%" while there is a bite, and never "100%" while there is some Sun. */
const percent = x => `${x >= 1 ? 100 : clamp(Math.round(x * 100), 1, 99)}%`;

/** What there is to see from the visitor's own place, in a few words. */
function atHome(e) {
  const { place } = state;
  if (e.kind === 'moon') {
    const up = [e.part[0], e.peak, e.part[1]].map(ms => places.moonSky(place, ms).el > 0);
    if (up.every(Boolean)) return 'Visible throughout';
    if (!up.some(Boolean)) return 'Not visible';
    return up[0] ? 'Until the Moon sets' : 'From moonrise on';
  }
  const seen = e.from(place);
  if (!seen) return 'Not visible';
  if (seen.whole && seen.up) return `${seen.whole.ring ? 'A ring' : 'Dark'} for ${exactly(seen.whole.seconds)}`;
  if (!seen.up) return seen.sets ? 'Only the start, at sunset' : 'Only the end, at sunrise';
  return `${percent(seen.covered)} covered, at ${clock.time(seen.best)}`;
}

/** The cities worth standing in, in the order that the shadow gets there. */
function cityList(e, title, here) {
  const list = goodCities(e, 7).filter(({ row }) => row[0] !== here);
  if (!list.length) return '';
  return `<h3>${title}</h3>${rows(
    list.map(({ row, seen }) => [
      `under:${state.data.places.indexOf(row)}`,
      esc(row[0]),
      exactly(seen.whole.seconds, true),
      `${esc(row[2])}, at ${clockIn(row[5]).time(seen.best)} there`,
    ]),
  )}`;
}
const safety = e =>
  soft(
    e.type === 'total'
      ? 'Out in the real world, wear eclipse glasses to look at the Sun. Only while all of it is covered can you do without.'
      : 'Out in the real world, never look at the Sun without eclipse glasses, however little of it is left.',
  );

function fromSpace(e) {
  const { KINDS, STORIES } = known.about?.eclipses ?? {},
    title = nameOfEclipse(e),
    city = bestCity(e),
    home = esc(state.place.name),
    [part, whole] = [e.part, e.kind === 'moon' && e.whole].map(p => p && `${clock.time(p[0])} to ${clock.time(p[1])}`),
    seen = e.kind === 'sun' && e.from(state.place),
    deep = e.type !== 'partial';
  return [
    title,
    `${back()}<h2>${title}</h2>${story(STORIES?.[e.key], KINDS?.[`${e.kind} ${e.type}`])}
    ${facts([
      ['When', clock.full(e.peak)],
      e.kind === 'sun' && deep && [e.type === 'ring' ? 'Longest ring' : 'Longest darkness', exactly(e.seconds, true)],
      e.kind === 'sun' && deep && ['Width of the shadow', `${num(e.track().wide())} km`],
      part && ['In Earth’s shadow', part],
      whole && ['All red', whole],
      [`From ${home}`, atHome(e)],
    ])}
    ${city ? button(`Stand under it in ${esc(city.row[0])}`, `under:${state.data.places.indexOf(city.row)}`) : e.kind === 'sun' && deep ? button('Stand in the middle of its path', 'underdeep') : ''}${
      seen ? button(`See it from ${home}`, 'underhome', !!city || deep) : ''
    }${button('Play it again', 'eclipseagain', e.kind === 'sun' && (deep || !!seen))}
    ${cityList(e, 'In its path')}${e.kind === 'sun' ? safety(e) : ''}
    ${eclipseList(e)}`,
  ];
}
function fromGround(e, { stand, seen }) {
  const { whole } = seen,
    { name, tz } = stand,
    { az, el } = sunFrom(stand, seen.best),
    title = `${whole?.ring ? 'Ring of fire' : whole ? 'Total eclipse' : 'Eclipse'} over ${esc(name)}`,
    away = tz !== state.place.tz;
  return [
    title,
    `<button class="back" data-do="watcheclipse">From space</button><h2>${title}</h2>
    ${story(
      whole
        ? whole.ring
          ? 'The Moon moves in front of the Sun, a little too small to cover it. For a few minutes only a ring is left, and the light turns strangely pale.'
          : 'The Moon takes over an hour to cover the Sun, and most of that time little seems to change. In the last minute darkness comes rushing in, the brightest stars and planets come out, and there is a sunset glow all around the horizon.'
        : `Here the Moon covers ${percent(seen.covered)} of the Sun at most.`,
    )}
    ${facts([
      ['It begins', clock.time(seen.start)],
      whole ? [whole.ring ? 'The ring' : 'Darkness', `${clock.time(whole.start)}, for ${exactly(whole.seconds, true)}`] : ['Greatest', clock.time(seen.best)],
      ['It ends', clock.time(seen.end)],
      ['Look', upper(placeInSky({ az, el: Math.max(el, 0) }))],
      away && [`In ${esc(state.place.name)}`, clockIn(state.place.tz).full(seen.best)],
    ])}
    ${away ? soft(`Unless it says otherwise, times are those of ${esc(name)}.`) : ''}
    ${button('Play it again', 'eclipseagain')}
    ${cityList(e, 'Stand somewhere else', name)}${safety(e)}`,
  ];
}
export function eclipse({ eclipse: e }) {
  return state.eclipse?.stand ? fromGround(e, state.eclipse) : fromSpace(e);
}

const line = e => [`eclipse:${e.key}`, nicknameOf(e) ?? nameOfEclipse(e), dayOfEclipse(e), whereEclipse(e)];
/** The others, under the one that is open. */
function eclipseList(except) {
  const [next, famous] = [nextEclipses(), famousEclipses()].map(list => list.filter(e => e.key !== except.key));
  return `<h3>Eclipses to come</h3>${rows(next.slice(0, 5).map(line))}${famous.length ? `<h3>Famous eclipses</h3>${rows(famous.map(line))}` : ''}`;
}
/** The next one, for the list of what is coming up, if it comes before this moment. */
export function eclipseAhead(until) {
  const next = nextEclipse();
  if (next.peak > until) return null;
  const [what, title, day, where] = line(next),
    here = atHome(next);
  return { at: next.peak, row: [what, title, day, `${where ? `${where}. ` : ''}From ${esc(state.place.name)}: ${here[0].toLowerCase()}${here.slice(1)}.`] };
}

/** The big sentence. */
export function sayEclipse({ e, stand, seen }) {
  const { ms } = time;
  if (e.kind === 'moon') {
    const [from, to] = e.part;
    if (ms < from) return 'The full Moon nears Earth’s shadow.';
    if (ms > to) return 'The Moon is back in sunlight.';
    if (!e.whole || ms < e.whole[0]) return 'Earth’s shadow moves over the Moon.';
    return ms > e.whole[1] ? 'The sunlight comes back.' : 'All the sunsets on Earth light up the Moon.';
  }
  if (!stand) {
    const track = e.track();
    if (!track) return 'The Moon’s full shadow just misses Earth.';
    if (ms <= track.start) return 'The Moon’s shadow is about to touch Earth.';
    if (ms >= track.end) return 'The shadow is gone again.';
    const speed = shadowSpeed(e, ms);
    return speed < 2e4 ? `The shadow moves at ${num(Math.round(speed / 100) * 100)} km an hour.` : 'The Moon’s shadow races over the edge of Earth.';
  }
  const { whole } = seen;
  if (ms <= seen.start) return 'The Moon is about to touch the Sun.';
  if (ms >= seen.end) return 'The Moon has moved on.';
  if (whole && ms > whole.start && ms < whole.end) return whole.ring ? `A ring of fire over ${stand.name}.` : `Darkness over ${stand.name}.`;
  return `${percent(seen.coveredAt(ms))} of the Sun is covered.`;
}
