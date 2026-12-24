// What the card and the big sentence say about where in space a birthday was.
import { state, scene } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { ageAt, arrived, farNow, flownSince, namedDay, OPENED, startsAt, stayed, wayWord } from '../wake.js';
import { constellationAt } from '../webb.js';
import { AGAINST, backAgain, earthThen, farFrom } from '../../wake.js';
import { AU, C, earth } from '../../astro.js';
import { YEAR } from '../../born.js';
import { len, sub, toSky } from '../../math.js';
import { clockIn, distance, lasting, num } from '../../words.js';
import { back, button, doors, facts, story } from './parts.js';

const UTC = clockIn('UTC'),
  /** "March 14, 1999", whatever time it is there now. */
  dated = ({ day }) => UTC.long(Date.parse(`${day}T12:00Z`));
export const titleOf = ({ own }) => (own ? 'Where you were born, in space' : 'Where that was, in space');

/** The sentence on the picture, and a smaller one below it. */
export function sayWay() {
  const { born } = state,
    { way, own, ms } = born,
    { FRAMES } = known.about?.wake ?? {};
  if (way.at === null) return [`You have flown ${num(flownSince(OPENED))} km since you opened this page.`, FRAMES?.[way.against].line ?? ''];
  if (arrived()) {
    const next = way.against === 'sun' ? `The Earth will be back here on ${clock.long(backAgain(ms, time.ms).next)}.` : `The Earth stayed for ${Math.round(stayed(ms))} seconds, and never came back.`;
    if (own) return ['You were born here.', next];
    return namedDay(born) ? ['This is where it happened.', `${namedDay(born)}, ${dated(born)}. ${next}`] : [`The Earth was here on ${dated(born)}.`, next];
  }
  const { line } = FRAMES?.[way.against] ?? { line: '' };
  if (way.against === 'sun') return [`The Earth was here in ${clock.month(way.at)}.`, line];
  const year = new Date(way.at).getUTCFullYear(),
    what = !way.film && known.about?.light.thatYear(year), // in flight, nobody could read that
    age = ageAt(born, way.at);
  if (!own) return [`In ${year}, the Earth was here.`, what ? `The year ${what}.` : line];
  return [age ? `You were ${age} here.` : 'You were not even one here.', what ? `In ${year}, the year ${what}.` : line];
}

/** Which stars it is in front of, as seen from here. */
const toward = born => constellationAt(toSky(sub(earthThen(startsAt(), time.ms, AGAINST[born.way.against]), earth(time.ms)))).latin;
/** Where it is, and that it is empty. */
function whereabouts(born) {
  const { way, own, ms, day } = born,
    far = distance(farNow(startsAt())),
    who = own ? `On the day you were born, ${dated({ day })}, the Earth` : `On ${dated({ day })}, the Earth`;
  if (way.against === 'sun') {
    const { times, next } = backAgain(ms, time.ms);
    return `${who} was at a place that is ${far} from here. ${times ? `It has been back there ${times === 1 ? 'once' : `${num(times)} times`} since. ` : ''}The next time is on ${clock.long(next)}.`;
  }
  return `${who} was at a place that is ${far} from here by now, in front of the stars of ${toward(born)}. It stayed for ${Math.round(stayed(ms))} seconds, moved on, and never came back. The place is empty now.`;
}
/** How far that is next to something that was built to go far. */
function besideVoyager(born) {
  const craft = scene.signals.fleet?.byKey.get('voyager1'),
    km = craft && scene.signals.distance(craft, time.ms),
    times = km && farNow(startsAt()) / km,
    years = Math.floor((time.ms - Date.parse('1977-09-05T13:00Z')) / YEAR);
  if (born.way.against === 'sun' || !(times > 1.5)) return '';
  return `Voyager 1 has come farther than anything else that people have built: ${distance(km)}, in ${years} years. ${born.own ? 'You are' : 'That place is'} ${times < 10 ? times.toFixed(1).replace('.0', '') : num(times)} times as far away${born.own ? ' from where you began, and all you had to do was stay on the Earth' : ''}.`;
}
function numbers(born) {
  const { way } = born,
    far = farNow(startsAt()),
    speed = flownSince(time.ms - 1000),
    sunny = way.against === 'sun';
  return facts([
    ['Distance', distance(far)],
    [!sunny && 'Compared with the Sun', !sunny && far > 2 * AU && `${num(far / AU)} times as far`],
    ['Light needs', lasting(far / C)],
    ['We fly at', `${num(speed)} km a second`],
    [!sunny && 'Farther every year by', !sunny && distance((len(AGAINST[way.against]) * YEAR) / 1000)],
  ]);
}

export function way() {
  const { born } = state,
    { way, own, ms } = born,
    { FRAMES, WHY, DRAWN, SOURCES } = known.about?.wake ?? {},
    title = titleOf(born);
  if (!FRAMES) return [title, `${back()}<h2>${title}</h2>`];
  return [
    title,
    `${back('The light of that day')}<h2>${title}</h2>
    ${story(whereabouts(born))}
    ${button(wayWord(), 'born:way:fly')}
    <h3>What stands still?</h3>${story(WHY)}
    <div class="either" role="group" aria-label="What to measure against">${Object.entries(FRAMES)
      .map(([key, { name }]) => `<button data-do="born:way:against:${key}" aria-pressed="${key === way.against}">${name}</button>`)
      .join('')}</div>
    ${story(...FRAMES[way.against].text)}
    ${numbers(born)}
    ${story(besideVoyager(born))}
    <h3>How true this is</h3>
    ${story(DRAWN, `${own ? 'We don’t know at what hour you were born, so this' : 'This'} is where the Earth was at noon. Half a day makes a difference of ${distance(farFrom(ms + 432e5, ms, AGAINST[way.against]))}.`)}
    ${doors(SOURCES)}`,
  ];
}
