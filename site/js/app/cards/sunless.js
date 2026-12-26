// What the card, the big sentence and the bar over the foot of the picture say about a Sun that goes out.
import { scene, state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { apart, planetAt, shortly, waits } from '../sunless.js';
import { starsAt } from '../webb.js';
import { BORROWERS, MIN, faintestAfter, goesDark, leaves, sunlessWhat } from '../../sunless.js';
import { HEART } from '../../scene/sunless.js';
import { UPS } from '../../camera.js';
import { earth, planet } from '../../astro.js';
import { standsAt } from '../../suns.js';
import { DEG, angle, dot, len, mul, sub, toSky, unit } from '../../math.js';
import { lasting, num, upper } from '../../words.js';
import { button, doors, esc, facts, link, placeForm, soft, story, toExplore } from './parts.js';

const about = () => known.about?.sunless ?? {},
  texts = () => about().SUNLESS ?? { text: {}, how: {}, cold: [], can: [], from: [] },
  TITLE = 'Switch off the Sun',
  NAMES = { mercury: 'Mercury', venus: 'Venus', moon: 'The Moon', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune' },
  fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');

// --- The bar -------------------------------------------------------------------------------------------------------------------------------------
/** What there is to do: the switch itself, or to see it once more, and for whoever wants less motion, on to the next thing. */
const waysOf = w =>
  [
    w.way === 'here' && (waits(w) ? ['off', 'Switch it off'] : ['on', 'Switch it on again']),
    scene.calm && !waits(w) && ['next', w.over ? 'From the start' : 'Next'],
    !scene.calm && w.way !== 'here' && ['again', 'From the start'],
  ].filter(Boolean);
export function sunlessBar() {
  const w = state.sunless,
    ways = { here: [`Over ${w.place.name}`, 'in the middle of the day'], outside: ['From outside', 'its last light'], gone: ['Without its pull', 'and off we go'] };
  return [
    'echo',
    `<div class="speak">${waysOf(w).map(([what, name]) => `<button data-do="sunless:do:${what}">${name}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="How to watch">${Object.entries(ways).map(([way, [name, more]]) => `<button data-do="sunless:${sunlessWhat({ way })}" aria-pressed="${way === w.way}"><b>${esc(name)}</b>${more}</button>`).join('')}</div>`,
  ];
}

// --- The sentence --------------------------------------------------------------------------------------------------------------------------------
/** The day on which it goes out, if that is not today: "on February 5". */
const dayOf = w => (clock.long(w.off) === clock.long(Date.now()) ? '' : `on ${clock.long(w.off).replace(/^\w+, /, '').replace(/, \d{4}$/, '')}`);
/** The planets that are up over the city and still have some sunlight to give back: { key, left, az }, in seconds and degrees. The next one to go dark comes first. */
const shining = w =>
  ['mercury', 'venus', 'mars', 'jupiter', 'saturn']
    .map(key => ({ key, left: goesDark(key, w.off) - w.t, ...planetAt(w, key) }))
    .filter(({ left, el }) => left > 0 && el > 3)
    .sort((a, b) => a.left - b.left);
/** "Venus still shines, for another 2 minutes." */
function whoShines(w) {
  const list = shining(w),
    [first] = list,
    left = s => (s < 90 ? `${Math.ceil(s / 10) * 10} seconds` : `${Math.round(s / MIN)} minutes`);
  if (!first) return w.stage === 'black' ? 'Your eyes are still full of light. In a minute they will find the first stars.' : 'Your eyes get used to the dark, a little more with every minute.';
  const off = apart(first.az, standsAt(w.place, w.off + w.dark * 1000).az),
    side = Math.abs(off) < 15 ? '' : off > 0 ? ' on the right' : ' on the left';
  if (list.length === 1) return `${NAMES[first.key]}${side} still gives back some sunlight, for another ${left(first.left)}.`;
  const names = list.map(({ key }) => NAMES[key]);
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)} still give back some sunlight, ${NAMES[first.key]}${side} for another ${left(first.left)}.`;
}
const sunward = w => unit(mul(earth(w.off), -1));
/** What the Sun stands in front of at that time of year. */
function behind(w) {
  const dir = sunward(w);
  if (angle(dir, HEART) * DEG < 22) return 'heart';
  return Math.abs(dot(dir, UPS.galaxy)) < 0.24 ? 'band' : 'stars';
}
/** The constellation in that direction: "Virgo, the Virgin". */
const toward = dir => starsAt(toSky(dir));
/** So long after the Sun has gone dark for the Earth, a planet still shines in our sky. */
function still(w) {
  const left = BORROWERS.includes(w.stage) ? goesDark(w.stage, w.off) - w.t : 0;
  return left > 90 ? `In our sky it still shines, for another ${left < 100 * MIN ? lasting(Math.round(left / MIN) * MIN) : shortly(left).replace(' h', ' hours')}.` : '';
}
/** All that the sentences leave a gap for. */
function valuesOf(w) {
  const stage = w.stages.find(([key]) => key === w.stage)?.[1] ?? 0;
  if (w.way === 'here')
    return {
      city: w.place.name,
      day: dayOf(w) || 'today',
      left: lasting(Math.max(10, Math.ceil((w.dark - w.t) / 10) * 10)),
      shining: ['black', 'stars'].includes(w.stage) ? whoShines(w) : '',
      behind: toward(sunward(w)),
      better: num(10 ** (0.4 * (faintestAfter(45 * MIN) - faintestAfter(0)))),
      time: clock.time(w.off + w.morning * 1000),
    };
  return { after: shortly(stage).replace(' min', ' minutes').replace(' h', ' hours').replace(/ s$/, ' seconds'), still: still(w), speed: len(leaves('earth', w.off).way).toFixed(0), to: toward(unit(leaves('earth', w.off).way)) };
}
/** Where the Sun doesn't set at that time of year, the night and the morning have words of their own. */
const wordsFor = (w, stage) => (w.way === 'here' && w.evening === null && { night: 'always', morning: 'whole' }[stage]) || stage;
export function saySunless() {
  const w = state.sunless,
    say = about().SAY?.[w?.way];
  if (!say) return [`${TITLE}.`, ''];
  const key = waits(w) ? 'ready' : w.stage === 'ready' ? 'way' : wordsFor(w, w.stage),
    { line, why } = say[key][behind(w)] ?? say[key],
    values = valuesOf(w);
  return [fill(line, values).replace(' .', '.'), upper(fill(why, values).trim())];
}

// --- The card ------------------------------------------------------------------------------------------------------------------------------------
const WIDE = 328,
  HIGH = 178,
  FOOT = 20,
  LONG = 45, // minutes
  LEVELS = [
    [-4.2, 'Venus'],
    [-1.46, 'Sirius'],
    [2, 'The Big Dipper'],
    [5.8, 'The faintest stars'],
  ];
/** How faint a star may be for eyes to find it, minute by minute. */
function chart(w) {
  const x = min => (min / LONG) * WIDE,
    y = mag => ((mag + 5) / 12) * (HIGH - FOOT),
    line = Array.from({ length: 181 }, (_, i) => (i / 180) ** 2 * LONG).map(min => `${x(min).toFixed(1)} ${y(faintestAfter(min * MIN)).toFixed(1)}`),
    now = (w.t - w.dark) / MIN,
    milky = 17;
  return `<svg class="curve" viewBox="0 0 ${WIDE} ${HIGH}" role="img" aria-label="How faint a star may be for you to see it, in the first 45 minutes of darkness. At first only Venus is bright enough, after two minutes the stars of the Big Dipper are, and after half an hour the faintest stars.">
    ${LEVELS.map(([mag, name]) => `<path class="level" d="M0 ${y(mag).toFixed(1)}H${WIDE}"/><text x="${WIDE}" y="${(y(mag) - 5).toFixed(1)}" text-anchor="end">${name}</text>`).join('')}
    <path class="light" d="M${line.join('L')}"/>
    <path class="level" d="M${x(milky).toFixed(1)} ${y(-3.4).toFixed(1)}V${y(faintestAfter(milky * MIN)).toFixed(1)}"/><text x="${(x(milky) + 6).toFixed(1)}" y="${y(-2.7).toFixed(1)}">Milky Way</text>
    ${[10, 20, 30, 40].map(n => `<text x="${x(n).toFixed(1)}" y="${HIGH - 4}" text-anchor="middle">${n} min</text>`).join('')}
    ${now > 0 && now < LONG ? `<circle class="now" cx="${x(now).toFixed(1)}" cy="${y(faintestAfter(now * MIN)).toFixed(1)}" r="5.5"/>` : ''}</svg>`;
}
/** What there is to see, and when. The one that is on the picture now has a dot. */
function stages(w) {
  const see = about().SEE?.[w.way] ?? {},
    when = from => (w.way === 'here' ? clock.time(w.off + from * 1000) : shortly(from));
  return `<ul class="rows marked">${w.stages
    .filter(([key]) => see[key])
    .map(([key, from, best]) => {
      const [name, text = ''] = see[wordsFor(w, key)];
      return `<li><button data-do="sunless:${sunlessWhat({ way: w.way, at: best })}"${key === w.stage && !waits(w) ? ' aria-current="true"' : ''}><b>${name}</b><em>${when(from)}</em>${text ? `<span>${esc(text)}</span>` : ''}</button></li>`;
    })
    .join('')}</ul>`;
}
/** When the Moon and each planet go dark in our sky, compared to the Sun. */
function later(w) {
  const dark = goesDark('sun', w.off);
  return facts(
    BORROWERS.map(key => [key, goesDark(key, w.off) - dark])
      .sort((a, b) => a[1] - b[1])
      .map(([key, s]) => [NAMES[key], `${key === 'moon' ? `${s.toFixed(1)} s` : shortly(s)} later`]),
  );
}
/** Whether the Moon is up where it is night. */
const moonlit = w => angle(unit(sub(planet('moon', w.off), earth(w.off))), sunward(w)) * DEG > 60;
export function sunless() {
  const w = state.sunless,
    t = texts(),
    { city } = { city: w.place.name },
    day = dayOf(w),
    cold = `<h3>How cold it would get</h3>${story(...t.cold)}<h3>Can that happen?</h3>${story(...t.can)}`,
    from = t.from.filter(([, , , needed = w.way]) => needed.includes(w.way)),
    end = `<h3>How right is this?</h3>${story(...(t.how[w.way] ?? []), t.before)}${from.length ? `<h3>Where this comes from</h3>${doors(from)}` : ''}`,
    head = `${toExplore}<h2>${TITLE}</h2>${soft(esc(w.way === 'here' ? `Over ${city}, ${day || 'today'} at ${clock.time(w.off)}` : w.way === 'gone' ? 'And its pull goes with it' : 'Seen from outside'))}
    ${story(...(t.text[w.way] ?? []).map(text => fill(text, { city })))}
    ${waysOf(w).map(([what, name], i) => button(name, `sunless:do:${what}`, i > 0)).join('')}`;
  if (w.way === 'gone') {
    const ours = unit(leaves('earth', w.off).way);
    return [
      TITLE,
      `${head}
      <h3>What happens when</h3>${stages(w)}
      <h3>Where would we go?</h3>${story(fill(t.where, { to: toward(ours), half: toward(mul(ours, -1)) }))}
      <h3>How fast each of them goes</h3>${facts(['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'].map(key => [NAMES[key] ?? 'The Earth', `${len(leaves(key, w.off).way).toFixed(1)} km/s`]))}${story(t.galaxies)}
      ${end}`,
    ];
  }
  if (w.way === 'outside') return [TITLE, `${head}<h3>Where it goes out, and when</h3>${stages(w)}<h3>And in our sky?</h3>${story(t.later)}${later(w)}${cold}${end}`];
  return [
    TITLE,
    `${head}
    <h3>What you see, and when</h3>${stages(w)}<p style="margin-top:12px">${link('From another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    <h3>What your eyes can do</h3>${chart(w)}${story(t.eyes)}
    <h3>The Moon and the planets</h3>${story(t.later)}${later(w)}${story(moonlit(w) && fill(t.night, { moon: (goesDark('moon', w.off) - goesDark('sun', w.off)).toFixed(1), city }), t.wind)}
    ${cold}${end}`,
  ];
}
