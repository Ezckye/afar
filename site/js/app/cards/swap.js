// What the card, the big sentence and the bar over the foot of the picture say about another world in place of the Moon.
import { state, scene } from '../state.js';
import { time, clock, HOUR, MIN } from '../time.js';
import { known } from '../know.js';
import { KEYS, momentsOf, upNow } from '../swap.js';
import { RINGS, likeOf, lightOf, monthOf, moonsWide, shadowOn, sizeOf, tidesOf, wideAt, withRings } from '../../swap.js';
import { BODIES } from '../../astro.js';
import { DEG } from '../../math.js';
import { num, plural, upper } from '../../words.js';
import { button, doors, esc, facts, rows, soft, story, toExplore } from './parts.js';
import { streetDoor } from './street.js';

/** What it is called in a sentence, and on a button. */
const NAMES = { moon: 'the Moon', earth: 'a second Earth', hole: 'a black hole' };
const nameOf = key => NAMES[key] ?? BODIES[key].name;
const SHORT = { moon: 'Moon', earth: 'Earth', hole: 'Black hole' };
const shortOf = key => SHORT[key] ?? BODIES[key].name;
export const titleOf = key => (key === 'moon' ? 'The Moon as it is' : `${upper(nameOf(key))} in place of the Moon`);

/** Two digits are enough for all of this. */
const about = n => (n < 9.95 ? `${+n.toPrecision(2)}` : num(+n.toPrecision(2)));
/** "2 hours", "4 minutes" */
const lasts = ms => (ms < 0.9 * HOUR ? plural(Math.max(1, Math.round(ms / MIN)), 'minute') : ms < 1.2 * HOUR ? 'an hour' : `${Math.round((ms / HOUR) * (ms < 3 * HOUR ? 2 : 1)) / (ms < 3 * HOUR ? 2 : 1)} hours`);
const degrees = d => `${d < 10 ? +d.toPrecision(2) : Math.round(d)}°`;

function inNumbers(key) {
  const moons = moonsWide(key),
    light = lightOf(key),
    tides = tidesOf(key),
    month = monthOf(key),
    rings = key === 'saturn' && degrees(2 * Math.asin((sizeOf(key) * RINGS) / 384400) * DEG);
  if (key === 'hole') return facts([['Width', '0.2 millimeters'], ['Light', 'None'], ['Tides', 'As they are'], ['A month', 'As long as it is']]);
  return facts([
    ['Width in the sky', `${degrees(wideAt(sizeOf(key)))}${key === 'moon' ? '' : `, ${moons < 0.95 ? `${about(moons)} of the Moon` : moons < 1.1 ? 'like the Moon' : `or ${about(moons)} Moons side by side`}`}${rings ? `. With its rings, ${rings}` : ''}`],
    ['Light when it is full', key === 'moon' ? 'A quarter of a lux' : `${about(light * (rings ? withRings(0.35) : 1))} times the full Moon’s`],
    key !== 'moon' && ['What that is like', likeOf((light * (rings ? withRings(0.35) : 1)) / 4)],
    ['Tides', key === 'moon' ? 'Those we know' : `${about(tides)} ${tides < 1 ? 'of what they are' : 'times as strong'}`],
    [key === 'moon' ? 'Once around us' : 'A month would last', `${about(month)} days`],
  ].filter(Boolean));
}
/** When to look, as buttons. */
function moments(key) {
  const { rise, full, sun, night } = momentsOf(key),
    now = night !== null && night <= Date.now() + MIN,
    whole = rise && rise.all - rise.edge,
    day = ms => (ms - Date.now() < 20 * HOUR ? clock.time(ms) : clock.short(ms));
  return rows(
    [
      night !== null && [`swap:${key}`, now ? 'Right now' : 'The next dark sky', now ? '' : day(night), now ? 'Where the Moon is at this moment.' : `The Moon is up and the Sun is down, ${clock.soon(night)}.`],
      rise && [`swap:${key}/rise`, 'Coming up', day(rise.edge), `It takes ${lasts(whole)} to climb over the horizon.`],
      key !== 'hole' && [`swap:${key}/full`, 'When it is full', day(full), shadowOn(key, full) ? 'The dark dot on it is the shadow of the Earth.' : 'Rising as the Sun goes down.'],
      sun && [`swap:${key}/sun`, 'In front of the Sun', day(sun.ms), sun.ends ? `The Sun comes back after ${lasts(sun.to - sun.from)}.` : `It takes the Sun away for ${lasts(sun.to - sun.from)}.`],
      [`swap:${key}/outside`, 'From outside', '', 'Both at their true size, and as far apart as they would be.'],
    ].filter(Boolean),
  );
}
/** All of them as small pictures to press. `way` is how they are watched. */
const picks = (chosen, way) =>
  `<div class="picks" role="group" aria-label="In place of the Moon">${KEYS.map((key, i) => `<button data-do="swap:${key}${way}" aria-pressed="${key === chosen}"><i style="--n:${i}"></i>${shortOf(key)}</button>`).join('')}</div>`;
const wayOn = how => (['rise', 'full', 'outside'].includes(how) ? `/${how}` : '');

export function swap() {
  const { key, how, play, beside } = state.swap,
    { WORLDS, HOW, SOURCES } = known.about?.swap ?? {},
    name = esc(state.place.name),
    title = titleOf(key),
    when = how === 'outside' ? 'Seen from the side of the Sun.' : `Over ${name}, ${time.live ? 'right now' : clock.soon(time.ms)}.`,
    phone = matchMedia('(pointer: coarse)').matches && how !== 'outside' && (state.holding || upNow());
  return [
    title,
    `${toExplore}<h2>${title}</h2>${soft(when)}${story(...(WORLDS?.[key].text ?? []), key === 'earth' && scene.today() && 'Its clouds are from the latest satellite photos.')}
    ${play && !play.over ? button(play.paused ? 'Go on' : 'Pause', 'swaps:pause') : button('One after the other', 'swap:all')}
    ${key !== 'moon' && !['outside', 'sun'].includes(how) ? button(beside ? 'Hide the small Moon' : 'Show the Moon next to it', 'swaps:beside', true) : ''}
    ${phone ? button(state.holding ? 'Stop following the phone' : 'Hold your phone up to it', 'swaps:hold', true) : ''}${how === 'outside' ? '' : streetDoor(how === 'sun')}
    ${inNumbers(key)}
    <h3>When to look</h3>${moments(key)}
    ${state.surprise && !state.surprise.aside ? `<h3>Another one</h3>${picks(key, wayOn(how))}` : ''}
    ${HOW ? `<h3>How true this is</h3>${story(...HOW)}${doors(SOURCES)}` : ''}`,
  ];
}

/** The sentence on the picture. */
export function saySwap() {
  const { key, how } = state.swap,
    { instead } = scene.worlds,
    { name } = state.place,
    who = upper(nameOf(key));
  if (how === 'outside') return key === 'moon' ? 'The Earth and the Moon, at their true size and distance.' : `The Earth and ${nameOf(key)}, as far apart as we and the Moon.`;
  if (instead?.was === 'moon' && key !== 'moon' && how === 'night') return `This is the Moon over ${name}.`;
  const { rise, sun } = momentsOf(key);
  if (how === 'rise' && rise && time.ms < rise.all) return `${who} comes up over ${name}. It takes ${lasts(rise.all - rise.edge)}.`;
  if (how === 'sun' && sun) {
    const gone = lasts(sun.to - sun.from);
    if (time.ms < sun.ms) return sun.ends ? `The Sun has been gone for ${gone}.` : `${who} slides in front of the Sun.`;
    return sun.ends ? `After ${gone}, the Sun comes back.` : `Night in the middle of the day. It lasts ${gone}.`;
  }
  if (how === 'full' && shadowOn(key, time.ms)) return `Full ${shortOf(key)}. The dark dot is the shadow of the Earth.`;
  return known.about?.swap.WORLDS[key].line ?? `${titleOf(key)}.`;
}

/** The bar over the foot of the picture. */
export const swapBar = () => ['swap', picks(state.swap.key, wayOn(state.swap.how))];
