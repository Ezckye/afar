// What the card says about the asteroids: all that are known, one kind of them, and any one by itself.
import { state, scene, narrow } from '../state.js';
import { time, clock, DAY, HOUR } from '../time.js';
import { known } from '../know.js';
import { inStars } from '../webb.js';
import { calledAt, calledBy, files, wanted } from '../rockfiles.js';
import { KINDS, howMany, isKind, knownBy, whenThere } from '../rocks.js';
import { passOf } from '../flybys.js';
import { SHAPED } from '../../small.js';
import { AU, C, earth } from '../../astro.js';
import { GROUPS } from '../../rocks.js';
import { COLORS } from '../../scene/rocks.js';
import { angle, len, sub, toSky } from '../../math.js';
import { distance, lasting, num } from '../../words.js';
import { esc, soft, story, link, button, back, toExplore, rows, facts } from './parts.js';

const TITLE = 'Every known asteroid',
  escaped = list => list.map(([what, value]) => [what, esc(value)]);

export function rock({ rock: what }) {
  const { about } = files,
    texts = known.about?.rocks;
  if (!about || !texts)
    return [TITLE, `<h2>${TITLE}</h2>${files.trouble ? `${soft('The list isn’t answering.')}${button('Try again', 'rocks:again')}` : soft('Fetching the list…')}`];
  return what === 'all' ? everyone(about, texts) : isKind(what) ? kind(what, about, texts) : one(texts);
}

// --- All of them ---------------------------------------------------------------------------------------------------------

/** What to call one of those in our stories, by its number or by its first name. The list may be older than the name. */
function titleOf(who, texts) {
  const n = files.names?.places.get(who);
  return n === undefined ? (texts.LATELY[who] ?? (typeof who === 'string' ? who : `Asteroid ${who}`)) : calledAt(n);
}
/** Some of them, with a line about each. */
const members = (list, texts) =>
  rows(list.map(who => [`rocks:go:${who}`, esc(titleOf(who, texts)), texts.widthKnown(who), texts.NOTABLE[who][0]]));

const box = (name, on, text) => `<label><input type="checkbox" data-${name} ${on ? 'checked' : ''}>${text}</label>`,
  dot = kind => `<i style="background:rgb(${COLORS[kind].map(c => Math.round(c * 255))})"></i>`;
/** The two ways to see the order in them, and what each of them shows. */
function boxes(texts) {
  const { round } = scene.rocks,
    { turn } = state.rocks;
  return `<h3>See how they keep step with Jupiter</h3><div class="checks">${box('round', round, 'Make their paths round')}${box('turn', turn, 'Turn along with Jupiter')}</div>
  ${round ? soft(texts.ROUND) : ''}${turn ? soft(texts.TURNING) : ''}`;
}
/** How far along we are with getting them. */
function progress(about) {
  const { count } = scene.rocks,
    goal = wanted();
  if (files.trouble) return `${soft(`Only ${num(count)} of them got here.`)}${button('Get the others', 'rocks:again', true)}`;
  if (count < goal) return soft(`${num(count)} of ${num(goal)} are here so far.`);
  if (goal < about.count) return soft(`${num(count)} of them are in the picture, to be easy on your device. ${link('Show all of them', 'rocks:all')}`);
  return '';
}

function everyone(about, texts) {
  const { playing } = state.rocks ?? {},
    now = Date.parse(about.at),
    lately = knownBy(now) - knownBy(now - 365 * DAY);
  return [
    TITLE,
    `${toExplore}<h2>${num(about.known)} asteroids</h2>
    <p>Every dot is a real one, on its own path around the Sun. These are all that people have found since the first, on New Year’s Day of 1801. Press any of them to see what it is, and who found it.</p>
    ${progress(about)}
    ${button(playing ? 'Stop' : 'Watch them being found', 'rocks:find')}${button('Pick one for me', 'rocks:lucky', true)}
    <h3>Is there one with your name?</h3>
    <div class="field"><input id="rockname" type="text" placeholder="A name or a number" aria-label="The name or the number of an asteroid" autocomplete="off" spellcheck="false" enterkeyhint="go"></div><div class="choices"></div>
    <p class="soft" style="margin-top:9px">${num(about.named)} of them have a name. Whoever finds one may suggest it.</p>
    <h3>What the colors mean</h3>${rows(KINDS.map(kind => [`rock:${kind}`, `${dot(kind)}${texts.KIND[kind].name}`, num(howMany(kind)), texts.KIND[kind].short]))}
    ${boxes(texts)}
    <h3>Worth a visit</h3>${members(texts.VISITS, texts)}
    ${texts.MORE.map(([title, list]) => `<h3>${title}</h3><p class="links">${list.map(who => link(esc(titleOf(who, texts)), `rocks:go:${who}`)).join('')}</p>`).join('')}
    ${about.top.length ? `<h3>Who found the most</h3>${facts(escaped(texts.finders(about.top).slice(0, 7)))}${soft('Only those that have a number are counted here.')}` : ''}
    ${lately > 100 ? `<p>About ${num(+lately.toPrecision(2))} of them were found in the last twelve months.</p>` : ''}
    <h3>How true this is</h3>
    <p>The dots are far too large, or you would see nothing at all. Today they are within about a million km of where the rocks really are. In other years they are less exact, because the pull of the planets is left out.</p>
    ${soft(`The paths are from the Minor Planet Center, as of ${clock.long(now)}, and the sizes from NASA’s Jet Propulsion Laboratory.`)}`,
  ];
}

// --- One kind --------------------------------------------------------------------------------------------------------------

function kind(which, about, texts) {
  const { name, text, members: some } = texts.KIND[which];
  return [
    name,
    `${back()}<h2>${dot(which)}${name}</h2>${soft(`${num(howMany(which))} of ${num(about.known)} asteroids`)}
    ${story(...text, which === 'near' && texts.watched(about.risks))}
    ${which === 'near' ? button('See them pass the Earth', 'flyby:all') : ''}${button('Pick one for me', 'rocks:lucky', true)}
    ${['belt', 'hilda', 'ahead'].includes(which) ? boxes(texts) : ''}
    <h3>Some of them</h3>${members(some, texts)}`,
  ];
}

// --- One of them -----------------------------------------------------------------------------------------------------------

const isNow = () => Math.abs(time.ms - Date.now()) < 2 * HOUR,
  /** For those that come so close to the Earth that we have their path past it. */
  WATCH = { pass: 'Watch it pass the Earth', hit: 'Watch it hit the Earth', moon: 'Watch it go around the Earth' };
/** Where it is at the moment that the clock shows. */
function whereItIs({ H }, path, texts) {
  const { ms } = time,
    at = scene.rocks.at(path, ms),
    way = sub(at, earth(ms)),
    [far, sun] = [len(way), len(at)],
    speed = 29.7847 * Math.sqrt((2 * AU) / sun - 1 / path.a);
  return [
    ['From the Earth', distance(far)],
    ['Light takes', lasting(far / C)],
    ['From the Sun', distance(sun)],
    ['Speed', `${speed.toFixed(1)} km a second`],
    ['In our sky', inStars(toSky(way))],
    ['How to see it', H !== null && texts.seenWith(texts.brightnessOf(H, sun / AU, far / AU, angle(at, way)))],
  ];
}
/** Where the astronomers' own pages about it are. */
const pages = who => {
  const id = encodeURIComponent(who.number || who.first);
  return `<p style="margin-top:13px">More at <a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${id}" target="_blank" rel="noopener">NASA’s Jet Propulsion Laboratory</a> and the <a href="https://www.minorplanetcenter.net/db_search/show_object?object_id=${id}" target="_blank" rel="noopener">Minor Planet Center</a></p>`;
};

function one(texts) {
  const { who, path, lost } = state.rocks ?? {};
  if (!who || !path)
    return ['Asteroid', `${back()}<h2>${esc(scene.rocks.chosen?.name || 'One of them')}</h2>${lost ? `${soft('The list isn’t answering.')}${button('Try again', 'rocks:meet')}` : soft('Looking it up…')}`];
  const name = calledBy(who),
    { text, found, facts: list } = texts.describe(who, path, GROUPS[path.group]),
    how = texts.lostness(who),
    group = GROUPS[path.group] === 'behind' ? 'ahead' : GROUPS[path.group],
    near = passOf(who),
    shape = SHAPED.rocks[who.number || who.first],
    numbered = who.number ? `Asteroid ${who.number}${who.first && who.first !== name ? `, first called ${who.first}` : ''}` : '';
  return [
    name,
    `${back()}<h2>${esc(name)}</h2>${who.name && numbered ? soft(esc(numbered)) : ''}
    ${story(...text)}
    ${who.number === 134340 ? button('Fly up to Pluto', 'world:pluto') : ''}${shape ? button('See it up close', `small:${shape}`) : ''}${near ? button(WATCH[near.kind] ?? WATCH.pass, `flyby:${esc(near.pass.des)}`, !!shape) : ''}
    ${how === 'lost' || how === 'gone' ? '' : `<h3>${isNow() ? 'Right now' : `On ${clock.date(time.ms)}`}</h3>${facts(escaped(whereItIs(who, path, texts)))}`}
    <h3>What we know</h3>${facts(escaped(list))}
    <h3>How it was found</h3>${story(...found)}
    ${button('Pick another', 'rocks:lucky', true)}${button(texts.KIND[group].name, `rock:${group}`, true)}
    ${pages(who)}`,
  ];
}

// --- One line for the picture ----------------------------------------------------------------------------------------------

const yearAt = ms => 1970 + ms / (365.2425 * DAY);
export function sayRocks(what) {
  const { rocks } = state,
    { about } = files,
    texts = known.about?.rocks;
  if (!rocks || !about || !texts) return '';
  if (rocks.by !== null) {
    const n = knownBy(rocks.by),
      since = yearAt(rocks.by) - yearAt(whenThere(1e6));
    return `${n === 1 ? 'One asteroid' : `${num(n)} asteroids`}. ${since > 0 && since < 0.9 ? 'That makes a million.' : texts.momentAt(yearAt(rocks.by))}`;
  }
  if (scene.rocks.round && !rocks.path) return texts.ROUND_SAYS;
  if (rocks.turn && !rocks.path) return texts.TURNING_SAYS;
  if (what === 'all') return `${num(about.known)} asteroids are known.${narrow() || rocks.done ? '' : ' Press any of them.'}`;
  if (isKind(what)) return texts.KIND[what].say;
  const { who, path } = rocks;
  if (!who || !path) return '';
  const how = texts.lostness(who),
    name = calledBy(who);
  if (how === 'gone') return `${name} is not there any more.`;
  if (how === 'lost') return `Nobody knows where ${name} is now.`;
  return `${name}. ${texts.storyOf(who)?.[0] ?? `One round takes ${texts.yearWords(path.a)}.`}`;
}
