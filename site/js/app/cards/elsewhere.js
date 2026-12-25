// What the card, the big sentence and the bar over the foot of the picture say about the Earth somewhere else.
import { state, scene } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { PLACES, lightYears, wayTo } from '../elsewhere.js';
import { inbound } from '../../elsewhere.js';
import { compassWord, num, plural } from '../../words.js';
import { button, doors, facts, rows, soft, story, toExplore } from './parts.js';
import { streetDoor } from './street.js';

/** Until its texts are here. */
const PLAIN = { home: 'Home', cluster: 'Star cluster', outside: 'Outside', center: 'The center', void: 'The void' };
const about = key => known.about?.elsewhere?.SKIES[key] ?? { name: PLAIN[key], title: 'The Earth somewhere else', line: '', text: [], how: [], from: [] };
/** Three digits are enough for something that is counted: "38,600" */
const many = n => num(n < 1000 ? n : +n.toPrecision(3));
/** How many stars can be seen at once from each, for whoever hasn't been there yet. Worked out for Shanghai on the evening of December 26, 2026. */
const USUAL = { home: 4790, cluster: 37000, outside: 3, center: 38700, void: 0 };
const seenAt = {};
/** Where we are, and what an eye can count there. */
function now() {
  const w = state.elsewhere,
    c = w.counted,
    arrived = w.phase === 'there' && c && !c.home;
  if (c && !w.day && c.sun < -12 && (arrived || c.home)) seenAt[c.home ? 'home' : w.key] = c.seen;
  return { ...w, c, arrived, going: !!c && !c.home && !arrived };
}

// --- The bar -----------------------------------------------------------------------------------------------------------------------------
/** What else there is to do in each. */
const MORE = {
  cluster: w => (w.day ? ['Back to the night', 'cluster'] : w.moment.sunny && ['The same sky by day', 'cluster/day']),
  center: w => (w.day ? ['Back to the night', 'center'] : w.moment.sunny && ['The same sky by day', 'center/day']),
  outside: w => (w.camera ? ['As your eyes would see it', 'outside/eyes'] : ['As a camera sees it', 'outside']),
  void: w => (w.camera ? ['As your eyes would see it', 'void'] : ['As a camera sees it', 'void/camera']),
};
export function elsewhereBar() {
  const w = now(),
    [text, to] = MORE[w.key]?.(w) || [];
  return [
    'echo',
    `${text ? `<div class="speak"><button data-do="elsewhere:${to}">${text}</button></div>` : ''}
    <div class="picks calls" role="group" aria-label="Where the Earth is">${PLACES.map(key => `<button data-do="elsewhere:${key}" aria-pressed="${key === w.key}"><b>${many(seenAt[key] ?? USUAL[key])}</b>${about(key).name}</button>`).join('')}</div>`,
  ];
}

// --- The sentence ------------------------------------------------------------------------------------------------------------------------
const stars = n => plural(n < 1000 ? n : +n.toPrecision(3), 'star');
/** The sentence on the picture, and a smaller one below it. */
export function sayElsewhere() {
  const w = now(),
    { key, c } = w,
    { show } = scene.elsewhere;
  if (!c) return '';
  if (key === 'home' && c.sun > -4) return ['No star to be seen.', `The Sun is up over ${w.place.name}. At night, thousands of them come out.`];
  if (key === 'home') return [`${stars(c.seen)} at once.`, `What an eye could see over ${w.place.name} if every lamp were out.`];
  if (!show || show.leaves || c.home) return [`${stars(c.seen)} are up over ${w.place.name}.`, 'And now the Earth goes somewhere else.'];
  if (w.film) return ['The Sun comes up.', 'And not all of the stars go out.'];
  if (w.day || (w.arrived && inbound(key) && c.sun > 0)) return [`${stars(c.day)} in the blue sky.`, 'Each of them is as bright as Venus, or brighter.'];
  const far = wayTo(key, show.far);
  if (key === 'cluster') return w.arrived ? [`${stars(c.seen)} at once.`, `${many(c.day)} of them are bright enough to be seen by day.`] : [`${stars(c.seen)} at once.`, far];
  if (key === 'center') return [`The night is as light as with ${num(+c.moons.toPrecision(2))} full Moons.`, w.arrived ? `${stars(c.seen)} are up, nearly all of them brighter than Sirius.` : far];
  if (!w.arrived) return [c.seen ? `${stars(c.seen)} ${show.far < 200 ? 'at once' : 'left'}.` : show.far < 1e6 ? 'No star is left.' : 'And our whole Galaxy goes out as well.', far];
  if (key === 'outside') return w.camera ? ['Our whole Galaxy, as a camera sees it.', 'To your eyes it would be huge, but faint.'] : ['Our whole Galaxy, as you would see it.', `Huge and faint, and with ${c.seen ? `only ${stars(c.seen)}` : 'not a single star'} around it.`];
  return w.camera ? ['Thousands of galaxies, as a camera sees them.', 'For your eyes, even the brightest one is 12 times too faint.'] : ['Not one star, not one galaxy.', 'Only what goes around the Sun is still there.'];
}

// --- The card ----------------------------------------------------------------------------------------------------------------------------
/** The same rows for every place, so that they can be compared. */
function counted({ key, c, day }) {
  if (!c) return '';
  const some = n => (n ? many(n) : 'None');
  return facts([
    !day && ['Stars in sight', some(c.seen)],
    !day && ['Outshine Sirius', some(c.sirius)],
    ['Visible by day', some(c.day)],
    c.moon > 0 && ['Outshine the Moon', many(c.moon)],
    (c.home || inbound(key)) && ['Closest star', lightYears(c.home ? 4.24 : c.near)],
    ['Light of them all', c.moons < 0.005 ? 'Hardly any' : `${c.moons < 0.995 ? +c.moons.toPrecision(2) : num(+c.moons.toPrecision(2))} full Moons`],
  ]);
}
export function elsewhere() {
  const w = now(),
    { key, place } = w,
    { title, text, how, from } = about(key),
    { EYES } = known.about?.elsewhere ?? {},
    [other, to] = MORE[key]?.(w) || [],
    { view } = scene.camera;
  return [
    title,
    `${toExplore}<h2>${title}</h2>
    ${soft(`${place.name}, ${clock.long(time.ms)}, ${clock.time(time.ms)}, looking ${compassWord(view.az ?? 180)}`)}
    ${story(...text.slice(0, 2))}
    ${other ? button(other, `elsewhere:${to}`) : ''}${streetDoor()}
    ${counted(w)}
    ${story(...text.slice(2))}
    <h3>${key === 'home' ? 'Where to go' : 'Other places'}</h3>
    ${rows(PLACES.filter(k => k !== key).map(k => [`elsewhere:${k}`, about(k).name, stars(seenAt[k] ?? USUAL[k]), about(k).line]))}
    <h3>How right is this?</h3>
    ${story(...how)}
    ${EYES ? doors([...from, EYES]) : ''}`,
  ];
}
