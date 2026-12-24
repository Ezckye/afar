// What the card, the big sentence and the bar over the foot of the picture say about two galaxies that collide.
import { scene, state } from '../state.js';
import { known } from '../know.js';
import { YOURS, ageOf, closingIn, moonsAcross, stageOf, yearsAt } from '../collide.js';
import { CHOICES } from '../../collide.js';
import { num, upper } from '../../words.js';
import { button, doors, facts, rows, soft, story, toExplore } from './parts.js';

const texts = () => known.about?.collide;
/** Two digits are enough: "97 million", "2.2 billion". */
const lightYears = kpc => {
  const n = +(kpc * 3261.6).toPrecision(kpc < 3 ? 1 : 2);
  return n < 995e3 ? `${num(n)} light-years` : `${+(n / 1e6).toPrecision(2)} million light-years`;
};
/** Two or three things to choose from. Each: what it does, its name, and whether it is chosen. */
const either = (label, list) =>
  `<div class="either" role="group" aria-label="${label}">${list.map(([what, name, on]) => `<button data-do="${what}" aria-pressed="${on}">${name}</button>`).join('')}</div>`;

/** All of them as small pictures to press, in the order of the pictures in art/collide.webp. */
const PICKED = ['andromeda', 'andromeda/sky', 'yours', 'rose', 'mice', 'antennae', 'penguin', 'arp-256', 'mayall', 'arp-272', 'ngc-6786', 'arp-302', 'cgcg-436-030'];
const SHORT = { andromeda: 'Andromeda', 'andromeda/sky': 'In our sky', yours: 'Your own' };
function picks(c) {
  const { PAIRS } = texts(),
    on = c.p.own ? 'yours' : c.p.here ? `andromeda${c.sky ? '/sky' : ''}` : c.p.key;
  return `<div class="picks pairs" role="group" aria-label="Which galaxies">${PICKED.map((key, i) => {
    const name = SHORT[key] ?? PAIRS.find(p => p.key === key)?.short;
    return name ? `<button data-do="crash:${key}" aria-pressed="${key === on}"><i style="--n:${i}"></i>${name}</button>` : '';
  }).join('')}</div>`;
}
/** The bar over the foot of the picture. */
export const crashBar = () => (state.crash.waiting ? [] : ['swap', picks(state.crash)]);

/** When to look, as buttons. */
function moments({ it, p, photo, sky }) {
  const { closest } = it.way,
    ago = t => ageOf(yearsAt({ it, p }, t), p);
  return rows(
    [
      p.photo && ['crashes:to:first', 'Before they met', ago(it.way.from), 'Two galaxies like many others.'],
      p.here && ['crashes:to:first', 'Today', '', sky ? 'Andromeda is there, but small.' : 'Andromeda is on its way.'],
      ['crashes:to:close', 'As close as they get', ago(closest.t), `${upper(lightYears(closest.r * it.kpc))} from one middle to the other.`],
      p.photo && ['crashes:today', 'Today', photo ? 'With the photo' : '', 'First the stars that Afar worked out, then the photo over them.'],
      it.merged !== null && ['crashes:to:one', 'When they are one', ago(it.merged), p.photo ? 'If it goes on like this. Nobody can check that.' : p.here && !sky ? 'With the Sun still in it.' : ''],
      it.merged === null && ['crashes:to:last', 'After that', ago(it.until), 'Each goes on alone.'],
    ].filter(Boolean),
  );
}
function inNumbers({ it, p }) {
  const [, heavy] = p.mass.map(m => m / p.mass[0]);
  return `${facts([
    ['Distance', `${num(+p.far.toPrecision(2))} million light-years`],
    ['Where', `In ${p.where}`],
  ])}<h3>The way that Afar found</h3>${facts([
    ['Closest', `${lightYears(it.way.closest.r * it.kpc)}, ${ageOf(yearsAt({ it, p }, it.way.closest.t), p).toLowerCase()}`],
    ['Apart today', lightYears(it.apart(0) * it.kpc)],
    ['How heavy', heavy > 0.87 && heavy < 1.15 ? 'About the same' : heavy < 1 ? `One is ${+(1 / heavy).toPrecision(2)} times the other` : `One is ${+heavy.toPrecision(2)} times the other`],
  ])}`;
}
const truth = (how, sources) => `<h3>How true this is</h3>${story(...how)}${doors(sources)}`;
/** The switches for two of the visitor's own. */
function switches(key) {
  const words = key.split('-');
  return texts()
    .SWITCHES.map(([question, names], i) => {
      const list = Object.keys(Object.values(CHOICES)[i]);
      return `<h3>${question}</h3>${either(question, list.map(w => [`crash:${words.map((v, k) => (k === i ? w : v)).join('-')}`, names[w], w === words[i]]))}`;
    })
    .join('');
}

export function crash() {
  const c = state.crash,
    title = 'Galaxies that collide';
  if (c.waiting) return [title, `${toExplore}<h2>${title}</h2>`];
  const { ALL, HOW, SOURCES, TIMED, PAIRS, OURS, COMING, SEEN, HOW_OURS, SOURCES_OURS } = texts(),
    { p, sky } = c,
    how = truth(HOW, SOURCES);
  if (c.all)
    return [
      title,
      `${toExplore}<h2>${title}</h2>${story(...ALL)}${button('Meet ours and Andromeda', 'crash:andromeda')}${button('Make your own', `crash:${YOURS}`, true)}
      <h3>Real pairs</h3>${rows(PAIRS.map(q => [`crash:${q.key}`, q.name, `${num(+q.far.toPrecision(2))} million light-years`, q.line]))}${how}`,
    ];
  if (p.own) {
    const { name, text } = texts().YOURS;
    return [name, `${toExplore}<h2>${name}</h2>${soft(texts().YOURS.line)}${switches(p.key === 'yours' ? YOURS : p.key)}${story(...text)}<h3>When to look</h3>${moments(c)}${button('Real pairs', 'crash:all', true)}${how}`];
  }
  if (p.here) {
    const to = (key, inSky) => `crash:${key}${inSky ? '/sky' : ''}`,
      name = sky ? 'Andromeda in our sky' : p.name;
    return [
      name,
      `${toExplore}<h2>${name}</h2>${story(...COMING)}
      ${either('Where you are', [[to(p.key, false), 'From outside', !sky], [to(p.key, true), 'From the Earth', sky]])}
      ${sky ? story(...SEEN) : ''}<h3>Will they meet?</h3>${either('Will they meet?', OURS.map(o => [to(o.key, sky), o.way, o.key === p.key]))}${story(p.text)}
      <h3>When to look</h3>${moments(c)}${button('Other galaxies that collide', 'crash:all', true)}${truth(HOW_OURS, SOURCES_OURS)}`,
    ];
  }
  const now = stageOf(c) === 'today';
  return [
    p.name,
    `${toExplore}<h2>${p.name}</h2>${soft(`${p.who}.`)}${story(...p.text)}
    ${now && c.photo ? either('What you see', [['crashes:photo:on', 'The photo', c.picture], ['crashes:photo:off', 'Afar’s stars', !c.picture]]) : button('Today, with the photo', 'crashes:today')}
    ${button('One after the other', 'crash:all', true)}${inNumbers(c)}<h3>When to look</h3>${moments(c)}
    ${c.photo ? doorTo(c.photo) : ''}${truth([...HOW, ...(p.timed ? [TIMED] : [])], [p.from, ...SOURCES])}`,
  ];
}
/** To the page of the photo. */
const doorTo = photo => rows([[`open:photo/${photo.tel}/${photo.id}`, 'The photo itself', photo.date.slice(0, 4), photo.title.endsWith('.') ? photo.title : `${photo.title}.`]]);

/** The sentence on the picture, and a small line under it. */
export function sayCrash() {
  const c = state.crash;
  if (c.waiting) return 'Galaxies that collide.';
  const { p, it, sky } = c,
    stage = stageOf(c);
  if (sky) {
    const moons = moonsAcross(c),
      wide = `As wide as ${moons} Moons next to each other.`;
    if (stage === 'one') return ['Our night sky after that.', 'No band of stars any more, but a glow all around.'];
    if (stage === 'before') return ['Andromeda in our night sky.', c.t < 4 ? 'Today it is wider than the Moon, but very faint.' : wide];
    if (stage === 'close') return moons >= 150 ? ['It fills half the sky.', 'Hardly any star hits another one.'] : ['As close as it comes.', wide];
    if (stage === 'back') return ['Andromeda comes back.', wide];
    return ['Andromeda after the first meeting.', it.merged === null ? 'It gets smaller again, for good.' : 'It gets smaller, until it comes back.'];
  }
  if (p.here) {
    if (stage === 'one') return ['One large galaxy.', 'And the Sun is still somewhere in it.'];
    if (stage === 'before') return ['Andromeda is coming.', `It gets closer by ${num(closingIn(c))} kilometers every second.`];
    if (stage === 'close') return it.way.closest.r < 4 ? ['They meet.', 'Hardly any star hits another one: there is too much room.'] : ['They pass each other.', `At a distance of ${lightYears(it.way.closest.r * it.kpc)}.`];
    if (it.merged === null) return ['Andromeda goes on alone.', 'And so do we.'];
    return [stage === 'back' ? 'They fall back toward each other.' : 'They fly apart again.', it.way.closest.r < 4 ? 'Both have long arms now, drawn out by the pull.' : 'But their dark matter has slowed them down.'];
  }
  if (p.own) {
    if (stage === 'one') return ['One galaxy, made of two.', 'Its last long arms fall back into it.'];
    return { before: ['Your own collision.', 'They come closer.'], close: ['Your own collision.', 'As close as they get.'], after: ['Your own collision.', 'Now you see what it has done to them.'] }[stage];
  }
  return {
    before: [`${p.name}.`, 'Long before they met.'],
    close: [`${p.name}.`, 'As close as they get.'],
    since: [`${p.name}.`, p.line],
    today: [`${p.name} today.`, c.picture && scene.pairs.pictured ? 'First worked out by Afar, then in a real photo.' : 'Worked out from nothing but its shape.'],
    after: [`${p.name}.`, 'From here on it is a guess.'],
    one: ['One galaxy, made of two.', 'If it goes on like this. Nobody can check that.'],
  }[stage];
}
