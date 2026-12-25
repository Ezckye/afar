// What the card, the big sentence and the bar over the foot of the picture say about another star in place of the Sun.
import { state, scene } from '../state.js';
import { time, clock, HOUR, MIN } from '../time.js';
import { known } from '../know.js';
import { momentsOf, moves, wayOf } from '../suns.js';
import { DAYLIGHT, KEYS, SUNS, farOf, halfOf, likeOf, lightOf, skyOf, swallows, warmthOf, yearOf } from '../../suns.js';
import { DEG } from '../../math.js';
import { num, plural, upper } from '../../words.js';
import { button, doors, esc, facts, rows, soft, story, toExplore } from './parts.js';
import { streetDoor } from './street.js';

const PLAIN = { sun: 'Sun', hole: 'Black hole', old: 'Old Sun', dwarf: 'Sirius B', trappist: 'TRAPPIST-1', eridani: 'Epsilon Eridani', alpha: 'Alpha Centauri', proxima: 'Proxima Centauri' };
/** Until its texts are here. */
const about = key => known.about?.suns?.STARS[key] ?? { name: PLAIN[key] ?? upper(key), short: PLAIN[key] ?? upper(key), text: [] };
export const nameOf = key => about(key).name;
export const titleOf = (key, warm) =>
  key === 'sun' ? 'The Sun as it is' : key === 'old' ? `The Sun in 7.7 billion years${warm ? ', from farther out' : ''}` : warm || swallows(key) ? `${upper(nameOf(key))}, ${farOf(key, true) < 1 ? 'close enough to keep us warm' : 'far enough away to live'}` : `${upper(nameOf(key))} in place of the Sun`;

/** Two digits are enough for all of this, and with large numbers the word for them. */
const two = n => (n < 9.95 ? `${+n.toPrecision(2)}` : n < 1e6 ? num(+n.toPrecision(2)) : `${+(n / 1e6).toPrecision(2)} million`);
const degrees = d => `${d < 10 ? +d.toPrecision(2) : Math.round(d)}°`;
const celsius = t => `${num(Math.abs(t) < 100 ? Math.round(t) : +t.toPrecision(2)).replace('-', '−')}\u00a0°C`;
/** "2 hours", "4 minutes" */
const lasts = ms => (ms < 0.75 * MIN ? 'only a moment' : ms < 0.9 * HOUR ? plural(Math.max(1, Math.round(ms / MIN)), 'minute') : ms < 1.2 * HOUR ? 'an hour' : `${Math.round((ms / HOUR) * (ms < 3 * HOUR ? 2 : 1)) / (ms < 3 * HOUR ? 2 : 1)} hours`);
const luxOf = (key, warm) => {
  const light = lightOf(key, warm);
  return light * DAYLIGHT < 150000 ? `${two(light * DAYLIGHT)} lux` : `${two(light)} times daylight`;
};

function inNumbers(key, warm) {
  if (key === 'hole') return facts([['Width', '6 kilometers'], ['Light', 'None'], ['Warmth', 'None'], ['A year', '365 days, as ever']]);
  const wide = 2 * halfOf(key, warm) * DEG,
    suns = wide / (2 * halfOf('sun') * DEG),
    far = farOf(key, warm),
    days = yearOf(key, warm),
    light = lightOf(key, warm);
  return facts([
    warm && ['How far away', far < 1 ? `${two(far * 100)}% of the way to the Sun` : `${two(far)} times as far as the Sun`],
    ['Width in the sky', key === 'sun' ? `${degrees(wide)}, like the Moon` : suns < 0.12 ? `A point. The Sun is ${two(1 / suns)} times as wide` : `${degrees(wide)}, ${suns < 0.95 ? `${two(suns)} of the Sun` : suns < 1.1 ? 'like the Sun' : suns < 1.95 ? `${two(suns)} times the Sun` : `or ${two(suns)} Suns side by side`}`],
    ['Light at noon', key === 'sun' ? '100,000 lux' : luxOf(key, warm)],
    ['What that is like', likeOf(light)],
    ['Warmth, on average', `${celsius(warmthOf(key, warm))}${key === 'sun' || warm ? '' : ' instead of 15\u00a0°C'}`],
    ['A year', key === 'sun' ? '365 days' : days < 3 * 365.25 ? `${days < 20 ? two(days) : num(days)} days` : `${two(days / 365.25)} of ours`],
  ]);
}
/** When to look, as buttons. */
function moments(key, warm) {
  const { day, rise, noon, night } = momentsOf(key, warm),
    now = day <= Date.now() + MIN,
    at = way => `suns:${wayOf(key, warm, way)}`,
    when = ms => (ms - Date.now() < 20 * HOUR ? clock.time(ms) : clock.short(ms));
  return rows(
    [
      [at(), now ? 'Right now' : key === 'hole' ? 'Where the Sun would be' : 'The next day', now ? '' : when(day), now ? 'Where the Sun is at this moment.' : `${upper(clock.soon(day))}.`],
      rise && [at('rise'), 'Coming up', when(rise.edge), `It takes ${lasts(rise.all - rise.edge)}.`],
      [at('noon'), 'At noon', when(noon), key === 'hole' ? 'And the stars are out.' : 'As high as it gets.'],
      key !== 'hole' && [at('whole'), 'A whole day', '', 'From one night to the next, in a minute.'],
      night && key !== 'hole' && [at('night'), key === 'alpha' ? 'The night with the other sun' : 'The night, with a bright Moon', when(night), key === 'alpha' ? 'One is down, and the other one is up.' : 'All the light it has is from that star.'],
    ].filter(Boolean),
  );
}
const color = rgb => `rgb(${rgb.map(v => Math.round(255 * Math.min(1, Math.max(0, v)))).join(' ')})`;
/** The sky from high up down to the horizon. */
const skyTint = (key, used) => {
  const { hues } = key === 'hole' ? { hues: [[0.01, 0.014, 0.026], [0.06, 0.07, 0.094]] } : skyOf(SUNS[key], used);
  return `linear-gradient(${color(hues[0])}, ${color(hues[1])})`;
};
/** All of them as small pictures to press: the sky under each, and how large it stands there. `way` is how they are watched. */
const picks = (chosen, way, warm) =>
  `<div class="picks skies" role="group" aria-label="In place of the Sun">${KEYS.map(key => {
    const half = halfOf(key, warm) * DEG,
      size = key === 'hole' ? 0 : Math.max(3, 4 + 36 * (Math.min(half, 44) / 44) ** 0.62),
      { hue } = key === 'hole' ? { hue: [0, 0, 0] } : skyOf(SUNS[key], 0.3);
    return `<button data-do="suns:${wayOf(key, warm, way)}" aria-pressed="${key === chosen}"><i style="background:${skyTint(key, 0.35)}"><u style="width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;background:${color(hue)}"></u></i>${about(key).short}</button>`;
  }).join('')}</div>`;
const wayOn = how => (['rise', 'noon', 'whole', 'night'].includes(how) ? how : undefined);
/** Two things to choose from. Each: what it does, its name, whether it is chosen, and the sky it leads to. */
const either = (label, list) =>
  `<div class="either skies" role="group" aria-label="${label}">${list.map(([what, name, on, tint]) => `<button data-do="${what}" aria-pressed="${on}">${tint ? `<i style="background:${tint}"></i>` : ''}${name}</button>`).join('')}</div>`;

export function suns() {
  const { key, warm, how, play, fresh } = state.suns,
    { HOW, SOURCES, EYES } = known.about?.suns ?? {},
    its = about(key),
    name = esc(state.place.name),
    title = titleOf(key, warm),
    when = `Over ${name}, ${time.live ? 'right now' : clock.soon(time.ms)}.`,
    more = its.star ? `star/${its.star}` : its.exo ? `planets/${its.exo}` : its.world ? `world/${its.world}` : null;
  return [
    title,
    `${toExplore}<h2>${title}</h2>${soft(when)}${story(...its.text, ...[(warm ? its.there : its.here) ?? []].flat())}
    ${play && !play.over ? button(play.paused ? 'Go on' : 'Pause', 'sunlit:pause') : button('One after the other', 'suns:all')}
    ${more ? button(its.star ? 'The star itself' : its.exo ? 'Its planets' : 'The Sun today', `open:${more}`, true) : ''}${key === 'hole' ? '' : streetDoor(true)}
    ${!moves(key) ? '' : `<h3>Where should it stand?</h3>${either('Where it stands', [[`suns:${wayOf(key, false, wayOn(how))}`, 'Where the Sun is', !warm], [`suns:${wayOf(key, true, wayOn(how))}`, farOf(key, true) < 1 ? 'Closer, and warm' : 'Farther, and livable', warm]])}`}
    ${inNumbers(key, warm)}
    ${key === 'hole' || key === 'sun' ? '' : `<h3>What your eyes do</h3>${EYES ? story(EYES) : ''}${either('Eyes', [['sunlit:eyes:first', 'At first glance', fresh, skyTint(key, 0)], ['sunlit:eyes:used', 'After a while', !fresh, skyTint(key, 1)]])}`}
    <h3>When to look</h3>${moments(key, warm)}
    ${state.surprise && !state.surprise.aside ? `<h3>Another one</h3>${picks(key, wayOn(how), warm)}` : ''}
    ${HOW ? `<h3>How true this is</h3>${story(...HOW)}${doors([its.from, ...SOURCES].filter(Boolean))}` : ''}`,
  ];
}

/** The sentence on the picture. */
export function saySuns() {
  const { key, warm, how, film } = state.suns,
    { star } = scene.stars,
    { name } = state.place,
    its = about(key),
    who = upper(its.name);
  if (star?.was?.key === 'sun' && key !== 'sun') return `This is the Sun over ${name}.`;
  const { rise, night } = momentsOf(key, warm);
  if (how === 'rise' && rise && (film || time.ms < rise.all + 20 * MIN)) return `${who} comes up over ${name}. It takes ${lasts(rise.all - rise.edge)}.`;
  if (how === 'whole' && film) return `A whole day under ${its.name}.`;
  if (how === 'night' && night) return key === 'alpha' ? 'Night under Alpha Centauri. The other sun is up.' : `A night under ${its.name}, with a bright Moon.`;
  if (!its.line) return `${titleOf(key, warm)}.`;
  if ((star?.used ?? 1) <= 0.35 && its.first && !warm) return its.first;
  if (warm && !swallows(key)) return [`${who}, ${farOf(key, warm) < 1 ? 'as close as it takes to be warm' : 'far enough away to live'}.`, `${luxOf(key, warm)}: ${likeOf(lightOf(key, warm)).replace(/^./, c => c.toLowerCase())}.`];
  return its.line;
}

/** The bar over the foot of the picture. */
export const sunsBar = () => ['swap', picks(state.suns.key, wayOn(state.suns.how), state.suns.warm)];
