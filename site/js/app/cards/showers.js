// What the card and the big sentence say about shooting stars.
import { state } from '../state.js';
import { clock, DAY, HOUR } from '../time.js';
import { known } from '../know.js';
import { countNow, moonlit, nextGood, showersTonight, yearAhead } from '../showers.js';
import { SHOWERS, STORMS, spanOf } from '../../meteors.js';
import * as places from '../../place.js';
import { esc, soft, story, button, link, back, rows, facts } from './parts.js';
import { clockIn, num, placeInSky, upper } from '../../words.js';

/** Nobody can say exactly how many there will be, so neither do we. */
const about = n => (n < 10 ? Math.round(n) : n < 40 ? Math.round(n / 5) * 5 : n < 1000 ? Math.round(n / 10) * 10 : +n.toPrecision(2));
/** "60 an hour", "25 a minute", "20 a second" */
function often(n) {
  const [many, each] = n >= 5400 ? [n / 3600, 'a second'] : n >= 240 ? [n / 60, 'a minute'] : [n, 'an hour'];
  return `${num(about(many))} ${each}`;
}
const perHour = n => (n < 0.8 ? 'Hardly any' : `About ${num(about(n))} an hour`);
export const nameOfStorm = ({ year }) => `The storm of ${year}`;

/** Dates and times at the visitor's own place, wherever they are standing now. */
const home = () => clockIn(state.place.tz);
/** The night that a moment belongs to, by the date on which it begins. */
const nightOf = (ms, by = home()) => by.date(ms - 12 * HOUR);
/** How the Moon will be. */
function moonThen(place, ms) {
  const { el, lit } = places.moonSky(place, ms),
    much = moonlit(place, ms);
  if (el < 0) return 'Below the horizon';
  return `${Math.round(lit * 100)}% lit${much > 0.75 ? ', and it hides the faint ones' : much > 0.3 ? ', and it hides some' : ''}`;
}

/** The next ones, or all of the year's: [what it does, name, day, what to expect from here]. */
function comingUp(except, all) {
  const list = yearAhead();
  if (!list) return soft('Working out the year ahead…');
  const good = list.filter(s => s.key !== except && (all || s.best?.count >= 4));
  return rows((all ? good : good.slice(0, 5)).map(s => [`shower:${s.key}`, SHOWERS[s.key].name, nightOf(s.best?.ms ?? s.peak), expect(s)]));
}
const expect = ({ best }) => (best && best.count >= 0.8 ? `${perHour(best.count)} from ${esc(state.place.name)}` : best ? 'Hardly any from here' : 'Never rises here');
const stormRows = keys => rows(keys.map(key => [`shower:${key}`, `${SHOWERS[STORMS[key].of].name}, ${STORMS[key].year}`, often(STORMS[key].best), `Over ${STORMS[key].place.name}`]));

/** For the card about your own sky: tonight's, and the next that is worth staying up for. */
export function shootingStars() {
  const tonight = showersTonight().filter(s => s.count >= 1.5).slice(0, 2),
    next = nextGood(),
    later = next && !tonight.some(s => s.key === next.key) ? next : null;
  return `<h3>Shooting stars</h3>${
    tonight.length || later
      ? rows([
          ...tonight.map(s => [`shower:${s.key}`, SHOWERS[s.key].name, clock.time(s.ms), `${perHour(s.count)} tonight at best, ${placeInSky(s)}${moonlit(state.place, s.ms) > 0.6 ? '. The Moon hides most of them' : ''}`]),
          ...(later ? [nextRow(later)] : []),
        ])
      : soft('No shower tonight. On any night, a dark sky has a few an hour.')
  }<p>${link('Stand under the great storm of 1966', 'shower:leonids/1966')}</p>`;
}
const nextRow = s => [`shower:${s.key}`, SHOWERS[s.key].name, nightOf(s.best.ms), `${perHour(s.best.count)}, best around ${clock.time(s.best.ms)}`];
/** "tonight", "Friday night", "Jan 3": the night that a moment belongs to, in words. */
function nightIn(ms) {
  const day = home().day(ms - 12 * HOUR).replace(/^on /, '');
  return /^(today|yesterday)$/.test(day) ? 'tonight' : /\d/.test(day) ? home().short(ms - 12 * HOUR) : `${day} night`;
}
/** For the list of what is coming up: the next good night. */
export function showerAhead() {
  const next = nextGood();
  if (!next) return null;
  const { ms, count } = next.best;
  return { at: ms, row: [`shower:${next.key}`, 'Shooting stars', nightIn(ms), `${SHOWERS[next.key].name}. ${perHour(count)}, best around ${clock.time(ms)}.`] };
}

/** What a shower is from. If that is a comet that we can show, it opens it. */
const fromComet = (key, text) => (known.about.comets.BEHIND[key] ? link(text, `comet:${known.about.comets.BEHIND[key]}`) : text);
/** Small print under a button. */
const below = text => `<p class="soft" style="margin-top:12px">${text}</p>`;
const howTo = 'Lie back somewhere dark and give your eyes twenty minutes. You need nothing else.';
function ordinary({ shower, best, peak, stand }) {
  const { STORY, PARENT } = known.about?.showers ?? {},
    { key, name, speed, faint, varies } = shower,
    from = stand ?? state.place,
    [first, last] = spanOf(key, peak),
    own = Object.keys(STORMS).filter(k => STORMS[k].of === key);
  return [
    name,
    `${back('Tonight')}<h2>${name}</h2>${story(...(STORY?.[key] ?? []))}
    ${stand ? soft(`They never come up far enough over ${esc(state.place.name)}, so this is the sky over ${esc(stand.name)}.`) : ''}
    ${facts([
      ['Best night', nightOf(best.ms, clock)],
      [`From ${esc(from.name)}`, varies ? 'Next to nothing, or a surprise' : `${perHour(best.count)}, around ${clock.time(best.ms)}`],
      ['Look', upper(placeInSky(best))],
      ['The Moon', moonThen(from, best.ms)],
      ['Active', `${home().short(first)} to ${home().short(last - DAY)}`],
      ['Speed', `${speed} km a second`],
      PARENT && ['Dust from', fromComet(key, PARENT[key] ?? 'Unknown')],
    ])}
    ${button('Play that night again', 'showeragain')}
    ${below(`That is for a dark place. From the middle of a city, expect to see one in ${Math.round(faint ** 2.5)}. ${howTo}`)}
    ${own.length ? `<h3>When they fell like rain</h3>${stormRows(own)}` : ''}
    <h3>Coming up</h3>${comingUp(key)}
    ${own.length === Object.keys(STORMS).length ? '' : `<h3>Great storms</h3>${stormRows(Object.keys(STORMS).filter(k => !own.includes(k)))}`}`,
  ];
}
function great({ storm, shower, stand, best }) {
  const { STORMY, PARENT } = known.about?.showers ?? {},
    title = nameOfStorm(storm),
    from = stand ?? state.place;
  return [
    title,
    `${back('Tonight')}<h2>${title}</h2>${story(...(STORMY?.[storm.key] ?? []))}
    ${facts([
      ['At its height', clock.full(storm.ms)],
      ['Over', esc(upper(from.name))],
      ['How many', often(countNow(storm.ms))],
      ['Look', upper(placeInSky(best))],
      ['Shower', link(shower.name, `shower:${shower.key}`)],
      PARENT && ['Dust from', fromComet(shower.key, PARENT[shower.key])],
    ])}
    ${button('Play it again', 'showeragain')}
    ${below('The numbers are what one person sees. The clock runs fast at first, and at its own pace once the storm is at its height.')}
    <h3>More great storms</h3>${stormRows(Object.keys(STORMS).filter(k => k !== storm.key))}
    <h3>Coming up</h3>${comingUp()}`,
  ];
}
export function shower() {
  const { shower: show } = state;
  if (!show) return ['Shooting stars', ''];
  return show.storm ? great(show) : ordinary(show);
}

/** The big sentence, while a shower is on. */
export function sayShower({ storm, stand, shower }) {
  const n = countNow(),
    where = stand && !storm ? ` over ${stand.name}` : '';
  if (n <= 0) return `${shower.name}: still below the horizon.`;
  if (storm) return `${storm.year}: ${often(n)}.`;
  if (n < 0.8) return `Hardly any shooting stars${where} at this hour.`;
  return `About ${num(about(n))} shooting stars an hour${where}.`;
}
