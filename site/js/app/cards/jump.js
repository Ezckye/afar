// What the card, the big sentence and the bar over the foot of the picture say about jumping on other worlds.
import { state } from '../state.js';
import { known } from '../know.js';
import { HEIGHTS, handy, heightNow, ownHeight, stageOf } from '../jump.js';
import { AT_HOME, MORE, WORLDS, asFrom, farewell, jumpOn, pullOn, worldOf } from '../../jump.js';
import { skyOf, wideFrom } from '../../scene/jump.js';
import { lasting, num } from '../../words.js';
import { button, doors, facts, rows, soft, story, toExplore } from './parts.js';

/** What a world is called in the middle of a sentence. */
const nameOf = w => (w.key === 'moon' ? 'the Moon' : w.key === 'earth' ? 'the Earth' : w.name);
/** So many meters, no more exactly than anybody knows it: "0.4", "3.5", "21", "1,170". */
const meters = m => (m < 9.95 ? m.toFixed(1) : num(+m.toPrecision(m < 99.5 ? 2 : 3)));
/** The same with its unit, short: "40 cm", "3.5 m", "1,170 m", "12 km". */
export const highOf = m => (m < 0.995 ? `${Math.round(m * 100)} cm` : m < 9950 ? `${meters(m)} m` : `${num(m / 1000)} km`);
/** And in a sentence. */
const inWords = m => (m < 0.995 ? `${Math.round(m * 100)} centimeters` : m < 9950 ? `${meters(m)} meters` : `${num(m / 1000)} kilometers`);
const longOf = s => (s < 9.95 ? `${s.toFixed(1)} seconds` : lasting(s));

// --- The bar ---------------------------------------------------------------------------------------------------------------------------
/** What can be pressed, by what is going on: [text, what, more attributes]. */
function choices() {
  const { phase, s } = state.jump;
  if (phase === 'asking') return [['Wait', 'leap:phone', ' disabled']];
  if (phase === 'still' || phase === 'go') return [['Listening', 'leap:phone', ` data-phase="open" aria-label="Your phone is measuring. Press to stop."`]];
  if (['deaf', 'denied', 'restless', 'none', 'thrown'].includes(phase)) return [['Try again', 'leap:phone'], ['Just watch', 'leap:play']];
  const watch = [s ? 'Jump again' : 'Jump', 'leap:play'];
  return handy() ? [[ownHeight() ? 'Jump again yourself' : 'Jump yourself', 'leap:phone'], [s ? 'Watch again' : 'Watch', 'leap:play']] : [watch];
}
/** It looks like the one for calling the Moon. */
export function jumpBar() {
  const { what } = state.jump,
    home = heightNow();
  return [
    'echo',
    `<div class="speak">${choices().map(([text, act, more = '']) => `<button data-do="${act}"${more}>${text}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="Where to jump"><button data-do="jump" aria-pressed="${what === 'all'}"><b>6</b>At once</button>${WORLDS.map(w => {
      const { high } = jumpOn(w, home);
      return `<button data-do="jump:${w.key}" aria-pressed="${what === w.key}"><b>${high === Infinity ? 'Gone' : highOf(high)}</b>${w.name}</button>`;
    }).join('')}</div>`,
  ];
}

// --- The sentence ------------------------------------------------------------------------------------------------------------------------
const PHASES = {
  asking: ['Allow the motion sensor.', 'It feels when your feet leave the ground.'],
  still: ['Hold the phone to your chest and stand still.', 'Use both hands, with the screen facing out. Jump when it beeps.'],
  go: ['Jump!'],
  deaf: ['This device doesn’t feel how it moves.', 'You can watch, or choose how high you jump at home.'],
  denied: ['Afar may not use the motion sensor.', 'Load the page again to be asked once more, or just watch.'],
  restless: ['We were waiting for you to stand still.', 'Hold the phone tight to your chest, and wait for the beep.'],
  none: ['We didn’t feel a jump.', 'Hold the phone tight to your chest, so that it goes up with you.'],
  thrown: ['That was too long for a jump. Did you throw your phone?', 'Nobody stays up for a whole second.'],
};
export function sayJump(what) {
  const j = state.jump,
    { lanes, phase, over } = j,
    [l] = lanes,
    { line } = known.about?.jump.WORLDS[what] ?? {};
  if (phase === 'found') return [`You jumped ${highOf(j.found.high)} high.`, `You were in the air for ${j.found.seconds.toFixed(2)} seconds. Now on ${j.all ? 'six worlds' : nameOf(l.w)}.`];
  if (PHASES[phase]) return PHASES[phase];
  const [, , , going] = stageOf(j).split(',');
  if (j.all) {
    const START = 'One jump, six worlds.';
    if (going === 'stands') return START;
    const down = lanes.filter(x => x.down),
      last = down.at(-1),
      phobos = lanes[4];
    if (!last) return START;
    if (over) return 'From Bennu you never come back.';
    if (last.key === 'earth') return 'Back on the Earth already.';
    if (last.key === 'phobos') return `${longOf(last.flight.seconds)} on Phobos.`;
    if (last.key === 'ceres' && phobos.best === phobos.flight.high) return `${inWords(phobos.flight.high)} on Phobos. Now down again.`;
    return `${inWords(last.flight.high)} on ${nameOf(last.w)}.`;
  }
  const { high, seconds } = l.flight,
    near = l.up < 0.05; // nobody wants to read "0 centimeters up"
  if (going === 'stands' || (near && l.best < high)) return line ?? '';
  if (going === 'down' || near) return `${inWords(high)} high, and back after ${longOf(seconds)}.`;
  if (high === Infinity) return over ? `${inWords(l.up)} up. You never come down again.` : `${inWords(l.up)} up.`;
  return l.best === high ? `${inWords(l.up)} up, on the way down.` : `${inWords(l.up)} up.`;
}

// --- The card ----------------------------------------------------------------------------------------------------------------------------
/** How high the visitor jumps at home. */
function switches() {
  const own = ownHeight(),
    now = heightNow(),
    list = [...HEIGHTS.filter(h => h !== own).map(h => [h, `${Math.round(h * 100)}`]), ...(own ? [[own, `You: ${Math.round(own * 100)}`]] : [])];
  return `<h3>How high you jump at home, in centimeters</h3><div class="either" role="group" aria-label="How high you jump at home, in centimeters">${list.map(([h, text]) => `<button data-do="leap:high:${h}" aria-pressed="${h === now}">${text}</button>`).join('')}</div>`;
}
const quick = kmh => (kmh < 9.95 ? kmh.toFixed(1) : num(+kmh.toPrecision(2)));
/** What comes of it on one world: "1.4 m", "1.7 s". */
const there = w => {
  const { high, seconds } = jumpOn(w, heightNow());
  return high === Infinity ? ['Gone', 'You never come down again.'] : [highOf(high), `Back after ${longOf(seconds)}.`];
};
const toWhole = { mars: 'world:mars', moon: 'world:moon', titan: 'world:titan', pluto: 'world:pluto', ceres: 'small:ceres', enceladus: 'world:enceladus', phobos: 'small:phobos', deimos: 'small:deimos', '67p': 'small:67p', bennu: 'small:bennu' };
const withPhone = () => {
  const { PHONE } = known.about.jump;
  return `<h3>With your phone</h3>${story(...PHONE)}${handy() ? button('Jump yourself', 'leap:phone') : `<a class="code" href="https://afar.ezcky.dev/#jump" aria-label="The address of this page for your phone"></a>${soft('Open this page on your phone, and it measures your own jump.')}`}`;
};
const truth = () => {
  const { HOW, SOURCES } = known.about.jump;
  return `<h3>How true this is</h3>${story(...HOW)}${doors(SOURCES)}`;
};
export function jump({ jump: what }) {
  const about = known.about?.jump,
    home = heightNow();
  if (what === 'all') {
    const title = 'Jump on other worlds';
    if (!about) return [title, `${toExplore}<h2>${title}</h2>`];
    return [
      title,
      `${toExplore}<h2>${title}</h2>${story(...about.ALL)}${button('Jump', 'leap:play')}${switches()}
      <h3>Choose a world</h3>${rows(WORLDS.map(w => { const [high, back] = there(w); return [`jump:${w.key}`, w.name, high, back]; }))}
      ${withPhone()}
      <h3>And elsewhere</h3>${facts(MORE.map(w => [w.name, there(w)[0]]))}
      ${truth()}`,
    ];
  }
  const w = worldOf(what),
    { high, seconds, speed } = jumpOn(w, home),
    title = `Jump on ${nameOf(w)}`,
    sky = skyOf(what),
    g = pullOn(w),
    weighs = (70 * g) / AT_HOME;
  return [
    title,
    `<button class="back" data-do="jump">All six at once</button><h2>${title}</h2>
    ${story(...(about?.WORLDS[what].text ?? []))}${button('Jump', 'leap:play')}${toWhole[what] ? button(`See ${what === 'moon' ? 'the Moon' : w.name}`, toWhole[what], true) : ''}
    ${facts([
      ['How high', high === Infinity ? 'Up for good' : highOf(high)],
      ['In the air', high === Infinity ? 'For ever' : longOf(seconds)],
      ['You leave the ground at', `${num(speed * 3.6)} km/h`],
      ['Gone for good from', `${quick(farewell(w) * 3.6)} km/h on`],
      high !== Infinity && what !== 'earth' && ['As hard as at home from', `${Math.round(asFrom(speed) * 100)} cm`],
      ['70 kg feel like', weighs < 0.995 ? `${weighs < 0.01 ? (weighs * 1000).toFixed(1) : Math.round(weighs * 1000)} g` : `${num(weighs)} kg`],
      sky && [`${sky} in the sky`, `${wideFrom(what) < 10 ? wideFrom(what).toFixed(1) : num(wideFrom(what))}° wide`],
    ])}
    ${switches()}${about ? `${doors(about.WORLDS[what].doors)}${truth()}` : ''}`,
  ];
}
