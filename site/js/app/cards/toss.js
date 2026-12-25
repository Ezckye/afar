// What the card, the big sentence and the bar over the foot of the picture say about a snowball that is thrown from the visitor's city.
import { state } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { FEATS, aimed, dialOf, scored, whereabouts } from '../toss.js';
import { inCountry } from '../landmarks.js';
import { DAY, HOUR, apart, fromEarth, fromSun, heightAt, moonAt, spotUnder, stepAt } from '../../toss.js';
import { AU } from '../../astro.js';
import { len, sub } from '../../math.js';
import { clockIn, compassWord, num, plural, upper } from '../../words.js';
import { under } from './things.js';
import { back, button, doors, esc, facts, link, soft, story, toExplore } from './parts.js';

export const TITLE = 'Throw a snowball';
/** The fastest pitch in baseball, in km a second. Its source is in about/toss.js. */
const PITCH = 0.0473;

// --- Numbers in words --------------------------------------------------------------------------------------------------------------------
/** "47 meters a second", "5.52 km a second" */
export const fast = v => (v < 1 ? `${Math.round(v * 1000)} meters a second` : `${v.toFixed(v < 10 ? 2 : 1)} km a second`);
/** So many km, or millions of them. */
const far = km => (km < 1e6 ? `${num(km < 1e3 ? Math.round(km) : +km.toPrecision(3))} km` : km < 1e9 ? `${num(+(km / 1e6).toPrecision(3))} million km` : `${+(km / 1e9).toPrecision(3)} billion km`);
/** "14 minutes", "93 minutes", "7 hours", "75 hours", "63 days", "8 years" */
function takes(s) {
  if (s < 90) return plural(Math.round(s), 'second');
  if (s < 2.5 * HOUR) return plural(Math.round(s / 60), 'minute');
  if (s < 4 * DAY) return plural(Math.round(s / HOUR), 'hour');
  return s < 700 * DAY ? plural(Math.round(s / DAY), 'day') : `${+(s / DAY / 365.25).toPrecision(2)} years`;
}
/** How much faster than the fastest pitch: "116 times" */
const times = v => `${num(+(v / PITCH).toPrecision(v / PITCH < 10 ? 2 : 3))} times`;
/** Where it comes down, for a sentence: "214 km from Almaty, Kazakhstan", or "in the Pacific Ocean, 1,214 km from Honolulu, the United States". */
function where(spot) {
  const { name, country, far: km, water } = whereabouts(spot),
    from = `${km < 12 ? 'next to' : `${num(km < 1000 ? Math.round(km) : +km.toPrecision(3))}\u00a0km from`} ${name}, ${inCountry(country)}`,
    sea = under(spot.lat, spot.lon);
  return water && km > 60 ? `${km > 500 && /Ocean/.test(sea) ? `in ${sea}` : 'in the water'}, ${from}` : from;
}

// --- The bar -----------------------------------------------------------------------------------------------------------------------------
const PICKS = [
  ['around', '93 minutes', 'Around the Earth'],
  ['home', '40 minutes', 'Your own roof'],
  ['moon', 'Days', 'The Moon'],
  ['sun', 'Months', 'The Sun'],
  ['out', 'No return', 'Out of the Solar System'],
];
export function tossBar() {
  const { goal, phase, auto } = state.toss;
  return [
    'echo',
    `<div class="speak"><button data-do="toss:throw"${auto ? ' disabled' : ''}>${phase === 'aim' ? 'Throw it' : 'Throw another'}</button></div>
    <div class="picks calls" role="group" aria-label="What to hit">${PICKS.map(([to, number, name]) => `<button data-do="toss:open:${to}" aria-pressed="${to === goal}"><b>${number}</b>${name}</button>`).join('')}</div>`,
  ];
}

// --- The sentence ------------------------------------------------------------------------------------------------------------------------
/** What comes of a throw, in a few words, before it has been thrown: "It would come down …", or "Like this, it comes down …". */
function comes({ kind, spot }, would) {
  const [before, after] = {
    lands: ['come down', 'comes down'],
    round: ['go all the way around the Earth', 'goes all the way around the Earth'],
    moon: ['hit the Moon', 'hits the Moon'],
    still: ['still be up there after 40 days', 'is still up there after 40 days'],
    sun: ['fall into the Sun', 'falls into the Sun'],
    out: ['leave the Solar System', 'leaves the Solar System'],
    circles: ['leave the Earth, and go around the Sun', 'leaves the Earth, and goes around the Sun'],
  }[kind];
  return `${would ? `It would ${before}` : `Like this, it ${after}`}${kind === 'lands' ? ` ${where(spot)}` : ''}.`;
}
/** Before one of the throws that aim by themselves. */
const BEFORE = {
  around: ({ speed }) => [`${fast(speed)}, and it falls around the Earth.`, 'The ground curves away below it as fast as it falls.'],
  home: () => ['Almost straight up, and a little to the east.', 'The Earth turns on while the ball is in the air.'],
  moon: ({ seconds }) => ['Not at the Moon, but at where it will be.', `The ball takes ${takes(seconds)} to get there.`],
  sun: () => ['To hit the Sun, throw it backward.', 'The Earth takes everything along at 30 km a second, and all of that has to go.'],
  out: () => ['As hard as it takes to never come back.', 'And the way that the Earth is going, because that helps.'],
};
/** On its way: what is new, and what there is to see. `s` is in seconds after the throw, and `done` how much of the film is over. */
function onItsWay({ path, film }) {
  const s = (time.ms - path.ms) / 1000,
    done = film.doneAt(s),
    { kind, speed } = path,
    e = fromEarth(path, s),
    high = heightAt(path, s),
    hard = [`${fast(speed)}.`, `${times(speed)} as fast as the fastest pitch in baseball.`].join(' That is ');
  if (path.sun) {
    const d = len(fromSun(path, s)),
      now = `${clock.long(time.ms)}, ${far(d)} from the Sun`;
    if (s < path.near) return [kind === 'sun' ? `${fast(speed)}, against the way that the Earth goes.` : kind === 'out' ? `${fast(speed)}, the same way as the Earth goes.` : hard, `${far(high)} up`];
    if (kind === 'sun') return [d > 0.95 * AU ? 'It stands almost still, and the Earth moves on.' : `It has crossed the orbit of ${d < 0.387 * AU ? 'Mercury' : d < 0.723 * AU ? 'Venus' : 'the Earth'}.`, now];
    if (kind === 'circles') return ['The Earth has lost it. Now it goes around the Sun.', now];
    const past = [
      ['neptune', 30.1],
      ['uranus', 19.2],
      ['saturn', 9.54],
      ['jupiter', 5.2],
      ['mars', 1.52],
    ].find(([, at]) => d > at * AU)?.[0];
    return [past ? `It has crossed the orbit of ${upper(past)}.` : 'The Earth has lost it, and the Sun can’t hold it.', now];
  }
  if (kind === 'moon') {
    const m = moonAt(path.ms + s * 1000),
      toMoon = len(sub(e, m)),
      v = len(stepAt(path, s).v),
      small = `${far(high)} up, ${fast(v)}`;
    return [81.3 * len(e) ** -2 < toMoon ** -2 ? 'Now the Moon pulls harder than the Earth.' : s < 1.2 * HOUR ? hard : 'The Earth pulls it back, all the way.', small];
  }
  const small = `${far(high)} up, ${far(apart(path.place, spotUnder(path, { t: s, p: e })))} from ${path.place.name}`;
  if (kind === 'round') return [done < 0.4 ? 'It falls all the time, but the ground curves away.' : done < 0.8 ? 'Nothing up here slows it down.' : 'There it comes, from the other side.', small];
  const falls = heightAt(path, Math.min(s + 1, path.seconds)) < high;
  if (state.toss.goal === 'home') return [falls ? 'Now it falls, and the Earth turns below it.' : 'Up and up, and it gets slower and slower.', small];
  return [done < 0.4 ? hard : falls && done > 0.72 ? 'Now it comes down.' : path.top > 100 ? 'Up here, there is nothing to slow it down.' : 'Without any air, nothing slows it down.', small];
}
/** What became of it. */
function atLast(t) {
  const { path, goal } = t,
    { kind, seconds, spot, top } = path,
    end = path.ms + seconds * 1000;
  switch (kind) {
    case 'lands': {
      if (goal === 'home' || (path.far < 100 && top > 1000)) return [`${goal === 'home' ? 'Back on your own roof' : `Down again, ${far(path.far)} from home`}, ${takes(seconds)} later.`, `It has been ${far(top)} up there.`];
      const { tz } = whereabouts(spot);
      return [`It came down ${where(spot)}.`, `After ${takes(seconds)}. It was ${clockIn(tz).time(end)} there.`];
    }
    case 'round':
      return [`Once around the Earth, in ${takes(seconds)}.`, `It came back ${far(path.far)} from ${path.place.name}. The Earth had turned on meanwhile.`];
    case 'moon':
      return ['It has hit the Moon.', `${upper(clock.day(end))} at ${clock.time(end)}, at ${fast(len(path.moon.v))}.`];
    case 'still':
      return ['After 40 days, it is still up there.', `It gets as far as ${far(top)} from the ground.`];
    case 'sun':
      return ['It has fallen into the Sun.', `On ${clock.long(end)}. A real one would have melted long before.`];
    case 'out':
      return ['It never comes back.', `In ${clock.month(end)}, it is ${far(len(fromSun(path, seconds)))} from the Sun, and still ${fast(speedAt(path, seconds))} fast.`];
    default:
      return [`Now it goes around the Sun, once in ${takes(path.year)}.`, 'Its way crosses that of the Earth. One day they may meet again.'];
  }
}
/** How fast it is, as seen from the Sun or, near the Earth, from the middle of that. */
const speedAt = (path, s) => (path.sun && s > path.near ? len(sub(fromSun(path, s), fromSun(path, s - 100))) / 100 : len(stepAt(path, s).v));
/** The sentence on the picture, and a smaller one below it. */
export function sayToss() {
  const t = state.toss,
    { path, phase, pull, goal } = t;
  if (phase === 'fly') return onItsWay(t);
  if (phase === 'done') return atLast(t);
  if (pull) {
    if (!(pull.share > 0.06)) return ['Pull it farther, then let go.', 'Or let go here to put it back.'];
    return [comes(path, true), `${fast(path.speed)}, toward the ${compassWord(path.az)}`];
  }
  if (goal) return BEFORE[goal](path);
  return ['Pull the snowball back, and let go.', t.sure ? comes(path) : ''];
}

// --- The card ----------------------------------------------------------------------------------------------------------------------------
const dial = (what, name, says, { min, max, step, value }) =>
  `<label>${name}<output>${says}</output><input type="range" data-toss="${what}" min="${min}" max="${max}" step="${step}" value="${value}" style="--at:${(((value - min) / (max - min)) * 100).toFixed(1)}%"></label>`;
function dials(t) {
  const { speed, az, el } = aimed(t),
    own = t.thrown.el !== null;
  return `<div class="dials">
    ${dial('speed', 'How hard', fast(speed), { min: 0, max: 1, step: 0.0005, value: dialOf(speed).toFixed(4) })}
    ${dial('az', 'Which way', `${upper(compassWord(az))}, ${Math.round(az)}°`, { min: 0, max: 360, step: 0.5, value: az.toFixed(1) })}
    ${dial('el', 'How steep', `${el.toFixed(own ? 1 : 0)}°${own ? '' : ', to go farthest'}`, { min: 0, max: 90, step: 0.1, value: el.toFixed(1) })}
  </div>${own ? `<p>${link('Back to the angle that goes farthest', 'toss:best')}</p>` : ''}`;
}
/** The throw in numbers. */
function numbers({ path, phase }) {
  const { kind, speed, az, el, seconds, top, spot, sun } = path,
    end = path.ms + seconds * 1000,
    over = phase === 'done',
    near = spot && whereabouts(spot);
  return facts([
    phase !== 'aim' && ['Thrown', clock.full(path.ms)],
    phase !== 'aim' && ['How hard', fast(speed)],
    phase !== 'aim' && ['Next to the fastest pitch', `${times(speed)} as fast`],
    phase !== 'aim' && ['Which way', upper(compassWord(az))],
    phase !== 'aim' && ['How steep', `${el.toFixed(el > 80 ? 1 : 0)}°`],
    !sun && kind !== 'moon' && ['Highest point', far(top)],
    kind === 'lands' && ['Comes down', esc(upper(where(spot)))],
    kind === 'lands' && ['How far', far(path.far)],
    kind === 'round' && ['Comes back', `${far(path.far)} from ${esc(path.place.name)}`],
    kind === 'sun' ? ['Falls for', takes(seconds)] : kind === 'circles' ? ['Around the Sun', `Once in ${takes(path.year)}`] : kind !== 'out' && kind !== 'still' && ['In the air', takes(seconds)],
    kind === 'circles' && ['Gets as near to the Sun as', far(path.lowest)],
    kind === 'circles' && ['And as far from it as', far(path.highest)],
    kind === 'lands' && near.far < 900 && ['When it lands there, it is', clockIn(near.tz).time(end)],
    (kind === 'moon' || kind === 'sun') && [over ? 'Hit it on' : 'Hits it on', clock.full(end)],
    !sun && kind !== 'still' && [kind === 'round' ? 'Speed when it comes back' : 'Speed when it hits', fast(kind === 'moon' ? len(path.moon.v) : len(stepAt(path, seconds).v))],
  ]);
}
/** What there is to do by hand, and what has been done. */
function feats({ moon, fresh }) {
  const had = scored(),
    texts = known.about?.toss?.FEATS_OF ?? {},
    // Away from where it goes, as with any sling. For part of the day, the Earth is in the way.
    toward = !moon?.speed ? texts.moon?.[1] : moon.ms - time.ms < 6e4 ? `Pull as far as it goes, to throw it toward the ${compassWord(moon.az)}.` : `From here, that works again at ${clock.time(moon.ms)}.`;
  return `<ul class="feats">${Object.keys(FEATS)
    .filter(key => texts[key])
    .map(key => `<li${had.includes(key) ? ' class="had"' : ''}${fresh?.includes(key) ? ' data-fresh' : ''}><b>${texts[key][0]}</b><span>${key === 'moon' ? toward : texts[key][1]}</span></li>`)
    .join('')}</ul>${soft(had.length ? `${had.length} of ${Object.keys(FEATS).length} so far. This is kept in this browser.` : 'What the buttons throw doesn’t count. This is kept in this browser.')}`;
}
export function toss() {
  const t = state.toss,
    { phase, path, goal } = t,
    { INTRO, KINDS, FALLS, HOW, SOURCES } = known.about?.toss ?? {},
    aiming = phase === 'aim' && !goal,
    kind = goal === 'home' ? 'home' : path.kind,
    { title, text } = KINDS?.[kind] ?? {};
  return [
    TITLE,
    `${aiming ? toExplore : back('Another throw')}<h2>${aiming ? TITLE : (title ?? TITLE)}</h2>
    ${aiming ? (INTRO ? story(...INTRO) : '') : text ? story(...text) : ''}
    ${aiming ? button('Throw it', 'toss:throw') : phase === 'aim' ? '' : button('Throw another', 'toss:open') + button('Once more', 'toss:again', true)}
    ${aiming ? `<h3>Without the sling</h3>${dials(t)}` : ''}
    <h3>${phase === 'aim' ? 'What comes of it' : 'The throw'}</h3>${numbers(t)}
    ${KINDS ? `<h3>Can you do it by hand?</h3>${feats(t)}` : ''}
    ${FALLS ? `<h3>Why doesn’t the Moon fall down?</h3>${story(...FALLS)}<h3>How true this is</h3>${story(...HOW)}${doors(SOURCES)}` : ''}`,
  ];
}
