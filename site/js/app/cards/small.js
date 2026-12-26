// What the card says about small worlds: all of them side by side, one of them, a place on it, or one that stands on the visitor's city.
import { state, scene, narrow } from '../state.js';
import { time } from '../time.js';
import { known } from '../know.js';
import { inStars } from '../webb.js';
import { canStand, files, lightNow, pageOf } from '../small.js';
import { outlineOf, scaleDrawing } from './scale.js';
import { BODIES, C, earth, planet } from '../../astro.js';
import { SHAPED, dayOf, escapeFrom, fallOf, leap, massOf, placeOf, pullOf, weightOn, yearOf } from '../../small.js';
import { WORLDS } from '../../jump.js';
import { DEG, dot, len, mul, sub, toSky, unit } from '../../math.js';
import { count, distance, lasting, num, sizeIn, upper } from '../../words.js';
import { esc, soft, story, link, button, back, toExplore, rows, facts, placeForm } from './parts.js';

const TITLE = 'Small worlds',
  /** So many of the places on a world are in its list until somebody asks for all of them. */
  SOME = 8,
  the = key => BODIES[key].name.replace('The ', 'the '),
  escaped = list => list.filter(Boolean).map(([what, value]) => [what, value && esc(value)]);

export function small() {
  const texts = known.about?.small,
    c = state.small;
  if (!files.all || !texts || !c || c.waiting)
    return [TITLE, `<h2>${TITLE}</h2>${files.trouble ? `${soft('The list isn’t answering.')}${button('Try again', 'smalls:again')}` : soft('Fetching the list…')}`];
  return !c.world ? all(texts) : c.view === 'here' ? onCity(c, texts) : c.place !== null ? spot(c, texts) : one(c, texts);
}

// --- Pieces ----------------------------------------------------------------------------------------------------------------

/** Its real outline, as a little picture. */
function outline({ line }) {
  const { high, path } = outlineOf(line);
  return `<svg viewBox="0 0 1 ${high}" aria-hidden="true"><path transform="matrix(1 0 0 -1 0 ${high})" d="${path}"/></svg>`;
}
/** A list of worlds with their outlines. `more` is a line about each. */
const shapes = (list, more, page = w => w.key) =>
  `<ul class="rows shapes">${list.map(w => `<li><button data-do="small:${page(w)}">${outline(w)}<b>${esc(w.name)}</b><em>${sizeIn(w.long)}</em><span>${esc(more(w))}</span></button></li>`).join('')}</ul>`;
/** Those that go around one of them, or around the same one, if it goes around another itself. */
const companionsOf = w => [...files.all.values()].filter(o => o !== w && o.beside === w.key);
/** How the download of a shape is going, and what to do if it failed. */
function progress(key) {
  const { model, share, whole, trouble } = scene.small.progressOf(key);
  if (trouble)
    return trouble.kind === 'graphics'
      ? soft('Your browser could not draw this one.')
      : `<p class="soft" style="margin-top:12px">${model ? 'The sharper pictures of it' : 'Its shape'} didn’t arrive.</p>${button('Try again', 'smalls:again')}`;
  if (whole) return '';
  const part = Math.round(share * 20) * 5; // in steps, or the card would be written again all the time
  return `<p class="soft" style="margin-top:12px">${model ? 'Getting sharper' : 'Fetching its shape'}… ${part ? `${part}%` : ''}</p>`;
}

// --- All of them -------------------------------------------------------------------------------------------------------------

const GROUPS = [
  ['near', 'Near the Earth'],
  ['belt', 'Between Mars and Jupiter'],
  ['comet', 'Comets'],
  ['moon', 'Little moons'],
  ['far', 'Beyond Neptune'],
];
/** A few of different sizes, to put on a city. */
const GUESTS = ['67p', 'halley', 'deimos', 'eros', 'arrokoth', 'ida', 'vesta', 'ceres'];

function all(texts) {
  const { riding } = state.small,
    list = [...files.all.values()],
    /** What goes around another one comes right after it. */
    group = kind => list.filter(w => w.kind === kind && !w.beside).flatMap(w => [w, ...companionsOf(w)]),
    more = w => texts.STORY[w.key][0];
  return [
    TITLE,
    `${toExplore}<h2>${TITLE}</h2>
    <p>These are the real shapes of ${num(list.length)} asteroids, comets and little moons, side by side at true scale. The smallest is no longer than a bus, and Ceres, the largest, is as wide as France.</p>
    ${progress('row')}${button(riding ? 'Stop' : 'Ride along the row', 'smalls:ride')}${button('Surprise me', 'smalls:lucky', true)}
    <h3>How large is that really?</h3>
    <p>Put one of them on ${esc(state.place.name)}.</p>
    <p class="links" style="margin-top:7px">${GUESTS.map(key => link(esc(files.all.get(key).name.split('–')[0]), `small:${key}/here`)).join('')}</p>
    ${GROUPS.map(([kind, name]) => `<h3>${name}</h3>${shapes(group(kind), more)}`).join('')}
    <h3>How true this is</h3>
    <p>Most of these shapes were measured from close by, by craft that flew past or went around. Others are from radar, from large telescopes, or from how the light of a dot goes up and down as it turns. Each page says which.</p>
    <p>The large hills and craters are real. Small stones and pits are made up, so that the ground doesn’t blur when you come close.</p>`,
  ];
}

// --- One of them -------------------------------------------------------------------------------------------------------------

/** What it is, in a few words. */
const sortOfWorld = w =>
  w.of
    ? `A moon of ${the(w.of)}`
    : w.beside
      ? `The moon of ${files.all.get(w.beside).name}`.replace('The moon of 2001 SN263', 'A moon of 2001 SN263')
      : { near: 'An asteroid that comes near the Earth', belt: 'An asteroid between Mars and Jupiter', comet: 'The core of a comet', far: 'A world beyond Neptune' }[w.kind];
/** "33 × 17 × 12 km" */
function sizes(w) {
  const all = [...(w.sides ?? w.size)].sort((a, b) => b - a),
    meters = all[0] < 0.9995,
    digits = v => (meters ? num(Number((v * 1000).toPrecision(2))) : all[0] < 9.95 ? v.toFixed(1) : num(Math.round(v)));
  return `${all.map(digits).join(' × ')} ${meters ? 'm' : 'km'}`;
}
const roundOf = w => {
  const days = yearOf(w) / 864e5;
  return days > 1000 ? `${(days / 365.25).toFixed(days > 36525 ? 0 : 1)} years` : lasting(days * 86400);
};

function size(w) {
  const { svg, names } = scaleDrawing(w.long * 1000, w.long * 1000, outlineOf(w.line), w.name);
  return `<h3>How large it is</h3>${svg}<p class="soft">${upper(sizeIn(w.long))} from end to end, next to ${names}.</p>
    ${canStand(w) ? button(`Put it on ${esc(state.place.name)}`, `small:${w.key}/here`, true) : ''}`;
}
/** How its light goes up and down. The strip below the picture draws the line. */
function light(w) {
  const now = lightNow();
  if (!now || w.of) return '';
  const least = Math.round(now.least * 100),
    long = Math.max(...w.size) / Math.min(...w.size) > 1.35;
  return `<h3>Its light, seen from here</h3>
    <p>In a telescope it is only a dot. But the dot gets brighter and fainter as ${w.name} turns${least > 92 ? ', if only a little, because it looks much the same from all sides' : long ? ', because we see it now from its long side, and then from the end' : ''}. ${least > 92 ? '' : `At its faintest it gives ${least}% of its best light. `}The yellow line at the bottom shows how that goes.</p>
    <p>This is how the shapes of thousands of asteroids are found that no craft has ever been to.</p>`;
}
const weigh = kg => (kg < 0.00095 ? 'less than a gram' : kg < 0.95 ? `${Number((kg * 1000).toPrecision(2))} ${kg < 0.0015 ? 'gram' : 'grams'}` : `${kg.toFixed(1)} kg`);
/** What gets you away from there for good, in km an hour. */
const AWAY = [
  [3.8, 'A slow walk'],
  [11.4, 'A slow run'],
  [28, 'A bicycle and a ramp'],
  [130, 'A car and a ramp'],
  [330, 'A fast train and a ramp'],
];
/** What it would be like to stand on it. */
function onIt(w) {
  const { pull, lost } = pullOf(w),
    up = leap(w),
    out = escapeFrom(w) * 3.6,
    ride = AWAY.find(([most]) => out < most)?.[1],
    speed = `${out < 9.95 ? out.toFixed(1) : num(Number(out.toPrecision(2)))} km an hour`;
  return `<h3>If you stood on it</h3>${story(
    `${massOf(w).known ? 'Somebody' : 'Nobody has weighed it. Going by others of its kind, somebody'} who weighs 70 kg here would weigh ${weigh(weightOn(w))} there. A stone that you drop from as high as your eyes would take ${lasting(fallOf(w))} to reach the ground.`,
    lost > pull
      ? 'But it turns so fast that at its equator nothing stays on the ground. You would drift off at once.'
      : up
        ? `A jump that takes you 40 centimeters up here would take you ${sizeIn(up.high / 1000)} up there, and ${lasting(up.seconds)} would go by until you are back. ${ride ? `${ride} would be enough to leave for good: that takes ${speed}.` : `To leave for good, you would need ${speed}.`}`
        : `Don’t jump. You would never come back down, because ${ride.toLowerCase()} is enough to leave for good: that takes only ${speed}.`,
  )}`;
}
/** Where it is at the moment that the clock shows. */
function whereItIs(w) {
  const { ms } = time,
    at = placeOf(files.all, w, ms),
    way = sub(at, earth(ms)),
    home = w.of ? planet(w.of, ms) : w.beside ? placeOf(files.all, files.all.get(w.beside), ms) : null,
    name = w.of ? the(w.of) : w.beside && files.all.get(w.beside).name;
  return `<h3>At this moment</h3>${facts(
    escaped([
      home && [`From ${name}`, w.of ? distance(len(sub(at, home))) : sizeIn(len(sub(at, home)))],
      ['From the Earth', distance(len(way))],
      ['Light takes', lasting(len(way) / C)],
      ['From the Sun', distance(len(at))],
      ['In our sky', inStars(toSky(way))],
    ]),
  )}`;
}
/** Its places: those with a story first, and then from the largest to the smallest. */
function placesOn(w, texts, but = null) {
  const told = Object.keys(texts.PLACES[w.key] ?? {}),
    turn = ({ n: [name] }) => (told.includes(name) ? told.indexOf(name) : told.length),
    names = (w.names ?? []).map((n, i) => ({ n, i })).filter(({ i }) => i !== but).sort((a, b) => turn(a) - turn(b)),
    { every } = state.small;
  if (!names.length) return '';
  const row = ({ n: [name, , , wide, code], i }) => [`small:${esc(pageOf(w, i))}`, esc(name), wide ? sizeIn(wide) : '', code === 'AA' ? '' : esc(upper(texts.sortOf(code)))];
  return `<h3>${but === null ? `${names.length === 1 ? 'A place' : 'Places'} on it` : `More on ${esc(w.name)}`}</h3>${but === null && texts.NAMES[w.key] ? soft(esc(texts.NAMES[w.key])) : ''}${rows(names.slice(0, every ? undefined : SOME).map(row))}
    ${names.length > SOME ? `<p>${link(every ? 'Show fewer' : `Show all ${num(names.length)}`, 'smalls:every')}</p>` : ''}`;
}
/** Where else there is something about it. */
function elsewhere(w) {
  const comet = Object.keys(SHAPED.comets).find(key => SHAPED.comets[key] === w.key),
    { number } = w;
  return [
    WORLDS.some(j => j.key === w.key) && button('Jump on it', `jump:${w.key}`, true),
    w.key === 'apophis' && button('Stand on it while the Earth passes', 'aboard:', true) + button('Watch it pass the Earth in 2029', 'flyby:99942', true),
    comet && button('See its path and its tails', `comet:${comet}`, true),
    number && button('See its path around the Sun', `flybys:path:${number}`, true),
    w.key === 'ky26' && button('See its path around the Sun', 'flybys:path:1998 KY26', true),
    w.of && button(`Go to ${the(w.of)}`, `world:${w.of}`, true),
  ]
    .filter(Boolean)
    .join('');
}
/** The next smaller and the next larger one. */
function neighbors(w, texts) {
  const list = [...files.all.values()],
    i = list.indexOf(w);
  return `<h3>Next to it in the row</h3>${shapes([list[i - 1], list[i + 1]].filter(Boolean), n => texts.STORY[n.key][0])}`;
}

function one(c, texts) {
  const w = c.world,
    moons = companionsOf(w),
    home = w.beside && files.all.get(w.beside),
    seen = texts.SEEN[w.key] ?? 'visit',
    line = n => texts.STORY[n.key][0];
  return [
    w.name,
    `${back('All small worlds')}<h2>${esc(w.name)}</h2>${soft(esc(sortOfWorld(w)))}
    ${story(texts.STORY[w.key][1])}
    ${progress(w.key)}${scene.small.progressOf(w.key).ground ? button(c.view === 'low' ? 'Step back' : 'Fly low over it', 'smalls:low') : ''}
    ${size(w)}
    ${facts(
      escaped([
        ['Size', sizes(w)],
        ['One turn', w.turn.held ? 'As long as a round' : `${lasting(dayOf(w) / 1000)}${w.turn.wobble ? ', and it tumbles' : ''}`],
        [w.of ? `Around ${the(w.of)}` : home ? `Around ${home.name}` : 'Around the Sun', roundOf(w)],
        w.light && ['Light that it throws back', texts.darkWords(w.light)],
      ]),
    )}
    ${moons.length || home ? `<h3>${home ? 'It goes around' : moons.length === 1 ? 'Its moon' : `Its ${count(moons.length, 'moon').toLowerCase()}`}</h3>${shapes(home ? [home] : moons, line)}` : ''}
    ${light(w)}
    ${onIt(w)}
    ${placesOn(w, texts)}
    ${whereItIs(w)}${elsewhere(w)}
    <h3>How true this is</h3><p>${esc(texts.KNOWN[seen])}.${texts.MADE[w.key] ? ` ${esc(texts.MADE[w.key])}.` : ''} The smallest stones and pits are made up, so that the ground doesn’t blur when you come close.</p>
    ${neighbors(w, texts)}`,
  ];
}

// --- A place on one of them ------------------------------------------------------------------------------------------------

function spot(c, texts) {
  const w = c.world,
    [name, lon, lat, wide, code] = w.names[c.place],
    { ms } = time,
    high = Math.asin(dot(scene.small.toward(w.key, lon, lat, ms), unit(mul(placeOf(files.all, w, ms), -1)))) * DEG,
    word = texts.WORDS[code],
    degrees = (x, plus, minus) => `${Math.abs(x).toFixed(0)}° ${x < 0 ? minus : plus}`;
  return [
    name,
    `${back(esc(w.name))}<h2>${esc(name)}</h2>${soft(esc(`${upper(texts.sortOf(code))} on ${w.name}${wide ? `, ${sizeIn(wide)} ${code === 'AA' ? 'wide' : 'long'}` : ''}`))}
    ${progress(w.key)}
    ${story(texts.PLACES[w.key]?.[name], `${texts.NAMES[w.key] ?? ''}${word && name.includes(word[0]) ? ` ${word[0]} is Latin for ${word[1]}.` : ''}`)}
    ${facts(
      escaped([
        ['Position', `${degrees(lat, 'north', 'south')}, ${degrees(((lon + 540) % 360) - 180, 'east', 'west')}`],
        ['The Sun', high > 0 ? `${Math.max(1, Math.round(high))}° above the horizon` : 'Below the horizon'],
        wide > w.r * 0.5 && ['How large', `${num((wide / (w.r * 2)) * 100)}% as wide as ${w.name} itself`],
      ]),
    )}
    ${button(`See all of ${esc(w.name)}`, `small:${w.key}`)}
    ${placesOn(w, texts, c.place)}`,
  ];
}

// --- On the visitor's city ---------------------------------------------------------------------------------------------------

function onCity(c, texts) {
  const w = c.world,
    { name } = state.place,
    high = w.size[2],
    far = len(sub(placeOf(files.all, w, Date.now()), earth(Date.now())));
  return [
    `${w.name} on ${name}`,
    `${back(esc(w.name))}<h2>${esc(w.name)} on ${esc(name)}</h2>
    <p>This is how large it is: ${sizeIn(w.long)} from end to end, and ${sizeIn(high)} high. ${texts.highWords(high)}</p>
    <p>It only stands here to compare. The real one is ${distance(far)} away.</p>
    ${progress(w.key)}<p style="margin-top:12px">${link('Put it on another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    <h3>Try another</h3>${shapes(GUESTS.filter(key => key !== w.key).map(key => files.all.get(key)), n => texts.STORY[n.key][0], n => `${n.key}/here`)}
    <h3>How true this is</h3><p>Its size, its shape and its shadow are true. It lies on its side, the long way from west to east, and its color is brighter than it would be.</p>`,
  ];
}

// --- One line for the picture ----------------------------------------------------------------------------------------------

export function saySmall() {
  const texts = known.about?.small,
    c = state.small;
  if (!files.all || !texts || !c || c.waiting) return '';
  const { world: w, view, place } = c;
  if (!w) return narrow() ? 'Real shapes, at true scale.' : `${num(files.all.size)} small worlds, side by side at true scale.`;
  if (view === 'here') return `${w.name} on ${state.place.name}, at its true size.`;
  if (place !== null) {
    const [name, , , wide, code] = w.names[place];
    return `${name} is ${texts.sortOf(code)}${wide ? `, ${sizeIn(wide)} ${code === 'AA' ? 'wide' : 'long'}` : ''}.`;
  }
  return texts.STORY[w.key][0];
}
