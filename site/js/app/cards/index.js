// Keeps the card and the big sentence up to date.
import { state, scene, onChange, reading, $ } from '../state.js';
import { time, clock, HOUR, MIN } from '../time.js';
import { fromSky } from '../../math.js';
import { C } from '../../astro.js';
import { count, esc, lasting, num, stop, unbroken, compassWord } from '../../words.js';
import { auroraTonight, darkHours, wanderers } from '../tonight.js';
import { webbAt, spotOf, subjectOf } from '../webb.js';
import { morph } from './morph.js';
import { tied } from './parts.js';
import * as views from './views.js';
import * as things from './things.js';
import { sayEclipse } from './eclipse.js';
import { sayBeside } from './beside.js';
import { sayYears } from './years.js';
import { sayShower } from './showers.js';
import { sayNow } from './restless.js';
import { sayQuake } from './quakes.js';
import { sayCyclone } from './cyclones.js';
import { sayVolcano } from './volcanoes.js';
import { sayBerg } from './ice.js';
import { sayShape, sayStar, sayStars } from './among.js';
import { sayBorn } from './born.js';
import { sayExo } from './exo.js';
import { sayRocks } from './rocks.js';
import { sayFlybys } from './flybys.js';
import { sayComets } from './comets.js';
import { saySmall } from './small.js';
import { sayHoles } from './holes.js';
import { sayGalaxies } from './galaxies.js';
import { sayCrash } from './collide.js';
import { saySwap } from './swap.js';
import { saySuns } from './suns.js';
import { sayEcho } from './echo.js';
import { sayJump } from './jump.js';
import { sayMine } from './mine.js';
import { outOfMine } from '../mine.js';
import { sayWords } from './words.js';
import { sayRipples } from './ripples.js';
import { sayToss } from './toss.js';
import { sayElsewhere } from './elsewhere.js';
import { sayThrough } from './through.js';
import { sayLife } from './life.js';
import { sayRings } from './rings.js';
import { sayLights } from './lights.js';
import { sayBurst } from './burst.js';
import { sayUmbra } from './umbra.js';
import { sayBoost } from './boost.js';
import { sayEyes } from './eyes.js';
import { saySunless } from './sunless.js';
import { sayAboard } from './aboard.js';
import { sayPostcard } from './postcard.js';
import { sayOutward } from './outward.js';
import { saySpotted } from './spotted.js';
import { sayFulls } from './fulls.js';
import { sayHeart } from './heart.js';
import { sayGrains } from './grains.js';
import { sayVisitor } from './visitor.js';
import { sayMirror } from './mirror.js';
import { sayLoose } from './loose.js';
import { STREET, withStreet } from './street.js';
import { sayLiftoffSoon, sayLiftoffs } from './liftoffs.js';
import { sayRide } from './ride.js';
import { tourCard, touring, tourLine } from './tour.js';
import { inTheNews, newsCard, newsLine } from './news.js';
import { years } from '../years.js';
import { moment } from '../../moment.js';

const inside = $('#card .inside'),
  grip = $('#card .grip'),
  says = $('#says');
let shown = '',
  shownAt = 0,
  page = ''; // which of the news is in the card, if any

/** What the views are called in the browser's list of pages. None of them says where someone lives. */
const VIEWS = { overhead: '', ground: 'Tonight', out: 'Out there', stars: 'Stars', sky: 'Deep sky' };
/** The name of this page for the browser's tab, and for the list behind its back button. */
export function nameTab() {
  const over = $('dialog[open][data-address]'),
    title = (reading() && state.news.story?.title) || grip.textContent,
    name = over ? $('h2', over).textContent : state.pick?.born ? (state.pick.born === 'way' ? 'Your birthplace in space' : 'Birthday star') : state.pick || touring() || reading() ? title : VIEWS[state.view];
  document.title = name ? `${name} | Afar` : 'Afar';
}

function refresh(fresh) {
  if (!scene || !state.place) return;
  const kind = state.pick && Object.keys(state.pick)[0],
    guide = touring() ? tourCard() : reading() ? newsCard() : null,
    [name, plain] = guide ?? (things[kind] ?? views[state.view])(state.pick ?? {}),
    [title, own] = guide || !state.street ? [name, plain] : [STREET, withStreet(plain)],
    html = tied(guide ? own : (outOfMine(state.pick) ? own.replace(/(<button class="back" data-do="back">)[^<]*/, '$1Your photo') : own) + inTheNews()),
    before = page;
  page = reading() ? `${state.news.from}/${state.news.story?.id}` : '';
  if (page && page === before) fresh = false; // it is only the picture that has changed
  shownAt = moment();
  if (grip.textContent !== title) grip.textContent = title;
  grip.dataset.page = name; // what is over the street, if there is one
  nameTab();
  speak();
  if (html === shown) return;
  const active = inside.contains(document.activeElement) ? document.activeElement : null;
  if (active?.matches('input:not([type=checkbox], [type=radio], [type=range]), select') && !fresh) return; // never pull the page out from under someone typing
  const [focus] = [...(active?.attributes ?? [])]
    .filter(a => a.name.startsWith('data-'))
    .map(({ name, value }) => ({ name, value }));
  shown = html;
  if (fresh) {
    inside.innerHTML = html;
    inside.scrollTop = 0;
  } else morph(inside, html);
  if (focus && document.activeElement?.getAttribute(focus.name) !== focus.value)
    $(`[${focus.name}="${CSS.escape(focus.value)}"]`, inside)?.focus({ preventScroll: true });
}
onChange(refresh);
/** The controls changed something the card shows. Rebuild it even if its words are the same. */
export const forget = () => {
  shown = '';
};
/** Numbers in the card go stale. Look again now and then, sooner when time is racing. */
export function keepFresh(now) {
  const quick = state.pick?.sat !== undefined || state.pick?.beside || state.pick?.years || state.pick?.hello || state.elsewhere?.phase === 'way' || state.through?.key === 'rays' || state.boost?.runs || state.eyes?.runs || state.sunless?.runs || state.loose?.runs || state.aboard?.runs || state.postcard?.runs || state.outward?.runs || state.spotted?.runs || state.fulls?.runs || time.rate > 1;
  if (now - shownAt > (quick ? 700 : 5000)) refresh(false);
}

const NICKNAME = { 'Space station': 'The space station', Tiangong: 'China’s space station' };
const SAY = {
  overhead() {
    if (state.pick) return '';
    const next = state.passes?.[0],
      aurora = auroraTonight(),
      rocket = sayLiftoffSoon();
    if (rocket) return rocket;
    if (next && next.start.ms - Date.now() < 20 * HOUR)
      return stop(`${NICKNAME[next.name] ?? next.name} crosses your sky ${clock.soon(next.start.ms)}`);
    if (aurora?.chance > 1) return `You might see the aurora from ${state.place.name} tonight.`;
    return scene.satellites.above
      ? `${num(scene.satellites.above)} satellites are above ${state.place.name} right now.`
      : '';
  },
  ground() {
    if (state.pick) return '';
    const { pass } = state;
    if (pass) return `Look ${compassWord(pass.start.az)} at ${stop(clock.time(pass.start.ms))}`;
    const night = darkHours(),
      up = wanderers(night)
        .filter(w => time.ms > w.first - 15 * MIN && time.ms < w.last + 15 * MIN)
        .map(w => w.name.replace('The Moon', 'the Moon'));
    if (!up.length) return `The sky over ${state.place.name}.`;
    const list = up.length === 1 ? up[0] : `${up.slice(0, -1).join(', ')} and ${up.at(-1)}`;
    return `${list[0].toUpperCase()}${list.slice(1)} ${up.length === 1 ? 'is' : 'are'} up.`;
  },
  out() {
    const { pick, replay } = state,
      storm = views.coming(time.ms)[0];
    if (pick?.craft) {
      const c = scene.signals.fleet.byKey.get(pick.craft),
        km = scene.signals.distance(c, time.ms);
      return km > 60 * C ? `Light takes ${lasting(km / C)} to reach ${c.name}.` : '';
    }
    if (pick?.hello || pick?.world || pick?.landmark) return '';
    if (replay)
      return time.ms < replay.hit
        ? 'May 2024. Eruption after eruption leaves the Sun.'
        : 'They hit together. Auroras are seen as far south as Florida and northern India.';
    if (storm)
      return `A storm left the Sun ${clock.day(storm.start)}. It ${storm.glancing ? 'may brush past' : 'should reach'} Earth ${clock.part(storm.arrives, Date.now())}.`;
    const n = views.talking().length;
    return n
      ? `The Sun is quiet. ${count(n, 'spacecraft', 'spacecraft')} ${n === 1 ? 'is' : 'are'} talking to Earth.`
      : 'The Sun is quiet.';
  },
  stars: sayStars,
  sky() {
    if (state.pick) return '';
    const visit = webbAt(time.ms);
    if (!visit) return 'Zoom in anywhere.';
    return `Webb is ${visit.turning ? 'between targets' : `looking at ${subjectOf(visit).split(',')[0]}`}. Zoom in anywhere.`;
  },
};
let speaking;
const wording = text => text.replace(/\d[\d,.]*/g, '#');
/** For some of the things that can be open. The rest leave it to the view that they are in. */
const SAY_OF = {
  beside: sayBeside,
  years: sayYears,
  now: sayNow,
  quake: sayQuake,
  cyclone: sayCyclone,
  berg: sayBerg,
  star: sayStar,
  shape: sayShape,
  born: sayBorn,
  exo: sayExo,
  rock: sayRocks,
  flyby: sayFlybys,
  comet: sayComets,
  small: saySmall,
  hole: sayHoles,
  galaxy: sayGalaxies,
  crash: sayCrash,
  swap: saySwap,
  suns: saySuns,
  echo: sayEcho,
  jump: sayJump,
  mine: sayMine,
  words: sayWords,
  ripples: sayRipples,
  toss: sayToss,
  elsewhere: sayElsewhere,
  through: sayThrough,
  life: sayLife,
  rings: sayRings,
  lights: sayLights,
  burst: sayBurst,
  umbra: sayUmbra,
  boost: sayBoost,
  eyes: sayEyes,
  sunless: saySunless,
  loose: sayLoose,
  aboard: sayAboard,
  postcard: sayPostcard,
  outward: sayOutward,
  spotted: saySpotted,
  fulls: sayFulls,
  heart: sayHeart,
  grains: sayGrains,
  visitor: sayVisitor,
  mirror: sayMirror,
  liftoff: sayLiftoffs,
  ride: sayRide,
  landmark: m => (m.number ? sayVolcano(m) : ''),
};
function sayOf(pick) {
  if (state.eclipse) return sayEclipse(state.eclipse);
  if (state.shower) return sayShower(state.shower);
  const [kind, value] = pick ? Object.entries(pick)[0] : [];
  return (SAY_OF[kind] ?? SAY[state.view])(value);
}
/** In the news, it is a headline, and who has it. On the tour, its own sentence comes first. Later the one of the page takes over, if it has any. */
function sayFor(pick) {
  if (reading() && !touring()) return newsLine();
  const { line, first } = tourLine(),
    said = first ? line : sayOf(pick) || line;
  return Array.isArray(said) ? said : [said, '']; // some have a smaller one below it
}
/** Put the right sentence on the picture. */
export function speak() {
  const visit = webbAt(time.ms),
    spot = visit && spotOf(visit);
  scene.sky.aim = spot
    ? { dir: fromSky(spot.ra, spot.dec), text: visit.turning ? 'Webb was here' : 'Webb is looking here' }
    : null;
  const [line, by] = sayFor(state.pick).map(said => said && unbroken(said)),
    text = by ? `${line}\n${by}` : line,
    before = says.dataset.text ?? '';
  if (before === text) return;
  const counting = state.pick?.born === 'way' || state.life?.playing || state.rings?.film?.runs || state.lights?.film?.runs || state.burst?.film?.runs || (state.umbra && (time.rate > 0 || state.umbra.ride?.runs)) || state.boost?.runs || !by && ((state.pick?.years && years().playing) || state.shake || state.days?.playing || state.born?.playing || state.years || state.exo?.playing || state.exo?.crossing || state.rocks?.playing || state.flybys?.playing || state.comets?.playing || state.liftoffs || (state.ride && /\d/.test(text))) || state.mine?.runs || !!state.mine?.sweep || state.toss?.phase === 'fly' || ['way', 'fade'].includes(state.elsewhere?.phase) || !!state.toss?.pull;
  says.ariaLive = counting ? 'off' : 'polite'; // nobody wants to hear every number read out
  says.dataset.text = text;
  const write = () => {
    const [line, by] = says.dataset.text.split('\n');
    says.innerHTML = `${esc(line)}${by ? `<small>${esc(by)}</small>` : ''}`;
    says.dataset.size = line.length > 100 ? 'tiny' : line.length > 66 ? 'small' : line.length > 46 ? 'medium' : 'large';
  };
  if (wording(before) === wording(text) || state.toss?.pull) {
    // Only a number has moved on, which is no reason to make the whole sentence blink. If it is just changing, this is what will be there.
    // And whoever pulls a snowball back wants to see where it goes without waiting.
    if (!says.classList.contains('changing')) write();
    return;
  }
  clearTimeout(speaking);
  says.classList.add('changing');
  speaking = setTimeout(() => {
    write();
    says.classList.remove('changing');
  }, 280);
}
