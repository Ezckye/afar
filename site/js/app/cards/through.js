// What the card, the big sentence and the bar over the foot of the picture say about what goes through us.
import { state, scene } from '../state.js';
import { time, clock, HOUR } from '../time.js';
import { known } from '../know.js';
import { PAGES, isMidnight } from '../through.js';
import { CAUGHT, DARK_SPEED, INSIDE, OWN, SHELLS, darkIn, deepestNight, earthOn, fromSun, outlineOf, rainOn, toNext, wayThrough } from '../../through.js';
import { standsAt as sunAt } from '../../suns.js';
import { RAD } from '../../math.js';
import { num, plural } from '../../words.js';
import { button, doors, esc, facts, rows, soft, story, toExplore } from './parts.js';

/** Until its texts are here. */
const PLAIN = { all: 'All at once', sun: 'The Sun', rays: 'Cosmic rays', satellites: 'Satellites', earth: 'The Earth', bang: 'The Big Bang', dark: 'Dark matter', you: 'You' };
const about = key => known.about?.through?.KINDS[key] ?? { name: PLAIN[key], title: 'What goes through you right now', line: '', text: [], how: [], from: [] };
/** The color that each has in the picture, for the dot next to its number. */
const TINTS = { sun: '#ffb84d', rays: '#b9dcff', satellites: '#73ffc2', earth: '#ff7247', bang: '#c9b5ff', dark: '#8498c4', you: '#ffe6b8' };
/** "91 trillion", "23 million", "7,300", "65" */
export function large(n) {
  const x = +n.toPrecision(2),
    [much, word] = x >= 1e18 ? [x / 1e18, ' quintillion'] : x >= 1e15 ? [x / 1e15, ' quadrillion'] : x >= 1e12 ? [x / 1e12, ' trillion'] : x >= 1e9 ? [x / 1e9, ' billion'] : x >= 1e6 ? [x / 1e6, ' million'] : [x, ''];
  return `${much < 9.95 && word ? +much.toFixed(1) : num(much)}${word}`;
}
/** How the Sun stands, and how many of each kind there are for that person in a second. */
function now() {
  const w = state.through,
    sun = sunAt(w.place, time.ms),
    own = OWN.potassium + OWN.carbon,
    each = { sun: fromSun(time.ms) * outlineOf(w.pose, sun.el), rays: rainOn(w.pose), earth: earthOn(w.pose), you: own };
  return { ...w, sun, way: wayThrough(sun.el), each, midnight: isMidnight(w) };
}

// --- The bar -----------------------------------------------------------------------------------------------------------------------------
const lyingDown = w => [w.pose === 'stands' ? 'Lie down' : 'Stand up', 'through:do:pose'];
/** What there is to do on each page: the main thing first, with a shorter name for the bar. Where there is nothing, the button there leads on to the next page. */
const MORE = {
  all: w => [[w.next ? 'Stop' : 'One after the other', 'through:do:each']],
  sun: w => [w.film ? null : w.midnight ? ['Back to now', 'through:do:now'] : ['Follow it to midnight', 'through:do:midnight', 'To midnight'], lyingDown(w)],
  rays: w => [[w.listens ? 'Silence' : 'Listen to them', 'through:do:listen'], lyingDown(w)],
  earth: w => [lyingDown(w)],
};
const todo = w => (w.next && w.key !== 'all' ? [['Stop', 'through:do:each']] : (MORE[w.key]?.(w) ?? []).filter(Boolean));
const next = ({ key }) => PAGES[(PAGES.indexOf(key) + 1) % PAGES.length];
/** What stands over each name, short enough for a button. */
const short = (key, w) => ({ all: 'Now', satellites: w.above ?? '…', bang: large(INSIDE), dark: '?' })[key] ?? large(w.each[key]);
export function throughBar() {
  const w = now(),
    own = todo(w),
    list = own.length ? own : [[`Next: ${about(next(w)).name}`, `through:${next(w)}`]];
  return [
    'echo',
    `<div class="speak">${list.map(([text, what, less = text]) => `<button data-do="${what}">${less}</button>`).join('')}</div>
    <div class="picks calls tints" role="group" aria-label="What goes through you">${PAGES.map(key => `<button data-do="through:${key}" aria-pressed="${key === w.key}"${TINTS[key] ? ` style="--tint:${TINTS[key]}"` : ''}><b>${short(key, w)}</b>${about(key).name}</button>`).join('')}</div>`,
  ];
}

// --- The sentence ------------------------------------------------------------------------------------------------------------------------
const degrees = n => plural(Math.round(n), 'degree'),
  kilometers = km => `${num(km)} km`;
/** What the Sun's neutrinos have come through: rock, and also iron when they come from deep down. */
const passed = ({ long, outer }) => `${num(Math.round(long / 10) * 10)} km of ${outer ? 'rock and iron' : 'rock'}`;
function saySun({ sun: { el }, way, film, each, pose, place }) {
  const many = `${large(each.sun)} neutrinos a second`,
    sinks = el > 0 && sunAt(place, time.ms + 3e5).el < el;
  if (el > 0) return film ? [`The Sun goes ${sinks ? 'down' : 'up'}.`, `${sinks ? `Still ${degrees(el)} to go. ` : ''}${many} come from above.`] : ['The Sun shines through you.', `${many}. No roof stops them, and neither will the Earth tonight.`];
  if (!way || el > -1) return ['The Sun shines through you.', many];
  const deep = way.inner ? 'the solid core' : way.outer ? 'the liquid core' : 'the ground';
  if (film) return [`The Sun shines through ${deep}.`, `It stands ${degrees(-el)} below the horizon, behind ${passed(way)}.`];
  return [el < -50 ? (pose === 'lies' ? 'The Sun shines up through your back.' : 'The Sun shines up through your feet.') : `The Sun shines through ${deep}.`, `${many}, after ${passed(way)}.`];
}
const SAY = {
  all: () => ['All of this goes through you right now.', 'And you feel none of it.'],
  sun: saySun,
  rays: w => [`${num(w.each.rays)} muons a second go through you.`, `Each line is one of them. ${num(scene.through.counted - w.since.rays)} since you came.`],
  satellites: w => (w.above === undefined ? '' : [`Up to ${plural(w.above, 'satellite')} call you at once.`, 'Every phone that finds its way hears some of them. Their waves end in you.']),
  earth: w => ['The Earth shines, too.', `${large(w.each.earth)} neutrinos a second go through you, made by rock that decays.`],
  bang: () => [`${large(INSIDE)} neutrinos from the Big Bang are in you.`, 'They have been on their way since the universe was one second old.'],
  dark: () => ['Dark matter blows through you from the Swan.', 'If it is made of particles. Nobody has caught one yet.'],
  you: w => ['You shine, too.', `About ${large(w.each.you)} neutrinos a second, made in your own body.`],
};
/** The sentence on the picture, and a smaller one below it. */
export const sayThrough = () => SAY[state.through.key](now());

// --- The card ----------------------------------------------------------------------------------------------------------------------------
const ROCK = '#5d2d20',
  LIQUID = '#b14d18',
  SOLID = '#f0b775';
/** The Earth cut open along the way that the Sun's neutrinos take, with us on top of it, and what they come through. By day, what it will be at midnight. */
function cut({ sun: { el }, way: goes, place, noon }) {
  const R = 78,
    of = r => (R * r) / SHELLS.crust,
    way = [Math.cos(el * RAD), -Math.sin(el * RAD)], // toward the Sun, with y down
    long = el < 0 ? 2 * R * Math.sin(-el * RAD) : 0,
    at = d => [way[0] * d, way[1] * d - R].map(v => v.toFixed(1)),
    [x, y] = at(long + 24);
  const midnight = noon + 12 * HOUR,
    lowest = sunAt(place, midnight).el,
    then = wayThrough(lowest),
    rows = goes
      ? [['Rock', kilometers(goes.crust + goes.mantle), ROCK], goes.outer > 0 && ['Liquid iron', kilometers(goes.outer), LIQUID], goes.inner > 0 && ['Solid iron', kilometers(goes.inner), SOLID], goes.outer > 0 && ['Together', kilometers(goes.long)]]
      : [['How high it stands', degrees(el)], then ? ['Lowest tonight', clock.time(midnight)] : ['Tonight', 'It doesn’t set'], then && ['Then it is behind', kilometers(then.long)]];
  return `<div class="cut"><svg viewBox="-82 -108 188 218" role="img" aria-label="The Earth, cut open, and the way from the Sun to ${esc(place.name)}">
    <circle r="${R}" fill="${ROCK}"/><circle r="${of(SHELLS.outer)}" fill="${LIQUID}"/><circle r="${of(SHELLS.inner)}" fill="${SOLID}"/>
    <path d="M${at(long + 24).join()}L${at(0).join()}" stroke="#fff" stroke-width="2"/><circle cx="${x}" cy="${y}" r="7" fill="#ffb52e"/>
    <circle cy="${-R}" r="4" fill="#fff"/></svg>
    <ul>${rows.filter(Boolean).map(([name, value, color]) => `<li${color ? ` style="--tint:${color}"` : ''}>${name}<b>${value}</b></li>`).join('')}</ul></div>`;
}
/** The night of the year in which the Sun stands closest to straight below. */
let deepest = null;
function deep({ place, noon }) {
  if (deepest?.place !== place) deepest = { place, ...deepestNight(place, noon + 12 * HOUR) };
  const { near, at } = deepest,
    day = clock.short(at);
  return near < 60 ? `Around ${day}, they come to ${place.name} right through the middle of the Earth.` : `They come closest to the middle of the Earth around ${day}, when they pass it at ${kilometers(+near.toPrecision(2))} on their way to ${place.name}.`;
}
const since = w => (Date.now() - w.since.at) / 1000,
  otherwise = ({ pose }, many) => (pose === 'stands' ? ['If you lie down', many('lies')] : ['If you stand up', many('stands')]);
/** What there is to count, for each. */
const FACTS = {
  sun: w => [
    ['Each second', large(w.each.sun)],
    ['Since you came', large(w.each.sun * since(w))],
    ['Caught by you', `One in ${num(CAUGHT)} days`],
  ],
  rays: w => [
    ['Each second', num(w.each.rays)],
    otherwise(w, pose => num(rainOn(pose))),
    ['Since you came', num(scene.through.counted - w.since.rays)],
    ['In a day', large(w.each.rays * 86400)],
  ],
  satellites: () => {
    const all = {};
    for (const { system } of scene.through.show.signals) all[system] = (all[system] ?? 0) + 1;
    return Object.entries(all).sort((a, b) => b[1] - a[1]).map(([name, n]) => [name, `${n} above you`]); // prettier-ignore
  },
  earth: w => [
    ['Each second', large(w.each.earth)],
    otherwise(w, pose => large(earthOn(pose))),
    ['The Sun sends', `${large(w.each.sun / w.each.earth)} times more`],
  ],
  bang: () => [
    ['In you right now', large(INSIDE)],
    ['On their way for', '13.8 billion years'],
  ],
  dark: () => [
    ['Speed', `About ${num(Math.round(DARK_SPEED / 10) * 10)} km/s`],
    ['In 80 years', `${darkIn(80).toFixed(1)} milligrams`],
  ],
  you: w => [
    ['From potassium', `${num(OWN.potassium)} a second`],
    ['From carbon', `${num(OWN.carbon)} a second`],
    ['A meter away', `${num(Math.round(toNext(1) / 10) * 10)} a second`],
    ['Since you came', large(w.each.you * since(w))],
  ],
};
/** The same number for all of them, for the list. */
const often = (key, w) => ({ satellites: w.above === undefined ? '' : `${w.above} above you`, bang: `${large(INSIDE)} in you`, dark: 'Nobody knows' })[key] ?? `${large(w.each[key])} a second`;
export function through() {
  const w = now(),
    { key, place } = w,
    { title, text, how, from } = about(key),
    list = todo(w);
  return [
    title,
    `${toExplore}<h2>${title}</h2>
    ${soft(`${place.name}, ${clock.long(time.ms)}, ${clock.time(time.ms)}`)}
    ${story(...text.slice(0, key === 'all' ? 2 : 1))}
    ${list.map(([name, what], i) => button(name, what, i > 0)).join('')}
    ${key === 'sun' ? `${cut(w)}${soft(esc(deep(w)))}` : ''}
    ${FACTS[key] ? facts(FACTS[key](w)) : ''}
    ${key === 'all' ? '' : story(...text.slice(1))}
    <h3>${key === 'all' ? 'One by one' : 'What else there is'}</h3>
    ${rows(PAGES.filter(k => k !== key).map(k => [`through:${k}`, about(k).name, k === 'all' ? '' : often(k, w), about(k).line]))}
    ${how.length ? `<h3>How right is this?</h3>${story(...how)}` : ''}
    ${from.length ? doors(from) : ''}`,
  ];
}
